# 第 15 课｜scheduleOnce 传 0，为什么这一轮没有回调？

> Creator 3.8.7 · Web ｜ 组件调度、通用 Scheduler 和计时器的首次更新

领取成功后，想让“已领取”提示稍后出现。脚本在 `start` 中调用 `this.scheduleOnce(show, 0)`，同时保留一条 `update` 日志。你知道定时器所在的系统会在组件 update 之后运行，于是预测本帧就能看到提示。断点证明 Scheduler 确实进了，可 `show` 一次都没有执行。少看了哪一层？

## 名字都带 Scheduler，入口却不同

[Director.tick](../../engine/3.8.7engine/cocos/game/director.ts#L778) 先调组件调度器的 `startPhase` 和 `updatePhase`，再遍历已注册系统。普通组件的 `update` 由 [ComponentScheduler](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L503) 负责。它不是下文定时器数组中的一项。

[Component.scheduleOnce](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L483) 则展开成 `this.schedule(callback, 0, 0, delay)`。看看 [schedule 的末尾](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L459)：从 Director 拿通用 Scheduler，查询目标暂停状态，再用组件自己作为 target 登记。它在 [Director 初始化](../../engine/3.8.7engine/cocos/game/director.ts#L854) 时已注册为系统。[Scheduler.update](../../engine/3.8.7engine/cocos/core/scheduler.ts#L441) 局部调整 dt，推进自己的负、零、正更新列表，再处理目标下的定时器。不要把这三组列表误认成整个场景的组件队列。

## 计时器第一次收到 dt 做什么？

跟踪一个全新的 [CallbackTimer](../../engine/3.8.7engine/cocos/core/scheduler.ts#L249)。`_elapsed` 初始值不是 0，而是 -1。到 [update 的第一层判断](../../engine/3.8.7engine/cocos/core/scheduler.ts#L282) 就能看出：

- 第一次进入只把累计量和执行计数置零，不吃掉这一轮 dt，也不比较阈值。
- 此后才累加。带初始延迟时第一次达到 delay 就触发，扣掉 delay 并退出首次延迟模式。普通周期达到 interval 时触发一次并清零，并没有循环把所有遗漏周期逐个补齐。
- 有限重复的结束条件是 `_timesExecuted > _repeat`。所以 repeat 为 0 也能执行一次，为 3 则最多四次。回调收到的是 [触发时的累计量](../../engine/3.8.7engine/cocos/core/scheduler.ts#L320)，未必刚好是填写的 interval。

因此先找“第一次进入该 timer.update 是哪次”，再数推进次数。若在组件 `start` 里注册且本帧能被 Scheduler 遍历，本帧完成初始化，下一次有效的 Scheduler 更新才有机会执行零延迟回调。若在本帧调度器已经跑完后才注册，起点又移了一轮。

## 实验：喂入 40、40、70、350、100 毫秒

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
一次，延迟 0: 2@40
一次，延迟 100: 3@110
周期 100，repeat 1: 3@110 4@350
周期 100，持续: 3@110 4@350 5@100
```

`3@110` 表示第三次推进触发，传给回调的是累计 110 毫秒。第一个 40 没有参与相加。第四次虽给了 350，也只记录一次。为方便心算，模型使用整数毫秒，真实 API 用秒；这里只模拟未暂停、回调不重入的情况。

## 为什么重复设置没有重新倒计时？

回到 [定时器登记的查重分支](../../engine/3.8.7engine/cocos/core/scheduler.ts#L625)：同一 target 下找到相同 callback 对象，会更新 interval 后返回，而不是重新初始化 repeat、delay 和累计时间。每次写一个新箭头函数又是另一个对象。确实需要重新计时，就保留同一个函数引用，先 `unschedule` 再登记。

**Web 复验：** 同一脚本的 `start` 和 `lateUpdate` 各登记一个不同的一次性函数，后者只登记一次。给两次注册和两次回调同时打印 `director.getTotalFrames()` 与传入秒数。确认场景未暂停、组件一直启用。想测时间误差时撤掉断点，断点本身会改变 dt。

**练习：** 每秒减 1 的活动倒计时遇上长帧，为什么越来越慢？

**答案：** 回调次数不是逝去的秒数。展示剩余时间应按可信的截止时刻计算，计时器只负责提醒界面重读。下一课改动的不是计时器，而是组件队列本身。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：14 场景接管](../s14_scene_handoff/README.md) · [下一课：16 帧中添加](../s16_midframe_component/README.md)
