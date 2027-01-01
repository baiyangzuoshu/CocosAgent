# 部落战争 · Looters

本机版本以用户提供的 Looters_Box2d 客户端为主。原客户端用 Cocos2d-x 2.0.3 和 C++，这里用 cocos-cli-2.0 及 Creator 2.4.15 Web 运行时重新实现。原始工程、Java 服务、引擎和 CLI 保持独立。

## 运行

直接打开 [新版 Skynet 试玩服](http://127.0.0.1:7589/) 即可注册村庄。它只在本机监听，使用单独的 staging.sqlite。若进程已退出，运行 [start-staging.cmd](start-staging.cmd) 启动。该脚本会先校验并固定已构建的 Web 资源。既有 7588 端口和 world.sqlite 独立，旧进程仍加载旧 Lua，静态文件目录会随 CLI 重建，建议本轮使用 7589。

无需联机时可直接用 Chrome 或 Edge 打开 [单文件版](dist/web/standalone.html)。离线进度保存在当前浏览器，清除站点数据或改用其他网址可能导致无法继续原存档。不同端口和单文件之间不共享存档。

[实测截图](preview.jpg) · [兵种动作与建筑素材预览](verification/art.html) · [验收记录](ACCEPTANCE.md) · [29 份 CCB 与界面截图](reference/README.md) · [Skynet 运维](server/README.md) · [Linux 部署说明](server/deploy/README.md)

## 开局

1. 点击金矿气泡收取金币。初始大厅最多存 1,000 金币和 1,000 粮食，超过上限的未收取产量留在矿场。
2. 点击底部新手任务。在大厅附近放置加农炮，绿框表示位置可用，点对勾确认。等待完工或用宝石加速。选中建筑时点击空地可返回任务卡。
3. 防守两名地精，成功后获得 5 名法师。进攻第一关时在左侧加农炮附近长按空地投兵。右下角可切换 1、2、4 倍速。回村后点信封可看战报和回放。
4. 依次建工人房、农场、谷仓、金库和兵营，训练 15 名士兵。第二关建议从哨塔下方集中进攻。后续任务包括命名、升级大厅和查看成就。已投放的兵力会消耗。战役已夺取的资源不会再次生成，入库受容量限制。
5. 地图可拖动和双指缩放。桌面也支持滚轮和加减键。建造时拖动定位，已建成的建筑可以选中后移动。离线设置里可切换新手村和八个前哨。
6. 联机左侧菜单可加入部落、加好友、聊天和捐兵。使用两个账号可以练习进攻、复仇和防守回放。匹配需要另一座未受保护的村庄。投兵前可用「查找」切换对手，找不到下一座村庄时保留原目标，不会再扣费。没有接入支付或充值。

## 源码与数据

| 模块 | 文件 | 对照依据 |
| --- | --- | --- |
| 路由、输入、保存、音频 | [game.ts](src/game.ts) | CentralScene、CentralMapTouch、CentralBuildTouch |
| 资源、工人、队列、研究 | [model.ts](src/model.ts) | GameFile.cpp、BuildingUpdate.cpp、服务端 bw_init_user |
| 等距坐标、镜头、动画 | [world.ts](src/world.ts) 和 [layout.ts](src/layout.ts) | GamePlatform.h、CentralDataInit.cpp、角色图集 |
| 原界面和交互 | [builder.ts](src/builder.ts)、[hud.ts](src/hud.ts) | [原 CCB 节点、回调及源文件索引](reference/ccb.json) |
| 战斗、寻路和回放 | [battle.ts](src/battle.ts)、[roads.ts](src/roads.ts) | Rts、BattleReplay、兵种和防御数值表 |
| 联机与社交 | [online.ts](src/online.ts)、[social.ts](src/social.ts) | 联机登录、重连、玩家村庄和部落 |
| Skynet 服务 | [realm.lua](server/service/realm.lua)、[village.lua](server/lualib/village.lua)、[combat.lua](server/lualib/combat.lua) | 新版服务端存档、经济和战斗复算 |
| 数据导入 | [import_game.py](tools/import_game.py) | Client、res/Design、res/Common/art 和 Server/Common/sql |

本地 [CLI](../engine/cocos-cli-2.0/README.md) 为 0.12.0。构建使用 Node 22.16 以上和 CLI 已配置的 TypeScript、Rollup、Chromium 与本机引擎。在 CocosAgent 根目录执行下列命令。

```powershell
node Looters/tests/simulation.cjs
Set-Location -LiteralPath .\engine\cocos-cli-2.0
$game = '../../Looters'
node tools/cli.cjs doctor --project $game
node tools/cli.cjs build web --project $game
node tools/cli.cjs agent verify --project $game --task play --renderer webgl
node tools/cli.cjs agent verify --project $game --task web
node tools/cli.cjs dev --project $game --port 7586
```

构建后可在 CocosAgent 根目录独立运行 [单文件回归](tests/standalone.mjs)。该用例在断网 Chromium 中刷新页面、切换存档、操作战斗并比对回放前后数据。

```powershell
node Looters/tests/development.cjs
node Looters/tests/standalone.mjs canvas
node Looters/tests/standalone.mjs webgl
```

开发预览使用 CLI 输出的本机网址。要连续保留同一份预览存档，请使用相同端口。离线发布包只需要 dist/web/standalone.html。联机页面由 Skynet 提供，依赖构建目录中的脚本和素材。不要单独双击依赖 HTTP 加载的 index.html。

已生成的清单与素材可直接构建。只有更新源资料时才需在 Looters 目录使用 Python 3 和 Pillow 执行 `python tools/import_game.py "<包含 Client、Server、res 的目录>"`。脚本重新生成 assets、public 下的游戏资源和 [导入报告](import-report.json)。不会读取玩家表和连接配置。

## 还原范围

- [导入报告](import-report.json) 记录 139 条建筑等级、43 条角色等级、17 条法术等级、50 张战役地图和 9 份村庄布局。原工程两套客户端与分辨率目录共 29 份 CCB、403 个节点，按 13 种业务界面合并。优先使用 Box2D 高清布局。输入框、动态列表、引导、社交和不同长宽比下的位置有适配，未做所有原屏逐像素验收。
- [动画解析](tools/scene_art.py) 和 [素材导入](tools/restore_art.py) 使用用户提供的 SC、图集、音频及美术文件。21 种障碍、地精小屋、三类陷阱和后四种兵的 81 段动作均有原工程来源。法师的原版待机是单帧。八个最高等级在两个 SC 包中都未找到独立导出，使用相邻等级的材质变体。具体对应关系见导入报告的 art.adaptations。
- [成长规则](tools/growth.py) 导入 13 步引导、28 段对白标识及 15 组 45 档成就。中文提示经过整理，允许玩家提前建造、训练或进入其他菜单。两个任务之间的胜利对白会在防守或升级完成后显示。带有旧援军领取标记且没有任务字段的存档按已完成引导兼容。
- 新战斗采用固定 20 Hz 模拟。规则 4 使用半格寻路、带反向索引的二叉堆、菱形近战范围和椭圆塔射程。普通兵可途中改攻非墙建筑，炸弹人选墙沿用 UnitWorld.cpp 的邻格判断。保留旧回放分支。已编译原 C++ 部分函数进行对照，尚未运行完整原 Cocos2d-x 客户端作逐帧比较。Box2D 动作、全部 AI 及特效时序仍可能有差异。
- 本地单人前哨使用模拟对手。联机结算、分仓和宝石规则的适配详见 [服务器说明](server/README.md)。使用本地账号。当前没有接入旧 Java 服务器、第三方登录或支付，未对公网发布。战报可普通复仇，原 C++ 的深度复仇回调为空。

## 更新资源与发版

重新导入时执行 `python -B tools/import_game.py "<源目录>"`。复核 [导入结果](import-report.json) 并使用 CLI 重建后，在 Looters 目录执行 `python -B server/deploy/package.py`，发布包和摘要位于 [发布清单](dist/release.json)。每次修改玩法、静态表或服务端 Lua 后，客户端和服务端要使用同一版本。
