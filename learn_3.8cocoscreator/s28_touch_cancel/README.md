# 第 28 课｜按钮已经按下，为什么轻轻一滑就领不到奖励？

> Creator 3.8.7 · Web ｜ 触摸命中、坐标换算与 ScrollView 取消 ｜ 进阶

把公会悬赏卡装进 ScrollView 以后，测试报告出现了三种“点不动”：弹窗消失后，按钮连按下态都没有；手指稍微滑动，按钮先变色又复原；手指滑出按钮再松开，没有发奖。三条报告都没有 `CLICK`，但不该从同一行代码开始查。

这次只跟一根手指。先记触点 ID，再记按钮收到的 `START`、`END`、`CANCEL`，最后记点击回调。**连开始都没有、开始后被取消、正常结束却没有点击**，分别该在哪儿下断点？

## 没有 START：先找谁拿走了触点

[UI 指针派发器](../../engine/3.8.7engine/cocos/2d/event/pointer-event-dispatcher.ts#L125)按顺序检查已启用且处理触摸的候选。[排序](../../engine/3.8.7engine/cocos/2d/event/pointer-event-dispatcher.ts#L227)会考虑相机优先级和节点层级。先命中的处理器若派发后仍启用，就记下触点 ID；之后的移动、结束或取消要按这个 ID 找认领者。并不是手指移到哪张卡，哪张卡就自动接手。

一个透明但仍启用的 [BlockInputEvents](../../engine/3.8.7engine/cocos/ui/block-input-events.ts#L51) 会注册触摸监听。只要它排在前面并命中，就可能挡住下方按钮。反过来，不是每张透明图片都会拦截。先确认有没有参与触摸的处理器，再看覆盖范围。

把三件事分开：`propagationStopped` 管当前节点树上的传播；设置 `preventSwallow` 可以让派发器继续试后面的 UI 候选；但 UI 已处理这次触摸时，返回给[上层输入循环](../../engine/3.8.7engine/cocos/input/input.ts#L345)的值仍是 false，不保证全局 `input` 也收到。这个放行标志还会被重置，不能只在按下时设一次就推断整段手势都穿透。

## 起点看起来在框内，坐标真的对吗？

[按下处理](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L638)取 `getLocation()` 的屏幕点，连同窗口编号交给 [UITransform.hitTest](../../engine/3.8.7engine/cocos/2d/framework/ui-transform.ts#L460)。它先筛相机可见层和窗口，再由相机把屏幕点变到世界空间，用节点世界矩阵的逆变到局部空间，加回锚点对应的宽高偏移，检查矩形以及遮罩。这里没有按 Sprite 纹理逐像素读透明度。

[getUILocation](../../engine/3.8.7engine/cocos/input/types/touch.ts#L90)则通过 [View 的视口与缩放](../../engine/3.8.7engine/cocos/ui/view.ts#L586)换算。假定视口左下角为 `(40,0)`、两个方向的比例都是 2，屏幕点 `(240,120)` 变成 UI 点 `(100,60)`。如果再把后者当屏幕点传给 `hitTest`，输入空间已经错了。UI 点也不是某张卡的局部点。

## 有 START 没 CLICK：抓两种取消

[ScrollView 在捕获阶段监听](../../engine/3.8.7engine/cocos/ui/scroll-view.ts#L976)。看 [MOVE 处理](../../engine/3.8.7engine/cocos/ui/scroll-view.ts#L1060)：启用、有内容且没被嵌套视图判断挡住时，先处理移动。若默认开启的 `cancelInnerEvents` 生效，比较的是**当前 UI 点与起始 UI 点的直线距离**，不是每帧增量之和。严格大于 7、尚未标记移动、目标又不是滚动节点自身时，向原目标派发 `simulate = true` 的取消。若最终在框内抬手，[滚动层仍可截停 END](../../engine/3.8.7engine/cocos/ui/scroll-view.ts#L1111)。

另一种不依赖滚动：[结束时重新命中测试](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L671)，落在框外就把结束改派为取消。两条路都可能让 [Button 清掉按压状态](../../engine/3.8.7engine/cocos/ui/button.ts#L905)。即使收到了 END，[点击处理](../../engine/3.8.7engine/cocos/ui/button.ts#L888)还要看是否可交互、已启用并且仍处于按下状态。

## 实验：只差两个屏幕单位

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
移动14 START END CLICK
移动16 START CANCEL*
越界再回起点 START CANCEL*
关闭内层取消 START END CLICK
松手在框外 START CANCEL
透明层拦截 未命中按钮
```

星号表示合成取消。模型假定单相机、世界与 UI 坐标对齐、按钮位置固定，省略 MOVE 日志、内容滚动和多指竞争。14 除以 2 正好是 7，16 则变成 8。保持第二组位移，只关闭内层取消，就得到第四组。第五组也关闭了它，仍然因为在框外松手而取消。

**面试题：** 连续四次每次移动 2 个 UI 单位，最后一定取消吗？向同一方向移动，四次后离起点是 8，满足距离条件；来回交替移动，每一步离起点最多只有 2，即使累计路程同样是 8，也不会因此取消。若同时沿两个方向各偏移 5，直线距离约为 7.07，两个分量都小于 7，合起来却能触发。不要把判断改写成只比较滚动方向的单轴位移。

另一个排错点是滚动层自己也在监听取消。看[取消处理](../../engine/3.8.7engine/cocos/ui/scroll-view.ts#L1130)，它通过 `simulate` 过滤自己合成的取消，不把这次通知当成手指真的离开了屏幕。于是按钮能退出按压态，列表仍可跟着手势继续滚动。

**Web 复验：** 在 3.8.7 预览里用足够大的按钮，从中心开始拖动。对照 `event.target`、`event.simulate`、起点距离及 `_pressed`；若按钮跟随内容移动，抬手时要重新看它的世界矩阵。不要用手指估算的屏幕像素证明阈值。

**练习：** 先拖出 8 个 UI 单位，再回起点，为什么不该改在 START 发奖？首次越过阈值就可能已取消，返回原位不会重新按下。改到 START 会把本意为滚动的手势当成领取。应在确认点击后提交业务，再单独处理重复请求。

如果点击和成功回执都各有一次，金币图标却是空的，问题就离开了输入链。下一课从脚本传给资源系统的路径入手，查为什么有时连网络请求都没发出去。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：27 事件传播](../s27_event_propagation/README.md) · [下一课：29 资源路径](../s29_asset_identity/README.md)
