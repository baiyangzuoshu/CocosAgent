# 第 16 课｜组件生命周期如何注册、启用和移出调度队列

Creator 3.8.7 · Web · Stage02<br>
[LevelUp L016 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L016-组件生命周期如何注册和调用.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s16_runtime_attach/README.md)

> **关键点**　停用会撤销后续更新资格，但不会让正在执行的函数立即返回。重开节点也不会替你启用已自停的脚本。

**本课目标：** 从创建实例追到第一次更新，再观察退出、重启和销毁。能通过回调和队列证据判断一份工作究竟属于实例还是一次打开过程。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

同一个弹窗反复打开。第一次能正常显示，第二次收不到 `reward-change`；把注册位置换了一下，第三次反而收到三遍。

究竟是组件又创建了，还是同一个实例重新进了调度队列？

## 1. 对象已经存在，为什么还不能 update？

`Node.addComponent` 先构造实例、绑定节点并加入列表，若节点已活动，会在返回前尝试激活。整棵树入场则由 `NodeActivator` 收集后分批调用。

在 `activateComp` 中，首次加载的处理在启用条件之前。

先在未激活的父节点下挂脚本，构造完成不代表能更新。首次进入活动层级时，即便脚本被禁用，也可能已经收到 `onLoad`。

把稳定的 Label 引用准备放在这里；组件符合启用条件后，`onEnable` 才适合刷新本轮数据。

`start` 是首次正式运行前的准备，不等于构造函数，也不等于每次打开。

## 2. 正式登记、帧中插入与移除

`enableComp` 处理 `onEnable`，`_onEnabled` 恢复普通调度目标。

正式登记通过 `internalStart` 等内部入口读取脚本方法，`start` 还有完成标记。项目脚本只需实现公开生命周期方法。

如果在其他组件的 `update` 中启用，新组件先进入延迟名单。晚更新收尾会补登记并调用 start，本帧的两轮组件更新却已经错过。

若在创建者的 `start` 中启用，启动阶段末尾还有一次更早的处理机会。

`disableComp` 先调 `onDisable`，再暂停该目标并撤销登记。未正式登记时移出延迟名单，已登记时撤销尚未启动的 `start` 与后续更新。

![在 update 内自停，onDisable 同步执行，返回后还会运行当前函数剩余语句。](../../docs/cocos-creator-levelup/16.svg)

真正销毁时，组件预清理取消本组件的计时回调。

<a name="reading"></a>

### 源码精读：在 update 里关掉再打开，会立即再跑一遍吗？

**1. 先看停用如何嵌进当前调用**<br>
[component-scheduler.ts:460–467](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L460-L467)

```ts
public disableComp (comp: Component): void {
    if (comp._objFlags & IsOnEnableCalled) {
        if (comp.internalOnDisable) {
            comp.internalOnDisable();
        }
        this._onDisabled(comp);
    }
}
```

已执行过启用流程的组件先同步收到停用回调，然后才进入 `_onDisabled`。因此可以在回调里撤下 `reward-change` 订阅；返回后，正在执行的业务方法仍从赋值语句之后继续。

**2. 恢复目标不等于插回正在遍历的队列**<br>
[component-scheduler.ts:392–402](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L392-L402)

```ts
public _onEnabled (comp: Component): void {
    legacyCC.director.getScheduler().resumeTarget(comp);
    comp._objFlags |= IsOnEnableCalled;

    // schedule
    if (this._updating) {
        this._deferredComps.push(comp);
    } else {
        this._scheduleImmediate(comp);
    }
}
```

启用时先恢复目标、设置启用标志。若 `_updating` 为真，组件进入 `_deferredComps`；否则才立即登记。只重开节点不能替已自行禁用的脚本把 `enabled` 改回真。

**3. 定位本帧补登记的时机**<br>
[component-scheduler.ts:512–521](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L512-L521)

```ts
public lateUpdatePhase (dt: number): void {
    this.lateUpdateInvoker.invoke(dt);

    // End of this frame
    this._updating = false;

    // Start components of new activated nodes during update and lateUpdate
    // They will be running in the next frame
    this._startForNewComps();
}
```

先执行原有的晚更新，再把 `_updating` 复位，最后处理新增组件。此时本轮更新和晚更新都已过去，不能靠重新启用让它们再执行一次。

**4. 最后补的是 start，不是 update**<br>
[component-scheduler.ts:525–530](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L525-L530)

```ts
private _startForNewComps (): void {
    if (this._deferredComps.length > 0) {
        this._deferredSchedule();
        this.startInvoker.invoke();
    }
}
```

延迟列表非空才补登记，随后调用的是 `startInvoker`。从未启动过的组件可能在这里首次启动；已启动的探针重开不会重跑 `start`。弹窗要立刻显示最新奖励，应在启用时主动刷新。

## 3. 把订阅寿命和弹窗对齐

假定 `eventBus` 与 `refreshData` 已经准备好。

`onEnable` 中先主动刷新，再用 `this.eventBus.on('reward-change', this.refreshData, this)`；在 `onDisable` 中用相同的事件名、方法和接收者 `off`。

不要分别 `bind` 出两个函数。若只在 `start` 里订阅，关闭时却解绑，同一实例二次出现就收不到消息。

反过来，每次启动匿名函数但不解绑，会把多份工作留在长寿命对象上。

**异步反例：** 请求 A 发出后关闭弹窗，再打开并请求 B。A 返回时即使实例仍有效，也不是当前这次打开。

退出时使请求代次失效，在返回点核对当前代次、对象有效性与显示资格；仅 `destroy()` 不能取消外部服务的回调。

## 4. LifecycleProbe：在更新里停用自己

**Web 复验：** 在弹窗下放一个 Label 和 `LifecycleProbe`，给加载、启用、启动、更新、停用、销毁各记一条实例与帧号。

每次 `update` 里执行 `this.enabled = false`。从弹窗外切换父节点，再启用探针，最后销毁弹窗。

让事件总线同步记录订阅数，不能用已经禁用的组件负责重新启用自己。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　刷新与重新启用

| 操作 | 关键回调 | 订阅数 |
| --- | --- | --- |
| 首次打开 | 加载、启用、刷新 | 1 |
| 首次更新 | 启动、更新、自停 | 0 |
| 只重开节点 | 无 | 0 |
| 重新启用 | 刷新、更新、自停 | 0 |
| 延迟清理 | 销毁 | 0 |

<details>
<summary>展开完整运行日志</summary>

```text
已挂载: - | 0
打开: onLoad onEnable refresh | 1
首次更新: start update onDisable update尾 | 0
只重开节点: - | 0
启用再更新: onEnable refresh update onDisable update尾 | 0
延迟清理: onDestroy | 0
```

</details>

模型按“先挂载、开窗、更新自停、关窗重开、外部启用、再次自停、销毁清理”回放。第四个操作并未写回 `enabled=true`，所以只重开节点不足以恢复探针。

`update尾` 特意证明停用不会替当前 JavaScript 函数执行 `return`。这里只模拟稳定状态和一个已加载实例，不实现完整场景树或真实异步请求。

<a name="practice"></a>

## 练习

1. **概念：** `onLoad` 和 `start` 都出现一次，能当成同一个时点吗？
2. **应用：** 每次打开都要刷新数据，写在哪里？
3. **排错：** 好像执行了两次 `start`，先看什么？

<details>
<summary>展开参考答案</summary>

1. 不能。加载可能早于启用，启动取决于后续调度。一次还没启动就被撤下的组件，重开时才能第一次 `start`。
2. 用 `onEnable` 或明确的打开入口，关闭时注销对应消息。
3. 比对实例标识和构造记录，确认是否又实例化了弹窗；完全没有日志时则查脚本编译、挂载和场景归属。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 13 处源码</summary>

**1. 对象已经存在，为什么还不能 update？**

- Node.addComponent　[node.ts:1126](../../engine/3.8.7engine/cocos/scene-graph/node.ts#L1126)
- NodeActivator　[node-activator.ts:158](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L158)
- activateComp　[node-activator.ts:195](../../engine/3.8.7engine/cocos/scene-graph/node-activator.ts#L195)

**2. 正式登记、帧中插入与移除**

- enableComp　[component-scheduler.ts:436](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L436)
- _onEnabled　[component-scheduler.ts:392](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L392)
- 正式登记　[component-scheduler.ts:532](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L532)
- 完成标记　[component-scheduler.ts:274](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L274)
- 晚更新收尾　[component-scheduler.ts:512](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L512)
- 补登记并调用 start　[component-scheduler.ts:525](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L525)
- 启动阶段末尾　[component-scheduler.ts:473](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L473)
- disableComp　[component-scheduler.ts:460](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L460)
- 暂停该目标并撤销登记　[component-scheduler.ts:407](../../engine/3.8.7engine/cocos/scene-graph/component-scheduler.ts#L407)
- 组件预清理　[component.ts:405](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L405)

</details>

## 本课小结

实例寿命、启用寿命和当前函数调用是三个尺度。下一课让多个组件同时进队，观察谁先读到谁的结果。

---

[上一课：15 两套调度器](../s15_timer_first_tick/README.md)　·　[下一课：17 执行顺序](../s17_execution_order/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
