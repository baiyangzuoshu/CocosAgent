# M7–M8 · 定位实例与验证输入

[总体架构](01-architecture.md) · [游戏模板](../templates/star-tide/README.md) · [AI 与发布](08-m9-m10-agent-release.md)

从 CLI 目录执行，`.local/game` 为已创建的可信游戏工程。检查和测试均可加 `--json`。`runtime` 每次启动临时 Chromium 会话和回环服务，完成后关闭。跨步骤任务写成一个用例。`dev` 用于人工浏览器调试。

## M7 · 从静态声明到真实事件

```powershell
$game = '.local/game'
.\cocos.cmd scene tree --project $game
.\cocos.cmd scene validate --project $game
.\cocos.cmd runtime tree --module merge --project $game --json
.\cocos.cmd runtime inspect --project $game --id Collect --type Button
.\cocos.cmd runtime click --project $game --id Collect
.\cocos.cmd runtime screenshot --project $game --module merge --renderer webgl
.\cocos.cmd runtime logs --project $game
.\cocos.cmd runtime profile --project $game
```

[静态分析](../tools/scene.cjs) 列出 TSX 标签、字面量 id、key 和行列。`dynamic` 标出动态属性、条件和列表表达式。`validate` 同时执行编译、玩法边界与资源检查。实际存在的节点以浏览器现场为准。

[开发桥](../packages/runtime/bridge.ts) 只提供数据副本。预览页可以在控制台执行以下操作。

```js
const snap = window.__COCOS_BRIDGE__.snapshot()
const claim = snap.nodes.find(n => n.type === 'Button' && n.id === 'Collect')
window.__COCOS_BRIDGE__.inspect(snap.session, claim.uid)
```

- `nodes` 包含 uid、模块、路径、原生属性、标签和坐标。`Action` 指向调用位置，`Button` 指向原生按钮声明。`--type`、`--path`、`--key` 可缩小范围。匹配多个实例时报错。
- `state` 来自游戏显式注册的快照，本例包含钱包、业务状态、资源引用和场景切换标志。`events` 保留最近 128 条点击记录，带序号、帧号、实例与源码。`profile` 采样帧号、帧间隔和绘制次数，不能据此推断真机性能。
- 重载产生新会话，旧会话或已销毁 uid 查询返回 null。`runtime click` 输入前复核会话和坐标，用 Playwright 发送鼠标操作。发布编译替换桥接入口并扫描 JS 和 HTML。正式页面再验证两个调试全局均不存在。

## M8 · 交互验收与失败重放

```powershell
.\cocos.cmd test --project $game --case tests/claim.json --json
.\cocos.cmd test --project $game --case tests/board.json --renderer webgl --json
.\cocos.cmd test --project $game
```

前两条用 [浏览器工具](../tools/browser.cjs) 运行声明式验收。最后一条会在 Node.js 中执行可信工程的 [play.mjs](../templates/star-tide/tests/play.mjs)，重建正式产物，再跑 Canvas、WebGL 和断网单文件。三种模式均验证飞星动画、进入日志与返回后再次领取。

| 字段 | 含义 |
| --- | --- |
| `kind`、`format` | 固定为 `interaction`、1 |
| `module` | 可选，指定启动模块 |
| `initial` | 操作页、对照页需要满足的初始路径与值 |
| `steps[].click` | 选择一个 Button，支持 id、path、type、key |
| `expect`、`label` | 逐步比较快照路径及标签实际字符串 |
| `pixels` | 960×640 截图中的 `[x,y,width,height]` 和最少变化像素 `min`。任一 RGB 通道差值大于 50 计为变化 |
| `block` | 可在步骤中设为 true 人为遮挡目标，用来复验失败诊断 |

[领奖用例](../templates/star-tide/tests/claim.json) 的两页从 100 开始。操作页只接受一次与目标 uid 匹配的事件，余额和标签更新为 110，余额区域画面变化。对照页等待相同过程后保持 100。随后在对照页目标处加 DOM 遮挡层并真实点击，要求零事件、状态不变。若另一引擎按钮抢到事件，报告为输入不符。[合成用例](../templates/star-tide/tests/board.json) 连续点击两颗星光，验证亮度、文字与画面。真实拖拽的专门回归见 [M5–M6](../tests/m5-m6.cjs)。

报告保存在游戏 `.cocos/run-*/report.json`。失败时保留输入、前后快照、命中元素、事件、截图、日志、请求和构建摘要。将失败 JSON 中的 `report` 路径传给 `replay`，在新会话用当前源码重跑原用例。报告内保留旧输入，不自动恢复源码。可在修复后对比两份报告。

```powershell
$run = .\cocos.cmd test --case tests/claim.json --project $game --json | ConvertFrom-Json
.\cocos.cmd replay --project $game --input $run.report
```

[专项测试](../tests/m7-m8.cjs) 验证高分屏坐标、快照隔离、过期会话、六个运行命令、遮挡失败及新会话重放。该工具只访问同源回环资源，外部镜像不在浏览器验收白名单中。Canvas 内任意形状的遮挡关系、真实触屏与移动 GPU 仍需单独验证。
