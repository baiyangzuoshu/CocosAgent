# 塔防无敌 · 怪物塔防

**[打开离线游戏](dist/web/standalone.html)**　可直接在文件管理器中双击 `dist\web\standalone.html`，使用 Chrome 或 Edge 游玩。该文件约 49.2 MiB，含引擎、脚本与游戏资源。分文件版的 `index.html` 需要通过本地 HTTP 服务打开。

本工程由提供的 Cocos Creator 2.4.5 源码迁移而来，使用仓库的 [cocos-cli-2.0](../engine/cocos-cli-2.0/README.md) 和 Cocos 2.4.15 Web 引擎。原工程保持独立。可查看[本机验收记录和截图](ACCEPTANCE.md)。

## 第一次玩

1. 点击引导框，按提示点击底部中间的炮塔。把第一座炮塔拖到另一座同级炮塔上，合成为二级炮塔。
2. 结束引导后，炮塔自动攻击。继续购买、移动和合成，保护左上角的水晶。拖到其他等级的炮塔上可以交换位置。
3. 每关有多波怪物。防线失守会退回上一波，首波失守会重试首波。通关后点击「直接领取」进入下一关。第 3 关起怪物成群出现，需要继续升级炮塔。
4. 右上角可以暂停和设置音效。底部可查看图鉴、任务、转盘和签到。数字 `40/20` 表示新手初始库存 40，自动恢复上限 20，奖励允许超过上限。

浏览器使用 `monster-defense:` 前缀保存关卡、波次、炮塔、余额、库存、签到和音频设置。刷新会从已保存的波次重新出怪。请固定使用同一个浏览器和入口。移动离线文件、切换浏览器、切换端口或使用隐私窗口可能会使用不同的存档。

## 本地版范围

- 原表共 45 关、300 波、38 级炮塔。各关共用原脚本选中的道路，怪物编组由 [gk.json](public/resources/data/gk.json) 决定。原表止于 `45-7`，本版结算后保留炮塔，标记通关并回到 `45-1`，避免读取不存在的第 46 关。
- 保留原界面中的活动入口和红包币。广告位在本机按预览模式直接回调，任务和部分活动沿用源码中的示例数据。所有奖励仅用于游戏体验，不能兑换现金或实物。未连接原生登录、广告、统计、提现或线上服务。
- Canvas 使用本工程的龙骨绘制适配，局部混合、粒子和字体可能与 WebGL 有差异。优先使用支持 WebGL 的浏览器。浏览器可能要求首次点击后才允许播放声音。

## 运行和复测

以下 PowerShell 命令从仓库根目录执行，使用本机已准备的 Node.js、CLI 工具链、Chromium 和引擎。开发预览可按 Ctrl+C 结束。

```powershell
Set-Location -LiteralPath .\engine\cocos-cli-2.0
$game = '..\..\MonsterDefense'
.\cocos.cmd doctor --project $game
.\cocos.cmd dev --project $game --port 0
```

在 CLI 目录下运行以下命令可重建并检查游戏。每次构建刷新 `dist/web`，测试报告写入项目的 `.cocos`。浏览器测试使用独立新档。

```powershell
.\cocos.cmd build web --project $game
.\cocos.cmd asset analyze --project $game
.\cocos.cmd agent verify --project $game --task migrate
.\cocos.cmd agent verify --project $game --task rounds
node ../../MonsterDefense/tests/menus.mjs
node ../../MonsterDefense/tests/levels.cjs
node ../../MonsterDefense/tests/content.mjs
```

要和原始文件逐个比对，可在最后一条命令后追加原工程根目录，路径用单引号包住。修改 TSX 布局后，`migrate` 会报告相对迁移清单的差异。日常改版可用 `--task web` 复测交互。

## 维护入口

| 位置 | 内容 |
| --- | --- |
| [cocos.json](cocos.json) · [index.html](index.html) | 固定引擎版本、测试视口和 720 × 1280 竖屏画布 |
| [src/main.ts](src/main.ts) · [src/launch.ts](src/launch.ts) | 脚本和场景注册、资源别名、启动与场景切换 |
| [src/views](src/views) · [src/game/Script](src/game/Script) | 场景和预制件转换后的 TSX、原玩法及界面控制器 |
| [src/creator245.ts](src/creator245.ts) · [src/legacy.ts](src/legacy.ts) · [src/dragon-canvas.ts](src/dragon-canvas.ts) | 龙骨骨架与纹理关联、碰撞分组、旧场景兼容和 Canvas 绘制 |
| [public/catalog.json](public/catalog.json) · [inventory.json](inventory.json) | 资源索引、迁移清单、点击绑定、忽略项和重名脚本记录 |
| [本地服务适配](src/game/Script/server/xmsdk_cocos/XMSDK.ts) · [本地数据](src/game/Script/server/ServerMgr/Ajax.ts) | 预览数据和外部服务边界 |
| [tools/import.cjs](tools/import.cjs) | 在临时副本中处理 2.4.5 元数据、位图字体、冗余富文本子节点、粒子参数和原有语法错误，再调用 CLI 的 `migrate creator2`。仅用于复查初始导入，运行时适配与玩法修复在本工程的源码内维护 |

本机使用范围及许可说明见 [CLI 说明](../engine/cocos-cli-2.0/README.md)。本次仅交付本地工程和本地构建。
