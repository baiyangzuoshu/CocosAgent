# 第 07 课｜Node 和 Component 为什么要分开

Creator 2.4.15 · Web · Stage01<br>
[LevelUp L007 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L007-Node和Component为什么要分开.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s07_claim_command/README.md)

> **关键点**　商品的价格、红点和购买行为可以独立变化。用组合复用各项能力，让每份商品保留自己的状态。

**本课目标：** 商城要增加带动画、带倒计时、带红点、能接受引导的按钮。为什么不把每一种都做成一个新的 Node 子类？

用 `ShopItem` 拆出哪些能力值得复用，哪些依赖需要显式连接。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

## 如果所有能力都靠继承

先给一个普通按钮增加动画，接着再加红点。此时另一个页面也要红点，但不需要动画。把红点写进动画子类会带进多余功能；再建一条分支又要维护第二份红点逻辑。

再增加倒计时和引导，分支会越来越难选。这是**多项能力可以独立变化**时遇到的问题，并不意味着继承本身不能用。

把位置、父子关系、激活和事件交还给 Node。显示图案就挂 Sprite，识别点击就挂 Button，需要动画才接 Animation，需要倒计时才登记更新。

自定义脚本仍能继承 Component；但某个商品是否具备一种能力，主要由这个实例装配了什么决定。

## 看懂层级和组件列表

把 `ShopItem` 的层级和检查器内容写在一起，方括号里是挂载的组件，而非孩子：

```text
ShopItem [Sprite, Button, ShopItemScript]
├─ PriceLabel [Label]
└─ RedPoint [Sprite, RedPointScript]
```

![商品项由图标、价格、红点和交互组成，预览可以复用显示而不接购买命令。](../../docs/cocos-creator-levelup/07.svg)

`PriceLabel` 是场景中能定位和移动的节点，真正写数值的是它的 Label。RedPoint 也有自己的位置与显示状态。

业务只告诉红点“是否有未读”，不让红点自己从商城、背包和邮件系统各请求一遍数据。

标题、图标等若需要不同布局位置，就用子节点分别承载，不是把所有绘制组件都挤到一个节点上。

### 从 2.4.15 的挂载追到点击

`BaseNode.addComponent` 创建组件并写 `component.node`，而增加孩子走的是另一条路径。

下列是 `cc.Class` 的字段与刷新方法片段；通过 Inspector 把价格组件与红点节点拖到对应槽位：

```js
properties: { price: cc.Label, redPoint: cc.Node },
refresh (item) {
    this.price.string = String(item.price);
    this.redPoint.active = item.unread;
}
```

`Button` 只负责把合格的手势变成点击，配置的 Click Events 与节点 emit 是两个入口。

若一次点击发出两笔购买命令，分别数两条接线，不能靠把 ShopItem 再细分成更多子类来去重。

<a name="reading"></a>

### 源码精读：同一份 ShopItem 外观，购买命令从哪里来？

**1. 先分清子节点和组件**<br>
[base-node.js:451–462](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L451-L462)

```js
addChild (child) {

    if (CC_DEV && !(child instanceof cc._BaseNode)) {
        return cc.errorID(1634, cc.js.getClassName(child));
    }
    cc.assertID(child, 1606);
    cc.assertID(child._parent === null, 1605);

    // invokes the parent setter
    child.setParent(this);

},
```

加孩子最终走 `child.setParent(this)`。PriceLabel 因此拥有自己的父指针和相对位置；把它挂到 ShopItem 下，并不会把它上面的 Label 放进 ShopItem 的组件表。

**2. Button 如何接到节点的手势**<br>
[CCButton.js:614–618](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L614-L618)

```js
_registerNodeEvent () {
    this.node.on(cc.Node.EventType.TOUCH_START, this._onTouchBegan, this);
    this.node.on(cc.Node.EventType.TOUCH_MOVE, this._onTouchMove, this);
    this.node.on(cc.Node.EventType.TOUCH_END, this._onTouchEnded, this);
    this.node.on(cc.Node.EventType.TOUCH_CANCEL, this._onTouchCancel, this);
```

按下、移动、结束和取消都登记在 Button 所属的节点上。末尾的接收者是这个 Button 实例，不是商品数据。价格显示和红点逻辑可以不变，预览项则可以不接购买命令。

**3. 一次触摸结束，可能有两条业务入口**<br>
[CCButton.js:712–722](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L712-L722)

```js
_onTouchEnded (event) {
    if (!this.interactable || !this.enabledInHierarchy) return;

    if (this._pressed) {
        cc.Component.EventHandler.emitEvents(this.clickEvents, event);
        this.node.emit('click', this);
    }
    this._pressed = false;
    this._updateState();
    event.stopPropagation();
},
```

先排除不可交互或未在层级中启用的按钮。`_pressed` 成立时，配置事件得到触摸事件，随后节点的点击监听得到 Button 实例。两条接线都调用购买方法就可能扣两次；末尾阻止触摸传播不能撤回已经发出的通知。

## 工程案例：ActivityPanel.ts 越写越大，按什么拆？

先在一个文件里圈出“打开活动页”“刷新奖励列表”“倒计时到期”“显示红点”“进入引导”。

如果修改红点判定要同时碰网络、列表刷新和动画，问题不是文件行数本身，而是变化范围太大。

让页面控制器接收数据并协调开关，列表只管条目，倒计时只管时刻，红点和引导分别消费自己的输入。保留一条数据来源，别让五个组件都各自订阅同一回执去改同一字段。

**代价也要算。** 每拆一个组件都会增加引用、启停与可能的更新登记。两个对象若总在同一时机创建和停止，频繁互读私有字段，还要赌加载顺序，先考虑合并职责或明确调用顺序。组合不是组件数量竞赛。

## 实验：替换一种能力，不复制商品类

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　只更新商品的未读状态

| 对象 | 价格 | 红点 | 购买次数 |
| --- | --- | --- | --- |
| 商品 | 30 | 亮 | 1 |
| 预览 | 30 | 亮 | 0 |
| 已读商品 | 30 | 灭 | 1 |
| 原预览 | 30 | 亮 | 0 |

<details>
<summary>展开完整运行日志</summary>

```text
商品: 30 红点1 点击1
预览: 30 红点1 点击0
读过商品: 30 红点0 点击1
预览未变: 30 红点1 点击0
```

</details>

**日志读法：** 两份视图使用相同价格和同一种红点逻辑，预览没有购买能力。各模拟一次输入，再只把商品标记为已读。最后一列是累计业务命令，不是帧数。

代码以普通对象表示组件职责，不模拟引擎装配和触摸。

Web 复验时各建一个节点，查 Inspector 中引用是否分别指向自己的 PriceLabel 和 RedPoint，再临时移走预览上的交互接线。

<a name="practice"></a>

## 面试与练习

1. 为什么不用一个既是按钮又懂商城的节点？
2. 改变价格要写哪里？
3. 两行商品红点一起消失怎么查？

<details>
<summary>展开参考答案</summary>

1. 空间与功能变化的原因不同。复用红点时不应该被迫复用商城请求。
2. 写当前实例的 PriceLabel 上的 Label，而不是节点名或任意第一个子文本。

3. 先比较两个视图的红点实例，再确认数据是否被共享、事件是否携带正确商品 ID。把同一段逻辑复用两次不等于共享同一份可变状态。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 4 处源码</summary>

**看懂层级和组件列表**

- BaseNode.addComponent　[base-node.js:931](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L931)
- 增加孩子　[base-node.js:451](../../engine/2.4.15engine/cocos2d/core/utils/base-node.js#L451)
- Button　[CCButton.js:712](../../engine/2.4.15engine/cocos2d/core/components/CCButton.js#L712)
- 节点 emit　[CCNode.js:2240](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2240)

</details>

## 本课小结

可以用业务职责决定组件边界，用输入和输出决定它们怎样协作。下一课追踪组件在什么时候开始接收这些输入，又在什么时候停止。

---

[上一课：06 组件与脚本](../s06_label_lookup/README.md)　·　[下一课：08 生命周期](../s08_enable_lifetime/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
