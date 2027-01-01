# M0 构建与验收记录

[总体架构](01-architecture.md) · [原快照研究](02-m0-standalone-engine.md) · [样例与复验命令](../m0/README.md)

**结论**　2026-12-29，Windows 桌面 Web 开发版通过 M0 的本地技术验收。使用完整的 2.4.15 JS 引擎源码构建《星潮灯塔》，HTTP 分文件和断网单文件均可交互。Playwright 在 Chromium 中跑通六组成功路径，并识别三种启动故障。

**决定**　保留独立源码副本、八张原创图片、手写 2D 材质和两场景样例作为后续对照。将通用工具和分发所需授权列为独立待决事项。下文路径均相对 [m0/](../m0/)，生成物仅保存在本地。

## 1. 源码与许可

| 来源 | 核查结果 |
| --- | --- |
| [上游 2.4.15 标签](https://github.com/cocos/cocos-engine/tree/2.4.15) | `git ls-remote` 解析到 [cbbfa85937965792f9188f44b13721905b08c090](https://github.com/cocos/cocos-engine/commit/cbbfa85937965792f9188f44b13721905b08c090)。递归树未截断，741 个文件，无子模块 |
| 本机 2.4.15 发行源码 | 首次从已有的 `resources/engine` 读取。发行版省略上游 `test/` 下的 100 个文件。其余 641 个逐项核对，633 个文件通过内容摘要比对，另 6 个差异限于文本格式，2 个是版本标识 |
| 版本差异 | 标签中 `package.json` 为 `2.4.0`、`predefine.js` 为 `2.0.0 alpha`。发行版两处均为 `2.4.15`。准备脚本仅在归一化副本中处理这两个占位值。运行时另验 `cc.ENGINE_VERSION` |
| [仓库研究快照](../../2.4.15engine/) | 609 个文件。相对发行源码，缺少 32 个文件，均位于 `cocos2d/renderer/build/`。统一换行后另有 33 个文件存在差异。例如 [bundle.js](../../2.4.15engine/cocos2d/core/asset-manager/bundle.js#L1) 缺少发行版对 Config 的导入。因此构建采用经核验的整份副本，原快照保持只读 |

**许可核验**　固定提交的 [README](https://github.com/cocos/cocos-engine/blob/cbbfa85937965792f9188f44b13721905b08c090/README.md) 和 [package.json](https://github.com/cocos/cocos-engine/blob/cbbfa85937965792f9188f44b13721905b08c090/package.json) 标注 MIT。[licenses/LICENSE 正文](https://github.com/cocos/cocos-engine/blob/cbbfa85937965792f9188f44b13721905b08c090/licenses/LICENSE) 与发行版对应文件字节相同。正文授予以开发游戏为限的使用许可，明确限制使用 Creator 软件开发其他游戏制作工具，也未授予发布、分发、再许可或出售 Creator 副本的权利。

据此，M0 仅记录本机开发和测试游戏的结果。不能由 MIT 标签推定取得制作通用 CLI、集成或再分发该引擎的权利。推进这些用途前，应由权利方明确适用授权，或选用权利清楚的运行时。未使用编辑器内置材质包。构建保留许可声明并复制随附许可文件，源码副本、依赖和产物均在 [Git 忽略范围](../m0/.gitignore) 内。

## 2. 补齐映射并隔离构建

[准备脚本](../m0/prepare.cjs) 对输入逐文件归一化，按相对路径排序并计算清单摘要。它排除顶层 `.git/`、`node_modules/`、`test/`、`bin/` 和生成文件 `DebugInfos.json`，拒绝缺失映射、文件清单不符和源码树内的符号链接。首次准备写入临时目录，经复核后改名为 `.work/engine/`。复验时指定仓库研究快照，脚本如期拒绝，已有独立副本仍通过校验。

| 核查对象 | SHA-256 |
| --- | --- |
| 官方及发行版原始 `licenses/LICENSE` | `e7f477789c66764234fb867e7557b0fecbf8c4c6f0be792b97d8d18ff308f0ee` |
| 工作副本 `licenses/LICENSE`，统一末尾换行 | `7966a3c7457b39ac5f85cd26cb47a41441e50fd0ee594174bf8dbdf153f525e1` |
| 641 个文件的本地归一化清单 `.work/source.sha256` | `55cf957db27b9f17ac35ddb112f87c94518e53a1089d21b8c5b70f4e6749a19a` |
| [上游 mappings/index.js](https://github.com/cocos/cocos-engine/blob/cbbfa85937965792f9188f44b13721905b08c090/cocos2d/renderer/build/mappings/index.js) 及工作副本，57,155 字节 | `2817ac808ef10396da980441b5e92977f3b681f0025513fe00e81763c131c060` |

**映射来源**　副本的 `cocos2d/renderer/build/` 中有 4 个 mappings 文件、27 个 chunks 文件和 `build-mapping.js`。生成脚本以 `mappings/offline-mappings.ts` 为入口，使用 Rollup 生成 CommonJS 文件。M0 直接使用同版已核验的 `mappings/index.js`。未重新生成映射，未调用该版本缺失的 `build-chunks` 入口。

[renderer/enums.js](../../2.4.15engine/cocos2d/renderer/enums.js#L3) 需要的 13 个类型均已解析，数值如下。精灵和文字共用的采样器取 `sampler2D = 29`。

| 类型 | 对应值 |
| --- | --- |
| int、ivec2、ivec3、ivec4 | 5、6、7、8 |
| float、vec2、vec3、vec4 | 13、14、15、16 |
| mat2、mat3、mat4 | 18、22、26 |
| sampler2D、samplerCube | 29、32 |

**构建环境**　Node.js 24.15.0。复用本机已有的 JS 工具包，在 `m0/node_modules/` 内保存独立依赖和内部链接。直接版本见 [package.json](../m0/package.json)。构建检查 14 个直接构建依赖的真实路径和版本，以及 CommonJS 模块缓存中的路径。Playwright 单独用于验收。本轮未下载依赖、修改全局环境或启动 Creator。

[构建脚本](../m0/build.cjs) 以独立副本为当前目录，先按上游任务生成 `DebugInfos.json`，再从 `index.js` 调用原版 Browserify 和 Babel 转换，沿用开发版的六项排除。检查打包模块路径均在副本内且包括类型映射。最后将上游 `getUglifyOptions('build', { debug: true })` 交给 Terser 5 的异步接口。该路径避开旧版 Gulp 包装任务，构建期间有一次 `Buffer()` 弃用警告。

| 输出 | 实测 |
| --- | --- |
| 开发构建宏 | `CC_BUILD=true`、`CC_DEBUG=true`、`CC_EDITOR=false`、`CC_DEV=false`、`CC_PREVIEW=false` |
| `dist/cocos2d-js.js` | 463 个模块，4,946,582 字节。重复构建 SHA-256 相同，均为 `5b82ce1f569ac46b554e1e05ddee81dda7a2128c5eaf591323182d3c9da2574c` |
| `dist/standalone.html` | 本次 5,528,571 字节，SHA-256 为 `761300b7e44723ff526cf473c413eee76395874b65d47a3b656e30ea8e97f4b9` |
| `.work/build.json` | 源码与许可摘要、类型映射、Node 和工具版本、实际宏、模块清单和引擎摘要 |

## 3. 从 HTML 到实际绘制

[页面](../m0/game/index.html) 先创建 HTML Canvas，再加载引擎、材质脚本和游戏脚本。[启动入口](../m0/game/game.js#L188) 初始化资源管理器并调用 `cc.game.run`。资源就绪后，在未激活的节点树中建立 `cc.Scene`、`cc.Canvas`、精灵、标签和按钮。调用 `runScene` 后，等新场景完成一次绘制再撤下加载提示。无需场景文件、编辑器项目设置、AssetDB、预览服务或旧游戏构建缓存。

| 入口 | 资源路径及验证 |
| --- | --- |
| `dist/index.html` | [本地服务](../m0/serve.cjs) 只监听回环地址。[图片加载](../m0/game/game.js#L47) 通过 `cc.assetManager.loadRemote` 读取 8 张同源 PNG。每页观察到 HTML、3 个 JS 和 8 张图片共 12 个请求 |
| `dist/standalone.html` | [打包脚本](../m0/pack.cjs) 内联脚本和图片。浏览器解码图片后经 `cc.Texture2D.initWithElement` 生成纹理。测试关闭服务并使浏览器上下文离线，只允许读取该 HTML |

**Canvas 2D**　直接构造 `cc.SpriteFrame` 和系统字体 `cc.Label`。该后端即使画面正确，`cc.renderer.drawCalls` 也会报告 0。验收监听目标画布的 `drawImage`，并检查月亮、天空、按钮、日志纸面和数字变化区域的截图像素。

**WebGL 材质**　[自写的 StarTide Effect](../m0/game/material.js) 使用 GLSL ES 1.00 的位置、UV、顶点颜色、`cc_matViewProj` 和单张纹理。引擎初始化后显式调用 `cc.EffectAsset.onLoad()` 和 `cc.Material.create(effect, 0)`，在组件激活前绑定材质。样例关闭动态合图，使用透明混合。此路径验证了普通 Sprite 与系统字体 Label，未生成 Creator 的 internal 包。

**黑屏定位**　初次 WebGL 调试中已有活动场景和 12 个模型，画布只清屏，程序链接与绘制提交均为零。相机的 [阶段默认值](../../2.4.15engine/cocos2d/core/camera/CCCamera.js#L162) 为 1，只处理 opaque。材质 pass 使用 transparent，未进入对应绘制阶段。按 [阶段位定义](../../2.4.15engine/cocos2d/core/camera/CCCamera.js#L105) 在 [样例相机](../m0/game/game.js#L171) 设置 `camera.renderStages = 1 | 2`。复测出现一次成功链接，首场景采样每帧 12 次绘制，GL 错误码为 0，画面与输入正常。

**上下文不可用**　原探针替身模拟过回落。浏览器中注入创建失败后，真实 [Device](../../2.4.15engine/cocos2d/renderer/gfx/device.js#L613) 会继续读取空上下文，可能在引擎回落前报错。因此 [宿主](../m0/game/game.js#L29) 在同一画布上用引擎属性预检。自动模式可以改走 Canvas，强制 WebGL 时明确报告失败。

## 4. Playwright 验收

环境为 Windows、Playwright 1.65.2、Chromium 159.0.8154.6、960 × 640、设备倍率 1。WebGL 使用 ANGLE 和 SwiftShader 软件渲染。测试在独立浏览器上下文中执行，拒绝外部请求。测试前比对引擎摘要、游戏源文件与分文件产物，并从当前输入重新计算单文件摘要，避免误测旧产物。

| 报告用例 | 启动条件 | 实际后端 | 结果 |
| --- | --- | --- | --- |
| canvas | HTTP 强制 Canvas | Canvas 2D | 通过 |
| webgl | HTTP 强制 WebGL | WebGL | 通过 |
| offline-canvas | 断网单文件强制 Canvas | Canvas 2D | 通过 |
| offline-webgl | 断网单文件强制 WebGL | WebGL | 通过 |
| offline-auto | 断网，直接打开无参数单文件 | WebGL | 通过 |
| offline-fallback | 同上，注入 WebGL 上下文不可用 | Canvas 2D | 通过 |

[各组测试](../m0/playtest.cjs#L169) 都包含一页操作和一页无输入对照。测试只在浏览器内注入观察逻辑和故障条件，实际交互由 Playwright 鼠标驱动。

1. 两页初始余额均为 100。禁用按钮点击、按下后移出再松开均未领取。根据引擎节点换算浏览器坐标 (380, 548)，点击后引擎在 (380, 92) 命中 `Collect`。
2. 一次有效点击只产生一次 click。操作页变为 110，对照页保持 100。数字区截图有显著像素变化。飞星轨迹横向移动超过 250 个设计单位，图标放大超过 1.2 倍后恢复。
3. 每组执行三次 `Harbor → Logbook → Harbor`。日志保持 110，退出的场景实例失效。背景复用原 SpriteFrame，帧与纹理引用计数稳定。返回后再点击一次变为 120。
4. [渲染检查](../m0/playtest.cjs#L141) 在交互前后验证引擎版本、构建宏、实际后端和绘制证据。成功路径没有页面异常、控制台错误或外部请求。

另有三项故障注入通过。拦截 `boat.png` 时页面指出缺失图片，拦截 `material.js` 时指出缺失材质脚本，强制 WebGL 且上下文不可用时给出对应错误。三项都不会被误计为启动成功。

本地 `evidence/report.json` 中 `pass` 为 true，`runs` 共 6 项，`rejected` 共 3 项。每组保存初始、飞行、领取后、无操作对照和日志各一张截图，共 30 张。截图、原始请求与观测值按本次执行生成。

## 5. 适用范围

- 构建和运行使用独立目录。本机装过 Creator，首次准备复用了本机发行源码和已有 JS 依赖。尚未验证从未装过 Creator 的空白机器、传递依赖全新安装或跨系统字节一致性。
- 本次只验证开发版。原 `build-html5-min` 包装任务的空宏参数错误仍可用 [探针](../research/m0-probe.cjs) 复现。未验证发布压缩、小游戏、Native、真机 GPU 或其他浏览器。
- 八张图片在游戏实例内长期共享。此次重入检查覆盖背景引用与场景销毁，未做通用资源卸载、全量泄漏分析、Mask、粒子等其他材质验证。
- 后续可用同一套交互和截图对照验收 M1 之后的实现。通用 CLI、TSX、Signal、Runtime Bridge 和 MCP 仍属于 [架构规划](01-architecture.md)。
