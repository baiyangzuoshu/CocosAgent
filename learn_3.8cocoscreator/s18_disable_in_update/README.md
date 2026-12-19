# 第 18 课｜active、activeInHierarchy、enabled 在当前帧如何改变调度

> Creator 3.8.7 · Web · Stage02 ｜ [LevelUp L018 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L018-active_activeInHierarchy_enabled如何影响调度.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s18_disable_during_update/README.md)

**本课目标：** 在一帧里分别判断节点自己的开关、父链的活动结果和脚本的更新资格；区分本次函数结束、队列移除、重新启用与销毁。

假设 `Root.active = true`，其下 `Panel.active = false`，再下一级 `Button.active = true`，而 `ButtonScript.enabled = true`。按钮自己的两个开关都开着，它的脚本会不会更新？把 Panel 改回 true，又会恢复什么？

## 1. 哪个状态表示最终资格？

[Node.active](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L192) 保存自己的意愿。若父节点本来就不活动，写入本地开关也不能让孩子跨过父链。[activeInHierarchy](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L223) 才反映在场景里的实际激活状态。关闭 Panel 时，[激活器递归停用](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L288)会改变这个结果并通知组件，而非改写所有孩子的本地开关。

脚本自己的 [enabled](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L132) 又是一层。关闭 ButtonScript 并不等于关闭 Button、Sprite。只需禁止交互时可改 [Button.interactable](../../engine/3.8.7engine/cocos/ui/button.ts#L228)，不能认为这也会暂停旁边的脚本。

所以题首 Button 仍然 `active=true`，但 `activeInHierarchy=false`。普通逐帧更新还需要脚本已实现方法、完成登记、未被销毁，并且 Director 这轮推进逻辑。重新打开 Panel 恢复父链，不会把手动关闭的子节点或脚本一并打开，也不会重跑已经完成的 `start`。

## 2. 在 update 中把自己关掉

```ts
update() {
    this.enabled = false;
    this.node.x = 100;
    console.log('回到当前函数', this.node.x);
}
```

这段组件方法里没有 `return`。[disableComp](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L460) 先调用 `onDisable`，再[暂停该目标、移除登记](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L407)。[默认零序组](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L195)移除时可能用[尾项补位并调整游标](../../engine/3.8.7engine/cocos/core/utils/array.ts#L78)。不要指望同组其他脚本还按原相对顺序执行。若立刻重启，[更新中的登记](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L392)会暂存，等原有晚更新结束后才补入。

移出更新队列不会抹去正在运行的 JavaScript 调用栈。因此示例仍会写 100，但原来尚未执行的 `lateUpdate` 可以被取消。若此处不该再写值，明确返回。业务要立即刷新一次，应调用明确的业务函数，不要用反复启停来尝试递归执行 `update`。

## 3. 弹窗到底应当怎样关闭？

频繁重用的弹窗可以停用节点，再打开时恢复数据、输入和订阅。只暂停倒计时就停用脚本；一次性对象不再使用才申请销毁。[请求销毁](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1367)时可以得到请求是否受理的布尔值，但这不是“资源已释放”。 局部关闭也不等于暂停整个游戏，独立管理器和外部请求还可能继续。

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

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：17 执行顺序](../s17_execution_order/README.md) · [下一课：19 四种时间任务](../s19_animation_writers/README.md)
