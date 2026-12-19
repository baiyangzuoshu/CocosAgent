# 第 08 课｜倒计时组件已经禁用，为什么 onLoad 还会执行？

> Creator 3.8.7 · Web ｜ 层级激活、一次性初始化和反复启停

为了避免未开服的悬赏提前倒计时，你在 Inspector 里取消了 Clock 的启用勾选。开榜时它还是在 `onLoad` 订阅了全局秒钟。后来把订阅移到 `start`，第一次开榜正常，第二次打开却不再刷新。问题不是某个回调失灵，而是这两段代码要求的生存时间不同。

## 给节点和组件各记一笔

假设 `Board / Card` 上的 Card 自身 `active = true`。关掉 Board 不会把 Card 的本地开关也改成 false，但 Card 的 `activeInHierarchy` 会随祖先退出活动层级。读 [Node.active](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L195) 和 [activeInHierarchy](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L223) 时先分清本地意愿与整条路径的结果。

Clock 还有自己的 `enabled`。[enabledInHierarchy](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L156) 要同时满足组件启用和节点层级活动。这是判断运行资格的重要条件，但不能反推出组件是否已经做过 `onLoad`。

## 激活不是顺着每个组件把所有回调跑完

跟进 [NodeActivator.activateNode](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L158)。对普通批量激活，先递归收集，再按 preload、onLoad、onEnable 分阶段调用。不能假设第一个脚本的 `onEnable` 一定排在第二个脚本的 `onLoad` 之前。

关键证据在 [activateComp](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L195)：先严格检查对象是否有效，再根据标志安排首次预加载和首次加载；到 [第 223 行](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L223) 才根据 `_enabled` 和节点状态决定是否继续启用。所以**随节点第一次进入激活流程的禁用组件仍可能加载**。反过来，一个始终在不活动祖先下的节点，不能只靠 `enabled = true` 强迫它进入更新。

组件启用后，[调度器登记](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L392) 与真正执行 `start` 也不是同一步。[登记条件](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L532)会看 `IsStartCalled`；[禁用时](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L407) 暂停目标并移走尚未执行的 start 或后续更新。一次启用若没等到启动阶段就结束，不能据此断定 start 已经运行。

## 实验：在第一次 start 前关掉一次

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
开榜但禁用: load
短暂启用: enable disable
重新启用并过一帧: enable start update
关榜再开: disable enable update
```

第二组在同一段同步代码里先启用后禁用，没有经过更新。第三组才第一次 start。第四组复用同一实例，不是销毁后重新创建。模型只保留一个组件的稳定状态转换，不模拟激活期间再次改树、编辑器执行模式和动态插入队列。

## 如何安排真正的订阅？

固定的节点引用和一次性准备可以放在 `onLoad`；仅在榜单开启时需要的监听，用 `onEnable` 注册，`onDisable` 用同一个方法和目标移除。每次开启先从任务截止时间刷新一次界面，不要等下一次秒钟事件。若把注册放 `start`、清理放 `onDisable`，第一次关闭就把唯一一次注册清掉了。业务自己的全局事件源不会因为组件停更就自动忘掉它。

**Web 复验：** 让 Controls 留在 Board 外面。给 Clock 的各回调打印实例标识、帧号和两个启用字段，先在编辑器禁用它，再打开 Board。检查短暂启停两次操作之间是否穿过了帧边界。每次都有 load 时，先核对是不是列表每次都创建了新实例。

**练习：** `addComponent(Clock)` 后立刻设置 `enabled = false`，能保证不进入 `onLoad` 吗？

**答案：** 不能。已经活动的节点在[添加组件返回前](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1136)就可能调用激活流程。把必须依赖外部数据的行为放到显式初始化入口，不要赌回调时机。下一课再区分停用和销毁。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：07 重复点击](../s07_claim_command/README.md) · [下一课：09 延迟销毁](../s09_deferred_destroy/README.md)
