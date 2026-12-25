# 第 19 课｜schedule、Action、Tween、Animation 的时间由谁推进

Creator 3.8.7 · Web · Stage02<br>
[LevelUp L019 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L019-schedule_Action_Tween_Animation的时间由谁推进.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s19_action_animation/README.md)

> **关键点**　到点通知和持续插值的用途不同。要判断半速影响谁，先找每种任务实际收到的时间步长。

**本课目标：** 从一次定时提示、组合位移、透明度过渡和关键帧动画追到实际时间输入。能说明暂停、停止、页面失活和同属性争写为何不是一回事。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

从 x=0 出发，要求 1 秒后到 100。一秒后才把 x 写成 100，与在这 1 秒内连续移动，终点一样，过程一样吗？

再把这次移动和一个动画剪辑叠在同一节点上，谁决定每帧的值？

## 1. 四种时间任务，各自保存什么？

1. **schedule 是到点通知。** `this.scheduleOnce(this.showResult, 1)` 经组件包装交给通用 Scheduler。

   `CallbackTimer` 首次只初始化，以后的更新才累计。达到阈值时也要有帧推进才会交付。

2. **Action 是过程的表达。** 不把 2.x 的 `node.runAction` 照搬为 3.8 项目入口。

   需要“移动一秒再通知”时写 `tween(node).by(1, { position: new Vec3(100, 0, 0) }).call(done).start()`。

   `by` 与 `call` 生成动作，组合结果交给 TweenSystem 内部的 ActionManager。

3. **Tween 计算属性。** 本版用 `tween(opacity).to(1, { opacity: 0 }).start()`，其中 `opacity` 是 UIOpacity 组件，不是 Node。

   `Tween.start` 记录起点与速度，`TweenSystem` 推进管理器，`step` 计算进度，`TweenAction` 写回结果。这和上一项不是两只独立运行的钟。

4. **Animation 按时间采样。** 准备一段只写旋转的长剪辑。

   `AnimationState` 处理延迟、首次采样与速度，`AnimationManager` 还处理过渡和混合。查变换写入时也要留意混合结果的 setRTS。

## 2. 同一个 tick，谁能影响谁？

`Director` 把同一个 `dt` 分别交给各系统。

Scheduler 是已登记的系统，它在自己的 update 里改变局部步长，不会把这个值重新传给动画和 Tween。

按本版的降序规则，`AnimationManager` 是 HIGH，`TweenSystem` 是 MEDIUM。

若两者都写同一局部位置，后写的 Tween 可能遮住剪辑，补间一结束，仍在采样的剪辑又会写回自己的值。

暂停一条 Tween 保留进度，停止则将它移除。首次给 Node 目标登记动作时还要看节点状态绑定。

**UIOpacity 是组件，不是 Node**，不能据此断言组件目标的补间也随节点自动暂停。本实验的淡出由脚本显式暂停和恢复。剪辑另看动画组件启停。

<a name="reading"></a>

### 源码精读：Scheduler 半速，为什么补间和剪辑仍能走完一秒？

**1. 从 Director 找每个系统的入参**<br>
[director.ts:780–786](../../engine/3.8.7engine/cocos/game/director.ts#L780-L786)

```ts
this._compScheduler.updatePhase(dt);
// Update systems
for (let i = 0; i < this._systems.length; ++i) {
    this._systems[i].update(dt);
}
// Late update for components
this._compScheduler.lateUpdatePhase(dt);
```

Director 每次迭代都传自己的 `dt`，没有把上一个系统的返回值传给下一个。因此查三个时钟是否一起减速，要分别进入系统内部。

**2. 缩放发生在 Scheduler 里面**<br>
[scheduler.ts:441–445](../../engine/3.8.7engine/cocos/core/scheduler.ts#L441-L445)

```ts
public update (dt: number): void {
    this._updateHashLocked = true;
    if (this._timeScale !== 1) {
        dt *= this._timeScale;
    }
```

数值形参 `dt` 是本次调用的局部值。传入 0.1 秒、比例 0.5，计时任务按 0.05 秒推进，Director 手里仍是 0.1 秒。

**3. 确认剪辑由谁登记**<br>
[animation-manager.ts:171–174](../../engine/3.8.7engine/cocos/animation/animation-manager.ts#L171-L174)

```ts
director.on(DirectorEvent.INIT, (): void => {
    const animationManager = new AnimationManager();
    director.registerSystem(AnimationManager.ID, animationManager, SystemPriority.HIGH);
});
```

AnimationManager 以 HIGH 登记为 Director 的系统，并非 Scheduler 里的目标。所以只调 Scheduler 比例，不会自动把剪辑的一秒压成半秒。

**4. 再看奖励补间的入口**<br>
[tween-system.ts:76–87](../../engine/3.8.7engine/cocos/tween/tween-system.ts#L76-L87)

```ts
    update (dt: number): void {
        if (!EDITOR_NOT_IN_PREVIEW || this._executeInEditMode) {
            this.actionMgr.update(dt);
        }
    }
}

director.on(DirectorEvent.INIT, () => {
    const sys = new TweenSystem();
    (TweenSystem as any).instance = sys;
    director.registerSystem(TweenSystem.ID, sys, SystemPriority.MEDIUM);
});
```

TweenSystem 以 MEDIUM 单独登记，普通运行时把自己的 `dt` 直接传给动作管理器。三秒计时可能更晚才到，但触发后放大 0.3 秒、还原 0.2 秒的补间不会因此自动变慢。

## 3. 倒计时结束后播放奖励动画

![等三秒再做补间：0.3 秒放大至 1.2 倍，再用 0.2 秒还原。](../../docs/cocos-creator-levelup/19.svg)

页面打开时等 3 秒，显示图案，0.3 秒放大至 1.2 倍，再花 0.2 秒恢复。

以下是控制器方法片段，假定节点已绑定、初始缩放为 1，`tween` 和 `Vec3` 已从 `cc` 导入。

```ts
onEnable() { this.scheduleOnce(this.reveal, 3); }

reveal() {
    this.rewardNode.active = true;
    this.effect = tween(this.rewardNode)
        .to(0.3, { scale: new Vec3(1.2, 1.2, 1) })
        .to(0.2, { scale: new Vec3(1, 1, 1) })
        .start();
}
```

`onDisable` 用 `this.unschedule(this.reveal)` 撤销还没到期的任务；若已开始播放，则停止仍有效的 `effect` 并重置显示。

前者不能取消已经登记的补间，后者也不会取消未来的计时回调。网络超时要另用适合的真实时钟，不能等暂停的游戏时间恢复后才判定超时。

## 4. Web 复验：先让四条链互不覆盖

用同一节点，将提示、位移、透明度与剪辑旋转分开。记录开始、完成、取消和对象身份。

先运行 2 秒再设为 inactive，重新启用后查看长剪辑和完成次数；然后重置，在第 0.5 秒提前关一次。

第一组的一秒动作已经结束，不能拿它们不再变化来证明暂停有效。再单独将剪辑改为同写位置，记录 `update`、各写入点和 `lateUpdate` 的结果。

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　连续推进两次，每次 500 ms

| 条件 | 到期次数 | 位移 | 剪辑时间 |
| --- | --- | --- | --- |
| 正常 | 1 | 100 | 1,000 ms |
| 中途停用 | 0 | 50 | 500 ms |
| 调度半速 | 0 | 100 | 1,000 ms |

<details>
<summary>展开完整运行日志</summary>

```text
一秒: 1/100/0/1000
中途停用: 0/50/127.5/500
Scheduler 半速: 0/100/0/1000
三秒后缩放: 1.0 1.2 1.0
两秒时关闭: 取消
```

</details>

**日志读法：** 前两行用 `到期次数/位移/透明度/剪辑累计毫秒` 表示两个 500 ms 的推进结果。

假定首次初始化已经在零点完成，起始透明度 255，数学插值保留小数；实际显示可能取整。第三行只将 Scheduler 比例改为 0.5。

后两行是独立的三秒计时实验，第一次补间采样作为新零点，而不是保证它与计时回调在同一帧。模型省略了真实曲线、浮点切段和绘制。

<a name="practice"></a>

## 练习

1. **概念：** 为什么不能把 Tween 当作独立定时线程？
2. **应用：** 要让演出暂停，网络超时仍有效，如何做？
3. **排错：** 完成通知出现两次，先查哪里？

<details>
<summary>展开参考答案</summary>

1. 它登记动作，靠帧内的管理器逐次采样，没有帧推进就无法继续插值。
2. 明确暂停演出的目标或系统，用真实截止时间处理超时，恢复时重新核对状态。
3. 对照每次启动的目标和实例，检查是否在每次启用都新建一份动作或函数，旧任务是否已经清理。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 21 处源码</summary>

**1. 四种时间任务，各自保存什么？**

- 组件包装　[component.ts:483](../../engine/3.8.7engine/cocos/scene-graph/component.ts#L483)
- CallbackTimer　[scheduler.ts:282](../../engine/3.8.7engine/cocos/core/scheduler.ts#L282)
- by　[tween.ts:496](../../engine/3.8.7engine/cocos/tween/tween.ts#L496)
- call　[tween.ts:572](../../engine/3.8.7engine/cocos/tween/tween.ts#L572)
- UIOpacity 组件　[ui-opacity.ts:63](../../engine/3.8.7engine/cocos/2d/components/ui-opacity.ts#L63)
- Tween.start　[tween.ts:329](../../engine/3.8.7engine/cocos/tween/tween.ts#L329)
- TweenSystem　[tween-system.ts:76](../../engine/3.8.7engine/cocos/tween/tween-system.ts#L76)
- step　[action-interval.ts:134](../../engine/3.8.7engine/cocos/tween/actions/action-interval.ts#L134)
- TweenAction　[tween-action.ts:403](../../engine/3.8.7engine/cocos/tween/tween-action.ts#L403)
- AnimationState　[animation-state.ts:482](../../engine/3.8.7engine/cocos/animation/animation-state.ts#L482)
- AnimationManager　[animation-manager.ts:81](../../engine/3.8.7engine/cocos/animation/animation-manager.ts#L81)
- 混合结果的 setRTS　[skeletal-animation-blending.ts:281](../../engine/3.8.7engine/cocos/3d/skeletal-animation/skeletal-animation-blending.ts#L281)

**2. 同一个 tick，谁能影响谁？**

- Director　[director.ts:780](../../engine/3.8.7engine/cocos/game/director.ts#L780)
- 已登记的系统　[director.ts:854](../../engine/3.8.7engine/cocos/game/director.ts#L854)
- 自己的 update　[scheduler.ts:441](../../engine/3.8.7engine/cocos/core/scheduler.ts#L441)
- AnimationManager　[animation-manager.ts:173](../../engine/3.8.7engine/cocos/animation/animation-manager.ts#L173)
- TweenSystem　[tween-system.ts:86](../../engine/3.8.7engine/cocos/tween/tween-system.ts#L86)
- 暂停一条 Tween　[tween.ts:373](../../engine/3.8.7engine/cocos/tween/tween.ts#L373)
- 停止　[tween.ts:358](../../engine/3.8.7engine/cocos/tween/tween.ts#L358)
- 节点状态绑定　[action-manager.ts:145](../../engine/3.8.7engine/cocos/tween/actions/action-manager.ts#L145)
- 动画组件启停　[animation-component.ts:176](../../engine/3.8.7engine/cocos/animation/animation-component.ts#L176)

</details>

## 本课小结

同样依赖时间，不代表使用同一目标或同一缩放规则。下一课把这些步长与 FPS、暂停恢复和真实时间分开。

---

[上一课：18 帧中开关](../s18_disable_in_update/README.md)　·　[下一课：20 游戏时间](../s20_time_domains/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
