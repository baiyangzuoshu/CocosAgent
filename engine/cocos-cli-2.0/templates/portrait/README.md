# 点亮北斗

在项目根目录使用创建本工程的 CLI。若没有全局命令，可在 CLI 目录用 `.\cocos.cmd` 替代 `cocos`，每条命令加 `--project <游戏目录>`。

```powershell
cocos doctor
cocos dev
```

打开终端给出的预览地址。按 Ctrl+C 结束预览后，执行以下命令。

```powershell
cocos asset analyze
cocos agent context --task play
cocos agent verify --task play
cocos test
cocos test --rounds 3
```

点击不同的星星点亮连线，七颗都亮后可以再玩一次。开发版的点击、重复计数、遮挡和像素变化由 [play.json](tests/play.json) 验证。发布版的通关、重开和窗口适配由 [play.mjs](tests/play.mjs) 验证，结果保存在 `.cocos/`。本地单文件位于 `dist/web/standalone.html`。

[连续测试](tests/rounds.mjs) 在同一页面重玩三局，每次点击「再玩一次」后先确认计数归零，再逐颗点亮七星，核对发光状态和完成提示。打开 `.cocos/rounds-*/report.md` 可逐局查看截图，自动化工具可读取同目录的 `report.json`。

## 换成自己的游戏

1. 修改 [布局](src/layout.ts)、[界面](src/view.tsx) 和 [启动与玩法](src/main.tsx)。用 `Piece` 描述节点，`parts` 声明 Cocos 组件。同一个视图中的 `{ slot: n }` 引用节点或组件，`{ asset: key }` 引用资源。
2. 替换 [资源清单](public/catalog.json) 与 [文案](public/messages.json)。PNG 放 `assets/`，JSON、TTF、JPG 和 MP3 放 `public/`。先加载首屏依赖，再加载其余纹理。切换游戏时，销毁使用这些资源的节点后调用 `resources.dispose()`。
3. 按需修改 [网页容器](index.html) 的宽高比和 Canvas 设计尺寸，在 `cocos.json` 设置自动验收的 viewport。更新 [开发说明](AGENTS.md)、测试用例和页面标题。

本模板使用 2.4.15 Web 引擎。把本地引擎通过 `--engine` 或 `COCOS_ENGINE_JS` 交给 CLI，无需打开编辑器。
