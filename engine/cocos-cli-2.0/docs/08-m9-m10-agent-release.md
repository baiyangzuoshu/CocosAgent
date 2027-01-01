# M9–M10 · AI 工作流与分层更新

[总体架构](01-architecture.md) · [运行时和模拟](06-m3-m6-runtime-gameplay.md) · [交互验收](07-m7-m8-playtest.md)

以下命令从 CLI 根目录执行。只对可信工程开放 MCP 或执行工程脚本。当前是本机 Web 技术试验，未获得通用开发工具与分发的专项授权。`publish` 只切换本地版本，没有上传能力。

## M9 · 同一任务的两个入口

```powershell
$game = '.local/game'
.\cocos.cmd agent context --task merge --project $game
.\cocos.cmd agent verify --task merge --project $game --json
.\cocos.cmd agent verify --task wallet --project $game --json
.\cocos.cmd mcp --project $game
```

最后一条是 stdio 服务。MCP 客户端将 `node` 设为启动程序，参数依次填写 `tools/cli.cjs` 的绝对路径、`mcp`、`--project`、游戏绝对路径。服务从标准输入逐行接收 JSON-RPC 2.0，标准输出只写协议消息。客户端断开时关闭开发预览。

[命令定义](../tools/commands.cjs) 管理操作与输入模式。[MCP](../tools/mcp.cjs) 和 [CLI](../tools/cli.cjs) 均调用 [execute](../tools/core.cjs)。MCP 消息依次为 `initialize`、`notifications/initialized`、`tools/list` 与 `tools/call`。一次工具调用的参数如下。

```json
{
  "name": "cocos_agent_verify",
  "arguments": { "task": "merge", "renderer": "canvas" }
}
```

响应带 `structuredContent` 与等价文本。`cocos_agent_context` 读取任务资料，`cocos_simulate` 接受 `input`，`cocos_test` 需要指定 `case`，`cocos_dev` 和 `cocos_dev_stop` 管理预览。工具锁定启动时选择的工程，不接受会话内改写 project 或 engine。长操作支持取消通知，模拟线程、会话和下载在取消点退出。编译的同步阶段完成后才可响应。MCP 不安装系统 Hook，不修改用户配置。

| 项目入口 | 工作方式 |
| --- | --- |
| [AGENTS.md](../templates/star-tide/AGENTS.md) | 任务名路由到 merge 或 wallet |
| [Knowledge](../templates/star-tide/.agents/knowledge/merge.md) | 说明规则、输入路径和状态归属 |
| [Rule](../templates/star-tide/.agents/rules/game.md) | 声明玩法、资源和正式包约束，关键检查在构建器中也执行 |
| [Skill](../templates/star-tide/.agents/skills/star-merge/SKILL.md) | 按任务给出修改入口与验证步骤 |
| [Hook](../templates/star-tide/.agents/hooks/workflow.json) | 由 [工具服务](../tools/workflow.cjs) 在开始时路由，操作前核对工程，操作后核对报告，交付时核验产物摘要 |

`agent context` 只读取所选任务三个资料正文。`agent verify` 还按路由执行规则模拟（若配置）、带对照的浏览器用例与正式构建，生成 `.cocos/accept-*/acceptance.json`。本地 Hook 只允许声明式动作。校验依据是实际报告与文件摘要。[双通道测试](../tests/m9.cjs) 比较独立进程的上下文、模拟、场景、资源、构建和交付结果，并检查预览关闭、模块脚手架、项目范围和非法动作。

本节的 CLI 与 MCP 双通道适用于 JSON 用例。新建及迁移工程的脚本任务通过本机 CLI 验收，详见 [AI 开发与验收](12-game-agent.md)。

## M10 · 本机分层版本

在同一份工程上指定模块、目标与不可复写的版本号。以下两次构建之间可以修改合成视图、图片或配置，保留旧版本以供回滚。

```powershell
$target = @('--project', '.local/game', '--module', 'merge', '--platform', 'web')
.\cocos.cmd module build @target --tag 1.0.0
.\cocos.cmd module publish @target --tag 1.0.0
.\cocos.cmd module build @target --tag 1.1.0
.\cocos.cmd module diff @target --from 1.0.0 --tag 1.1.0
.\cocos.cmd module publish @target --tag 1.1.0
.\cocos.cmd module serve @target --port 0
```

打开服务返回的本机地址。Ctrl+C 停止后，执行 `.\cocos.cmd module rollback @target --tag 1.0.0`。也可以保留当前页，在另一个终端用同一组参数回滚，再从服务根地址打开新页面。已固定版本的地址会继续读取自己的文件。

[分层构建](../tools/package.cjs) 使用 Rollup 的 ES 模块输出保留模块文件边界，按文件内容计算版本。普通 `build web` 仍生成单文件和静态目录，不改变活动指针。

| 层 | 内容 | 生效方式 |
| --- | --- | --- |
| base | 引擎、许可证、框架、启动器、公共代码和本次目标外的脚本 | 基础摘要变化时拒绝热更新 |
| business | 指定模块目录下的业务脚本和规则 | Web 可随新会话更新。小游戏、Native 采用本地保守策略，安装基线后禁止增量换脚本 |
| assets | 图片、图集、逻辑索引 | 固定到构建时的本地副本，远程镜像也按同一份摘要封装 |
| config | game.config.ts 中的静态数据 | 生成 JSON，检查模式版本与字段。表达式不会以远程脚本方式运行 |

[发布服务](../tools/release.cjs) 在 `.cocos/releases/<模块>/<平台>/` 管理本地源站对象、固定清单、缓存与 `active.json`。清单记录工具、引擎、模块版本、API 范围、配置模式、层依赖、文件依赖、摘要与字节数。发布过程如下。

1. 以本地构建清单为可信依据，启动临时回环 HTTP 服务，拒绝其他来源、重定向和清单摘要不一致。
2. 校验兼容性、依赖、脚本策略和空间。只把缺少的对象下载进暂存区，按长度和 SHA-256 核对。
3. 校验完整集合和配置、资源引用，最后通过同目录重命名切换活动指针。失败保留原指针。历史版本继续保留，当前未做缓存淘汰。
4. 服务根地址重定向到清单摘要目录。旧页面始终按旧路径加载，下一次从根地址启动时使用新版本。回滚只接受已完整安装的版本，源站不可用时也可执行。

[故障注入](../tests/m10.cjs) 实测中断第二个对象的 HTTP 响应、伪造清单与内容、模拟空间不足、API 和模式不兼容、依赖缺失、基础包变化，以及离线回滚。浏览器核对版本路径、标题、资源索引、旧页面点击和回滚后的画面。测试中的第二版替换星星图片、合成标题及游戏配置。传输统计只计算对象正文，清单和 HTTP 开销另计。

**边界**　源站、下载器和安装缓存都在开发机。可信清单来自本地构建，未实现公网签名分发、跨设备安装或持久化存档迁移。小游戏与 Native 仅模拟交付限制，未生成对应平台的可执行程序。首次基线之后若需引擎或框架变化，应重建完整主包，当前实验不会覆盖已经安装的基础层。
