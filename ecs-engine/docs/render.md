# M5 渲染管线

[开发计划](../开发计划.md) · [CPU 测试](../tests/render.test.js) · [浏览器采样](../tools/trace-render.js) · [原始记录](benchmarks/m5-render.json)

## GPU 调用与像素

0.9.1 新增[纯变换帧批次复用](frame-performance.md)。[新版本的完整 WebGL 采样](benchmarks/m8-render.json)包含关闭与开启复用时的逐字节对照。下表保留 M5 当时的验证结果。

Windows x64、Node.js 24.15.0、ECS 0.6.0、Chromium 159、WebGL 1 / SwiftShader。使用 64×64 独立画布，拦截 `bufferSubData` 的偏移和实际字节数，以及 `drawElements` 的索引数。每帧将拦截结果与引擎统计对照。颜色和遮罩用 `readPixels` 核对。

| 用例 | 实测 |
| --- | --- |
| 5 个同纹理精灵 | 首帧上传 640 B，静止 0 B。只改第三个的颜色，偏移 256 B，上传 128 B，一次绘制 30 个索引 |
| 第三个精灵改用反色材质 | 上传 0 B，1 批变为 3 批，红色变为青色 |
| 两层矩形遮罩 | 进入两层 → 绘制 → 依次退出 → 绘制同级精灵。6 次调用，交集内红色，两处交集外为黑色，同级蓝色未被遮住 |
| 32×32 离屏输出到 64×64 主画布 | 先运行生产纹理的相机，再提交读取它的相机，上下选点正确。生产相机改为读取自身输出时拒绝提交 |
| Sprite 组装 | 九宫格 54 个索引，局部平铺 36 个索引。条形、径向、旋转与未裁剪模式分别核对覆盖区域或颜色 |

八个精灵交替使用两张 2×2 RGBA8 纹理，保持透明顺序。与单纹理路径逐字节比较整幅输出。

| 方案 | 绘制次数 | 首帧顶点上传 | 原始纹理 | 新增图集及首次上传 | 不同字节 |
| --- | --- | --- | --- | --- | --- |
| 默认单纹理 | 8 | 1,024 B | 32 B | 0 | 基准 |
| 16×16 动态图集 | 1 | 1,024 B | 32 B | 1,024 B | 0 |
| 两个纹理槽位 | 1 | 1,152 B | 32 B | 0 | 0 |

静态帧三种方案的顶点和图集上传均为零。图集额外占用纹理内存，多纹理路径每顶点多一个 Float32 表示槽位。表格按有效数据尺寸计算，不含驱动分配、着色器和帧缓冲开销。小样本只能证明在这个输入上的调用量和像素差异。

## 实现与限制

- [组装器](../src/sprite-geometry.js)在局部坐标中生成裁剪、未裁剪、九宫格、平铺、条形与径向片段，映射旋转 UV。径向扇形用一个有效三角形和一个退化三角形复用索引缓冲。每个平铺 Sprite 上限 65,536 块。参照 [普通精灵](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js)、[九宫格](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/sliced.js)、[条形填充](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/bar-filled.js)和 [SpriteFrame UV](../../engine/2.4.15engine/cocos2d/core/assets/CCSpriteFrame.js#L669)。
- [渲染帧](../src/render.js)的 `changes` 分开记录几何、颜色、UV、材质、绑定、可见列表和相机变化。`ranges` 是相邻重写四边形合并后的字节区间。容量增长、上下文恢复与绘制失败恢复都使下一次上传覆盖有效区间。变化帧仍遍历可见项来判断变化。每批 `first/count` 以四边形为单位，`reason` 给出相机起点、材质、混合、掩码、纹理槽位、索引上限或模板切换原因。
- [Renderer](../src/renderer.js)接受 `new Engine({ rendering: { incremental: true, textureSlots: 1, atlasSize: 0 } })`，默认禁用图集和多纹理合批。可选 1–4 个槽位。图集采用单页与一像素外扩，候选集合变化时重建，保留原图，放不下的纹理沿用原绑定。`engine.renderer.material(name, { shader, blend })` 支持 sprite、gray、invert 和 alpha、add、opaque 的组合。
- `node.mask()` 使用节点矩形和世界变换生成模板栈。`engine.renderTarget(key, width, height)` 创建离屏纹理，`node.camera({ target })` 负责写入。每个相机对应一次 Pass，`frame.passes` 记录读写、视口、清屏和实际次序。单个离屏目标限一个写入者，不支持跨帧反馈。模板只支持非反转矩形。
- [设备](../src/device.js)执行视口、纹理绑定、混合、模板与索引绘制。参照 [RenderFlow](../../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L85)、[ModelBatcher](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L135)和 [Device](../../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1368)。单批 16,383 个四边形，超过上限拆批。边界在 CPU 端用多个实体和单个平铺 Sprite 分别复验。实际上下文恢复、半透明覆盖和五精灵顺序由[浏览器回归](../tools/browser-check.js)复验。

## 复跑

在 `ecs-engine` 运行 `npm.cmd test`、`npm.cmd run trace:render` 和 `npm.cmd run test:web`。按 [README](../README.md) 设置已有浏览器环境。最新记录写入 `.m5/render.json`。

M0 包含旧的顶点上传量和九宫格简化行为。[历史采样器](../tools/trace-ecs.js)显式设置 `incremental: false` 和 `spriteFrames(entries, { legacy: true })`，用 `npm.cmd run trace` [复验存档](benchmarks/m5-diff.json)。默认运行时保留增量上传和完整 Sprite 组装，分别由本报告、已注册脚本和场景切换测试验证。两组配置的证据分开保留。
