# 动物城本地 Skynet 服务

## 启动

在游戏工程根目录双击 [play.cmd](../play.cmd)。已有 Web 构建时，也可以在该目录执行 `python -B server/run.py`，等控制台显示 `MERGE_SKYNET_READY` 后打开 [本机登录页](http://127.0.0.1:19837/)。前台运行时按 Ctrl+C 停止。双击启动时会复用已运行的试玩服务。[stop-preview.cmd](../stop-preview.cmd) 仅停止记录在 `.build/preview.pid` 中且路径与本项目程序一致的后台实例。请勿把本地服暴露到外网。

客户端使用 [cocos-cli-2.0](../../../README.md) 打包。Python 启动器检查本地文件、生成协议与配表，再启动原生进程。Web 构建完成后，Skynet 可以直接运行，收发请求和结算都无需 Node 或 Python 代理。

### Windows x64

本机使用 Python 3.12、VS 2022 C++ x64 工具、Windows SDK 和[仓库中的 Skynet](../../../../../skynet/README.md)，内置 Lua 5.5.1。首次启动会从本机源文件编译。构建缓存及生成的 Lua 表在 `.build/`，不会写入上游快照。单独重建并启动可执行以下命令。

```powershell
python -B server/prepare.py --rebuild
Set-Location server
.\.build\skynet.exe config
```

[Windows 构建器](windows/build.py) 将 MSVC 适配限制在构建副本内。它使用仓库的 WinSock、wepoll 和本地线程适配层，以 `NOUSE_JEMALLOC` 构建单节点需要的模块。Windows 随机数和文件替换由 [platform.c](windows/platform.c) 提供。更换 Skynet 快照、工具链或修改原生构建条件后请重建。服务依赖游戏工程和 Skynet 在当前工作区中的相对位置。

### Linux

[config.linux](config.linux) 使用 Skynet 通常的 `cservice` 和 `luaclib` 目录。需先在同一相对布局准备已编译的原生 Linux Skynet 和 Web 构建，再从游戏工程根目录运行 `python3 -B server/run.py`。本次只在 Windows x64 验证过运行时。

## 服务职责

- [merge_main](service/merge_main.lua) 直接监听 `127.0.0.1:19837`，用 Skynet 的 HTTP 和 WebSocket 库提供 Web 静态文件、`POST /koigame/merge/*` 和 `/ws`。静态路径只允许当前 Web 清单中的文件。请求须匹配本机 Host，业务请求须匹配 Origin。没有对外部服务的转发或管理入口。
- [merge_player](service/merge_player.lua) 为每个玩家启动一个独立服务。HTTP 登录发出新令牌，WebSocket 登录绑定当前连接。旧令牌和已被替代的连接无法继续修改状态。每个服务处理一次变更时先复制快照，在副本上校验、结算和编码，再提交存档，成功后才将状态推送交给网关。
- [HTTP 路由](lib/http_api.lua) 负责棋盘快照、体力、倍率、仓库、引导和主线建设。[游戏规则](lib/game.lua) 负责合成、解锁邻格、产出、移动、订单、收取道具、仓库存取、出售与撤销、建筑和经验奖励。登录返回已完成的触发引导，客户端计算还需要展示的提示。暂存区从最近获得的奖励开始领取。
- [产物规则](lib/drops.lua) 使用配表权重、倍率、幸运保底及订单需求。整箱固定数量的礼物盒和体力箱按实例打乱产出顺序，重启后根据剩余次数继续。初始订单读取原配表，普通补单按已开放产物、难度和能量选择。掉落优先级、自动生成器、订单动态调节、活动订单及长线订单仍与原服务有差异。
- [准备脚本](prepare.py) 从 [客户端协议](../src/game/Scripts/ServerProxy/Protocol.ts) 提取 151 个消息定义，并核对字段名称。定义数量涵盖客户端所有消息，服务器实际支持的操作以路由表为准。[二进制编解码](lib/protobuf.lua) 保留两层请求编号、`M` 与 `A` 握手、`Pong` 和 `StatePatch`。同一登录期间缓存最近 128 个成功变更的回包，重试沿用相同序号。重新登录后请求编号重新开始，需重新读取权威状态。
- [本地存储](lib/storage.lua) 将状态写入 `data/` 下的 JSON 文件，先关闭临时文件，再替换已提交的快照。登录凭据不写入 JSON。文件名含本机存档标识，整个目录均应保密，勿提交或发布。磁盘写入同步完成，适用于本地试玩。没有生产数据库、跨机同步、跨登录请求去重或备份恢复保障。

## 会话与边界

可按[接口对照表](../evidence/skynet/routes.md)查找具体的 HTTP 请求或 WebSocket 消息。表中“有本地处理”只表示存在对应的 Lua 处理函数。接口名称来自客户端源码，包含旧入口和别名。

使用临时昵称，浏览器保存 30 天的 HttpOnly、SameSite=Strict Cookie。用同一浏览器和上次昵称重新登录可恢复进度。换昵称、换浏览器、清除或过期 Cookie 都将开始新局，旧档不会通过昵称自动找回。当前同时最多保留 32 个玩家服务，无连接并空闲超过一小时会回收，已提交的进度保留。

[每日任务](lib/daily.lua) 按等级表中的功能 3 开放，当前为 5 级。按北京时间分日并选择周任务组。首周非周一解锁可延长至下一周结束。登录、合成、动物币、订单、好评和水晶消耗可推进单人任务。跨周待领奖励和积分奖励保存在本机。客户端表提供 `need` 和 `need_buff`，此处用它们计算目标值。原服专用的 `sneed` 等字段缺失，数值可能与线上不同。集卡、充值、联机活动相关任务没有对应的外部事件来源，未验证跨周实玩。

商店、礼包列表、每日分享和部分活动仅提供空数据，未接入外部登录、真实交易、广告、好友、排行、运营后台或原 Go 数据库。缺少实现的业务会明确返回错误。地图移动只校验基础范围、区域与建筑相交，未覆盖所有道路和装饰限制。主线遵循 `tbglobal.linetask_max` 的 11011 上限，之后的 9 条重复升级记录不进入任务链。静态核对包含 1011 个任务、489 处建造位置和 8 个区域。未进行全表通关验证。

## 验证

在游戏工程根目录执行。下列脚本独占本机端口，先停止已有试玩服务。每次测试使用 `.cocos/` 下独立的临时存档，不读取 `server/data/`。

```powershell
python -B server/prepare.py
$env:CREATOR_SERVER_ENV = 'local'
$env:CREATOR_ALLOW_GAME_ACTIONS = '1'
.\server\.build\lua.exe tests/skynet-items.lua
node tests/skynet-protocol.mjs
node tests/loopback.mjs --tutorial
node tests/loopback.mjs --followup
node tests/verify-build.mjs --construction
```

[协议测试](../tests/skynet-protocol.mjs) 使用客户端的 TypeScript 编解码器核对原生服务。覆盖来源限制、同名账号隔离、分段消息、心跳、无效请求、存档失败、重试、连接替换、地图、仓库、移动和重启。[浏览器测试](../tests/loopback.mjs) 通过正常的鼠标键盘操作检查新手引导。测试只观察原始网络数据，并通过普通查询接口交叉核对。CLI 自带的隔离回归仍然可以独立执行。

[连续订单](../tests/skynet-orders.mjs) 由协议测试调用，核对前五单、三次建造、礼物盒解锁、免费加速和完整奖励数量。[Lua 道具用例](../tests/skynet-items.lua) 使用独立内存对象核对剪刀、万能宝石、两种挑选箱、沙漏、加速计价和幸运保底。道具用例没有使用真实玩家存档，也未在浏览器逐项操作这些道具。可查看[协议记录](../evidence/skynet/protocol.json)和[浏览器记录](../evidence/skynet/tutorial.json)。
