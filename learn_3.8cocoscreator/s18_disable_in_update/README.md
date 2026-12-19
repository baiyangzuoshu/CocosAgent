# 第 18 课｜组件在 update 里禁用自己，后面的代码还会跑吗？

> Creator 3.8.7 · Web ｜ 移出调度、可变游标与回调边界

悬赏到期时，Clock 把 `this.enabled` 设为 false，`onDisable` 里显示“已结束”。同一帧最后一次数字刷新却又把这三个字覆盖了。更奇怪的是，原来按 A、B、C 打印的三个脚本变成了 A、C、B。今天把这两个现象分别定位，不靠猜测多线程竞争来解释。

## 退出队列不等于退出当前函数

```ts
update(dt: number) {
    this.left -= dt;
    if (this.left <= 0) {
        this.enabled = false;
        // 此处没有 return。
    }
    this.label.string = String(Math.ceil(this.left));
}
```

对正在运行的普通活动组件，[enabled setter](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L132) 调用调度器的 `disableComp`。[禁用入口](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L460) 检查是否已经启用，调用 `onDisable`，再执行 `_onDisabled`。这些是同步嵌套调用。它们返回时，执行点回到 `this.enabled = false` 后面，最后一行照常运行。这里应该显式返回，或把结束文案和正常文案写成互斥分支。

[_onDisabled](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L407) 暂停 Scheduler 中这个目标，清掉启用标志。若组件还在上一课的延迟登记列表里，移走后就返回；若已经入队，则按情况移除未执行的 start、update 和 lateUpdate。已经开始的这次 update 不能被移出调用栈，尚未到来的晚更新却可以被移出队列。

## 为什么删除 A，C 会比 B 更早？

只讨论同一组的初始队列恰为 `[A, B, C]`，A 在自己的第一次 update 中禁用自己。看 [ReusableInvoker.remove](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L195) 的两条分支：

- 零优先级组调用 `fastRemove`。在 [fastRemoveAt](../../engine/3.8.7engine/cocos/core/utils/array.ts#L78) 中，把尾项 C 放进下标 0，缩短数组，变成 `[C, B]`。
- 非零有序组先定位，再由 [removeAt](../../engine/3.8.7engine/cocos/core/utils/array.ts#L63) 做 `splice`，剩下 `[B, C]`。此处假定三项原先就在同一个有序组。

两种移除都还有一步：删除位置不大于当前游标时，把游标减一。为什么？[调用循环](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L291) 的尾部还要 `++iterator.i`。当前 i 是 0，先回到 -1，再加一就能访问新下标 0。若只缩短数组不修正游标，替补上来的项会被跳过。这里解释的是当前快照对这组输入的行为，不是建议把 C 比 B 早当成稳定接口。

## 实验：故意实现一份错误的遍历

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
尾项补位: A disable A尾 C B
有序移除: A disable A尾 B C
遗漏游标修正: A disable A尾 B
显式返回: A disable C B
```

第三行是人为制造的反例，不是 Creator 的输出。最后一行只取消了 A 剩余的工作，并不会终止整个调度器。模型省去异常处理和其他队列，只让当前项移除自己。

## Web 复验与练习

在空场景中安排三个脚本，先收集一帧正常顺序，确认同组里有没有额外脚本。下一帧让最先执行的那个禁用自己，记录赋值前、`onDisable`、赋值后、其他脚本及自己的 `lateUpdate`。不能假定整个真实零组只包含这三项；若顺序不同，先在调度器断点查看实际尾项。再加 `return`，对比哪一条日志消失。

**练习：** A 禁用自己后立即重新启用，能否把它当作普通函数再执行一次 update？

**答案：** 不能。在当前更新期间重新登记会进入延迟列表，不是递归调用当前方法。需要立即刷新一次文案就调用明确的刷新函数。下一课即使自己的代码不再写入，动画系统仍可能改同一个属性。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：17 组件次序](../s17_execution_order/README.md) · [下一课：19 动画争写](../s19_animation_writers/README.md)
