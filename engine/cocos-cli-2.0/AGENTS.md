# cocos-cli-2.0 开发入口

- 运行命令前确认当前目录是 CLI 根，先看 [README](README.md) 与 [AI 开发与验收](docs/12-game-agent.md)。本机基线为 Cocos 2.4.15 Web。修改游戏时先读游戏的 AGENTS.md 和 .agents/rules，再用 `node tools/cli.cjs agent list --project <游戏>` 选择任务。
- 迁移从 `node tools/cli.cjs agent context --task migrate` 开始。只读源项目，输出到独立新目录。开发与验收优先读取 `agent context --project <游戏> --task <任务>`，按工作流运行 `agent verify`。
- 共享能力放在 tools，玩法与回执适配放在项目 tests。通用资料在 [tools/game-agent](tools/game-agent)，工作流从 [agent-kit.cjs](tools/agent-kit.cjs) 生成。保留项目定制，修改后检查生成工程和已有项目。
- 默认使用隔离浏览器与本地回包。仅在已授权范围内联调，避免记录账号、令牌或原始响应。交付列出运行方式、报告、限制以及尚未验证的部分。

## GameBox 任务

先读[总体架构设计](docs/13-gamebox-architecture.md)的十项决策与对应阶段，再读[共享引擎 M0 验证](docs/14-gamebox-m0.md)和涉及游戏的开发入口。双构建按 [M1 Bundle Builder](docs/15-gamebox-m1.md) 核对工程、清单和宿主接口。改动编译目标后跑 `npm run test:bundle --offline`，涉及两款示例的交付验证要用 `--dist` 读取实际产物。GameBox M0–M9 与 CLI 原里程碑分开编号。按实测结果区分规划接口、研究适配和已提供的 CLI 命令。

正式大厅、SDK、版本与验收按 [M2–M9 操作手册](docs/16-gamebox-runtime.md) 进行。先运行 `agent context --project <目录> --task gamebox`。子游戏双构建用 `agent verify --project <目录> --task gamebox`。安装只接受可信工程。`box test` 覆盖已安装版本的挂载与离场，游戏行为需另跑 `tests/gamebox-games.mjs` 和独立版原有回归。不要把游客测试当成真实账号联调。
