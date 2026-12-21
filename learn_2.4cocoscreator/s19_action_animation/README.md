# 第 19 课｜schedule、Action、Tween、Animation 的时间由谁推进

Creator 2.4.15 · Web · Stage02<br>
[LevelUp L019 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L019-schedule_Action_Tween_Animation的时间由谁推进.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s19_animation_writers/README.md)

> **关键点**　到点通知和持续插值的用途不同。要判断半速影响谁，先找每种任务实际收到的时间步长。

**本课目标：** 从一次定时提示、组合位移、透明度过渡和关键帧动画追到实际时间输入。能说明暂停、停止、页面失活和同属性争写为何不是一回事。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

从 x=0 出发，要求 1 秒后到 100。一秒后才把 x 写成 100，与在这 1 秒内连续移动，终点一样，过程一样吗？

再把这次移动和一个动画剪辑叠在同一节点上，谁决定每帧的值？

## 1. 四种时间任务，各自保存什么？

1. **schedule 是到点通知。** `this.scheduleOnce(this.showResult, 1)` 经组件包装进入普通 Scheduler。

   `CallbackTimer` 第一次只初始化，后续累计到期才调用。即使过了整秒也得等下一次实际推进。

2. **Action 组织过程。** `node.runAction(cc.sequence(cc.moveBy(1, 100, 0), cc.callFunc(done)))` 表示移动再回调。

   组合把动作串起来，`runAction` 交给动作管理器，`update` 在后续帧调用 `step`。结束回调属于动作链，不是另一只一秒计时器。

3. **Tween 计算属性。** `cc.tween(node).to(1, { opacity: 0 }).start()` 把初始不透明度过渡到 0。

   `start` 先组合最终动作，再交给同一个 ActionManager；`TweenAction` 写回插值结果。简单间隔动作首次 step 从零点起步。

4. **Animation 按时间采样。** 准备一个只写旋转的长剪辑。

   `AnimationManager` 推进活动状态；`AnimationState` 处理延迟、首次采样与速度，随后逐条曲线采样。它不是直接调用 Tween。

## 2. 共同节拍，不同控制范围

`Director.mainLoop` 在两次组件更新之间推进普通 Scheduler。常规初始化中动作管理器和动画管理器都登记在这里。

因而 Scheduler 的局部时间缩放会作用于这些登记目标和计时器，但不会直接改变组件 `update(dt)` 的参数。

若 Tween 和剪辑都写 x，在这条普通初始化路径里两者同优先级、动作先登记，同值插入不会抢先；若都实际写到同一个节点，剪辑曲线就可能覆盖本帧动作值。

优先解决所有权冲突，不用加速动画来掩盖。

已在运行的节点动作随节点的层级启停暂停或恢复。`pauseAllActions` 影响同目标的全部动作，`Tween.stop` 则移除这一条。动画组件另有自己的暂停和恢复。

普通对象补间不会仅因发起者停用而自动退出。

<a name="reading"></a>

### 源码精读：Scheduler 半速，为什么动作和剪辑也只走了一半？

**1. 找到运动任务的上游**<br>
[CCDirector.js:62–67](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L62-L67)

```js
if (cc.ActionManager) {
    this._actionManager = new cc.ActionManager();
    this._scheduler.scheduleUpdate(this._actionManager, Scheduler.PRIORITY_SYSTEM, false);
} else {
    this._actionManager = null;
}
```

ActionManager 以系统优先级登记到 Director 的 `_scheduler`。本版 Tween 链交给动作管理器执行，所以查放大和还原的速度要追到这个登记点。

**2. 找出剪辑共用的时间来源**<br>
[CCDirector.js:159–165](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L159-L165)

```js
if (cc.AnimationManager) {
    this._animationManager = new cc.AnimationManager();
    this._scheduler.scheduleUpdate(this._animationManager, Scheduler.PRIORITY_SYSTEM, false);
}
else {
    this._animationManager = null;
}
```

AnimationManager 是另一个对象，却也登记在同一个 `_scheduler` 上，优先级相同。它不需要经过 ActionManager 才能得到时间。

**3. 把 100 毫秒代入调度器**<br>
[CCScheduler.js:403–414](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js#L403-L414)

```js
update: function (dt) {
    this._updateHashLocked = true;
    if(this._timeScale !== 1)
        dt *= this._timeScale;

    var i, list, len, entry;

    for(i=0,list=this._updatesNegList, len = list.length; i<len; i++){
        entry = list[i];
        if (!entry.paused && !entry.markedForDeletion)
            entry.target.update(dt);
    }
```

`dt` 先乘 `_timeScale`，未暂停且没标记移除的目标才收到它。比例 0.5 时，传入 0.1 秒，管理器收到 0.05 秒；已经执行的组件 `update` 不会被倒回去改成半速。

**4. 看时间怎样交给动画状态**<br>
[animation-manager.js:38–46](../../engine/2.4.15engine/cocos2d/animation/animation-manager.js#L38-L46)

```js
update: function (dt) {
    var iterator = this._anims;
    var array = iterator.array;
    for (iterator.i = 0; iterator.i < array.length; ++iterator.i) {
        var anim = array[iterator.i];
        if (anim._isPlaying && !anim._isPaused) {
            anim.update(dt);
        }
    }
```

只有播放中且未暂停的状态才吃到这份 `dt`。因此模型在一秒的半速对照中，剪辑只累计 500 毫秒；如果单独暂停剪辑，还要再排除那部分时间。

## 3. 倒计时结束后播放奖励动画

![等三秒再做补间：0.3 秒放大至 1.2 倍，再用 0.2 秒还原。](../../docs/cocos-creator-levelup/19.svg)

页面打开时等 3 秒，显示图案，0.3 秒放大至 1.2 倍，再花 0.2 秒恢复。

以下是控制器方法片段，假定节点已绑定、初始缩放为 1，动画不再额外改写缩放。

```js
onEnable() { this.scheduleOnce(this.reveal, 3); },

reveal() {
    this.rewardNode.active = true;
    this.effect = cc.tween(this.rewardNode)
        .to(0.3, { scale: 1.2 })
        .to(0.2, { scale: 1 })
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
| 调度半速 | 0 | 50 | 500 ms |

<details>
<summary>展开完整运行日志</summary>

```text
一秒: 1/100/0/1000
中途停用: 0/50/127.5/500
Scheduler 半速: 0/50/127.5/500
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

- 组件包装　[CCComponent.js:592](../../engine/2.4.15engine/cocos2d/core/components/CCComponent.js#L592)
- CallbackTimer　[CCScheduler.js:199](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js#L199)
- 组合　[CCActionInterval.js:454](../../engine/2.4.15engine/cocos2d/actions/CCActionInterval.js#L454)
- runAction　[CCNode.js:2416](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2416)
- update　[CCActionManager.js:468](../../engine/2.4.15engine/cocos2d/actions/CCActionManager.js#L468)
- start　[tween.js:261](../../engine/2.4.15engine/cocos2d/actions/tween.js#L261)
- TweenAction　[tween.js:85](../../engine/2.4.15engine/cocos2d/actions/tween.js#L85)
- 间隔动作　[CCActionInterval.js:147](../../engine/2.4.15engine/cocos2d/actions/CCActionInterval.js#L147)
- AnimationManager　[animation-manager.js:38](../../engine/2.4.15engine/cocos2d/animation/animation-manager.js#L38)
- AnimationState　[animation-state.js:329](../../engine/2.4.15engine/cocos2d/animation/animation-state.js#L329)
- 逐条曲线采样　[animation-state.js:427](../../engine/2.4.15engine/cocos2d/animation/animation-state.js#L427)

**2. 共同节拍，不同控制范围**

- Director.mainLoop　[CCDirector.js:123](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L123)
- 动作管理器　[CCDirector.js:62](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L62)
- 动画管理器　[CCDirector.js:159](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L159)
- Scheduler 的局部时间缩放　[CCScheduler.js:403](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js#L403)
- 同值插入　[CCScheduler.js:333](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js#L333)
- 剪辑曲线　[animation-curves.js:251](../../engine/2.4.15engine/cocos2d/animation/animation-curves.js#L251)
- 节点的层级启停　[CCNode.js:1718](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1718)
- pauseAllActions　[CCNode.js:2436](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2436)
- Tween.stop　[tween.js:294](../../engine/2.4.15engine/cocos2d/actions/tween.js#L294)
- 自己的暂停和恢复　[CCAnimation.js:246](../../engine/2.4.15engine/cocos2d/core/components/CCAnimation.js#L246)

</details>

## 本课小结

同样依赖时间，不代表使用同一目标或同一缩放规则。下一课把这些步长与 FPS、暂停恢复和真实时间分开。

---

[上一课：18 帧中开关](../s18_disable_during_update/README.md)　·　[下一课：20 游戏时间](../s20_clock_sources/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
