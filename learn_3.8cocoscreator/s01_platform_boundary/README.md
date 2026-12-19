# 第 01 课｜把榜单限到 30 帧，为什么在浏览器里找不到 JSB 调用？

> Creator 3.8.7 · Web 主线，Native 静态对照 ｜ 第一阶段：从业务代码读到引擎

玩家打开公会悬赏榜后，镜头很少移动。为了省电，你在打开界面时写了 `game.frameRate = 30`。同事在 C++ 里给设置帧率的方法打了断点。浏览器里的榜单明显没那么流畅了，断点却从未命中。是符号丢了吗？

先不要重编引擎。这节课只回答三个可以分别检验的问题：**谁记住了 30？谁决定下一次回调要不要推进游戏？哪条路径才会越过语言边界？**

## 从一行赋值开始，先不要搜索 C++

```ts
import { game } from 'cc';
const oldRate = game.frameRate;
game.frameRate = 30;
console.log(oldRate, game.frameRate, game.frameTime);
```

到 [Game.frameRate 的 setter](../../engine/3.8.7engine/cocos/game/game.ts#L416) 看赋值的右边去了哪里。字符串会先解析；这里传数字 30，直接写入 `_frameRate`，把 `frameTime` 算成约 33.33 **毫秒**。已经有 `_pacer`，才把目标传给它。读回 30 只确认目标改了，还没获得任何真实帧间隔。这个设置属于 Game，另一个面板不会有自己独立的帧率。

接下来会遇到一个容易搜错的名字：[Game 导入的 Pacer](../../engine/3.8.7engine/cocos/game/game.ts#L29) 来自 `pal/pacer`。PAL 把“我想按某个节拍收到通知”与“这个宿主如何提供节拍”分开。要找实现，先检查构建配置的模块映射，而不是在全仓搜到第一个同名类就停。

- [Web 映射](../../engine/3.8.7engine/cc.config.json#L391)指向 `pacer-web.ts`。目标变化时，[Web setter](../../engine/3.8.7engine/pal/pacer/pacer-web.ts#L66) 更新间隔，正在运行则停下再启动。这里没有 `jsb`。
- [Native 映射](../../engine/3.8.7engine/cc.config.json#L405)指向 `pacer-native.ts`。[Native setter](../../engine/3.8.7engine/pal/pacer/pacer-native.ts#L50) 在目标变化时调用 `jsb.setPreferredFramesPerSecond`。这时才有理由跨语言继续找。
- [小游戏映射](../../engine/3.8.7engine/cc.config.json#L419)又是另一个文件。本课不拿浏览器规律推测小游戏宿主。

## 浏览器给了六次机会，为什么只推进三次？

只看正常、非 XR、可用 `requestAnimationFrame` 的 Web 分支。[选择计时方式](../../engine/3.8.7engine/pal/pacer/pacer-web.ts#L131)后，浏览器给的是机会，不是引擎必须执行一次逻辑的命令。[`_handleRAF`](../../engine/3.8.7engine/pal/pacer/pacer-web.ts#L113) 用 `performance.now()` 距启动的时间除以目标间隔，向下取整，得到当前区间号。下一个可接受区间从 0 开始。

例如第 12 毫秒落在区间 0，接受一次并把下限移到 1。第 24 毫秒还在区间 0，只再预约。若下一次已经是第 109 毫秒，直接落在区间 3，接受一次，下限改为 4。**跳过两个区间并不补跑两遍。** 因而“每隔两个浏览器回调执行一次”只在某些输入节奏下看起来成立。没有 rAF 等条件下还有定时器分支。

## 谁把 JavaScript 名字接到了 C++？

在原生快照里反向查找字符串，依次核对[注册名](../../engine/3.8.7engine/native/cocos/bindings/manual/jsb_global.cpp#L1571)、[手工绑定函数](../../engine/3.8.7engine/native/cocos/bindings/manual/jsb_global.cpp#L813)和 [Engine 实现](../../engine/3.8.7engine/native/cocos/engine/Engine.cpp#L271)。绑定把参数转成整数交给当前 Engine，Engine 再交给平台的 `setFps`。JSB 在这里解决的是调用和参数转换，并不负责浏览器的节拍筛选，也不保证设备始终达到目标。

## 实验：同一组机会，两种目标

在本课目录运行[独立实验](src/main.ts)，先手算最后一次回调所在区间：

```powershell
deno run src/main.ts
```

```text
30 Hz: 12@0 36@1 109@3
60 Hz: 12@0 24@1 36@2 109@6 124@7
原生目标变化: 30 45
```

`12@0` 表示第 12 毫秒接受区间 0。把 109 换成 90 再推一次，注意 124 也可能改变是否入选。模型给定相对时间，不跑浏览器或绑定；最后一行只计目标变化，不测原生帧率。

## Web 复验与练习

在同一个前台 Web 调试包中，先记录数秒 `update` 的次数和实际经过时间，再改目标并跳过切换瞬间，保持场景和窗口大小不变。只在窗口结束时输出，避免逐帧打印干扰。分别在 Game setter、Web setter 和 `_handleRAF` 停一次，确认分支后撤掉断点再测。结束时恢复 `oldRate`。如果配置已变、回调仍很少，先检查页面是否后台、主线程是否繁忙，不要拿断点暂停期间算 FPS。

**练习：** 连续两次写 30，是否应看见两次原生请求？降低目标能证明省电吗？

**答案：** 假设原来是 60，第一次改变目标，第二次被 Native 的相等判断挡住。两次都可能进入 Game setter。省电还要在同设备、同负载下测功耗，帧率设置不是功耗证据。

能从模块映射说明断点为何不命中，就掌握了本课的读法。下一课换一行更普通的代码：移动一枚奖章。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [下一课：02 位置赋值](../s02_position_write/README.md)
