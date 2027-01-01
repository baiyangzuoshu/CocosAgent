# 星潮灯塔 · M0 运行说明

[总体架构](../docs/01-architecture.md) · [源码研究](../docs/02-m0-standalone-engine.md) · [构建与验收记录](../docs/03-m0-acceptance.md)

## 直接玩

本机双击 `dist/standalone.html` 即可断网运行，不需要启动编辑器、Node.js 或本地服务。默认优先 WebGL，创建不了上下文时改用 Canvas 2D。页面用系统字体显示中文。

1. 点击「收集星光」。一颗星飞向右上角，余额从 100 变为 110。
2. 打开「航海日志」，确认日志同样显示 110。
3. 点击「返回灯塔」再领取，余额变为 120。刷新页面会重置本地计数。

`dist/` 是本地生成目录，Git 中仅包含游戏源文件、原创图片、构建和测试脚本。此实验限于本地游戏开发。有关引擎用于通用开发工具和分发的限制，见 [许可核验](../docs/03-m0-acceptance.md)。

## 在已准备好的工作区复验

从仓库根目录进入本目录。以下命令分别校验源码、编译引擎并打包游戏、运行浏览器验收。前一步成功后再执行下一步。

```powershell
Set-Location -LiteralPath .\engine\cocos-cli-2.0\m0
node prepare.cjs
node build.cjs
node playtest.cjs
```

- 修改 [游戏逻辑](game/game.js)、[材质](game/material.js)、[页面](game/index.html) 或 [图片](game/assets/) 后，运行 `node pack.cjs` 即可重打游戏包，再执行 `node playtest.cjs`。
- 分文件调试时运行 `node serve.cjs`，使用 `http://127.0.0.1:7456/?renderer=canvas` 或 `http://127.0.0.1:7456/?renderer=webgl`。按 Ctrl+C 关闭。验收脚本自行启停临时服务。
- 不带查询参数时允许自动回退。强制请求 WebGL 且上下文不可用时，页面显示启动失败。分文件入口 `dist/index.html` 依赖 HTTP，双击入口为 `dist/standalone.html`。

## 从新工作区准备输入

1. 准备有权用于本地游戏开发的完整 2.4.15 发行源码，核对 [上游版本与摘要](../docs/03-m0-acceptance.md)。根目录应有 `index.js`、`predefine.js`、`licenses/LICENSE` 和 `cocos2d/renderer/build/mappings/index.js`。仓库同级研究快照缺文件，校验会拒绝。
2. 准备 Node.js 和 [package.json](package.json) 中指定的本地依赖。实测 Node.js 24.15.0、Playwright 1.65.2 及其配套 Chromium。构建工具放在本目录的 `node_modules/`，真实路径也需留在本目录内。浏览器只在测试时使用。脚本不会下载依赖、安装浏览器或查找 Creator。
3. 先运行 `node prepare.cjs "<完整源码根目录>"`，将占位符换成实际路径。[准备脚本](prepare.cjs) 在校验后复制源码到 `.work/engine/`。再次指定目录只校验输入和已有副本，不覆盖副本。后续构建无需提供原目录。
4. 按上一节运行构建和测试。[artwork.py](artwork.py) 仅用于重新绘制八张 PNG，另需 Pillow。已有 PNG 可直接构建。

本轮从本机已有依赖建立了隔离目录。直接依赖版本固定，尚未在全新机器复现传递依赖安装。构建脚本采用开发版宏，旧构建代码在 Node.js 24 会产生一次 `Buffer()` 弃用警告。

## 找到证据

| 本地生成的文件 | 用途 |
| --- | --- |
| `.work/source.sha256` | 归一化后的 641 个源码文件及逐文件摘要 |
| `.work/build.json` | 引擎来源、映射枚举、工具版本、宏、模块表和引擎摘要 |
| `dist/cocos2d-js.js`、`dist/licenses/` | 从源码编译的开发版引擎及随附许可文件 |
| `dist/standalone.html` | 包含脚本和八张图片的独立游戏 |
| `evidence/report.json` | [验收脚本](playtest.cjs) 记录的浏览器、请求、后端、像素、输入、动画、场景、故障与最终结果 |
| `evidence/*-start.png`、`*-flight.png`、`*-claimed.png`、`*-control.png`、`*-logbook.png` | 每组分别保留初始、飞行、领取后、未操作对照和日志画面 |

以测试退出码 0 和当次报告的 `pass: true` 为成功依据。`rejected` 记录三项主动注入的预期故障。
