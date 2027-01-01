# 动物城 · cocos-cli-2.0 与 Skynet 本机版

客户端从 `F:\merge-client-new\mergeClient` 的 Cocos Creator 2.4.15 源码和资源迁移而来。[merge 场景](src/views/merge.tsx) 加载[原入口脚本](src/game/Scripts/merge.ts)。[原生 Skynet](server/README.md) 用 Lua 处理登录、棋盘结算、建造和存档，直接提供 HTTP、WebSocket 与 Web 文件。这个独立工程只连接本机。

## 本机试玩

1. Windows 下双击 [play.cmd](play.cmd)。首次缺少 Web 构建时会调用仓库中的 CLI，缺少原生程序时会根据本机源码编译。已有后台预览时会复用服务。前台启动后请保留命令窗口。
2. 打开[默认 WebGL 版](http://127.0.0.1:19837/)或 [Canvas 版](http://127.0.0.1:19837/?renderer=canvas)。保持“本地服”，输入临时昵称，点击“登录”。无需真实账号。
3. 跟随手指合成简易餐车，确认升级。地图提示出现后点击画面回棋盘。点两次餐车，合并至煎饼果子，点击订单的“完成”。首单后应有 98 点体力、2 枚动物币。
4. 点击熊猫订单的商品图标，看完详情后关闭。继续按手指提示生产、合并、交付 8 级速食拉面。此时动物币为 34。点击左上角主线任务，回到地图确认建造遮阳伞桌椅，剩下 8 枚动物币。
5. 回棋盘完成第三单后有 16 枚动物币。建造流水荷花池，领完升级奖励回到棋盘。左上角的暂存区有 4 个奖励，先领餐车，继续合成暖心餐车和水果，再领取礼物盒并解锁。
6. 前台服务按 Ctrl+C 停止。若使用后台预览，请先退出游戏，再双击 [stop-preview.cmd](stop-preview.cmd)。进度写在 `server/data/`，同一浏览器用上次昵称重新登录可在服务重启后续玩。更换昵称、换浏览器或清除 Cookie 会开新档。Cookie 有效期为 30 天，勿分享存档目录。

`dist/web/standalone.html` 可断网查看登录界面。游戏结算需要 Skynet 服务。运行环境与后台数据约定见[服务端说明](server/README.md)。

## 构建与复验

从本目录执行。当前环境有 Node 24.15.0、TypeScript 6.0.3、Rollup 4.60.2、Playwright 1.65.2、Chromium、Python 3.12、VS 2022 x64 C++ 工具和 Windows SDK。工具路径配置在 `../../.local/toolchain.json`。若迁移到另一台机器，需准备同一目录结构、CLI、引擎快照及 Skynet 源码。

```powershell
node ..\..\tools\cli.cjs doctor --project .
node ..\..\tools\cli.cjs asset analyze --project .
node ..\..\tools\cli.cjs scene validate --project .
node ..\..\tools\cli.cjs build web --project .
python -B server/run.py --open
```

修改客户端后需要重新构建。仅修改 Lua 时重启服务即可。Python 启动器会检查文件并生成表。原生测试独占端口 19837，先停止试玩服务。各测试使用独立临时存档。

```powershell
python -B server/prepare.py
$env:CREATOR_SERVER_ENV = 'local'
$env:CREATOR_ALLOW_GAME_ACTIONS = '1'
.\server\.build\lua.exe tests/skynet-items.lua
node tests/skynet-protocol.mjs
node tests/loopback.mjs --tutorial
node tests/loopback.mjs --followup
node tests/verify-build.mjs --construction
node port/audit.cjs F:\merge-client-new\mergeClient
```

CLI 隔离测试可在试玩期间执行。它使用临时端口和 Playwright 进程内的协议应答。CLI 会话事件 `stage/play`、`stage/result` 分别对应客户端的 `stage/enter`、`ws/MenuReward`。原始请求路径在报告的 `routes` 中。

```powershell
$env:CREATOR_SERVER_ENV = 'local'
$env:CREATOR_ALLOW_GAME_ACTIONS = '1'
node ..\..\tools\cli.cjs agent verify --project . --task migrate
node ..\..\tools\cli.cjs agent verify --project . --task session
node tests/verify-build.mjs --isolated --construction
```

## 验证资料

- [原生三模式报告](evidence/serial/report.json) 对应清单 SHA-256 前缀 `73fef86d69b6`。离线模式检查登录页，475 × 844 的 Canvas 和 WebGL 页面均连接 Skynet 登录、完成首单并逐个实例化 451 个预制件。Canvas 还操作了第二单和首次主线建造。可查看[棋盘](evidence/serial/webgl-board.png)、[餐车升级](evidence/serial/webgl-upgrade.png)、[城市地图](evidence/serial/webgl-town.png)、[首单交付](evidence/serial/webgl-reward.png)和[建造完成](evidence/serial/canvas-completed.png)。
- [浏览器引导与重启报告](evidence/skynet/tutorial.json) 使用 1280 × 860 的 Chromium 和鼠标键盘事件。核对第 1–24 步、第三单、两次建造、升至 2 级和重启后重登。可查看[第三单](evidence/skynet/third.png)、[荷花池](evidence/skynet/build-22.png)、[升级](evidence/skynet/level.png)和[回到棋盘](evidence/skynet/return-board.png)。
- `--followup` 在上述流程中增加 [领取餐车](evidence/skynet/guide-31-0.png)、[触发餐车升级](evidence/skynet/upgrade-41.png)、[查看城镇变化](evidence/skynet/town-41.png)、[合成蓝莓](evidence/skynet/guide-34-0.png)和[免费开启礼物盒](evidence/skynet/guide-37-0.png)。共收到 52 个连续的状态推送，完成 31–37 及 41 号触发引导。随后[重启并重登](evidence/skynet/restored.png)，逐项核对 53 枚棋子的实例、类别和坐标，以及 9 座建筑、主线任务、订单、水晶、动物币和待领数量。
- [原生协议报告](evidence/skynet/protocol.json) 使用客户端 TypeScript 编解码器。独立玩家从新局完成前五单、建造第三座建筑并进入任务 10004。连续核对 115 次状态推送，包括 31–37 号触发引导、礼物盒解锁、免费加速、两箱 12 件奖励。另测同名隔离、无效请求、存档替换失败、重试去重、仓库、出售撤销和地图移动。
- [规则检查](evidence/skynet/rules.txt) 涵盖道具、每日任务和主线表。按原版上限 11011 核对了 1011 条主线任务、489 处建造位置以及 8 个区域的先后关系。只做了配置和规则检查，未从新账号逐一通关这些任务。
- [CLI 迁移及会话检查](evidence/verification.json) 与原生验收使用相同的 Web 构建。2 个场景和 451 个预制件共 7246 个节点、6995 个组件，结构检查另计两个场景容器。[历史双页复测](evidence/cli-reruns.json)曾出现加载超时和过期云雾回调，已增加对象存活和加载版本检查。高负载下仍有间歇性超时风险。旧版的 [HTTP 回环记录](evidence/loopback-three-modes.json)和[早期建造报告](evidence/construction.json)仅用于历史对照。
- `node port/evidence.cjs` 整理匹配当前 Web 清单的 CLI 检查。原生逐页、浏览器和协议复验分别使用 `node port/evidence.cjs serial-目录后缀` 与 `node port/evidence.cjs --skynet local-目录后缀 sky-data-目录后缀-protocol.json`。参数使用每次测试输出的实际目录名或文件名。
- 静态核对覆盖 4599 个来源文件，其中 3897 个字节一致、453 个转换视图、236 个转换动画、12 处脚本适配，另有一份历史测试说明。静态核对不代表每个界面都做了交互验收。

## 文件与迁移边界

[接口对照表](evidence/skynet/routes.md) 按原客户端的请求名称统计，40 项有本地处理逻辑，13 项为固定或空响应，83 项未实现。含历史入口、别名与管理接口，不能用接口数量推算游戏完成度。运行 `node port/routes.cjs` 可重新生成。

- [inventory.json](inventory.json) 记录视图、脚本和资源计数。[port/origin.json](port/origin.json) 记录来源文件摘要和 UUID。源工程的 `tests/TEST_PLAN.md` 为历史测试说明，未作为运行资源加载。
- [port/import.cjs](port/import.cjs) 在 CLI 根目录运行。它在临时目录整理原目录中大小写不一致的元数据、默认贴图、图集子帧、字体和动画，再调用原版 `migrate creator2`。它用于生成新目录的迁移基线。当前工程还包含后续的 Web 适配和本地试玩代码，请保留本工程。转换图集和字体用的原件见 [port/original](port/original/)。
- [src/bundle.ts](src/bundle.ts) 和 [src/launch.ts](src/launch.ts) 通过 CLI 资源目录、TSX 和分包接口按需加载资源。项目内缓存会保留已加载纹理，长时间游玩的峰值内存尚未验证。[port/effects.cjs](port/effects.cjs) 从原始效果生成 WebGL 着色器。
- 试玩走 [Skynet 入口](server/service/merge_main.lua)和[玩家服务](server/service/merge_player.lua)。[tests/serve.mjs](tests/serve.mjs) 仅兼容旧启动命令，[tests/local-session.mjs](tests/local-session.mjs) 仅供 CLI 隔离测试，两者都不在 Web 发布包内。
- Skynet 实现了核心单人循环。常规补单、掉落优先级、地图摆放限制和长期经济仍与原版有差异。商店、礼包、分享和部分活动只返回空数据。未接入真实账号、广告、支付、好友、排名、运营后台或原 Go 服务。原项目及其数据保持原样。未全量通关或验证运营活动。
- WebGL 保留主地图天气与云雾材质。Canvas 以透明度过渡显示烘焙云纹理，拖尾按轨迹分段绘制，关闭天气滤镜。富文本使用 Web 字体。不同后端的遮罩、字号、描边和特效可能有差异。未逐屏比对原版像素，未做真机或全活动验收。
