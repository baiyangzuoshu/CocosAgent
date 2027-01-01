# M8 工程构建与发布验收

[开发计划](../开发计划.md) · [工程配置](../examples/two-scenes/project.json) · [扫描清单](benchmarks/m8-migration.json) · [浏览器实测](benchmarks/m8-release.json) · [构建测试](../tests/build.test.js)

**M8.3 已通过 Web 验收。** ECS 0.9.1 可单独部署到静态站点。版本目录 `r-a08778a5ea544e0b` 和入口共 39 个文件、242,550 字节。验收覆盖 Windows Chromium 的桌面鼠标和移动视口模拟触控。本轮跳过手机真机测试，报告保留 `physicalDevice: false`。

## 构建与部署

在 `ecs-engine` 目录运行，构建只用 Node.js 20+ 内置模块。生成的 ES modules 需要通过 HTTP 或 HTTPS 访问。

```powershell
npm.cmd run scan:project
npm.cmd run build:web
npm.cmd run preview:web
```

打开 [独立构建](http://127.0.0.1:4316/)，点击“进入画廊”，再点“返回首页”。也可以运行 `node tools/build-web.js examples/two-scenes/project.json .m8/another-site` 指定配置和输出路径。使用 `node tools/static.js .m8/another-site 4320` 测试自选目录。

[构建器](../tools/build-web.js)按内容生成版本标识、脚本注册表、manifest.json 和图片、场景、预制体的独立 URL。每个版本包含自身使用的 ES 模块。部署只需复制 `.m8/web/index.html` 和其中引用的同级版本目录。可放到站点子目录，服务器提供正确的 JS、JSON 和图片类型即可。网页不会读取本仓库、Creator 安装、编辑器缓存或预览白名单。

先上传新版本目录再切换入口。保留前一版 index.html 及其目录，回退时恢复该入口即可。入口建议重新验证缓存，版本目录可长期缓存。构建器拒绝替换无关的 index.html 和同名版本下内容不一致的文件。命令不会主动删除历史版本。

## 本次迁移范围

[2.4NewProject](../../2.4NewProject/project.json) 是仓库中的 Creator 2.4.15 工程，原工程只有一个场景。验收工程在外部加入第二个 ECS 场景，不改变原始 .fire、Prefab、.meta、UUID 或上游快照。它是一个小型迁移样例，不能代表任意商业工程。

| 范围 | 本次处理 |
| --- | --- |
| 直接使用 | [helloworld.fire](../../2.4NewProject/assets/Scene/helloworld.fire)、[HelloWorld.js](../../2.4NewProject/assets/Script/HelloWorld.js)、[label.prefab](../../2.4NewProject/assets/BundleMain/label.prefab)、两张 PNG 及 SpriteFrame 元数据。脚本用 cc.Class、cc.Component、cc.Label，首次 onLoad 写入 Hello, World! |
| 明确适配 | [画廊](../examples/two-scenes/gallery.scene.json)采用 ECS 扩展场景格式。[工程代码](../examples/two-scenes/game.js)添加背景、交互、AnimationClip 与 Tween。两个场景都在 Canvas 下实例化同一 Label Prefab 用作导航标签。内置普通精灵材质映射至 ECS 默认材质 |
| 按需加载 | [网页入口](../tools/player/player.js)建立资源图，首次点击才异步请求第二场景。测试检查了请求时机、脚本运行、标签内容、画面合成像素与返回后的资源数 |
| 未使用 | UILive.prefab 和 Live 下 7 张 PNG 不在选定依赖图里，构建时排除 |
| 暂不支持 | Live/AutoAtlas.pac 未打包。完整 Bundle 处理、任意自定义材质、TypeScript 编译、插件、动态模块依赖及完整 cc 命名空间仍需适配 |

[扫描器](../tools/scan-project.js)读取配置中的 project 和 scenes。Creator 资源与 scripts 路径相对工程 assets 目录，扩展场景及 adapter 路径相对配置文件。只把明确列出的可信脚本作为候选，实际注册其中被选定场景或预制体引用的模块。脚本扫描按源码中的 cc 标识符检查，不执行工程代码。动态属性访问和脚本内部临时拼接的资源路径需要单独审查。只构建可信工程，生成的脚本在访问网页时会执行。

测试验证未注册脚本、损坏的 UUID、不支持的组件和错误的预制体挂载点均能阻止发布。相同输入二次构建得到相同版本，修改场景数据产生新版本。页面仍会检查导入警告、资源请求和实际脚本执行，静态扫描不能证明所有行为兼容。

## 空目录与浏览器记录

Windows x64、Node.js 24.15.0、Playwright 1.65.2、Chromium 159.0.8154.6、WebGL 1 / SwiftShader。运行 `npm.cmd test` 和 `npm.cmd run trace:release`。[验收工具](../tools/trace-release.js)只复制入口与当前版本目录到新目录的 games/sample 下，再启动[普通静态服务](../tools/static.js)。使用现有 Playwright 包和完整版 Chromium，可设置 `PLAYWRIGHT_PATH` 和 `RELEASE_CHROMIUM_PATH`。测试以独立临时配置启动浏览器，仅在回环地址连接，关闭 Playwright 默认的焦点模拟后切换两个真实标签页。

| 项目 | 桌面 1100×780 | 移动视口 390×844，DPR 2 |
| --- | ---: | ---: |
| 操作 | 鼠标点击 | 模拟触控 |
| 导航起点到首次绘制提交 | 350.7 ms | 140.6 ms |
| 采样显示帧 | 60 | 60 |
| JS 系统累计耗时 P50 / P95 | 0.3 / 1.2 ms | 0.3 / 1.0 ms |
| 显示帧间隔 P50 / P95 | 16.3 / 51.1 ms | 16.6 / 21.7 ms |
| JS 堆采样峰值 | 7,353,547 B | 6,361,359 B |
| 补帧上限舍弃的模拟步 | 5 | 0 |
| 隐藏时与恢复时的模拟步号 | 47 → 47 | 37 → 37 |
| 请求路径数 / 错误数 | 39 / 0 | 39 / 0 |

每列是一次自动化运行。两次复用同一浏览器进程，含截图、异步加载和场景切换。首帧测到 JS 提交，未测屏幕实际呈现时间。桌面长帧触发了补帧上限，不据此保证稳定 60 FPS。固定 1,000 个精灵时的系统耗时、上传和回收见[整帧性能报告](frame-performance.md)。

移动视口由桌面 Chromium 模拟。复验时发现 Playwright 的裁剪截图会重置模拟设备像素比，随后切换标签页会改变视口。验收工具现通过同一 CDP 会话调用 `Page.captureScreenshot`，并在首帧、截图后、切后台、恢复和重载时核对视口与像素比。桌面保持 1100×780、DPR 1，触屏模拟保持 390×844、DPR 2。

**正式入口**　直接访问站点目录，不带查询参数。页面没有报告按钮，也未暴露 `window.ecsReport`。桌面记录两次 `mouse`，移动视口记录两次 `touch`。从浏览器合成画面读回的按钮颜色依次为 RGB(120, 242, 211)、RGB(255, 213, 149)、RGB(120, 242, 211)，对应首页、画廊和返回首页。两种视口下正式入口与报告页分别核对了全部 39 条请求路径，和构建清单一致，均无请求或脚本错误。

**报告页**　两种输入都完成首页 → 画廊 → 首页 → 切换标签页 → 恢复 → 重载。图标在移动，动画轨道数量为 1，每个观测场景均为 5 次绘制。资源图条目 6 → 4 → 6，节点 9 → 7 → 9，纹理 6 → 5 → 6，监听器均为 4。每次取样有 1 个场景持有者，待完成任务为 0。返回和重载后首页计数一致。更长的资源循环见 [M4 的 100 轮切换](resources.md)。

本次发布包 `dist/ecs-2d-0.9.1-web.zip` 共 93,625 字节。逐文件核对了 ZIP、空目录部署和本机 4316 端口提供的内容，39 个文件均与构建结果相同。ZIP 的 SHA-256 为 `692c02ab12c64573a521c27010c9659f702ec259f1b249cb3d08c8cac5ba8610`。

[当前版本 M2 三帧复验](benchmarks/m8-lifecycle.json)的生命周期观测与 Creator 相符。[当前版本 11 帧复验](benchmarks/m8-diff.json)没有新增差异。M0 的未注册 HelloWorld 配置仍有 19 个字段差异，独立构建使用显式注册的原脚本。

## 复查 Web 运行报告

在 `ecs-engine` 目录执行以下命令，可离线复查本次[桌面报告](benchmarks/m8-desktop-report.json)和[模拟触控报告](benchmarks/m8-touch-report.json)。

```powershell
npm.cmd run check:report -- docs/benchmarks/m8-desktop-report.json
npm.cmd run check:report -- docs/benchmarks/m8-touch-report.json
```

手动复测时打开[本机报告页](http://127.0.0.1:4316/?report)，点击“进入画廊”和“返回首页”。切换到另一个标签页，再切回，等画面继续运行几秒。在同一标签页重载后点“查看本机报告”，将 JSON 保存至 `.m8/web-report.json`。浏览器需允许会话存储，才能在 `previous` 中保留上次运行。

执行 `npm.cmd run check:report -- .m8/web-report.json`。[校验器](../tools/check-report.js)核对当前构建版本、场景顺序、首次绘制时的标签、绘制次数、后台暂停、恢复推进、返回与重载后的资源数。重新运行 `npm.cmd run trace:release` 会在 `.m8/` 生成新报告和截图，保留文档中的存档。

[采样模块](../tools/player/report.js)在本机保留最近 240 帧及 64 次场景或可见性记录。支持 `performance.memory` 时，每 15 帧及场景、可见性变化时采样，`peakJSHeapBytes` 为运行期间观测到的近似 JS 堆峰值，无法代表原生内存和显存。缺少该接口时记录为 `null`。

[报告回归测试](../tests/build.test.js)交叉核对正式入口和报告页的记录，还覆盖 13 种损坏或不完整的记录。例如，首帧仍显示 `Label`、重载后缺少首页事件、后台记录出现在返回前、CPU 耗时为空或资源计数缺失，校验都会失败。允许视口尺寸改变和 JS 堆读数为 `null`。
