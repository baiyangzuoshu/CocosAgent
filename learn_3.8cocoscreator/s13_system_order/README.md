# 第 13 课｜系统优先级调得再高，为什么金额还是晚了一帧？

> Creator 3.8.7 · Web ｜ Director、当前 Scene、System 与两轮遍历

榜单有一个数据系统，每帧把本地已领取金额汇总为 `total`。页头的组件在 `update` 里读它。玩家领取 25 金币后，数据系统本帧已经打印了 125，页头却还在打印 100。把系统优先级从 0 改成 300，问题依旧。先问一句：这两个回调真的在同一张排序表上吗？

## 谁保存状态，谁负责推进？

[director.getScene()](../../engine/3.8.7engine/cocos/game/director.ts#L630) 返回 Director 当前持有的场景引用，类型里有 `null`。Scene 管理本次运行的节点树，Card 上的脚本是树里节点持有的组件。Director 不是 Card 的共同父节点。它还有独立的系统集合，负责把不同工作接进同一帧。

读 [Director.init](../../engine/3.8.7engine/cocos/game/director.ts#L849) 时标出三件事：注册通用 Scheduler，创建并初始化 Root，遍历已有系统调用 `init`，随后发出初始化事件。这不是每张卡片打开时再初始化一次。把系统注册在反复开关的面板里，必须设计清楚谁负责撤销。

## 沿着注册点找真正的比较器

[registerSystem](../../engine/3.8.7engine/cocos/game/director.ts#L701) 写入 `id` 和 `priority`，把对象推入数组，再排序。它本身没有按名字替换旧对象，也没有直接调用 `sys.init()`。`getSystem(name)` 使用查找，查到一个对象不能证明只注册过一个。`unregisterSystem` 接受实例，保存当初登记的对象有用。

[System.sortByPriority](../../engine/3.8.7engine/cocos/core/system.ts#L71) 在 a 的优先级低于 b 时返回正数，即高数值在前。常量 [LOW、MEDIUM、HIGH](../../engine/3.8.7engine/cocos/core/system.ts#L28) 分别是 0、100、200。还有个很大的 SCHEDULER 枚举值，但[这里实际注册 Scheduler](../../engine/3.8.7engine/cocos/game/director.ts#L854) 用的是 **200**。判断具体先后要找实参，不能只看名字。

再回 [tick 的两个循环](../../engine/3.8.7engine/cocos/game/director.ts#L780)：组件 update 在系统更新之前；所有系统 update 完成才进入组件 lateUpdate。清理点之后才依次执行系统 postUpdate。并不是每个系统做完 update 立即做自己的 postUpdate。调大数值能让汇总早于另一个系统，却跨不过组件阶段。

## 实验：一个生产者，三个读取位置

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
汇总优先级 0: 组件100 系统100 晚读125 后处理125
汇总优先级 300: 组件100 系统125 晚读125 后处理125
```

另一个读取系统固定优先级 100。初始数据相同，汇总只加一次 25。唯一改变的是汇总系统的顺序，因而只有系统读取这一列改变。模型用几个函数代替真实注册和两轮遍历，不模拟帧中注册、相同优先级及场景切换。

## 怎么改才表达了真正的依赖？

如果在本帧系统更新后读取就够，把页头刷新移到 `lateUpdate`，或者由汇总系统在提交新快照后通知显示层。若金额要等网络确认，调整阶段不能使尚未抵达的数据提前出现。可以把“领取中”和“已结算”作为两个可见状态，而不是把未确认金额当作到账金额。

**Web 复验：** 用两个不同 ID 的临时系统，一个执行 `total += 25`，一个只读，在同一帧另记一个组件的 `update` 与 `lateUpdate`。记录相同帧号、数值和系统名，测完按实例解除注册。重新进入场景若每帧多加 25，先查重复注册和旧引用；不要靠调低优先级掩盖多次更新。若没有任何系统日志，先确认当前 tick 是否暂停。

**练习：** 把汇总挪到高优先级系统的 `postUpdate`，组件 `lateUpdate` 能否读到本帧这次汇总？

**答案：** 不能。两个阶段的调用位置已经决定顺序，优先级只在各自遍历里生效。下一课观察另一种边界：场景请求被接受和场景真正接管也不是同一件事。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：12 帧内顺序](../s12_director_tick/README.md) · [下一课：14 场景接管](../s14_scene_handoff/README.md)
