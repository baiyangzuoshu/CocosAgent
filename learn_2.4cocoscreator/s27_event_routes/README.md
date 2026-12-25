# 第 27 课｜节点事件的捕获、目标和冒泡

Creator 2.4.15 · Web · Stage03<br>
[LevelUp L027 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/03_Runtime_Assets/L027-节点事件的捕获目标和冒泡.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s27_event_propagation/README.md)

> **关键点**　先区分一次事件沿父链传播、同一位置的多份监听和按钮的另一套业务入口，再决定在哪里停止传播。

**本课目标：** 解释商城条目里一次抬手为何可能同时购买和打开详情，用三层监听重放捕获、目标和冒泡，区分传播、重复注册及另一条业务入口。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 1. 点 BuyButton，为什么 Item 也打开详情？

在 `ShopList` 下放一个 `Item`，它有两个孩子 `Icon` 和 `BuyButton`。

Item 的普通 `TOUCH_END` 负责详情，BuyButton 的普通 `TOUCH_END` 负责购买。

第一次用**只挂触摸监听的普通节点**重现，不要先挂 Button 组件。假定已经命中 BuyButton，手指在里面正常抬起，事件允许冒泡，起初没有人停止传播。

命中决定的 `target` 是 BuyButton。沿途运行监听的节点叫 `currentTarget`。

在 Item 的回调里，这两个对象分别是 BuyButton、Item；注册时传入的 `this` 只是回调的接收者，不是命中目标。Icon 是兄弟，不在本次父链上。

## 2. 先预测完整路径，再决定在哪一步停

![一次触摸从 ShopList 经 Item 捕获到 BuyButton，再由 Item 向 ShopList 冒泡。](../../docs/cocos-creator-levelup/27.svg)

| 阶段 | 在这棵树中可能出现的顺序 |
| --- | --- |
| 1 捕获 | ShopList 的捕获监听先看，接着 Item 的捕获监听。 |
| 2 目标 | BuyButton 的捕获监听和普通监听都在目标上。 |
| 3 冒泡 | Item 普通监听打开详情，再轮到 ShopList 普通监听。 |

`CCNode._doDispatchEvent` 固定原始 `target`，每次调用前切换 `currentTarget`。

祖先链从近往远收集，捕获时倒序访问；在目标先读捕获表，再看普通表。若 bubbles 成立且未停止，再从近处向外访问祖先普通监听。

在 BuyButton 的普通 `TOUCH_END` 回调里调用 `event.stopPropagation()`，再执行本地购买，父项就不再因这次冒泡打开详情。

先前捕获监听已经记录的日志或提交的命令不会回滚。父层若仍需统计，可以在 Item 的详情逻辑中过滤交互子树，而不截断所有后续监听。

捕获适合统一观察，不适合每个父层都抢着处理同一笔购买。

<a name="reading"></a>

### 源码精读：把 BuyButton 的一次派发还原成六条日志

**1. 捕获：为什么 ShopList 最先听到**<br>
[CCNode.js:610–626](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L610-L626)

```js
cachedArray.length = 0;
owner._getCapturingTargets(event.type, cachedArray);
// capturing
event.eventPhase = 1;
for (i = cachedArray.length - 1; i >= 0; --i) {
    target = cachedArray[i];
    if (target._capturingListeners) {
        event.currentTarget = target;
        // fire event
        target._capturingListeners.emit(event.type, event, cachedArray);
        // check if propagation stopped
        if (event._propagationStopped) {
            cachedArray.length = 0;
            return;
        }
    }
}
```

祖先表从近到远收集，却从末尾向前遍历。于是先 ShopList，再 Item，阶段号都是 1。若最外层在这里截停，循环后的目标阶段根本不会到达。

**2. 目标：为什么连续出现两个 2**<br>
[CCNode.js:631–638](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L631-L638)

```js
event.eventPhase = 2;
event.currentTarget = owner;
if (owner._capturingListeners) {
    owner._capturingListeners.emit(event.type, event);
}
if (!event._propagationImmediateStopped && owner._bubblingListeners) {
    owner._bubblingListeners.emit(event.type, event);
}
```

`currentTarget` 换成 BuyButton 后，先发捕获监听，再判断是否立即停止，随后才发普通监听。中间没改阶段号。因此普通停止传播与立即停止当前目标的后续监听不能混用。

**3. 冒泡：为什么有时少两条日志**<br>
[CCNode.js:640–655](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L640-L655)

```js
if (!event._propagationStopped && event.bubbles) {
    // Event.BUBBLING_PHASE
    owner._getBubblingTargets(event.type, cachedArray);
    // propagate
    event.eventPhase = 3;
    for (i = 0; i < cachedArray.length; ++i) {
        target = cachedArray[i];
        if (target._bubblingListeners) {
            event.currentTarget = target;
            // fire event
            target._bubblingListeners.emit(event.type, event);
            // check if propagation stopped
            if (event._propagationStopped) {
                cachedArray.length = 0;
                return;
            }
```

只有尚未停止且 `bubbles` 为真才进入阶段 3。这次从下标 0 向上走，先 Item 后 ShopList。目标处截停会去掉这两条，但不会撤回已经运行的捕获监听，也不会自动合并另一条购买入口。

## 3. 为什么停止冒泡还会重复购买？

`emit` 只查当前节点普通表，沿树要用 `dispatchEvent`。还要读 `CCNode.on`：内置触摸经过系统事件判断，才按 `useCapture` 选表。

对自定义名 `purchase`，第四个参数即便为真，也会登记到普通表。因此同一组注册不能保证业务消息也像触摸那样先调用祖先。

独立事件总线按订阅表工作，既不沿 ShopList 父链，也不会因隐藏页面自动撤掉所有闭包。

排查时同时记事件来源、触点 ID、类型、`target`、`currentTarget` 和阶段。

若父子各一次先查冒泡；同节点同阶段多次则查多份监听；若入口分别来自 Click Events 和手写触摸，查业务接线；若还来自全局手势或另一个消息源，按各自来源追踪。

还原真实控件时注意：cc.Button 的触摸结束处理对符合条件的点击既执行配置回调又在本节点发 `click`，并停止这次触摸继续传播。

因此**已挂按钮的版本可能不会复现普通节点的冒泡故障**。要按 START、MOVE、END、CANCEL 维护手势，不能在触摸开始时就结算，否则列表滚动也可能被购买。

## 4. EventPhaseProbe：三层、两张表、四组对照

在 Canvas 下嵌套 `Outer`、`Middle`、`Inner`，尺寸依次是 `400×400`、`260×260`、`120×120`，中心对齐，给各层加不同颜色的 Sprite。

三层各挂一份探针。此处使用 `cc.Node.EventType.TOUCH_END`，取消时也要选对监听表。

<details>
<summary>展开工程脚本 · TypeScript（15 行）</summary>

```ts
private eventType = cc.Node.EventType.TOUCH_END;
private capture(event: cc.Event.EventTouch) {
    console.log('捕获表', event.target, event.currentTarget, event.eventPhase);
}
private ordinary(event: cc.Event.EventTouch) {
    console.log('普通表', event.target, event.currentTarget, event.eventPhase);
}
onEnable() {
    this.node.on(this.eventType, this.capture, this, true);
    this.node.on(this.eventType, this.ordinary, this, false);
}
onDisable() {
    this.node.off(this.eventType, this.capture, this, true);
    this.node.off(this.eventType, this.ordinary, this, false);
}
```

</details>

先点中心。第二轮只在 Inner 的普通监听中加入 `event.stopPropagation()`，第三轮恢复后只在 Outer 的捕获监听中加入同一语句。

第四轮单独验证登记身份：对照同一方法重复登记、每次启用都创建新闭包、保存原回调成对注销。

函数与目标查重意味着只漏一次 `off` 并不必然产生重复调用；用新箭头函数去退订旧函数则对不上。实验结束要恢复原来的配对。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　三个启用周期后，同一事件调用几次

| 注册方式 | 调用次数 |
| --- | --- |
| 始终使用同一函数 | 1 |
| 每次创建新闭包，旧的仍在 | 3 |
| 成对注册和退订 | 1 |

<details>
<summary>展开完整运行日志</summary>

```text
完整 Outer捕1 Middle捕1 Inner捕2 Inner普2 Middle普3 Outer普3
Inner截停 Outer捕1 Middle捕1 Inner捕2 Inner普2
Outer截停 Outer捕1
固定函数/新闭包/成对退订 1/3/1
自定义冒泡事件 BuyButton/ShopList
```

</details>

**日志读法：** 第一行的 `Inner捕2` 和 `Inner普2` 是同一目标的两张表，不是两次点击。模型固定父链和触点归属，用三个启用周期测试函数身份。

最后一行另发一个允许冒泡的自定义事件，只给 ShopList 请求捕获、给 BuyButton 普通监听，验证本版的注册分支；不是第四次触摸。

<a name="practice"></a>

## 5. 练习

1. **概念：** Inner 停止冒泡能消掉 Outer 已写入的日志吗？
2. **应用：** Item 里的 `FavoriteButton` 只负责收藏。如何避免同时打开详情？
3. **排错：** 页面每次显示，确认按钮就多执行一次。按什么顺序排查？
4. **反例：** Canvas 捕获所有事件再按节点名派命令可行吗？

<details>
<summary>展开参考答案</summary>

1. 不能。停止影响尚未走过的路径，不撤销过去的副作用，更不等于暂停独立输入。
2. 由目标确认手势并执行收藏，父级详情过滤该交互区域，或在不需要继续传递时停止这一条触摸。不要又在父级捕获时执行收藏。

3. 依次核对触点数量、事件类型和阶段、目标与当前节点、监听组件实例、函数与 `this` 身份、注销时机和捕获开关，再查 Inspector 与全局入口。

   不要用只传事件名的退订误删其他组件的监听。

4. 同名、层级重构和控件取消都会破坏这种约定。捕获做观察，目标管理手势与命令，容器只做明确的委托。

   若点 `CloseButton` 还让地图移动，先检查地图是否来自另一条输入通路，而不是反复给关闭按钮加截停。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 13 处源码</summary>

**2. 先预测完整路径，再决定在哪一步停**

- CCNode._doDispatchEvent　[CCNode.js:605](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L605)
- 从近往远收集　[CCNode.js:2364](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2364)
- 在目标　[CCNode.js:631](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L631)
- bubbles 成立且未停止　[CCNode.js:640](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L640)
- event.stopPropagation()　[event.js:139](../../engine/2.4.15engine/cocos2d/core/event/event.js#L139)

**3. 为什么停止冒泡还会重复购买？**

- `emit`　[CCNode.js:2240](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2240)
- `dispatchEvent`　[CCNode.js:2255](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2255)
- CCNode.on　[CCNode.js:1984](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1984)
- 系统事件判断　[CCNode.js:1937](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1937)
- 登记到普通表　[CCNode.js:2010](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2010)
- cc.Button 的触摸结束处理　[CCButton.js:712](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L712)

**4. EventPhaseProbe：三层、两张表、四组对照**

- 选对监听表　[CCNode.js:2141](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2141)
- 函数与目标查重　[callbacks-invoker.js:223](../../engine/2.4.15engine/cocos2d/core/platform/callbacks-invoker.js#L223)

</details>

## 本课小结

一次命中可以有多次监听调用。下一课把时间往前移，追踪目标到底是怎么被选中的。

---

[上一课：26 常驻与退出](../s26_scene_subscriptions/README.md)　·　[下一课：28 触摸与遮挡](../s28_scroll_gesture/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
