# 第 11 课｜游戏已经 run 了，榜单的第一帧为什么还没来？

> Creator 3.8.7 · Web ｜ 启动模板、Game、Pacer ｜ 第二阶段

启动页正常淡出，浏览器也在不断回调，悬赏榜的 `update` 却迟迟没打印。有人把 `game.run()` 后下一行的时间戳当成“首屏完成”，于是监控显示启动只花了几毫秒。问题出在哪个测量点？

本课要能区分五件事：初始化完成、开始接受帧回调、提出首场景请求、场景组件首次更新、首个可用画面。第 01 课读过 Pacer 如何筛选时间，这次追它把回调交给了谁。

## 先确认自己看的究竟是哪一个入口

[Web 启动模板 Application.start](../../engine/3.8.7engine/templates/launcher/application.ejs#L24) 将配置交给 `game.init`，等 Promise 完成后才调用 `game.run()`。这是模板输入，不是说编辑器预览一定返回同名 JS。仓库已有[启动与预览研究](../../docs/3.x/01-startup-and-frame.md)记录过预览宿主自己加载当前场景的路径；不能把那次回调数量当作发布包的固定常数。

打断点读 [Game.init](../../engine/3.8.7engine/cocos/game/game.ts#L734) 时，暂时折叠日志，只问每一段结束后多了什么能力：

| 阶段 | 一个能定位的动作 | 仍不能断言 |
| --- | --- | --- |
| Base | `sys` 和 settings 初始化 | 已有图形设备 |
| [Infrastructure](../../engine/3.8.7engine/cocos/game/game.ts#L778) | 找 Canvas，初始化设备、资源管理器、Pacer | 已经持续执行帧回调 |
| [Subsystem](../../engine/3.8.7engine/cocos/game/game.ts#L855) | `director.init()`，载入内建资源，发引擎初始化事件 | 项目脚本和首场景都已就绪 |
| [Project](../../engine/3.8.7engine/cocos/game/game.ts#L891) | 项目包、脚本、管线、预加载、启动画面 | 榜单首个像素已经呈现 |

最后才设置 `_inited` 并发游戏初始化事件。一个有用的读法是搜事件的**发出位置**：[引擎初始化](../../engine/3.8.7engine/cocos/game/game.ts#L868)在前，[渲染管线设置成功时的事件](../../engine/3.8.7engine/cocos/game/game.ts#L1171)在项目阶段这条路径上更晚。不要只按常量名称猜时序。

## run 是启动节拍，不是同步跑完整帧

[Game.run](../../engine/3.8.7engine/cocos/game/game.ts#L1031) 先保存可选的回调；未初始化或只在非预览编辑器中就返回。正常路径经 [resume](../../engine/3.8.7engine/cocos/game/game.ts#L603) 启动 Pacer。回调早在 [initPacer](../../engine/3.8.7engine/cocos/game/game.ts#L1090) 就绑定完毕，但绑定不代表已经调用。

真正的分叉在 [_updateCallback](../../engine/3.8.7engine/cocos/game/game.ts#L1062)。对已初始化的普通 Web 游戏：

- 启动画面仍在工作：只更新启动画面。
- 第一次需要处理启动场景：清掉一次性标志。有场景名就请求加载，回调里启动 Director 动画并执行 `onStart`；没有场景名则直接走后两步。
- 之后到达的回调才走 `director.tick(dt)` 分支。

注意标志在请求**之前**就清掉了。不能仅凭一次 `tick` 证明异步加载已经完成，更不能用第一条 rAF 日志代替榜单首次更新。

## 实验：给两个启动过程各四个节拍

在本课目录运行[独立实验](src/main.ts)：

```powershell
deno run src/main.ts
```

```text
未启动 | 启动画面 → 启动画面 → 请求首场景 → tick
未启动 | 请求首场景 → tick → tick → tick
```

竖线左侧故意在初始化前调用 `run`；右侧才是就绪后重新启动。只改变启动画面占用的回调数。两次都只发起一次请求，却在不同位置走入 tick。模型把异步初始化压成一个布尔值，**没有**模拟场景加载完成和真实绘制；它特意不输出“首屏已显示”。

## 故障复验与面试题

在带源码映射的 Web 调试包重新加载，依次记录 `init` 末尾、`resume`、`_updateCallback` 进入的分支、`runSceneImmediate`、榜单 `start` 和第一次 `update`。若只到 `init`，检查 Promise 拒绝和宿主是否实际调用 `run`；有 `tick` 却没有榜单脚本，检查当前场景、节点活动状态与脚本是否挂载。不要再启动一套游戏循环作为补救。

**练习：** 去掉启动画面，能否推断第一条 Pacer 回调必然执行榜单 `update`？不能。还要经过首次场景分支、场景接管和组件调度。要测“玩家何时能领取”，除了这些日志，还需记录数据就绪、画面与交互条件。

**总结：** `init` 组装，`run` 开始推进，Pacer 回调按状态选择工作。下一课只取已经进入 `Director.tick` 的一次正常回调。

---

[课程首页](../README.md) · [全部课次](../课程大纲.md) · [上一课：10 透明面板](../s10_board_states/README.md) · [下一课：12 帧内顺序](../s12_director_tick/README.md)
