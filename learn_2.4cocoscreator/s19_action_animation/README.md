# 第 19 课｜schedule、Action、Tween、Animation 的时间由谁推进

> Creator 2.4.15 · Web · Stage02 ｜ [LevelUp L019 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L019-schedule_Action_Tween_Animation的时间由谁推进.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s19_animation_writers/README.md)

**本课目标：** 从一次定时提示、组合位移、透明度过渡和关键帧动画追到实际时间输入。能说明暂停、停止、页面失活和同属性争写为何不是一回事。

从 x=0 出发，要求 1 秒后到 100。一秒后才把 x 写成 100，与在这 1 秒内连续移动，终点一样，过程一样吗？再把这次移动和一个动画剪辑叠在同一节点上，谁决定每帧的值？

## 1. 四种时间任务，各自保存什么？

1. **schedule 是到点通知。** `this.scheduleOnce(this.showResult, 1)` 经[组件包装](../../engine/2.4.15engine/cocos2d/core/components/CCComponent.js#L592)进入普通 Scheduler。[CallbackTimer](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js#L199) 第一次只初始化，后续累计到期才调用。即使过了整秒也得等下一次实际推进。
2. **Action 组织过程。** `node.runAction(cc.sequence(cc.moveBy(1, 100, 0), cc.callFunc(done)))` 表示移动再回调。[组合](../../engine/2.4.15engine/cocos2d/actions/CCActionInterval.js#L454)把动作串起来，[runAction](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2416) 交给动作管理器，[update](../../engine/2.4.15engine/cocos2d/actions/CCActionManager.js#L468) 在后续帧调用 `step`。结束回调属于动作链，不是另一只一秒计时器。
3. **Tween 计算属性。** `cc.tween(node).to(1, { opacity: 0 }).start()` 把初始不透明度过渡到 0。[start](../../engine/2.4.15engine/cocos2d/actions/tween.js#L261) 先组合最终动作，再交给同一个 ActionManager；[TweenAction](../../engine/2.4.15engine/cocos2d/actions/tween.js#L85) 写回插值结果。简单[间隔动作](../../engine/2.4.15engine/cocos2d/actions/CCActionInterval.js#L147)首次 step 从零点起步。
4. **Animation 按时间采样。** 准备一个只写旋转的长剪辑。[AnimationManager](../../engine/2.4.15engine/cocos2d/animation/animation-manager.js#L38) 推进活动状态；[AnimationState](../../engine/2.4.15engine/cocos2d/animation/animation-state.js#L329) 处理延迟、首次采样与速度，随后[逐条曲线采样](../../engine/2.4.15engine/cocos2d/animation/animation-state.js#L427)。它不是直接调用 Tween。

## 2. 共同节拍，不同控制范围

[Director.mainLoop](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L123) 在两次组件更新之间推进普通 Scheduler。常规初始化中[动作管理器](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L62)和[动画管理器](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L159)都登记在这里。因而 [Scheduler 的局部时间缩放](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js#L403)会作用于这些登记目标和计时器，但不会直接改变组件 `update(dt)` 的参数。

若 Tween 和剪辑都写 x，在这条普通初始化路径里两者同优先级、动作先登记，[同值插入](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js#L333)不会抢先；若都实际写到同一个节点，[剪辑曲线](../../engine/2.4.15engine/cocos2d/animation/animation-curves.js#L251)就可能覆盖本帧动作值。优先解决所有权冲突，不用加速动画来掩盖。

已在运行的节点动作随[节点的层级启停](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1718)暂停或恢复。[pauseAllActions](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2436)影响同目标的全部动作，[Tween.stop](../../engine/2.4.15engine/cocos2d/actions/tween.js#L294)则移除这一条。动画组件另有[自己的暂停和恢复](../../engine/2.4.15engine/cocos2d/core/components/CCAnimation.js#L246)。普通对象补间不会仅因发起者停用而自动退出。

## 3. 倒计时结束后播放奖励动画

页面打开时等 3 秒，显示图案，0.3 秒放大至 1.2 倍，再花 0.2 秒恢复。以下是控制器方法片段，假定节点已绑定、初始缩放为 1，动画不再额外改写缩放。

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

`onDisable` 用 `this.unschedule(this.reveal)` 撤销还没到期的任务；若已开始播放，则停止仍有效的 `effect` 并重置显示。前者不能取消已经登记的补间，后者也不会取消未来的计时回调。网络超时要另用适合的真实时钟，不能等暂停的游戏时间恢复后才判定超时。

## 4. Web 复验：先让四条链互不覆盖

用同一节点，将提示、位移、透明度与剪辑旋转分开。记录开始、完成、取消和对象身份。先运行 2 秒再设为 inactive，重新启用后查看长剪辑和完成次数；然后重置，在第 0.5 秒提前关一次。第一组的一秒动作已经结束，不能拿它们不再变化来证明暂停有效。再单独将剪辑改为同写位置，记录 `update`、各写入点和 `lateUpdate` 的结果。

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
一秒: 1/100/0/1000
中途停用: 0/50/127.5/500
Scheduler 半速: 0/50/127.5/500
三秒后缩放: 1.0 1.2 1.0
两秒时关闭: 取消
```

前两行用 `到期次数/位移/透明度/剪辑累计毫秒` 表示两个 500 ms 的推进结果。假定首次初始化已经在零点完成，起始透明度 255，数学插值保留小数；实际显示可能取整。第三行只将 Scheduler 比例改为 0.5。后两行是独立的三秒计时实验，第一次补间采样作为新零点，而不是保证它与计时回调在同一帧。模型省略了真实曲线、浮点切段和绘制。

## 练习与答案

- **概念：** 为什么不能把 Tween 当作独立定时线程？**答案：** 它登记动作，靠帧内的管理器逐次采样，没有帧推进就无法继续插值。
- **应用：** 要让演出暂停，网络超时仍有效，如何做？**答案：** 明确暂停演出的目标或系统，用真实截止时间处理超时，恢复时重新核对状态。
- **排错：** 完成通知出现两次，先查哪里？**答案：** 对照每次启动的目标和实例，检查是否在每次启用都新建一份动作或函数，旧任务是否已经清理。

**小结：** 同样依赖时间，不代表使用同一目标或同一缩放规则。下一课把这些步长与 FPS、暂停恢复和真实时间分开。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：18 帧中开关](../s18_disable_during_update/README.md) · [下一课：20 游戏时间](../s20_clock_sources/README.md)
