# 第 11 课｜cc.game 启动后发生了什么

Creator 2.4.15 · Web · Stage02<br>
[LevelUp L011 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L011-cc_game_startup.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s11_pacer_startup/README.md)

> **关键点**　Game 提供帧机会，Director 进入调度阶段。脚本必须在活动层级中启用并登记，才有机会收到 `update`。

**本课目标：** 从游戏启动追到第一次组件更新，辨别游戏、场景、节点与组件的职责，判断是谁让某一条 `update` 日志消失的。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

给 Child 挂上 `MyScript`，方法里只有 `this.node.x += 10`。

项目中没有一行主动调用 `MyScript.update`，Child 为什么会走？

把 Parent 关掉后，Child 的 `active` 明明还是 true，为什么又不走了？

![从宿主启动到首场景接管，再到第一次组件更新。](../../docs/cocos-creator-levelup/11-24.svg)

## 1. 先找把游戏带起来的入口

`cc.game` 是游戏级入口。项目宿主把配置和启动回调交给 `run`，它调用 `prepare`。第一次准备可能要等预览脚本；已经准备过时，回调反而可以在当前调用栈里执行。

不要把 `run` 的下一行当成统一的就绪点。

把 `_prepareFinished` 分成三个检查点：

1. 初始化渲染器与系统事件，发引擎初始化事件。Director 在构造时已订阅它，收到后准备调度器和管理器。

2. 选择帧预约方式，等待内建资源初始化。进入回调才设置准备标志、调用 `_runMainLoop`。这次调用先预约浏览器回调，不会同步跑完一帧。

3. 游戏初始化事件和 `onStart` 在预约之后。

   假定宿主在这里用 `cc.director.loadScene('Main')` 发出请求；`run` 本身并没有写死一个场景名。

   当前场景的编辑器预览还可能由预览宿主另行接管。

<a name="reading"></a>

### 源码精读：刚执行完 run，为什么 Child 的 x 不一定加了 10？

**1. 从下往上读：run 把启动回调交给 prepare**<br>
[CCGame.js:187–203](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L187-L203)

```js
prepare (cb) {
    // Already prepared
    if (this._prepared) {
        if (cb) cb();
        return;
    }

    this._loadPreviewScript(() => {
        this._prepareFinished(cb);
    });
},

run: function (config, onStart) {
    this._initConfig(config);
    this.onStart = onStart;
    this.prepare(game.onStart && game.onStart.bind(game));
},
```

`run` 先应用配置，再把绑定到 Game 的 `onStart` 交给 `prepare`。首次准备要等脚本加载回调；已经准备过则直接回调。两条路径都没有在这里遍历 Parent 或 Child。

**2. 先预约主循环，后通知启动方**<br>
[CCGame.js:146–160](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L146-L160)

```js
_prepareFinished (cb) {
    // Init engine
    this._initEngine();
    this._setAnimFrame();
    cc.assetManager.builtins.init(() => {
        // Log engine version
        console.log('Cocos Creator v' + cc.ENGINE_VERSION);
        this._prepared = true;
        this._runMainLoop();

        this.emit(this.EVENT_GAME_INITED);

        if (cb) cb();
    });
},
```

内建资源初始化回调里，`_prepared` 先变为真，紧接着调用 `_runMainLoop`，再发初始化事件、执行 `cb`。预约帧和回调中请求首场景是两件事，不能据此认定场景已经激活。

**3. 数真正传到 Director 的时间戳**<br>
[CCGame.js:318–331](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L318-L331)

```js
callback = function (now) {
    if (!self._paused) {
        self._intervalId = window.requestAnimFrame(callback);
        if (!CC_JSB && !CC_RUNTIME && frameRate === 30) {
            if (skip = !skip) {
                return;
            }
        }
        director.mainLoop(now);
    }
};

self._intervalId = window.requestAnimFrame(callback);
self._paused = false;
```

先看末尾的首次预约，再看 `callback` 内的下一次预约。未暂停也可能提前返回：普通 Web 的 30 帧分支会交替跳过 `mainLoop`。只有走到逻辑更新且 MyScript 仍在队列中，才发生本题的加 10。

## 2. 从 Director 到第一次 update

场景加载成功后，Director 设置当前树并调用激活。`NodeActivator` 分批安排加载和启用。

组件完成启用后，ComponentScheduler 依据已有方法登记。

普通 Web 帧进入未暂停分支才有 `startPhase`、`updatePhase`，之后还有普通 Scheduler、晚更新和绘制。

注意 `cc.game` 的 `onStart` 是启动入口的回调，不是某个组件的 `start`。前者可以提出加载请求，后者要等实例已经出现。

组件本身提供方法，Node 提供层级和位置。`onLoad` 适合准备自己的固定引用；`onEnable` 负责每次进入可用状态时的工作；`start` 只为第一次正式运行准备。

这里假定脚本始终启用并实现了这些方法。先出现 `onLoad` 不保证随后一定进入 `update`，因为状态可以中途改变。

## 3. 为什么父节点不写 update 也能让孩子停下？

`active` 是 Child 自己的开关，`activeInHierarchy` 才反映当前场景中的父链。

Parent 不需要提供任何更新方法，只要层级失活，子组件就会退出逐帧调度。反过来，一个没有 `update` 的空父节点完全可以拥有正常更新的孩子。

若只关闭 `MyScript.enabled`，同节点另一个脚本 `Observer` 还可执行；若关闭 Parent，两者都不能再正常更新；若使用 `cc.game.pause` 取消外层帧预约，树外控制器的正常帧回调也会停止。

不能指望停下的 `update` 负责恢复游戏。

## 4. 启动与三种开关的对照实验

前两行先观察启动过程，后五组再各用新实例做控制实验。正常与前三个开关组都让组件先更新一次，最后一组把关闭父节点挪到首次激活之前。

第一行仅表示准备尚未完成时截取的调用点，不代表 `run` 失败。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　经过两次帧机会，比较累计次数和位置

| 条件 | 帧入口 | 观察次数 | 子节点 x |
| --- | --- | --- | --- |
| 正常 | 2 | 2 | 20 |
| 停脚本 | 2 | 2 | 10 |
| 关父级 | 2 | 1 | 10 |
| 停游戏 | 1 | 1 | 10 |
| 父级初始关闭 | 2 | 0 | 0 |

<details>
<summary>展开完整运行日志</summary>

```text
提前观察: run
首次接管: run prepare 预约 onStart 请求Main 接管 onLoad onEnable
正常: 1 1 2 2 20
停脚本: 1 1 2 2 10
关父: 1 0 2 1 10
停游戏: 1 1 1 1 10
首次关父: 1 0 2 0 0
```

</details>

**日志读法：** 后五行按顺序记录 Child 自身活动位、层级活动位，以及从开始到本次结束的帧入口数、Observer 次数、Child 的 x。

关父节点和停游戏都只走了 10，但前者仍有第二次帧入口；仅关闭脚本时 Observer 继续走。

模型压缩了加载、激活与调度，既不产生真实浏览器回调，也不创建 Creator 节点。

**Web 复验：** 在空场景建 Parent / Child，另设一个树外控制器。

让两个脚本只记录前几次调用，附上 `cc.director.getTotalFrames()`、两个活动位和脚本开关。

分别重载测试三种条件，最后一组从独立调试入口调用 `cc.game.resume()`。预览宿主可能自行选择当前场景，不要在项目组件里再 `run` 一遍。

<a name="practice"></a>

## 过关练习

1. **概念：** 进入 Director 就等于 Child 已经更新吗？
2. **应用：** 每次打开界面都要更新数据，放在 `start` 吗？
3. **排错：** 一帧里连续改 x、y、缩放，能从三次写入推出三次世界矩阵重算吗？

<details>
<summary>展开参考答案</summary>

1. 不等于。还要看当前树、组件方法、启用和登记状态，以及更新块有没有被跳过。
2. 对同一实例用 `onEnable` 或显式打开逻辑，重开不重新执行已完成的 `start`。
3. 不能。写入可能只标脏，是否在中间读取最新世界结果会改变计算时机。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 11 处源码</summary>

**1. 先找把游戏带起来的入口**

- run　[CCGame.js:199](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L199)
- prepare　[CCGame.js:187](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L187)
- _prepareFinished　[CCGame.js:146](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L146)
- 初始化渲染器与系统事件　[CCGame.js:123](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L123)
- 构造时　[CCDirector.js:48](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L48)
- _runMainLoop　[CCGame.js:306](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L306)

**2. 从 Director 到第一次 update**

- Director 设置当前树并调用激活　[CCDirector.js:453](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L453)
- NodeActivator　[node-activator.js:219](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L219)
- ComponentScheduler 依据已有方法登记　[component-scheduler.js:422](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L422)
- 普通 Web 帧　[CCDirector.js:115](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L115)

**3. 为什么父节点不写 update 也能让孩子停下？**

- cc.game.pause　[CCGame.js:65](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L65)

</details>

## 本课小结

游戏提供帧机会，Director 协调场景，组件符合条件才获得调用。下一课跟随移动脚本和相机，拆开一次真正的帧。

---

[上一课：10 活动按钮复盘](../s10_invisible_row/README.md)　·　[下一课：12 一帧的顺序](../s12_director_loop/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
