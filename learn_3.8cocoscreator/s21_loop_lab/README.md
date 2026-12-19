# 第 21 课｜阶段复盘：榜单重开后，倒计时为什么既加速又过期不准？

> Creator 3.8.7 · Web ｜ 第二阶段验收：把用户操作放回帧循环

同一条悬赏还剩四秒。打开榜单，关掉，再打开，数字有时一次跳两格。到了服务端拒绝领取的时刻，界面却还写着“剩余 1 秒”。测试把它们合成一个问题：“定时器不准。”你的任务是设计对照，证明这是一个原因还是两个原因。

## 先交一份预测，再读答案

本课反复切换同一个 Board 的 `active`，不切场景，不销毁 Clock。活动节点上的脚本有如下片段，`remaining` 初值为 4，单位是秒：

```ts
onEnable() {
    this.schedule(() => {
        this.remaining -= 0.5;
        this.refreshLabel();
    }, 0.5);
}
```

`onDisable` 中没有取消。请在纸上区分三件事：关榜时有没有回调，重新启用后有几个定时器，每次回调应该怎样得到剩余时间。最后再问为什么 `start` 的日志没重复，却出现了重复回调。

## 从 UI 操作倒查到两个队列

1. 关闭 Board 让 Clock 退出活动层级。[组件调度器](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L407) 移除组件更新并通知 Scheduler。[pauseTarget](../../engine/3.8.7engine/cocos/core/scheduler.ts#L1078) 修改暂停状态，还保留目标下的定时器。**看不见回调，不代表已经注销。**
2. 重开时再次进入 `onEnable`。每次执行箭头表达式都会创建不同的函数对象。[查重条件](../../engine/3.8.7engine/cocos/core/scheduler.ts#L625) 按同一目标里的函数身份匹配，不能识别两段“长得相同”的业务意图。[恢复目标](../../engine/3.8.7engine/cocos/core/scheduler.ts#L1110) 让旧计时器也能工作。`start` 则有独立的[只执行一次条件](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L532)。
3. [本帧顺序](../../engine/3.8.7engine/cocos/game/director.ts#L780) 是组件 update、系统更新、组件晚更新。旧定时器保留累计状态，新定时器[第一次进入只初始化](../../engine/3.8.7engine/cocos/core/scheduler.ts#L282)。所以复开第一轮可能只有旧回调，下次才显出两份。日志观察太短容易误判。
4. 即使回调不重复，关榜期间现实时间还在流逝，逐次减 0.5 的做法不会自动补偿。这是另一条故障链。文字刷新后，还要等待 [UI 脏数据消费和绘制入口](../../engine/3.8.7engine/cocos/game/director.ts#L798)，不能用画面变化次数反推调用次数。

## 实验：同一操作脚本，三种改法

在本课目录运行[独立实验](src/main.ts)。为方便手算，八次推进间隔都是 500 毫秒，1 秒时关榜，2.5 秒时重新打开，操作都在对应时刻的推进之后发生。截止时刻为 4000 毫秒。

```powershell
deno run src/main.ts
```

```text
重复注册: 1 1 2 2 | 1000 ms
只修注册: 1 0 1 1 | 2500 ms
再修时间源: 1 0 1 1 | 0 ms
```

四列是第 2、6、7、8 帧的定时器回调次数，不包含主动刷新。竖线右边是最后一次显示值。逐个核对：

- 首次开榜，第 1 帧初始化，第 2 帧扣 500。关榜期间三帧都不触发。旧计时器恢复后第 6 帧扣一次，第 7、8 帧各扣两次，总计六次，剩 1000。
- 只修注册后，旧计时器已撤销。第 6 帧只有新计时器初始化，八帧总共只扣三次，剩 2500。**修掉加速，反而更晚过期**，足以推翻“只要回调唯一，时间就准确”。
- 最后一组保持同样次数，改为开榜立即取一次当前剩余时间，以后每次提醒都重新计算 `max(0, deadline - now)`。本组恰在截止时刻刷新为 0。若刷新间隔跨过截止时刻，画面仍可能短暂滞后，提交时应独立校验。

这是手动驱动的简化调度模型，不会真的等待四秒，不承担网络对时、真实渲染和资源加载。实际游戏应采用校准后的时间，并以服务端结算为准。

## 把修正接回组件

```ts
private refresh = () => {
    const ms = Math.max(0, this.deadlineMs - this.serverNowMs());
    this.label.string = String(Math.ceil(ms / 1000));
};
onEnable() {
    this.refresh();
    this.schedule(this.refresh, 0.5);
}
onDisable() {
    this.unschedule(this.refresh);
}
```

这是组件片段，假定截止时间、时钟和 Label 已绑定。[unschedule](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L496) 使用原函数和原目标。若数据晚到，应在绑定完成时主动刷新；不要拿默认的 0 当作真实过期结论。

## Web 验收与参考答案

让外部 Controls 记录 `onLoad`、`onEnable`、`start`、`onDisable`、定时器回调、`lateUpdate` 和 `BEFORE_DRAW`，每行加实例标识、帧号、任务编号、注册代次和实际时间。先开关三次，再单独制造长帧；不要同时换场景。预期同一实例只首次加载和启动，启用次数跟打开次数走，关闭后没有本目标的计时推进。若开关后出现新实例，先查谁在重复创建。

**闭卷题：** 如果每次不是关榜，而是彻底切走场景，还能沿用“旧定时器一定会恢复”的结论吗？

**答案：** 不能。先查旧对象是暂时失活、已销毁还是挂在常驻根下，再确认哪处持有回调。能解释两次对照各排除了什么、能在快照中指出暂停与注销的区别，才算通过本阶段。下一课从文件里的身份开始，追踪场景和按钮怎样成为真正的运行时对象。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：20 时间来源](../s20_time_domains/README.md) · [下一课：22 场景还原](../s22_scene_deserialization/README.md)
