# ECS 2D

这是一个独立的 JavaScript 2D 引擎。它按本仓库 Creator 2.4.15 Web 运行时的可观察行为和场景格式设计。引擎可以直接在浏览器中渲染，也可以在 Node.js 中只执行 CPU 管线。

[引擎架构图](docs/architecture.md) · [17 个系统的依赖图](docs/frame-schedule.svg) · [开发计划与验收标准](开发计划.md)

**当前版本为 0.9.1，M0–M8 已按 2D Web 范围完成验收。** [独立 Web 构建与迁移报告](docs/release.md)覆盖工程扫描、脚本注册、依赖打包和空目录部署。正式入口与报告页均在 Windows Chromium 中通过鼠标和模拟触控测试。本轮跳过手机真机测试。

只有位置、旋转或缩放变化且可见顺序保持不变时，0.9.1 会复用绘制批次。[整帧性能报告](docs/frame-performance.md)比较 6 种负载下的 17 个系统耗时、上传和回收。运行 `npm.cmd run bench:frames` 测无窗口设备，使用 `npm.cmd run bench:frames:web` 加测真实 WebGL 调用。

在 `ecs-engine` 目录执行以下命令，打开[独立示例](http://127.0.0.1:4316/)。点击“进入画廊”和“返回首页”验证同一 Engine 内的场景切换。发布时可将生成的 `.m8/web/index.html` 和它引用的版本目录一起复制到静态站点。

```powershell
npm.cmd run build:web
npm.cmd run preview:web
```

**M8 已完成。** [双场景 Web 工程](examples/two-scenes/project.json)使用原始 HelloWorld 脚本和 Label 预制体。运行 `npm.cmd run trace:release` 可复验独立部署、场景往返、切换标签页与重载。见[浏览器实测记录](docs/benchmarks/m8-release.json)。

**M7 已完成。** [动画、物理和音频](docs/simulation.md)使用同一固定时钟。30、60、120 Hz 输入序列的刚体终点、动画和接触事件一致，浏览器已验证首次点击解锁和释放。

**M6 已完成。** [输入与 UI](docs/ui.md)覆盖指针、键盘、事件传递、滚动列表、交互控件、设计分辨率和字形复用。

**M5 已完成。** [渲染管线](docs/render.md)覆盖区间上传、Sprite 模式、矩形遮罩、离屏输出和两种合批优化。

**M4 已完成。** [资源管理与场景切换](docs/resources.md)支持按 UUID 合并请求、预加载、切换失败恢复、常驻节点、嵌套 Prefab 与实例覆盖。[100 轮 A → B → A](docs/benchmarks/m4-switches.json)在同一 Engine 上逐次复核引用和 WebGL 句柄。

**M3 已完成。** [场景、Prefab 和脚本](docs/scripts.md)支持显式模块注册、对象引用、脚本执行顺序、导入回滚和场景快照。示例已运行原始 HelloWorld 脚本。[四组浏览器验证](docs/benchmarks/m3-scripts.json)包括修改文本、未注册与损坏引用。

**M2 已完成。** [调度与生命周期](docs/runtime.md)说明读写冲突检查、命令日志、固定步长、事件和异步交付。真实 Creator 2.4.15 Web 与 ECS 的[三帧生命周期](docs/benchmarks/m2-lifecycle.json)观察一致。

**M1 已完成。** [存储与查询报告](docs/storage.md)说明组件注册、持久 ID、跨 World 校验、独立变化读者与批量遍历，附 1,000 到 50,000 个实体的基准。运动和碰撞系统已接入批量遍历。[M1 双端复验](docs/benchmarks/m1-diff.json)没有新增差异。

**M0 已完成。** [基准报告](docs/baseline.md)记录 Creator 2.4.15 Web 与 ECS 各 11 帧的实测结果。[兼容性矩阵](docs/compatibility.md)可按 17 个系统、导入分支和样例 API 查阅。五精灵排序和父子变换及销毁样例通过对照，HelloWorld 的首个差异是 ECS 未执行原脚本的 `onLoad`。

## 运行

在仓库根目录执行以下命令。需要 Node.js 20 或更新版本，预览和内核测试均无需安装依赖。

```powershell
node ecs-engine/tools/serve.js
```

访问 [本地预览](http://127.0.0.1:4315/)。也可以在命令后追加端口号。服务只绑定本机，向浏览器提供本引擎的源码、示例和七个指定的 Creator 示例资源。

- **云海航线**　点击目标位置或用方向键移动飞机。晶体是独立的碰撞实体，拾取由碰撞进入事件触发。观察动画、碰撞、可见性和绘制批次。
- **Creator 场景**　读取原始 [helloworld.fire](../2.4NewProject/assets/Scene/helloworld.fire) 及两份纹理元数据。静止时矩阵更新、几何更新和顶点上传都应归零，GPU 仍提交三个批次。调整相机缩放或图标透明度可以观察变化。项目通过元数据注册原始 [HelloWorld.js](../2.4NewProject/assets/Script/HelloWorld.js)，首帧标签显示 `Hello, World!`。
- **合批实验**　复现[第 56 课的树形顺序](../learn_2.4cocoscreator/s56_sprite_submission/README.md)。最后两个父子分支在同一个相机中绘制，顺序为 A、A1、A2、B、B1。保持默认参数时批次大小依次为 2、2、1。将 A 的透明度设为零后，只剩 B 和 B1 两批。

画面下方可以选择节点。在 Creator 场景和合批实验中，也可以直接点选画面。Hierarchy 存储行从 0 开始，绘制序号从 1 开始，显示第一台相机中的可见顺序。选择 A1 和 A2，观察后创建的 A1 如何排在 A2 前面。节点本身未绘制时显示横线。

单步每次推进 1/60 秒。正常运行按浏览器帧时间累积，每次显示最多模拟 5 步，渲染一次。系统耗时是采样区间内 JavaScript 执行的平均值，包含向 WebGL 提交的时间。GPU 执行耗时需要另外测量。

## 从空场景开始

在自己的页面中放置 `<canvas id="stage"></canvas>`，以 ES module 引入引擎。下面的代码可直接放进本项目 `demo/` 下的模块，纹理数据来自内存。

```js
import { Engine, Transform } from '../src/index.js';

const engine = new Engine({
  canvas: document.querySelector('#stage'), width: 960, height: 640
});
const root = engine.node('Scene');
engine.node('Camera', root).setPosition(480, 320).camera({ background: 0x142136 });

const texture = engine.texture('white', {
  width: 1, height: 1, data: new Uint8Array([255, 255, 255, 255])
});
const carrier = engine.node('Carrier', root).setPosition(480, 320);
const child = engine.node('Square', carrier)
  .setPosition(90, 0).setSize(72, 72)
  .sprite(texture, { color: 0x83e6cd })
  .collider({ shape: 'box', width: 72, height: 72 });

engine.onUpdate = ({ time }) => carrier.setAngle(time * 45);
engine.step(0);
console.log(child.read(Transform), engine.stats);
engine.start();
```

本地坐标的正 Y 向上，角度以度为单位，逆时针为正。相机节点的位置表示画面中心。节点锚点决定矩形相对节点原点的位置。颜色使用 RGB 整数，透明度范围为 0 到 255。节点拾取使用左下角为原点的逻辑像素坐标，调用 `engine.pick(x, y)` 返回覆盖该点的顶层四边形对应的节点，透明贴图内部没有逐像素命中测试。

调用 `engine.pause()` 暂停模拟，`engine.resume()` 恢复，`engine.stop()` 停止浏览器帧循环，`engine.step(deltaSeconds)` 手动推进，`engine.dispose()` 释放设备资源和纹理。用 `new Engine()` 运行同一套变换、碰撞、可见性和批处理系统，默认无窗口设备只统计预计提交的批数。

## 引擎内部

| 数据和执行 | 实现入口 | 运行约束 |
| --- | --- | --- |
| 实体、注册与调度 | [ecs.js](src/ecs.js) | 实体归属和代际校验、持久 ID、单组件序列化、结构锁与系统异常定位 |
| 组件、查询与变化追踪 | [storage.js](src/storage.js) | 类型元数据、稀疏索引、数值列连续存储、查询缓存及多消费者独立读取 |
| 系统与依赖 | [systems.js](src/systems.js) · [schedule.js](src/schedule.js) | 阶段产出与组件、共享资源、外部副作用分开声明 |
| 提交、时间和生命周期 | [commands.js](src/commands.js) · [timeline.js](src/timeline.js) · [lifecycle.js](src/lifecycle.js) | 每模拟步提交一次结构变化，按显示帧记录同步点 |
| 主循环和节点接口 | [index.js](src/index.js) | Node 只保留引擎与实体编号。调用接口时读写 ECS，最终通过调度图推进 |
| 层级、动画、世界变换 | [scene.js](src/scene.js) | 父优先计算矩阵，绘制单独维护按兄弟 z 和到达次序排列的深度优先索引 |
| 属性动画、音频 | [animation.js](src/animation.js) · [audio.js](src/audio.js) | 轨道和 Tween 写入 ECS 字段，播放实例使用 Voice 实体，缓冲与总线单独管理 |
| 自动布局、标签 | [ui.js](src/ui.js) | 父级边距与节点锚点决定局部变换。标签内容或尺寸变化时更新纹理 |
| 碰撞与刚体 | [collision.js](src/collision.js) · [physics.js](src/physics.js) | 按 x 轴扫描候选对，组矩阵和双向掩码过滤，传感器只发事件，动态刚体按父优先顺序回写 |
| 图像和纹理 | [assets.js](src/assets.js) | 纹理是实体。解码结果只在同步点交付，重用编号时检查代数 |
| 视图、裁剪、合批 | [render.js](src/render.js) | 每个相机各自裁剪。按视图、模板层级、材质、掩码和纹理槽位形成有序批次 |
| 图形设备 | [device.js](src/device.js) | 单个流式顶点缓冲区、静态索引缓冲区、WebGL 1 着色器和 drawElements |
| 工程数据导入 | [creator.js](src/creator.js) | 读取未编译的场景或预制体、节点索引、SpriteFrame UUID 和裁剪矩形 |

### 一帧的关键约束

1. `Update` 运行输入与用户逻辑。查询期间可以改已有数据，新增或删除组件请用 `world.commands`。`Commit` 先执行命令，再按最新父子关系递归销毁整棵子树。该阶段以后请求的销毁在下一次 Commit 生效。
2. 调度图根据 `reads` 与 `writes` 中的阶段产出名称以及 `before`、`after` 生成单线程拓扑序。每个阶段产出只能有一个生产者。`access.read/write` 声明实际字段范围，检查未排序的读写冲突。初始化后可用 `engine.schedule.compile()` 查看顺序。读写声明需要显式提供，运行时不分析函数体。
3. 动画、层级和布局完成后计算世界矩阵。局部变换的版本与父节点的世界矩阵版本共同决定是否需要更新。父子激活和透明度沿另一组版本传播。数据静止时跳过整轮变换与几何扫描。
4. `Collision` 在摄像机裁剪前生成当前模拟步的 `engine.contacts.events`。每个事件带有 `type`、`a`、`b`、`tagA`、`tagB`。离开事件可能指向已销毁的实体，使用前先检查 `world.alive(id)`。注册示例见 [Collect 系统](demo/scenes.js)。
5. 每个相机维护自己的有序可见实体和批次。每个四边形占四个顶点和六个索引，单批上限为 16,383 个四边形，超出时另起一批。静态帧复用顶点缓冲区。动态帧重新核对可见列表，只上传有变化的连续顶点区间。
6. `engine.texture(key, source)` 以 key 去重，source 可为 URL、Canvas、图像、RGBA 字节对象或返回这些数据的同步工厂。引用随 `node.sprite()`、`node.removeSprite()` 和节点销毁调整。最后一个引用释放后，在收集阶段回收。预加载后始终未引用的纹理可用 `engine.textures.drop(id)` 回收。WebGL 上下文恢复后由下一帧重新上传。

`node.read(type)` 和 `world.get(id, type)` 返回快照，改值请用节点方法或 `world.set`。组件的行号可能由于移除时的末行换位而变化，禁止跨帧缓存行号或列引用。场景节点的父子关系、Sprite 引用及生命周期应通过 Node 接口管理。运行时数字句柄只在所属 World 内有效，存档引用应使用持久 ID。纹理键和节点名称使用字符串。

单个系统需要扫完整个查询结果时，可使用同步的 `world.forEach([Motion, Local], visit)`。需要中途退出时可用 `for…of` 遍历 `world.query(Motion, Local)`。两者共享结构锁和匹配缓存。多个系统监听同一组件时，各自创建 `world.watch(Local)`，每次 `read()` 只推进该读者的进度。[使用例子和测量结果](docs/storage.md)

### 添加自己的系统

```js
import { component, Local } from '../src/index.js';

const Spin = component('Spin', { speed: 0 });
child.set(Spin, { speed: 90 });
engine.schedule.add('Spin', {
  after: ['Animation'], before: ['Layout'],
  access: { read: ['component.Spin.speed', 'component.Local.angle', 'resource.clock.dt'],
    write: ['component.Local.angle'] }
}, ({ world, dt }) => {
  for (const id of world.query(Spin, Local)) {
    const angle = world.get(id, Local).angle + dt * world.get(id, Spin).speed;
    world.set(id, Local, { angle });
  }
});
```

### 2.4.15 数据和源码对照

原始快照保留在 [2.4.15engine](../engine/2.4.15engine/)。本实现不需要加载 Creator 运行时，也不修改编辑器场景、原始 UUID 或缓存。快照自身适用其[许可文件](../engine/2.4.15engine/licenses/LICENSE)。

| 原始行为 | 本地参考 |
| --- | --- |
| 逻辑更新、延迟销毁与绘制边界 | [CCDirector.js](../engine/2.4.15engine/cocos2d/core/CCDirector.js#L106) |
| 局部变换和兄弟节点排序 | [CCNode.js](../engine/2.4.15engine/cocos2d/core/CCNode.js#L710) |
| 父级透明度、组掩码、子节点递归访问 | [render-flow.js](../engine/2.4.15engine/cocos2d/core/renderer/render-flow.js#L85) |
| Widget 布局和碰撞状态转换 | [CCWidgetManager.js](../engine/2.4.15engine/cocos2d/core/base-ui/CCWidgetManager.js#L34) · [CCContact.js](../engine/2.4.15engine/cocos2d/core/collider/CCContact.js#L86) |
| 精灵锚点、索引与相邻批次 | [simple.js](../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/simple.js#L49) · [render-data.js](../engine/2.4.15engine/cocos2d/core/renderer/webgl/render-data.js#L57) · [model-batcher.js](../engine/2.4.15engine/cocos2d/core/renderer/webgl/model-batcher.js#L135) |
| 绘制范围与设备提交 | [base-renderer.js](../engine/2.4.15engine/cocos2d/renderer/core/base-renderer.js#L418) · [device.js](../engine/2.4.15engine/cocos2d/renderer/gfx/device.js#L1368) |

导入使用 `importCreator(engine, records, { frames, parent })`。records 是解析后的 `.fire` 或 `.prefab` 数组，frames 由 `spriteFrames([{ meta, url }])` 生成。返回 root、按对象索引查找的 nodes、components、instances 及 warnings 和 diagnostics。实际调用见 [creator 示例](demo/scenes.js)。没有浏览器时可注入 `decode` 与 `renderLabel` 以替代浏览器图像解码和系统字体绘制。

目前支持 2D 节点、正交相机、Canvas 设计尺寸、直接父级 Widget、旋转与裁剪 SpriteFrame、普通和九宫格、平铺与填充 Sprite、单行与多行 Label、多个圆或矩形碰撞器。默认物理后端做离散检测和简单法向冲量响应。仅运行工程显式注册的脚本，支持的 `cc` 子集和往返范围见[脚本报告](docs/scripts.md)。任意自定义着色器、复杂文本排版、连续碰撞检测、骨骼动画、原生 JSB、编辑器插件及完整 Creator 工程构建不在此版本的支持范围内。

## 验证

从仓库根目录执行。下面各组测试也可以在 `ecs-engine` 目录用 `npm test` 一次运行。

```powershell
node ecs-engine/tests/engine.test.js
node ecs-engine/tests/storage.test.js
node ecs-engine/tests/runtime.test.js
node ecs-engine/tests/import.test.js
node ecs-engine/tests/scripts.test.js
node ecs-engine/tests/resources.test.js
node ecs-engine/tests/render.test.js
node ecs-engine/tests/ui.test.js
node ecs-engine/tests/simulation.test.js
node ecs-engine/tests/build.test.js
node ecs-engine/tests/frames.test.js
node ecs-engine/tests/trace.test.js
```

[内核测试](tests/engine.test.js)包含真实场景、预制体和纹理元数据。[存储测试](tests/storage.test.js)用 Map 逐步复核 5,000 步操作。[导入变体](tests/import.test.js)只改内存副本。[基准测试](tests/trace.test.js)校验输入摘要、已保存的双端记录和故障定位。[运行时测试](tests/runtime.test.js)核对系统冲突、命令、时间和生命周期。[脚本测试](tests/scripts.test.js)运行原始项目模块、变体和多实例往返。[资源测试](tests/resources.test.js)复验依赖、撤销和切场景。各组均可离线运行。输入与渲染专项见[UI 测试](tests/ui.test.js)及[渲染测试](tests/render.test.js)。

[模拟测试](tests/simulation.test.js)复核父级变换、写入优先级与场景回收。[构建测试](tests/build.test.js)检查依赖遗漏、版本稳定性、发布目录和实际脚本。运行 `npm.cmd run trace:simulation`、`npm.cmd run trace:release` 可复验浏览器结果，发布测试需要支持 `connectOverCDP({ noDefaults: true })` 的 Playwright 与完整版 Chromium。

在 `ecs-engine` 目录执行 `npm run bench:storage` 可重测[存储基准](tools/bench-storage.js)。输出为本地的 `.m1/storage.json`，不会改写[已保存的测量值](docs/benchmarks/storage.json)。

在 `ecs-engine` 目录用 `npm run trace:replay` 重放[已保存的记录](docs/traces/)。如需重新采样，先按[基准报告](docs/baseline.md)准备本机 Creator 2.4.15、Playwright 与 Chromium，再执行 `npm run trace:build` 和 `npm run trace`。新记录写到被 Git 忽略的 `.m0/`，不会覆盖基准文件。

独立的示例浏览器回归从仓库根目录运行，使用可选的现有 Playwright 与 Chromium 环境。

```powershell
node ecs-engine/tools/browser-check.js
```

若 Playwright 位于其他目录，可通过 `PLAYWRIGHT_PATH` 指定包目录，通过 `CHROMIUM_PATH` 指定可执行文件。可选的 `SCREEN_DIR` 指向已有目录，保留四张浏览器截图。[浏览器测试](tools/browser-check.js) 启动独立的本地临时服务，检查实际的绘制调用、颜色混合、静态帧、场景切换、控制输入、WebGL 上下文恢复及窄屏排版。使用 Chromium 软件渲染进行验证，不能据此推断真机性能。
