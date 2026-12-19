# 第 16 课｜组件生命周期如何注册、启用和移出调度队列

> Creator 2.4.15 · Web · Stage02 ｜ [LevelUp L016 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L016-组件生命周期如何注册和调用.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s16_midframe_component/README.md)

**本课目标：** 从创建实例追到第一次更新，再观察退出、重启和销毁。能通过回调和队列证据判断一份工作究竟属于实例还是一次打开过程。

同一个弹窗反复打开。第一次能正常显示，第二次收不到 `reward-change`；把注册位置换了一下，第三次反而收到三遍。究竟是组件又创建了，还是同一个实例重新进了调度队列？

## 1. 对象已经存在，为什么还不能 update？

[BaseNode.addComponent](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L931) 构造实例，绑定 `node` 并放进列表，已经活动时会在返回前尝试激活。整棵树入场则由 [NodeActivator](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L219) 收集后分批调用。注意 [activateComp 的非编辑器分支](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L289)：安排加载与判断 `_enabled` 并不在同一条件里。

先在未激活的父节点下挂脚本，构造完成不代表能更新。首次进入活动层级时，即便脚本被禁用，也可能已经收到 `onLoad`。把稳定的 Label 引用准备放在这里；组件符合启用条件后，`onEnable` 才适合刷新本轮数据。`start` 是首次正式运行前的准备，不等于构造函数，也不等于每次打开。

## 2. 正式登记、帧中插入与移除

[enableComp](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L380) 处理 `onEnable`，再由 [_onEnabled](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L322) 恢复通用调度目标。[正式登记](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L422)时检查方法是否存在，`start` 还检查[是否已经完成启动](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L240)。

若组件是在另一个组件的 `update` 中启用，当前调度器已在更新，它先进入延迟名单。等[当前晚更新结束](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L466)，调度器不但登记新对象，还[补调 start](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L444)。所以新对象可能本帧启动、下帧才更新；若在创建者的 `start` 中启用，还有[更早一次处理机会](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L451)。

[disableComp](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L413) 先给 `onDisable` 机会，再[暂停目标并撤销登记](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L335)。若还在延迟名单中就移走，否则按需从三种调用器撤下。真正销毁时，[组件预清理](../../engine/2.4.15engine/cocos2d/core/components/CCComponent.js#L503)还会取消自己的计时回调。

## 3. 把订阅寿命和弹窗对齐

假定 `eventBus` 与 `refreshData` 已经准备好。`onEnable` 中先主动刷新，再用 `this.eventBus.on('reward-change', this.refreshData, this)`；在 `onDisable` 中用相同的事件名、方法和接收者 `off`。不要分别 `bind` 出两个函数。若只在 `start` 里订阅，关闭时却解绑，同一实例二次出现就收不到消息。反过来，每次启动匿名函数但不解绑，会把多份工作留在长寿命对象上。

**异步反例：** 请求 A 发出后关闭弹窗，再打开并请求 B。A 返回时即使实例仍有效，也不是当前这次打开。退出时使请求代次失效，在返回点核对当前代次、对象有效性与显示资格；仅 `destroy()` 不能取消外部服务的回调。

## 4. LifecycleProbe：在更新里停用自己

**Web 复验：** 在弹窗下放一个 Label 和 `LifecycleProbe`，给加载、启用、启动、更新、停用、销毁各记一条实例与帧号。每次 `update` 里执行 `this.enabled = false`。从弹窗外切换父节点，再启用探针，最后销毁弹窗。让事件总线同步记录订阅数，不能用已经禁用的组件负责重新启用自己。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
已挂载: - | 0
打开: onLoad onEnable refresh | 1
首次更新: start update onDisable update尾 | 0
只重开节点: - | 0
启用再更新: onEnable refresh update onDisable update尾 | 0
延迟清理: onDestroy | 0
```

模型按“先挂载、开窗、更新自停、关窗重开、外部启用、再次自停、销毁清理”回放。第四个操作并未写回 `enabled=true`，所以只重开节点不足以恢复探针。`update尾` 特意证明停用不会替当前 JavaScript 函数执行 `return`。这里只模拟稳定状态和一个已加载实例，不实现完整场景树或真实异步请求。

## 练习与答案

- **概念：** `onLoad` 和 `start` 都出现一次，能当成同一个时点吗？**答案：** 不能。加载可能早于启用，启动取决于后续调度。一次还没启动就被撤下的组件，重开时才能第一次 `start`。
- **应用：** 每次打开都要刷新数据，写在哪里？**答案：** 用 `onEnable` 或明确的打开入口，关闭时注销对应消息。
- **排错：** 好像执行了两次 `start`，先看什么？**答案：** 比对实例标识和构造记录，确认是否又实例化了弹窗；完全没有日志时则查脚本编译、挂载和场景归属。

**小结：** 实例寿命、启用寿命和当前函数调用是三个尺度。下一课让多个组件同时进队，观察谁先读到谁的结果。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：15 两套调度器](../s15_callback_timer/README.md) · [下一课：17 执行顺序](../s17_execution_order/README.md)
