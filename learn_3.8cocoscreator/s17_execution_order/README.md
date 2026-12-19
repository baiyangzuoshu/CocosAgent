# 第 17 课｜奖章和数字都在 update，数字为什么总慢一步？

> Creator 3.8.7 · Web ｜ executionOrder、阶段边界与数据依赖

奖章飞向页头，旁边的奖励数字应该跟着走。两个组件，一个每帧把奖章 x 加 10，一个读取奖章 x 更新数字。逐帧看，数字总落在奖章上一帧的位置。把数字节点拖到层级面板末尾似乎好了；下次对象池复用，问题又出现。你改的是绘制层级，还是建立了可靠的数据依赖？

## 先写出“谁产出，谁读取”

假设初值 0。第一帧读取者先看到 0，写入者再把值改成 10。第二帧读取者看到 10，写入者改成 20。两次跟踪值都真实，只是读取比生产早。先把坐标转换、插值和渲染器排除，直接给同一个普通数值加日志，便能复现这种迟一帧的现象。

[executionOrder 装饰器](../../engine/3.8.7engine/cocos/core/data/decorators/component.ts#L49) 说明较小的值先执行，影响 `onLoad`、`onEnable`、`start`、`update`、`lateUpdate`，不用于规定 `onDisable` 和 `onDestroy` 的顺序。沿[装饰器工厂](../../engine/3.8.7engine/cocos/core/data/decorators/utils.ts#L123)到[组件类的属性注册](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L758)，可以看到非零数值如何落在类的 `_executionOrder` 上。它是类级约定，不是每张卡片自带一个可随意改的队列下标。

## 为什么有两种排序方法？

[OneOffInvoker](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L136) 面对一次性的一批回调，先按负、零、正收集，调用前对负组和正组排序，依次调用并清掉本批。它适合先收一批、用一次的工作。

[ReusableInvoker](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L175) 面对逐帧复用的队列。零组追加；非零组用 [sortedIndex](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L43) 找插入位置。这样启用时维护顺序，后面执行时按负、零、正遍历，不必每帧重新排序。相同优先级的内部位置不表达业务依赖，尤其零组还可能在删除时换位。

注意第 13 课的系统排序是大数在前。两种数值分别作用在不同集合里。给组件写 `@executionOrder(999)` 只会把它的 update 往同阶段后面放，不能让它越过 [System.update 的调用位置](../../engine/3.8.7engine/cocos/game/director.ts#L780)。

## 实验：数字读数 / 奖章帧末位置

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
先读: 0/10 10/20 20/30
先写: 10/10 20/20 30/30
系统再写: 10/12 22/24 34/36
晚读: 12/12 24/24 36/36
```

第二组只把写入者移到读取者前面。第三组额外让一个系统在组件更新后加 2，即便组件排序正确，结果又错开了。第四组只把读取挪到晚更新。模型每次从 0 重置，按数值排出不同的调用顺序，不模拟同序实例、动态启停或真正的坐标变换。

## 在项目中怎样选？

若两者都必须在组件 update 内，明确指定生产者较小的次序，例如在 `@ccclass('MedalMover')` 下方、类声明上方放 `@executionOrder(-20)`，消费者保持 0。若展示要跟随本轮系统更新后的结果，就用 `lateUpdate`。更简单的做法是由同一个控制器计算一次位置，分别通知两个视图，避免它们互读中间态。

**Web 复验：** 先禁用动画、Tween 和布局，只记录实例名、帧号和写前写后数值。再单独开启一个后写系统。若数值一致但画面有偏差，回到第 04、05 课核对空间，不要继续增加优先级。

**练习：** 给读取者设成 -1000 的 `lateUpdate` 能早于写入者的普通 `update` 吗？

**答案：** 不能。先确定阶段，再比较同阶段的次序。动态添加时还要问是否已登记，调序不能让没入队的对象提前执行。下一课看一个已经入队的组件怎样在遍历途中退出。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：16 帧中添加](../s16_midframe_component/README.md) · [下一课：18 帧中停用](../s18_disable_in_update/README.md)
