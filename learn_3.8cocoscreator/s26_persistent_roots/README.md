# 第 26 课｜场景切换、常驻节点与对象生命周期

> Creator 3.8.7 · Web · Stage03 ｜ [LevelUp L026 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L026-场景切换常驻节点与对象生命周期.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s26_scene_subscriptions/README.md)

**本课目标：** 在 Boot、Lobby、Battle 之间跟踪普通节点与常驻根，拦住重复初始化，给消息、计时器和异步回调明确的退出条件。

## 1. 第二次回到 Lobby，为什么同时响起两段音乐？

Boot 创建 `GameRoot`，下面有音乐、网络和玩家数据服务。进入 Lobby 后正常，切到 Battle，再次经过 Boot 回到 Lobby，音乐叠了两层。一条服务器消息还会让顶部数字刷新两遍，离开的战斗界面仍有输出。先分别给服务、消息和面板实例编号。两份播放器和一个播放器被两条回调驱动，修法完全不同。

## 2. 切场景改变了谁的所有权？

普通 `Lobby/Canvas/TopBar` 的寿命随大厅结束。把 `GameRoot` 放在场景下，与 Canvas 平级，只让它携带确实跨场景使用的子树。不要把 TopBar 或临时弹窗放进去，也不要让它长期保存上一场景的 Label。

迁移到 3.8.7，使用 [director.addPersistRootNode](../../engine/3.8.7engine/cocos/game/director.ts#L878)。当前 Scene 有效时，无父节点可接入，有父节点则须直接属于当前 Scene；登记表按 UUID 区分，还记下 `_originalSceneId`。可用 [director.isPersistRootNode](../../engine/3.8.7engine/cocos/game/director.ts#L926) 验证。这里的 `director` 和 `isValid` 从 `cc` 导入。

读 [runSceneImmediate](../../engine/3.8.7engine/cocos/game/director.ts#L406)：目标场景先初始化，再迁移常驻根。要[替换新场景中刚加载的对象](../../engine/3.8.7engine/cocos/game/director.ts#L420)，既要回到登记时的场景，又要有同 UUID 的直接孩子；引擎销毁那份新对象，旧对象插回它的位置。其他情况换父，不按名称合并。再看[旧场景退出段](../../engine/3.8.7engine/cocos/game/director.ts#L445)，先调用旧场景的 [destroy](../../engine/3.8.7engine/cocos/scene-graph/scene.ts#L101) 使普通孩子失活，随后才在非编辑器路径做自动释放检查。此时还没到[清理销毁队列](../../engine/3.8.7engine/cocos/game/director.ts#L464)和[激活新树](../../engine/3.8.7engine/cocos/game/director.ts#L480)的时刻。

## 3. 只允许一个根在工作

正式入口可以只让 Boot 创建。支持直接预览业务场景时，允许每个入口尝试自举，但要在订阅网络消息或播放音乐**之前**判重。以下是 `GameRoot` 组件的成员片段，假定它位于场景根层级：

```ts
private static live: GameRoot | null = null;
onLoad() {
    const old = GameRoot.live;
    if (old && old !== this && isValid(old, true)) {
        this.node.destroy();
        return;
    }
    director.addPersistRootNode(this.node);
    if (!director.isPersistRootNode(this.node)) return;
    GameRoot.live = this;
    this.beginServices();
}
onDestroy() {
    if (GameRoot.live === this) GameRoot.live = null;
}
```

`beginServices` 由项目实现，重复候选不能提前在其他组件里启动同一服务。候选被销毁后，也不能把真正根的静态引用清空。

## 4. 关闭、销毁和切换完成不是同一个时刻

`onEnable` 用 `bus.on('coin-changed', this.refresh, this)` 订阅，`onDisable` 用同一消息源、同一回调和目标 `off`。显示期间的计时器也按原函数 `unschedule`，独立补间、外部计时器和连接按自己的协议停止。已经走过加载阶段的对象可在 `onDestroy` 做最终清理。请求 `destroy()` 不会把闭包里的变量变成 `null`。

本版 [CallbacksInvoker.on](../../engine/3.8.7engine/cocos/core/event/callbacks-invoker.ts#L204) 会查重。若显式传入组件作为目标，派发时会[检查它的有效性](../../engine/3.8.7engine/cocos/core/event/callbacks-invoker.ts#L55)，[跳过并移除无效目标](../../engine/3.8.7engine/cocos/core/event/callbacks-invoker.ts#L347)。只停用的组件可能仍有效，匿名函数内部捕获的 `this` 也不等于显式传入的目标。[组件预销毁](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L405)会清自己的调度，不是业务总线的自动退订协议。

例如进入大厅时开始加载头像，离开后可能才返回。每次请求保存当前编号，重新绑定或停用时递增；成功和失败写回之前都核对 [isValid(this, true)](../../engine/3.8.7engine/cocos/core/data/object.ts#L651)、组件是否仍启用、编号是否匹配。仅查有效性挡不住仍有效但已改绑的页面。服务要保存玩家数据，让 TopBar 主动订阅，不反向缓存场景控件。

切换协调者也要有自己的状态。[director.loadScene](../../engine/3.8.7engine/cocos/game/director.ts#L525) 返回 `false` 时请求当场被拒绝，应直接恢复入口，不能等一个不会来的回调；受理后在失败或成功回调处理转场，不用固定延时猜新场景已准备好。退出账号时另使会话编号失效、停网络、清理玩家缓存。若服务不再需要，用 [director.removePersistRootNode](../../engine/3.8.7engine/cocos/game/director.ts#L911) 撤销常驻，再按需要销毁；撤销登记本身不等于清理所有订阅。

## 5. PersistLabA 与 PersistLabB：对照四种退出

在编辑器中创建 `PersistLabA.scene` 与 `PersistLabB.scene`，确保构建场景列表包含两者。准备 `LifecycleProbe` 组件，让 `onLoad`、`onEnable`、`start`、`onDisable`、`onDestroy` 各打印标签、对象编号与阶段。使用按钮从 A 切换到 B，再切回。

1. 给 `SceneOnlyA` 挂探针，等首帧后切场景。查同一编号的停用和销毁，别把不同对象的日志拼成一条。
2. 给成功登记的 `GameRoot` 标记 `PersistentRoot`。确认 B 中仍是原对象，正常切换没有因旧场景退出而销毁它。
3. 在 B 加不同 UUID 的 `GameRootCandidate`，确认它被业务判重拒绝；回到 A 时区分引擎替换和业务拒绝。
4. 不切场景，只把 `Panel.active` 从真改假再恢复。它应能重新启用，过程中不应出现销毁。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
Panel onEnable/onDisable/onEnable
PersistLabB 释放检查时活动 false 保留旧根 1 拒绝候选 1
SceneOnlyA onEnable/onDisable/onDestroy
PersistLabA 释放检查时活动 false 保留旧根 1 拒绝候选 0
保留闭包 1/2/3
成对退订 1/1/1
```

程序只记录与题目有关的启停、销毁和重接，不模拟首帧调度。`释放检查时活动` 指初始活动的旧场景普通孩子，假定无别的脚本提前停用。它**不是资源是否已释放**。最后两行切换到另一组实验：每轮进入 Battle 创建一个新控制器，收到一次伤害消息；离开时不撤掉捕获旧对象的闭包，下一轮结算数就会增加。

## 6. 练习与答案

- **概念：** `reference !== null` 为何挡不住退出后的写入？变量还保留着引用，但引擎对象可能已排队销毁；对象也可能没死，却早已不再负责这次任务。
- **应用：** 崩溃上报和音乐播放器可以跨场景；账号 Token 和匹配队列属于一次会话，退出要重置，匹配取消也要结束队列；排行榜面板和战斗子弹由对应界面或战斗管理。服务常驻不代表所有数据永久有效。
- **排错：** 第三次进 Lobby 时金币变化刷了三次。先数 `PlayerService` 实例和广播次数，再看接收方编号、`on/off` 参数及退出日志。一次广播命中三个旧编号时，查谁保留旧订阅；三次广播则先查发送端。不要靠清空整张总线掩盖错误。
- **设计：** 正式版从 Boot 启动，开发时允许单独预览 Lobby、Battle。让各入口调用同一套幂等初始化，判重通过才产生副作用，分别测试直入和往返两条路径。

**小结：** 场景负责普通子树，常驻服务负责更长的寿命；消息能否继续触达旧对象，还取决于订阅者是否退出。下一课改查一次触摸在父子节点间为何会触发多个命令。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：25 预制体覆盖](../s25_prefab_overrides/README.md) · [下一课：27 事件传播](../s27_event_propagation/README.md)
