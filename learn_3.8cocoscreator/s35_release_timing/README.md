# 第 35 课｜为什么 destroy 节点不等于释放资源

Creator 3.8.7 · Web · Stage03<br>
[LevelUp L035 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L035-为什么destroy节点不等于释放资源.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s35_release_queues/README.md)

> **关键点**　节点清理、业务归还资源、依赖检查和设备回收各有时机。要解释内存为什么没降，先找剩余的持有者。

**本课目标：** 用两次相互独立的操作，验证销毁 Node 和归还动态 Asset 的区别。能排查对象池、共享纹理和业务缓存造成的持续占用。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 关闭有 300 个节点、6 张大图的活动页，为什么内存没降？

控制器调用 `panel.destroy()` 后，层级里看不见活动页了。内存读数没怎么变，于是有人连续调用 `releaseAsset`，下一次打开反而出现了黑图。

先不猜泄漏。把问题写成三句：实例是否已清理？资源还有哪些使用者？工具测到的是 JS 堆、纹理还是整个进程？

![页面退出先处理节点，模板持有和共享纹理有各自的退出条件。](../../docs/cocos-creator-levelup/35.svg)

## 一、先查节点，再查资源

场景中的一个节点挂着 Sprite，Sprite 选中一帧，帧依赖纹理。旁边另一个页面可能也在用这页纹理。另有一个活动控制器显式持有模板。

删除前一个实例，并不能推断另外两条关系都不存在，也不会删除磁盘文件、清空 Bundle 或保证 GPU 资源立即归还。

**3.8.7 Web 的销毁时点。** `Node.destroy` 在对象层接受申请后停用并返回 `true`，重复请求则返回 `false`。这个值只说明是否受理。

`isValid` 的严格模式还看待销毁标记。正常未暂停帧在 `Director.tick` 处理延迟销毁，节点预清理逐项结束孩子与组件。

迁移时按本版的返回值、时点和模块导入重新核对。

因此申请后就应停止业务使用。延迟清理不是让旧请求继续写入的许可。即便某个组件在 `onDestroy` 中主动还掉自己的动态资源，控制器在外面另持的那份也不会因此消失。

## 二、谁应该调用释放 API？

动态加载结果赋给 Sprite，不要假设每个字段赋值都登记了一份引擎引用。

若业务明确长期持有，异步回调先查错误、请求代次和对象有效性；替换时先取得新持有，再替换显示，最后归还旧持有。

以下片段约定 `next` 已验票，当前组件是所有者，`icon` 是仍有效的 Sprite。传 `null` 表示不再显示。

```ts
const old = this.held;
if (old !== next) {
    if (next) next.addRef();
    this.held = next;
    this.icon.spriteFrame = next;
    if (old) old.decRef();
}
```

沿 Asset.addRef / decRef 到 `tryRelease`，非测试运行时的普通路径用 `callInNextTick` 另行安排检查。

`decRef(false)` 不由本次调用发起检查，也不撤销已有待办。`_free` 排除严格无效和忽略名单内的对象，再核对引用与循环关系。

实际 Web 运行时移出缓存后递归尝试释放依赖，不要照搬编辑器分支。

`releaseAsset` 和 `Bundle.release` 对目标传强制标志，绕过普通引用保护，依赖递归并不继承强制条件。

`Texture2D.destroy` 清空图像层，`SimpleTexture.destroy` 尝试销毁纹理视图和纹理，再向父类委托。

并非要等 JS 垃圾回收才会请求底层清理。

<a name="reading"></a>

### 源码精读：300 个节点没了，6 张大图在哪一步才可能减少？

**1. 把申请释放和实际检查分开**<br>
[release-manager.ts:208–221](../../engine/3.8.7engine/cocos/asset/asset-manager/release-manager.ts#L208-L221)

```ts
public tryRelease (asset: Asset, force = false): void {
    if (!(asset instanceof Asset)) { return; }
    if (force) {
        this._free(asset, force);
        return;
    }

    this._toDelete.add(asset._uuid, asset);
    if (TEST) return;
    if (!this._eventListener) {
        this._eventListener = true;
        misc.callInNextTick(this._freeAssets.bind(this));
    }
}
```

普通路径将资源按 UUID 加入待检查表，用标志避免反复预约处理。强制路径才直接调用 `_free`。所以清理节点、归还模板和处理资源队列是不同观察点，不能只在关页语句后读一次内存。

**2. 检查哪一张图会被留下**<br>
[release-manager.ts:231–241](../../engine/3.8.7engine/cocos/asset/asset-manager/release-manager.ts#L231-L241)

```ts
private _free (asset: Asset, force = false): void {
    const uuid = asset._uuid;
    this._toDelete.remove(uuid);

    if (!isValid(asset, true) || this._dontDestroyAssets.indexOf(uuid) !== -1) { return; }

    if (!force) {
        if (asset.refCount > 0) {
            if (checkCircularReference(asset) > 0) { return; }
        }
    }
```

先从候选表移除，再检查严格有效性。非强制路径遇到正引用还会检查循环引用；排除循环后仍有持有者就返回。被取出候选表不等于被移出资源缓存。

**3. 沿模板的依赖继续追**<br>
[release-manager.ts:244–260](../../engine/3.8.7engine/cocos/asset/asset-manager/release-manager.ts#L244-L260)

```ts
assets.remove(uuid);
const depends = dependUtil.getDeps(uuid);
for (let i = 0, l = depends.length; i < l; i++) {
    const dependAsset = assets.get(depends[i]);
    if (dependAsset) {
        dependAsset.decRef(false);
        // no need to release dependencies recursively in editor
        if (!EDITOR) {
            this._free(dependAsset, false);
        }
    }
}
// only release non-gc asset in editor
if (!EDITOR) {
    asset.destroy();
}
dependUtil.remove(uuid);
```

资源通过检查才从对象表移除。依赖逐项 `decRef(false)`，普通运行路径又用非强制方式检查每一项。模型中 5 张没有其他持有者，剩下 1 张被别处共享，因此模板退出不等于 6 张同时消失。

**4. 最后区分引擎对象和设备存储**<br>
[simple-texture.ts:109–113](../../engine/3.8.7engine/cocos/asset/assets/simple-texture.ts#L109-L113)

```ts
public destroy (): boolean {
    this._tryDestroyTextureView();
    this._tryDestroyTexture();
    return super.destroy();
}
```

SimpleTexture 分别尝试销毁视图和纹理，再进入父类销毁。这里能定位设备资源清理的入口，不能据此给出驱动归还内存的具体时刻。

## 三、池中节点算退出了吗？

`NodePool.put` 先移出父节点，指定的处理组件存在 `unuse` 才调用。入池保留实例，有时连旧图和监听也一起留下。

给池设容量、空闲回收与模块退出规则；`unuse` 使票号失效并清理旧状态，`reuse` 按新任务重新绑定。不能把同一个对象既入池又排队销毁。

一次关闭先停止输入，解除监听、计时、动作或补间，让迟到结果失效；再清掉显示，销毁或回收实例。最后由真正持有者归还已经不用的份额，记录之后的释放检查。

共享 UI 仍在时，要保留对应的使用关系。

## 四、ReleaseProbe：把实例和所有者分成两个按钮

在独立的 3.8.7 工程里经编辑器准备 `assets/resources/release-lab/card.prefab`、它静态引用的图片、场景容器与控制按钮。

将 `ReleaseProbe` 挂在不会随实例退出的节点，声明 `prefab`、`instance`、`container`、`generation`。

只打开一份实例，以下是打开方法的核心。从 `cc` 导入 `resources`、`Prefab`、`isValid`、`instantiate`。

<details>
<summary>展开工程脚本 · TypeScript（13 行）</summary>

```ts
const token = ++this.generation;
resources.load('release-lab/card', Prefab, (err, prefab) => {
    if (!isValid(this, true) || !isValid(this.node, true)
        || token !== this.generation || !isValid(this.container, true)) return;
    if (err || !prefab) { console.error(err); return; }
    if (this.instance && isValid(this.instance, true)) return;
    if (!this.prefab) {
        prefab.addRef();
        this.prefab = prefab;
    }
    this.instance = instantiate(this.prefab);
    this.container.addChild(this.instance);
});
```

</details>

1. **只销毁节点。** 递增 `generation`，保留局部 `node`，清掉 `this.instance`，对仍严格有效的节点调用 `destroy()`。

   记录控制器所持 `prefab` 和计数。

2. **归还所有权。** 在实例退出后，执行 `const held = this.prefab; this.prefab = null; if (held) held.decRef();`。

   重复关闭也不能多扣。控制器自身销毁时应走同一清理逻辑。

3. **验证延迟。** 对比申请后的 `isValid(node)`、`isValid(node, true)` 与正常更新经过清理点后的结果。

   用外部控制器采样，不能依赖待销毁组件继续计时。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)。把上面的单实例实验放大为 300 个节点，假定同一模板的依赖最终落在六页纹理上，外部另有一位使用者持有第一页。

斜线依次分隔**节点数、模板业务持有、仍缓存的纹理页数**。

```powershell
deno run src/main.ts
```

**模型结果**　清理时分开数三类对象

| 时点 | 节点 | 模板持有 | 纹理页 |
| --- | --- | --- | --- |
| 打开 | 300 | 1 | 6 |
| 只清节点 | 0 | 1 | 6 |
| 归还模板 | 0 | 0 | 6 |
| 检查依赖 | 0 | 0 | 1 |
| 共享方退出 | 0 | 0 | 0 |

<details>
<summary>展开完整运行日志</summary>

```text
打开 300/1/6
申请=true 普通=true 严格=false
只清节点 0/1/6
归还模板 0/0/6
检查依赖 0/0/1
共享方退出 0/0/0
十局后 假定每项20 MB 新键=200 MB 稳定键=20 MB
```

</details>

模型把帧与纹理的中间依赖折叠为直接关系，手动推进检查，不运行引擎、垃圾回收或驱动。归还模板后仍是六页，因为此刻还没有处理依赖；随后只剩另一个使用者需要的一页。

这个结果只在示例假设下成立，不是强制清空所有资源的目标。

## 五、退出战斗后每局多出 20 MB

若 `BattleCache` 把同一皮肤附上不同时间戳作为键，每局取得的动态引用都未淘汰，节点数可以回到基线，缓存键却持续增加。

末行假设每个键独立持有 20 MB，比较十局使用新键和稳定键的预算，不是内存实测。稳定键要保留真实版本差异，不能把不同内容强行合并。

在同一 Web 构建下预热，固定操作、每轮退出后的等待条件，重复 5–10 次。分别记实例数、池容量、事件与定时登记、缓存键和引用余额、JS 堆、纹理预算。

垃圾回收、图形驱动和采样工具各有时机；若先涨后稳定，不能凭一次快照断言泄漏。若稳定点逐轮抬高，则查是谁一直持有旧对象。

<a name="practice"></a>

## 练习

1. **概念：** 节点消失后还可能有哪些使用者？
2. **应用：** 为什么 `onDisable` 和 `onDestroy` 不能各无条件归还一次？
3. **排错：** 引用未归零却失效，或归零仍可查到，分别先看什么？

<details>
<summary>展开参考答案</summary>

1. 其他实例、池中节点、模板依赖、常驻服务或缓存的显式持有。普通字段仍有值不等于已经登记保护。
2. 可能只有一份持有。先取出并清空字段，重复调用时没有旧对象可扣。
3. 前者查强制入口与重复归还，后者查是否申请并执行了检查、是否又有新使用者。别靠反复 `releaseAll` 试错。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 14 处源码</summary>

**一、先查节点，再查资源**

- Node.destroy　[node.ts:1367](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1367)
- 对象层　[object.ts:300](../../engine/3.8.7engine/cocos/core/data/object.ts#L300)
- isValid　[object.ts:651](../../engine/3.8.7engine/cocos/core/data/object.ts#L651)
- Director.tick　[director.ts:790](../../engine/3.8.7engine/cocos/game/director.ts#L790)
- 节点预清理　[node.ts:1536](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1536)

**二、谁应该调用释放 API？**

- Asset.addRef / decRef　[asset.ts:316](../../engine/3.8.7engine/cocos/asset/assets/asset.ts#L316)
- tryRelease　[release-manager.ts:208](../../engine/3.8.7engine/cocos/asset/asset-manager/release-manager.ts#L208)
- callInNextTick　[misc.ts:171](../../engine/3.8.7engine/cocos/core/utils/misc.ts#L171)
- _free　[release-manager.ts:231](../../engine/3.8.7engine/cocos/asset/asset-manager/release-manager.ts#L231)
- releaseAsset　[asset-manager.ts:754](../../engine/3.8.7engine/cocos/asset/asset-manager/asset-manager.ts#L754)
- Bundle.release　[bundle.ts:591](../../engine/3.8.7engine/cocos/asset/asset-manager/bundle.ts#L591)
- Texture2D.destroy　[texture-2d.ts:262](../../engine/3.8.7engine/cocos/asset/assets/texture-2d.ts#L262)
- SimpleTexture.destroy　[simple-texture.ts:109](../../engine/3.8.7engine/cocos/asset/assets/simple-texture.ts#L109)

**三、池中节点算退出了吗？**

- NodePool.put　[node-pool.ts:126](../../engine/3.8.7engine/extensions/ccpool/node-pool.ts#L126)

</details>

## 本课小结

实例寿命、Asset 生存条件和内存读数是三个问题。

**下一课**用 `SeasonPanel` 从导入、实例化到退出，把本阶段所有证据放在同一条时间线上。

---

[上一课：34 发布与回滚](../s34_bundle_version/README.md)　·　[下一课：36 资源全程复盘](../s36_board_teardown/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
