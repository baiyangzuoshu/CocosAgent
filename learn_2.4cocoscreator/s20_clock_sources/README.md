# 第 20 课｜dt、FPS、pause、resume 与 timeScale

Creator 2.4.15 · Web · Stage02<br>
[LevelUp L020 原课](https://notes.yoyoufun.cn/002-cocos/进阶课程/02_Egine_Loop/L020-dt_FPS_pause_resume_timeScale与游戏时间.html) · [3.8.7 同课](../../learn_3.8cocoscreator/s20_time_domains/README.md)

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

Game 帧回调交给 Director 的是时间戳。

`calculateDeltaTime` 在时间戳为假值时取 `performance.now()`，用正差除以 1000，非正差归零。

`CC_DEBUG` 为真且结果严格大于 1 秒时，改用固定的 `1/60` 秒。恰好 1 秒不替换。非调试分支没有这一修正。

<a name="reading"></a>

### 源码精读：后台五秒，一帧一定会收到五秒吗？

**1. 先假设两次时间戳确实相差 5000 毫秒**<br>
[CCDirector.js:202–212](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L202-L212)

```js
calculateDeltaTime: function (now) {
    if (!now) now = performance.now();

    // avoid delta time from being negative
    // negative deltaTime would be caused by the precision of now's value, for details please see: https://developer.mozilla.org/zh-CN/docs/Web/API/window/requestAnimationFrame
    this._deltaTime = now > this._lastUpdate ? (now - this._lastUpdate) / 1000 : 0;
    if (CC_DEBUG && (this._deltaTime > 1))
        this._deltaTime = 1 / 60.0;

    this._lastUpdate = now;
},
```

正差除以 1000 得到 5。只有 `CC_DEBUG` 为真并且严格大于 1 才替换为 `1/60`，所以实验得到 16.67 与 5000 毫秒两种结果。这还没考虑恢复时重置起点。

**2. 看 Game 恢复怎样重启循环**<br>
[CCGame.js:78–88](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L78-L88)

```js
resume: function () {
    if (!this._paused) return;
    this._paused = false;
    // Resume audio engine
    if (cc.audioEngine) {
        cc.audioEngine._restore();
    }
    cc.director._resetDeltaTime();
    // Resume main loop
    this._runMainLoop();
},
```

先确认原先确实暂停，再看 `_resetDeltaTime` 和 `_runMainLoop` 的顺序。恢复路径不是直接拿旧时间戳与新一帧相减。

**3. 检查被重写的两个量**<br>
[CCDirector.js:812–815](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L812-L815)

```js
_resetDeltaTime () {
    this._lastUpdate = performance.now();
    this._deltaTime = 0;
},
```

这里既写入当前时刻，又将上一次步长归零。下一帧从新起点作差，无法仅靠累加这些 `dt` 补回后台五秒。限时活动应另查截止时间。

## 3. 暂停、恢复、时间比例如何分层？

- `cc.game.pause` 停止外层帧预约；`resume` 经过 `_resetDeltaTime` 重设起点再恢复预约。收到显示事件也会重记起点。

  切后台五秒不代表下次组件拿到五秒。

- `cc.director.pause` 控制后续逻辑更新块，仍可绘制；`resume` 会在由暂停恢复时重记起点并清零当前步长。

- `Scheduler.setTimeScale` 只改变普通调度器内部的参数。

  该处登记的动作、动画和计时器受到影响，但组件 update 和 lateUpdate 仍取原步长。比例为 0 也不阻止遍历，零间隔阈值仍可满足。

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

模型输入 5 秒的采样差。调试和非调试分支得到的步长分别为 16.67、5,000 ms。

<details>
<summary>展开完整运行日志</summary>

```text
预算 ms: 33.33 16.67 8.33
按帧/按秒: 150/300 300/300
五秒差 调试/非调试 ms: 16.67 5000.00
半速 组件/调度 ms: 100 50
直接移动/限幅: 750 30
固定步: 0+12 2+7 1+0
```

</details>

**日志读法：** 第一行是目标预算。第二行在 30、60 次更新中分别计算固定步距与按秒移动。第三行是假定无起点复位、采样差恰好 5 秒时的源码分支，不是切后台实测。

第四行给 100 ms 普通步长，比较半速的组件和调度器输入。最后两行独立计算 2.5 秒限幅和 20 ms 固定步；每项 `次数+余量`，输入 12、35、13 ms。

**Web 复验：** 给计数器累计实际 `dt`，同时按 `performance.now()` 的独立窗口计数，记录更新次数、累计秒数、最大步长和 Tween 位置。

先正常运行，再分别试 `cc.game.pause()` 与 `resume()`、`cc.director.getScheduler().setTimeScale(0.5)`，最后切后台 5 秒。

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

- Game 帧回调　[CCGame.js:318](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L318)
- calculateDeltaTime　[CCDirector.js:202](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L202)

**3. 暂停、恢复、时间比例如何分层？**

- cc.game.pause　[CCGame.js:65](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L65)
- resume　[CCGame.js:78](../../engine/2.4.15engine/cocos2d/core/CCGame.js#L78)
- _resetDeltaTime　[CCDirector.js:812](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L812)
- 显示事件　[CCDirector.js:44](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L44)
- cc.director.pause　[CCDirector.js:312](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L312)
- resume　[CCDirector.js:573](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L573)
- Scheduler.setTimeScale　[CCScheduler.js:383](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js#L383)
- 普通调度器内部的参数　[CCScheduler.js:403](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js#L403)
- 组件 update 和 lateUpdate　[CCDirector.js:123](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L123)
- 零间隔阈值　[CCScheduler.js:206](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js#L206)

</details>

## 本课小结

一次真实等待可以对应多种游戏步长。下一课在 EngineLoopLab 中把启动、时间、组件和渲染接到同一份记录里。

---

[上一课：19 四种时间任务](../s19_action_animation/README.md)　·　[下一课：21 主循环复盘](../s21_countdown_lab/README.md)

[课程首页](../README.md)　·　[全部课次](../课程大纲.md)
