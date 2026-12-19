# 第 02 课｜奖章的本地 x 已经变了，为什么世界坐标还没动？

> Creator 3.8.7 · Web ｜ Node 的读写入口、快照和失效通知

领取动画从卡片上的奖章出发。你先保存起点，移动奖章，再打印起点和终点。两个数字竟然一样。另一段旧的 JavaScript 则相反：明明把 x 改了，世界坐标还是旧的。两个现象看起来矛盾，却都要先问：**手里拿到的是数值、副本，还是引擎正在使用的对象？**

## 只读不是冻结，也不是拍照

在脚本里预测下面三行输出的差别。假设初始本地位置为 `(8, 4, 3)`，没有别的脚本写位置。

```ts
const view = medal.position;
const start = medal.getPosition();
const oldX = medal.position.x;
medal.setPosition(28, 4);
console.log(view.x, start.x, oldX);
```

[实例属性 position](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1679) 直接返回 `_lpos`，类型是 `Readonly<Vec3>`。类型约束告诉调用者不能写分量，但它没有复制对象。合法写入修改原来的向量，`view.x` 随之变成 28。[getPosition](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2447) 把分量拷出去，所以 `start.x` 仍是 8。最后一个变量是数字，当然也是 8。高频采样可以把预先准备的 `Vec3` 传给 `getPosition(out)`；若帧帧覆盖同一个 out，就不能再把它当历史记录存很多份。

## 一次正常写入做三件事

读 [setPosition 的实现](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2422)，不要停在上面的重载声明：

1. 向量参数复制三个分量；数字参数没给 z 时**沿用原 z**。因此 `setPosition(28, 4)` 和 `setPosition(new Vec3(28, 4, 0))` 在这里并不等价。
2. 调 `invalidateChildren(POSITION)`。除了自己，后代依赖的结果也可能失效。没在这一步把每个顶点传给 GPU。
3. 满足事件掩码才发 `TRANSFORM_CHANGED`。这个分支没有先判断新旧位置相同。即使两个设置值相同，监听者也可能收到两次通知。

本快照还有 [x 的 setter](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1699)。`medal.x = 28` 走 Node 入口，给整个 `medal.position` 赋向量也会转入 `setPosition`。而强行绕过类型限制去写 `medal.position.x`，左边的拥有者是向量，不是 Node。它不会自动回到上面第 2、3 步。别用这个技巧省一次函数调用。

## 为什么这个错误并不每次出现？

[worldPosition 的 getter](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1740) 会尝试更新世界变换。但 [updateWorldTransform](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L2311) 看见没有待处理的脏位就返回。如果读取前缓存本来就失效，错误写入的数值可能顺带被算进去；若缓存刚更新过，结果可能一直停在原地。父级稍后又移动，看起来就像自己“好了”。复现前要先固定缓存状态。

## 对照实验：先读一次世界坐标

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
绕过入口: 28 8 108 108
合法写入: 128 3 2 2
```

模型把父级简化为平移 100。第一行依次为引用、拷贝、写前世界 x、绕开入口后的世界 x。第二行是恢复正常写入后世界 x、z、累计通知数和累计重算数。先读一次完成预热，两次正常写入之间没有读，最后只补算一次。断言检验的是这个读写顺序，不是说一次真实帧最多重算一次。

## 在 Web 里怎样区分写错和后来又被改了？

给 Medal 临时监听 `Node.EventType.TRANSFORM_CHANGED`，记录掩码与当前帧号，卸载时用同一函数解除监听。在 `setPosition` 和 `updateWorldTransform` 分别下条件断点，只看目标实例。先用合法赋值复验 28、8、8；不要把非法写法放进项目。日志要写数字，别展开控制台里稍后才读取的对象。监听器如果还主动读世界坐标，也会改变原本想统计的重算时机。

**练习：** 同一帧先写 28 再写 38，中间插入一次世界位置读取，结果和成本各有什么变化？

**答案：** 在本课只有父平移的条件下，末值仍为 138；中间可以读到 128，多一次同步机会。通知、重算和绘制是三个不同的计数。下一课把父级也放进实验，观察哪些后代真正参加了计算。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：01 平台分支](../s01_platform_boundary/README.md) · [下一课：03 世界变换](../s03_world_chain/README.md)
