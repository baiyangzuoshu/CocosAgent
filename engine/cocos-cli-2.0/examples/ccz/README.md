# 三国志曹操传 · Cocos Web 移植版

**[直接打开离线游戏](dist/web/standalone.html)**　·　[两条路线的配装与出战顺序](ROUTES.md)　·　[验收记录](ACCEPTANCE.md)　·　[导入清单](inventory.json)

在文件管理器中双击 `dist\web\standalone.html`，用桌面版 Chrome 或 Edge 打开。约 187 MB，包含引擎、剧本、画面和音频，首次打开需要等待解包。离线版无需编辑器或服务器。网页可能要等第一次点击后才允许播放声音。

## 从颍川开始

1. 标题画面点「开始游戏」。点击画面推进对话，右上角「跳过剧情」会在选项处停下。开篇选「正是吾心所愿」后野心为 60，选「似乎言之过早」后为 40。后续选择还会继续改变它。
2. 首战等曹操登场，点蓝色我军或「未行动」。点蓝格预选位置，再点敌将查看攻击预估。也可直接点敌将让系统选择攻击位置。点「策略」或「道具」后选择目标，确认才行动。「取消」可逐步撤销预选。
3. 拖动战场，点「全景」看整图，点卷轴图标查看小地图和各方部队，点「军令」查看当前胜负条件。选择部队后，点左下头像查看属性和装备。
4. 想看战斗自行推进时，点「自动战斗」。倍速在 1、2、4 倍间循环。托管仍会停在剧情选择处，反击、地形、阵容和补给都会影响结果。需要指挥时点「停止托管」。
5. 首战结算后点「继续剧情」。在军议中点问号或「交谈」，在「兵营」换装、看列传、使用果实和印绶，在「买卖」补充军需。「出战」里可以调整队伍和顺序，确认后开战。黄色标记的必出武将无法撤下。

## 存档和演练

- 主线有 1 个自动档和 3 个手动档。分支前建议在「系统 → 保存进度」留一份手动档。新开主线会更新自动档。标题画面的读档入口可继续游戏，战中可在「系统」里重打此战。
- 记录保存在当前浏览器本地。更换浏览器、移动单文件、更换网址或清理浏览器数据会影响存档访问。离线文件和本地服务器使用各自的存储空间。原 iOS 存档不能直接导入。
- 「战役演练」可以直接选 58 份战斗剧本中的任意一份，带独立队伍进场，不写入主线。演练列表从 01 起算，原始脚本从 S0 起算。例如第 28、29 项为两份赤壁剧本 S27 和 S28。

## 工程与来源

项目使用 `cocos-cli-2.0` 目录中的本机 CLI 和 Cocos 2.4.15 Web，设计分辨率 960 × 640。原包是用户提供的 Objective-C 工程 `BulletHermit-ccz-for-iOS-master\ccz-for-iOS\MagicalWars`，基于 cocos2d v2.1-beta。导入程序只读本地数据，不执行包中的编辑器或其他二进制文件。

| 文件 | 用途 |
| --- | --- |
| [转换程序](tools/import_ccz.py) | 读取 plist、TMX、PVR.CCZ、图片、音频，按源编号生成数据和图集 |
| [战役数据](public/campaign.json) · [图集索引](public/artwork.json) · [资源目录](public/catalog.json) | 剧本、地图、属性表、裁切位置、声音和文件路径 |
| [入口](src/main.tsx) · [标题场景](src/view.tsx) · [界面与音频](src/ui.ts) | 加载、标题、对话、剧情移动、结算、图集与声音 |
| [剧情](src/campaign.ts) · [单挑](src/duel.ts) | R 剧情、军议对白、S 事件条件、单挑指令和结局 |
| [军队](src/army.ts) · [军议](src/council.ts) | 武将成长、策略、装备、交易、阵容、存档 |
| [战斗](src/battle.ts) · [操作](src/field.ts) | 移动消耗、攻击反击、施策、天气、回合、自动战斗与镜头 |

已转换 59 份 R 剧本、58 份 S 剧本和对应地图、517 条角色数据、53 条兵种数据、69 项策略、104 件道具与装备、57 份商店配置、14,501 个图像索引和 110 个音频文件。条目数包括通用单位和特殊编号。图集经过重排，部分背景与地图转成 JPEG。

保留[原工程的 MIT 许可](LICENSE-ccz.txt)，HTML 内也有原许可声明。素材来自用户给出的本地原包，未核实美术、音乐、商标等第三方内容的对外发行权。本工程用于本地运行和核对。

## 构建与验证

在 `F:\github\CocosAgent\engine\cocos-cli-2.0` 执行。CLI 工具链及引擎已在本机配置。开发预览显示网址后，在浏览器中打开该网址。按 Ctrl+C 结束预览再执行构建。

```powershell
.\cocos.cmd doctor --project examples/ccz
.\cocos.cmd dev --project examples/ccz --port 0
.\cocos.cmd build web --project examples/ccz
```

`dist/web/index.html` 供 HTTP 服务器使用，直接双击请选择 `standalone.html`。以下命令依次运行，覆盖脚本检查、逻辑模拟、首屏交互、三种浏览器模式、两条连续路线及单文件演练。最后三个浏览器测试会写入本地 `.cocos/` 报告目录。

```powershell
node examples/ccz/tests/scripts.cjs
node examples/ccz/tests/simulation.cjs 45 --all --report
.\cocos.cmd agent verify --project examples/ccz --task play
.\cocos.cmd agent verify --project examples/ccz --task web
.\cocos.cmd agent verify --project examples/ccz --task rounds --renderer webgl
.\cocos.cmd test --project examples/ccz --rounds 43 --scenario alternate --renderer webgl
node examples/ccz/tests/practice.mjs
```

本工程已包含转换结果。仅当原包数据有改动时需要重新导入，使用安装了 Pillow 的 Python 执行下列命令。转换将重写工程中的生成资源，随后需重新构建和验收。

```powershell
python examples/ccz/tools/import_ccz.py 'F:\github\cocos2d三国志曹操传源码_爱给网_aigei_com'
```

## 还原范围

战斗计算、AI、部分界面、动画时序和存档均按 Web 环境重新实现。原教学流程简化为操作提示，独立演练、自动战斗与四倍快进为本版便利功能。未运行原 iOS 客户端逐帧或逐数值比对，未移植原生支付、平台 SDK 和配套编辑器。两条通关路线和所有地图可进入的证据见[验收记录](ACCEPTANCE.md)，其他选项组合与设备仍需分别验证。
