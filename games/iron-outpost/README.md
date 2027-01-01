# 铁甲防线 · 五关试玩版

打开 [本机离线单文件](dist/web/standalone.html)，按回车开始，也可以进入「选择关卡」直接试玩任意一关。使用本仓库的 [cocos-cli-2.0](../../engine/cocos-cli-2.0/README.md) 0.12.0 和 Cocos Creator 2.4.15 Web 构建。独立单机横屏游戏，无需登录。

![铁甲防线标题插画](assets/outpost.png)

## 怎么玩

驾驶黄色坦克，保护底部的蓝色电台，消灭本关全部敌车。己方有 3 格装甲，电台有 4 格耐久，任意一方耗尽都会失败。每关独立计分。开始下一关时恢复装甲和电台，脉冲充满。选关页显示本机每关的通关最高分，未通关显示横线。

| 操作 | 键盘 | 触屏 |
| --- | --- | --- |
| 移动与转向 | 方向键或 WASD | 左侧方向盘，可拖动换向 |
| 连射 | 按住 J 或空格 | 按住红色开火键 |
| 电磁脉冲 | K | 蓝色脉冲键 |
| 暂停或继续 | P 或 Esc | 左下角暂停，再点继续 |
| 音效 | M | 音效按钮 |
| 菜单 | 上下选择，回车确认 | 点击选项 |

- 脉冲清除所有敌弹，冻结敌车 3 秒。每次击毁敌车补充 14% 电量，空电时自然充满需要 21 秒。
- 砖墙可被双方炮弹破坏。钢墙挡车也挡弹，河流只挡车，树林可以穿行。双方炮弹可以相互抵消，己方炮弹不会损伤电台。
- 黄色双箭头提供 8 秒速射，绿色十字给装甲和电台各补 1 格。补给在地面停留 12 秒。
- 本地存储键为 `iron-outpost.preview.v1`，记录最高分和静音偏好。浏览器拒绝存储时仍然可以玩，记录只在当前会话有效。

| 关卡 | 敌车 | 攻略 |
| --- | ---: | --- |
| 01 落日哨站 | 6 | 先打通正前方的砖墙，再拦截从左侧直奔电台的敌车。 |
| 02 断桥水道 | 8 | 隔水射击，注意从桥口冲出的快速车。 |
| 03 密林伏击 | 10 | 留意树丛中的车身，优先击毁接近电台的重装车。 |
| 04 霜原夹击 | 12 | 借钢墙挡弹，等两侧逼近后释放脉冲。 |
| 05 赤岩要塞 | 14 | 保留速射或脉冲，迎战最后一辆有 8 格装甲的旗舰。 |

## 工程与复验

从仓库根目录执行下列 PowerShell 命令。本机已准备引擎与 CLI 依赖，普通构建不需要运行美术脚本。

```powershell
Set-Location -LiteralPath .\engine\cocos-cli-2.0
$game = '../../games/iron-outpost'
node tools/cli.cjs doctor --project $game
node tools/cli.cjs build web --project $game
node tools/cli.cjs dev --project $game --port 0
```

预览结束后按 Ctrl+C，再在 CLI 目录运行检查。

```powershell
node tools/cli.cjs scene validate --project $game
node tools/cli.cjs agent verify --task play --project $game
node tools/cli.cjs agent verify --task web --project $game
node tools/cli.cjs agent verify --task rounds --project $game
node ../../games/iron-outpost/tests/battle.mjs
node ../../games/iron-outpost/tests/touch.mjs
```

- [开发版交互](tests/play.json) 检查选关、开局、暂停和返回。[发布版测试](tests/play.mjs) 检查 Canvas、WebGL 和离线包。[触屏测试](tests/touch.mjs) 用 Chromium 模拟双指输入和失败重试。手机实机、原生平台与 GameBox 未验收。
- [逻辑回归](tests/battle.mjs) 按 60 Hz 推进，检查胜负、脉冲、碰撞和地图。[连续闯关](tests/rounds.mjs) 在一个浏览器页面内，从第一关点击开始，之后每关点击下一关。根据实际 Cocos 节点位置决定按键，核对真实关号、胜利标题、击毁数、下一步按钮和本地分数。末关返回选关，因此使用 CLI 的自定义回合判定。每轮截图和统计位于项目的 `.cocos/rounds-*/report.md`。
- [关卡表](public/levels.json) 独立于[战斗逻辑](src/battle.ts)。每张图为 19 × 13 格，`p` 是出生点，`@` 是电台，`123` 是三个敌军入口，`# X ~ +` 分别表示砖、钢、水、树，`.` 是道路。`wave` 每项由入口号和车种组成，`r s h b` 分别表示常规、快速、重装和旗舰。`gap` 是最短增援间隔秒数，`limit` 是同时在场敌车上限。
- 封面和精灵是独立绘制的像素图。需要重新绘制时用已配置的 Python、Pillow 和本机 Noto Sans SC 运行 [cover.py](art/cover.py) 和 [atlas.py](art/atlas.py)，后者也会更新资源清单。[音效](src/sound.ts) 在玩家交互后用 Web Audio 合成。

本次交付范围为五关，全部可选。后续扩到 300 关时需要扩展关卡表、给选关页加分页，并分批复验难度与通关。当前构建仅供本机体验，未对外发布。
