# 第 12 课｜Director.mainLoop：一帧到底怎么跑

> Creator 2.4.15 · Web · Stage02 ｜ [LevelUp L012 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L012-Director.mainLoop一帧到底怎么跑.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s12_director_tick/README.md)

**本课目标：** 按本版 Web 调用顺序还原一帧，解释角色移动、相机跟随、延迟销毁与渲染的关系，区分哪些条件只挡住逻辑，哪些会挡住整帧。

在 `Canvas / GameRoot` 下放两个同父节点 Player 与 FollowCamera，给 Player 挂 `PlayerMove`。都在活动层级，脚本已启用，游戏没有暂停。Player 在 `update` 写 x，FollowCamera 在 `lateUpdate` 读取 Player。哪一刻相机可以拿到新值？哪一刻才能说画面已更新？

## 1. 帧从哪里来，到哪里结束？

[cc.game 的 Web 回调](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L318)先预约下一次，符合条件才调 `cc.director.mainLoop(now)`。它不是自己在函数尾部递归。普通非编辑器分支接收的是**毫秒时间戳**，由 [calculateDeltaTime](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L202) 计算秒数。另一个 [CC_EDITOR 函数体](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L75) 接收 `deltaTime, updateAnimate`，不要拿它解释 Web 游戏。

1. [帧首](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L104)排除待清空 Director 的特殊路径，计算步长并检查暂停。未暂停发 `BEFORE_UPDATE`，先处理尚未启动的组件，再执行已登记的 `update`。
2. [普通 Scheduler](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L125) 推进已登记的动作管理器与到期定时器，然后才调用组件 `lateUpdate`。这里没有重新检查 Director 暂停位。接着发 `AFTER_UPDATE`，执行延迟销毁。
3. [绘制段](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L138)在暂停判断外：先 `BEFORE_DRAW`，再把当前树和步长交给 [renderer](../../engine/2.4.15engine/cocos2d/core/renderer/index.js#L126)，返回后 `AFTER_DRAW`，整理事件监听并累加帧数。监听整理不是说触摸一定在帧尾发出。

## 2. 从这一帧到下一帧

让 PlayerMove 以每秒 100 个单位移动，起点为 0。若 `dt` 为 0.02 秒，`this.node.x += 100 * dt` 把 x 改为 2。[写 x](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L924)更新本地数据并标脏。[读取世界变换](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3118)可提前同步；WebGL 绘制时也有 [RenderFlow 的变换路径](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L35)。无论哪条路，写入这一行都没有直接提交 GPU。FollowCamera 只读 Player，若没有后写者，晚更新便应拿到 2；相机和玩家不在同一父空间时还要换算坐标。

把暂停放在 `update` 内部，代码已经通过这一次暂停检查，后面的调度仍可能执行；下一帧才跳过更新块。反过来，如果 `PlayerMove.enabled = false`，它自己的后续调用可能立即被撤下，已经开始的函数却不会自动退出。请求销毁后还要等清理点，不要把失活、清理和内存释放合成一步。

## 3. 对照实验：移动不稳是帧率还是调用次序？

先从无暂停开始。第二帧在 PlayerMove 内请求逻辑暂停；第三帧维持暂停；第四帧恢复逻辑但停用 PlayerMove；第五帧关闭 GameRoot。另放一个不相关对象在第二帧等待清理。每个普通步长都是 20 ms，日志里的 `x` 表示相机读取的**玩家局部值**。最后比较每次固定加 5 和每秒走 300 的结果。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
1: start update2 scheduler late:x2 draw2 afterDraw
2: update4 scheduler late:x4 清理 draw4 afterDraw
3: draw4 afterDraw
4: scheduler late:x4 draw4 afterDraw
5: scheduler 隐藏 afterDraw
30、60 次更新，按帧/按秒: 150/300 300/300
```

第三次绘制仍有玩家，第四次相机还能读数，第五次两条组件日志都停了。`start` 代表 PlayerMove 的首次启动。模型只列关键调用点，把渲染简化成读取一个可见值，不模拟实际像素、引擎输入与主线程开销。

**Web 复验：** 两个脚本都记 `onLoad`、`onEnable`、`start` 及前几次更新，记录平台、帧号、`dt` 和读写位置。每轮只动一个条件，比较停脚本、关父树、重开父树和 `cc.game.pause()`。重开不应重复已完成的 `start`，全局暂停要从外部恢复。查卡顿时撤掉逐帧打印，在 Performance 中分别展开脚本调度、变换和绘制栈。

## 综合练习与答案

- **概念：** 谁执行 PlayerMove？**答案：** 平台提供机会，Game 送帧，Director 进入组件阶段，实际由组件调度器调用。相机晚更新不等于本帧最后一条指令。
- **应用：** 只关 GameRoot 能代替停游戏吗？**答案：** 不能。Player 自身 `active` 可以仍为真，层级已失活；树外的任务仍可推进。只停移动脚本又不会让 Player 自动消失。
- **排错：** 切后台 5 秒，恢复后能直接给角色补 5 秒位移吗？**答案：** 先看实际步长与可见性事件。它可能被重置、替换或保留；即便数值准确，运动也可能需要限幅或重同步。不能把 `dt` 当成某段脚本的耗时。

**小结：** 先定位帧阶段，再判断读写和暂停发生的先后。下一课看 Director 如何长期保存这些运行条件。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：11 游戏启动](../s11_game_boot/README.md) · [下一课：13 Director 分工](../s13_manager_priority/README.md)
