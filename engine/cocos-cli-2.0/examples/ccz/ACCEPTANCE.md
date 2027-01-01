# 三国志曹操传 · 本地验收记录

[离线游戏](dist/web/standalone.html) · [运行说明](README.md) · [两条路线攻略](ROUTES.md) · [构建清单](dist/web/manifest.json)

测试在 Windows 本机完成。工具为 cocos-cli-2.0 目录中的 `cocos-cli-2-local 0.12.0`、Cocos 2.4.15 Web、Node 24.15.0、Playwright 1.65.2 和 Chromium 159.0.8154.6。浏览器报告存放在本工程的 `.cocos/`，重新验收会生成新目录。以下为本次有效记录。

## 浏览器连续战役

| 实测路径 | 战斗脚本 | 末战 | 结局 | 报告与截图 |
| --- | --- | --- | --- | --- |
| 建业线 45/45 | S0–26、S28–45 | 建业入侵战，第 32 回合 | R58，野心 100 | [逐战记录](.cocos/rounds-xH85Vi/report.md) · [结算](.cocos/rounds-xH85Vi/45-extra-jianye.png) · [全剧终](.cocos/rounds-xH85Vi/45-win.png) |
| 五丈原线 43/43 | S0–26、S28–31、S46–57 | 五丈原之战 贰，第 39 回合 | R58，野心 0 | [逐战记录](.cocos/rounds-VJcpDs/report.md) · [结算](.cocos/rounds-VJcpDs/43-extra-wuzhang.png) · [全剧终](.cocos/rounds-VJcpDs/43-win.png) |

两次 WebGL 回归都从空白浏览器新开游戏。首战刷新页面、读取自动档并核对状态。后续通过军议、商店、装备、出战部署和选择按钮操作，战斗使用游戏内的四倍速自动战斗。验收每战检查胜利界面、存档历史、对应剧本的胜利标志与下一战，最后进入 R58 并确认结局画面。剧情使用跳过功能，未逐句查验演出。自动化脚本见[玩家操作](tests/player.mjs)、[逐战校验](tests/rounds.mjs)和[整备方案](tests/route.cjs)。

报告的“局次”从 1 开始，`stage-id` 是从 0 开始的 S 文件编号。两条路线合计 88 次胜利，其中 31 战重合，共 57 份不同的 S 脚本。两个白帝城版本 S42 与 S53 都按原剧本检查 642 标志。这两次柳城的选择均让 R27 跳到 R28，另一份赤壁 S27 在下方离线演练中单独验证。

## 单文件演练

[离线演练数据](.cocos/practice-gQQuSe/report.json)来自[独立用例](tests/practice.mjs)。浏览器断网后直接以文件地址打开 `standalone.html`，从标题进入 58 份剧本，逐场核对名称、地形宽高、可见部队的贴图节点和主线自动档。期间未出现页面异常，没有生成主线自动档。

- [赤壁 S27](.cocos/practice-gQQuSe/map-27.png)与[赤壁 S28](.cocos/practice-gQQuSe/map-28.png)分开检查。S27 选择「全军撤退」后到达[第 7 回合的胜利画面](.cocos/practice-gQQuSe/stage-27-Victory.png)。
- 麦城 S47 在演练中选「救援关羽」后[第 1 回合战败](.cocos/practice-gQQuSe/stage-47-Defeat.png)，点击「重新挑战」可回到本关。五丈原主线测试选择「救援麦城」并获胜。
- 其余演练检查到进入战场。主线与演练合起来，每份 S 剧本在浏览器中都至少有一次胜利记录。

## 手动操作与存档

[开发版交互](.cocos/accept-fsl7nz/acceptance.json)检查从标题进入剧情并验证像素变化。[发布包回归](.cocos/test-5nZZzj/report.json)覆盖 Canvas、WebGL 和断网单文件三种模式，每种都有 18 张截图。三种模式均无页面错误。

- 开始新游戏，检查第一句对话与第一个野心选择。首战在[小地图](.cocos/test-5nZZzj/offline-overview.png)定位曹操，检查[移动范围](.cocos/test-5nZZzj/offline-select.png)、攻击预览、军令和策略菜单。
- 移动到坐标 (10, 8)，选[旋风施策](.cocos/test-5nZZzj/offline-cast.png)，确认行动后策略值从 33 变为 27。自动打完颍川，核对战利品及 1,500 金。
- 进入[汜水关军议](.cocos/test-5nZZzj/offline-camp.png)，买入道具后余 1,400 金，检查[出战部署](.cocos/test-5nZZzj/offline-formation.png)。在[手动档](.cocos/test-5nZZzj/offline-archive.png)保存并从标题读回，比对完整进度。用独立浏览器上下文核对存档隔离。
- 切换为 [390 × 844](.cocos/test-5nZZzj/offline-tall.png) 和 [1300 × 610](.cocos/test-5nZZzj/offline-wide.png) 的浏览器窗口。尚未在实体手机、iOS 模拟器或其他浏览器上进行相同测试。

## 数据、逻辑与限制

- CLI 的 doctor、scene validate 和 asset analyze 均通过。资源目录有 14,501 个图像索引、110 个音频和 2 张数据表，引用 330 个文件。场景有动态创建的节点，具体操作另由浏览器验证。[导入统计](inventory.json)保留了每份战役的地图、回合数和触发器数量。
- [脚本检查](script-checks.json)分开遍历剧情，检查 52 段单挑及 1,514 条相关指令，调用 69 项策略效果并检查基本状态和数值范围。单元测试分别输入两种 R58 条件，得到 143 条与 104 条带文字的消息。这些测试不代表所有台词、效果和分支组合都已在浏览器逐帧核对。
- [逻辑模拟](coverage.json)验证两条主线到达 R58。单独使用演练的默认阵容、首选项和自动战斗时，58 场均能结束，其中 24 胜、34 败。连续主线的装备、等级与临场选择不同，不能把演练的入场检查当成 58 次独立演练全胜。
- 未实机运行原版 iOS 工程。Web 重写的 AI、数值、动画、教学、界面和存档与原版可能存在差异。未核对原生支付、平台服务和编辑器，也未进行外部发布。素材使用范围详见[工程说明](README.md)。

本次两条连续路线与三模式报告的构建清单 SHA-256 均为 `07d67236770de0937dd24b0559771beb9b63308e94f7eec5805d4320e7c28dca`。
