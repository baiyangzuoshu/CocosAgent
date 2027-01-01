# M0 兼容性矩阵

[开发计划](../开发计划.md) · [基准报告](baseline.md) · [固定输入](../tests/fixtures/manifest.json) · [逐帧差异](traces/diff.json)

对照 [Creator 2.4.15](../../engine/2.4.15engine/package.json) 与 [ECS 0.1.0 存档](traces/ecs.json)。下表的每项结论只适用于该行的输入和观察量。后续[调度与生命周期复验](runtime.md)、[注册脚本与预制体复验](scripts.md)单列。两端接口按作用对应，M0 尚未提供可直接运行 Creator 脚本的 `cc` 全局对象。

| 证据标记 | 平台、输入和验证方式 |
| --- | --- |
| Web · H | Windows x64，Chromium 159，WebGL 1，SwiftShader。`hello` 用实际场景和预制体，共 4 帧 |
| Web · O | 同一 Web 环境。`order` 用[第 56 课](../../learn_2.4cocoscreator/s56_sprite_submission/README.md)的树与两张纯色纹理，共 3 帧 |
| Web · L | 同一 Web 环境。`lifetime` 用父节点、子节点和旁支，共 4 帧 |
| Node | Node.js 24.15.0，只有 ECS 一端。见[内核测试](../tests/engine.test.js)与[导入变体](../tests/import.test.js)。无窗口设备、代用解码或文字绘制不能证明 WebGL 效果 |
| 源码 | 仅对照本地 2.4.15 快照和 ECS 源文件，未执行该分支 |

**已通过**表示该行限定的双端断言成立。**部分支持**表示已有子集或存在差异。**明确不支持**表示已有明确的跳过、报错或缺少接口。**未验证**表示没有足够的运行证据。原始记录见 [Creator](traces/creator.json)、[ECS](traces/ecs.json)，断言见[对照测试](../tests/trace.test.js)。

## 17 个引擎系统

按[内置调度表](../src/systems.js)与实测的 `native.phases` 排列。Creator 列给出同一行为所在的代码。一个 Creator 方法可以覆盖多个 ECS 系统，一个 ECS 系统也可能只实现该方法的一部分。

| 系统 | 2.4.15 入口 | ECS 入口 | 平台与输入 | 预期 | 实测与边界 | 状态 |
| --- | --- | --- | --- | --- | --- | --- |
| Update | [mainLoop](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L106)、[组件调度](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js) | [onUpdate](../src/lifecycle.js) | Web · H/O/L，步长 1/60 秒 | 按帧接受输入，已启用脚本收到更新 | 两端输入、步长一致。H 中仅 Creator 有 4 次脚本 update | 部分支持 |
| Commit | [deferredDestroy](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L196) | [commit](../src/systems.js) | Web · L3、H4 请求销毁 | 请求后仍有效，当帧绘制前退出 | 两端均为 true，提交时已移除被销毁的节点及其子树。只测此请求时点 | 已通过 |
| Animation | [AnimationManager](../../engine/2.4.15engine/cocos2d/animation/animation-manager.js) | [animate](../src/scene.js) | Node，`dy=10`，0.25 秒 | 运动更新局部坐标 | ECS 的 y 为 10。仅有周期运动与旋转，没有 Clip 采样对照 | 部分支持 |
| Hierarchy | [sortAllChildren](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3614)、[子树遍历](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L85) | [indexHierarchy](../src/scene.js) | Web · O，先建 A2，再建 A1 | 按同级 z 排序，子树连续 | O1 为 A、A1、A2、B、B1，O3 为 B、B1、A、A1、A2，两端相同 | 已通过 |
| Layout | [WidgetManager](../../engine/2.4.15engine/cocos2d/core/base-ui/CCWidgetManager.js#L34) | [layout](../src/ui.js) | Web · H，Canvas 和背景四边对齐 | 相同设计尺寸下中心对齐并覆盖采样点 | 两端中心均为 (480,320)，左下背景像素相同。自定义目标会跳过，未测屏幕适配策略 | 部分支持 |
| Labels | [TTF 排版](../../engine/2.4.15engine/cocos2d/core/renderer/utils/label/ttf.js#L302) | [labels](../src/ui.js) | Web · H1、H3，单行 Arial | 文本、实例化标签与像素一致 | 原标签受脚本影响。副本同为 Label，(214,190) 的颜色仍不同 | 部分支持 |
| Load | [AssetManager](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js)、[Bundle](../../engine/2.4.15engine/cocos2d/core/asset-manager/bundle.js) | [Textures.start](../src/assets.js) | Web · H，2 张 PNG 与 BundleMain | 首帧前图像可用，H3 可实例化 | 图片均显示。ECS 直接读源文件并预加载，未实现 Bundle API | 部分支持 |
| TextureUpload | [Texture2D](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js) | [upload](../src/assets.js)、[设备纹理](../src/device.js) | Web · O1、L3，两张 RGBA 纹理 | 纹理可见，引用随销毁减少 | L 中两端被引用图片数均由 2 降至 1。GL 存活句柄各自为 7→7 和 2→1 | 部分支持 |
| Transform | [getWorldMatrix](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L3175) | [transform](../src/scene.js) | Web · L2，父级位移、旋转 90°、缩放 (2,1) | 子级同帧继承变换 | 两端子矩阵均为 `[0,2,-1,0,540,380]`，新旧位置颜色一致 | 已通过 |
| Inheritance | [RenderFlow](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L85) | [inherit](../src/scene.js) | Web · O2/O3，A 透明度 0→255 | 子树随父级隐藏并恢复 | 隐藏时仅 B 和 B1 提交，三处原位置均为黑色，恢复后重现 | 已通过 |
| Collision | [CollisionManager](../../engine/2.4.15engine/cocos2d/core/collider/CCCollisionManager.js)、[Contact](../../engine/2.4.15engine/cocos2d/core/collider/CCContact.js#L86) | [detectContacts](../src/collision.js) | Node，圆与旋转矩形、停用、销毁 | 相交时进入、保持，分离时离开 | ECS 事件断言通过。没有对照 Creator 回调、分组矩阵与物理响应 | 部分支持 |
| Geometry | [普通精灵](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js)、[九宫格](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/sliced.js#L137) | [geometry](../src/scene.js) | Web · H 背景与 O 普通精灵 | 填充同样的几何和索引 | O 普通精灵一致。H 背景 Creator 54 个索引，ECS 6 个 | 部分支持 |
| Views | [Camera](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js) | [prepareViews](../src/render.js) | Web · H/O/L，单相机全屏正交，zoom 1 | 中心 (480,320)，逐帧清色 | 两端相机中心一致，O 和 L 旧位置清为黑色。只覆盖这一配置 | 已通过 |
| Cull | [子树过滤](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L85)、[渲染器](../../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js) | [cull](../src/render.js) | Web · O2，Node 离屏与掩码 | 跳过不可见项，保留顺序 | 两端 O2 可见列表一致。离屏 AABB、分组、多视图只在 ECS 做了专项测试 | 部分支持 |
| Batch | [批次判断](../../engine/2.4.15engine/cocos2d/core/components/CCRenderComponent.js#L245)、[ModelBatcher](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L135) | [batch](../src/render.js) | Web · O 三帧，H3 两个标签 | 相邻兼容图元合批，保持绘制顺序 | O 为 `[2,2,1] → [1,1] → [1,3,1]`。H3 两端分别为 4 批和 3 批 | 部分支持 |
| VertexUpload | [MeshBuffer](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/mesh-buffer.js#L89) | [WebGLDevice.upload](../src/device.js) | Web · H1/H2，静态复用 | 核实两端实际顶点区间和字节数 | ECS 内部计数 384→0 字节，两端都有 3 次绘制。没有拦截两端的缓冲上传量 | 未验证 |
| Submit | [gl.drawElements](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1368) | [WebGLDevice.submit](../src/device.js) | Web · O1/H1/H3 | GL 调用与批次对应，采样点一致 | O1 均提交 12、12、6 个索引。H 的索引、文字像素和 H3 绘制次数有差异 | 部分支持 |

## 场景、预制体和组件导入

[导入器](../src/creator.js)读取未编译的对象数组。[Creator 采样器](../tools/trace-creator.js)使用编辑器构建出来的 Web 数据。[ECS 采样器](../tools/trace-ecs.js)从同一批源文件读取。两条路径可比较最终行为，不能由此推出二进制格式互通。

| 对象或分支 | 2.4.15 入口 | ECS 入口 | 平台与输入 | 预期 | 实测与缺失时的行为 | 状态 |
| --- | --- | --- | --- | --- | --- | --- |
| `cc.SceneAsset`、`cc.Scene`、`cc.Node` | [反序列化](../../engine/2.4.15engine/cocos2d/core/platform/deserialize.js)、[Scene](../../engine/2.4.15engine/cocos2d/core/CCScene.js) | [plan](../src/creator.js)、[节点字段](../src/creator.js) | Web · H，Node 损坏引用 | 保留子树、位置、锚点、分组和活动标记 | H1 两端 Canvas 子树共 5 个节点，矩阵相同。根类型错误、组件归属冲突、子树环抛错。没有通用引用解析 | 部分支持 |
| `cc.Prefab`、`cc.instantiate` | [Prefab](../../engine/2.4.15engine/cocos2d/core/assets/CCPrefab.js)、[instantiate](../../engine/2.4.15engine/cocos2d/core/platform/instantiate.js) | [importCreator](../src/creator.js) | Web · H3/H4，`label.prefab` | 实例挂到 Canvas，次帧销毁 | 两端副本世界坐标 (240,190)，标签数 1→2→1。ECS 重新导入，未做嵌套、覆盖和引用重映射 | 部分支持 |
| `.meta` 子图与 UUID | [SpriteFrame](../../engine/2.4.15engine/cocos2d/core/assets/CCSpriteFrame.js) | [spriteFrames](../src/creator.js) | Web · H，Node 旋转变体 | 读取裁剪区域、绑定纹理 | Logo 的 u0 为 44/256，采样一致。旋转帧或缺少图像尺寸会抛错，非 sprite-frame 子项忽略 | 部分支持 |
| `_enabled=false` | [Component](../../engine/2.4.15engine/cocos2d/core/components/CCComponent.js)、[激活](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L219) | [禁用分支](../src/creator.js) | Node，禁用 Logo 和脚本 | 初始不参与更新与绘制，仍可重新启用 | ECS 导入时直接略过，未保留可启用实例，也不发未注册脚本警告 | 部分支持 |
| `cc.Canvas` | [Canvas](../../engine/2.4.15engine/cocos2d/core/components/CCCanvas.js) | [Canvas 分支](../src/creator.js) | Web · H，Node 初始 32×32 | 应用设计分辨率 | 两端 Web 画布为 960×640，Node 覆盖初始尺寸。未实现 fitWidth/fitHeight 策略 | 部分支持 |
| `cc.Camera` | [Camera](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js) | [Camera 分支](../src/creator.js) | Web · H，Node 透视与离屏变体 | 读取正交视口、缩放、掩码、背景 | H 正常。透视、目标纹理均发 `unsupported camera` 后跳过，只使用颜色清除位 | 部分支持 |
| `cc.Widget` | [Widget](../../engine/2.4.15engine/cocos2d/core/components/CCWidget.js) | [Widget 分支](../src/creator.js) | Web · H，Node 自定义目标 | 边距、居中与父级布局 | 四边贴齐样例可用。非空目标发 `custom widget target` 后跳过 | 部分支持 |
| `cc.CircleCollider` | [CircleCollider](../../engine/2.4.15engine/cocos2d/core/collider/CCCircleCollider.js) | [圆分支](../src/creator.js) | Node，半径 7、偏移 (3,4)、tag 5 | 导入形状和标记 | ECS 字段相符，同节点第二个碰撞器告警并跳过。未做双端碰撞回调对照 | 部分支持 |
| `cc.BoxCollider` | [BoxCollider](../../engine/2.4.15engine/cocos2d/core/collider/CCBoxCollider.js) | [矩形分支](../src/creator.js) | Node，尺寸 18×24、tag 9 | 导入大小与标记 | ECS 字段相符，未导入项目分组碰撞矩阵 | 部分支持 |
| `cc.Sprite` 普通与无边框拉伸 | [Sprite](../../engine/2.4.15engine/cocos2d/core/components/CCSprite.js) | [Sprite 分支](../src/creator.js) | Web · H，Node 缺失帧 | 根据 SpriteFrame、色值与模式生成几何 | Logo 与背景选点相同，背景几何简化。缺失 UUID 发 `unresolved SpriteFrame`，保留节点 | 部分支持 |
| 有边框九宫格、平铺、填充、非裁剪模式 | [Sprite 模式](../../engine/2.4.15engine/cocos2d/core/components/CCSprite.js) | [模式检查](../src/creator.js) | Node 边框、平铺与非裁剪，填充仅源码 | 根据模式构建网格 | 命中限制时发 `unsupported sprite mode` 并跳过 Sprite | 明确不支持 |
| `cc.Label` | [Label](../../engine/2.4.15engine/cocos2d/core/components/CCLabel.js) | [Label 分支](../src/creator.js) | Web · H，Node 无绘制器 | 读取字符串、字号、字体和颜色 | 支持单行居中，副本像素仍有偏差。没有绘制器时告警并跳过 | 部分支持 |
| 自定义脚本与未知类型 | [CCClass](../../engine/2.4.15engine/cocos2d/core/platform/CCClass.js)、[HelloWorld.js](../../2.4NewProject/assets/Script/HelloWorld.js) | [默认分支](../src/creator.js) | Web · H，类型 `280c3rsZJJKnZ9RqbALVwtK` | 实例化原类并绑定 `label` 和 `text` | ECS 发 `Canvas · skipped …`，没有脚本实例或回调，保留 `Label` | 明确不支持 |

## 样例所用的运行时 API

| 操作 | 2.4.15 入口 | ECS 入口 | 平台与输入 | 预期 | 实测与边界 | 状态 |
| --- | --- | --- | --- | --- | --- | --- |
| `cc.Class`、`cc.Component`、`properties`、`onLoad`、`update` | [组件激活](../../engine/2.4.15engine/cocos2d/core/node-activator.js#L219)、[调度](../../engine/2.4.15engine/cocos2d/core/component-scheduler.js) | [导入警告](../src/creator.js)、[onUpdate](../src/lifecycle.js) | Web · H1–H4 | onLoad 一次，update 四次 | 仅 Creator 有这五次脚本调用。ECS 的输入回调不计作脚本调用 | 明确不支持 |
| `cc.Label.string` | [Label](../../engine/2.4.15engine/cocos2d/core/components/CCLabel.js) | [Node.label](../src/index.js)、[光栅化](../src/ui.js) | Web · H，Node 修改标签 | 赋值改变文字并更新纹理 | 直接改 ECS 标签可更新。Creator 脚本的属性代理尚缺失 | 部分支持 |
| `loadBundle`、`Bundle.load` | [loadBundle](../../engine/2.4.15engine/cocos2d/core/asset-manager/CCAssetManager.js#L694)、[Bundle](../../engine/2.4.15engine/cocos2d/core/asset-manager/bundle.js) | [源文件入口](../src/creator.js) | Web · H3，BundleMain | 按包名和资源路径得到预制体 | 参考端从包中取出，ECS 由测试工具提供原始数组，缺少对应加载 API | 明确不支持 |
| `parent`、`setPosition`、`angle`、`setScale`、`getWorldMatrix` | [CCNode](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L2574) | [Node](../src/index.js)、[Transform](../src/scene.js) | Web · L1/L2 | 父子关系、变换与同帧矩阵生效 | 两端一致。ECS 用 `setParent`、`setAngle` 和 `read(Transform)` | 已通过 |
| `opacity`、`zIndex` | [opacity](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1360)、[zIndex](../../engine/2.4.15engine/cocos2d/core/CCNode.js#L1528) | [setOpacity、setZ](../src/index.js) | Web · O2/O3 | 隐藏子树、恢复并修改同级顺序 | 两端可见顺序、批次和选点均一致 | 已通过 |
| `Texture2D.initWithData`、`SpriteFrame`、`setContentSize` | [Texture2D](../../engine/2.4.15engine/cocos2d/core/assets/CCTexture2D.js)、[SpriteFrame](../../engine/2.4.15engine/cocos2d/core/assets/CCSpriteFrame.js) | [纹理请求](../src/assets.js)、[Node.sprite](../src/index.js) | Web · O/L，2×2 RGBA | 共享图片，按指定矩形绘制 | 两端被引用的图片数和纯色选点相同。ECS 通过纹理键和 `setSize` 完成 | 已通过 |
| `destroy`、`cc.isValid` | [CCObject](../../engine/2.4.15engine/cocos2d/core/platform/CCObject.js#L561) | [Node.alive](../src/index.js)、[destroy](../src/index.js) | Web · L3、H4 | 请求后有效，提交时失效 | 两端符合。未测 Creator 严格模式和销毁回调中的有效性 | 已通过 |

编辑器操作、原生 JSB、移动设备、小游戏、长时间内存与 GPU 性能均未验证。后续扩大支持范围时，保留本表的固定场景，并单独补充新输入、证据与验证平台。
