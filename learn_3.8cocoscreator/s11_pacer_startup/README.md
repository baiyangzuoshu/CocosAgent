# 第 11 课｜game.init 与 game.run：启动后发生了什么

> Creator 3.8.7 · Web · Stage02 ｜ [LevelUp L011 原课：cc.game 启动后发生了什么](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L011-cc_game_startup.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s11_game_boot/README.md)

**本课目标：** 从游戏启动追到第一次组件更新，辨别游戏、场景、节点与组件的职责，判断是谁让某一条 `update` 日志消失的。

给 Child 挂上 `MyScript`，方法里只有 `this.node.x += 10`。项目中没有一行主动调用 `MyScript.update`，Child 为什么会走？把 Parent 关掉后，Child 的 `active` 明明还是 true，为什么又不走了？

## 1. 先找把游戏带起来的入口

从 `cc` 导出的 `game` 是游戏级对象。看 [Web 启动模板](../../engine/3.8.7engine/templates/launcher/application.ejs#L24)：宿主先等 `game.init(...)` 的 Promise，再调用 `game.run()`。用 2.x 的配置参数去找 `run(config, onStart)` 会漏掉这里的准备过程。

1. [初始化链](../../engine/3.8.7engine/cocos/game/game.ts#L734)先取得系统信息与 settings，然后在[基础设施阶段](../../engine/3.8.7engine/cocos/game/game.ts#L778)准备画布、图形设备、资源管理和 Pacer。Pacer 负责向 Game 交付节拍。
2. [子系统阶段](../../engine/3.8.7engine/cocos/game/game.ts#L855)初始化 Director、Root 和内建资源，[项目阶段](../../engine/3.8.7engine/cocos/game/game.ts#L891)还要处理项目包、脚本、管线和启动画面。`init` 完成时，游戏具备运行条件，不能据此断言已画出首场景。
3. [run](../../engine/3.8.7engine/cocos/game/game.ts#L1031)在未初始化时直接返回，正常路径调用 [resume](../../engine/3.8.7engine/cocos/game/game.ts#L603)。[Pacer 回调](../../engine/3.8.7engine/cocos/game/game.ts#L1062)可能先更新启动画面，之后才进入一次性的首场景分支。存在启动场景名时向 Director 发出请求。这个分支的标志在请求前就清掉了，后续的 `tick` 不能作为加载已完成的凭据。

## 2. 从 Director 到第一次 update

假定启动场景是 Main 且请求成功。[接管](../../engine/3.8.7engine/cocos/game/director.ts#L474)时写入当前场景并激活新树，[NodeActivator](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L158)安排加载与启用，[ComponentScheduler](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L532)按实际存在的方法登记。Game 的启动回调不是组件的 `start`。进入[正常 tick](../../engine/3.8.7engine/cocos/game/director.ts#L775)之后，组件的启动和逐帧方法才有执行机会，系统更新、组件晚更新与绘制也由 Director 排定。

组件本身提供方法，Node 提供层级和位置。`onLoad` 适合准备自己的固定引用；`onEnable` 负责每次进入可用状态时的工作；`start` 只为第一次正式运行准备。这里假定脚本始终启用并实现了这些方法。先出现 `onLoad` 不保证随后一定进入 `update`，因为状态可以中途改变。

## 3. 为什么父节点不写 update 也能让孩子停下？

`active` 是 Child 自己的开关，`activeInHierarchy` 才反映当前场景中的父链。Parent 不需要提供任何更新方法，只要层级失活，子组件就会退出逐帧调度。反过来，一个没有 `update` 的空父节点完全可以拥有正常更新的孩子。

若只关闭 `MyScript.enabled`，同节点另一个脚本 `Observer` 还可执行；若关闭 Parent，两者都不能再正常更新；若使用 [game.pause](../../engine/3.8.7engine/cocos/game/game.ts#L591) 停止 Pacer，树外控制器的正常帧回调也会停止。不能指望停下的 `update` 负责恢复游戏。

## 4. 启动与三种开关的对照实验

前两行先观察启动过程，后五组再各用新实例做控制实验。正常与前三个开关组都让组件先更新一次，最后一组把关闭父节点挪到首次激活之前。第一行仅表示未初始化时调用 `run()`，不模拟启动画面。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
提前观察: run
首次接管: init run Pacer 请求Main 接管 onLoad onEnable
正常: 1 1 2 2 20
停脚本: 1 1 2 2 10
关父: 1 0 2 1 10
停游戏: 1 1 1 1 10
首次关父: 1 0 2 0 0
```

后五行按顺序记录 Child 自身活动位、层级活动位，以及从开始到本次结束的帧入口数、Observer 次数、Child 的 x。关父节点和停游戏都只走了 10，但前者仍有第二次帧入口；仅关闭脚本时 Observer 继续走。模型压缩了加载、激活与调度，既不产生真实浏览器回调，也不创建 Creator 节点。

**Web 复验：** 在空场景建 Parent / Child，另设一个树外控制器。让两个脚本只记录前几次调用，附上 `director.getTotalFrames()`、两个活动位和脚本开关。分别重载测试三种条件，最后一组从独立调试入口调用 `game.resume()`。预览宿主可能自行选择当前场景，不要在项目组件里再 `run` 一遍。

## 过关练习与答案

- **概念：** 进入 Director 就等于 Child 已经更新吗？**答案：** 不等于。还要看当前树、组件方法、启用和登记状态，以及更新块有没有被跳过。
- **应用：** 每次打开界面都要更新数据，放在 `start` 吗？**答案：** 对同一实例用 `onEnable` 或显式打开逻辑，重开不重新执行已完成的 `start`。
- **排错：** 一帧里连续改 x、y、缩放，能从三次写入推出三次世界矩阵重算吗？**答案：** 不能。写入可能只标脏，是否在中间读取最新世界结果会改变计算时机。

**小结：** 游戏提供帧机会，Director 协调场景，组件符合条件才获得调用。下一课跟随移动脚本和相机，拆开一次真正的帧。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：10 活动按钮复盘](../s10_board_states/README.md) · [下一课：12 一帧的顺序](../s12_director_tick/README.md)
