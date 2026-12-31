# 溪谷农场 · M0 三维试验田

[课程首页](../README.md) · [M0 学习目标](../课程大纲.md#m0) · [架构与坐标约定](../技术架构.md#m0) · [浏览器验收记录](guide/M0.md)

**先试一次撤销。** 开场时，黄色方框选中了 D4。点一次锄头，草叶消失，地面出现四道土垄。拖动画面转到另一侧，选中另一格，再点工具栏最右侧的弯箭头。方框会回到 D4，那里重新长出草叶，右上角计数归零。这个小实验能看出相机方向、当前选格和上一次改动分别由谁保存。

![两片新开垦的土地，右下方选中 G6](guide/beds.png)

<a id="run"></a>

## 运行

这是独立的 cocos-cli-2.0 横屏工程，场景和 UI 分别由 TypeScript 与 TSX 创建。在浏览器中运行。首个里程碑只有草地、耕地、相机和工具。周围的农舍、风旗、木桥、溪流和水井用于辨认方向。**刷新会从草地重新开始。** 播种、作物、库存、经济和存读档留在后续阶段。

- 已有本机构建时，直接用支持 WebGL 的浏览器打开 `dist/web/standalone.html`。单文件包含所需的引擎、图形和文案，打开后无需联网。
- 从源码开始时，需自行准备 cocos-cli-2.0 0.12.0 及其工具链、Node.js 22.16 或以上、与 [cocos.json](cocos.json) 的版本和摘要匹配的 Creator 2.4.15 Web 引擎。引擎需要包含 Mesh、MeshRenderer、Camera 与 geomUtils。CLI 和浏览器构建产物不随课程提交。
- 以下 PowerShell 示例从仓库根目录运行。CLI 位于其他地方时，将 `$cli` 指向自己的 `cocos.cmd`。如果引擎不在该工具的默认位置，可在 CLI 命令末尾用 `--engine` 指定匹配的 `cocos2d-js.js`。无需重新执行 `create`。

```powershell
$game = (Resolve-Path -LiteralPath .\learn_farm\game).Path
$cli = (Resolve-Path -LiteralPath .\engine\cocos-cli-2.0\cocos.cmd).Path
& $cli doctor --project $game
& $cli dev --project $game --port 0
```

在浏览器打开终端给出的本地地址。默认会尝试 WebGL。地址末尾加 `?renderer=canvas` 可检查降级提示。按 Ctrl+C 结束预览，仍在同一个 PowerShell 窗口中打包。

```powershell
& $cli build web --project $game
Get-Item -LiteralPath "$game\dist\web\standalone.html"
```

### 操作

| 想做的事 | 鼠标与触控 | 键盘 |
| --- | --- | --- |
| 查看某一格 | 单击或轻触。白色薄框表示悬停，黄框表示选中 | 方向键按地图行列移动，旋转后方向仍以地图为准 |
| 开垦或还原 | 点下方的“开垦地块”或“恢复草地” | 空格，每次按下操作一次 |
| 撤销上一次改动 | 点工具栏右端弯箭头，最多保留 128 次 |  |
| 转动镜头 | 拖动画面改变方位和俯角，左下两侧按钮每次转 45° | Q、E |
| 平移与缩放 | 右键拖动、按住 Shift 拖动或双指平移。滚轮、加减按钮或双指捏合缩放 |  |
| 回到初始视角 | 点左下罗盘，保留地块和选格 |  |
| 查看操作说明 | 点右上问号，再点“回到田间”或卡片外侧关闭 | Esc 关闭 |

<a id="walkthrough"></a>

## 跟读一次选格与开垦

### 1　D4 为什么是 27

看 [field.ts](src/farm/field.ts)。从西北角 A1 开始，沿 X 正向走到 H1，沿 Z 正向走到 A8。每格边长为 1，地面为 `y = 0`。D4 的中心是 `(3.5, 0, 3.5)`，取整后得到 `3 × 8 + 3 = 27`。右边界和下边界都不包含 8。越界返回 -1，选格不变。

`Field.selected` 保存当前编号，`soil` 只收录已开垦编号。选格不会改变集合。每次编辑把编号放入历史，再切换它是否属于集合。撤销时先取回编号再切换一次。这个简化依赖于地面只有两种状态，增加湿度和作物后就需要记录更多数据。

### 2　相机转了，为什么还能点到 D4

[启动入口](src/main.tsx)把 [TSX 界面](src/view.tsx) 和 [三维世界](src/world/scene.ts) 装入 Valley。世界由 FarmCamera 先画，MainCamera 再画工具栏，只清深度和模板缓冲。两台相机各看一个分组。场景激活后将二维相机交给按钮定位，三维拾取始终显式用 FarmCamera。

[输入](src/input/controls.ts)先根据画布矩形和缩放把左上角起算的 CSS 像素换成左下角起算的 Cocos 坐标。按下时记录输入归属，[HUD](src/ui/hud.ts) 的工具栏、空隙和帮助遮罩会挡住世界操作。拖动超过阈值后只调整视角。

[相机](src/world/camera.ts)用 `getRay` 得到起点 O 和方向 D，求 `t = -O.y / D.y`。只取正向且与地面相交的射线，用交点的 X、Z 查格。这里的交点是平地上的逻辑坐标，草尖和土垄只影响画面。如果将来允许挖高低差，需要重新设计求交。

### 3　为什么只有地表换了网格

[地形](src/world/terrain.ts)用固定的局部随机数生成草叶、土粒和每格颜色。同一格恢复草地后纹理细节一致。[网格与材质](src/world/mesh.ts)把坐标和顶点色交给 cc.MeshRenderer，以深度测试决定前后遮挡。

- 选中操作只把 Selection 移到格中心。悬停提示由另一个节点负责。
- 编辑改变一个逻辑格，首版将 64 格合在一张 Plots 网格里重建。替换后释放旧顶点和索引缓冲。溪岸、树林、农舍和工具栏可继续使用原有资源。
- [翻土反馈](src/world/soil-burst.ts)重复利用六个小土粒，按抛物线更新位置。系统偏好减少动态效果时跳过反馈，地块状态照常改变。
- 造景代码可从[河岸和树木](src/world/valley.ts)、[建筑和旗杆](src/world/buildings.ts)、[几何函数](src/world/shapes.ts)读起。图标和面板见 [art.ts](src/ui/art.ts)。双叶苗[矢量源稿](tools/sprout.svg)以 128 × 128 透明 PNG [导出](assets/sprout.png)，在[资源目录](public/catalog.json)中以 sprout 引用。

### 4　自己设计一个反例

先选 H8，再点击最东边界外侧。若错误地将超出边界的坐标夹回 7，选格可能正好仍是 H8，测试看不出差别。先选 E5 再点击相同位置，就能观察它是否意外跳到最后一列。对照[发布用例](tests/play.mjs)中的 `outside`，再读[验收记录](guide/M0.md)中的实际坐标。

<a id="verify"></a>

## 复验

沿用上文的 `$cli` 和 `$game`。项目不需要单独安装 npm 包。Playwright 与 Chromium 使用 CLI 已配置的本机工具链。

```powershell
node --experimental-strip-types "$game\tests\rules.mjs"
& $cli scene validate --project $game
& $cli asset analyze --project $game
& $cli runtime inspect --project $game --renderer webgl --id Edit
& $cli agent verify --project $game --task play
& $cli agent verify --project $game --task web
& $cli agent verify --project $game --task rounds
```

[纯规则](tests/rules.mjs)独立于渲染运行。[开发用例](tests/play.json)检查按钮、文字与像素变化。`web` 会构建并运行 [play.mjs](tests/play.mjs)，也可直接执行 `& $cli test --project $game`。[连续用例](tests/rounds.mjs)在同一页跑三轮。浏览器报告、截图和验收回执写入本机 `.cocos/`，目录名由每次执行生成。课程插图保存在 [guide](guide/) 下。
