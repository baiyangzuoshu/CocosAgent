# 第 08 课｜onLoad、start、update 到底什么时候执行

Creator 3.8.7 · Web · Stage01<br>
[LevelUp L008 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/01_Creator2x_Foundation/L008-onLoad_start_update到底什么时候执行.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s08_enable_lifetime/README.md)

> **关键点**　`onLoad` 和已经执行过的 `start` 不随同一实例的重新启用而重复执行。每次打开都需要的订阅，应在启用和停用时成对处理。

**本课目标：** 同一个面板开关三次，为什么初始化只执行一次，而点一下按钮却可能执行三次业务回调？

从一个组件实例的时间线判断哪段代码应写在 `onLoad`、`start`、`update` 或成对的启停回调里。

[实验结果](#lab)　·　[练习](#practice)　·　[源码定位](#sources)

## 先看一生，再看一帧

上一讲把点击和业务拆成了不同组件。现在让按钮在第一次进入活动场景之前就挂好脚本，脚本起初启用，所有回调都正常返回。只观察这一个实例：

- **`onLoad`**　第一次随节点加载。找到 Icon、Button 等固定引用，准备自己的字段。

- **`onEnable`**　每次进入有效启用状态。接收当前页面所需的输入或消息。

- **`start`**　第一次取得启动机会。使用同一批已完成加载的引用做一次初始化。

- **`update(dt)`、`lateUpdate(dt)`**　正常更新帧。前者推进运动，后者可读取先前写入的位置。

- **`onDisable`**　退出启用状态。停止这轮订阅，保留能再次使用的状态。

- **符合条件时 `onDestroy`**　实例真正清理。归还由实例拥有的资源，断开外部引用。

`new`、挂到节点、进入活动场景、组件启用、经过第一次更新不是同一步。反例：先让节点入场，但脚本取消勾选。随后短暂启用，在启动阶段到来前立刻停用。

你可能已经看到了 `onLoad`、`onEnable`、`onDisable`，却还没有 `start`。

![同一实例第一次打开后立即停用。第二次才执行 start，第三次直接更新，不重复执行 start。](../../docs/cocos-creator-levelup/08.svg)

## 3.8.7 的两个入口

从 `NodeActivator.activateNode` 看普通整树激活：递归收集后分批执行 preload、onLoad 和 onEnable。

`activateComp` 安排首次加载之后，才检查 `_enabled`。因此节点入场时脚本即使禁用也可能完成加载。整棵树从未激活是另一种情况。

然后看 `Director.tick` 与调度器。登记时检查 `internalStart` 和 `IsStartCalled`，停用时撤掉尚未执行的启动与后续更新。

真正调用分别发生在 `startPhase`、`updatePhase`。最终 `destroyComp` 还会检查加载完成标志；没定义 onLoad 也可取得这个标志。

下面是业务组件内部的片段，`Button` 和 `Node` 从 `cc` 导入。按钮上已有 Button，不另配点击入口：

<details>
<summary>展开工程脚本 · TypeScript（11 行）</summary>

```ts
private icon: Node | null = null;
private button: Button | null = null;
onLoad() {
    this.icon = this.node.getChildByName('Icon');
    this.button = this.getComponent(Button);
}
onEnable() { this.node.on(Button.EventType.CLICK, this.onClick, this); }
start() { console.log('首次准备', !!this.icon, !!this.button); }
update(dt: number) { this.node.x += 100 * dt; }
onDisable() { this.node.off(Button.EventType.CLICK, this.onClick, this); }
private onClick() { console.log('click'); }
```

</details>

`Node.on` 交给节点事件处理器。回调表会按类型、回调和目标检查已有项。不能只数执行了几次 `on` 就断言有几份监听。

## 工程案例：按钮重开后回调越来越多

把 `onEnable` 中的回调改成 `() => this.onClick()`，`onDisable` 再创建一份长得一样的箭头函数去取消。

每次调用都会创建不同的函数对象，旧的没有移除。第三次打开时旧的两份还在。反过来，把唯一一次注册放在 `start`，第一次退出就解除，重开时又没有人补回。

把同一方法、同一目标和同一事件类型成对放到启停回调中，才能与这一轮的寿命一致。

`TOUCH_END` 也可以在启停时配对订阅，但它报告一次触摸的结束，不保证满足 Button 的按下、取消与可交互条件。

只想执行一次按钮业务，就不要把触摸结束和 `click` 都接到同一份提交逻辑。

## 实验：把运动时间和回调次数分开

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　每秒移动 100 个单位

| 本次步长 | 计算 | 移动距离 |
| --- | --- | --- |
| 16 ms | 100 × 0.016 | 1.6 |
| 32 ms | 100 × 0.032 | 3.2 |

<details>
<summary>展开完整运行日志</summary>

```text
生命周期: load enable disable enable start update disable enable update disable destroy
移动距离: 16ms 1.6 / 32ms 3.2
第三次打开后点击: 3 / 1 / 1 / 0
```

</details>

**日志读法：** 第一行只跟一个实例：第一次启用后立刻停用，第二次启用才有 `start`，第三次启用直接更新。这里省略未实现的回调和延迟清理的等待。

第二行分别用每秒 100 个单位乘 `0.016` 和 `0.032` 秒。如果不乘 `dt` 而逐帧加固定数，速度会受更新频率影响。

第三行做四组独立实验，每组三次打开、前两次关闭，最后才点击。固定事件类型和目标，用集合比较函数身份，不模拟真实触摸和全部框架队列。

**第三次打开后点一次，回调执行几次？**

- **3 次**　开与关分别创建闭包。前两份旧函数仍在。

- **1 次**　启停用同一方法配对。只有本轮的监听。

- **1 次**　重复注册同一方法，不解除。同一监听表会查重，但不保证关窗期间已停止接收事件。

- **0 次**　只在 `start` 注册，每次停用解除。重开没有第二次 `start`。

**Web 复验：** 给每个实例一个标识，记启停、帧号、按钮发出点击和业务收到点击的次数。

若只有一次发出却进三次业务，查回调身份和 Inspector 接线；若三次来自不同组件，先查是否重复实例化。

<a name="practice"></a>

## 练习

1. 在 `onLoad` 里能假定其他所有脚本都准备完了吗？
2. 只禁用脚本会关掉按钮图片吗？
3. 空 `update` 是否像没写一样？

<details>
<summary>展开参考答案</summary>

1. 不能。它适合本实例自己的准备；同批依赖可放到首次 `start`，异步数据仍需明确的完成信号。
2. 不会因此停掉同节点的 Sprite；关掉父节点则影响整组。
3. 它仍是函数，能进入更新队列。只有点击时才需要工作的脚本应删掉空回调。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 13 处源码</summary>

**3.8.7 的两个入口**

- NodeActivator.activateNode　[node-activator.ts:158](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L158)
- activateComp　[node-activator.ts:195](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L195)
- 检查 `_enabled`　[node-activator.ts:223](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L223)
- Director.tick　[director.ts:778](../../engine/3.8.7engine/cocos/game/director.ts#L778)
- 登记时　[component-scheduler.ts:532](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L532)
- 停用时　[component-scheduler.ts:407](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L407)
- startPhase　[component-scheduler.ts:473](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L473)
- updatePhase　[component-scheduler.ts:503](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L503)
- destroyComp　[node-activator.ts:240](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L240)
- 没定义 onLoad　[node-activator.ts:219](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L219)
- Node.on　[node.ts:1251](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1251)
- 节点事件处理器　[node-event-processor.ts:208](../../engine/3.8.7engine/cocos/scene-graph/node-event-processor.ts#L208)
- 回调表　[callbacks-invoker.ts:205](../../engine/3.8.7engine/cocos/core/event/callbacks-invoker.ts#L205)

</details>

## 本课小结

加载和首次启动属于实例，启停属于每一轮使用，`dt` 属于当帧。下一讲分别控制节点、单项能力和对象本身的寿命。

---

[上一课：07 组合设计](../s07_claim_command/README.md)　·　[下一课：09 启停和销毁](../s09_deferred_destroy/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
