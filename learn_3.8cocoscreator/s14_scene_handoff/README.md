# 第 14 课｜Scene 是什么，加载和切换场景时发生了什么

Creator 3.8.7 · Web · Stage02<br>
[LevelUp L014 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L014-Scene是什么加载和切换场景时发生了什么.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s14_scene_handoff/README.md)

> **关键点**　场景资源到手不等于切换完成。还要迁移常驻根、处理旧树、激活新树，最后才有新场景的第一帧。

**本课目标：** 区分场景文件、场景资源、运行时场景树和当前树，能从切换时间线解释常驻对象、加载卡顿和内存峰值。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

从 Login 进入 Main，再点击进入 Battle。若文件名就代表当前场景，为什么下载结束了，Main 里的脚本还要退出、Battle 的组件还要激活？

上一课观察了 Director 的当前引用，这一课追它所指的对象。

![常驻根从旧树迁到新树，普通节点随旧场景退出，新对象由新树激活。](../../docs/cocos-creator-levelup/14.svg)

## 1. 从资源到运行对象

`.scene` 文件描述节点、组件和引用。

运行时 `SceneAsset` 是资源，持有 `scene`；其中的 `Scene` 继承 Node，才是承载 Canvas、Camera 和业务组件的树根。

`director.getScene()` 指向当前运行对象，不是磁盘文件，也不是未来要装入的树。

`Bundle.preloadScene` 预取资源；`Bundle.loadScene` 可交付 SceneAsset；`Director.loadScene` 在加载成功后继续 `runSceneImmediate`。

已有实例时另有 `runScene`，通过 `END_FRAME` 延后接管。不要把这条等待加到普通加载回调上。

## 2. 加载耗时与场景接管是两段工作

请求进入包索引后，时间可能花在读取、下载、依赖解析、反序列化和对象创建上。资源可用以后，还要按本版源代码继续：

1. 取出 Scene 并准备新树。`Scene._load` 可展开嵌套 Prefab、应用覆盖并标注场景归属。新旧两棵树可能短暂共存。

2. 迁移通过 `director.addPersistRootNode` 登记的根节点。替换条件还检查目标场景与常驻根原始场景的身份，不能只比较节点名。

3. 先请求销毁有效旧树，`Scene.destroy` 让旧孩子失活。非 EDITOR 路径接着检查资源自动释放。当前树置空后，清理待销毁对象。

   旧组件的 `onDestroy` 不能靠 `getScene().name` 找旧名字。

4. 写入并激活新树，重置 Root 累计时间，启动 Director 动画，再调用启动回调、发启动后事件。

   新脚本的 `onLoad`、`onEnable` 可先于回调，`start`、首次更新和绘制还得另外观察。

这里的释放检查不等于立即释放所有纹理。登录会话或跨场景音乐可以常驻，旧场景的一次性按钮没有这样的需要。全局事件、回调闭包、定时器、对象池都可能保留已退出的对象。

旧树不再显示只是第一条证据。

<a name="reading"></a>

### 源码精读：SceneA 退出时，哪些对象不会跟它一起停用？

**1. 把常驻根移到 SceneB**<br>
[director.ts:417–433](../../engine/3.8.7engine/cocos/game/director.ts#L417-L433)

```ts
for (let i = 0; i < persistNodeList.length; i++) {
    const node = persistNodeList[i];
    node.emit(NodeEventType.SCENE_CHANGED_FOR_PERSISTS, scene.renderScene);
    const existNode = scene.uuid === node._originalSceneId && scene.getChildByUuid(node.uuid);
    if (existNode) {
        // scene also contains the persist node, select the old one
        const index = existNode.siblingIndex;
        // restore to the old saving flag
        node.hideFlags &= ~CCObjectFlags.DontSave;
        node.hideFlags |= CCObjectFlags.DontSave & existNode.hideFlags;
        existNode._destroyImmediate();
        scene.insertChild(node, index);
    } else {
        node.hideFlags |= CCObjectFlags.DontSave;
        node.parent = scene;
    }
}
```

先通知常驻根渲染场景已变。只有回到 `_originalSceneId` 对应的场景，才按节点 UUID 查重并替换占位对象。去其他场景则设置 `DontSave` 并换父级，不能只凭同名推断会替换。

**2. 对照旧树销毁和资源检查的先后**<br>
[director.ts:438–461](../../engine/3.8.7engine/cocos/game/director.ts#L438-L461)

```ts
const oldScene = this._scene;

// unload scene
if (BUILD && DEBUG) {
    // eslint-disable-next-line no-console
    console.time('Destroy');
}
if (isValid(oldScene)) {
    oldScene!.destroy();
}
if (!EDITOR) {
    // auto release assets
    if (BUILD && DEBUG) {
        // eslint-disable-next-line no-console
        console.time('AutoRelease');
    }
    releaseManager._autoRelease(oldScene!, scene, this._persistRootNodes);
    if (BUILD && DEBUG) {
        // eslint-disable-next-line no-console
        console.timeEnd('AutoRelease');
    }
}

this._scene = null;
```

有效旧树先收到 `destroy` 请求，非编辑器路径随后把两棵树和常驻表交给 `_autoRelease`，再清空 `_scene`。调用销毁不等于整棵树已经清理完毕，更不能据此断言显存已经归还。

**3. 查看 Scene 专用的销毁入口**<br>
[scene.ts:101–113](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L101-L113)

```ts
public destroy (): boolean {
    const success = CCObject.prototype.destroy.call(this);
    if (success) {
        const children = this._children;
        for (let i = 0; i < children.length; ++i) {
            children[i].active = false;
        }
    }
    if (this._renderScene) legacyCC.director.root.destroyScene(this._renderScene);
    this._active = false;
    this._activeInHierarchy = false;
    return success;
}
```

底层受理后，循环停用的是仍在 `_children` 中的孩子。已经迁出的常驻根不在这里。SceneProbe 退出时若没从常驻服务解绑，服务仍可能持有旧页面的回调，这正是多轮切换要单独数订阅的原因。

## 3. 工程写法与 SceneProbe 实验

让独立的切换控制器负责 Loading 遮罩。

`loadBattle()` 先拒绝第二次点击，再记录本次请求身份、打开遮罩、调用 `director.loadScene('Battle', done)`。

若同步返回 false，撤掉**本次**等待状态；若受理后失败，提示重试；若成功，不再访问旧页面按钮。该回调不是所有远程业务数据都已返回的保证。

**Web 复验：** 建 SceneA、SceneB，在两棵树的普通根节点上分别挂 `SceneProbe`。

用 `onLoad` 缓存所属场景名；在 `onEnable`、`start`、首次 `update`、`onDisable`、`onDestroy` 记时间和实例标识。

测试 `director.loadScene('SceneB', done)` 时记录请求、资源完成断点、回调和首次绘制。

对照 Network 与主线程记录：文件到达后才出现的长任务，不能全算作下载。后续纹理上传也不在仅测请求返回的区间里。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　切换场景的三个区间

| 阶段 | 模型时长 |
| --- | --- |
| 加载 | 70 ms |
| 接管 | 16 ms |
| 接管后到首帧 | 13 ms |

本次切换中，SceneA 先停用，再做资源释放检查。

<details>
<summary>展开完整运行日志</summary>

```text
迁移:SceneB SceneA.onDisable 释放检查 SceneA.onDestroy 当前:null SceneB.onLoad SceneB.onEnable 回调:SceneB SceneB.start SceneB.update
加载/接管/到首帧: 70/16/13
成对注销: 0,0,0
漏掉注销: 2,4,6
```

</details>

**日志读法：** 第一行是一次 A 到 B 的受控接管，常驻根随场景迁移。第二行把人工输入的时间戳换成三个区间，单位为毫秒。

最后两行在三轮 A/B 往返后各取一次稳定样本，数仍被服务持有的旧探针。数字不是设备实测，也没有模拟完整的引擎缓存、垃圾回收和显存分配。

<a name="practice"></a>

## 4. 练习

1. **概念：** SceneAsset 可用就等于 B 在运行吗？
2. **应用：** 切换中快速点两次，有一次返回 false，能立刻关闭遮罩吗？
3. **排错：** B 首次出现时内存比 A 高，是否泄漏？

<details>
<summary>展开参考答案</summary>

1. 不等于，检查是否已由 Director 接管和激活。
2. 先核对请求身份，第二次拒绝不能取消第一次仍有效的等待。
3. 比较反复往返后的同条件稳定值。临时峰值可能来自新旧对象共存；若每轮都多一个旧实例，沿常驻根、订阅和缓存追实际持有者。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 14 处源码</summary>

**1. 从资源到运行对象**

- SceneAsset　[scene-asset.ts:37](../../engine/3.8.7engine/cocos/asset/assets/scene-asset.ts#L37)
- Scene　[scene.ts:45](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L45)
- Bundle.preloadScene　[bundle.ts:519](../../engine/3.8.7engine/cocos/asset/asset-manager/bundle.ts#L519)
- Bundle.loadScene　[bundle.ts:460](../../engine/3.8.7engine/cocos/asset/asset-manager/bundle.ts#L460)
- Director.loadScene　[director.ts:525](../../engine/3.8.7engine/cocos/game/director.ts#L525)
- runScene　[director.ts:506](../../engine/3.8.7engine/cocos/game/director.ts#L506)

**2. 加载耗时与场景接管是两段工作**

- 取出 Scene 并准备新树　[director.ts:394](../../engine/3.8.7engine/cocos/game/director.ts#L394)
- Scene._load　[scene.ts:175](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L175)
- director.addPersistRootNode　[director.ts:878](../../engine/3.8.7engine/cocos/game/director.ts#L878)
- 替换条件　[director.ts:416](../../engine/3.8.7engine/cocos/game/director.ts#L416)
- 先请求销毁有效旧树　[director.ts:445](../../engine/3.8.7engine/cocos/game/director.ts#L445)
- Scene.destroy　[scene.ts:101](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L101)
- 清理待销毁对象　[director.ts:464](../../engine/3.8.7engine/cocos/game/director.ts#L464)
- 写入并激活新树　[director.ts:474](../../engine/3.8.7engine/cocos/game/director.ts#L474)

</details>

## 本课小结

场景切换同时改变对象归属、激活和调度关系。下一课看新组件的更新和计时器为什么由两套队列负责。

---

[上一课：13 Director 分工](../s13_system_order/README.md)　·　[下一课：15 两套调度器](../s15_timer_first_tick/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
