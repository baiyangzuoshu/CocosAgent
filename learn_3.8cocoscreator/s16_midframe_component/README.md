# 第 16 课｜在 update 里加组件，它的 start 算哪一帧？

> Creator 3.8.7 · Web ｜ 同步激活、延迟登记与首次执行

榜单滚到末尾时，列表脚本在 `update` 中给一个已激活的节点动态添加 `Pulse`，用它高亮新任务。日志显示 `Pulse.onLoad` 比 `addComponent` 的下一行更早，而 `Pulse.start` 和创建者的 `update` 帧号相同，`Pulse.update` 却要等下一帧。三个观察并不冲突。

## 先把“添加”拆成两个问题

**实例什么时候存在并被激活？** [Node.addComponent](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1126) 构造组件、绑定节点并写入列表。若节点已经 `activeInHierarchy`，在返回实例前会调用 `activateComp`。看 [没有批量 invoker 时的路径](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L210)，`onLoad` 可以直接运行；符合启用条件时，[enableComp](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L436) 也可能直接执行 `onEnable`。

**实例什么时候进入逐帧队列？** [ComponentScheduler._onEnabled](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L392) 检查 `_updating`。如果正在推进，加入 `_deferredComps`；否则立即登记。延迟的是登记工作，而不是从 `new` 开始的整个过程。这样普通 `update` 循环不会因为刚创建了一个同类对象就不断扩大本次调用范围。

## 一帧里不止一次处理新组件

顺着源码分别追踪两个插入位置。假设 Pulse 默认启用，三个逐帧回调都存在，过程中没有再禁用或创建其他组件。

- 在创建者 `start` 中加入：[startPhase](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L473) 先打开 `_updating`，调用原来的 start 队列，然后还有一次 `_startForNewComps()`。新登记的 Pulse 能赶上本帧后面的 update、lateUpdate。
- 在创建者 `update` 中加入：刚才那次机会已经过去。[lateUpdatePhase](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L512) 先执行当前的晚更新队列，然后关闭 `_updating`，再处理新组件。Pulse 这时能在本帧 start，却已经错过本帧的两种更新。

[_startForNewComps](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L525) 不只把待登记对象移到正式队列，它还调用 `startInvoker.invoke()`。只看“下一帧开始运行”这句注释，很容易漏掉这个细节。`start` 和首次 `update` 不应合成一个时间点。

## 实验：只改创建发生在哪个回调

在本课目录运行[独立实验](src/main.ts)。输出只跟踪 Pulse 和创建函数返回，不打印原有组件的每一步：

```powershell
deno run src/main.ts
```

```text
从 start 加: 1.load 1.enable 1.return 1.start 1.update 1.late 2.update 2.late
从 update 加: 1.load 1.enable 1.return 1.start 2.update 2.late
```

两个序列里 `load` 都早于 `return`。模型只保留一个新增对象与两个登记点，没有实现批量激活、反复启停、装饰器排序或在新增组件 `start` 中再添加组件的递归情况。

## 实际故障：为什么 onLoad 拿到的是默认编号？

```ts
const pulse = activeCard.addComponent(Pulse);
pulse.taskId = taskId;
```

若 `Pulse.onLoad` 已经发起针对任务编号的查询，第二行才写入数据当然太晚。可以让 `onLoad` 只做与参数无关的准备，明确调用 `pulse.bindTask(taskId)` 之后才开始依赖编号的行为。另一种受控做法是在未进入活动层级的节点上完成装配后再激活，但先确认不会影响其他组件。

**Web 复验：** 在同一活动节点上分别由 `start` 和第一次 `update` 添加，全程记录 `director.getTotalFrames()`。添加前后各打一条日志，Pulse 的 `onLoad`、`onEnable`、`start`、`update`、`lateUpdate` 各自打印。重载场景再做第二组，避免把已存在实例与新实例混在一起。

**练习：** 如果在 `AFTER_UPDATE` 回调中添加，还会赶上本帧末尾那次 start 吗？

**答案：** 普通路径下不会。该事件在 `lateUpdatePhase` 返回后才发出，此时可直接登记，但本帧两处启动机会都已过去。下一课处理已经在同一队列中的多个组件谁先执行。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：15 定时器](../s15_timer_first_tick/README.md) · [下一课：17 组件次序](../s17_execution_order/README.md)
