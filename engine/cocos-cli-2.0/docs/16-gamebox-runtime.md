# GameBox M2–M9 · 本机游戏厅与 AI 接入

[总体架构设计](13-gamebox-architecture.md) · [M0 共享引擎](14-gamebox-m0.md) · [M1 双构建](15-gamebox-m1.md)

## 从零启动

在本仓库 `engine/cocos-cli-2.0` 目录执行。准备本地 Cocos 2.4.15 Web 引擎、CLI 依赖和 Chromium，保持已核验的版本与工程配置一致。安装会编译并运行游戏，只选择可信工程。

```powershell
.\cocos.cmd box scan
foreach ($id in 'honey-guard','car','link-up','color-block-jam','happy-life') {
    .\cocos.cmd box install --project "examples/$id"
    if ($LASTEXITCODE) { throw "安装失败 $id" }
}
.\cocos.cmd box list
.\cocos.cmd box dev --port 7460
```

打开终端给出的本机地址。点击卡片进入游戏，点顶部悬浮胶囊的房子图标返回大厅。游戏菜单可暂停、收藏、切换声音、在支持的浏览器全屏或重新进入游戏。重新进入会读取已保存的进度。返回后保留大厅页签、搜索、筛选、滚动位置和焦点。桌面采用左侧导航，手机竖屏采用底部导航，矮屏采用窄侧栏。

浏览器按来源隔离存档。希望沿用游客进度时保留相同浏览器配置、主机与端口。临时验收使用独立上下文，不读写玩家的浏览器配置。关闭预览用 Ctrl+C。

## 阶段与代码

| 阶段 | 实现入口 | 主要责任 |
| --- | --- | --- |
| M2 | [会话](../packages/gamebox-core/runtime.js) · [运行时类型](../packages/runtime/game-context.ts) | 只允许一个前台场景，等待可交互节点，管理进入、取消、多种暂停原因、保存和退出 |
| M3 | [加载器](../packages/gamebox-core/loader.js) · [本机版本库](../tools/box-store.cjs) | 原生 Bundle、脚本注册、同版本内容锁定、活动索引、升级和回滚 |
| M4 | [游客与存档](../packages/gamebox-sdk/services.js) · [菜单](../gamebox/src/main.ts) | 按环境、用户和游戏分区，提供检查点、结算防重、音效和安全区接口 |
| M5 | [TSX 卡片](../gamebox/src/shelf.tsx) · [封面绘制](../gamebox/src/art.ts) · [页面](../gamebox/index.html) | Cocos 卡片和点击，浏览器搜索、键盘入口、菜单与响应式导航 |
| M6 | [独立游戏工程](../examples) | 子游戏保留原有 Web 启动方式，在正式盒子中使用本机游客 |
| M7 | [CLI 路由](../tools/box.cjs) · [宿主编译和服务](../tools/box-host.cjs) | 发现、验收、安装、预览和本地交付 |
| M8 | [多游戏验收](../tools/box-test.mjs) · [实际玩法](../tests/gamebox-games.mjs) | 操作回归、截图、资源收支、场景切换和堆采样 |
| M9 | [项目资料](../tools/game-agent) · [任务路由](../tools/agent-kit.cjs) · [交付检查](../tools/workflow.cjs) | 通过 `agent context` 分发知识、规则和技能，校验两种交付物和浏览器回执 |

## 本机命令和版本

| 命令 | 行为 |
| --- | --- |
| `box scan [--project 目录]` | 默认只检查 `examples` 的直接子目录。也可指定单个工程或一个父目录。重复 ID 或无效描述会失败。扫描不执行游戏代码 |
| `box list [--json]` | 核验已安装的活动版本。JSON 回执还列出已验收的历史版本 |
| `box install --project 目录` | 构建指定分包，校验入口、引擎摘要、导入数据、资源、封面和跨包 UUID，在隔离浏览器里完成实际挂载和退出，再切换活动索引 |
| `box update --project 目录` | 使用新版本替换当前活动版本。已登记的 ID 和版本不能对应另一份内容 |
| `box rollback --id 游戏 --tag 版本` | 重验历史版本摘要并切换。回滚不迁移玩家数据，旧版必须能读取现存存档 |
| `box uninstall --id 游戏` | 移出活动索引，保留本机版本缓存和玩家存档 |
| `box test [--id 游戏] [--rounds 2]` | 在一个浏览器页面做加载失败恢复、进出和残留检查。每轮遍历选中的游戏 |
| `box dev [--port 7460]` | 只监听 `127.0.0.1`。端口 0 随机分配。服务固定启动时读取的版本快照，变更索引后重启才能看到新版 |
| `box build` | 在 `.local/gamebox/releases/<摘要>/` 生成静态宿主、版本目录、`games.json` 与逐文件清单。使用本机 HTTP 根路径运行 |

本机版本库在 `.local/gamebox/`。每个版本按分包清单 SHA-256 单独缓存，成功验收后才原子替换 `registry.json`。分包地址形如 `/games/<清单摘要>/<游戏 ID>`。回滚直接选取已有文件。失败的候选包不会写入活动索引。运行中的游戏继续使用原快照，未自动回收磁盘上的历史版本。

宿主在服务器启动时读取并检查整份目录，浏览器启动时只请求宿主、共享引擎、游戏目录和需要显示的封面。点击游戏卡片后再请求分包。页面在调用引擎之前核对清单、配置和入口摘要。合法的注册函数可驻留，实例与资源随会话释放。内容摘要用于一致性判断，受信任来源仍由本机操作者决定。没有在线下载、外部发布或第三方代码沙箱。

## 工程接入与存档

1. 在现有游戏目录确认 `cocos.json`、`game.json` 和唯一入口。新项目按 [M1](15-gamebox-m1.md) 新建。独立模式使用原来的启动和数据服务。分包复用同一批业务逻辑，统一由宿主启动引擎。使用 `gameContext?.data?.kind === 'local'` 区分本机游客。
2. 用 `gameContext?.lifecycle(...)` 同步登记一次生命周期。通过 `ready` 声明可交互首屏的候选节点路径。初始化失败或用户取消也会清理，清理逻辑要允许场景只构建了一部分。
3. 用 `ctx.url` 解析相对资源路径。订阅、计时器、在途异步任务和独占资源分别交给 `on`、`timeout`、`track`、`own` 或 `defer`。子游戏自建的 DOM、持久节点、全局补丁和私有音频必须有对应的撤销逻辑。禁止游戏自己重新初始化引擎、清空整个缓存或停止其他会话的工作。
4. `ctx.platform` 暴露菜单矩形、安全区、尺寸变化和离场请求。矩形采用浏览器 CSS 像素。游戏画布铺满设备，胶囊浮在画布上方。用 `getMenuButtonRect()` 定位胶囊，用 `getSafeArea()` 排布关键控件。从 `@cocos/runtime/web` 导入的 [`screenInsets()`](../packages/runtime/web/start.ts) 将边距转换为 Cocos 设计单位，计入画布旋转。独立 Web 没有平台安全区时返回 `undefined`。平台按钮的“返回大厅”会离开当前游戏。游戏内“回主页”仍由子游戏处理。
5. 存档用 `ctx.storage`。需要继续对局时，开局生成独立的 `runId` 并写 `checkpoint.save`，在安全操作后或 `exit` 中更新可恢复的业务数据。进入时按当前规则检查关号、数据结构和剩余状态。结算调用 `checkpoint.settle(runId,progress)`，一次提交推进成长、清空检查点和记录已结算 ID。重复提交返回 `false`。`checkpoint.migrate(to,convert)` 可按业务数据版本同步转换成长和当前检查点，保留原局 ID 和结算记录。转换失败不提交快照，重复调用同一版本不再迁移。旧版本需自行判断能否读档。独立游戏原有存档需要自己的迁移策略。

`gb/v1/<环境>/<游客>/<游戏>` 下的一次写入包含当前快照和上一份快照。当前快照结构损坏时可以读取上一份，未知版本拒绝覆盖。整个存储项损坏、浏览器禁用存储或超出配额仍可能导致失败。用户主动返回时若保存失败，宿主保留会话以便重试。跨浏览器、跨站点和跨设备不会自动迁移。浏览器强制关闭只保证最近一次已经提交的快照。多标签页并发合并、服务端权威结算和账号迁移没有纳入本机验证。

## 五款游戏的本机模式

| 工程 | 游客模式 | 操作和验收入口 |
| --- | --- | --- |
| [蜜林守卫](../examples/honey-guard/game.json) | 战役调用原游戏的布防草稿，重新进入从波次边界开始。战斗中的飞行物和动画不续播 | [放置防御、开波、离场与重开](../examples/honey-guard/tests/gamebox.mjs) |
| [谁是菜王](../examples/car/src/platform/local.ts) | 本地生成 24 关的停车场。保存车辆、占用车位、已上车人数和等候顺序。移动中的车按安全位置处理 | [引导发车、结算、跨关与停车](../examples/car/tests/gamebox.mjs) |
| [连连看](../examples/link-up/src/platform/local.ts) | 基于本机 380 份关卡布局配牌，保存牌面、引导和游戏计时 | [两轮连线和剩余牌数](../examples/link-up/tests/gamebox.mjs) |
| [华容道](../examples/color-block-jam/src/platform/local.ts) | 本机收录 11 份布局，从第 4 关对应的布局 31 开始。按原始布局、存活方块、位置和剩余时间恢复 | [红块拖出与重进](../examples/color-block-jam/tests/gamebox.mjs) |
| [王大爷的幸福生活](../examples/happy-life/src/launch.ts) | 原有经营数据按游客分区，重新从安全场景进入村庄 | [跨场景开垦和读档](../examples/happy-life/tests/gamebox.mjs) |

本机游客可以直接进入游戏。原先联网的三个工程提供独立的本地关卡和结算逻辑。它们的测试回包只用于独立版自动化回归。未接入真实排行榜、广告、支付或线上存档。地图数量表示本地供给范围。所有关卡的通关、特殊机关、道具组合、异常退出及旧版存档迁移都需要单独的用例。

## 复跑与故障定位

在 CLI 目录运行。`box test` 读取活动版本，玩法脚本默认检查工程目录里的 `dist/bundle`，加 `--installed` 则从本机版本库读取全部五款示例。若脚本运行前有源码变更，先重新构建，避免测到旧版本。

```powershell
$games = 'honey-guard','car','link-up','color-block-jam','happy-life'
foreach ($id in $games) {
    .\cocos.cmd build bundle --project "examples/$id"
    if ($LASTEXITCODE) { throw "构建失败 $id" }
}
npm run test:bundle --offline
node tests/gamebox-runtime.cjs
node tests/gamebox-loader.cjs
node tests/gamebox-store.cjs
node tests/gamebox-sdk.cjs
node tests/gamebox-agent.cjs
node tests/gamebox-lobby.mjs @games
$env:BOX_CYCLES = '2'
node tests/gamebox-games.mjs @games
# 已安装五款示例后可核对实际交付版本
node tests/gamebox-games.mjs --installed
node tests/gamebox-viewport.mjs
Remove-Item Env:BOX_CYCLES
.\cocos.cmd box test --rounds 2
.\cocos.cmd box build
```

- [运行时测试](../tests/gamebox-runtime.cjs)、[加载器测试](../tests/gamebox-loader.cjs)、[版本库测试](../tests/gamebox-store.cjs)和 [SDK 测试](../tests/gamebox-sdk.cjs) 控制错误、取消、迟到回调和存储异常。隔离测试使用受控依赖，浏览器验证另列。
- [大厅回归](../tests/gamebox-lobby.mjs) 使用桌面、竖屏、矮横屏和长平板四种浏览器视口。截图在 `.local/gamebox-lobby/`。通用的 `box test` 通过本机真实页面执行故障恢复、启动、菜单暂停和返回。`tests/gamebox-games.mjs` 额外调用各工程的玩法适配器。
- [手机适配回归](../tests/gamebox-viewport.mjs) 默认读已安装的示例，加 `--dist` 读取五款示例的 `dist/bundle`，也可单独指定示例 ID。以 Chromium 模拟 Android 浏览器，检查设备边界、渲染视口、等比缩放、场景四边像素及返回大厅。包括触摸横屏车辆、塔防开战和经营游戏切场景。其他游戏可能有纯黑背景，通用 `box test` 只核对几何与安全区。
- 每次盒子验收在 `.local/box-proof-*/` 生成 `report.json`、`report.md` 和截图。失败先看 `failed`、`errors` 和可用的失败截图，再按构建摘要和游戏 ID 找到源包。`scripts` 统计已注册的工厂，允许每个已加载版本常驻一份。`textures/dropped` 统计通过会话接收和归还的纹理引用。引擎对象、监听、计时器和画布还要分别比较离场前后值。
- `heap` 是 Chromium 强制 GC 后的 JS 堆快照。首轮会因工厂、引擎缓存和浏览器预热而增长。短时往返不足以排除慢性泄漏，显存占用和设备内存要另行测量。

## 设备尺寸与子游戏适配

- 设备基准为 **640 × 1334**，横屏为 **1334 × 640**。桌面预览等比显示设备，设备以外显示封面背景。常见竖屏手机在 9∶20 至 9∶16 范围内直接铺满，横屏在 16∶10 至 20∶9 范围内铺满。移动浏览器竖持运行横屏游戏时，由 Cocos 2.4.15 同步旋转画布和输入。
- 保留各包 `game.json` 的设计尺寸。[宿主](../gamebox/src/main.ts) 在进入、窗口变化和游戏内部切场景后，按可用宽高选择固定宽或固定高，完整保留设计区域。离场恢复自动方向和大厅布局。独立 Web 版继续使用工程自己的适配策略。
- 背景需要覆盖扩展区域。固定构图可参考[蜜林守卫](../examples/honey-guard/src/viewport.ts)，分离上下操作栏和中央插画，战场保留原来的路径与塔位。若游戏自己维护滚动区域，重新计算高度时保留玩家进度及当前滚动位置。

## AI 开发工作流

新工程会获得 [Knowledge](../tools/game-agent/knowledge/gamebox.md)、[Rule](../tools/game-agent/rules/gamebox.md) 和 [Skill](../tools/game-agent/skills/cocos2-gamebox/SKILL.md)。旧工程若已接入任务工作流并提供了 `game.json`，CLI 可补充内置的 GameBox 路由。已有同名任务以项目配置为准。

```powershell
.\cocos.cmd agent list --project examples/car
.\cocos.cmd agent context --project examples/car --task gamebox
.\cocos.cmd agent verify --project examples/car --task gamebox
.\cocos.cmd agent verify --project examples/car --task session
node tests/gamebox-agent.cjs
```

`gamebox` 任务检查工程，构建 Web 和 Bundle，加载分包并从大厅进出两次，核对构建摘要、截图和文档摘要。回执位于工程 `.cocos/accept-*/acceptance.json`。四个阶段为 `start`、`before`、`after`、`delivery`。独立版行为回归另跑 `web` 或 `session`。后者会核对登录、开局和结算顺序。验收不修改正在使用的游戏厅版本。

[新工程测试](../tests/gamebox-agent.cjs) 在临时目录创建竖屏游戏，读取三类资料。将设计宽度设为 0 后必须得到指向 `resolution` 的错误，且不出现分包清单。恢复描述后要求两次往返成功，再通过另一个隔离版本库验证安装、清单缺失和用户取消后的恢复。测试不覆盖开发者自己的工程、存档或活动索引。

| 现象 | 先检查 | 处理 |
| --- | --- | --- |
| 扫描看得到，大厅没有卡片 | `box list` 的活动 ID、`enabled`、预览启动时间 | 核对 `box install` 结果，重启本机预览 |
| `BOX_IMMUTABLE` | 对比 `game.json` 版本与已安装的清单摘要 | 提升工程版本后使用 `box update`。不要改动旧缓存 |
| `BOX_INTEGRITY` 或入口不兼容 | 两份引擎摘要、分包目录、`index.js` 与 `config.json` | 从同一版本的源码和工具链重新构建 |
| 进入时没有可操作的场景 | `ready` 指向的实际节点、网络适配、首屏错误和超时 | 确认路径属于游戏场景，本机游客能完成初始化 |
| 返回后卡片点不到或资源增长 | 大厅画布尺寸、CSS 撤销顺序、`run.before` 和 `run.after` | 先撤下游戏样式，再恢复布局。排查未解绑的订阅、计时器、持久节点和资源引用 |
| 恢复时回到初始盘面 | 检查点的关号、局 ID、布局 ID、剩余元素与时间 | 保存逻辑数据。连连看使用牌的行列，华容道从原布局取定义并合并存活方块，避免把初始化网格当成原图 |

## 本机验收记录

### 第 10 版索引 · 640 × 1334 设备适配

五款游戏均为 1.0.1。谁是菜王沿用第 6 版已安装的分包，其他四款更新后保留了旧版本。交付清单摘要为 `7aa13041bee42592e02fbf1101a1db18efb039318eaf457fffe8771161aec3c8`。本机预览、手机适配报告和两轮玩法报告对应同一份清单。

Chromium 159.0.8154.6 使用 SwiftShader 渲染 WebGL。模拟 Android 浏览器依次检查 640 × 1334、390 × 844、375 × 667 和恢复基准尺寸，谁是菜王额外检查 1334 × 640。共 21 次采样，画布与渲染视口均铺满，四条边的非黑像素比例均为 100%（四舍五入到整数）。触摸发车、进入战场、进村后改变窗口尺寸均通过。五款游戏两轮共 10 次进出，归还 7,854 份纹理引用。四款更新的独立游戏均通过 Canvas、WebGL 与离线单文件回归。范围限本地游客、浏览器与本机回包，未验证真机及微信小游戏环境。

### 第 6 版索引 · 首次上架

Windows，CLI 0.12.0，本地 Cocos JS 2.4.15，Chromium 159.0.8154.6，WebGL 使用 SwiftShader。谁是菜王为 1.0.1，其他四款为 1.0.0。引擎、分包和实际报告摘要见[脱敏验收记录](../research/gamebox-runtime/baseline.json)。

首次上架后，谁是菜王在快速开局时出现主页节点已销毁、异步表格回调仍刷新旧控件的问题。1.0.1 把两张首屏表提前到分包准备阶段，并在异步加载后校验节点和会话。使用 `box update` 安装新版本，保留 1.0.0 缓存。重启预览后核对服务索引、五个分包和静态交付摘要。第 6 版索引的交付目录有 8,970 个文件，共 254,731,217 字节。

五个独立工程均通过 Canvas、WebGL 和离线单文件回归。蜜林守卫和王大爷的幸福生活执行 `web`，谁是菜王、连连看和华容道执行 `session`，回执对应各自的 Web 清单。三款联网游戏使用本地回包。

菜王的独立回归在高负载期间多次出现预载和模拟请求超时。其测试通过 `preloadView` 指定登录界面，`serialPages` 让主页面完成实操、核对满载回包并释放渲染上下文后，再打开独立对照页。首屏阶段浏览器只允许本机验收端口，记录请求并检查来源。只在清单出现新资源请求且无浏览器错误时才继续等待。离线用例仍禁止网络请求。游戏本身的 5 秒请求超时未改。最终三种模式在同一次运行中通过，机器负载仍可能影响复跑。

| 游戏 | 第一轮 | 第二轮 |
| --- | --- | --- |
| 蜜林守卫 | 布防后金币从 205 变成 85，迎战第 1 波 | 第 4 个位置仍有植物，余额 85，重新开波 |
| 谁是菜王 | 按引导发出 4 辆车并赢得首关 | 从第 2 关开局，停入 1 辆车，队列剩余 24。单独第三轮确认车位和队列仍在 |
| 连连看 | 按引导消掉第一对，14 张减到 12 张 | 从 12 张继续到 10 张 |
| 华容道 | 布局 31 拖出红块，20 块减到 19 块 | 保留 19 块，红块 300 已移除 |
| 王大爷的幸福生活 | 进入村庄，按引导花费 500，将 1 块田开垦到 3 块 | 重新进入经营场景，保留 3 块田与扣款后的余额 |

同一页面遍历五款游戏两轮，共 10 次进出。每轮只加载所选游戏的主体，退出时搜索结果页保持 8 个节点。共享一个引擎、同一画布和同一 WebGL 上下文。10 次退出后累计 7,854 份纹理引用全部归还。每次返回大厅核对了前后监听、类表、音频、调度器、字体、持久节点、Asset Manager 资源和 Bundle 数量。未捕获页面错误或外部请求。

最终回归直接读取版本库，宿主清单摘要与本机预览和静态交付包一致。故障用例主动制造一次清单 404，再取消一次正在加载的清单，因此运行时计数为 `errors=1` 和 `cancelled=1`，对应的恢复断言均通过。浏览器报告的非预期错误列表为空。两轮结束后 GC 采样分别约为 39.50 和 42.30 MiB。堆增长需要更长时间的连续测试观察。

[M0 研究](14-gamebox-m0.md)和 [M1 百次循环](15-gamebox-m1.md)使用研究宿主。五游戏正式大厅的两轮玩法记录单独计算。没有做 100 次完整通关，也没有验证真机、GPU 显存、生产服务、远程 CDN、小游戏、Native 或发行授权。
