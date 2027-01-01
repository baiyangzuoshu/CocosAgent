# M0 独立引擎运行技术研究

[返回总体架构](01-architecture.md) · [只读探针](../research/m0-probe.cjs) · [真实构建与验收](03-m0-acceptance.md) · [运行样例](../m0/README.md)

**研究阶段**　第 1–5 节保留对仓库原快照的只读探针、源码分析和实验草案。该快照缺少渲染器直接导入的类型映射，开发依赖未就绪，默认压缩任务还存在宏参数异常。后续已在同版独立源码副本上完成开发构建及 Canvas、WebGL 浏览器验收，结果见第 6 节。

**首先处理类型映射，再验证首帧。** Canvas 可以隔离运行阶段的材质问题，但引擎入口在选择渲染后端前就导入了渲染器。缺少的 `./build/mappings` 同时影响两种后端的打包。即使进入 `onStart`，也仍需检查实际后端、场景和画面。

## 1. 研究范围与证据

| 项目 | 本轮记录 |
| --- | --- |
| 工作环境 | Windows、PowerShell、Node.js v24.15.0。此 Node 版本用于探针，尚未验证旧版构建工具链兼容性 |
| 源码基线 | 仓库提交 `fb03b53ab`，引擎目录 Git tree `02a96191fcef2c13c6ddee5f8b4443fa15b4550d` |
| 版本确认 | [package.json](../../2.4.15engine/package.json#L3) 与 [predefine.js](../../2.4.15engine/predefine.js#L214) 均为 2.4.15。该本地快照有过中文注释及许可头变更，见仓库提交 `7ccef7fca` |
| 目标环境 | 无 Creator 的桌面浏览器。使用 HTTP 静态服务，独立验证 Canvas 2D 和 WebGL |
| 实际执行 | 依赖解析、相对导入扫描、构建入口载入检查、宏选项求值、五组带替身的启动与两帧调度实验 |
| 探针不覆盖 | 安装依赖、完整打包、编译着色器、浏览器绘制、真实点击、小游戏和 Native。已有 Creator 工程的预览结果不计入 M0 |

### 1.1 复现本轮实验

在仓库根目录执行以下命令，只需本地 Node.js 和同目录的源码快照。

```sh
node --check engine/cocos-cli-2.0/research/m0-probe.cjs
node engine/cocos-cli-2.0/research/m0-probe.cjs
```

探针只读取快照，无需安装模块、启动服务器或写入引擎。输出中 `build` 记录依赖、映射文件和宏参数，`simulated` 记录五种分支。**退出码 0 仅说明探针的分支断言成立**，构建缺件和已知的压缩宏错误会如实出现在输出中。

可选参数 `--typescript` 接受本机可信的 TypeScript 编译器库文件路径。若项目已经安装 TypeScript，可在仓库根目录使用下列示例。路径按实际位置替换，本轮使用本机已有的 TypeScript 6.0.3。

```sh
node engine/cocos-cli-2.0/research/m0-probe.cjs --typescript ./node_modules/typescript/lib/typescript.js
```

可选结果 `imports` 按当前 [Web 排除清单](../../2.4.15engine/gulp/tasks/engine.js#L42) 从 index.js 跟踪字面量相对 import、export 和 require。本次计入 397 个 JS、65 个 TS 和 1 个 JSON，462 个脚本的语法解析均无诊断。只发现两处未解析的相对引用，分别是 `./build/mappings` 与 `../../DebugInfos`，见第 2 节。此扫描不展开条件宏，不检查动态路径、裸模块名和类型语义，不能代替实际打包。

直接调用 [getUglifyOptions](../../2.4.15engine/gulp/util/utils.js#L51) 可以验证宏生成。启动实验在独立 Node VM 中执行原始 [CCGame.js](../../2.4.15engine/cocos2d/core/CCGame.js)、[CCDirector.js](../../2.4.15engine/cocos2d/core/CCDirector.js)、[builtins.js](../../2.4.15engine/cocos2d/core/asset-manager/builtins.js) 和 [cache.js](../../2.4.15engine/cocos2d/core/asset-manager/cache.js)。DOM、事件总线、帧时钟、GPU、资源读取、调度器、场景与释放使用受控替身。实验观察哪些分支被调用，无法衡量真实加载时间、像素或显存。

### 1.2 五组启动结果

| 请求 | 实验输入 | 实际走到的分支 | 读取目录 | 内置材质缓存命中 | 进入 onStart |
| --- | --- | --- | --- | --- | --- |
| Canvas | 有 internal | Canvas | 无 | 否 | 是 |
| WebGL | 无 internal | WebGL | 无 | 否 | 是 |
| WebGL | 两个目录均返回模拟对象 | WebGL | effects → materials | 是，仅模拟对象 | 是 |
| WebGL | 两次读取均报错 | WebGL | effects → materials | 否，记录两次错误 | 是 |
| WebGL | 能力检测通过，但模拟设备未返回 GL 上下文 | Canvas | 无 | 否 | 是 |

每组都在 `onStart` 内调用 `runScene`，随后人工推进两帧。共同顺序为 `注册输入 → engine_inited → 内置资源步骤 → game_inited → onStart → render(null) → 激活场景 → render(scene)`。只有最后一项向渲染器传入新场景。目录读取失败仍进入回调的原因见 [builtins.js](../../2.4.15engine/cocos2d/core/asset-manager/builtins.js#L45)，错误写入日志后仍调用后续步骤。

## 2. M0.1 · 从源码构建引擎

### 2.1 当前缺件及优先级

| 顺序 | 核对结果 | 后续处理与通过条件 |
| --- | --- | --- |
| 1 | [许可正文](../../2.4.15engine/licenses/LICENSE#L7) 对用 Creator 开发游戏工具和再分发有限制。[README](../../2.4.15engine/README.md#L40) 和包元数据标示 MIT，部分源码仍带限制头 | 核对来源相同的完整 2.4.15 发行材料，分别确认开发工具使用、修改、再分发与内置资源权限。记录适用条款，不能只根据包标签判断 |
| 2 | [renderer/enums.js](../../2.4.15engine/cocos2d/renderer/enums.js#L3) 直接导入 `./build/mappings`，该模块在本快照中缺失 | 在有权使用的同版完整来源中核对映射表和生成方法，保留来源和摘要。检查 13 个字段及与着色器元数据所用枚举值的一致性 |
| 3 | [包脚本](../../2.4.15engine/package.json#L7) 声明的 `build-mapping` 和 `build-chunks` 两个入口均未找到。引擎的 [.gitignore](../../2.4.15engine/.gitignore#L6) 命中 `build` 目录 | 将这两个入口和生成物分开核对。忽略规则能解释为什么文件可能漏收，无法证明丢失原因。只确认映射是当前可见的直接依赖 |
| 4 | 从引擎目录解析 48 个 devDependencies，当前 48 个都未解析到。尝试载入 gulpfile 首先报 `MODULE_NOT_FOUND: gulp` | 取得安装授权后在隔离目录固定 Node、包管理器与依赖版本，保存可复现锁文件。核对 [engine.js](../../2.4.15engine/gulp/tasks/engine.js#L31) 的 `fs-extra` 和 [watch.js](../../2.4.15engine/gulp/tasks/watch.js#L6) 的 `through`，两者都没有作为直接开发依赖声明 |
| 5 | 默认压缩构建传入的空参数会触发宏错误 | 先验证开发版，再从外部构建入口显式传递空选项对象验证压缩版。保留默认入口失败的复现记录 |

入口的最短依赖路径之一如下，每个箭头表示源码直接导入。

[index.js](../../2.4.15engine/index.js#L31) → [core/predefine.js](../../2.4.15engine/cocos2d/core/predefine.js#L13) → [core/renderer/index.js](../../2.4.15engine/cocos2d/core/renderer/index.js#L5) → [renderer/core/pass.js](../../2.4.15engine/cocos2d/renderer/core/pass.js#L4) → [renderer/enums.js](../../2.4.15engine/cocos2d/renderer/enums.js#L3) → 缺失的 `build/mappings`。

映射的 13 个字段是 `int`、`ivec2`、`ivec3`、`ivec4`、`float`、`vec2`、`vec3`、`vec4`、`mat2`、`mat3`、`mat4`、`sampler2D` 和 `samplerCube`。数字含义影响 [类型转换](../../2.4.15engine/cocos2d/renderer/types.js#L34) 与材质解析。任意从零编号可能通过打包却造成运行时类型错误。

另外两个疑似缺件已有解释。[CCDebug.js](../../2.4.15engine/cocos2d/core/CCDebug.js#L27) 引用的 `DebugInfos.json` 由构建任务从 [EngineErrorMap.md](../../2.4.15engine/EngineErrorMap.md) 生成。[ray.ts](../../2.4.15engine/cocos2d/core/geom-utils/ray.ts#L28) 中的 `IVec3Like` 是类型引用，有对应 [math.d.ts](../../2.4.15engine/cocos2d/core/value-types/math.d.ts#L45) 声明。二者应与真正的运行时导入缺失区分。

### 2.2 构建任务与宏

[gulpfile.js](../../2.4.15engine/gulpfile.js#L180) 提供下列独立任务。表中宏来自实际调用工具函数，产物名来自任务定义，当前没有生成这些文件。

| 任务 | 预期输出 | CC_BUILD | CC_PREVIEW | CC_DEBUG | CC_DEV |
| --- | --- | --- | --- | --- | --- |
| build-html5-dev | `bin/cocos2d-js.js` | true | false | true | false |
| build-html5-min 默认调用 | `bin/cocos2d-js-min.js` | 宏求值报错 | — | — | — |
| buildCocosJsMin 显式传 `{}` 的宏对照 | 同上 | true | false | false | false |
| build-html5-preview | `bin/cocos2d-js-for-preview.js` | false | true | true | true |

**压缩分支的复现路径**　[任务](../../2.4.15engine/gulpfile.js#L184) 将回调作为第 4 个参数传入。[buildCocosJsMin](../../2.4.15engine/gulp/tasks/engine.js#L153) 将可选宏参数设为 `null` 并在 [压缩阶段](../../2.4.15engine/gulp/tasks/engine.js#L194) 传下去。[getMacros](../../2.4.15engine/gulp/util/utils.js#L41) 直接读取 `flags.force_setting_support_jit`，探针复现了 `Cannot read properties of null`。开发版会合并 `{ debug: true }`。显式传 `{}` 已通过宏求值，压缩器与完整产物仍待测试。

**选择开发版作为首个基线**　它启用构建态反序列化，去除编辑器格式反序列化及指定的 3D 物理模块，且保留诊断信息。预览版加载路径和宏不同，详见 [引擎构建任务](../../2.4.15engine/gulp/tasks/engine.js#L108) 和 [deserialize.js](../../2.4.15engine/cocos2d/core/platform/deserialize.js#L14)。M0 用代码创建对象，不要求事先生成场景序列化数据。

### 2.3 安全的构建位置

构建需要工作副本。[buildDebugInfos.js](../../2.4.15engine/gulp/tasks/buildDebugInfos.js#L28) 写入当前目录的 `DebugInfos.json`。[create-bundler.js](../../2.4.15engine/gulp/util/create-bundler.js#L63) 会删除当前工作目录下指定的反序列化 JS 和 `value-types/*.js`，然后用 Browserify、Babel 和自定义转换处理 JS、TS、JSON。不要在研究快照或游戏项目根直接执行。

建议的实验顺序如下。

1. 取有授权且来源可追溯的完整快照，复制到独立构建目录。确认当前工作目录、目标路径和清理范围均在副本内，记录源文件差异。
2. 在副本核对依赖、类型映射和本地 Gulp 入口。优先使用锁定版本的本地工具，避免隐式安装或依赖 Creator 路径。
3. 单独运行 `build-html5-dev`，记录版本、命令、退出码、日志、产物大小和摘要。验证浏览器能够加载脚本并得到 `cc.ENGINE_VERSION === "2.4.15"`。
4. 开发版通过后再单独验证压缩入口和两种后端。将同一测试页面放入只含运行所需文件的静态目录复测，检查网络请求没有落入 Creator、旧工程或依赖目录。

## 3. M0.2–M0.4 · 浏览器、首场景与 Canvas

### 3.1 最小宿主

独立静态目录只放 `index.html`、编译出的引擎脚本、`bootstrap.js` 和一张自制的非对称测试图。固定画布为 960 × 640，初次实验让 CSS 尺寸等于设计尺寸，不加边框、旋转或页面缩放。加载顺序为 DOM 中的 Canvas、引擎脚本、启动脚本。无需复用旧工程的 `main.js`、`settings.js`、`library/`、`temp/` 或预构建游戏。

| 步骤 | 源码行为与宿主责任 |
| --- | --- |
| 载入引擎 | [index.js](../../2.4.15engine/index.js#L13) 建立全局 `cc`。[CCSys.js](../../2.4.15engine/cocos2d/core/platform/CCSys.js#L29) 在读取平台设置前检查 `window._CCSettings`。记录版本与缺失全局错误 |
| 初始化资源 | 游戏宿主先调用 [cc.assetManager.init](../../2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L372)。它会清空已有缓存和 bundle 注册表，不能在注册 internal 后再调用。Canvas 最小例无需预加载包 |
| 启动游戏 | [game.run](../../2.4.15engine/cocos2d/core/CCGame.js#L199) 设置配置，经过 prepare、可选的预览脚本加载，进入 [准备阶段](../../2.4.15engine/cocos2d/core/CCGame.js#L146)。正常构建的 `CC_PREVIEW` 为 false |
| 选择后端 | [渲染初始化](../../2.4.15engine/cocos2d/core/CCGame.js#L400) 为 HTML Canvas 创建容器，根据能力和配置选择后端。游戏随后注册输入，发出 `EVENT_ENGINE_INITED` |
| 初始化系统 | [Director](../../2.4.15engine/cocos2d/core/CCDirector.js#L48) 与 [View](../../2.4.15engine/cocos2d/core/platform/CCView.js#L137) 订阅引擎初始化事件。随后设置帧调度、处理内置资源、安排主循环、发出 `EVENT_GAME_INITED` 并进入启动回调 |
| 提交首场景 | 先构建未激活层级，完成组件、引用和事件绑定，再调用 `runScene`。使用场景实例，无需按名称查找 Bundle 内场景 |

### 3.2 最小文字场景实验草案

下例用于后续在开发版产物上验证原生路径。只使用引擎 2.4.15 API，将 TSX 和框架启动器留到后续阶段。页面需要事先提供 `<canvas id="game" width="960" height="640"></canvas>`。目前仅完成语法与源码核对。

```js
const surface = document.getElementById("game")
if (!surface || cc.ENGINE_VERSION !== "2.4.15") throw new Error("检查页面和引擎版本")
cc.assetManager.init({})
cc.game.run({
    id: surface, renderMode: 1, frameRate: 60, showFPS: false,
    registerSystemEvent: true, groupList: ["default"], collisionMatrix: [[true]]
}, () => {
    if (cc.game.renderType !== cc.game.RENDER_TYPE_CANVAS) throw new Error("未进入 Canvas 后端")
    const scene = new cc.Scene("M0")
    const root = new cc.Node("Canvas")
    root.parent = scene
    root.setContentSize(960, 640)
    root.setPosition(480, 320)
    const canvas = root.addComponent(cc.Canvas)
    canvas.designResolution = cc.size(960, 640)

    const counter = new cc.Node("Balance")
    counter.parent = root
    const label = counter.addComponent(cc.Label)
    label.fontSize = 40
    label.string = "100"
    cc.director.runScene(scene, null, () => {
        cc.director.once(cc.Director.EVENT_BEFORE_DRAW, () => {
            cc.director.once(cc.Director.EVENT_AFTER_DRAW, () => {
                console.log("M0 draw", cc.director.getScene().name, cc.renderer.drawCalls)
            })
        })
    })
})
```

**首帧时机**　[runScene](../../2.4.15engine/cocos2d/core/CCDirector.js#L480) 在当前帧的 `EVENT_AFTER_DRAW` 才调用 [runSceneImmediate](../../2.4.15engine/cocos2d/core/CCDirector.js#L398)。后者处理常驻节点、资源释放、旧场景销毁和新场景激活。[主循环](../../2.4.15engine/cocos2d/core/CCDirector.js#L104) 在绘制前调用 start、update、调度器和 lateUpdate。场景切换回调后，再等待属于该场景的一次绘制。日志和 drawCalls 只能辅助定位，仍需对照截图确认文字区域。

**坐标与相机**　HTML 的 canvas、`cc.Canvas` 组件和 Canvas 2D 渲染后端是三个不同概念。[CCCanvas.js](../../2.4.15engine/cocos2d/core/components/CCCanvas.js#L64) 在编辑器重置阶段才自动配置四边对齐的 Widget。上例显式设置根节点尺寸与中心。若要支持可变宽高，应配置 Widget 或在视口变化后同步更新根节点。[Canvas.start](../../2.4.15engine/cocos2d/core/components/CCCanvas.js#L181) 仅在非 Canvas 后端且缺少主相机时创建默认相机。WebGL 测试要等 start 执行后再检查主相机、可见分组和视口。

### 3.3 从图片到 Sprite

1. 在 `onStart` 后用 [loadRemote](../../2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L618) 读取测试服务器的同源 PNG URL。资源为静态样本，记录状态码、解码错误和尺寸。
2. [下载器](../../2.4.15engine/cocos2d/core/asset-manager/downloader.js#L39) 根据能力选择 Blob 或 DOM 图片路径。[工厂](../../2.4.15engine/cocos2d/core/asset-manager/factory.js#L8) 构造 Texture2D。使用 `new cc.SpriteFrame(texture)`，不要把文件路径字符串直接传给 [setTexture](../../2.4.15engine/cocos2d/core/assets/CCSpriteFrame.js#L484)。
3. 创建独立 Sprite 节点，指定尺寸模式、尺寸和位置，避免遮挡文字。检查 `spriteFrame.textureLoaded()`、帧尺寸和图片的四角标记。缺图必须产生可定位的错误，不能以背景色变化代替图片断言。
4. 明确持有贴图的模块，在切换场景后对称释放。测试图片加载过程中离开场景、共享图片仍有使用者、重复进入不重复请求三种情况。

## 4. M0.5–M0.6 · WebGL 材质与实际绘制

### 4.1 为什么启动成功也可能没有画面

[后端选择](../../2.4.15engine/cocos2d/core/CCGame.js#L368) 使用 `renderMode` 的 0 / 1 / 2 表示自动、Canvas、WebGL。[运行时常量](../../2.4.15engine/cocos2d/core/CCGame.js#L14) 则使用 0 / 1 表示 Canvas、WebGL。断言要比较 `cc.game.renderType === cc.game.RENDER_TYPE_WEBGL`。请求 WebGL 时，能力缺失可能直接报错，初始化后仍无上下文也存在 [回落到 Canvas 的分支](../../2.4.15engine/cocos2d/core/CCGame.js#L473)。两种情况均不能计为 WebGL 通过。

渲染器内部和资源管理器各有一套名为 builtin 的对象，作用不同。

| 位置 | 提供的内容 | 直接后果 |
| --- | --- | --- |
| [renderer/index.js](../../2.4.15engine/cocos2d/core/renderer/index.js#L9) | 默认纹理、空的 programTemplates 和 programChunks | 创建图形设备不代表已有精灵着色器 |
| [asset-manager/builtins.js](../../2.4.15engine/cocos2d/core/asset-manager/builtins.js#L76) | 清空旧缓存，Canvas 或没有 internal 时跳过。其他情况下按 effects、materials 顺序加载 | 缺包时仍会触发启动回调。提前写入缓存的对象可能被清理 |
| [CCMaterial.js](../../2.4.15engine/cocos2d/core/assets/material/CCMaterial.js#L156) | Canvas 返回新材质，WebGL 按前缀 `builtin-` 查找缓存 | [RenderComponent](../../2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L208) 默认查询 `builtin-2d-sprite` |
| [MaterialVariant.create](../../2.4.15engine/cocos2d/core/assets/material/material-variant.ts#L44) | 缺少源材质时返回 null | [Sprite](../../2.4.15engine/cocos2d/core/components/CCSprite.js#L491) 与 [Label](../../2.4.15engine/cocos2d/core/components/CCLabel.js#L687) 的渲染校验可能关闭绘制 |

本快照内未找到 `.effect` 和 `.mtl` 源文件。实验需要分别证明着色器可以链接、纹理和顶点数据可以正确提交、像素符合预期。不能将发现预编译资源的可能性当作已经拥有可发布的内置资源。

### 4.2 推荐实验顺序

**实验 A · 为最小场景显式设置材质。** 建议先独立编写只覆盖 2D Sprite 和系统字体 Label 的最小着色器及运行时描述，逐项验证下表。用自制测试纹理即可判断图像翻转、透明度和颜色通道。此路径无需先实现完整的 Creator 资源导入器。

| 顺序 | 需要构造的内容 | 源码约束 |
| --- | --- | --- |
| 1 | 渲染器初始化后准备 `cc.EffectAsset`，设置名称、shaders、techniques 和 passes | [EffectAsset.onLoad](../../2.4.15engine/cocos2d/core/assets/material/CCEffectAsset.js#L24) 向已经存在的程序库注册模板并解析 Effect。手工创建的实验对象需要显式完成这一步，经正常 [资源加载流程](../../2.4.15engine/cocos2d/core/asset-manager/load.js#L199) 创建的对象避免重复初始化 |
| 2 | 让 shader 名称与 pass.program 一致，提供 defines、uniforms、attributes 和 GLSL 源 | [ProgramLib.define](../../2.4.15engine/cocos2d/renderer/core/program-lib.js#L96) 接受 glsl1 或直接的 vert / frag。同名模板可能被忽略。首次取用程序时才会 [创建和链接](../../2.4.15engine/cocos2d/renderer/core/program-lib.js#L200) |
| 3 | 校对顶点格式、矩阵和采样器 | 参照 [2D 顶点格式](../../2.4.15engine/cocos2d/core/renderer/webgl/vertex-format.js#L36) 核对位置、UV0 与归一化颜色。[简单精灵](../../2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js#L84) 更新世界顶点，避免再次应用相同变换。透明阶段设置 [cc_matViewProj](../../2.4.15engine/cocos2d/renderer/renderers/forward-renderer.js#L316) |
| 4 | 指明透明渲染阶段、混合和深度策略，声明纹理属性 | [effect-parser.ts](../../2.4.15engine/cocos2d/core/assets/material/effect-parser.ts#L69) 默认阶段为 opaque。[Sprite](../../2.4.15engine/cocos2d/core/components/CCSprite.js#L455) 使用 texture 并检查 USE_TEXTURE，[Label](../../2.4.15engine/cocos2d/core/components/CCLabel.js#L788) 在普通 Web 路径设置字形纹理 |
| 5 | 通过 `cc.Material.create(effect, 0)` 创建材质，在子树激活前对每个渲染组件调用 `setMaterial(0, material)` | [材质创建](../../2.4.15engine/cocos2d/core/assets/material/CCMaterial.js#L187) 与 [材质设置](../../2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L198) 均有源码入口。检查各实例的材质变体、纹理绑定及实际渲染结果 |

先画一张四角颜色不同的 Sprite，再增加一段系统文字，最后验证不同纹理的两个实例互不污染。保留 shader 编译与链接日志、实际后端、画面和帧统计。显式材质成功仅覆盖这些组件，不能据此推断 Mask、Graphics、灰度和粒子材质已可用。

**实验 B · 验证可独立生成的 internal 包。** 若需要恢复默认材质契约，在初始化资源管理器之后、调用 `game.run` 之前注册由构建管线生成的 internal。给 effects 和 materials 建立可被 `loadDir` 识别的目录、类型、依赖和资产数据，逐项检查名称及持有关系。[原生 Web 下载器](../../2.4.15engine/cocos2d/core/asset-manager/downloader.js#L79) 同时请求配置文件与入口脚本。构建态需要与 [compiled 格式](../../2.4.15engine/cocos2d/core/platform/deserialize.js#L14) 兼容的数据。把源码文件放进目录并不能满足这些条件。

若 A 成功而 B 失败，保留 A 的渲染基线，集中定位配置、依赖、解码与缓存注册。若 A 在程序链接前失败，先修复映射或 shader 描述，再评估 B。两条路径均保持上游快照只读。

**后续实测**　样例采用实验 A 的 [显式材质](../m0/game/material.js)。初次运行出现黑屏，程序链接和绘制提交均为零。[相机默认阶段](../../2.4.15engine/cocos2d/core/camera/CCCamera.js#L162) 只有 opaque，而 pass 需要 transparent。为 [场景相机](../m0/game/game.js) 同时打开 [两个阶段](../../2.4.15engine/cocos2d/core/camera/CCCamera.js#L570) 后，首场景稳定绘制。实验 B 尚未实施。

## 5. M0.7–M0.8 · 输入、动画和浏览器验收

### 5.1 验收样例

草案使用场景 `M0` 和 `Result`。实际样例采用 `Harbor` 和 `Logbook`，领取按钮为 238 × 66，初始数字为 100。点击后数字只增加 10，飞星抵达后图标短暂放大并复原。切换后再返回，旧监听器应已释放。样例使用本地计数，排除登录、网络奖励和业务服务器对结果的影响。

通过 [CCInputManager](../../2.4.15engine/cocos2d/core/platform/CCInputManager.js#L368) 和 [CCView](../../2.4.15engine/cocos2d/core/platform/CCView.js#L952) 将浏览器输入转为设计坐标。[节点命中](../../2.4.15engine/cocos2d/core/CCNode.js#L2293) 涉及相机、逆世界矩阵、锚点、宽高和祖先遮罩。[触摸结束](../../2.4.15engine/cocos2d/core/CCNode.js#L468) 还会区分结束和取消。[Button](../../2.4.15engine/cocos2d/core/components/CCButton.js#L712) 只在可交互、层级内启用且已经按下时发出 click。直接发射 click 事件无法验证这条路径。

### 5.2 从节点位置反推浏览器坐标

选择按钮局部矩形内的可见点，考虑锚点后转世界坐标。WebGL 2D 场景使用实际渲染它的相机调用 [getWorldToScreenPoint](../../2.4.15engine/cocos2d/core/camera/CCCamera.js#L710)。Canvas 固定场景按设计空间取点。对未旋转、无额外 CSS 变换、无边框的首个样例，可逆推以下鼠标坐标。

```text
rect = canvas.getBoundingClientRect()
vp   = cc.view.getViewportRect()
dpr  = cc.view.getDevicePixelRatio()
xCSS = rect.left + (vp.x + screen.x * cc.view.getScaleX()) / dpr
yCSS = rect.top + rect.height - (vp.y + screen.y * cc.view.getScaleY()) / dpr
```

例如画布 CSS 大小 960 × 640，偏移为零，视口原点为零，设备倍率与两个缩放值相等，设计点 (480, 230) 对应 CSS 点 (480, 410)。由 Playwright 在页面点击这个位置，同时记录引擎实际收到的触摸点与目标节点。视口改变后重新测量。旋转、嵌套 iframe、页面滚动和 CSS 变换需要另外校准，避免把世界坐标当作屏幕坐标。

### 5.3 自动化测试设计

| 用例 | 输入 | 通过条件 | 需要保留的证据 |
| --- | --- | --- | --- |
| 独立启动 | 无 Creator、无旧工程缓存、静态服务冷启动 | 版本正确，限定资源全部来自测试目录，目标场景进入绘制 | 文件清单、版本、网络记录、页面错误 |
| Canvas | 显式请求模式 1 | 实际为 Canvas，标记图方向正确，文字清晰可见 | 实际后端、截图、关键区域像素 |
| WebGL | 显式请求模式 2 | 实际为 WebGL，程序链接成功，纹理、透明叠加和文字正确 | 上下文、链接日志、帧统计、截图 |
| 交互对照 | 两页均从 100 开始，仅点击一页 | 操作页出现一次 click 和 110，对照页仍为 100。动画有中间态且恢复 | 输入位置、事件顺序、两页前后截图 |
| 负例 | 禁用按钮、移出后松开、缺图、缺材质、WebGL 回落 | 不能误触发领取。错误可定位，回落不能通过 WebGL 测试 | 实际后端、异常、节点和请求记录 |
| 场景重入 | 切换并返回三次，再点击一次 | 场景正确，一次输入只触发一次处理，旧实例与资源持有记录有解释 | 场景轨迹、监听次数、资源清单 |

可借鉴 4.0 的 [真实鼠标输入](../../cocos-cli-4.0/static/game-tools/cocos-game-development/scripts/playtest-control.cjs#L26) 和 [无输入对照](../../cocos-cli-4.0/static/game-tools/cocos-game-development/web-playtest/replay.cjs#L228)。首版对齐相同尺寸、相同初始状态，按信号和超时等待。先等目标场景和必要贴图，再检查该场景完成绘制，最后截图检查关键区域。无人操作的对照页同样变化时，不能将结果归因于点击。

## 6. M0 完成判据与实测结果

| 阶段 | 本地 Web 开发版实测 |
| --- | --- |
| M0.1 源码构建 | 核对官方标签和许可文件，隔离副本含映射表。463 个模块生成开发版，重复构建摘要相同 |
| M0.2 独立启动 | HTTP 独立目录和断网单文件均进入首场景，版本为 2.4.15，编辑器与预览宏关闭 |
| M0.3 场景与相机 | 在 960 × 640 视口检查场景、WebGL 主相机、按钮位置和输入命中 |
| M0.4 Canvas | 观察到画布 drawImage 调用，截图中图片、文字与数字变化可见 |
| M0.5 材质 | 显式 Effect 和材质在 Chromium SwiftShader 上链接，Sprite 和系统字体 Label 可用 |
| M0.6 WebGL | 观察到实际 GL 绘制，首场景 12 次绘制调用，采样时 GL 错误码为 0 |
| M0.7 交互 | 真实点击、动画、三次场景往返与再次领取通过，未操作页保持原值 |
| M0.8 自动验收 | 六组成功路径与三种启动故障均符合预期。每次执行保留 JSON 与截图 |

完整证据和限制见 [M0 构建与验收记录](03-m0-acceptance.md)。压缩发布、通用开发工具授权及真机仍需单独处理。
