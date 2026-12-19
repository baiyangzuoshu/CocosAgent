# 第 18 课｜active、activeInHierarchy、enabled 在当前帧如何改变调度

> Creator 2.4.15 · Web · Stage02 ｜ [LevelUp L018 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L018-active_activeInHierarchy_enabled如何影响调度.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s18_disable_in_update/README.md)

**本课目标：** 在一帧里分别判断节点自己的开关、父链的活动结果和脚本的更新资格；区分本次函数结束、队列移除、重新启用与销毁。

假设 `Root.active = true`，其下 `Panel.active = false`，再下一级 `Button.active = true`，而 `ButtonScript.enabled = true`。按钮自己的两个开关都开着，它的脚本会不会更新？把 Panel 改回 true，又会恢复什么？

## 1. 哪个状态表示最终资格？

[Node.active 的 setter](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L257)先修改自身意愿。父节点在活动层级中才立即通知激活器。子节点的 [activeInHierarchy](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L280) 是计算结果；关闭 Panel 时，[递归停用](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L178)会改变层级状态并通知对应组件，不用把每个孩子的 `_active` 改成 false。

脚本的 [enabled](../../engine/2.4.15engine/cocos2d/core/components/CCComponent.js#L170) 又是另一个开关。若只停用 ButtonScript，Button 和 Sprite 是别的组件，仍可能正常工作。只禁止交互时可改 [Button.interactable](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L184)，不应据此推断脚本也已退出更新。

所以题首 Button 仍然 `active=true`，但 `activeInHierarchy=false`。普通逐帧更新还需要脚本已实现方法、完成登记、未被销毁，并且 Director 这轮推进逻辑。重新打开 Panel 恢复父链，不会把手动关闭的子节点或脚本一并打开，也不会重跑已经完成的 `start`。

## 2. 在 update 中把自己关掉

```ts
update() {
    this.enabled = false;
    this.node.x = 100;
    console.log('回到当前函数', this.node.x);
}
```

这段组件方法里没有 `return`。[disableComp](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L413) 调 `onDisable`，[_onDisabled](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L335) 暂停目标并撤下排队的回调。[零序队列移除](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L161)可能用[尾项补位](../../engine/2.4.15engine/cocos2d/core/utils/mutable-forward-iterator.js#L62)，同时修正游标；因此同一组剩余调用的相对顺序可能变化。若立即重新启用，[更新中的登记](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js#L322)先进入延迟名单，等原来的晚更新结束才补入。

移出更新队列不会抹去正在运行的 JavaScript 调用栈。因此示例仍会写 100，但原来尚未执行的 `lateUpdate` 可以被取消。若此处不该再写值，明确返回。业务要立即刷新一次，应调用明确的业务函数，不要用反复启停来尝试递归执行 `update`。

## 3. 弹窗到底应当怎样关闭？

频繁重用的弹窗可以停用节点，再打开时恢复数据、输入和订阅。只暂停倒计时就停用脚本；一次性对象不再使用才申请销毁。[请求销毁](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L1060)时会先失活，但 `destroy()` 的节点包装没有返回底层布尔值。 局部关闭也不等于暂停整个游戏，独立管理器和外部请求还可能继续。

## 4. Web 复验：状态矩阵与独立实验

把采样脚本挂到 Panel 外，每隔 0.5 秒读取 Button 的 `active`、`activeInHierarchy`、脚本 `enabled`、节点普通 `isValid` 和下一次是否更新。先以全开状态为基线，依次关父、开父、关子、停脚本、启脚本。最后补做一组开子后只停脚本的对照。帧中自停实验另开一轮，避免它改变前面的初始条件。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
全开: 11111
关父: 10110
开父: 11111
关子: 00110
停脚本: 00010
启脚本: 00110
仅停脚本: 11010
自停: update onDisable x100 下一帧0
同帧重开: update onDisable onEnable x100 下一帧1
```

每组五位依次是上述五项，1 表示真。父节点关掉时仍保留孩子自己的开关；在孩子关闭时只写脚本开关，层级资格不会恢复。这里的普通有效性只表示采样时对象尚在，不证明允许交互。末两行模拟同步停用和待登记，不含真实节点、异常回调、销毁队列或重入。

## 练习与答案

- **概念：** 有效对象一定在更新吗？**答案：** 否。层级、组件、队列和全局运行状态都可能阻止更新。
- **应用：** 对象池回收敌人，是不是每次都应销毁？**答案：** 复用的前提是保留实例，离开活动树时解除旧监听、停止相关任务；取回后重设血量、速度和目标。
- **排错：** 按钮可见却点不到，先提升 ButtonScript 的执行次序吗？**答案：** 先查实际的 Button 组件、交互开关、遮挡与命中。若只有脚本不动，则查启用、父链和暂停状态。

**小结：** 层级决定能否参与，登记决定哪一轮开始，函数是否返回由当前代码决定。下一课再问四种时间任务会不会随这些开关一起停。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：17 执行顺序](../s17_execution_order/README.md) · [下一课：19 四种时间任务](../s19_action_animation/README.md)
