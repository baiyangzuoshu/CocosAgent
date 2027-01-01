# M1 · TypeScript 编译与 CLI 基础设施

[返回入口](../README.md) · [总体架构](01-architecture.md) · [M0 引擎来源](03-m0-acceptance.md) · [游戏模板](../templates/star-tide/README.md)

**本地验收结论**　五个命令已从新目录创建 TypeScript 游戏，完成诊断、保存后重载、Web 构建和浏览器测试。12 组命令集成检查通过。测试系统为 Windows、Node.js 24.15.0 和 Chromium 159.0.8154.6。游戏使用真实 2.4.15 Web 开发版引擎，运行过程未启动 Creator。

**版本说明**　以下记录对应 M1 的 0.1.0 版本。[M2](05-m2-tsx-runtime.md) 从 0.2.0 起使新工程默认使用 TSX，新增运行时源文件和开发态查询。旧的 TypeScript 游戏仍可编译，下文的模块数、摘要和范围保留为 M1 对照。

## 1. 本地范围与输入

本轮只验证本机开发流程。2.4.15 的 [引擎许可正文](../../2.4.15engine/licenses/LICENSE#L7) 限制游戏开发工具用途和再分发。安装包 `LICENSE.rtf` 的引言和第 1.3 条也有限制，核对文件的 SHA-256 为 `7b64581e0487d6debe284b5b320bce74e1c4e794133a26dc204768b97f97572a`。目前没有材料证明非商用测试豁免或另获专项授权。技术验收不能作为授权证明。扩大使用、发布工具或分发引擎前应由权利方明确相应权利。

[包清单](../package.json) 设置了 `private: true`。工具文件清单只列出 CLI、模板、自制 PNG 和 Windows 启动脚本。创建工程时写入引擎版本和摘要，构建时才从本地文件读取引擎并放入游戏输出。引擎文件、工程生成目录、测试截图和个人工具路径不进入 CLI 包。未执行上传或发布。

| 输入 | 要求和本机实测 |
| --- | --- |
| Node.js | 声明最低 22.16.0，本次实际使用 24.15.0 |
| 编译与打包 | TypeScript 6.0.3、Rollup 4.60.2。通过 TypeScript Compiler API 检查类型，再将已检查的项目模块打包 |
| 浏览器测试 | Playwright 1.65.2 和与之配套的 Chromium。WebGL 使用 ANGLE 与 SwiftShader 软件后端 |
| 引擎 | 由 [M0](../m0/README.md) 构建的 `m0/dist/cocos2d-js.js`，也可显式指定具有版本标识的本地 2.4.15 Web 开发版 |

依赖和版本见 [package.json](../package.json) 与 [package-lock.json](../package-lock.json)。本机复用已存在的三个工具包和浏览器，未下载依赖或改动全局环境。工具支持标准 Node 模块解析，也允许开发者在 CLI 自身的 `.local/toolchain.json` 中为 `typescript`、`rollup`、`playwright` 指定已具备的包根目录。该文件只在本机使用，指定项优先于默认解析，版本需匹配。若外部工具路径因升级失效，可在准备好本地依赖后移除相应覆盖。锁文件依据本地包元数据与已有锁记录整理，已用 npm Arborist 离线对比虚拟依赖树和目标依赖树。未在空白机器上重新安装。

## 2. 用命令创建与迭代

以下命令从 `engine/cocos-cli-2.0/` 执行。用 [cocos.cmd](../cocos.cmd) 调用 [Node 入口](../tools/cli.cjs)，无需全局安装。已有项目第一次使用 CLI 时可先运行不带项目参数的 `doctor` 检查工具和引擎。

```powershell
.\cocos.cmd --help
.\cocos.cmd doctor
.\cocos.cmd create .local/my-game
.\cocos.cmd doctor --project .local/my-game
.\cocos.cmd dev --project .local/my-game --port 0
```

进入终端输出的回环地址。试着把 [游戏配置](../templates/star-tide/game.config.ts) 的奖励从 10 改为 25，等待重载后点击「收集星光」，可见余额从 100 变成 125。改回 10 后按 Ctrl+C 停止预览。若保留新规则，请同步调整工程测试预期。

```powershell
.\cocos.cmd build web --project .local/my-game
.\cocos.cmd test --project .local/my-game --json
```

| 命令 | 输入、行为与输出 |
| --- | --- |
| `create <目录>` | 拒绝覆盖已有路径。复制 TypeScript 源码、8 张自制图片、页面与工程测试，写入 `cocos.json` 和生成物忽略规则 |
| `doctor` | 检查 Node、三项依赖、浏览器文件和引擎标识。指定工程后检查引擎摘要、执行内存编译、确认测试入口，不写 Web 产物。实际浏览器启动由 test 验证 |
| `dev` | 仅绑定 `127.0.0.1`。默认端口 7457，`--port 0` 自动分配。监听源码、配置、页面和图片，编译成功后重载页面，游戏内存状态会重置 |
| `build web` | 输出 `dist/web/index.html`、游戏脚本、引擎、PNG、同目录可用的许可文件、单文件 `standalone.html` 和含各文件摘要的 `manifest.json` |
| `test` | 先重建并逐项比对文件摘要，再执行工程的 [tests/play.mjs](../templates/star-tide/tests/play.mjs)。输出 `.cocos/test-*/report.json` 和截图。仅对可信项目执行，此入口会在 Node.js 中运行项目代码 |

工程命令默认使用当前目录，`--project` 可指向别处。引擎选择顺序是 `--engine <文件>`、`COCOS_ENGINE_JS`、创建时保存的本机路径、M0 本地产物。显式选择的引擎路径只写在游戏的 `.cocos/engine.json`，跟踪的 `cocos.json` 保存版本和摘要。移动工程后，必须提供内容一致的引擎。版本检查与摘要校验用于识别输入变化，不能判断文件是否来自可信来源。

## 3. 编译与测试如何衔接

1. [命令层](../tools/cli.cjs) 解析参数，调用 [核心服务](../tools/core.cjs)。每个命令都支持 `--json`，开发预览按行输出 `ready`、`rebuilt` 或 `diagnostics` 事件。退出码 0 表示成功，1 表示执行失败，2 表示命令或参数有误。
2. [项目层](../tools/project.cjs) 验证工程、引擎和工作目录。构建与测试共用排他写锁，冲突标为 `PROJECT_BUSY`。若操作系统强行终止进程，先核对 `.cocos/write.lock` 中的 PID，确认原任务已退出再清理残留锁。
3. [编译层](../tools/compiler.cjs) 读取独立 `tsconfig.json`，以 `src/main.ts` 为入口，支持工程内相对 TS 引用和 [PNG 静态导入](../templates/star-tide/assets.config.ts)。类型错误包含文件、行、列及 TS 错误码。未找到图片时会指出导入方及路径。开发构建携带内联 Source Map。
4. [开发服务](../tools/server.cjs) 只提供内存中的预览文件。通过 Server-Sent Events 通知浏览器重载。构建失败时保留上一次成功画面并显示诊断，修复后自动恢复。预览变化不改写 `dist/web/`。
5. [构建层](../tools/build.cjs) 在生成成功后写入独立临时目录，再切换到目标目录。已有产物内若有未知文件或已修改文件，返回 `OUTPUT_CONFLICT` 并保留原目录。分文件版本通过 HTTP 运行，单文件可直接双击，包含内联图片与脚本。两者都不注入开发重载连接。
6. [测试层](../tools/test.cjs) 使用两页独立浏览器上下文，一页真实点击，另一页作为对照。HTTP 两个后端完成后关闭服务，再以断网模式打开无参数单文件。返回的 `report` 字段指向本轮证据。

## 4. 实测记录与复验

在 CLI 根目录运行 `node tests/m1.cjs`。每次使用新建的 `.local/verify-*/`，记录 `m1.json`、开发错误截图及浏览器报告。可查阅 [集成测试源码](../tests/m1.cjs)。

| 检查 | 观察结果 |
| --- | --- |
| 创建与诊断 | 带中文和空格的路径可用。重复创建、缺失引擎、引擎摘要不符及非法参数均被识别 |
| 独立目录 | 仅复制包清单列出的 CLI 文件和本机工具配置，在没有 M0 构建目录的副本中用 `--engine` 指定引擎，构建清单与原目录相同 |
| 编译失败 | 语法错误、类型错误、丢失 PNG 均以非零码退出。已构建的单文件摘要不变。写锁冲突和未知用户文件也会阻止覆盖 |
| 开发预览 | Source Map 包含原始 TS。保存改动后点击结果为 125。错误样本在 `src/wallet.ts` 第 5 行第 5 列触发 TS2322，修复后页面恢复，停止服务后端口释放 |
| 成功与失败测试 | 有意抛错的项目测试返回失败报告。恢复后 Canvas、WebGL 和断网单文件均通过，操作页 100 → 110，对照页 100，切换场景返回后再次点击达到 120 |
| 可重复构建 | 本轮 6 个 TS 模块、8 张 PNG，含许可文件与清单共 19 个文件。清单 SHA-256 为 `093b47d22adc508f8f52b9c3bbe6be75a01186707b16126c958287cd785ad0ac` |

**尚未覆盖**　当前仅面向本地 Web 游戏。使用的 [类型声明](../packages/runtime/engine.d.ts) 只覆盖样例实际用到的接口。项目依赖限定为相对模块和本地 PNG，未实现 TSX、通用 npm 游戏依赖解析、完整资产管线或发布压缩。未验证真机 GPU、小游戏和 Native。
