# 溪谷农场 · 从两粒青菜种到河湾渡口

[运行](#run) · [操作](#controls) · [复验](#verify) · [完整课程](../课程大纲.md#build) · [逐集复核和缺项](../逐集复核.md)

在 D4 开一格地，播种，等“采收”亮起，去菜社卖掉小青菜，再买一粒青菜种。这时手里应有 **2 粒种子、3 枚现金、5 枚累计销售**。想先看看班船和水磨，打开“存档 → 进入试玩”。预置农场有两株成熟菜、10 份寄售用青菜、6 份油籽和两点研究。试玩可重置，不会写入个人存档。

| 阶段 | 从哪里开始 | 自己核对 |
| --- | --- | --- |
| [M0 三维试验田](guide/M0.md) | 选格、开垦、拖动旋转、撤销 | 选框是否回到原格 |
| [M1 第一笔收入](guide/M1.md) | 在菜社买种、卖菜，到背包装备 | 两轮后有 6 枚现金 |
| [M2 田间管理](guide/M2.md) | 打开田间，比较井水、分渠、宽嘴和保湿肥 | 两渠余水加已用量为 6 |
| [M3 画面和声音](guide/M3.md) | 修造铺 → 画面与声音 | 关掉反馈后库存仍一致 |
| [M4 界面与数据](guide/M4.md) | I 锁定详情，存档菜单切换农场 | 缺水与杂草分别诊断 |
| [M5 河湾渡口](guide/M5.md) | 选择渡口，换站，交单或寄售 | 34 枚货款与 5 份余货仅领一次 |
| [M6 灌溉与水磨](guide/M6.md) | 研究制油，接进料筐和油罐 | 两份油籽、两份水换一份油 |
| [M7 首次试玩与回归](guide/M7.md) | 分别打开全新档和试玩档 | 重置后原个人档无变化 |
| [M8 操作与反馈](guide/M8.md) | 田间 → 田间作业 → 连续采收 | 双收两株后共有 14 份青菜，途中切区不丢货 |
| [M9 三维画面](guide/M9.md) | 修造铺 → 画面与声音，翻到下一页可切换剔除 | 只换显示选项，比较树影、绘制次数和帧间隔 |
| [M10 经营与内容](guide/M10.md) | 购入溪湾、栽山梨树、改水壶、卖樱桃萝卜 | 扫叶和榜单回放不重复发放物品 |
| [M11 真人体验](guide/M11.md) | 构建后打开[本地观察台](tools/observe.html)，结束后再做[灰度练习](tools/gray.html) | 两次真人观察待记录，可先演练本地导出 |

![进入独立试玩后锁定成熟青菜，选框可以移到别处](guide/diagnosis.png)

## 重做 M0 的选格练习

[课程首页](../README.md) · [M0 学习目标](../课程大纲.md#m0) · [架构与坐标约定](../技术架构.md#m0) · [浏览器验收记录](guide/M0.md)

**先试一次撤销。** 开场时，黄色方框选中了 D4。点一次锄头，草叶消失，地面出现四道土垄。拖动画面转到另一侧，选中另一格，再点工具栏最右侧的弯箭头。方框会回到 D4，那里重新长出草叶，右上角计数归零。这个小实验能看出相机方向、当前选格和上一次改动分别由谁保存。

![两片新开垦的土地，右下方选中 G6](guide/beds.png)

<a id="run"></a>

## 运行

这是独立的 cocos-cli-2.0 横屏工程，场景和 UI 分别由 TypeScript 与 TSX 创建。在浏览器中运行。当前版本自动保存经营数据。个人农场有溪畔和南坡两槽，每槽保留最近两代。存档依赖本站点的浏览器存储，切换端口、浏览器或文件路径可能看到另一套记录。建议长期使用固定端口。离线页可独立启动，使用 file 协议时能否持久保存取决于浏览器。禁用存储时仍可玩当前局。

- 已有本机构建时，直接用支持 WebGL 的浏览器打开 `dist/web/standalone.html`。单文件包含所需的引擎、图形和文案，打开后无需联网。
- 从源码开始时，需自行准备 cocos-cli-2.0 0.12.0 及其工具链、Node.js 22.16 或以上、与 [cocos.json](cocos.json) 的版本和摘要匹配的 Creator 2.4.15 Web 引擎。引擎需要包含 Mesh、MeshRenderer、Camera 与 geomUtils。CLI 和浏览器构建产物不随课程提交。
- 以下 PowerShell 示例从仓库根目录运行。CLI 位于其他地方时，将 `$cli` 指向自己的 `cocos.cmd`。如果引擎不在该工具的默认位置，可在 CLI 命令末尾用 `--engine` 指定匹配的 `cocos2d-js.js`。无需重新执行 `create`。

```powershell
$game = (Resolve-Path -LiteralPath .\learn_farm\game).Path
$cli = (Resolve-Path -LiteralPath .\engine\cocos-cli-2.0\cocos.cmd).Path
& $cli doctor --project $game
& $cli dev --project $game --port 7462
```

在浏览器打开终端给出的本地地址。默认会尝试 WebGL。地址末尾加 `?renderer=canvas` 可检查降级提示。按 Ctrl+C 结束预览，仍在同一个 PowerShell 窗口中打包。

```powershell
& $cli build web --project $game
Get-Item -LiteralPath "$game\dist\web\standalone.html"
```

<a id="controls"></a>

### 操作

| 想做的事 | 鼠标与触控 | 键盘 |
| --- | --- | --- |
| 查看某一格 | 单击或轻触。白色薄框表示悬停，黄框表示选中 | 方向键按地图行列移动，旋转后方向仍以地图为准 |
| 开垦或还原 | 点下方的“开垦地块”或“恢复草地” | 空格，每次按下操作一次 |
| 撤销上一次改动 | 点工具栏右端弯箭头，最多保留 128 次 |  |
| 转动镜头 | 拖动画面改变方位和俯角，左下两侧按钮每次转 45° | Q、E |
| 平移与缩放 | 右键拖动、按住 Shift 拖动或双指平移。滚轮、加减按钮或双指捏合缩放 |  |
| 回到初始视角 | 点左下罗盘，保留地块和选格 |  |
| 播种或采收 | 选中耕地后点播种。成熟后再点采收 | F |
| 切换速度 | 点顶部钱袋，依次为 1 倍、3 倍、暂停 | P |
| 背包和菜社 | 左侧按钮，物品多时点下一页 | B、S，数字 1–4 查看快捷物品 |
| 田间管理 | 右侧田间 → 田间作业。开启连续操作后按住每格片刻 | W 浇水，I 锁定，Esc 结束 |
| 分水和加工 | 修造铺 → 分水闸、研究、设备或蜂场 | |
| 切换场景 | 河湾渡口或回到田间 | T，方向键换站，回车进入 |
| 查看操作说明 | 点右上问号，再点“回到田间”或卡片外侧关闭 | Esc 关闭 |

<a id="walkthrough"></a>

## 跟读一次选格与开垦

### 1　D4 为什么是 27

看 [field.ts](src/farm/field.ts)。从西北角 A1 开始，沿 X 正向走到 H1，沿 Z 正向走到 A8。每格边长为 1，地面为 `y = 0`。D4 的中心是 `(3.5, 0, 3.5)`，取整后得到 `3 × 8 + 3 = 27`。右边界和下边界都不包含 8。越界返回 -1，选格不变。

`Field.selected` 保存当前编号，`soil` 只收录已开垦编号。每次编辑记下格号和恢复该格的动作。撤销时回到原格，切回地类并还原对应记录。[Game](src/app/game.ts) 用 `land.beds` 保存耕地，恢复草地时用 `land.fallow` 保存水量和已走过的耗水步数。反复开垦不会自动补满水。播种、施肥和改造设施会清空地形历史。读档保留休耕数据，撤销栈只在本次操作期间有效。

### 2　相机转了，为什么还能点到 D4

[启动入口](src/main.tsx)把 [TSX 界面](src/view.tsx) 和 [三维世界](src/world/scene.ts) 装入 Valley。世界由 FarmCamera 先画，MainCamera 再画工具栏，只清深度和模板缓冲。两台相机各看一个分组。场景激活后将二维相机交给按钮定位，三维拾取始终显式用 FarmCamera。

[输入](src/input/controls.ts)先根据画布矩形和缩放把左上角起算的 CSS 像素换成左下角起算的 Cocos 坐标。按下时记录输入归属，[HUD](src/ui/hud.ts) 的工具栏、空隙和帮助遮罩会挡住世界操作。拖动超过阈值后只调整视角。

[相机](src/world/camera.ts)用 `getRay` 得到起点 O 和方向 D，求 `t = -O.y / D.y`。只取正向且与地面相交的射线，用交点的 X、Z 查格。这里的交点是平地上的逻辑坐标，草尖和土垄只影响画面。如果将来允许挖高低差，需要重新设计求交。

### 3　为什么只有地表换了网格

[地形](src/world/terrain.ts)用固定的局部随机数生成草叶、土粒和每格颜色。同一格恢复草地后纹理细节一致。[网格与材质](src/world/mesh.ts)把坐标和顶点色交给 cc.MeshRenderer，以深度测试决定前后遮挡。

- 选中操作只把 Selection 移到格中心。悬停提示由另一个节点负责。
- 编辑改变一个逻辑格，首版将 64 格合在一张 Plots 网格里重建。[M9](guide/M9.md) 把 Plots 改为分区组，只有属性或交点变化的区块才重建。替换后释放旧缓冲。溪岸、树林、农舍和工具栏继续使用原有资源。
- [翻土反馈](src/world/soil-burst.ts)复用三束各六个小粒子，按抛物线更新位置。系统偏好减少动态效果时跳过反馈，地块状态照常改变。
- 造景代码可从[河岸和树木](src/world/valley.ts)、[建筑和旗杆](src/world/buildings.ts)、[几何函数](src/world/shapes.ts)读起。图标和面板见 [art.ts](src/ui/art.ts)。双叶苗[矢量源稿](tools/sprout.svg)以 128 × 128 透明 PNG [导出](assets/sprout.png)，在[资源目录](public/catalog.json)中以 sprout 引用。

### 4　自己设计一个反例

先选 H8，再点击最东边界外侧。若错误地将超出边界的坐标夹回 7，选格可能正好仍是 H8，测试看不出差别。先选 E5 再点击相同位置，就能观察它是否意外跳到最后一列。对照[发布用例](tests/play.mjs)中的 `outside`，再读[验收记录](guide/M0.md)中的实际坐标。

<a id="verify"></a>

## 复验

沿用上文的 `$cli` 和 `$game`。项目不需要单独安装 npm 包。Playwright 与 Chromium 使用 CLI 已配置的本机工具链。

```powershell
node --experimental-strip-types "$game\tests\rules.mjs"
node --experimental-strip-types "$game\tests\economy.mjs"
node --experimental-strip-types "$game\tests\valley.mjs"
node --experimental-strip-types "$game\tests\comparison.mjs"
node --experimental-strip-types "$game\tests\strokes.mjs"
node --experimental-strip-types "$game\tests\geometry.mjs"
node --experimental-strip-types "$game\tests\expansion.mjs"
node --experimental-strip-types "$game\tests\timeline.mjs"
node "$game\tests\course.mjs"
node --experimental-strip-types "$game\tools\crops.mjs" --check
node --experimental-strip-types "$game\tools\icons.mjs" --check
& $cli scene validate --project $game
& $cli asset analyze --project $game
& $cli runtime inspect --project $game --renderer webgl --id Edit
& $cli agent verify --project $game --task play
& $cli agent verify --project $game --task web
node "$game\tests\study.mjs" "$cli"
& $cli agent verify --project $game --task rounds
```

[纯规则](tests/rules.mjs)独立于渲染运行。[开发用例](tests/play.json)检查按钮、文字与像素变化。`web` 会构建并运行 [play.mjs](tests/play.mjs)，也可直接执行 `& $cli test --project $game`。[旅程](tests/journey.mjs)检查独立试玩、锁定、购地、加工与渡口。[连续用例](tests/rounds.mjs)在同一页经营三轮，每轮种一粒、收卖一份并补买一粒。浏览器报告、截图和验收回执写入本机 `.cocos/`，目录名由每次执行生成。课程插图保存在 [guide](guide/) 下。

## M8–M11 复验记录

Windows、Creator 2.4.15 Web、cocos-cli-2.0 0.12.0、Chromium 159.0.8154.6、SwiftShader。开发用例、WebGL 发布页、Canvas 降级提示、离线单文件和连续三轮通过。三轮依次结余 3、6、9 枚。Web 与连续经营报告的构建标识均为 `9023ae5e3e2a0f4fc4f7e77fa8ed3fe986616c91086a078ec1bb6773b4ac8e1d`。

| 发布用例 | 这次实际检查了什么 |
| --- | --- |
| [操作](tests/depth.mjs) | 连续跨格、移出田地和失焦中断、锁定与整丛选框、双收、旅客中断、动画中换视口 |
| [画面与声音](tests/render.mjs) | 四向步道、法线、树影像素、视野剔除、在场粒子和音源结束事件 |
| [内容](tests/content.mjs) | 购地前后、溪湾禁放框位置与水池退回、改壶、樱桃萝卜交易、砍后扫叶、品评榜跳过和回看 |
| [观察工具](tests/observation.mjs) | 菜社与茶棚各走一轮，补买后各剩 3、4 枚，求助时的引导与此前操作可核对，个人档不变 |

上述深化用例在 WebGL 发布页运行。离线页另测基础农事、触摸模拟与购销。[时间线](tests/timeline.mjs)用规则测试补查班船成交和五分钟边界。[观察台与读图](tests/study.mjs)从本地文件启动，检查演练记录隔离和 1067、390 像素两种宽度下的标点与读数。

Creator 编辑器、手机真机、独立显卡、实际听感和新玩家体验均未验收。真人记录状态见 [M11](guide/M11.md)。
