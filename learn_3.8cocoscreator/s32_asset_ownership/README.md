# 第 32 课｜资源依赖图、缓存与引用关系

Creator 3.8.7 · Web · Stage03<br>
[LevelUp L032 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L032-资源依赖图缓存与引用关系.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s32_ref_ownership/README.md)

> **关键点**　关掉背包，只应归还背包取得的那一份。图集还在缓存里，不能证明其中每个帧都仍然有效。

**本课目标：** 看懂资源依赖图，区分缓存、字段引用和业务所有权。面对共享图集，能解释关闭一个页面时哪些关系可以撤销，哪些必须保留。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 背包关掉了，为什么商城按钮变黑？

背包和商城同时显示 `ui-common.plist` 里的按钮及边框。背包退出时，清理逻辑逐个释放它用过的 SpriteFrame，商城还在，按钮却黑了。

需要追的不是“哪个页面先打开”，而是**谁仍需要这些帧、谁当初登记过一份持有**。

![背包与商城共同依赖一份图集；背包退出只归还自己持有的引用。](../../docs/cocos-creator-levelup/32.svg)

## 一、先列资源依赖，再算存储

场景引用商城 Prefab，模板还可能使用价格图标、按钮、字体和材质。两条路径可以交汇：按钮帧、边框帧都引用同一张 `ui-common` 纹理。

两份页面模板也可能共同引用同一份图集。它们不是各自独占全部子资源的两棵树。

本题假定背包和商城模板各静态引用同一个 SpriteAtlas，图集引用两枚帧，两枚帧各引用同一纹理。开始时有两条进入图集的边，也有两条进入纹理的边。

背包退出，若只撤销自己到图集的边，图集还有商城这一位使用者；图集本身没有退出，两条帧到纹理的边也都在。若实际模板直接引用帧，先按实际记录重画关系，不能机械补一层图集。

估算内存时恰好反过来：共享纹理按实际存储身份计一次，而不是两次。一份很小的模板也可能引入整页大纹理、字体、音频和粒子资源，模板文件大小不是打开时的峰值。

## 二、缓存里能找到，等于有人持有吗？

缓存可以节省重复读取、解码和对象创建，也会延长资源占用。用三张不同的清单记录：

- **静态依赖**　记录哪个 Asset 的哪个字段引用哪一项。不能据此判断动态页面是否也需要它。

- **业务所有权**　记录谁何时 `addRef()`，何时结束并 `decRef()`。不能据此判断JS 里有多少变量指向它。

- **缓存**　记录哪个键对应哪个可复用对象。不能据此判断有哪个页面承诺长期保护它。

**3.8.7 源码与迁移。** 在 DependUtil 的依赖提取核对直接依赖，再从 `loadDepends` 进入 `setProperties`，辨认 `depend.owner[depend.prop] = dependAsset.addRef()` 中增加的是被依赖资源。

运行中直接设置 `Sprite.spriteFrame` 更新显示状态，并未按业务使用者登记独立持有。

写入缓存、任务收尾和 `asyncify` 的临时保护各有自己的责任。不要按旧项目里的加载次数决定归还次数。

看本版 `Asset.addRef` 与 `decRef`，业务取得几份就只归还几份。普通 Web 的对象表也不能按编辑器弱缓存解释。

因此“某个 JS 变量设成 `null`”“某个 Sprite 清除了帧”“已经归还一份业务引用”“缓存移除”“底层释放”不能互相代替。

释放前先停止使用，清掉相关显示与借用关系，再由真正的持有者归还。不要让页面强制释放共享帧或纹理。

<a name="reading"></a>

### 源码精读：商城和背包都在用图集，究竟是谁多持有了一份？

**1. 先认出换图的入口**<br>
[sprite.ts:207–219](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L207-L219)

```ts
set spriteFrame (value) {
    if (this._spriteFrame === value) {
        return;
    }

    const lastSprite = this._spriteFrame;
    this._spriteFrame = value;
    this._markForUpdateRenderData();
    this._applySpriteFrame(lastSprite);
    if (EDITOR) {
        this.node.emit(SpriteEventType.SPRITE_FRAME_CHANGED, this);
    }
}
```

同一帧对象重复赋值在普通运行路径会早退。换帧时保存新引用并应用显示变化。这段不能当成“每个 Sprite 都替业务缓存持有一次图集”的证据，尤其不能据此在关闭一个页面时强制释放共享帧。

**2. 把 addRef 的返回值和计数分开看**<br>
[asset.ts:316–319](../../engine/3.8.7engine/cocos/asset/assets/asset.ts#L316-L319)

```ts
public addRef (): Asset {
    this._ref++;
    return this;
}
```

增加的是当前资源对象的 `_ref`，返回的还是它自己。两个页面分别持有就各加一；若通过 UICommonCache 统一持有，第二个使用者可以只改变业务人数，不必再加一份资源引用。

**3. 剔除加载任务自己的临时引用**<br>
[utilities.ts:47–58](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L47-L58)

```ts
export function clear (task: Task, clearRef: boolean): void {
    for (let i = 0, l = task.input.length; i < l; i++) {
        const item = task.input[i] as RequestItem;
        if (clearRef) {
            if (!item.isNative && item.content instanceof Asset) {
                item.content.decRef(false);
            }
        }
        item.recycle();
    }
    task.input = null;
}
```

清理任务时，满足 `clearRef` 和非原生资源等条件才减去临时引用。这里显式传 `false`，随后回收请求项。不要把请求过程中的暂时高值当成两个页面都完成了长期持有。

**4. 关背包应当减谁的一份**<br>
[asset.ts:331–339](../../engine/3.8.7engine/cocos/asset/assets/asset.ts#L331-L339)

```ts
public decRef (autoRelease = true): Asset {
    if (this._ref > 0) {
        this._ref--;
    }
    if (autoRelease) {
        (cclegacy.assetManager as AssetManager).getReleaseManager().tryRelease(this);
    }
    return this;
}
```

正数才递减，默认还会申请释放检查；传 `false` 仍会减数，只是不在这里发起检查。独立持有时图集从 2 到 1，商城那份仍在。集中持有则等使用者从 1 到 0，缓存才归还它的一份。

## 三、两种合法的共享方式

**页面分别持有。** 背包和商城各取得一份引用，分别退出时各还一份。

**由 `UICommonCache` 集中持有。** 第一个页面加入时服务持一份，第二个加入时只增加服务自己的使用者数。背包离开，服务还得给商城供图；最后一个离开，服务才归还。

两种安排都可以，不能一边由服务取得一份，一边让每个 Sprite 各扣一次。

## 四、DependencyProbe：先观察两处是否同一对象

在 3.8.7 编辑器下通过资源管理器导入 `assets/resources/dependency-lab/shared-icon.png`。

准备 A、B 两个 Sprite，绑定到 `DependencyProbe` 的 `spriteA`、`spriteB`。

以下是验证加载成功、当前代次和对象有效之后的组件片段；`ownedFrame` 初始为空。

用 `resources.load('dependency-lab/shared-icon/spriteFrame', SpriteFrame, done)` 取帧。

`resources`、`SpriteFrame` 从 `cc` 导入。

```ts
if (!this.ownedFrame) {
    frame.addRef();
    this.ownedFrame = frame;
}
this.spriteA.spriteFrame = this.ownedFrame;
this.spriteB.spriteFrame = this.ownedFrame;
console.log(this.spriteA.spriteFrame === this.spriteB.spriteFrame);
```

A. 两个组件显示同一对象，随后只执行 `this.spriteA.spriteFrame = null`，验证 B 仍指向它。B. 测试组件是唯一动态所有者。

两个 Sprite 都解除使用后，才执行下面的收尾；重复调用不能多还一份。

```ts
this.spriteA.spriteFrame = null;
this.spriteB.spriteFrame = null;
const previous = this.ownedFrame;
this.ownedFrame = null;
if (previous) previous.decRef();
```

C. 在资源管理器展开图片，在 Web 调试构建跟踪依赖回填、动态赋值和计数变化。独立样图用来隔离“共享同一帧”；双页面图集另检查两枚帧与同一纹理的关系。

不要在真实共享资产上做强制释放试验。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　关闭背包后商城能否继续显示

| 操作 | 图集计数 | 纹理计数 | 按钮 |
| --- | --- | --- | --- |
| 正常关闭 | 1 | 2 | 可用 |
| 强制移除按钮帧 | 1 | 1 | 失效 |

<details>
<summary>展开完整运行日志</summary>

```text
只关背包 图集=2→1 纹理=2 商城按钮可用=true
强制移除按钮 图集=2→1 纹理=1 商城按钮可用=false
两处同帧=true 清A后B可用=true 业务持有=1
UICommonCache 使用者:持有 1:1 → 2:1 → 1:1 → 0:0
对象仍在表=true 业务持有=0
```

</details>

**日志读法：** 前两行采用两张独立初始化的无环图。强制移除按钮帧后，边框还需要那张纹理，纹理在却救不回已失效的按钮帧。后三行另用独立样图：只改变业务计数，尚未处理资源清理。

模型用集合代表缓存与使用者，不模拟引擎的循环引用处理、异步回收或真实内存。

## 五、换肤时内存每次都往上涨，怎么查？

让同一角色反复切同一组皮肤。每轮记录路径、实际对象、所属页面、访问时刻、估算纹理成本和淘汰原因。在固定的退出时点检查：如果旧皮肤仍被缓存服务持有，换图本身不会撤销它。

为缓存设置容量或内存上限，淘汰前确认无人借用，只归还缓存自己取得的份额。用目标设备多轮稳定值验证，而不是盼望 `decRef()` 下一行显存立刻减少。

<a name="practice"></a>

## 练习

1. **概念：** 两帧共用贴图，释放其中一帧时能顺便清掉贴图吗？
2. **应用：** 在服务代持方案里，页面退出要调用几次 `decRef`？
3. **排错：** 看到 `refCount === 1`，能认定这就是泄漏吗？

<details>
<summary>展开参考答案</summary>

1. 另一帧的边还在；必须检查完整依赖和使用关系。
2. 页面只退登记；服务失去最后一位使用者后归还自己的一份。
3. 不行。核对业务记录、静态依赖、是否仍在交付、对象池与缓存预算。重复扣减可能消耗他人的引用，黑图时应先查释放调用栈。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 10 处源码</summary>

**二、缓存里能找到，等于有人持有吗？**

- DependUtil 的依赖提取　[depend-util.ts:216](../../engine/3.8.7engine/cocos/asset/asset-manager/depend-util.ts#L216)
- loadDepends　[load.ts:214](../../engine/3.8.7engine/cocos/asset/asset-manager/load.ts#L214)
- setProperties　[utilities.ts:156](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L156)
- Sprite.spriteFrame　[sprite.ts:207](../../engine/3.8.7engine/cocos/2d/components/sprite.ts#L207)
- 写入缓存　[utilities.ts:121](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L121)
- 任务收尾　[utilities.ts:47](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L47)
- asyncify　[utilities.ts:315](../../engine/3.8.7engine/cocos/asset/asset-manager/utilities.ts#L315)
- Asset.addRef　[asset.ts:316](../../engine/3.8.7engine/cocos/asset/assets/asset.ts#L316)
- decRef　[asset.ts:331](../../engine/3.8.7engine/cocos/asset/assets/asset.ts#L331)
- 对象表　[shared.ts:32](../../engine/3.8.7engine/cocos/asset/asset-manager/shared.ts#L32)

</details>

## 本课小结

缓存决定能否复用，依赖和所有权决定为何需要保留。**下一课**把图集、帧和纹理拆开，算一算只显示几个图标时到底需要多大的存储。

---

[上一课：31 异步交付](../s31_preload_race/README.md)　·　[下一课：33 图集与帧](../s33_atlas_sampling/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
