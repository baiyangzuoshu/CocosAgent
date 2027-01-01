# 华容道 · Cocos CLI 2.0 Web 版

从 ColorBlockJamClient 的 Creator 2.4.15 工程迁移。使用原 TypeScript 玩法和资源、独立 TSX 视图与 [CLI Web 运行时](../../packages/runtime/web/index.ts)。日常开发、构建和试玩只需要本地 CLI 工具链和 2.4.15 Web 引擎，原工程只在可选的源码比对中使用。

## 本地试玩

在 [CLI 根目录](../../README.md) 执行以下命令。已有最新 Web 构建时可直接运行第二条。

```powershell
node tools/cli.cjs build web --project examples/color-block-jam
node examples/color-block-jam/tests/preview.mjs
```

1. 打开终端输出的本机链接，确认登录页显示「本地」，使用预填的「游客」登录。
2. 默认从第 3493 关开始。点击「开始游戏」，普通模式再点道具面板里的「开始」。可先把左下方阵正中央的橙块向下拖出橙色门。
3. 主页底部可切换普通和休闲模式。在设置中切换 2D 或 3D 皮肤。普通模式带倒计时，休闲模式使用蛋糕和独立的道具。
4. 要更换棋盘，在主页左侧深色输入框中填写本地布局编号，再点击「开始游戏」。可用编号为 31 至 36、3493 至 3497。前六个文件的内部地图 ID 是 90031 至 90036。部分布局用于演示单个机关，原文件未必构成完整可通关的关卡。

[试玩服务](tests/preview.mjs) 仅监听本机。它在内存里给试玩副本设置本机接口，使用 [本地回包](tests/fixtures.mjs)，每次登录重建游客状态。试玩版可查看本地排行和商城，试用道具，通关后按本地文件编号循环。不会转发请求或写入线上账号，也不提供真实购买、广告、分享、账号管理和运营奖励。Web 构建目录保持原样。

## 本地连续闯关

```powershell
node tools/cli.cjs test --project examples/color-block-jam --rounds 20
```

[适配器](tests/rounds.mjs) 用本地回包提供 1 至 4 个方块轮换的教学盘，经过真实鼠标拖动和胜利界面，检查每关的首次操作、消除、结算和下一关编号。该命令不创建账号，也不会运行测试服脚本。打开输出的 Markdown 报告查看逐关截图。其他游戏的接入方法见[连续测试指南](../../docs/10-rounds.md)。

## 原测试服与开发模式

```powershell
node examples/color-block-jam/tests/preview.mjs --test-server
node tools/cli.cjs dev --project examples/color-block-jam --port 0
```

两条命令按需分别运行。前者提供当前构建的静态文件，后者支持开发重载。也可以直接打开构建生成的 `dist/web/standalone.html`。这些入口均显示「测试服」，账号可改，登录与对局会产生测试记录。接口根地址为 `https://hlddzcptest.huanle.qq.com/koigame/colorblockjam/`。单文件内嵌游戏、引擎和本地资源，真实登录、服务器地图和结算仍需要网络。

## 源码索引

| 功能 | 源码 |
| --- | --- |
| 750 × 1334 竖屏、启动、预加载 | [配置](cocos.json)、[入口](src/main.tsx)、[根界面](src/Scripts/UI/UIRootUICtrl.ts)、[资源加载](src/platform/resources.ts) |
| 场景树和弹窗 | [TSX 索引](src/views/index.ts)、[主页](src/views/GUI/UIMain.tsx)、[对局](src/views/GUI/Game/UIGame.tsx)、[控制器](src/Scripts/UI/)、[弹窗基类](src/FrameWork/ui/UIPop.ts) |
| 地图与拖动消除 | [地图构建](src/Scripts/Game/GameCreate.ts)、[方块管理](src/Scripts/Manager/BlockManager.ts)、[拖动](src/Scripts/Game/GameTouch.ts)、[碰撞](src/Scripts/Game/PolyCollider2DLite.ts)、[特殊机关](src/Scripts/Play/) |
| 引导、道具和双模式状态 | [引导](src/Scripts/Game/GameGuide.ts)、[道具](src/Scripts/Game/GameSkill.ts)、[玩家](src/Scripts/Manager/PlayerManager.ts)、[模式切换](src/Scripts/DataModel/GameData.ts)、[休闲数据](src/Scripts/DataModel/CasualData.ts) |
| 资源与关卡 | [资源目录](public/catalog.json)、[视图清单](inventory.json)、[关卡配置](public/BundleHRD/Table/json/tbmap.json)、[本地布局](public/BundleHRD/Table/Map/) |
| 网络和平台 | [登录](src/Scripts/UI/UILoginUICtrl.ts)、[网络](src/FrameWork/manager/HttpManager.ts)、[SDK 适配](src/Scripts/SDKAdapter.ts)、[Web 回调](src/Scripts/WebHLDDZSDKManager.ts) |

修改视图时保留控制器依赖的层级和节点名。每个节点和组件在同一棵树中使用唯一的 `slot`，按钮、滚动条等组件通过槽位关联。原项目管理器之间存在循环导入，本工程在自身配置中启用了 `allowCircularImports`。

[查看验收结果、差异和复验命令](ACCEPTANCE.md)
