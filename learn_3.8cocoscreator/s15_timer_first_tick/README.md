# 第 15 课｜Scheduler 和 ComponentScheduler 分别负责什么

Creator 3.8.7 · Web · Stage02<br>
[LevelUp L015 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L015-Scheduler和ComponentScheduler分别负责什么.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s15_callback_timer/README.md)

> **关键点**　组件调度器负责生命周期，通用调度器负责按目标登记的任务。任务是否随界面暂停，要看它登记给了谁。

**本课目标：** 分辨生命周期队列与通用时间任务，能解释为什么空 `update` 也有成本，为什么直接向 Scheduler 登记并不保证任务脱离组件寿命。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

一张列表有 100 个 Item，每个 Item 都在 `update` 里扣时间、格式化并设置 Label，但屏幕只显示整秒。引擎怎样找到每帧要调用的对象？

若改成一个管理器每秒刷新可见项，省掉的究竟是哪部分？

## 1. 先看两类登记，再看一帧中的相遇点

假设场景有一万个节点，只有三百个组件实现逐帧更新。若每次都遍历所有节点寻找方法，很多检查与本帧状态无关。

引擎在组件激活、停用时维护调用集合，这不等于渲染器也不需要遍历场景。

1. **组件调度。** 激活器安排首次加载和启用，之后 `ComponentScheduler` 接收可用组件。

   登记时分别查 `internalStart`、`internalUpdate`、`internalLateUpdate`，这些内部访问器对应项目脚本里的三个生命周期方法。

2. **普通调度。** `Component.schedule` 使用 `director.getScheduler()`，目标是当前组件；`scheduleOnce` 用首次延迟和零次额外重复表示一次性任务。

   `Scheduler.update` 先处理自己的优先级列表，再推进各目标的计时器。

3. **相遇的位置。** 普通 Scheduler 是 Director 初始化时登记的 System，本路径优先级为 200。

   `tick` 在组件 `update` 之后、`lateUpdate` 之前遍历系统，组件执行次序不负责给系统排序。

## 2. 任务频率和目标寿命是两个选择

持续移动要读每帧 `dt`，用 `update` 更直接。一秒刷新一次、延时打开窗口可以用 `schedule` 或 `scheduleOnce`。

普通调度仍在主线程的帧内，不保证到点立即执行，也不会把繁重工作移到其他线程。

`CallbackTimer` 首次只把累计量从 -1 变为 0，之后才累加；周期到达时最多触发一次。不要拿回调次数当现实经过秒数。

组件停用时，调度器撤销更新登记，并让 `pauseTarget` 暂停这个目标下已有的计时器。

因此直接取 Scheduler 却仍传 `this`，不能得到一只独立于页面的“全局时钟”。如果计时必须跨页面继续，用树外的独立组件作为目标，并让它负责清理。暂停不等于注销。

![心跳每秒一次，页面在三秒后关闭，登记给独立服务的心跳仍能到达第四秒。](../../docs/cocos-creator-levelup/15.svg)

<a name="reading"></a>

### 源码精读：0.5 秒任务和独立心跳，分别由谁计时？

**1. 从 schedule 的第二个实参找主人**<br>
[component.ts:465–467](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L465-L467)

```ts
const paused = scheduler.isTargetPaused(this);

scheduler.schedule(callback, this, interval, repeat, delay, paused);
```

组件把 `this` 作为目标传给 Scheduler，还读取这个目标的暂停状态。即使回调的名字叫心跳，只要从页面组件这样登记，它仍受页面这份调度记录控制。

**2. 把第一拍和第一次触发分开**<br>
[scheduler.ts:282–292](../../engine/3.8.7engine/cocos/core/scheduler.ts#L282-L292)

```ts
public update (dt: number): void {
    if (this._elapsed === -1) {
        this._elapsed = 0;
        this._timesExecuted = 0;
    } else {
        this._elapsed += dt;
        if (this._runForever && !this._useDelay) { // standard timer usage
            if (this._elapsed >= this._interval) {
                this.trigger();
                this._elapsed = 0;
            }
```

`_elapsed` 为 −1 时只初始化，连 `+= dt` 都不会走。之后无限重复且无延迟的任务才检查 0.5 秒门槛。若一次累计到 0.6，只触发一次就清零，多出的 0.1 不会留给下一轮。

**3. 对照首次延迟 1.2 秒的分支**<br>
[scheduler.ts:294–311](../../engine/3.8.7engine/cocos/core/scheduler.ts#L294-L311)

```ts
if (this._useDelay) {
    if (this._elapsed >= this._delay) {
        this.trigger();

        this._elapsed -= this._delay;
        this._timesExecuted += 1;
        this._useDelay = false;
    }
} else if (this._elapsed >= this._interval) {
    this.trigger();

    this._elapsed = 0;
    this._timesExecuted += 1;
}

if (this._callback && !this._runForever && this._timesExecuted > this._repeat) {
    this.cancel();
}
```

达到 `_delay` 才执行第一次回调。这里减去延迟而不是把累计时间清零，再计次、关掉延迟开关。`scheduleOnce` 的 `_repeat` 为 0。首次触发后计数到 1，满足大于 0 的取消条件，任务不再重复。

**4. 停用页面时究竟暂停了哪一项**<br>
[scheduler.ts:1078–1090](../../engine/3.8.7engine/cocos/core/scheduler.ts#L1078-L1090)

```ts
public pauseTarget (target: ISchedulable): void {
    assertID(Boolean(target), 1503);
    const targetId = target.uuid || target.id;
    if (!targetId) {
        errorID(1510);
        return;
    }

    // customer selectors
    const element = this._hashForTimers[targetId];
    if (element) {
        element.paused = true;
    }
```

按目标查出的计时记录被标为暂停，并没有把所有目标一起暂停。实验第四秒只有独立服务收到心跳，关键是服务使用另一份目标记录，而不是它的间隔比较长。

## 3. 回到 100 个倒计时

先标记每帧方法调用数，再标记实际格式化的行数。

100 个 Item 连跑 60 帧，就是 6000 次 `update`；若一个管理器按帧累计，满一秒只刷新 12 个可见项，就是 60 次管理器调用与 12 次行处理。

两种计数不能直接换算成耗时。若每个 Item 都需要平滑进度条，改成整秒跳变反而破坏需求。

## 4. SchedulerProbe：三种登记来源

**Web 复验：** 把 SchedulerProbe 挂在活动节点上，另设一个不随该节点停用的 `service` 组件。

用不同函数打标，分开记录 `update`、下列三种登记及 `onDisable`。

先在 `onLoad` 登记一次，约 3 秒后关闭节点，再等 1 秒；对照组只把最后一行的目标改为 `service`。

```ts
this.schedule(this.halfSecond, 0.5);
this.scheduleOnce(this.onceOnly, 1.2);
const scheduler = director.getScheduler();
scheduler.schedule(this.heartbeat, this, 1, macro.REPEAT_FOREVER, 0, false);
```

这些是组件内片段，`director` 与 `macro` 从 `cc` 导入。`heartbeat` 只打印时间，不依赖旧目标的字段。

底层调用刻意传齐六个参数：3.8.7 的三到五实参简写分支会把第四项当作暂停标志，而不是按完整签名保留 `repeat`。

测试结束按原函数和实际目标注销，独立服务的任务不会由旧页面自动善后。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　关闭页面后，谁仍有心跳

| 心跳目标 | 前 3 秒 | 第 4 秒 |
| --- | --- | --- |
| 同一组件 | 3 次 | 无 |
| 独立服务 | 3 次 | 1 次 |

<details>
<summary>展开完整运行日志</summary>

```text
同一组件: 30 6 1200 1000,2000,3000
独立服务: 30 6 1200 1000,2000,3000,4000
列表: 逐项/管理器/可见行 6000 60 12
```

</details>

**日志读法：** 模型先用 `dt=0` 让定时器完成初始化，之后每 100 ms 推进一次。前三列数字分别是每帧更新数、半秒回调数和一次性回调的触发毫秒；最后一列是心跳出现的时刻。

3 秒这轮处理完才关闭页面。实际 Web 中用秒计时，还有浮点和帧间隔差异。最后一行另算列表成本，不是跑分。

<a name="practice"></a>

## 练习

1. **概念：** `update(){}` 什么也不做，能否零成本保留？
2. **应用：** 每 0.1 秒刷金币的界面已经不可见，如何排除无用工作？
3. **排错：** 节点关闭后还有心跳，说明层级失活失效吗？

<details>
<summary>展开参考答案</summary>

1. 它仍是可登记的方法，会有队列维护和调用开销。
2. 将任务归属页面，用原函数成对登记和注销；若只是透明或被盖住，还要显式暂停刷新。相同文本不重复写回。
3. 先比对目标身份、最后一次有效时刻与在途异步回调，再决定查哪一层。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 12 处源码</summary>

**1. 先看两类登记，再看一帧中的相遇点**

- 激活器　[node-activator.ts:158](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L158)
- ComponentScheduler　[component-scheduler.ts:392](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L392)
- 登记时　[component-scheduler.ts:532](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L532)
- Component.schedule　[component.ts:450](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L450)
- scheduleOnce　[component.ts:483](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L483)
- Scheduler.update　[scheduler.ts:441](../../engine/3.8.7engine/cocos/core/scheduler.ts#L441)
- Director 初始化时登记的 System　[director.ts:854](../../engine/3.8.7engine/cocos/game/director.ts#L854)
- tick　[director.ts:780](../../engine/3.8.7engine/cocos/game/director.ts#L780)

**2. 任务频率和目标寿命是两个选择**

- CallbackTimer　[scheduler.ts:282](../../engine/3.8.7engine/cocos/core/scheduler.ts#L282)
- 组件停用　[component-scheduler.ts:407](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L407)
- pauseTarget　[scheduler.ts:1078](../../engine/3.8.7engine/cocos/core/scheduler.ts#L1078)

**4. SchedulerProbe：三种登记来源**

- 3.8.7 的三到五实参简写分支　[scheduler.ts:597](../../engine/3.8.7engine/cocos/core/scheduler.ts#L597)

</details>

## 本课小结

逐帧方法看组件队列，时间任务看目标和累计量。下一课追踪同一实例如何加入、退出并重新进入这些集合。

---

[上一课：14 场景接管](../s14_scene_handoff/README.md)　·　[下一课：16 登记与移除](../s16_midframe_component/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
