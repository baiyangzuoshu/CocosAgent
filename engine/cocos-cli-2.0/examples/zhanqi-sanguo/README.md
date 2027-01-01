# 战棋三国 · 本地单机版

本项目用 cocos-cli-2.0 与 Cocos Creator 2.4.15 Web 引擎运行，通过原客户端模拟器的数据、Cocos Studio 图像及服务器数值表重建。主工程原版为 Cocos2d-x 3.16。在电脑上用 Chrome 或 Edge 打开 [离线单文件](dist/web/standalone.html) 即可游玩，无需登录。请保留同一文件路径和浏览器配置，以便读取进度。测试范围和截图见 [验收记录](ACCEPTANCE.md)。

## 如何游玩

1. 在电脑浏览器打开单文件，点击「进入游戏」。首次游玩选择刘备、曹操或孙坚，点击「起兵讨贼」。
2. 拖动大地图并点选城池。也可点击右下角「征战」，从颍川的「小试牛刀」开始。点击「布阵」，选择参战武将，点击「出征」。
3. 点击对话继续，或点击「跳过剧情」。出现剧情选项时手动选择。点击蓝方武将查看地形加成。点击蓝色方格移动，再选择攻击、策略、道具或待命。直接点击红色目标会自动寻找攻击落点。绿色为友军，部分友军会在事件发生后转为蓝方。
4. 顶栏可以查看目标、切换全景、变速、自动战斗或撤退。首战点刘备，再点拦路贼。通关后卢植入队，点击「下一战」继续。第 217 战初次出阵时卢植要到达地图右侧的目标格。第 112 战需要保护典韦，曹操向西抵达绿色接应区后可以调动援军。
5. 在主城点「任务」切换主线和每日任务。每日任务积攒的活跃度能开宝箱，武将经验存入经验池。在「武将」里选人，再点上方「经验池」升级。点「招募」可以免费聚将，点「军备」能开宝箱或合成碎片。商店最后一页有补给品和扫荡卷，三星通关的关卡可以扫荡。

存档保存在当前浏览器的 `localStorage`，键为 `zqsg.sim.v1`。不同端口、浏览器配置或文件地址可能分开存档。每五分钟恢复一点粮草。出征时扣除粮草，战斗在行动和剧情间隙记录进度。中途关闭后点「继续征战」可恢复棋局，自动战斗需重新开启。演出中断或剧情选项未确认时可能回到上一个存档点。结算或确认撤退后清除当前棋局。浏览器禁止写入存储时画面会提示存档异常。

## 从源码运行

在 `engine/cocos-cli-2.0` 下使用本机 CLI 和已配置的引擎、Node 与 Chromium。

```powershell
$game = 'examples/zhanqi-sanguo'
.\cocos.cmd doctor --project $game
.\cocos.cmd dev --project $game --port 7447
```

预览地址为 [本机预览](http://127.0.0.1:7447/)。结束预览后可以在同一目录执行以下命令。

```powershell
.\cocos.cmd build web --project $game
.\cocos.cmd scene validate --project $game
.\cocos.cmd asset analyze --project $game
.\cocos.cmd agent verify --project $game --task play
.\cocos.cmd agent verify --project $game --task web
.\cocos.cmd test --project $game --rounds 8 --renderer webgl
node examples/zhanqi-sanguo/tests/simulation.cjs 7
```

单文件由 CLI 写入 `dist/web/standalone.html`。构建和测试无需联网下载游戏素材。[连续测试](tests/rounds.mjs) 使用游戏内的自动按钮，在第二战中途和最后一战结算后重新加载。前六战使用自动战斗，第七战用 [护送操作序列](tests/escort.mjs) 买药、移动、攻击、施法并保护典韦，第八战再次使用自动战斗。[逻辑模拟](tests/simulation.cjs) 另用内存状态检查地图、单位、移动范围、战场状态往返、策略帧引用和剧情分支。三位主公各自的前六战都有胜利断言，第七战用来观察全自动队伍的表现。

## 典韦一战的打法

使用刘备开局，前六战通关后从结算页返回主城，在商店最后一页购买 5 份肉干，共 250 铜钱。回到征战，选用曹操、卢植、刘备、徐庶、高顺的阵容。点击「全景」观察左侧的接应区。

1. 前两回合曹操往西跑，典韦沿南侧边缘向西退。使用从零开始的地图坐标，曹操依次前往（10，8）和（5，9），典韦依次前往（15，12）和（10，12）。
2. 第三回合曹操前往（1，9）接应援军，典韦移到（9，12），点「道具」使用肉干。
3. 第四至第七回合让典韦守在原位，每回合使用一次肉干。其他人集中处理追兵，卢植用治愈，徐庶用电击。第五次用药后再开自动战斗。具体操作和目标见 [浏览器测试](tests/escort.mjs)。

## 来源与重建

[转换工具](tools/import_game.py) 读取用户提供的客户端和服务器 ZIP。保留原压缩包。读入的模拟器数据及脚本参数缓存位于 CLI 的 `.local/zqsg`。不运行压缩包中的原生程序或服务端代码。仅当要重新导出数据和图像时，在本游戏目录使用本机 Python 3 和 Pillow。

```powershell
python -X utf8 tools/import_game.py --unpack 'F:\github\战棋三国' --art --data --catalog
```

| 模块 | 来源与用途 |
| --- | --- |
| [脚本读取](tools/import_game.py) | `TRGameNew-master/frameworks/runtime-src/Classes/scripts/ScriptHandler.cpp` 和 `ScriptPara` 定义 EEX 命令参数。读取 `simulator/zqsg/Scenes` 的分段、条件、部队、事件和对白。 |
| [地图和界面](src/main.tsx) | 24 张 `img/map_china` 分块，`net_map_city` 的城池坐标，`img/HM` 底图与 `mape5` 地形。UI 使用 `UI_Main/cocosstudio` 原始切图，布局用 TSX 和动态 Cocos 节点重建。 |
| [战斗](src/battle.ts) | 按兵种的地形消耗、地形加成、克制、攻击与策略范围计算可选格、反击及敌友军行动。支持指定武将、脚本阵营切换、增援、复活、区域触发和剧情选择。使用 [战场控制器](src/fight.ts) 展示。 |
| [养成](src/manage.ts) | 读取 `zqsg_server_child/res` 的武将、兵种、成长、物品、技能、任务与关卡表。[存档与奖品](src/model.ts) 参考 `cloud_define/sign.js` 的月内累计签到，`warEndTools.js` 的物品掉落次数和连续未掉落计数，`warEnd.js` 的扫荡经验池。 |
| [资源](public/catalog.json) | 图片转为分组 WebP，音乐和音效来自本地压缩包。登录与选主公共用小型首屏资源。战场按组载入，105 组策略动画读取原始图集和 Cocos Studio 时间线。离线包内置全部分组。 |

## 覆盖边界

[导入清单](inventory.json) 列出每种玩法的输入记录与缺项。主线 395 条。所有模式共 923 条，918 条具备脚本、地形和底图，共用 258 张地形。试炼的 S72019、S72020 和军团的 S1100、S1101 未在这两个压缩包中找到，其中 S72020 被两条配置引用。缺项没有用别的战场冒充。

当前按单机流程运行。伤害公式、装备、抽取权重、经济、任务轮换、自动战斗和推荐路线仍有本地规则。技能动画使用原图和图层关键帧，未完整复现骨骼插值、混合、镜头和全部状态效果。EEX 的复杂变量、跳转、单挑、特殊胜负条件和服务器动态派兵仍有差异。副本以本地关卡列表进入。军团与城战仅提供单机场景，未实现原服账号、多人匹配、世界聊天、支付和运营活动。没有运行原服或上架分发。未做原生端、真机或全部战役逐关通关验证。
