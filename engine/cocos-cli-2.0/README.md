# cocos-cli-2.0

以 Cocos Creator 2.4.15 JS 引擎为基线，探索无需启动 Creator 编辑器的游戏开发流程。本地版本 0.12.0 提供横屏、竖屏和模块化游戏模板，支持 TSX、资源索引、玩法回放、浏览器验收、stdio MCP 和分层更新实验。

**直接体验**　双击本机生成的 `.local/star-tide-m10/dist/web/standalone.html`，即可离线运行 TSX 版《星潮灯塔》。点击「收集星光」看星星飞入右上角，再进「航海日志」查看余额。进入「星光合成」，点选或拖动两颗同级星光，验证合成后的亮度。可对照 [M0 原生 JS](m0/README.md) 和 [M1 TypeScript](docs/04-m1-typescript-cli.md)。

**授权范围**　本仓库中的命令用于本机技术验证，CLI 包清单不含 Creator 引擎，Web 产物包含选定的本地引擎。现有许可对工具用途和再分发有限制，未核实非商用测试豁免或取得专项授权。没有执行对外发布。详见 [M1 使用与验收](docs/04-m1-typescript-cli.md)。

## 已迁移的游戏

| 示例 | 可参考的实现 |
| --- | --- |
| [王大爷的幸福生活](examples/happy-life/README.md) | Creator 2.4 工程迁移、Spine 角色、外出买卖与自动返程、垃圾分类和兑换、食堂消费收款、[30 分钟经营与读档验收](examples/happy-life/ACCEPTANCE.md) |
| [华容道](examples/color-block-jam/README.md) | 750 × 1334 竖屏、拖动消除、普通与休闲模式、2D 与 3D 皮肤、11 份本地布局与[验收记录](examples/color-block-jam/ACCEPTANCE.md) |
| [谁是菜王](examples/car/README.md) | 1334 × 750 横屏、车辆碰撞和装载、车库、传送带、胜负结算与[验收记录](examples/car/ACCEPTANCE.md) |
| [连连看](examples/link-up/README.md) | 竖屏棋盘、配牌、寻路消除、移动关卡与[验收记录](examples/link-up/ACCEPTANCE.md) |

四个示例使用同一套 Web 运行时，均可从工作区构建。常规浏览器回归使用本地测试数据。华容道另提供独立的本地试玩服务，测试服登录会写入对应账号的测试记录。示例不随 CLI 包分发。

## 同一工程构建 Web 和 GameBox 分包

在 CLI 根目录执行。可把工程换成 `examples/car` 或本版 `create` 新建的任一模板。

```powershell
$game = 'examples/honey-guard'
.\cocos.cmd build web --project $game
.\cocos.cmd build bundle --project $game
```

两个命令使用相同的 TypeScript 或 TSX 入口。`dist/web/standalone.html` 可独立打开。`dist/bundle/` 由宿主加载，复用宿主的 Cocos 2.4.15 引擎和画布。旧工程继续支持独立构建，接入分包前按 [GameBox M1 · Bundle Builder](docs/15-gamebox-m1.md) 核对 `game.json` 和启动方式。

## 在本机打开玩趣岛

```powershell
.\cocos.cmd box scan
.\cocos.cmd box install --project examples/honey-guard
.\cocos.cmd box list
.\cocos.cmd box dev --port 7460
```

浏览器打开 [本机游戏厅](http://127.0.0.1:7460/)，点击游戏卡片。顶部悬浮胶囊可以暂停或返回大厅。竖屏基准为 640 × 1334，横屏交换长短边。安装使用隔离浏览器试玩，需准备本机引擎、工具链和 Chromium。已经安装的游戏可直接使用 `box dev`。五款游戏的安装、验证、更新和回滚见 [GameBox 本机操作手册](docs/16-gamebox-runtime.md)。

## AI 开发入口

新建和迁移工程自动带上 `AGENTS.md` 和 `.agents/`。已有 CLI 工程可运行 `agent install --project <工程>` 补齐缺失资料。下列命令在 CLI 根目录执行，演示从选择任务到核验经营结果的过程。

```powershell
$game = 'examples/happy-life'
.\cocos.cmd agent list --project $game
.\cocos.cmd agent context --project $game --task market
.\cocos.cmd agent verify --project $game --task market --json
```

`context` 只取本任务的 Knowledge、Rule 和 Skill。AI 按指引编辑游戏与测试，CLI 在任务开始、执行前、执行后和交付时运行声明式 Hook。成功后打开返回的 `report` 查看证据。参见 [AI 开发与四款游戏的复验方法](docs/12-game-agent.md)。

## 迁移已有 TypeScript 工程

从 CLI 根目录运行 `.\cocos.cmd migrate creator2 --source 'F:\Games\Farm' --output .local/farm`。源工程需包含 Creator 2.4 的项目设置、原始资源、元数据和类型声明。输出目录应位于源工程外且尚不存在。详见[迁移步骤与兼容范围](docs/11-creator2-migration.md)。

## 新建横屏或竖屏游戏

准备好本地引擎和工具链后，从 CLI 根目录执行以下命令，目标目录需尚不存在。

```powershell
.\cocos.cmd create .local/my-puzzle --template landscape
.\cocos.cmd dev --project .local/my-puzzle --port 0
```

需要竖屏时将 `landscape` 换成 `portrait`。横竖屏的[点亮北斗](templates/portrait/README.md) 共用一套玩法和测试。修改 `src/layout.ts`、`src/view.tsx`、`src/main.tsx` 和 `public/catalog.json` 即可替换布局、界面、玩法和资源。用 `agent verify --task play` 验证点击和遮挡，用 `test` 验证 Canvas、WebGL 和断网单文件。详见 [Web 启动、组件与资源](docs/09-web-starter.md)。

## 连续测试

三个模板都自带 `tests/rounds.mjs`。在 CLI 根目录运行，第一条命令沿用上面创建的游戏。第二条使用华容道的本地教学盘，不登录测试服。第三条从独立新档连续经营到主房存档等级 21，覆盖外出、种养、食堂和读档。只测到花园解锁和收获可选 `--rounds 16`。

```powershell
.\cocos.cmd test --project .local/my-puzzle --rounds 3
.\cocos.cmd test --project examples/color-block-jam --rounds 20 --renderer webgl --json
.\cocos.cmd test --project examples/happy-life --rounds 21 --renderer webgl --json
```

在最后一条命令追加 `--soak 30`，可在出餐后继续经营至少 30 分钟，核对消费收款、垃圾订单、自然收获和重进存档，并生成帧率和 JS 堆曲线。

CLI 在同一页面逐局执行引导、操作和结算检查。每轮的 `.cocos/rounds-*/` 都有 JSON 数据、Markdown 报告和截图。新游戏只需实现自己的[连续测试适配器](docs/10-rounds.md)。普通 `test` 和 `test --case` 保持原流程。

## 新建默认的星潮灯塔工程

在已准备好本地依赖和 M0 引擎的工作区，从仓库根目录执行以下 PowerShell 命令。创建时请指定尚不存在的目录。

```powershell
Set-Location -LiteralPath .\engine\cocos-cli-2.0
.\cocos.cmd create .local/my-game
.\cocos.cmd doctor --project .local/my-game
.\cocos.cmd dev --project .local/my-game
```

打开终端输出的地址。修改游戏的 `game.config.ts`，保存后页面自动重载。按 Ctrl+C 停止预览，继续构建与测试。

```powershell
.\cocos.cmd build web --project .local/my-game
.\cocos.cmd test --project .local/my-game --json
```

本机已有 TSX 工程可跳过创建，将示例参数换成 `.local/star-tide-m10`。也可以用 `node tools/cli.cjs` 替换 `.\cocos.cmd`。测试会在 Node.js 中执行工程自己的测试脚本，只对可信项目运行。

## 从玩法到交付

```powershell
$game = '.local/my-game'
.\cocos.cmd dev --module merge --project $game --port 0
# 用 Ctrl+C 结束预览后继续
.\cocos.cmd simulate --project $game --json
.\cocos.cmd test --project $game --case tests/claim.json
.\cocos.cmd agent verify --project $game --task merge --json
```

用 `npm test --offline` 回归 M1–M10、横竖屏模板及 Creator 2.4 迁移器，前提是本机已准备好工具与浏览器。测试在 `.local/` 创建隔离工程。仓库中另可运行 `npm run test:games --offline`，使用本地回包依次复验连连看、谁是菜王和华容道，重建三个示例的 Web 包，并用隔离测试核对王大爷四类垃圾的回收逻辑。用 `npm run test:soak --offline` 在新模板上验证一分钟长测。M0 的独立引擎实验有自己的 [复验入口](m0/README.md)。不安装依赖、不自动对外发布。

## 阅读入口

| 阅读顺序 | 内容 |
| --- | --- |
| [1. cocos-cli-2.0 总体架构设计](docs/01-architecture.md) | 已选方案、系统边界、游戏工程组织、AI 工作流，以及 M0 至 M10 的验收标准 |
| [2. M0 独立引擎运行技术研究](docs/02-m0-standalone-engine.md) | 2.4.15 构建缺件、启动与绘制顺序、材质来源、输入路径和浏览器实验设计 |
| [3. M0 构建与验收记录](docs/03-m0-acceptance.md) | 源码和许可、映射表、隔离构建、WebGL 黑屏原因、自动化结果与未验证范围 |
| [4. M0 样例与复验](m0/README.md) | 可运行游戏、构建入口、两种启动方式与 Playwright 脚本 |
| [5. M0 只读探针](research/m0-probe.cjs) | 读取同级引擎快照，检查开发依赖与宏，模拟五种启动分支 |
| [6. M1 TypeScript 与 CLI](docs/04-m1-typescript-cli.md) | 环境、命令、错误恢复、引擎输入、测试和本地验收 |
| [7. 游戏工程模板](templates/star-tide/README.md) | 修改玩法、资源、场景和测试预期 |
| [8. M2 TSX Runtime](docs/05-m2-tsx-runtime.md) | 函数组件、实例定位、挂载与销毁、源码位置、浏览器验收 |
| [9. M3–M6 运行时与合成玩法](docs/06-m3-m6-runtime-gameplay.md) | 属性绑定、列表、合图、资源释放、模块预览和同输入回放 |
| [10. M7–M8 定位与验收](docs/07-m7-m8-playtest.md) | 实例、源码、点击、高分屏、截图、遮挡与失败重放 |
| [11. M9–M10 AI 工作流与版本](docs/08-m9-m10-agent-release.md) | 任务路由、MCP、验收报告、本地分层发布与回滚 |
| [12. 横竖屏模板与 Web 运行时](docs/09-web-starter.md) | 根视图启动、屏幕适配、类型检查、槽位诊断与浏览器测试 |
| [13. 连续闯关与自动验收](docs/10-rounds.md) | 测试适配器、引导、回执校验、截图、报告和失败定位 |
| [14. Creator 2.4 工程迁移](docs/11-creator2-migration.md) | 脚本、场景、预制件、资源与本地验收 |
| [15. AI 开发与验收](docs/12-game-agent.md) | 知识、规则、技能、工作流、四款游戏的项目配置和复跑命令 |
| [16. GameBox 总体架构设计](docs/13-gamebox-architecture.md) | 十项决策、双构建、会话清理、存档恢复、上架与独立里程碑 |
| [17. GameBox M0 共享引擎与动态 Bundle 验证](docs/14-gamebox-m0.md) | 2.4.15 加载链、CLI 编译边界、本机复验步骤和限制 |
| [18. GameBox M1 · Bundle Builder](docs/15-gamebox-m1.md) | 双目标命令、描述文件、运行时接入、原生分包和两款游戏的交叉验收 |
| [19. GameBox M2–M9 · 玩趣岛](docs/16-gamebox-runtime.md) | 共享运行时、游客存档、五游戏接入、本机版本管理、回归与 AI 工作流 |

在仓库根目录使用 Node.js 运行探针，无需安装第三方依赖。

```sh
node engine/cocos-cli-2.0/research/m0-probe.cjs
```

输出中的 `build` 给出原快照的构建条件，`simulated` 给出带替身的控制流记录。原快照仍缺少 [renderer/enums.js](../2.4.15engine/cocos2d/renderer/enums.js#L3) 需要的类型映射。M0 在独立副本中补齐，保留原快照供研究。
