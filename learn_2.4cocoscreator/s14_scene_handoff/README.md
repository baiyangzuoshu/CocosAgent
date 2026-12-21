# 第 14 课｜Scene 是什么，加载和切换场景时发生了什么

Creator 2.4.15 · Web · Stage02<br>
[LevelUp L014 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L014-Scene是什么加载和切换场景时发生了什么.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s14_scene_handoff/README.md)

> **关键点**　场景资源到手不等于切换完成。还要迁移常驻根、处理旧树、激活新树，最后才有新场景的第一帧。

**本课目标：** 区分场景文件、场景资源、运行时场景树和当前树，能从切换时间线解释常驻对象、加载卡顿和内存峰值。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

从 Login 进入 Main，再点击进入 Battle。若文件名就代表当前场景，为什么下载结束了，Main 里的脚本还要退出、Battle 的组件还要激活？

上一课观察了 Director 的当前引用，这一课追它所指的对象。

![常驻根从旧树迁到新树，普通节点随旧场景退出，新对象由新树激活。](../../docs/cocos-creator-levelup/14.svg)

## 1. 从资源到运行对象

`.fire` 文件描述的是要创建的节点、组件和引用。

运行时 `SceneAsset` 持有 `scene`；其中的 `cc.Scene` 继承 Node，才是承载 Canvas、Camera 和业务组件的树根。

`cc.director.getScene()` 指向的是当前运行对象，不是磁盘文件，也不是未来要装入的树。

`Bundle.preloadScene` 预取资源；`Bundle.loadScene` 可以交给你 SceneAsset；`Director.loadScene` 才在加载成功后接着调用 `runSceneImmediate`。

拿到资源并不自动运行。已有实例时另有 `runScene`：它会先处理 `_load`，通过 `EVENT_AFTER_DRAW` 延后接管。不要把这条等待加到普通加载回调上。

## 2. 加载耗时与场景接管是两段工作

请求进入包索引后，时间可能花在读取、下载、依赖解析、反序列化和对象创建上。资源可用以后，还要按本版源代码继续：

1. 取出 Scene 并准备新树，首次 `Scene._load` 处理批量创建。新旧两棵树可能短暂共存。

2. 迁移通过 `cc.game.addPersistRootNode` 登记的根节点。若新树有同 UUID 节点，保留旧对象并替换新对象。

3. 普通 Web 先检查资源自动释放，然后请求销毁有效的旧场景。`Scene.destroy` 让旧孩子失活。当前树置空后，清理待销毁对象。

   此时旧组件的 `onDestroy` 不能靠 `getScene().name` 找旧名字。

4. 写入并激活新树，再 `cc.game.resume()`、调用启动回调、发启动后事件。

   新脚本的 `onLoad`、`onEnable` 可以先于回调，`start`、首次更新和绘制还得另外观察。

这里的释放检查不等于立即释放所有纹理。登录会话或跨场景音乐可以常驻，旧场景的一次性按钮没有这样的需要。全局事件、回调闭包、定时器、对象池都可能保留已退出的对象。

旧树不再显示只是第一条证据。

<a name="reading"></a>

### 源码精读：SceneA 退出时，哪些对象不会跟它一起停用？

**1. 把常驻根移到 SceneB**<br>
[CCDirector.js:412–424](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L412-L424)

```js
for (let i = 0; i < persistNodeList.length; i++) {
    let node = persistNodeList[i];
    var existNode = scene.getChildByUuid(node.uuid);
    if (existNode) {
        // scene also contains the persist node, select the old one
        var index = existNode.getSiblingIndex();
        existNode._destroyImmediate();
        scene.insertChild(node, index);
    }
    else {
        node.parent = scene;
    }
}
```

查重用的是 `node.uuid`，不是名字。同 UUID 的占位节点会被立即销毁，原常驻对象插到那个位置；没找到则直接换父级。迁移的是对象本身，之前挂在它身上的订阅也可能留下。

**2. 对照旧树销毁和资源检查的先后**<br>
[CCDirector.js:427–441](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L427-L441)

```js
var oldScene = this._scene;
if (!CC_EDITOR) {
    // auto release assets
    CC_BUILD && CC_DEBUG && console.time('AutoRelease');
    cc.assetManager._releaseManager._autoRelease(oldScene, scene, game._persistRootNodes);
    CC_BUILD && CC_DEBUG && console.timeEnd('AutoRelease');
}

// unload scene
CC_BUILD && CC_DEBUG && console.time('Destroy');
if (cc.isValid(oldScene)) {
    oldScene.destroy();
}

this._scene = null;
```

普通 Web 路径先把旧树、新树和常驻根交给 `_autoRelease`，再对有效旧树调用 `destroy`、清空 `_scene`。资源检查依赖这些对象的关系，不能把旧树指针清空当成内存已回落。

**3. 查看 Scene 专用的销毁入口**<br>
[CCScene.js:48–57](../../engine/2.4.15engine/cocos2d/core/CCScene.js#L48-L57)

```js
destroy: function () {
    if (cc.Object.prototype.destroy.call(this)) {
        var children = this._children;
        for (var i = 0; i < children.length; ++i) {
            children[i].active = false;
        }
    }
    this._active = false;
    this._activeInHierarchy = false;
},
```

底层受理后，循环停用的是仍在 `_children` 中的孩子。已经迁出的常驻根不在这里。SceneProbe 退出时若没从常驻服务解绑，服务仍可能持有旧页面的回调，这正是多轮切换要单独数订阅的原因。

## 3. 工程写法与 SceneProbe 实验

让独立的切换控制器负责 Loading 遮罩。

`loadBattle()` 先拒绝第二次点击，再记录本次请求身份、打开遮罩、调用 `cc.director.loadScene('Battle', done)`。

若同步返回 false，撤掉**本次**等待状态；若受理后失败，提示重试；若成功，不再访问旧页面按钮。该回调不是所有远程业务数据都已返回的保证。

**Web 复验：** 建 SceneA、SceneB，在两棵树的普通根节点上分别挂 `SceneProbe`。

用 `onLoad` 缓存所属场景名；在 `onEnable`、`start`、首次 `update`、`onDisable`、`onDestroy` 记时间和实例标识。

测试 `cc.director.loadScene('SceneB', done)` 时记录请求、资源完成断点、回调和首次绘制。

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

本次切换中，先做资源释放检查，再停用 SceneA。

<details>
<summary>展开完整运行日志</summary>

```text
迁移:SceneB 释放检查 SceneA.onDisable SceneA.onDestroy 当前:null SceneB.onLoad SceneB.onEnable 回调:SceneB SceneB.start SceneB.update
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

- SceneAsset　[CCSceneAsset.js:44](../../engine/2.4.15engine/cocos2d/core/assets/CCSceneAsset.js#L44)
- cc.Scene　[CCScene.js:14](../../engine/2.4.15engine/cocos2d/core/CCScene.js#L14)
- Bundle.preloadScene　[bundle.js:235](../../engine/2.4.15engine/cocos2d/core/asset-manager/bundle.js#L235)
- Bundle.loadScene　[bundle.js:212](../../engine/2.4.15engine/cocos2d/core/asset-manager/bundle.js#L212)
- Director.loadScene　[CCDirector.js:502](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L502)
- runScene　[CCDirector.js:479](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L479)

**2. 加载耗时与场景接管是两段工作**

- 取出 Scene 并准备新树　[CCDirector.js:398](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L398)
- Scene._load　[CCScene.js:62](../../engine/2.4.15engine/cocos2d/core/CCScene.js#L62)
- cc.game.addPersistRootNode　[CCGame.js:205](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L205)
- 保留旧对象并替换新对象　[CCDirector.js:412](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L412)
- 检查资源自动释放　[CCDirector.js:431](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L431)
- Scene.destroy　[CCScene.js:48](../../engine/2.4.15engine/cocos2d/core/CCScene.js#L48)
- 清理待销毁对象　[CCDirector.js:444](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L444)
- 写入并激活新树　[CCDirector.js:453](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L453)

</details>

## 本课小结

场景切换同时改变对象归属、激活和调度关系。下一课看新组件的更新和计时器为什么由两套队列负责。

---

[上一课：13 Director 分工](../s13_manager_priority/README.md)　·　[下一课：15 两套调度器](../s15_callback_timer/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
