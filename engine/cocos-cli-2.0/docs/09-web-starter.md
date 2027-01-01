# 创建横屏或竖屏游戏

CLI 0.12.0 的 [公共运行时](../packages/runtime/web/index.ts) 支持横竖屏适配、首屏挂载、分阶段加载和控制器装配。新项目可以只改自己的视图、玩法和清单。已具备本地工具链和 2.4.15 Web 引擎时，在 CLI 根目录执行以下命令。

```powershell
$game = '.local/my-puzzle'
.\cocos.cmd create $game --template landscape
.\cocos.cmd doctor --project $game
.\cocos.cmd dev --project $game --port 0
```

打开终端输出的地址，修改 [视图](../templates/portrait/src/view.tsx) 对应的项目文件 `src/view.tsx` 并保存。开发页自动刷新。结束预览后，用以下命令检查实际输入和发布构建。

```powershell
.\cocos.cmd asset analyze --project $game
.\cocos.cmd scene validate --project $game
.\cocos.cmd runtime inspect --project $game --id Star0
.\cocos.cmd agent context --project $game --task play
.\cocos.cmd agent verify --project $game --task play
.\cocos.cmd test --project $game
```

| 创建选项 | 起点 | 适合的任务 |
| --- | --- | --- |
| `--template landscape` | [点亮北斗横屏布局](../templates/landscape/src/layout.ts) | 1334 × 750 设计尺寸，左侧操作、右侧棋盘，验收窗口 1067 × 600 |
| `--template portrait` | [点亮北斗](../templates/portrait/README.md) | 手机竖屏、原生组件、跨节点引用、首屏加载和 JSON 数据 |
| `--template star-tide` 或省略 | [星潮灯塔](../templates/star-tide/README.md) | Signal、Keyed、合图、玩法回放、独立模块和版本更新实验 |

横屏工程复用[竖屏模板](../templates/portrait/)中的玩法、TSX、按钮和验收流程，[横屏目录](../templates/landscape/)提供布局、背景、网页容器与点击区域。用 `create` 生成完整的独立工程。调节项目中的 `src/layout.ts` 可以移动整块星图和文案，既有玩法测试使用节点路径，不依赖固定屏幕坐标。像素检查区域随布局调整。

`create` 只写入尚不存在的目录。可用 `--engine <本地 cocos2d-js.js>` 传入引擎。新项目保存运行时源码和引擎摘要，CLI 升级不会自动改写已创建的项目。CLI 包含模板用到的 [手写类型声明](../packages/runtime/engine.d.ts)，完整的引擎和平台 SDK 由项目方准备。

## 把示例换成自己的界面

以下最小入口可以直接替换竖屏项目的 `src/main.tsx`。保留网页里的 `canvas#game` 和 `#status`。原示例的测试预期需要随新玩法更新。

```tsx
import { Piece, createResources, startViewGame } from '@cocos/runtime/web'

function Lobby() {
    return <Piece name="Lobby" size={[750, 1334]}>
        <Piece name="Welcome" size={[0, 0]}
            parts={[{ type: 'Label', props: { string: '欢迎来到大厅', fontSize: 48, lineHeight: 56 } }]} />
    </Piece>
}

const resources = createResources({ views: { Lobby } })
startViewGame({ scene: 'Home', resources, view: 'Lobby', fit: 'portrait' })
```

[单根视图入口](../packages/runtime/web/view-game.ts) 会自动准备根视图依赖、实例化并挂到 Canvas。可用 `controller` 添加组件，用 `setup(view)` 绑定事件或读取数据。两者都在场景激活之前执行，组件的 `onLoad` 会在之后触发。首屏已有加载动画时，把额外首屏资源键放进 `startup`，在控制器里继续调用 `preload()`。定制多个根节点或加载顺序时仍可直接使用 `startWebGame({ scene, mount })`。

| 实际项目 | 可复用的部分 | 留在项目里的内容 |
| --- | --- | --- |
| [连连看](../examples/link-up/src/main.tsx) | 竖屏、加载动画、根控制器和就绪检查 | [额外首屏视图](../examples/link-up/src/platform/resources.ts)、棋盘、关卡协议 |
| [谁是菜王](../examples/car/src/main.tsx) | 横屏、嵌套加载节点、切后台暂停和恢复 | [启动配置](../examples/car/src/cp.start.ts)、车位、关卡协议 |
| [点亮北斗](../templates/portrait/src/main.tsx) | 首屏依赖、资源类型检查、setup 和快照 | 点亮逻辑、节点布局和文案 |

- [启动](../packages/runtime/web/start.ts) 从 Canvas 初始宽高取得设计分辨率，可用 `size` 覆盖。默认优先 WebGL，浏览器不可用时回落到 Canvas。用 `?renderer=canvas` 或 `?renderer=webgl` 指定后端，强制 WebGL 失败时页面给出错误。
- `fit: 'portrait'` 默认在常用长屏上固定宽度并扩展高度。横屏或很窄的窗口完整显示设计区域。`fit: 'landscape'` 在窗口宽高比为 1.3 至设计宽高比两倍时扩展可见区域，较宽时固定高度，较窄时固定宽度。超出范围或使用 `fit: 'contain'` 时完整显示设计区域。`screenResolution(width, height, fit)` 返回适配尺寸和策略，不修改画布。仍支持自定义 `fit` 函数。网页容器负责居中和限制宽高比。`cocos.json.viewport` 只指定自动验收窗口，未设置时为 960 × 640。项目的 `tests/play.mjs` 可覆盖发布验收窗口。
- [界面装配](../packages/runtime/web/layout.ts) 先建立原生节点与组件，再解析 `props`。仅被引用的节点或组件才需要声明 `slot`，同一视图中不能重复。引用可以指向后面声明的兄弟节点。每次实例化使用独立的槽位表。
- `{ slot: 3 }`、`{ asset: 'icon' }` 分别引用当前视图中的对象和目录中的资源。`xy`、`xyz`、`wh`、`rgba` 数组分别构造向量、尺寸和颜色。保留现有控制器时可用 `cc.instantiate(await resources.asset('Lobby', cc.Prefab))`。
- 开发版用 `snapshot` 提供可序列化的玩法状态。设置 `loading: 'percent/num'` 时，开发工具会等到这个根视图下的节点隐藏或销毁，再读取界面。路径有误会报告具体视图和路径。`pauseOnHide: true` 只恢复由当前场景暂停的对局。`scene tree` 读取静态声明，循环生成的实例要用 `runtime tree` 查看。运行时可按名称、类型、路径或 key 找回 TSX 文件及行列。发布包移除调试桥。

## 资源与加载时序

[资源清单](../templates/portrait/public/catalog.json) 默认位于 `public/catalog.json`。如需改名，同时修改 `cocos.json.catalog` 和 `createResources({ views, catalog })`。键在所有资源分类和视图之间唯一。`builtin/` 保留给运行时绘制的基础控件。

| 分类 | 典型用途 |
| --- | --- |
| `frames` | 指定 `file` 即可使用整张 PNG 或 JPG。可选裁剪 `rect`、旋转 `rotated`、偏移 `offset`、原尺寸 `size` 和九宫格边距 `edges`，边距按左、上、右、下排列 |
| `atlases` | 每个图集键对应一组帧名到 `frames` 键的映射 |
| `fonts`、`ttfs` | 位图字库指定图片、字形表、字号和行高。TTF 指定 `family` 与 `file` |
| `clips` | Cocos 2.4.15 动画曲线可通过 `{ asset: key }` 引用帧 |
| `tables`、`audio` | 业务键映射到 JSON、MP3 文件路径。表格首次请求时解析，音频注册时不主动播放 |

1. `prepare(percent => ...)` 注册视图、控件和字体，递归查找首屏视图、图集和动画所需的图片。图片与 TTF 并发加载，在解析引用前同步等待。图片默认最多同时解码 8 张，`concurrency` 可设为 1–32。
2. `preload((done, total) => ...)` 补齐其余图片、图集、位图字体、动画和音频对象。没有待加载图片时收到 `(0, 0)`。要先显示加载动画，可像[连连看](../examples/link-up/src/Scripts/UI/UIRootUICtrl.ts)一样在首屏控制器的 `start` 中调用。
3. `asset(key)` 返回已注册资源，按需加载 JSON 并合并同一目录内的并发请求。`asset(key, cc.JsonAsset)` 等带类型的调用会推导返回类型，并在实际类型不符时报告键名。不同目录缓存独立。销毁使用它的节点后，调用 `dispose()` 释放该目录持有的引用。释放后要重新创建目录。
4. PNG 放 `assets/`。JSON、JPG、TTF、MP3 放 `public/`。构建时复制到 Web 目录并内嵌到单文件。清单采用原路径，与 [M4 的指纹和合图配置](06-m3-m6-runtime-gameplay.md) 分别使用。

`doctor`、`scene validate`、`build web` 和 `asset analyze` 共享[目录检查](../tools/catalog.cjs)。会检查文件、PNG 裁剪范围、资源键、图集、动画和直接写在 `Piece.parts` 中的字面量资源引用。动态拼接的键、函数生成的属性、组件属性及实际渲染仍需浏览器验收。`asset unused` 仅列出未被清单引用的文件，不能据此直接删除资源。

## 检查节点和浏览器交互

需要在同一页面连续过关、处理引导并验证下一关时，使用 [test --rounds](10-rounds.md)。

配置资源目录的工程会在编译前[扫描 Piece 声明](../tools/pieces.cjs)。`scene validate` 汇总节点、组件、槽位及引用数。节点和组件的数字槽位共用一个命名空间，可以前向引用。重复、非安全整数以及完整静态树内不存在的引用会返回 `VIEW_SLOT` 并标出 TSX 行列。不同树可以使用相同的数字。循环、展开、函数返回的属性等动态声明只做可确定的检查，实际实例由 [layout](../packages/runtime/web/layout.ts) 校验。静态计数和运行时实例数可能不同。

`cocos test` 在调用工程 `tests/play.mjs` 时提供 [web 测试工具](../tools/web-test.mjs)。以下代码可作为点亮北斗的最小点击用例。完整测试见 [play.mjs](../templates/portrait/tests/play.mjs)。

```js
import assert from 'node:assert/strict'

export async function play({ page, mode, web }) {
    await web.ready(page, mode, 'Canvas/Board')
    const ui = web.createUI('Canvas/Board')
    await ui.click(page, 'Stars/Star0')
    await ui.wait(page, 'Stars/Star0/Glow')
    const label = await page.evaluate(() => cc.find('Canvas/Board/Count').getComponent(cc.Label).string)
    assert.equal(label, '1 / 7')
}
```

- `ready` 等待场景和可选的首个可操作视图，检查渲染后端及发布包中是否残留开发桥。等待超时会提示节点路径和阶段。
- `ui.wait(page, path, false)` 等待隐藏，`ui.point(page, path)` 返回相机、视口和 Canvas 缩放后的浏览器坐标，`ui.click` 用鼠标实际点击。
- `web.inspectViews(page, views, loader)` 在页面内实例化视图，比较 `{ key, name, count }` 并销毁检查副本。业务项目自己提供资源加载函数，见[连连看验收](../examples/link-up/tests/play.mjs)。
- `await web.mockPost(page, endpoint, (path, body) => response)` 只拦截指定来源和目录下的 POST 与预检。返回对象作为 JSON 回包，未处理的 POST 返回 400。调用记录仅含相对路径。配合 CLI 默认的外部请求阻断使用，示例见[谁是菜王测试数据](../examples/car/tests/fixtures.mjs)。测试数据不参与游戏编译。

## 两种项目怎样使用同一份实现

[新建项目](../tools/project.cjs) 得到一份独立的 `src/runtime`。[连连看](../examples/link-up/README.md) 和[谁是菜王](../examples/car/README.md) 在 `cocos.json` 里选择 `"runtime": "builtin-web"`，编译时使用 CLI 自带源码。两者使用相同模块标识。内置模式拒绝与项目的 `src/runtime` 源码混用，不能指定任意外部源码目录。原项目的业务控制器、登录、SDK 配置和素材始终留在示例中。

[模板回归](../tests/portrait.cjs) 验证同一份游戏在两种模式下的构建清单一致、目录隔离、组件前向引用、点击与离线启动。[横屏回归](../tests/landscape.cjs) 额外检查了槽位诊断、屏幕比例、切后台和双倍像素点击。运行 `npm test --offline` 会覆盖以上模板、默认模板和独立 CLI 包。仓库内可用 `npm run test:games --offline` [逐个复验两款游戏](../tests/games.cjs)，包括静态视图、登录按钮和三种浏览器模式。它会重建示例下的 `dist/web/`，不调用真实联调脚本。本地 2.4.15 Web 实验使用 Chromium，未覆盖手机 GPU、小游戏或 Native，工具用途和发布授权仍需单独确认。
