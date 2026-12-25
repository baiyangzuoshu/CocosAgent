# 第 20 课｜dt、FPS、pause、resume 与 timeScale

Creator 3.8.7 · Web · Stage02<br>
[LevelUp L020 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L020-dt_FPS_pause_resume_timeScale与游戏时间.html) · [2.4.15 同课](../../learn_2.4cocoscreator/s20_clock_sources/README.md)

> **关键点**　按秒移动用速度乘 `dt`。遇到后台长间隔，画面表现、固定步模拟和真实截止时间要分别处理。

**本课目标：** 能从 FPS 计算帧预算，说明步长 `dt` 的来源，并为不同帧率、暂停恢复、慢动作和后台长间隔选择独立的时间策略。

[源码精读](#reading) · [实验结果](#lab) · [练习](#practice) · [源码定位](#sources)

目标 60 FPS 的游戏中突然出现一个 40 ms 的间隔，平均 FPS 仍很高，玩家会不会察觉？

同一段 `this.node.x += 5` 换到每秒只执行 30 次的设备，角色为什么变慢？

![每秒移动 300：每秒 30 帧时每帧 10，60 帧时每帧 5。](../../docs/cocos-creator-levelup/20.svg)

## 1. 从帧率换算时间

30、60、120 FPS 的参考间隔分别为 33.33、16.67、8.33 ms，即 `1000 / FPS`。

先区分更新、绘制和呈现：数到组件更新 60 次，不能推出 GPU 已完成 60 次显示。

五个相邻间隔为 10、10、40、10、10 ms，整段是 `5 / 0.08 = 62.5` 次/秒，却仍有一次明显超过 60 Hz 参考间隔。

看均值还要看最长帧和时间分布。

## 2. `dt` 是哪一段时间？

平台间隔可能受浏览器调度、主线程阻塞、切后台和回收影响。组件获得的是引擎给出的秒数；调度器还有自己的缩放规则；网络活动的截止点又可能按真实时间决定。

不要直接把 `dt` 当作当前脚本的 CPU 耗时。

`Game._calculateDT` 常规分支取 `performance.now()` 的非负差值，毫秒换成秒。

超过 `DEBUG_DT_THRESHOLD` 的默认 1 秒时，回退到目标帧间隔 `frameTime / 1000`。恰好 1 秒不替换；周围没有只在调试包生效的条件。

固定步长分支直接返回目标间隔，也不是一个自动追赶循环。

<a name="reading"></a>

### 源码精读：五秒的时间差，为什么能变成 33.33 或 16.67 毫秒？

**1. 先辨认两个返回目标步长的入口**<br>
[game.ts:1045–1060](../../engine/3.8.7engine/cocos/game/game.ts#L1045-L1060)

```ts
public _calculateDT (useFixedDeltaTime: boolean): number {
    this._useFixedDeltaTime = useFixedDeltaTime;

    if (useFixedDeltaTime) {
        this._startTime = performance.now();
        return this.frameTime / 1000;
    }

    const now = performance.now();
    this._deltaTime = now > this._startTime ? (now - this._startTime) / 1000 : 0;
    if (this._deltaTime > Game.DEBUG_DT_THRESHOLD) {
        this._deltaTime = this.frameTime / 1000;
    }
    this._startTime = now;
    return this._deltaTime;
}
```

固定步长分支直接返回目标间隔；常规分支先算正差，再检查阈值。五秒超过默认一秒，回退到 `frameTime / 1000`：目标 30 帧约 33.33 毫秒，60 帧约 16.67 毫秒。这里没有循环补跑。

**2. Game 暂停会停掉节拍器**<br>
[game.ts:591–596](../../engine/3.8.7engine/cocos/game/game.ts#L591-L596)

```ts
public pause (): void {
    if (this._paused) { return; }
    this._paused = true;
    this._pacer?.stop();
    this.emit(Game.EVENT_PAUSE);
}
```

`_paused` 改为真后调用 Pacer 的 `stop`。没有节拍就不能靠每帧扣减来记录后台时长；恢复时需要区分时间戳差值和业务截止时间。

**3. 不要把 Director 恢复当作校时**<br>
[director.ts:612–614](../../engine/3.8.7engine/cocos/game/director.ts#L612-L614)

```ts
public resume (): void {
    this._paused = false;
}
```

Director 的 `resume` 只清自己的暂停位，既没启动 Pacer，也没有读时钟。即便两层都恢复，活动还剩多久也不能从这一个布尔量推出。

## 3. 暂停、恢复、时间比例如何分层？

- `game.pause` 停 Pacer；`game.resume` 清理输入并重启 Pacer。隐藏与显示还区分是否由引擎发起暂停。

  Pacer 重启自己的节拍起点不等于把组件 `dt` 设成特定常数。

- `director.pause` 让后续正常 `tick` 跳过逻辑块，仍有绘制；`director.resume` 清除这个标志，没有重置所有时钟。

- `Scheduler.setTimeScale` 仅在本系统 update 内改变步长。

  `Director` 给组件和其他系统的数值不会被这里的局部乘法改掉，Tween 和动画不能据此判定也减速。比例为 0 时系统仍会执行，零间隔任务也可能触发。

## 4. 恢复后的长步长与固定模拟步

按每秒 300 个单位计算，移动量写成 `300 * dt`，不再固定每帧 5。若业务收到 2.5 秒这种长步长，一次移动会跳过 750 个单位。

装饰性运动用 `Math.min(dt, 0.1)` 限制单次位移到 30，代价是暂时丢掉或延后进度。战斗状态、服务器倒计时、网络位置不能不加判断地丢掉时间。

固定步进则把输入加入累计器，每满一个固定时长执行一次模拟，保留不足一步的余量。

真实项目还要限制一次补算的最大步数，避免长帧带来更多补算；剩余积压是继续追赶还是重新同步，由玩法决定。这是业务层策略，不是所有 `update` 自动获得的保证。

## 5. 不同帧率的移动与后台探针

<a name="lab"></a>

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

**模型结果**　一秒内按帧与按秒移动

| 更新频率 | 每帧加 5 | 每秒走 300 |
| --- | --- | --- |
| 30 FPS | 150 | 300 |
| 60 FPS | 300 | 300 |

模型输入 5 秒的采样差。目标为 30、60 FPS 时，步长分别为 33.33、16.67 ms。

<details>
<summary>展开完整运行日志</summary>

```text
预算 ms: 33.33 16.67 8.33
按帧/按秒: 150/300 300/300
五秒差 目标30/60 ms: 33.33 16.67
半速 组件/调度 ms: 100 50
直接移动/限幅: 750 30
固定步: 0+12 2+7 1+0
```

</details>

**日志读法：** 第一行是目标预算。第二行在 30、60 次更新中分别计算固定步距与按秒移动。第三行是假定无起点复位、采样差恰好 5 秒时的源码分支，不是切后台实测。

第四行给 100 ms 普通步长，比较半速的组件和调度器输入。最后两行独立计算 2.5 秒限幅和 20 ms 固定步；每项 `次数+余量`，输入 12、35、13 ms。

**Web 复验：** 给计数器累计实际 `dt`，同时按 `performance.now()` 的独立窗口计数，记录更新次数、累计秒数、最大步长和 Tween 位置。

先正常运行，再分别试 `game.pause()` 与 `resume()`、`director.getScheduler().setTimeScale(0.5)`，最后切后台 5 秒。

恢复用独立入口，测试后还原原比例。同步记录网络回调与可见性变化，不在断点暂停后评价帧率。

<a name="practice"></a>

## 练习

1. **概念：** 比例为 0 能代替 pause 吗？
2. **应用：** 怎么防止角色恢复后瞬移？
3. **排错：** 调半速却没看到角色减速，先看什么？

<details>
<summary>展开参考答案</summary>

1. 不能。一个改局部增量，另一个控制是否进入对应流程。
2. 表现层限幅或插值，模拟层按规则补步，关键业务与权威状态重新同步。

3. 先查移动究竟在组件、计时器还是独立系统里，再量它收到的实际步长。FPS 下降时还要按长帧调用栈和设备证据区分 CPU 与 GPU。

</details>

<a name="sources"></a>

## 源码定位

<details>
<summary>按讲解顺序查阅 · 12 处源码</summary>

**2. `dt` 是哪一段时间？**

- Game._calculateDT　[game.ts:1045](../../engine/3.8.7engine/cocos/game/game.ts#L1045)
- DEBUG_DT_THRESHOLD　[game.ts:349](../../engine/3.8.7engine/cocos/game/game.ts#L349)

**3. 暂停、恢复、时间比例如何分层？**

- game.pause　[game.ts:591](../../engine/3.8.7engine/cocos/game/game.ts#L591)
- game.resume　[game.ts:603](../../engine/3.8.7engine/cocos/game/game.ts#L603)
- 隐藏与显示　[game.ts:1104](../../engine/3.8.7engine/cocos/game/game.ts#L1104)
- 是否由引擎发起暂停　[game.ts:559](../../engine/3.8.7engine/cocos/game/game.ts#L559)
- director.pause　[director.ts:333](../../engine/3.8.7engine/cocos/game/director.ts#L333)
- director.resume　[director.ts:612](../../engine/3.8.7engine/cocos/game/director.ts#L612)
- Scheduler.setTimeScale　[scheduler.ts:422](../../engine/3.8.7engine/cocos/core/scheduler.ts#L422)
- 本系统 update　[scheduler.ts:441](../../engine/3.8.7engine/cocos/core/scheduler.ts#L441)
- Director　[director.ts:780](../../engine/3.8.7engine/cocos/game/director.ts#L780)
- 零间隔任务　[scheduler.ts:288](../../engine/3.8.7engine/cocos/core/scheduler.ts#L288)

</details>

## 本课小结

一次真实等待可以对应多种游戏步长。下一课在 EngineLoopLab 中把启动、时间、组件和渲染接到同一份记录里。

---

[上一课：19 四种时间任务](../s19_animation_writers/README.md)　·　[下一课：21 主循环复盘](../s21_loop_lab/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
