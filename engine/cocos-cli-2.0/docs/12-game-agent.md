# 用 AI 迁移、开发和验收 Cocos 2.4 游戏

开发者给出游戏源码、目标玩法和可观察的完成条件。AI 根据项目任务选取知识与步骤，编写游戏和测试。CLI 负责编译、运行、核验结果和保存证据。全程可以在本机 Web 引擎上操作，无需打开 Creator。执行命令的 AI 客户端和本机工具链需自行具备，CLI 不会启动模型或安装全局插件。

## 从一个项目开始

以下 PowerShell 命令在 [CLI 根目录](../README.md) 运行。用已有示例时直接从第二步开始。

### 1. 选择迁移或新建

```powershell
.\cocos.cmd agent context --task migrate
.\cocos.cmd migrate creator2 --source 'F:\Games\Farm' --output .local/farm --json
$game = '.local/farm'
.\cocos.cmd doctor --project $game
.\cocos.cmd asset analyze --project $game
.\cocos.cmd agent verify --project $game --task migrate --json
```

迁移前就能读取内置指引。用真实的 Creator 2.4 TypeScript 源码路径替换示例路径。目标必须在源工程外且尚不存在。先检查入口、[清单与初次验收](11-creator2-migration.md)，再编辑迁入的 TSX。新游戏可改用 `create .local/farm --template portrait`，横屏选 `landscape`，新建工程跳过迁移核对。

新建与迁移工程自动带上 AI 资料。已有 CLI 工程可单独运行 `agent install --project <目录>`，返回 `added` 与 `kept`。安装只补缺失文件，已有 `AGENTS.md`、工作流和定制 Skill 原样保留。若原工作流没有通用任务，可参照[示例配置](../examples/happy-life/.agents/hooks/workflow.json)在保留原任务的前提下按需添加。

### 2. 查任务，改一条能验收的玩家行为

```powershell
$game = 'examples/happy-life'
.\cocos.cmd agent list --project $game --json
.\cocos.cmd agent context --project $game --task web
.\cocos.cmd scene validate --project $game
.\cocos.cmd dev --project $game --port 0
```

打开预览，先找到一个具体操作及其结果。例如点击开始进入经营场景，然后检查田地数和引导是否可见。模板游戏从 `src/main.tsx` 或 `src/main.ts` 找到界面和玩法，迁移游戏从 `src/views` 查布局、从 `src/game` 查业务脚本。同步修改 `tests/play.mjs` 的操作和断言。完成预览后用 Ctrl+C 停止服务。

`list` 的 `ready` 表示测试文件存在。新项目仍要实现登录回执、关卡操作、读档比较等业务断言。查看 `requires`、`test`、`rounds`、`scenario` 和 `soak` 确认路线和工作量。

### 3. 验收，按失败位置继续修复

```powershell
.\cocos.cmd agent verify --project $game --task web --json
.\cocos.cmd agent context --project $game --task saves
.\cocos.cmd agent verify --project $game --task saves --json
```

通过时，打开返回的 `report` 所指向的 `.cocos/accept-*/acceptance.json`。查看 `task`、`events`、`build`、`documents`、`screenshots` 和 `browser`。连续测试另有逐轮 Markdown 和截图。失败会返回非零退出码。先查错误码、失败阶段、最后一次截图与操作前后的数据，修复后先复跑最短失败路线，再验收整个任务。涉及服务端写入时先核实上一次是否已提交。

## 四类资料如何配合

参考同级 cocos-cli-4.0 的 `static/game-agent/cocos-game-development/SKILL.md` 按任务选择指引，以及 `pink-startup-hooks.json` 和 `pink-command-hooks.json` 的开工、交付检查。2.0 在 CLI 命令内部执行工作流，作用范围是当前工程。不会监听每次聊天提交、任意终端命令或 AI 客户端停止事件。

| 入口 | 负责回答的问题 | 例子 |
| --- | --- | --- |
| [Knowledge](../tools/game-agent/knowledge/saves.md) | 这个项目有哪些事实和 API | 哪些值会随时间变化，如何读取存档，JS 堆采样覆盖什么 |
| [Skill](../tools/game-agent/skills/cocos2-saves/SKILL.md) | 完成任务要执行哪些操作 | 比对交易前后快照，过场再重读，持续运行并核验最终存档 |
| [Rule](../tools/game-agent/rules/local-web.md) | 允许做什么，哪些行为需要授权 | 保留原工程和用户存档，默认本地回包，真实账号写入需对应授权 |
| [Hook](../tools/workflow.cjs) | 在哪个阶段自动检查什么 | 路由任务，核对版本、验收报告、构建及文件摘要 |

[资料生成器](../tools/agent-kit.cjs)提供迁移、Web 开发、登录协议、连续回合、跨场景存档五个主题及配套 Skill。`AGENTS.md` 保存入口，`agent context` 读取当前任务对应的三个 Markdown 正文。规则中的项目约定需要 AI 和开发者遵守，可机械核验的条件在工具和测试中执行。

## 项目怎样声明任务

在 `.agents/hooks/workflow.json` 的 `tasks` 中按需配置。以下是一个任务条目，路径均相对 `.agents/`。

```json
{
  "market": {
    "title": "外出买卖及自动返程",
    "knowledge": "knowledge/saves.md",
    "rule": "rules/local-web.md",
    "skill": "skills/cocos2-saves/SKILL.md",
    "suite": "rounds",
    "rounds": 8,
    "scenario": "market"
  }
}
```

- `suite: "play"` 使用 `tests/play.mjs`，依次跑 Canvas、WebGL 和断网单文件。任务名 `migrate` 会追加迁移核对，`session` 会核验至少一种运行模式的有序回执。
- `suite: "rounds"` 使用 `tests/rounds.mjs`。可配置 `rounds`、`scenario` 及以分钟为单位的 `soak`。任务名 `saves` 还要求比较通过后记录正数 `reloads`。具体接口见[连续验收](10-rounds.md)。
- [原有 JSON 任务](08-m9-m10-agent-release.md)继续支持 `case` 与可选的 `simulation`。同一项目可以同时具有 JSON 和脚本任务。

| Hook 阶段 | 声明动作 | 自动核验 |
| --- | --- | --- |
| start | `route` | 按任务名、模块或用例选择配置 |
| before | `check-project` | 核对 2.4.15 引擎声明，检查模块名 |
| after | `check-report` | 有报告时核对通过状态。脚本验收另查浏览器报告与构建身份、截图文件和指定业务证据 |
| delivery | `verify-build` | 有交付产物时校验 manifest.json 摘要和清单内每个文件的摘要 |

这些动作由 CLI 内置实现，工作流不执行任意命令。[MCP](../tools/mcp.cjs)允许读取任务列表、按需获取资料和运行 JSON 验收。工程创建、迁移、资料安装、加载项目 Node 测试脚本均使用本机 CLI。只运行可信项目。

## 四款游戏的复跑入口

```powershell
.\cocos.cmd agent verify --project examples/link-up --task session
.\cocos.cmd agent verify --project examples/car --task session
.\cocos.cmd agent verify --project examples/color-block-jam --task rounds
.\cocos.cmd agent verify --project examples/happy-life --task market
.\cocos.cmd agent verify --project examples/happy-life --task soak
```

| 项目 | 复用内容 | 本机验证 |
| --- | --- | --- |
| [连连看](../examples/link-up/tests/session.mjs) | 核对登录界面和服务地址，拦截项目子目录接口 | 三种运行方式通过，包含 `stage/playtest` 与结算 |
| [谁是菜王](../examples/car/tests/session.mjs) | 复用表单和协议方法，保留车辆、乘客等游戏断言 | 三种运行方式通过，包含 `stage/play` 与结算 |
| [华容道](../examples/color-block-jam/tests/rounds.mjs) | 拖动路径、教学、局次记录和唯一结算 | 本地四种教学盘轮换，20 关通过，150 次拖动、50 次消除回执、45 张截图 |
| [王大爷的幸福生活](../examples/happy-life/ACCEPTANCE.md) | Creator 迁移、经营、卸货、读档、帧率及 JS 堆采样 | 重新迁移 49 棵树，8 轮买卖及返程，另一新档 21 轮后持续经营 30 分钟 |

`npm run test:games --offline` 串行运行前三款游戏的本地回归，以及王大爷的[四类垃圾逻辑测试](../examples/happy-life/tests/recycling.cjs)。经营路线单独执行，避免同时运行影响性能采样。登录协议另用 `npm run test:gameplay --offline` 在两个本机回环服务之间验证请求范围、成功回执、重定向阻断和脱敏。本轮未向远端测试服写入账号记录。三模式启动结果和完整业务覆盖范围请分别查看项目验收记录。
