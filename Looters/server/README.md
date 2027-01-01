# Looters 联机服

原生 Skynet 负责 HTTP、账号、存档和战斗结算，使用系统 SQLite。当前运行在 Windows x64 的 [本机试玩端口 7589](http://127.0.0.1:7589/)。[健康检查](http://127.0.0.1:7589/health) 对应服务版本 2、战斗规则 4。服务端和运营台均绑定回环地址。Linux 构建、TLS 和实体设备仍待目标环境验收。

## 本机运行

- 本次试玩使用 [start-staging.cmd](../start-staging.cmd)，指定 7589 和 data/staging.sqlite。它按 CLI 清单逐文件检查并在 dist/realms 下固定当前构建。启动前需已有 Web 构建、Python 3 和本机 C++ 工具链或已编译模块。进程已启动时直接打开页面。
- [start.cmd](../start.cmd) 默认使用 7588 和 data/world.sqlite。这个端口目前仍由旧 Lua 服务占用，静态目录又与开发构建共享，避免在旧入口操作当前版本。不要让两份 Skynet 实例同时写同一数据库。迁移前先备份，确认停服窗口后再切换。未迁移原玩家数据。
- 注册时给村庄命名。登录后同一账号的旧会话失效。令牌只在当前标签页 sessionStorage 中保留，服务端会话有效期 24 小时，重启后需重新登录。勿在本地 HTTP 试玩中复用真实密码。离线村庄独立保存。
- 部落菜单可加入部落、添加好友、发信和聊天。成员可请求最多 5 个空营位的野蛮人，捐兵时扣除捐赠方兵力。首领退出后按捐赠量挑选继任者。

## 结算和存档

匹配选择接近当前奖杯且未受保护的对手，并锁定 15 分钟。普通搜索按大厅等级扣金币，复仇不收搜索费。普通匹配且还没投兵时，可以在战前点「查找」更换对手。找到新对手后才扣下一次费用，一级大厅为 10 金币。释放原锁、锁定新目标、扣费和更新快照在同一事务完成。没有其他对手时仍保留原目标，不额外扣费。复仇或已下达投兵指令的战斗不能换人。投兵解除自己的护盾。战斗超过锁定期限只保留消耗与进攻日志。有效结算在同一事务修改攻防双方。每个方向保留最近 25 份战报。

- 奖杯参考原 Java BattleManagerImpl，K 为 32，双方分差除以 400 时向零截断。胜利按星数比例计算，防守变动考虑历史最高分，余额不低于零。同分三星增加 16 杯。摧毁率达到 40% 时防守获得 12 小时护盾，达到 90% 时为 16 小时。
- 战斗开始按建筑记录库存和未收取的产量。原 Java 大厅可掠夺 100%，生产建筑和仓库取 bw_hall_builds_relation 对应比例，现有表 1 至 8 级均为 50%，第 9 级沿用第 8 级。新版将合并库存按各建筑容量分摊，生产按秒累计并截到上限。按每栋建筑血量损失四舍五入，结算再检查防守方剩余量，进攻方按空余容量入库。战役及离线前哨没有分仓记录，按对应资源建筑数分配关卡余量。
- 商店资源包按 globals.csv 的六档价格做整数折算。规避旧 C++ 大数乘法的有符号整数溢出。新手任务、成就和补偿由服务端核验，支持原有本机存档的字段迁移。无真实支付和充值通路。

在 CocosAgent 根目录单独构建，更新前端后再次运行 Web 构建。重新编译 Windows 二进制前先关闭这个游戏的服务进程。

```powershell
Set-Location -LiteralPath .\engine\cocos-cli-2.0
node tools/cli.cjs build web --project ../../Looters
Set-Location -LiteralPath ..\..\Looters\server
python windows/build.py
New-Item -ItemType Directory -Force -Path data
.\.build\skynet.exe config
```

可在启动前用 `$env:LOOTERS_PORT='7589'` 临时更改端口。启动命令以本目录为工作目录，此时 `LOOTERS_DB` 可以指定另一份数据库。不要用多个 Skynet 进程同时运行同一份数据库。前台服务用 Ctrl+C 停止。以后台方式运行时，使用任务管理器按可执行文件路径识别并停止本工程的进程，避免干扰其他项目。

[Windows 构建脚本](windows/build.py) 根据仓库 [Skynet 源码](../../skynet/README.md) 编译 Lua 5.5.1、Skynet C 核心、snlua、logger、harbor、序列化和套接字模块。MSVC 的线程、变长数组及 wepoll 适配在 windows 和 .build 中完成，不修改原目录。该构建只包含本项目需要的单节点模块。Linux 提供 [独立构建脚本](build-linux.sh)，需要 gcc、make、SQLite 和 OpenSSL 开发头文件。可在本目录执行 `sh build-linux.sh`，然后运行 `.build/skynet/skynet config`。Linux 路径尚未实测。构建后可从解包目录运行 [隔离自检](deploy/smoke.py)，用随机端口、临时空库验证双账号、首战和重启。

## 运行与数据

| 职责 | 源码 | 关键行为 |
| --- | --- | --- |
| HTTP 入口 | [looters.lua](service/looters.lua) | 只向本机提供游戏静态文件、GET /health 和 POST /api/game。检查 Host、Origin 与 JSON 格式 |
| 账号、会话与存档 | [realm.lua](service/realm.lua) | 玩家状态由单个服务管理。客户端发送操作与版本号，服务端重新计算并通过 SQLite 事务落盘 |
| 身份验证 | [passwords.lua](service/passwords.lua) 和 [storage.c](storage.c) | 使用系统随机数、独立盐和 PBKDF2-HMAC-SHA256 600000 轮。派生密码时不持有村庄事务 |
| 建造与经济 | [village.lua](lualib/village.lua) | 读取导入配置 public/game.json，校验格子、工人、造价、时间、人口、奖励、训练和研究。读档按服务器时钟推进 |
| 战斗复算 | [arbiter.lua](service/arbiter.lua) 和 [combat.lua](lualib/combat.lua) | 独立 Skynet 服务按 20 Hz 重放投兵指令。校验历史前缀、剩余兵力、坐标、禁投区和结束帧。结算不采用客户端提交的星数、资源或奖杯 |
| 匹配与结算 | [raids.lua](lualib/raids.lua) | 战役进度、匹配、快照、目标锁、战报、护盾和复仇。双方变动在同一个事务内提交 |
| 社交 | [social.lua](lualib/social.lua) | 好友、信件、排名、部落、求援与捐兵、世界和部落消息。社交页面约 3.5 秒轮询一次 |
| 浏览器 | [online.ts](../src/online.ts) 和 [social.ts](../src/social.ts) | 登录、会话恢复、掉线同步、战斗进度、社交交互。单文件和普通 CLI 预览不启用联机请求 |

默认数据库为 `data/world.sqlite`，使用 WAL 和事务。程序不会加载旧服账号、旧服连接参数或玩家 SQL。数据库和生成物均已忽略。测试每次分配独立端口和 .cocos 下的临时库。服务重启后再登录，恢复至服务器最近确认的进度。战斗投兵变化或每 100 帧保存一次，未收到回执时先重新同步，未提交的最后几秒可能需要重做。

本目录的 [维护工具](world.py) 可以只读检查数据库或备份。状态输出不包含登录名、验证值、令牌和消息正文。备份含账号及游戏数据，保存在数据库旁的 backups 目录，请妥善保管。

```powershell
python world.py status
python world.py player --id 1
python world.py backup
```

## 运营管理

运行 [ops-staging.cmd](../ops-staging.cmd) 后，在这台电脑上打开 [运营台](http://127.0.0.1:7590/)。启动窗口会显示本次随机管理口令。关闭该窗口即停止运营服务。此入口只操作试玩数据库。后台默认不常驻，游戏服务不提供管理页面。

- [ops.py](ops.py) 和 [控制台](ops.html) 处理状态、按玩家编号分页、备份、单人补偿和最近 20 条审计记录。管理口令独立于玩家账号，校验 Host、Origin 和令牌。工单号唯一，每单 1 至 500 宝石，目标玩家在信封中领取。已领取工单不能重复到账。
- 其他数据库需要明确指定 `--db` 和独立的 LOOTERS_ADMIN_KEY。当前使用本机管理员口令，操作人代号用于审计显示，尚无多人分权。生产端不要转发 7590。
- [Linux 部署及回滚](deploy/README.md) 附带 systemd 服务、每日备份定时器和 TLS 反代模板。打包时检查来源和摘要，排除私有数据。当前为单节点、单存档写入服务、两个密码工作服务和一个复算服务，未做高可用和真实公网压测。

## 本机验收

从仓库根目录执行。下列用例单独分配回环端口、测试账号和临时数据库。只在试验路径内验证恢复，不覆盖已有存档。

```powershell
node Looters/tests/skynet.cjs
node Looters/tests/skynet-raids.cjs
node Looters/tests/parity.cjs
node Looters/tests/growth.cjs
node Looters/tests/tutorial-web.mjs
node Looters/tests/skynet-web.mjs canvas
node Looters/tests/skynet-web.mjs webgl
node Looters/tests/skynet-pvp.mjs
node Looters/tests/skynet-pvp.mjs touch
node Looters/tests/operations.cjs
node Looters/tests/ops-web.mjs
python -B Looters/server/deploy/freeze.py
node Looters/tests/deployment.cjs
node Looters/tests/load.cjs 48 60
Set-Location -LiteralPath .\engine\cocos-cli-2.0
node tools/cli.cjs agent verify --project ../../Looters --task session
```

[验收记录](../ACCEPTANCE.md) 包含当前实测数据和未覆盖部分。
