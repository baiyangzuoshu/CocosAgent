# 第 21 课｜阶段复习：从游戏启动到一帧结束

Creator 3.8.7 · Web · Stage02<br>
[LevelUp L021 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L021-Stage02阶段复习从启动到一帧结束.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s21_countdown_lab/README.md)

> **复习要点**　重放一帧时，给每次写入和读取标上帧号与实例。关掉目标、停掉写入者和暂停整帧会留下不同记录。

**本课目标：** 从 `director.loadScene('Main')` 和 `this.node.x += 200 * dt` 出发，还原组件为何能运行、这次写入何时被读取、下一帧从哪里来，并能用一份带帧号的记录排除错误解释。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

已经请求 Main，为什么不能在下一行抓取 Player？Player 的位置在 `update` 中变了，画面却慢了一步，应该先查帧率、调度次序，还是另一个位置写入者？

## 1. Stage02 知识树

- **游戏与场景**：Game 取得宿主帧机会；Director 保存当前 Scene 和在途请求；Scene 承载节点与组件。

- **激活与调度**：节点活动与组件开关决定资格；组件调度器维护生命周期回调；Scheduler 接受按目标登记的时间任务。

- **时间与输出**：区分真实间隔、组件步长和局部缩放；`update` 生产状态，`lateUpdate` 读取阶段性结果，变换和渲染再把可见状态交给绘制管线。

## 2. 从启动到一帧结束，沿源码完整回放

1. Web 模板等 `game.init` 完成后调用 `run`。Pacer 安排后续节拍并交付当前机会。

   假定没有启动画面等待，首次启动场景分支发出对 Main 的请求，并不在同一个分支中推进常规 `tick`。

2. `loadScene` 受理后交给 Bundle，成功才写入当前树、激活并启动 Director 动画。激活器分批处理加载和启用，组件按实现的方法登记。

   本实验在下一次节拍前成功接管，真实包未必如此。

3. 常规回调先计算 `dt`，再调用 `Director.tick`。通过 `_invalid` 检查后发 `BEGIN_FRAME`，进入输入分发入口。

   未暂停时发 `BEFORE_UPDATE`，依次处理组件启动与更新、各 System 更新、组件 `lateUpdate`、`AFTER_UPDATE`、延迟销毁和系统 `postUpdate`。

   普通 Scheduler 是一个注册系统。

4. 绘制段在逻辑暂停判断外。`BEFORE_DRAW` 后处理 UI 脏数据，交给 `Root.frameMove`，再发 `AFTER_DRAW`，整理节点变化等状态，最后 `END_FRAME`、帧数加一。

   下一次机会仍由 Pacer 提供。

## 3. 三个 API 各改变了谁？

更新必须有实际方法、已完成登记、节点在活动层级、脚本启用且未退出，帧还得进入相应阶段。

`this.node.x = 100` 的 x setter 交给 `setPosition`，本地状态与脏标记先改变；读取世界位置时才可能触发同步。

`node.active = false` 会沿子树传播。`scheduleOnce(fn, 1)` 给 `CallbackTimer` 一份任务，首次访问只初始化。

这三种操作都不会在这一行同步完成画面呈现。

![暂停 Director 的逻辑时仍可绘制。目标停用后，目标外的脚本仍有机会写入位置。](../../docs/cocos-creator-levelup/21.svg)

## 4. 综合案例：打开页面后倒计时十秒

在 `Canvas / Panel` 放 `RewardButton` 和 `CountDownLabel`，Panel 挂 `PanelController`。

约定每次打开重新计十秒，关闭后终止本轮，而不是按服务器截止时间补算。方法片段假定 `label` 已绑定，`remaining` 为数字。

```ts
onEnable() {
    this.remaining = 10;
    this.label.string = String(this.remaining);
    this.schedule(this.tick, 1);
}
onDisable() { this.unschedule(this.tick); }
tick() {
    this.remaining = Math.max(0, this.remaining - 1);
    this.label.string = String(this.remaining);
    if (!this.remaining) this.unschedule(this.tick);
}
```

`Label.string` 可能进一步标记渲染数据需要更新。停用只是暂停目标，用原函数 `unschedule` 才是撤销。

如果实际要求关掉页面也继续计时，应把刷新时机和剩余量来源分开，按校准后的截止时刻重算。上面按回调次数扣减的版本不能保证跨后台仍和现实时间一致。

<a name="reading"></a>

### 源码精读：从十秒倒计时追到文字刷新和任务退出

**1. 一次回调不一定代表正好过去一秒**<br>
[scheduler.ts:287–292](../../engine/3.8.7engine/cocos/core/scheduler.ts#L287-L292)

```ts
this._elapsed += dt;
if (this._runForever && !this._useDelay) { // standard timer usage
    if (this._elapsed >= this._interval) {
        this.trigger();
        this._elapsed = 0;
    }
```

初始化后的普通无限任务把 `dt` 累加到门槛，触发一次后清零。若累计值从 0.9 跳到 1.2，业务 `tick` 只扣 1，超出的 0.2 不会结转。按回调计数不能代替真实截止时间。

**2. 比较再次写入同一个 10 的路径**<br>
[label.ts:222–235](../../engine/3.8.7engine/cocos/2d/components/label.ts#L222-L235)

```ts
set string (value) {
    if (value === null || value === undefined) {
        value = '';
    } else {
        value = value.toString();
    }

    if (this._string === value) {
        return;
    }

    this._string = value;
    this._markForUpdateRenderData();
}
```

先把空值归为空串，其他输入转成字符串。10 变 9 会标记渲染数据；若重开时仍显示 10，同值判断直接返回。标记发生在写入时，实际绘制还要等帧后段。

**3. 关闭与归零为什么都传原来的 tick**<br>
[component.ts:496–502](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L496-L502)

```ts
public unschedule (callback_fn): void {
    if (!callback_fn) {
        return;
    }

    legacyCC.director.getScheduler().unschedule(callback_fn, this);
}
```

调度器同时收到函数和组件目标。`this.unschedule(this.tick)` 撤的是这个 PanelController 的这份任务；换成刚创建的箭头函数就换了查找对象。仅暂停而不撤销，不等于丢弃本轮进度。

<a name="practice"></a>

## 5. 阶段练习和易错清单

1. **移动练习。** 若 `dt=0.02`，`x += 200 * dt` 改了多少？
2. **层级练习。** Parent 关闭，Child 和 Move 自己都开着，谁仍能更新？
3. **恢复练习。** 回前台位置跳变，只把 `dt` 设成常量行吗？
4. **切换练习。** 返回 true 就能操作 Main 吗？
5. **调度练习。** 每秒刷新需要一个空 `update` 或新线程吗？

<details>
<summary>展开参考答案</summary>

1. 加 4 个局部单位。写出从平台回调到显示的路径，并标出第一次世界变换读取；不应把 `update` 返回当成已经上屏。

2. Child 的 `activeInHierarchy` 为假，挂在它上面的 Move 不能正常更新；但树外脚本仍能持有并修改它。

3. 先比较真实间隔与送给组件的步长，表现可限幅，模拟可分步，权威状态应重同步。
4. 受理不等于接管，要看成功回调和目标脚本的就绪条件。
5. 用低频 `schedule` 即可，关注归属与注销，不要把主线程回调当成后台作业。

</details>

**易错清单：** 不把本地开关当层级结果，不把暂停当注销，不把组件执行次序用于跨系统排序，不把场景接管当成旧树所有引用已消失，不把绘制事件当成显卡计时。

## 6. 面试问答：用反例说明边界

1. Director 是否自己扫描场景找到每一个 update？
2. 晚更新总能拿到最后结果吗？
3. 都不再移动，暂停逻辑和关闭节点有何不同？
4. 为什么离场要主动解绑？

<details>
<summary>展开参考答案</summary>

1. 不需要。激活阶段维护可调度集合；Director 负责进入调度阶段。
2. 只能拿到读取时已经产生的状态。再加一个更晚的写入者就是反例。
3. 关节点只影响这棵树。暂停逻辑还会影响其他正常更新任务，但绘制可能继续。停 Game 又会影响外层帧驱动。
4. 全局目标可能仍持有旧组件；即使 `onDestroy` 到了，旧订阅和异步结果的归属也要自己管理。

</details>

## 7. 综合实验：EngineLoopLab

**Web 复验：** 用 Main 和 MainB 两个场景做切换。在 Main 中用以下四个普通节点搭建 EngineLoopLab，在 MainB 放一组新实例。

不要把记录器也放进即将关闭的目标子树。

- **ProbeRoot**　`LifecycleProbe` 记录加载、启用、启动、停用、销毁；这里的 `EngineLoopProbe` 持有 target，前五次更新打印步长和活动位，并执行 `target.x += 30 * dt`。

- **MovingNode**　作为 target，`MoverProbe` 只记自己的更新资格，不再重复移动。

- **CameraNode**　`CameraProbe.lateUpdate` 读取同一个 target 的 x，区分角色本地值与相机自身值。

- **Controls**　`Pause`、`Toggle`、`Load` 分别控制游戏、节点或探针、场景切换；暂停游戏后保留独立的恢复入口。

先存一帧基线，再分别关 target、开 target 但禁探针、恢复探针但暂停 Director。

接着暂停再恢复 Game，给目标加一次同写 x 的 Tween；最后切场景，核对旧实例销毁和新实例启动。

再把写入者本身移到 MovingNode 对照，观察停用 target 的结果是否改变。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　六帧回放，单看相机与画面

| 帧 | 本轮变化 | 相机读 x | 画面 |
| --- | --- | --- | --- |
| 1 | 正常 | 3 | 3 |
| 2 | 停目标 | 6 | 隐藏 |
| 3 | 停探针 | 6 | 6 |
| 4 | 停逻辑 | 无 | 6 |
| 5 | 补间后写 | 100 | 100 |
| 6 | 新场景 | 3 | 3 |

<details>
<summary>展开完整运行日志</summary>

```text
Panel: 10 10 9 - - 10 10 9
init run Pacer 请求Main Main.onLoad Main.onEnable
帧1 begin start 探针写3 Mover Systems 相机读3 清理 post 画3 end
帧2 begin 探针写6 Systems 相机读6 post 隐藏 end
帧3 begin Mover Systems 相机读6 post 画6 end
帧4 begin 画6 end
无帧
帧5 begin 探针写9 Mover Systems Tween写100 相机读100 post 画100 end
请求后:Main Main.onDisable Main.onDestroy MainB.onLoad MainB.onEnable
帧6 begin start 探针写3 Mover Systems 相机读3 post 画3 end
```

</details>

**日志读法：** 第一行是独立的 Panel 实验。先以 0 步长初始化，之后每次推进 0.5 秒。第 1.5 秒前关闭、第 2.5 秒前重开，`-` 表示隐藏。

新计时器重新初始化，不再沿用旧进度。

其余是 EngineLoopLab 回放。常规帧步长固定 0.1 秒，写入增量为 3；`画` 只代表模型取到的显示值。

为便于对照，基线中先排好外部探针与 Mover 的顺序，并让一个无关对象在第一帧等待清理。

第 2 帧 target 失活，自己的 Mover 不更新，外部探针却仍写到 6。第 3 帧反过来。第 4 帧仅暂停逻辑，仍画 6；停 Game 没有正常帧。

第 5 帧探针先写 9，再注入 Tween 的受控样本 100，相机读后者。末两行模拟成功切换，场景名与帧号不可互相替代。

模型不运行真实加载器、曲线、浏览器或 GPU。

## 8. 故障定位与过关要求

- **全部日志停止**　先查 `game.isPaused()`、平台回调和前后台事件。

  反例：其他组件仍在同帧运行。

- **只有一个组件不动**　先查实例、父链、启用与登记。

  反例：该组件已有更新日志，位置却又被写回。

- **画面晚一帧**　先查同帧写入、相机晚读和变换读取。

  反例：相机已读到新值，就要继续查坐标空间和呈现。

- **切场景内存不降**　先查多轮退出后的稳定值、常驻根与监听持有。

  反例：只有首次缓存增长，后续稳定。

- **恢复位置跳变**　先查恢复首帧 `dt`、真实间隔和其他写入者。

  反例：`dt` 正常但外部同步直接重置了位置。

**交付标准：** 不看答案写一条从启动到帧尾的调用链；附带版本、平台、帧号和对象身份的日志，以及故障定位表。

至少解释组件停更、显示延迟、切场景内存和恢复跳变四个现象，各给一条能推翻自己判断的证据。只运行独立实验时标明是模型推演。

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 20 处源码</summary>

**2. 从启动到一帧结束，沿源码完整回放**

- Web 模板　[application.ejs:24](../../engine/3.8.7engine/templates/launcher/application.ejs#L24)
- run　[game.ts:1031](../../engine/3.8.7engine/cocos/game/game.ts#L1031)
- 安排后续节拍并交付当前机会　[pacer-web.ts:89](../../engine/3.8.7engine/pal/pacer/pacer-web.ts#L89)
- 首次启动场景分支　[game.ts:1066](../../engine/3.8.7engine/cocos/game/game.ts#L1066)
- loadScene　[director.ts:525](../../engine/3.8.7engine/cocos/game/director.ts#L525)
- 写入当前树、激活并启动 Director 动画　[director.ts:474](../../engine/3.8.7engine/cocos/game/director.ts#L474)
- 激活器　[node-activator.ts:158](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L158)
- 按实现的方法登记　[component-scheduler.ts:532](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L532)
- 常规回调　[game.ts:1086](../../engine/3.8.7engine/cocos/game/game.ts#L1086)
- Director.tick　[director.ts:767](../../engine/3.8.7engine/cocos/game/director.ts#L767)
- 注册系统　[director.ts:854](../../engine/3.8.7engine/cocos/game/director.ts#L854)
- 绘制段　[director.ts:798](../../engine/3.8.7engine/cocos/game/director.ts#L798)
- Root.frameMove　[root.ts:468](../../engine/3.8.7engine/cocos/root.ts#L468)

**3. 三个 API 各改变了谁？**

- x setter　[node.ts:1699](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1699)
- 世界位置　[node.ts:1740](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1740)
- 沿子树传播　[node-activator.ts:288](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L288)
- CallbackTimer　[scheduler.ts:282](../../engine/3.8.7engine/cocos/core/scheduler.ts#L282)

**4. 综合案例：打开页面后倒计时十秒**

- Label.string　[label.ts:222](../../engine/3.8.7engine/cocos/2d/components/label.ts#L222)
- 停用　[component-scheduler.ts:407](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L407)
- unschedule　[component.ts:496](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L496)

</details>

## 本课小结

一帧里谁能执行、何时读取、由谁继续推进，都有明确入口。下一阶段从 Scene 和 Prefab 文件开始，追踪这些运行时对象如何还原。

---

[上一课：20 游戏时间](../s20_time_domains/README.md)　·　[下一课：22 还原对象图](../s22_scene_deserialization/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
