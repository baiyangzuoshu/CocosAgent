# 第 20 课｜dt、FPS、pause、resume 与 timeScale

> Creator 3.8.7 · Web · Stage02 ｜ [LevelUp L020 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L020-dt_FPS_pause_resume_timeScale与游戏时间.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s20_clock_sources/README.md)

**本课目标：** 能从 FPS 计算帧预算，说明步长 `dt` 的来源，并为不同帧率、暂停恢复、慢动作和后台长间隔选择独立的时间策略。

目标 60 FPS 的游戏中突然出现一个 40 ms 的间隔，平均 FPS 仍很高，玩家会不会察觉？同一段 `this.node.x += 5` 换到每秒只执行 30 次的设备，角色为什么变慢？

## 1. 从帧率换算时间

30、60、120 FPS 的参考间隔分别为 33.33、16.67、8.33 ms，即 `1000 / FPS`。先区分更新、绘制和呈现：数到组件更新 60 次，不能推出 GPU 已完成 60 次显示。五个相邻间隔为 10、10、40、10、10 ms，整段是 `5 / 0.08 = 62.5` 次/秒，却仍有一次明显超过 60 Hz 参考间隔。看均值还要看最长帧和时间分布。

## 2. `dt` 是哪一段时间？

平台间隔可能受浏览器调度、主线程阻塞、切后台和回收影响。组件获得的是引擎给出的秒数；调度器还有自己的缩放规则；网络活动的截止点又可能按真实时间决定。不要直接把 `dt` 当作当前脚本的 CPU 耗时。

[Game._calculateDT](../../engine/3.8.7engine/cocos/game/game.ts#L1045) 常规分支取 `performance.now()` 的非负差值，毫秒换成秒。超过 [DEBUG_DT_THRESHOLD](../../engine/3.8.7engine/cocos/game/game.ts#L349) 的默认 1 秒时，回退到目标帧间隔 `frameTime / 1000`。恰好 1 秒不替换；周围没有只在调试包生效的条件。固定步长分支直接返回目标间隔，也不是一个自动追赶循环。

## 3. 暂停、恢复、时间比例如何分层？

- [game.pause](../../engine/3.8.7engine/cocos/game/game.ts#L591) 停 Pacer；[game.resume](../../engine/3.8.7engine/cocos/game/game.ts#L603) 清理输入并重启 Pacer。[隐藏与显示](../../engine/3.8.7engine/cocos/game/game.ts#L1104) 还区分[是否由引擎发起暂停](../../engine/3.8.7engine/cocos/game/game.ts#L559)。Pacer 重启自己的节拍起点不等于把组件 `dt` 设成特定常数。
- [director.pause](../../engine/3.8.7engine/cocos/game/director.ts#L333) 让后续正常 `tick` 跳过逻辑块，仍有绘制；[director.resume](../../engine/3.8.7engine/cocos/game/director.ts#L612) 清除这个标志，没有重置所有时钟。
- [Scheduler.setTimeScale](../../engine/3.8.7engine/cocos/core/scheduler.ts#L422) 仅在[本系统 update](../../engine/3.8.7engine/cocos/core/scheduler.ts#L441)内改变步长。[Director](../../engine/3.8.7engine/cocos/game/director.ts#L780)给组件和其他系统的数值不会被这里的局部乘法改掉，Tween 和动画不能据此判定也减速。比例为 0 时系统仍会执行，[零间隔任务](../../engine/3.8.7engine/cocos/core/scheduler.ts#L288)也可能触发。

## 4. 恢复后的长步长与固定模拟步

按每秒 300 个单位计算，移动量写成 `300 * dt`，不再固定每帧 5。若业务收到 2.5 秒这种长步长，一次移动会跳过 750 个单位。装饰性运动用 `Math.min(dt, 0.1)` 限制单次位移到 30，代价是暂时丢掉或延后进度。战斗状态、服务器倒计时、网络位置不能不加判断地丢掉时间。

固定步进则把输入加入累计器，每满一个固定时长执行一次模拟，保留不足一步的余量。真实项目还要限制一次补算的最大步数，避免长帧带来更多补算；剩余积压是继续追赶还是重新同步，由玩法决定。这是业务层策略，不是所有 `update` 自动获得的保证。

## 5. 不同帧率的移动与后台探针

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
预算 ms: 33.33 16.67 8.33
按帧/按秒: 150/300 300/300
五秒差 目标30/60 ms: 33.33 16.67
半速 组件/调度 ms: 100 50
直接移动/限幅: 750 30
固定步: 0+12 2+7 1+0
```

第一行是目标预算。第二行在 30、60 次更新中分别计算固定步距与按秒移动。第三行是假定无起点复位、采样差恰好 5 秒时的源码分支，不是切后台实测。第四行给 100 ms 普通步长，比较半速的组件和调度器输入。最后两行独立计算 2.5 秒限幅和 20 ms 固定步；每项 `次数+余量`，输入 12、35、13 ms。

**Web 复验：** 给计数器累计实际 `dt`，同时按 `performance.now()` 的独立窗口计数，记录更新次数、累计秒数、最大步长和 Tween 位置。先正常运行，再分别试 `game.pause()` 与 `resume()`、`director.getScheduler().setTimeScale(0.5)`，最后切后台 5 秒。恢复用独立入口，测试后还原原比例。同步记录网络回调与可见性变化，不在断点暂停后评价帧率。

## 练习与答案

- **概念：** 比例为 0 能代替 pause 吗？**答案：** 不能。一个改局部增量，另一个控制是否进入对应流程。
- **应用：** 怎么防止角色恢复后瞬移？**答案：** 表现层限幅或插值，模拟层按规则补步，关键业务与权威状态重新同步。
- **排错：** 调半速却没看到角色减速，先看什么？**答案：** 先查移动究竟在组件、计时器还是独立系统里，再量它收到的实际步长。FPS 下降时还要按长帧调用栈和设备证据区分 CPU 与 GPU。

**小结：** 一次真实等待可以对应多种游戏步长。下一课在 EngineLoopLab 中把启动、时间、组件和渲染接到同一份记录里。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：19 四种时间任务](../s19_animation_writers/README.md) · [下一课：21 主循环复盘](../s21_loop_lab/README.md)
