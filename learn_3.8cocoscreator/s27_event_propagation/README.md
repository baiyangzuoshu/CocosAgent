# 第 27 课｜领取按钮明明发了事件，为什么榜单根节点收不到？

> Creator 3.8.7 · Web ｜ emit、dispatchEvent 与节点传播 ｜ 进阶

公会悬赏榜有几十个“领取”入口。你想把业务处理集中在榜单根节点，免得每张卡都关心网络请求。于是根节点监听 `claim`，孩子执行 `claimNode.emit('claim', taskId)`。孩子自己的日志有了，根节点一片安静。把根节点监听改成捕获，仍然没反应。

先去掉 Button、触摸和相机，只搭三层普通节点：榜单 `Board` 包着卡片 `Card`，卡片下是 `Claim`。每层为同一个事件各注册一个捕获监听、一个普通监听。问题缩小成：**从最下层发出一个名字，是否一定会沿父链走？**

## 从同名事件的两个入口下手

[Node.on](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1240) 的第三个参数是回调目标，第四个才是 `useCapture`。处理器按这个开关把回调放进[两套监听表](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L199)。下面用同一个孩子发三次，`Event` 要从 `cc` 导入，别用浏览器的同名类型：

```ts
import { Event as CcEvent } from 'cc';

claimNode.emit('claim', taskId);
claimNode.dispatchEvent(new CcEvent('claim', false));
claimNode.dispatchEvent(new CcEvent('claim', true));
```

[emit 的实现](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L253)只访问本节点的 `bubblingTarget`。这个名字容易误导：它是存普通监听的表，并不意味着每次使用它都开始冒泡。`emit` 不收集祖先，也不自动把第一个参数包装成事件。第一行的回调拿到任务号，后两行拿到事件对象；若要同时传任务号，可以继承 `CcEvent` 并增加业务字段。

## 预测一条不会冒泡的路线

[dispatchEvent](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L257)先把发起节点记为 `event.target`。在这次派发里它指向 Claim；`currentTarget` 则随访问位置切换。沿源码检查三段：

1. **捕获，阶段 1。** [从父级向上找](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L338)有该类型捕获监听的祖先，得到 Card、Board，执行时倒着走，所以先榜后卡。若卡片在捕获时设置 `event.propagationStopped = true`，本次派发到不了孩子。
2. **目标，阶段 2。** [先调目标的捕获表，再看普通表](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L285)。两次 `eventPhase` 都是 2。此处跳过普通表的判断用的是 `propagationImmediateStopped`，不是普通的停止传播标志。
3. **冒泡，阶段 3。** 只有没被停止且 `event.bubbles` 为真才收集普通监听的祖先，从卡片回到榜单。[构造事件时](../../engine/3.8.7engine/cocos/input/types/event/event.ts#L205)省略第二个参数，默认不会冒泡，捕获却照样执行。

所以关掉冒泡得到的不是 `emit`。如果业务希望榜单既能提前拒绝无效操作，又能在正常操作后集中处理，传播提供了两个不同的时机；若只想通知按钮旁边的一个脚本，本地通知更简单。

## 实验：不要把“捕获监听”读作“阶段 1”

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
emit 领普
不冒泡 榜捕1 卡捕1 领捕2 领普2
冒泡 榜捕1 卡捕1 领捕2 领普2 卡普3 榜普3
卡捕获截停 榜捕1 卡捕1
```

“捕、普”是注册在哪张表，数字才是实际阶段。对照第二、三行，只切换 `bubbles`；再对照第三、四行，只让卡在捕获时截停。模型每张表每个节点只放一个回调，假设派发期间父链不变，不模拟监听移除、立即停止和指针筛选。

**练习：** 在第四组中，把截停点从 Card 移到 Claim 的捕获监听，仍然只设 `propagationStopped`。会多出哪两项？先多出 `领捕2`，再多出 `领普2`，不会出现阶段 3。理由就在目标阶段两次检查使用的标志不同。

## 一个容易漏看的反例：派发时换父节点

捕获前，引擎已经把参与这一段的祖先收进数组。但到目标阶段结束时，它会[清空数组并重新收集冒泡目标](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L294)。这并不是把原先的捕获路径简单倒放一遍。

假设榜单下面有“今日”和“已完成”两个分组。领取时，卡片还在今日组，捕获监听记了一笔；目标回调同步把卡片挂到已完成组。若新旧分组都注册了相应监听、节点一直有效且没有截停，那么谁收到随后冒泡的通知？再沿按钮此刻的父链走一次，会走到已完成组。今日组可以见到捕获，却见不到冒泡。

这也解释了为什么不能只在祖先监听里临时读取层级来决定任务归属。若业务要求记录领取前的分组，就把原分组和任务号放进事件数据，或在完成派发后再调整层级。这个反例需要在真实节点树上复验，不属于前面固定父链的模型输出。

## Web 复验：再把真正的 Button 加回来

先用普通节点试三条入口。用两个不同回调打印阶段、`target` 与 `currentTarget`，本地通知另记任务号。[退订](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1270)时带上与注册相同的回调、目标和捕获开关。再启用交互按钮，比对触摸与业务事件两组日志。

**面试题：** 在榜单监听 `Button.EventType.CLICK` 就能统一收集所有子按钮吗？看 [Button._onTouchEnded](../../engine/3.8.7engine/cocos/ui/button.ts#L888)：符合条件时先执行 Inspector 配置的回调，再在按钮节点上 `emit` 点击通知，并停止该触摸事件继续传播。需要沿树上报时，可在本地点击回调中另发允许冒泡的业务事件。触摸是否命中、业务事件能否冒泡，是两次不同的判断。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：26 常驻根](../s26_persistent_roots/README.md) · [下一课：28 触摸取消](../s28_touch_cancel/README.md)
