# M0 行为基准报告

**结论**　M0 的四项验收已完成。两套运行时各执行 3 个场景、11 帧。五精灵排序与父子变换及销毁的 7 帧在约定的比较字段上全部相同。HelloWorld 的 4 帧共出现 19 条字段差异，第一条是脚本 `onLoad` 未执行。M0 保留这些差异，供后续改动复验。

[兼容性矩阵](compatibility.md) · [固定输入](../tests/fixtures/manifest.json) · [Creator 逐帧记录](traces/creator.json) · [ECS 逐帧记录](traces/ecs.json) · [差异明细](traces/diff.json) · [开发计划](../开发计划.md)

## 1. 双端实测

### 原始场景与预制体 · hello

[helloworld.fire](../../2.4NewProject/assets/Scene/helloworld.fire) 将脚本的 `label` 指向序列化对象 11，`text` 为 `Hello, World!`。场景标签的初始值和 [label.prefab](../../2.4NewProject/assets/BundleMain/label.prefab) 的标签值都是 `Label`。

| 帧与操作 | Creator 2.4.15 Web | ECS 0.1.0 Web | 观察结果 |
| --- | --- | --- | --- |
| 1，首次绘制 | `onLoad → update`，文字 `Hello, World!` | 自定义类被跳过，文字 `Label` | 首个偏差在 `Lifecycle /Canvas callbacks[0]` |
| 2，静止 | `update`，3 次绘制 | 3 次绘制，矩阵和四边形重算数、顶点上传字节数均为 0 | 两端仍实际提交绘制 |
| 3，实例化副本 | 4 批，索引数 `[54,6,6,6]` | 3 批，索引数 `[6,6,12]` | `/Canvas/Copy` 的文字均为 `Label`，世界位置均为 (240,190) |
| 4，销毁副本 | 剩 5 个节点和 1 个标签，3 批 | 剩 5 个节点和 1 个标签，3 批 | 两端均在本帧提交前移除副本 |

19 条差异由 5 次脚本回调缺失、4 次标签文本差异、4 组绘制索引数量差异、4 次原标签像素差异、1 组批次划分差异和 1 次副本像素差异组成。重复帧分别计数。

- **脚本。** [原脚本](../../2.4NewProject/assets/Script/HelloWorld.js)在 `onLoad` 中执行 `this.label.string = this.text`。ECS [导入器](../src/creator.js)给出 `Canvas · skipped 280c3rsZJJKnZ9RqbALVwtK`，没有建立脚本实例。第 1 帧 (393,140) 两端分别为 `[253,253,253,255]` 和背景色 `[27,38,46,255]`。[M3 注册脚本](scripts.md)另行验证这条路径。
- **背景几何。** 背景是无边框的 `_type=1` 精灵。[2.4.15 九宫格组装器](../../engine/2.4.15engine/cocos2d/core/renderer/webgl/assemblers/sprite/2d/sliced.js#L137)定义 16 个顶点与 54 个索引，ECS 在[导入](../src/creator.js)后按单四边形绘制，使用 6 个索引。两端的背景 (4,4)、Logo 透明处 (480,370) 都是背景色，Logo (528,369) 均为 `[139,145,154,255]`。几何差异归 M5。
- **标签与合批。** 第 3 帧 ECS 的两个相邻标签文字、尺寸、字号和字体相同，[标签系统](../src/ui.js)按这些值复用纹理，[批处理](../src/render.js)把它们合为一批。Creator 的两段文本不同，实测分成两批。副本在两端的文字与矩阵都相同，(214,190) 却分别是背景色与白色。单点证据不足以判断字体、基线或取样哪一项造成偏差。M3 修复脚本后先重测合批，M6 再核对两端的实际字形与排版。

### 五精灵绘制顺序 · order

按[第 56 课](../../learn_2.4cocoscreator/s56_sprite_submission/README.md)的层级、同级 z 和纹理关系在两端构造场景。H1 与 H2 是不同的 2×2 RGBA 纹理。A2 先于 A1 创建，A1 的 z 更小。两端逐帧结果相同。

| 帧与操作 | 可见顺序 | 每批精灵数 | 每次 drawElements 的索引数 |
| --- | --- | --- | --- |
| 1，初始 | A → A1 → A2 → B → B1 | `[2,2,1]` | `[12,12,6]` |
| 2，A 透明度为 0 | B → B1 | `[1,1]` | `[6,6]` |
| 3，恢复 A，B 的 z 改为 −1 | B → B1 → A → A1 → A2 | `[1,3,1]` | `[6,18,6]` |

第 1 帧 A2 与 B 跨父节点合批。两端的索引缓冲字节偏移分别是 `[0,24,48]` 和 `[0,0,0]`。ECS [在每批切换顶点属性起点](../src/device.js)，复用从 0 开始的索引。偏移量仅在同端回归中比较。第 2 帧 A、A1、A2 原位置都读到黑色，第 3 帧恢复各自原色。

### 父级变换和同帧销毁 · lifetime

| 帧与操作 | 两端共同结果 | 可见图元 | 被引用的不同图片数 |
| --- | --- | --- | --- |
| 1，P 的局部位置 (−80,0)，Child 为 (40,0) | Child 世界位置 (440,320) | Child、Peer | 2 |
| 2，P 改为 (60,−20)，旋转 90°，缩放 (2,1) | Child 世界矩阵 `[0,2,-1,0,540,380]`，旧位置变黑 | Child、Peer | 2 |
| 3，更新时先改 P 姿态再请求销毁 | 请求后立即查询仍有效，绘制列表和帧末节点快照都已移除 P 与 Child | Peer | 1 |
| 4，静止 | 两个旧位置保持黑色，Peer 仍为 H2 | Peer | 1 |

Creator 的 [mainLoop](../../engine/2.4.15engine/cocos2d/core/CCDirector.js#L106) 在更新结束后、绘制前执行延迟销毁。ECS 在 [Commit](../src/systems.js) 依据最新关系展开待销毁子树。本次 M0 测试只确定这两个观察点。[M2 独立探针](runtime.md)另行对照了 `lateUpdate`、`onDisable` 和 `onDestroy` 中的有效性。

**资源口径。** 每帧 `resources` 统计 Canvas 子树内的节点、图片精灵、标签和被精灵引用的不同图片，包含隐藏但仍存活的对象。文字纹理单独归入设备统计。`native.liveGLTextures` 为目标 Canvas 的 WebGL 纹理创建数减去已删除的句柄数，包含引擎内置资源，在帧末、页面释放前采集。

| 输入 | Creator 存活 GL 纹理 | ECS 存活 GL 纹理 | 可得出的结论 |
| --- | --- | --- | --- |
| hello | 6、6、7、6 | 3、3、3、3 | 副本移除后两端都回到各自首帧值 |
| order | 7、7、7 | 2、2、2 | 透明度变化没有释放纹理 |
| lifetime | 7、7、7、7 | 2、2、1、1 | 失去场景引用与删除 GPU 纹理的时机可以不同。参考端合成纹理由采样器创建，未显式销毁纹理资产 |

这些计数还不足以判断长期内存泄漏、显存大小或场景卸载后的回收情况。M4 要用重复切场景与异步请求另行验证。

## 2. 怎样复验

在仓库根目录打开 PowerShell。以下命令使用已有工具，无需执行安装命令。

### 离线核对已保存的记录

需要 Node.js 20 或更新版本。`npm test` 同时读取本仓库的样例和上游版本信息。单独执行 `trace:replay` 只读取清单与已保存的 JSON，不启动编辑器或浏览器。

```powershell
Set-Location ecs-engine
npm test
npm run trace:replay
```

预期输出为 `hello 4 frames, 19 differences`、`order 3 frames, 0 differences`、`lifetime 4 frames, 0 differences` 和 `0 changes from the recorded baseline`。末行表示本次结果与保留的行为基准一致。前面的 19 条差异仍然存在。

### 用本机 Creator 和浏览器重新采样

从上一步的 `ecs-engine` 目录继续。需要已安装的 Windows 版 Creator 2.4.15、可用的 Playwright 和支持 SwiftShader 的 Chromium。默认编辑器位置如下。如果 Node 已能解析 `playwright`，且 Playwright 能找到对应浏览器，可省去两个可选的环境变量。

```powershell
$env:CREATOR_EXE = 'D:\Cocos\Creator\2.4.15\CocosCreator.exe'
# 可选，换成本机已经安装的包目录和可执行文件
# $env:PLAYWRIGHT_PATH = 'D:\tools\node_modules\playwright'
# $env:CHROMIUM_PATH = 'D:\tools\chromium\chrome-headless-shell.exe'
npm run trace:build
npm run trace
npm run test:web
```

1. [构建工具](../tools/build-reference.js)校验版本和 16 个源文件，只向新的 `.m0/creator-*` 工程副本复制清单内文件，含脚本和原有的 `.meta`。按原场景 UUID 构建 `web-mobile` 调试包，禁用 source map 与 MD5 文件名。构建完成后检查启动脚本、引擎、物理库与 BundleMain 配置，写入 `.m0/reference.json`。原工程、引擎快照、UUID 均保持不变。
2. [运行器](../tools/trace-runner.js)为每个案例打开新页面，只放行采样所需的本机文件。先由[参考端](../tools/trace-creator.js)读取构建结果，再由 [ECS 端](../tools/trace-ecs.js)直接加载 `src/` 和样例。输入不变时可复用构建，只运行 `npm run trace`。若需查看浏览器控制台，运行前设置 `$env:M0_DEBUG='1'`。
3. [比较器](../tools/compare-traces.js)读取 `.m0/creator.json`、`.m0/ecs.json`，生成 `.m0/diff.json`。也可执行 `node tools/compare-traces.js <Creator记录路径> <ECS记录路径>`。`trace:replay` 也会重写本地差异文件。`docs/traces/` 中的三份基准始终只读。
4. [浏览器回归](../tools/browser-check.js)单独核验 ECS 示例、混色、拾取、静态帧与上下文恢复。它不替代双端对照。

**失败与更新。** 缺失帧、清单指纹不符、双端环境不一致或 GL 记录损坏时比较器拒绝比较。请以当前命令退出状态为准，失败时旧文件可能仍在。新增差异、原有差异消失、两端同步偏离原值或同一端设备计数改变都会触发非零退出。先看 `changesFromBaseline[0]`，再对照对应案例的 `first` 和 `differences`。确认行为变化符合对应里程碑后，保留旧输入与记录，单独审核并更新三份证据、断言和本报告。缓存与构建结果由 [Git 忽略规则](../.gitignore)排除。

## 3. 采样方法与限制

| 项目 | 固定条件 |
| --- | --- |
| 版本 | Windows x64，Node.js 24.15.0，Playwright 1.66.0-alpha-2026-11-18，Chromium 159.0.8154.6，无头 WebGL 1 / SwiftShader |
| 参考端 | 由已安装的 Creator 2.4.15 构建，启动时再次校验 `cc.ENGINE_VERSION`。本地 [2.4.15 快照](../../engine/2.4.15engine/)用于查阅源码，没有将快照替换进编辑器 |
| 输入摘要 | [清单](../tests/fixtures/manifest.json)包含工程设置、场景、脚本、预制体、PNG、元数据的 SHA-256 和全部操作。文本将 CRLF 转为 LF，PNG 逐字节校验。清单指纹为 `00815aa3169c94b89d4c1f0802da38e26cf5d6586e26785d0bd52016d2d714f0` |
| 运行时代码 | 记录内 `engineSHA256` 分别标识参考端的 `cocos2d-js.js` 与 ECS 按文件名排序、统一换行后的 `src/*.js` 摘要表，方便追溯版本 |
| 视图 | 960×640，DPR 1，单个正交相机，世界中心 (480,320)，缩放 1，黑色清屏，关闭动态图集和统计面板 |
| 帧号和输入 | 每场景从 1 起，步长 1/60 秒。场景和所需资源就绪后手动推进 `director.mainLoop` 与 `engine.step`。清单操作分别在 `EVENT_BEFORE_UPDATE` 和 `engine.onUpdate` 注入 |
| 容差 | 时间步绝对误差 ≤ 10⁻⁸ 秒，六个矩阵分量各 ≤ 0.0001，RGBA 每通道各 ≤ 2。标签内容、顺序、数量和事件逐项精确比较 |

**对齐清屏设置。** [Camera 默认清除深度和模板](../../engine/2.4.15engine/cocos2d/core/camera/CCCamera.js#L151)。连续手动推进时，合成场景首次试跑留下了上一帧的颜色。最终两组合成场景沿用真实场景的 `clearFlags=7`，ECS 映射其颜色位。两端重采后再核对隐藏、移动和销毁位置。未改引擎、真实场景或放宽容差。

**采样点。** 参考端保留构建的脚本、原有调度器、资源加载器和渲染器。H 直接启动导出的场景，O/L 在场景激活前换入程序构造的树。采样器在页面内观察组件方法、`_checkBacth` 和 `_batchedModels`，ECS 读取当帧视图的 `visible`、`batches` 和调度顺序。[公共探针](../tools/trace-probe.js)拦截目标画布的实际 GL 调用，并从左下角为原点的坐标读回指定像素。每批图元总数须与可见列表一致，每帧批次数须与绘制次数一致。上述私有接口和对应关系限定在本版本的单相机、单 Pass 样例。

**字段约定。** `callbacks` 记录 HelloWorld 的实际脚本调用，激活期间的 `onLoad` 归入首个有效帧。当前 ECS 不实例化脚本，该数组为空。M3 接入脚本时需把实际回调接入探针。`events` 单独记录输入与提交边界，`native.phases` 保留各端的原生阶段名。节点按唯一场景路径对齐，跳过场景容器，矩阵顺序为 `[a,b,c,d,tx,ty]`。相同路径的节点不能重复，重名兄弟、改名和跨父迁移需要后续的持久标识。

**如何读第一条差异。** 案例之间没有共享时钟，优先看每个案例的 `first`。总表按清单顺序取第一个非空案例。帧内依次核对时间步、脚本回调、操作事件、节点存在性与矩阵和文字、可见列表、批次、索引、像素、资源。系统名指出首次观察到偏差的位置。具体原因仍需结合源码和其他字段判断。两端内部阶段名、GL 偏移、设备纹理数与 ECS 统计只与各自保存的基准比较。

## 4. 验收证据与后续顺序

| 证据类型 | 本轮结果 |
| --- | --- |
| 实际 Web 构建与运行 | 对独立副本执行两次 Creator 构建。最终配置下重复采样，第二次构建后的双端记录和差异 JSON 与保存版本逐字节一致。编辑器出现过日志清理权限及在线服务提示，均未阻止本地构建与运行 |
| ECS 浏览器专项 | 三个示例通过，五精灵实际 3 次绘制、隐藏后 2 次，混色读回 `[127,0,128,255]` 和 `[255,0,0,255]`，上下文恢复通过 |
| Node 与模拟 | [13 项内核测试](../tests/engine.test.js)及 [5 项导入变体](../tests/import.test.js)通过。后者只改内存副本，不在 Creator 中运行这些异常场景 |
| 记录回放与故障注入 | [11 项对照测试](../tests/trace.test.js)通过。在记录副本中交换 A1/A2，命中 `order 第 1 帧 Hierarchy /Canvas/A/A1 visible[1]`。把子节点矩阵滞后一帧，命中 `lifetime 第 2 帧 Transform /Canvas/P/Child matrix` |
| 源码与尚未验证项 | 见[矩阵](compatibility.md)。未核验编辑器交互、完整项目迁移、真机、原生平台、全部像素、长期泄漏和硬件 GPU 性能。固定时间步与软件光栅化不能用来估算真实帧率 |

### M0 发现的存储风险与 M1 优先顺序

以下按误写数据、漏读变化、优化成本的影响排序。下表记录 M0 的历史行为。[M1 存储验收](storage.md)已复核这些风险，当前实现见 [World](../src/ecs.js) 和 [Pool](../src/storage.js)。

| 优先级 | 观察与证据 | M1 应先建立的断言 |
| --- | --- | --- |
| 1 · World 归属与实体身份 | Node 实测两个空 World 的首个编号都是 1。将甲的裸编号传给乙的 `set`，乙的第一项会被改写。[Node.setParent](../src/index.js)已有归属检查，裸编号无法区分来源 | 先覆盖跨 World 传参、槽位复用、过期写入、换位删除和列扩容，明确持久 ID、运行时句柄和行号的边界 |
| 2 · 变更和消费者 | Node 实测写入不同值时 `Pool.version` 增长，同值写入保持不变，删除也增加同一个版本。[纹理引用计数](../src/assets.js)直接写列，实测引用数 0→1 时该池版本仍为 2 | 分开结构和字段变化。明确哪些内部计数可观察，核对两个消费者各自的读取进度和同值写入行为 |
| 3 · 查询与性能 | 源码显示 `query` 每次按池大小排序、逐项求交，迭代锁通过 `finally` 释放。还没有缓存失效或存储策略的测量数据 | 用固定种子与 Map 参考模型逐步比对，覆盖提前退出和抛错，再测稳定遍历、稀疏交集和频繁增删 |

复现优先级 1 的原型风险可在 `ecs-engine` 目录运行以下只操作内存的命令。0.1.0 当时输出 `1 1 2`。从 0.2.0 起会在 `b.set(x,C,...)` 处拒绝跨 World 写入。

```powershell
node --input-type=module -e "import { World, component } from './src/index.js'; const a=new World(), b=new World(), x=a.create(), y=b.create(), C=component('C',{n:0}); b.set(y,C,{n:1}); b.set(x,C,{n:2}); console.log(x,y,b.get(y,C).n)"
```

[M1 双端复验](benchmarks/m1-diff.json)已重跑这三组输入，没有新增可观察差异。脚本、资源包、渲染几何、文本排版分别在 M3、M4、M5、M6 继续验收。
