# 第 12 课｜Director.tick：一帧到底怎么跑

Creator 3.8.7 · Web · Stage02<br>
[LevelUp L012 原课：Director.mainLoop：一帧到底怎么跑](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L012-Director.mainLoop一帧到底怎么跑.html)<br>
[2.4.15 同课](../../learn_2.4cocoscreator/s12_director_loop/README.md)

> **关键点**　在普通未暂停帧中，角色先在 `update` 写入位置，相机在 `lateUpdate` 读取。清理和绘制还有各自的时点。

**本课目标：** 按本版 Web 调用顺序还原一帧，解释角色移动、相机跟随、延迟销毁与渲染的关系，区分哪些条件只挡住逻辑，哪些会挡住整帧。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

在 `Canvas / GameRoot` 下放两个同父节点 Player 与 FollowCamera，给 Player 挂 `PlayerMove`。

都在活动层级，脚本已启用，游戏没有暂停。Player 在 `update` 写 x，FollowCamera 在 `lateUpdate` 读取 Player。

哪一刻相机可以拿到新值？哪一刻才能说画面已更新？

![正常帧中，组件更新之后是调度或系统更新，再晚更新。延迟销毁早于绘制。](../../docs/cocos-creator-levelup/12-38.svg)

## 1. 帧从哪里来，到哪里结束？

`Pacer` 安排后续机会并调用 Game 注册的回调。普通启动完成后，Game 在交给 Director 之前算好秒数。

不要给 `tick` 直接传浏览器的毫秒时间戳，也不要把 mainLoop 兼容入口当作帧主体。这里没有业务层递归。

1. tick 帧首先看 `_invalid`。通过才发 `BEGIN_FRAME`，按环境调用输入分发入口。

   普通 Web 的输入可以立即派发，看到这一行不能断言所有触摸都在帧首到达。

2. 未暂停时，发 `BEFORE_UPDATE`、处理组件启动与更新，再逐个调用系统 `update`；Scheduler、动画、Tween 分别由各自系统推进。

   之后才有组件 `lateUpdate`、`AFTER_UPDATE`、延迟销毁和系统 `postUpdate`。

3. 绘制与帧尾在暂停判断之外：`BEFORE_DRAW`、UI 脏数据刷新、`Root.frameMove`、`AFTER_DRAW`，然后整理节点和容器，发 `END_FRAME`，最后帧数加一。

   `stopAnimation` 所设置的 `_invalid` 与内部逻辑暂停是两层不同条件。

<a name="reading"></a>

### 源码精读：PlayerMove 写完后，FollowCamera 一定读到原值吗？

**1. 找出两次组件调用中间的写入机会**<br>
[director.ts:775–786](../../engine/3.8.7engine/cocos/game/director.ts#L775-L786)

```ts
if (!this._paused) {
    this.emit(DirectorEvent.BEFORE_UPDATE);
    // Call start for new added components
    this._compScheduler.startPhase();
    // Update for components
    this._compScheduler.updatePhase(dt);
    // Update systems
    for (let i = 0; i < this._systems.length; ++i) {
        this._systems[i].update(dt);
    }
    // Late update for components
    this._compScheduler.lateUpdatePhase(dt);
```

在 `updatePhase` 与 `lateUpdatePhase` 之间，Director 用同一个 `dt` 依次更新系统。第一帧相机读到 2 的前提是中途没有动画或补间改写这个位置。

**2. 沿着暂停分支的右花括号往下看**<br>
[director.ts:788–801](../../engine/3.8.7engine/cocos/game/director.ts#L788-L801)

```ts
    this.emit(DirectorEvent.AFTER_UPDATE);
    // Destroy entities that have been removed recently
    CCObject._deferredDestroy();

    // Post update systems
    for (let i = 0; i < this._systems.length; ++i) {
        this._systems[i].postUpdate(dt);
    }
}

this.emit(DirectorEvent.BEFORE_DRAW);
uiRendererManager.updateAllDirtyRenderers();
this._root!.frameMove(dt);
this.emit(DirectorEvent.AFTER_DRAW);
```

延迟销毁后还有系统 `postUpdate`。第 796 行结束暂停判断，脏 UI 更新和 `frameMove` 在外面。第三帧只暂停 Director 仍能画 4；第四帧系统和相机恢复，移动脚本未写入，读数还是 4。

## 2. 从这一帧到下一帧

让 PlayerMove 以每秒 100 个单位移动，起点为 0。若 `dt` 为 0.02 秒，`this.node.x += 100 * dt` 把 x 改为 2。

写 x 转到 `setPosition`，改本地状态并传播变换标记。若先读 `worldPosition`，还可能在绘制前触发世界变换更新。

无论哪条路，写入这一行都没有直接提交 GPU。FollowCamera 只读 Player，若没有后写者，晚更新便应拿到 2；相机和玩家不在同一父空间时还要换算坐标。

把暂停放在 `update` 内部，代码已经通过这一次暂停检查，后面的调度仍可能执行；下一帧才跳过更新块。

反过来，如果 `PlayerMove.enabled = false`，它自己的后续调用可能立即被撤下，已经开始的函数却不会自动退出。

请求销毁后还要等清理点，不要把失活、清理和内存释放合成一步。

## 3. 对照实验：移动不稳是帧率还是调用次序？

先从无暂停开始。第二帧在 PlayerMove 内请求逻辑暂停；第三帧维持暂停；第四帧恢复逻辑但停用 PlayerMove；第五帧关闭 GameRoot。

另放一个不相关对象在第二帧等待清理。每个普通步长都是 20 ms，日志里的 `x` 表示相机读取的**玩家局部值**。最后比较每次固定加 5 和每秒走 300 的结果。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　跟随相机与实际绘制

| 帧 | 写入 x | 相机读 x | 绘制 |
| --- | --- | --- | --- |
| 1 | 2 | 2 | 2 |
| 2 | 4 | 4 | 4 |
| 3 | 暂停 | 暂停 | 4 |
| 4 | 无 | 4 | 4 |
| 5 | 无 | 无 | 隐藏 |

<details>
<summary>展开完整运行日志</summary>

```text
1: begin start update2 systems late:x2 post draw2 end
2: begin update4 systems late:x4 清理 post draw4 end
3: begin draw4 end
4: begin systems late:x4 post draw4 end
5: begin systems post 隐藏 end
30、60 次更新，按帧/按秒: 150/300 300/300
```

</details>

第三次绘制仍有玩家，第四次相机还能读数，第五次两条组件日志都停了。`start` 代表 PlayerMove 的首次启动。

模型只列关键调用点，把渲染简化成读取一个可见值，不模拟实际像素、引擎输入与主线程开销。

**Web 复验：** 两个脚本都记 `onLoad`、`onEnable`、`start` 及前几次更新，记录平台、帧号、`dt` 和读写位置。

每轮只动一个条件，比较停脚本、关父树、重开父树和 `game.pause()`。重开不应重复已完成的 `start`，全局暂停要从外部恢复。

查卡顿时撤掉逐帧打印，在 Performance 中分别展开脚本调度、变换和绘制栈。

<a name="practice"></a>

## 综合练习

1. **概念：** 谁执行 PlayerMove？
2. **应用：** 只关 GameRoot 能代替停游戏吗？
3. **排错：** 切后台 5 秒，恢复后能直接给角色补 5 秒位移吗？

<details>
<summary>展开参考答案</summary>

1. 平台提供机会，Game 送帧，Director 进入组件阶段，实际由组件调度器调用。相机晚更新不等于本帧最后一条指令。

2. 不能。Player 自身 `active` 可以仍为真，层级已失活；树外的任务仍可推进。只停移动脚本又不会让 Player 自动消失。

3. 先看实际步长与可见性事件。它可能被重置、替换或保留；即便数值准确，运动也可能需要限幅或重同步。不能把 `dt` 当成某段脚本的耗时。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 11 处源码</summary>

**1. 帧从哪里来，到哪里结束？**

- Pacer　[pacer-web.ts:89](../../engine/3.8.7engine/pal/pacer/pacer-web.ts#L89)
- 交给 Director 之前　[game.ts:1086](../../engine/3.8.7engine/cocos/game/game.ts#L1086)
- mainLoop 兼容入口　[director.ts:752](../../engine/3.8.7engine/cocos/game/director.ts#L752)
- tick 帧首　[director.ts:767](../../engine/3.8.7engine/cocos/game/director.ts#L767)
- 立即派发　[input.ts:113](../../engine/3.8.7engine/cocos/input/input.ts#L113)
- 未暂停时　[director.ts:775](../../engine/3.8.7engine/cocos/game/director.ts#L775)
- 绘制与帧尾　[director.ts:798](../../engine/3.8.7engine/cocos/game/director.ts#L798)
- Root.frameMove　[root.ts:468](../../engine/3.8.7engine/cocos/root.ts#L468)

**2. 从这一帧到下一帧**

- 写 x　[node.ts:1699](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1699)
- setPosition　[node.ts:2422](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2422)
- worldPosition　[node.ts:1740](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1740)

</details>

## 本课小结

先定位帧阶段，再判断读写和暂停发生的先后。下一课看 Director 如何长期保存这些运行条件。

---

[上一课：11 游戏启动](../s11_pacer_startup/README.md)　·　[下一课：13 Director 分工](../s13_system_order/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
