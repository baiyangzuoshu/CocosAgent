# 第 19 课｜奖章的飞行动画为什么一结束就弹回原位？

> Creator 3.8.7 · Web ｜ Animation、Tween 与同一属性的多次写入

列表里的奖章一直上下浮动，领取时又用 Tween 把它飞到页头。飞行的最后一帧坐标完全正确，下一帧却回到卡片附近。先做一个预测：如果只是补间曲线算错，关闭待机动画后，错误应该还在吗？

## 沿两条路径找最后的写入点

先看普通动画。[AnimationManager.update](../../engine/3.8.7engine/cocos/animation/animation-manager.ts#L81) 推进交叉淡化和可动的动画状态，再应用混合缓冲。[AnimationState.update](../../engine/3.8.7engine/cocos/animation/animation-state.ts#L482) 处理延迟，首次推进有 `_currentFramePlayed` 判断，后续才按 `delta × speed` 加到播放时间。继续到 [sample](../../engine/3.8.7engine/cocos/animation/animation-state.ts#L505)，时间会用于曲线采样等工作。

对于使用这条变换混合路径的轨道，[LegacyNodeBlendState](../../engine/3.8.7engine/cocos/3d/skeletal-animation/skeletal-animation-blending.ts#L301) 还会看累计权重；不足 1 时可能把节点当前值混进去。应用变换时可以走到 [node.setRTS](../../engine/3.8.7engine/cocos/3d/skeletal-animation/skeletal-animation-blending.ts#L281)。因此只在 `setPosition` 打断点，可能看不到全部位置写入。也不要把这条混合路径当成所有自定义属性的通道。

再看补间。[Tween.start](../../engine/3.8.7engine/cocos/tween/tween.ts#L329) 形成最终动作、设置速度和开始时间，交给 ActionManager。[TweenSystem.update](../../engine/3.8.7engine/cocos/tween/tween-system.ts#L76) 推进管理器，当前动作执行 [step(dt)](../../engine/3.8.7engine/cocos/tween/actions/action-manager.ts#L500)。[ActionInterval](../../engine/3.8.7engine/cocos/tween/actions/action-interval.ts#L134) 初次 step 从起始时间开始；在 [TweenAction 的写回处](../../engine/3.8.7engine/cocos/tween/tween-action.ts#L403) 能看到 `workerTarget[name] = prop.current`。目标是 Node 且属性是 position 时，调用者写的是位置属性，不是直接移动屏幕像素。

## 为什么飞行中没事，结束后才错？

[AnimationManager 注册为 HIGH](../../engine/3.8.7engine/cocos/animation/animation-manager.ts#L173)，[TweenSystem 注册为 MEDIUM](../../engine/3.8.7engine/cocos/tween/tween-system.ts#L86)。按本版降序比较，两者正常参与同一帧时，前者先更新。设待机动画持续以全权重写同一局部位置，补间稍后写绝对位置，没有其他写入。飞行时读到补间值；动作完成后，下一帧仍在播放的待机轨道又写自己的值。**完成一个动作不等于获得属性的永久控制权。**

若一个写缩放、另一个写位置，或其中一个暂停，以上竞争条件就不成立。还有 `lateUpdate`、动画事件和完成回调能进一步改变结果。优先级不能证明任意场景都由 Tween 决定最终位置。

## 实验：在结束后多采一帧

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
只飞行: 0 50 100 100
共写位置: 0 50 100 3
拆分层级: 0 51 102 103
```

给定半秒一次的采样时刻，补间在 1 秒结束，待机位移每个采样点增加 1。第三行让父节点控制飞行，子节点负责小幅偏移，输出为两者平移之和。模型只研究写入和组合，使用预设采样时间，不模拟真实混合器和曲线。若要求精确停在 100，还需在落点前把局部偏移淡到 0。

## Web 复验与练习

临时把动画只保留一条位置轨道。先单跑 Tween，再打开待机动画，再改成 `FlightRoot / Icon` 两层。用同一坐标系记录目标、动作完成时、下一次 `lateUpdate` 的位置；分别在 `setRTS` 和位置 setter 看目标实例与调用栈。若单跑也跳，回到第 05 课检查换父时刻和补间起点。若只在复用后出现，检查旧轨道和旧动作是否退出。

**练习：** 在 Tween 的完成回调中再写一次终点，能否根治？

**答案：** 不能。下一帧的轨道没有停止。应明确交接控制权，或拆开负责路径与局部摆动的节点。下一课要区分，推进这些工作的 dt 和真实活动时间是否相同。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：18 帧中停用](../s18_disable_in_update/README.md) · [下一课：20 时间来源](../s20_time_domains/README.md)
