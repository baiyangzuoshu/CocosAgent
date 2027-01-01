# 部落战争本机验收

[打开 Skynet 试玩服](http://127.0.0.1:7589/) · [单文件离线版](dist/web/standalone.html) · [四屏预览](preview.jpg) · [操作说明](README.md) · [部署和回滚](server/deploy/README.md)

构建 `763b78743dbfed4f`，cocos-cli-2.0 和 Creator 2.4.15 Web。原工程为 Cocos2d-x 2.0.3。实际测试环境为 Windows x64、原生 Skynet、Lua 5.5.1、SQLite 和 Chromium 159。所有联机写入测试都使用独立端口和临时库。7589 的静态页面已固定版本，使用独立 staging.sqlite。旧 7588 进程仍运行旧 Lua，并与开发构建共用静态目录。本次没有重启它、迁移或写入 world.sqlite。

## 界面与美术

[可交互的原图集预览](verification/art.html) 可切换兵种等级、方向和动作，暂停后单步检查。页面需要同目录的 art-data.js 和项目 assets 目录。

| 检查 | 结果和核对入口 |
| --- | --- |
| CocosBuilder | [29 份源文件逐项索引](reference/README.md) 列出 403 个节点所属的界面、回调和启用情况。逐份复核源文件与 29 份 CCBI 的摘要。13 份高清布局用于运行，校验了节点父级、回调与图集引用。[单独截取的面板](verification/panels.json) 包含 [商店](verification/shop.jpg)、[设置](verification/settings.jpg)、[战斗选择](verification/choice.jpg) 和 [兵种详情](verification/unit.jpg) |
| 资源与摆放 | [导入报告](import-report.json) 含 3,599 帧、35 个音频条目、139 条建筑等级、43 条角色等级、17 条法术等级、50 张战役地图与 9 份村庄布局。战役有 10,758 个对象。21 种障碍物、地精小屋、三类陷阱和 9 项建筑图从原工程取得 |
| 角色动画 | [素材和战斗断言](tests/restore.cjs) 检查法师、天使、飞龙、皮卡的各级站立、移动、攻击和方向帧。原资源共恢复 81 段动作。法师待机原素材只有一帧 |
| 仍有差异 | 大厅 9 级、农场、谷仓、金矿、金库、加农炮各 11 级，以及法师塔和巨炮各 7 级没有找到单独导出图。八项采用相邻级原图的材质变体。法师塔资源键末尾的 lvl11 对应游戏内 7 级。详见 [逐帧和建筑预览](verification/art.html)。输入框、滚动列表、引导和触屏布局经过适配。尚未与旧客户端逐像素核对或在实体设备听音 |

## 战斗和成长

- [原函数对照](verification/reference.json) 共 7,380 个样本，差异 0。用 [MSVC 编译脚本](tests/reference.py) 读取原 Unit、UnitWorld、CentralLogic、FindRoad、NavGraph 等实现，使用简化引擎值类型、测试单位和真实的 88×88 半格边界。[用例](tests/reference.cjs) 包含 406 组指定目标寻路、406 组自动选敌和路径、6,500 组椭圆范围、55 组生命与资源扣减、13 组定价。对照范围仅限这些函数和输入。完整 Cocos2d-x 客户端、Box2D、全套 AI 状态切换、特效与时序未做逐帧比对。
- 早期测试替身把途中换目标固定为否。改为原 Unit::is_love_target 和原选敌函数后，扩充样本出现 149 处差异。规则 4 修正普通兵对非墙建筑的途中改攻，炸弹人保留原代码第二次查墙坐标 `(index.y+1,index.y)`。第 23 关有墙和炮重叠，验证时用原 MarkGridBuildInfo 按建筑顺序写格子，处理同格覆盖。
- [两端对照](verification/comparison.json) 覆盖 332 场。新规则 166 场和规则 3 的 166 场比较结束帧、摧毁率、星数、两种资源、摧毁建筑和经验，TypeScript 与 Lua 结果一致。规则 3 的用例与预期结果摘要匹配修改前记录。50 个战役和 8 个前哨分别测试 15 名野蛮人和 10 种兵加 4 种法术。额外 50 场用预设 10 条 3 级飞龙模拟，全部三星。没有验证普通账号从新手开始逐关通关 50 关。
- [布局和回放](verification/simulation.json) 核对 58 张地图的单位位置和建筑生命。[专项测试](tests/restore.cjs) 另查 689 个陷阱位置、弹簧 15 人口上限、炸弹延迟、加农炮命中帧、巨炮盲区、防空和隐形电塔。
- [引导浏览器记录](verification/tutorial.json) 实际从 [建造加农炮](verification/tutorial.jpg) 走到 [成就页](verification/achievements.jpg)，13 步、28 段对白、两关三星。防守两名地精后获 5 名法师，后续训练 15 兵、[村庄命名](verification/rename.jpg)、[升级大厅](verification/upgrade.jpg)。对白保留原标识，中文经过整理，可提前建造或训练。
- [成长测试](verification/growth.json) 验证任务推进、重启续档和奖励。[客户端](tests/restore.cjs) 与 [Lua](tests/parity.lua) 使用构造好的达标状态覆盖 15 组 45 档成就和重复领取拒绝。另验证自然清障、加速清障和旧援军标记迁移。

## 联机与运营

[联机实测](verification/skynet.json) · [账号登录](verification/login.jpg) · [部落](verification/clan.jpg) · [查找对手](verification/scout.jpg) · [防守战报](verification/defense.jpg) · [排行榜](verification/ranking.jpg)

- [账号与存档](tests/skynet.cjs) 核对双账号隔离、异端登录踢下线、并发写入冲突、重启登录、收金、建造、训练、取消升级、护盾和宝石兑换。[浏览器联机](tests/skynet-web.mjs) 覆盖 Canvas 与 WebGL 的首关、掉线、回放、聊天、清除浏览器存储后重新登录。
- [攻防与社交](tests/skynet-raids.cjs) 拒绝修改已确认的投兵和重复结算。一级大厅换目标成功扣 10 金币，未找到对手时保留原目标与余额。复仇和已投兵的战斗不能换人。普通进攻和复仇均摧毁 100%，同分三星增加 16 杯，防守方护盾 16 小时。好友、信件、部落聊天、捐兵、首领移交和排名通过。
- [两个独立浏览器会话](tests/skynet-pvp.mjs) 分桌面和触屏两轮操作。触屏视口为 [844×390](verification/phone.jpg) 与 [1024×768](verification/tablet-defense.jpg)，实测进攻、防守日志、复仇及回村训练。仅为 Chromium 模拟设备。
- [数据库及运营测试](verification/operations.json) 覆盖管理口令与来源校验、工单范围、审计、重复补偿拒绝、在线备份和用备份副本在另一个进程恢复登录。[运营台](verification/ops.jpg) 浏览器登录、发单、游戏领取、备份和退出通过。启动用 [ops-staging.cmd](ops-staging.cmd)，管理入口仅监听本机，未做多人分权。
- [经济规则](server/README.md) 说明原 Java 奖杯和掠夺逻辑的适配。新版按建筑容量分摊合并库存，9 级大厅沿用 8 级的掠夺比例。使用本地账号，未接第三方登录、支付或旧服。普通复仇可用，原深度复仇回调为空。

## 48 账号本机压测

[压测程序](tests/load.cjs) 在随机回环端口上并发创建 48 个账号。每个账号运行 60 轮，四次请求中三次同步、一次写入。重启后重新登录，再准备并结算首关。准备阶段每个样本包含多次请求。下表只统计两个完成了所有阶段的进程。

| 轮次 | 混合读写 | 每秒请求 | 读写 P95 | 注册 P95 | 重登 P95 | 结算 P95 | 失败 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [监测一](verification/load-prior.json) | 2,880 | 505.7 | 166.9 ms | 2,836.9 ms | 2,776.4 ms | 187.5 ms | 0 |
| [监测二](verification/load.json) | 2,880 | 521.2 | 122.9 ms | 2,787.8 ms | 2,660.0 ms | 244.3 ms | 0 |

两轮均由独立进程收集退出状态，Node 的退出码均为 0。先前一轮在注册后提前退出，命令退出码为 1，临时库 quick_check 正常，48 条记录都在版本 3。早期受限环境中的并发测试也曾异常结束，其中一次退出码为 -1073740791。未定位到根因，不能据此确定故障来自测试端或服务端。两轮有效数据不代表生产承载能力。上线前仍需目标机器上的持续测试、真实网络、磁盘和登录队列监测。

## 交付包

- [CLI 三项验收和文件摘要](verification/checks.json) 见本次构建。web 和 session 各有 27 张截图，Canvas、WebGL、断网单文件均完成首关、回放和档位切换。session 另用真实本机 Skynet 验证登录和联机操作。开发版 WebGL play 通过 8 步、18 张截图。独立 [单文件测试](tests/standalone.mjs) 的两种渲染器都在断网环境只加载了两次本地 HTML，刷新保留进度。
- 开发版默认 Canvas 的 `agent verify --task play` 在截图时触发 CLI 固定的 20 秒超时，本次报告位于 `.cocos/run-EXXNmL/report.json`。采用相同的 [八次点击](tests/play.json) 在 [禁用 GPU 的独立 Canvas 用例](tests/development.cjs) 复核，画面变化、未点击的对照页面、遮挡不可点击和控制台错误检查均通过。保留原 CLI。
- [部署检查](verification/deployment.json) 在隔离实例模拟反代请求头，检查 57 个文件的 HTTP 内容摘要、域名和 Origin 校验、管理及数据库路径不可访问。[Linux 源码归档](dist/looters-linux-93a65c81fab9c58c.tar.gz) 包含 345 个文件，连续两次生成的 SHA-256 一致，详见 [发布清单](dist/release.json)。归档包含 Web 联机版、原生 Skynet 源码、游戏服务、运维工具及配置模板，排除了玩家库、凭据、备份、日志和 Windows 二进制。
- [解包测试](verification/archive.json) 校验全部文件，再从独立目录加载包内网页、数据、Skynet 脚本和 Lua 游戏代码，仅补入本机已有的 Windows 原生模块。[隔离自检](server/deploy/smoke.py) 验证新库、旧令牌失效、双账号隔离、首战三星、重启后读取同一份战报和 SQLite 完整性。
- 当前没有目标服务器、域名和授权部署通道。尚未实际在 Linux 编译、安装 systemd、启用 Nginx 和 HTTPS、迁移现有玩家库或在两台实体设备联机。详见 [上线步骤](server/deploy/README.md)。

## 本地复核

在仓库根目录运行以下检查。需要已有本机构建工具链。原 C++ 对照另需用 `python -B Looters/tests/reference.py "<提供的源工程目录>"` 生成测试程序。完整浏览器和运营验收命令见 [客户端说明](README.md) 与 [服务端说明](server/README.md)。

```powershell
node Looters/tests/restore.cjs
node Looters/tests/parity.cjs
node Looters/tests/interfaces.mjs
node Looters/tests/growth.cjs
node Looters/tests/tutorial-web.mjs
python -B Looters/server/deploy/freeze.py
node Looters/tests/deployment.cjs
python -B Looters/server/deploy/package.py
python -B Looters/tests/release.py
```

[证据整理脚本](tools/evidence.py) 从本地已有的 CLI 验收、独立浏览器用例、原函数对照、两次完整压测和解包复核结果生成摘要、界面索引与截图。先完成相应测试再执行 `python -B Looters/tools/evidence.py`。
