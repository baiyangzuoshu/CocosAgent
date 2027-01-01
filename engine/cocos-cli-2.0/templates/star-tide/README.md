# 星潮灯塔

这是可直接修改的 TypeScript 与 TSX 游戏，包含星光领奖、航海日志和合成棋盘。引擎来自本机的 2.4.15 Web 开发构建。无需打开 Creator。

## 改一处，验证一次

用 PowerShell 进入本游戏根目录，将下方的 `<CLI目录>` 替换为 `cocos-cli-2.0` 的本地路径。此后可在这个终端使用 `& $cocos` 执行各条命令。

```powershell
$cocos = '<CLI目录>\cocos.cmd'
& $cocos doctor
& $cocos dev
```

打开终端给出的本地地址。把 [game.config.ts](game.config.ts) 中的 `reward` 从 10 改为 25，保存后页面会重新加载。点击「收集星光」，余额应从 100 变为 125。点开「航海日志」，确认数字相同。

也可以在 [App.tsx](src/App.tsx) 中修改按钮标题。预览时，在浏览器控制台执行 `window.__COCOS_TSX__.tree().filter(item => item.type === 'Action')` 可以对照两个按钮的 key、节点路径和源码行列。独立构建不提供该窗口对象。

将奖励改回 10 后按 Ctrl+C 关闭预览，再执行构建与测试。若希望保留新规则，请同步更新 [测试](tests/play.mjs) 对 110 和 120 的预期。

```powershell
& $cocos build web
& $cocos test
& $cocos test --rounds 3
```

双击 `dist/web/standalone.html` 可离线游玩。每次测试会先重建游戏，报告和截图保存在终端显示的 `.cocos/test-*/` 目录。只对可信项目执行测试，测试文件将在 Node.js 中运行。

[连续测试](tests/rounds.mjs) 在同一页面反复收集星光，每局核对领取前后的余额和飞行动画结束状态。若调整奖励，记得同步预期增量。逐局报告和截图在 `.cocos/rounds-*/` 的 `report.md` 和 `report.json` 中。

## 预览与回放合成

```powershell
& $cocos dev --module merge --port 0
# 结束预览后继续
& $cocos simulate --input tests/merge.json --json
& $cocos test --case tests/board.json --renderer webgl
& $cocos agent verify --task merge --json
```

连续点选或拖动相同等级的星光。返回灯塔后再进会保留本局，点击「重新开始」重置。命令行回放读取独立输入。本机验收用浏览器对照点击、余额区域和遮挡情况。任务资料见 [AGENTS.md](AGENTS.md)。

## 常改文件

| 文件 | 作用 |
| --- | --- |
| [src/main.ts](src/main.ts) | 加载资源、选择后端、启动引擎 |
| [src/App.tsx](src/App.tsx) | 场景、可复用按钮、飞星动画和场景切换 |
| [src/scenes.ts](src/scenes.ts) | 创建运行时、连接贴图与钱包 |
| [src/wallet.ts](src/wallet.ts) | 余额和领取规则 |
| [assets.config.ts](assets.config.ts) | 以相对路径导入本地 PNG，pipeline 定义动态别名、分包、图集与镜像 |
| [src/material.ts](src/material.ts) | 2D WebGL Effect 与材质 |
| `src/engine.d.ts` | 创建项目时由 CLI 写入的引擎接口声明 |

创建项目时，CLI 将运行时源码放入 `src/runtime/`。项目通过 `@cocos/runtime` 导入本地模块，无需 React。函数组件每次挂载执行一次，修改普通变量不会自动刷新标签，示例将余额 Signal 直接绑定到标签。合成模块的 [规则](src/modules/merge/gameplay/rules.ts) 和 [视图](src/modules/merge/views/Board.tsx) 分别负责状态和表现。

`cocos.json` 记录预期引擎摘要。换机器时可用 `--engine` 指向同一构建文件。`.cocos/` 和 `dist/` 为本地状态与生成物，不放入游戏源码。该版本用于本地验证，未取得开发工具用途或分发的额外授权。
