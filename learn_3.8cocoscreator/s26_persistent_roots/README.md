# 第 26 课｜第三次回到悬赏榜，为什么只领一次却刷新三遍？

> Creator 3.8.7 · Web ｜ 场景切换、常驻根与订阅寿命 ｜ 进阶

第一次从大厅打开公会悬赏榜，领取后刷新一次。返回大厅，再进榜单，刷新两次；第三次变成三次。服务端记录每轮只有一笔奖励，客户端也只收到一次成功消息。你怀疑大厅的常驻服务反复创建了，但在创建处打印的编号一直是 1。

先把日志拆开：发送时记录服务实例和消息流水，接收时记录面板实例与本次进入编号。**一个发布者发一次，完全可能有三个接收者。** 现在要回答两个问题：切场景时，谁留下了？谁还记得已经离开的面板？

## 大厅里有两个同名服务，只留哪一个？

在大厅场景根下建 `GuildService`，把操作入口留在 `Canvas` 下。看 [director.addPersistRootNode](../../engine/3.8.7engine/cocos/game/director.ts#L878)：要求是节点且有 UUID，常驻表按 UUID 记账。当前场景有效时，无父节点的对象会被接到场景；已有父节点则要求是**当前场景的直接孩子**。把 Canvas 下的服务直接登记会被拒绝。还要注意[重新挂到非场景父级](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1458)会撤销常驻。

沿 [runSceneImmediate](../../engine/3.8.7engine/cocos/game/director.ts#L406) 读大厅到榜单、再回大厅的两次切换。新场景先 `_load()`，接着迁移常驻根，之后才处理旧场景的销毁。第一次去榜单，服务被挂到新场景。返回时，若目的场景 UUID 等于登记时的 `_originalSceneId`，并且能找到同 UUID 的直接孩子，引擎销毁新载入的那份，把旧对象插回原位置。判断依据不是名字；同名不同 UUID 不会触发这次替换。

[切换后半段](../../engine/3.8.7engine/cocos/game/director.ts#L445)中，非编辑器分支还调用资源自动释放逻辑，随后清空当前场景指针、执行延迟销毁，才进入新场景发起激活。服务能保留状态，靠的是同一对象被迁移，不是每次把旧状态重新反序列化。

## 别错过 on 的第三个参数

这两种代码看似一样，都能在第一次进榜时正常刷新：

```ts
// service 为常驻节点，以下为两种互斥写法
service.on('reward', () => this.refresh());
service.on('reward', this.refresh, this);
```

第一种每次进入都创建新闭包，订阅表里没有显式的组件目标，闭包却能抓住旧的 `this`。另写一个长得相同的箭头函数去 `off`，不是原函数。[取消时比对函数与目标](../../engine/3.8.7engine/cocos/core/event/callbacks-invoker.ts#L300)，名字和代码文本都不算。

第二种把组件作为目标交给引擎。派发时会[检查目标](../../engine/3.8.7engine/cocos/core/event/callbacks-invoker.ts#L55)，对严格判定已无效的引擎对象[跳过并移除监听](../../engine/3.8.7engine/cocos/core/event/callbacks-invoker.ts#L347)。但禁用不等于销毁，隐藏的旧面板仍可能有效。若只想在面板启用时收消息，在 `onEnable` 订阅，在 `onDisable` 用 `service.off('reward', this.refresh, this)` 成对退订。不要为了修一个面板把其他人的同名订阅全清掉。

## 实验：固定一个服务，只改退出动作

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
只订不退 1新 1旧 2新 1旧 2旧 3新 退出后剩余 3
成对退订 1新 2新 3新 退出后剩余 0
```

每轮只有一次广播。“旧”表示闭包读到已经退出的面板记录。两组都会断言返回大厅后保留同一服务，差别只在退出时是否移除原回调。模型用集合表示无目标闭包，简化了场景根迁移，不模拟 `CCObject` 销毁、监听顺序保证和资源释放。再试把 `delete(refresh)` 换成 `delete(() => refresh())`，为什么又回到了第一组？新函数从未登记过。

## Web 复验与练习

在 3.8.7 的两个测试场景往返三次，记录服务 UUID、对象身份和每次广播命中的面板编号。先只输出编号，不让旧回调访问销毁后的节点。检查 [removePersistRootNode](../../engine/3.8.7engine/cocos/game/director.ts#L911)：它撤销登记并[解除相关资源引用](../../engine/3.8.7engine/cocos/asset/asset-manager/release-manager.ts#L148)，不等于马上销毁服务，也不替你取消业务订阅。

**面试题：** 每次执行 `onEnable` 都调用 `on`，就一定会新增一条监听吗？看[登记条件](../../engine/3.8.7engine/cocos/core/event/callbacks-invoker.ts#L204)：在同一个回调表里，事件名、函数和目标都相同时会先查重。反复给同一对象登记同一方法，与每次进场创建新面板、每次新建闭包、每次重新 `bind` 都不同。查重也没回答“禁用时还要不要接收”，所以不应靠它替代对称退订。

再看一组反例。如果发送端日志也随进场次数增长，而且每次消息编号都不同，先沿发送方追按钮监听或并发请求。此时即便每个面板都完美退订，剩下的唯一接收者也会被多次唤醒。先数发布，再数订阅，能少走一圈弯路。

**练习：** 成对退订了，切走后异步头像仍然回写，为什么？退订不能撤回已启动的请求。[组件销毁清理](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L405)也不是取消所有外部异步工作的协议。回调里应确认[严格有效性](../../engine/3.8.7engine/cocos/core/data/object.ts#L651)及本次绑定编号；对象池里的卡片可能仍有效，却已经不是原来的任务。

这一课是该退出的面板还在收消息。下一课换个方向：榜单根明明登记了监听，却一直等不到孩子的领取通知。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：25 嵌套覆盖](../s25_prefab_overrides/README.md) · [下一课：27 事件传播](../s27_event_propagation/README.md)
