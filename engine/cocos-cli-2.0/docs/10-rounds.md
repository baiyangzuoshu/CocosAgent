# 连续闯关与自动验收

`cocos test --rounds N` 重建 Web 游戏，启动一个 Chromium 页面，保持同一会话连续运行 N 局。测试入口是可信工程的 `tests/rounds.mjs`。CLI 负责执行顺序、引导循环、进度校验、证据保存和中止。项目负责选择操作、读界面和解释业务回执。

## 直接试用

先按 [CLI 说明](../README.md) 准备本地工具链、引擎与浏览器。在 CLI 根目录执行，创建工程时使用尚不存在的目录。

```powershell
.\cocos.cmd create .local/my-rounds --template portrait
.\cocos.cmd test --project .local/my-rounds --rounds 3
.\cocos.cmd test --project examples/color-block-jam --rounds 20 --renderer webgl --json
```

- `--rounds` 接受 1 至 999 的十进制整数。一次选择 `webgl`（默认）或 `canvas`。窗口尺寸取自 `cocos.json`，也可以在测试文件导出 `viewport`。
- `--rounds` 不能与 `--case` 同用。普通 `test` 继续运行 `tests/play.mjs` 的 Canvas、WebGL 和单文件测试。MCP 的 `cocos_test` 只接收 JSON 用例，不能触发项目 Node 脚本。
- 页面只访问这次构建的静态服务。可用 [web.mockPost](../tools/web-test.mjs) 提供本地回包。其余外部请求和 WebSocket 会触发失败。项目脚本在 Node 中运行，须先确认可信。不要在脚本中主动转发请求或记录账号、令牌及原始回包。

## 给游戏接入

新工程可以直接修改模板的适配器。已有工程在根目录创建 `tests/rounds.mjs`，导出 `rounds({ page, web, mode, count, signal, scenario, soakMinutes })`，可异步执行。每个命令只调用一次，适合注册本地回包、完成本地登录并创建会话状态。游戏首屏已经就绪，`page` 为 Playwright 页面，`web` 为 CLI 的测试工具。模板无需依赖 CLI 所在的目录。

| 可参考的项目 | 如何确认完成 |
| --- | --- |
| [点亮北斗](../templates/portrait/tests/rounds.mjs) | 重玩同一棋盘，先确认归零，再检查七颗星的状态与完成提示。横竖屏共用 |
| [星潮灯塔](../templates/star-tide/tests/rounds.mjs) | 连续点击收集，检查动画结束和前后余额 |
| [华容道](../examples/color-block-jam/tests/rounds.mjs) | 验证关卡号、引导、首次操作、消除、胜利界面和结算回执。[寻路与拖动](../examples/color-block-jam/tests/slider.mjs) 保留在游戏侧 |

### 按编号依次过关

以下示意中的 `game` 是项目自己的测试辅助模块，需要按游戏实现。向画布发送输入，读取界面或匹配当前请求的回执。不要改写运行中的关卡状态，或用期望编号填充回执。

```js
import * as game from './game.mjs'

export async function rounds({ page, web }) {
    await game.prepareLocalSession(page, web)
    return {
        first: 1,
        async open({ index, metric }) {
            if (index > 1) await game.clickContinue(page)
            const board = await game.waitForBoard(page)
            metric('pieces', board.count)
            return board.level
        },
        async guide() {
            if (await game.hasHint(page)) {
                return { name: 'hint', handle: () => game.dismissHint(page) }
            }
        },
        async step() {
            if (await game.isFinished(page)) return null
            await game.makeOneMove(page)
            return 'move'
        },
        async settle() {
            const receipt = await game.waitForResult(page)
            const won = await game.isVictoryVisible(page)
            return { ok: won && receipt.win === 1, passed: receipt.stage_id, next: receipt.next_id }
        }
    }
}
```

| 回调 | 约定 |
| --- | --- |
| `open(ctx)` | 进入本局，返回读到的数字关卡号。默认从第 1 关开始，可设置 `first`。只有上一关结算成功，才会调用下一次 `open` |
| `guide(ctx)` | 可选。每次操作前检测提示，无提示返回空值。返回 `{ name, handle }` 时先截图再调用 `handle()`，随后重新检查。关闭失败时抛错或返回 `false` |
| `step(ctx)` | 执行一次操作，返回如 `'drag'` 的操作名。准备结算时返回 `null`。至少要发生一次操作或引导 |
| `settle(ctx)` | 等待胜利证据，返回 `{ ok, passed, next }`。只有 `ok === true`、`passed === stage`、`next === stage + 1` 同时成立才通过 |
| `canCapture()` | 可选。检测当前是否允许截图，例如登录页返回 `false`。常规证据无法保存时本局失败，失败截图也遵守此限制 |

无关卡编号的小游戏可以设置 `repeat: true`。此时 `open` 核实已就绪后返回 `true`，`settle` 根据实际完成条件返回 `{ ok: true }`，报告只列局次。每局的动作通过 `ctx.page` 操作同一页面。

- `ctx.index` 是从 1 开始的局次。`ctx.stage` 是期望关卡号，重复模式下为 `undefined`。
- `ctx.metric(name, value)` 记录本局数值，重复同名会覆盖。使用 `await ctx.capture('board')` 增加截图，局内同名只保留一张。
- 开局按钮前出现道具教学时，可在 `open` 中调用 `await ctx.guide('clock', handle)`，和局内提示共用引导计数与截图逻辑。操作、统计、引导及截图名以小写字母开头，可含小写字母、数字和连字符，最长 48 个字符。
- 适配器可设置单局 `maxGuides`（默认 12）、`maxSteps`（默认 200 次 `step` 调用，包含返回 `null` 的最后一次）及 `timeoutMs`（默认 180000 毫秒）。错误、超限和取消均停止推进，不自动重试结算。回调应避免阻塞 Node 事件循环。
- 单张截图默认最多等待 5 秒。资源较重的工程可在适配器中设置 `screenshotTimeoutMs`，取值为 1 到 60000 的整数，单位为毫秒。它不延长整轮的 `timeoutMs`。截图超时仍会记录失败。

## 共享测试方法

`play` 和 `rounds` 通过参数 `web` 获得[公共方法](../tools/web-test.mjs)。新项目可以直接使用这些方法，避免依赖仓库中示例的相对路径。

| API | 用法 |
| --- | --- |
| `web.loginForm(page, options)` | 传入服务目录 `endpoint`、服务地址输入框 `address`、按钮 `button`、可选账号节点 `account`、名称 `name` 及点击回调 `submit`。节点使用完整路径，提交前校验服务来源 |
| `web.mockPost(page, endpoint, respond)` | 按来源与目录匹配。回调参数是相对路径、请求体。返回业务 JSON，未知请求返回 `undefined`。方法返回记录相对路径的数组 |
| `web.dragPath(page, start, points, options)` | 起点及途经点使用浏览器坐标 `{ x, y }`。可指定分段步数 `steps`、间距 `spacing` 和按下、释放前停顿毫秒数 `hold`、`release`。发生异常仍释放鼠标 |
| `web.stageRecords(limit, create)` | 返回按关卡号取得记录的函数。各关记录独立，`create(stage)` 负责设置 `stage` 与业务字段 |
| `web.settleOnce(record, { won, passed, next })` | 先在实际开局和提交时标记 `open`、`submitted`。拒绝重复结算、关卡错位与胜利后的下一关跳号 |
| `web.readStorage(page, keys, options)` | 按键顺序读取，缺键为 `null`。可设 `suffix` 及 `encoding`，支持 `json` 和示例使用的 `base64-json` |
| `web.checkpoint({ read, transition, select, before })` | 复制切换前快照，执行过场或刷新，重读并深度比较。可传已有快照 `before`。用 `select` 取稳定字段，排除体力恢复和倒计时等自然变化 |

[连连看](../examples/link-up/tests/session.mjs)与[谁是菜王](../examples/car/tests/session.mjs)共用登录表单。常规验收提供本地响应。在 `tests/play.mjs` 返回的 `calls` 或 `battle.calls` 里保留相对路径，`session` 任务要求至少一种运行模式出现有序的登录、开局和结算记录。项目仍要断言成功码和界面状态。

只有得到目标环境、账号及写入范围授权后，才单独运行测试服脚本。[协议模块](../tools/protocol.mjs)的 `connectTestServer(page, { local, endpoint, allowed, requests, errors })` 限定本机页面、目标 HTTPS 接口目录和相对路径名单。本机回环测试也可用 HTTP。允许业务 POST 与预检，禁止重定向、WebSocket 和自动重试。返回函数核对 HTTP 200 与业务码 200。只保留路径、状态、业务码和可选地图数。截图需避开真实登录信息，发生超时先核对是否已提交。

## 多路线与持续经营

```powershell
.\cocos.cmd test --project examples/happy-life --rounds 8 --scenario market
.\cocos.cmd test --project examples/happy-life --rounds 21 --soak 30 --renderer webgl --json
```

- `--scenario` 与 `--rounds` 同用，路线名遵循操作名规则。适配器接收 `scenario` 并返回同名字段，防止错误回退到默认路线。示例第 8 轮可选[自动返程](../examples/happy-life/tests/market.mjs)，默认路线提前返家验证车载存档。
- `--soak` 接受 1 至 240 的整数分钟，参数传到 `soakMinutes`。适配器可以限定更长的最短时间。《王大爷的幸福生活》要求 21 轮且至少 30 分钟，以等待实际经营事件。前置轮次不计入长测时长。
- 适配器实现 `soak({ page, minutes, signal, metric, capture })`，返回 `tick(seconds)` 和 `verify()`。前者执行[重复经营](../examples/happy-life/tests/operations.mjs)并更新数值，后者负责最终断言及刷新读档。持续采样阶段保留同一页面。单次回调超时 120 秒。截图沿用 `canCapture` 限制。
- [采样器](../tools/soak.mjs)在操作间隔中约每 10 秒取样，按实际时间差与 `cc.director.getTotalFrames()` 增量计算帧率。全程平均按总帧数除以实际秒数，P5 和最低值按各采样区间统计。CDP `Runtime.getHeapUsage` 反映页面 JS 堆。帧计数停滞、时间不足、平均每分钟少于两次采样、页面出错或业务断言失败都会终止验收。
- 查看 `report.json` 里的 `soak.samples`、`soak.summary`、`soak.metrics`、`soak.screenshots` 和同目录的 `soak.svg`。前置轮次和持续经营的截图分开统计。帧率和堆趋势用于排查，默认没有设定机型性能及内存泄漏判定阈值。

可单独执行 `npm run test:soak --offline`。这个[一分钟回归](../tests/soak.cjs)会在临时星潮灯塔工程连续收集星光，检查每次到账、报告、趋势图和四阶段交付。它只验证通用采样与验收流程。经营事件仍由游戏自己的 30 分钟路线验证。

## 读报告和排错

每次执行独立写入项目的 `.cocos/rounds-*/`。先看 `report.md` 的逐局表格和截图链接，再按需读取 `report.json`。每局结束都会保存进度。开局画面在初始引导结束后保存，胜利截图在回执校验通过后保存。失败时尽量保留现场，未通过的关卡不计入 `completed`。

`--json` 成功时返回 `report`、`markdown`、`completed`、`summary` 和构建摘要。失败时进程退出码非零。已有报告时，`failure.index`、`failure.phase`、`failure.code` 标识失败局次、阶段和原因。若报告中 `ok` 为真但 `ROUND_PROGRESS` 失败，检查实际回执关卡和下一关编号。不要仅凭胜利弹窗认定过关。

华容道的 CLI 命令只轮换本地教学盘。独立的[测试服入口](../examples/color-block-jam/tests/live-20.mjs) 复用相同的[执行器](../tools/rounds.mjs)和[报告生成器](../tools/round-report.cjs)，保留独立授权开关、账号和接口限制。常规测试不调用该入口。

在 CLI 根目录用 `node tests/rounds.cjs --unit` 检查执行约定，用 `npm run test:rounds --offline` 检查模板与失败现场，用 `npm run test:games --offline` 回归三个游戏和华容道本地教学盘连续 20 关。
