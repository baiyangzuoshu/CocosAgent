# 从 Creator 2.4.15 到自研 WebGL 游戏引擎

## 目标与边界

以浏览器中的 2D 游戏为第一阶段目标，采用 TypeScript、WebGL 2 和场景树组件模型。3D、物理、编辑器和原生平台留出扩展位置。若首个游戏以 3D 为主，应提前实现深度测试、网格和相机投影。

参考源码为 [engine/2.4.15engine](../../engine/2.4.15engine/README.md)。Creator 的 JavaScript 运行时包含 2D 和 3D 路径。下文的源码定位描述该版本的实现，目录设计和接口是自研方案。编辑器本体与完整原生宿主不在此快照内。本文依据静态源码与仓库专题资料，未新增运行时验证。

## 总体架构

```mermaid
flowchart TD
    Host[浏览器宿主] --> App[Game 启动与帧驱动]
    App --> Director[Director 场景与帧阶段]
    Director --> Life[节点激活与组件调度]
    Director --> Systems[计时器 动画 物理]
    Life --> Scene[Scene / Node / Component]
    Systems --> Scene
    Input[输入采集与事件分发] --> Scene
    Host --> Input
    Assets[资源加载与缓存] --> Scene
    Director --> Render[场景遍历与渲染数据]
    Scene --> Render
    Render --> Batch[批次与绘制列表]
    Batch --> GPU[WebGL 设备层]
    GPU --> Host
```

依赖方向建议保持单向。场景对象保存逻辑状态，渲染器读取场景并生成绘制命令。资源层创建和管理资源，GPU 层负责 WebGL 对象。浏览器 API 集中在宿主、输入、下载和 GPU 层，方便替换与定位问题。

| 模块 | Creator 2.4.15 源码入口 | 自研职责 |
| --- | --- | --- |
| 启动与帧驱动 | [CCGame.js](../../engine/2.4.15engine/cocos2d/core/CCGame.js)、[CCDirector.js](../../engine/2.4.15engine/cocos2d/core/CCDirector.js) | 初始化画布、选择设备、驱动帧、切换场景 |
| 场景对象 | [CCNode.js](../../engine/2.4.15engine/cocos2d/core/CCNode.js)、[CCScene.js](../../engine/2.4.15engine/cocos2d/core/CCScene.js)、[CCComponent.js](../../engine/2.4.15engine/cocos2d/core/components/CCComponent.js) | 父子关系、变换、组件、启用状态 |
| 生命周期 | [node-activator.js](../../engine/2.4.15engine/cocos2d/core/node-activator.js)、[component-scheduler.js](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js) | 激活传播、生命周期和每帧回调 |
| 定时调度 | [CCScheduler.js](../../engine/2.4.15engine/cocos2d/core/CCScheduler.js) | 按游戏时间执行计时器和注册的系统 |
| 输入 | [CCInputManager.js](../../engine/2.4.15engine/cocos2d/core/platform/CCInputManager.js)、[event-manager](../../engine/2.4.15engine/cocos2d/core/event-manager) | 转换坐标、命中测试、事件传播 |
| 资源 | [asset-manager](../../engine/2.4.15engine/cocos2d/core/asset-manager) | 清单、异步加载、依赖、缓存与释放 |
| 渲染组织 | [render-flow.js](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js)、[model-batcher.js](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js) | 遍历节点、生成顶点、合并批次 |
| 图形提交 | [forward-renderer.js](../../engine/2.4.15engine/cocos2d/renderer/renderers/forward-renderer.js)、[gfx](../../engine/2.4.15engine/cocos2d/renderer/gfx) | 相机绘制、材质状态、缓冲区和 GPU 调用 |

## 启动与一帧

Creator 的 `CCGame._runMainLoop` 请求帧，调用 `Director.mainLoop`。非编辑器分支依次执行组件 `start`、`update`、通用 Scheduler、组件 `lateUpdate`，随后处理延迟销毁并渲染。暂停逻辑更新时仍可进入绘制阶段。场景切换由 Director 负责，`runScene` 延迟到绘制结束，`runSceneImmediate` 直接执行切换流程。

自研引擎可采用以下帧顺序，并将其写成明确的 API 约定。

```text
requestAnimationFrame(timestamp)
  → 计算并限制 dt，处理输入队列
  → 执行待启动组件的 start
  → 组件 update(dt)
  → 固定步长系统按累积时间运行零次或多次
  → 计时器更新，组件 lateUpdate(dt)
  → 处理延迟销毁与待切换场景
  → 更新世界变换、收集渲染数据
  → 合并批次、提交 WebGL 绘制
  → 请求下一帧
```

此顺序是建议的自研约定。物理可使用 `accumulator += dt`，每次按固定 `step` 更新并扣除时间，限制每帧最大步数以避免卡顿持续放大。恢复页面时重置上次时间戳和累积时间。区分暂停帧驱动与暂停游戏逻辑，后者可继续绘制菜单。插值仅在需要平滑物理画面时加入。

## 场景树与生命周期

`Scene` 是根节点，`Node` 持有父节点、子节点、局部变换和组件。组件持有所属节点并实现所需回调。Creator 的节点激活器传播层级激活状态，组件调度器维护一次性与重复执行队列。定时器经通用 Scheduler 注册。参见[节点与场景](02-objects-and-scenes.md)和[脚本时序](03-scripts-and-scheduling.md)。

建议先实现以下对象。

| 对象 | 最小数据与操作 |
| --- | --- |
| Node | `parent`、`children`、`components`、`active`、`activeInHierarchy`、位置/旋转/缩放、世界矩阵、脏标记 |
| Component | `node`、`enabled`、是否已加载/启动、`onLoad`、`onEnable`、`start`、`update`、`lateUpdate`、`onDisable`、`onDestroy` |
| Scene | 根节点集合、场景标识、场景激活与销毁 |
| ComponentScheduler | 启动队列、更新队列、遍历期间的增删队列 |

`world = parentWorld × local`。修改局部变换时标记节点和子树的世界变换失效，按父到子顺序更新。节点换父时同时检查循环引用和层级激活状态。第一版可采用简单的脏标记传播，待测量到开销后再优化。

自研生命周期需确定 `onLoad` 何时触发、禁用后何时恢复，以及遍历时添加组件的生效时点。建议首次进入活动层级调用一次 `onLoad`，启用时调用 `onEnable`，首次更新前调用一次 `start`。禁用立即停止后续更新，遍历期间新增组件从下一帧开始更新。销毁排到安全阶段处理，并注销事件和计时器。以上为建议合同，Creator 的动态添加组件细节见脚本专题。

## 渲染从节点到像素

Creator 的 WebGL 路径中，`RenderFlow` 根据节点标记更新变换和渲染数据，渲染组件的 Assembler 写入缓冲区，`ModelBatcher` 在状态变化时结束批次。ForwardRenderer 按相机组织绘制，底层 GFX 最终调用 WebGL。Simple Sprite 的顶点与 UV 生成见 [simple.js](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js)。

```text
SpriteRenderer + SpriteFrame + Node.worldMatrix
  → 更新四个顶点、UV、颜色和索引
  → 按绘制顺序加入批次
  → 纹理或渲染状态变化时提交当前批次
  → 上传顶点/索引数据，绑定程序与纹理
  → gl.drawElements
```

建议分四层实现。

1. **渲染组件**保存 SpriteFrame、颜色、锚点、排序信息和材质引用。属性变化时标记几何或材质失效。
2. **几何生成**根据节点变换和 SpriteFrame 的裁剪、UV 生成顶点。第一版可直接使用世界坐标顶点和相机的视图投影矩阵。
3. **批处理**使用连续顶点和索引缓冲。批次条件至少包含程序/材质、纹理、混合、裁剪和渲染目标。缓冲容量不足也要提交。保持透明对象的绘制顺序。
4. **WebGL 设备**封装 shader 编译链接、纹理、VBO/IBO、VAO、状态绑定和 draw。缓存已绑定状态，资源销毁时释放 GPU 对象。

可先用位置、UV、RGBA 作为顶点格式，统一顶点布局与 shader 属性。透明混合要统一纹理是否预乘 alpha。处理索引类型与缓冲容量，避免索引溢出。画布 CSS 尺寸和实际像素尺寸分开管理，并处理 `devicePixelRatio`、窗口变化和 WebGL context 丢失/恢复。

## 相机、坐标与输入

将浏览器事件的客户区坐标转换为画布局部坐标，再结合视口、设计分辨率和相机变换得到世界坐标。节点命中测试使用逆世界矩阵转为局部坐标，再检查矩形。缩放、旋转、锚点和遮罩都需要纳入约定。

Creator 2.4 的节点事件支持捕获、目标和冒泡，相关入口见[输入专题](05-input-and-events.md)。自研第一版可使用 Pointer Events 统一鼠标与触摸，记录 `pointerId` 对应的目标节点，处理取消和指针移出。按显示顺序从顶层向下命中，支持停止传播。键盘输入独立维护按键状态，并在失焦时清理。

## 资源与场景加载

Creator 的资源管线将请求解析、下载、解析和依赖加载分开。`CCAssetManager` 的正常管线为 `preprocess → load`，预加载走下载管线。Bundle 的 `loadScene` 返回场景资源，Director 负责运行场景。资源对象缓存与下载结果缓存各有用途。见 [CCAssetManager.js](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js)、[load.js](../../engine/2.4.15engine/cocos2d/core/asset-manager/load.js) 和[资源专题](04-assets-and-loading.md)。

自研第一版可用构建时生成的 JSON 清单保存资源 ID、类型、URL 和依赖。运行时维护 `Map<AssetId, Promise<Asset>>` 合并并发请求，并单独保存成功加载的资源。失败后移除进行中的请求，允许重试。纹理完成解码后上传 GPU，SpriteFrame 保存纹理引用与 UV 区域。

场景文件保存节点 ID、父 ID、变换、组件类型及属性、资源 ID。反序列化先创建对象，再解析对象和资源引用，依赖就绪后激活场景。加载失败保留当前场景并报告失败资源。资源释放可从显式引用计数开始，明确场景、组件和常驻对象各自持有的引用；纹理最后一个引用释放时才删除 GPU 对象。

## 目录建议

```text
src/
  platform/       # canvas、帧请求、尺寸与浏览器事件
  core/           # Game、Director、生命周期、计时器
  scene/          # Scene、Node、Component、序列化
  math/           # 向量、矩阵、矩形和坐标变换
  input/          # 指针、键盘、命中与事件传播
  assets/         # 清单、加载器、缓存、引用管理
  render/
    components/   # SpriteRenderer、Camera
    geometry/     # 顶点与 UV 生成
    batching/     # 批次、绘制顺序
    webgl/        # Device、Program、Buffer、Texture
  systems/        # 动画、碰撞与后续物理适配
```

第一版无需实现 Creator 的全局 `cc` 命名空间、类注册装饰器、完整 Bundle 系统或通用渲染管线。使用 ES 模块和显式依赖注入即可。编辑器可以在场景格式稳定后复用运行时对象，增加层级面板、属性面板和场景保存。

## 实现顺序与验收

| 阶段 | 实现 | 可观察的验收结果 |
| --- | --- | --- |
| 1 | 画布、帧循环、WebGL 设备、shader | 显示一个三角形，调整窗口后画面尺寸正确 |
| 2 | 矩阵、Node、场景树、正交相机 | 父节点移动带动子节点，旋转与缩放正确 |
| 3 | 纹理、SpriteFrame、SpriteRenderer | 加载图片并显示裁剪后的精灵 |
| 4 | 组件激活、调度、销毁 | 启停与动态增删不造成重复回调或残留对象 |
| 5 | 批处理、材质状态、透明排序 | 同状态精灵合批，顺序与混合结果正确 |
| 6 | 输入、命中、事件传播 | 旋转和缩放后的按钮可点击，拖动与取消正常 |
| 7 | 资源清单、场景加载、引用释放 | 切换场景后共享纹理仍可用，独占资源可释放 |
| 8 | 计时器、动画、碰撞 | 完成一个可玩的小游戏并记录帧耗时和绘制次数 |

先记录 CPU 帧耗时、绘制次数、批次数、纹理与缓冲区用量。出现性能问题时再按数据决定是否引入对象池、脏节点列表、动态图集或实例化绘制。UI 可先复用节点和精灵；复杂布局、富文本、骨骼动画和物理后端按游戏需求加入。

若扩展 3D，增加四元数和 4×4 变换、透视相机、网格、深度与剔除、材质参数和不透明/透明绘制队列。灯光、阴影和蒙皮需要额外的着色器与资源格式设计。Creator 的 3D 和物理实现可参阅[渲染专题](06-graphics-rendering.md)与[物理专题](09-physics-and-spatial.md)。

## 源码阅读路线

先读[启动与帧循环](01-startup-and-frame.md)、[对象与场景](02-objects-and-scenes.md)、[脚本时序](03-scripts-and-scheduling.md)，再沿[资源](04-assets-and-loading.md)、[输入](05-input-and-events.md)、[渲染](06-graphics-rendering.md)追踪一次加载、点击和绘制。需要 UI、动画与发布时继续阅读[UI](07-ui-system.md)、[动画](08-animation-and-effects.md)和[发布与原生](10-publishing-and-native.md)。
