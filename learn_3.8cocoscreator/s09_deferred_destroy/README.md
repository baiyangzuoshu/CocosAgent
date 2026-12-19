# 第 09 课｜destroy 返回了 true，为什么 isValid 也是 true？

> Creator 3.8.7 · Web ｜ 待销毁标志、清理批次与业务有效性

领取成功后，代码执行了 `card.destroy()`。紧接着一条旧的头像请求回来了。它判断 `isValid(card)` 仍为真，于是继续给卡片赋图。另一位同事说：“反正帧末才销毁，写了也没关系。”先问三个不同的问题：卡片还在活动吗？引擎受理删除了吗？现在允许把这次结果交给它吗？

## 第一句 true：这次请求被受理

先看 [Node.destroy](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1367)，它调用父类方法。进入 [CCObject.destroy](../../engine/3.8.7engine/cocos/core/data/object.ts#L300) 后，已销毁或已在待销毁状态都会返回 false。第一次成功会加 `ToDestroy` 标志并进入队列。回到 Node，接着把 `active` 设置为 false。

因此原先活动的 Card 已经开始退出活动层级，组件可能同步收到 `onDisable`；但引擎并没有在 `destroy()` 返回之前完成全部清理。第二次请求返回 false 也不能解释成“第一次没生效”。

## 第二句 true：普通检查只看完成标志

[isValid 的实现](../../engine/3.8.7engine/cocos/core/data/object.ts#L651) 对本例中的 Node 使用两种掩码。先不考虑父节点级联，只对同一个 Card 做观察：

| 时间点 | `isValid(card)` | `isValid(card, true)` | 能否把它当新请求目标 |
| --- | --- | --- | --- |
| 正常活动 | true | true | 还要核对业务身份 |
| 请求已受理，尚未清理 | true | false | 不应再交付 |
| 清理完成 | false | false | 不可以 |

严格检查多看 `ToDestroy`。它不检查“是不是当前打开的那一页”，也不检查按钮是否允许领取。如果卡片只是回收到池里，两个检查都可能为真。真正交付时还要核对任务 ID 和这次绑定的代次，尤其是同一任务关掉又重开时。

## “帧末销毁”究竟在什么位置？

看正常推进的 [Director.tick](../../engine/3.8.7engine/cocos/game/director.ts#L788)：`AFTER_UPDATE` 之后调用 `_deferredDestroy()`，然后系统 `postUpdate`，再进入绘制。这个清理点不等于 `END_FRAME`，也不是每个请求都保证在当前帧完成。若请求发生在这一轮清理之后，就得等下一个清理机会。场景切换另有[主动清理点](../../engine/3.8.7engine/cocos/game/director.ts#L464)。

[队列处理](../../engine/3.8.7engine/cocos/core/data/object.ts#L173) 开头保存本轮长度。假设 Card 清理期间又请求销毁**另一棵树上的独立 Popup**，新请求不会无限延长这轮循环。[立即清理](../../engine/3.8.7engine/cocos/core/data/object.ts#L370) 在预销毁和相关处理之后写入 `Destroyed`。不能把这个结论生搬到 Card 自己的子节点：[节点预销毁](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1493) 会级联清理组件和子节点。组件的 [onDestroy](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L240) 还受已完成加载的标志约束。

## 实验：把两种有效性按顺序写成两位数

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
请求结果: true false
清理前: 10 11
第一轮后: 00 10
第二轮后: 00 00
```

每行先 Card 后 Popup，每组第一位是普通有效性，第二位是严格有效性。模型只保留独立对象的排队和清理，没调用引擎私有方法，也不模拟 JavaScript 垃圾回收或贴图释放。

**Web 复验：** 在活动的外部控制器里用一次 `update` 发起请求，保存引用并立即打印两个布尔值，在该帧的 `AFTER_UPDATE` 与 `BEFORE_DRAW` 再读。若只看 `onDestroy` 内部打印，尚未必到写最终标志的位置。先确保没有暂停或切场景。

**练习：** 只判断 `card !== null` 或在回调里判断 `isValid(card, true)`，哪个能发现卡片已经改绑到另一个人？

**答案：** 两个都不能。对象生命期和业务归属是两条独立的线。下一课把这条线连到可见性、计时和点击上，排查一个已经看不见的榜单。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：08 激活与启停](../s08_activation_callbacks/README.md) · [下一课：10 透明面板](../s10_board_states/README.md)
