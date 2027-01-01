# 连连看 · Cocos CLI 2.0 Web 测试版

在本机直接打开 `dist/web/standalone.html`，点击「登录」。单文件已内嵌引擎、代码、图片、字体、音频和数据表，登录、开局、排行及结算需要访问测试服。可在主页右上角填写关卡编号，再点击「开始游戏」。

服务地址固定为 `https://hlddzcptest.huanle.qq.com`。默认账号 `llk_test_a` 来自原项目的 [PlayerManager](src/Scripts/Manager/PlayerManager.ts)。原 Web 登录支持在账号栏输入 `llk_test_b`、`llk_test_c`、`llk_test_d` 切换测试分组。实际分组和进度以服务端回包及原客户端逻辑为准。选关会改变该测试账号下次登录时的当前关卡。

## 开发与构建

在仓库中的 `engine/cocos-cli-2.0` 目录执行。开发机需有 CLI 的 Node 工具链及匹配 [cocos.json](cocos.json) 的 2.4.15 Web 引擎。当前工作区已配置这些依赖。

```powershell
Set-Location F:\github\CocosAgent\engine\cocos-cli-2.0
.\cocos.cmd doctor --project examples/link-up
.\cocos.cmd asset analyze --project examples/link-up
.\cocos.cmd runtime inspect --project examples/link-up --id loginBtn
.\cocos.cmd dev --project examples/link-up
.\cocos.cmd build web --project examples/link-up
```

开发预览地址由 CLI 输出。可在末尾加 `?renderer=canvas` 或 `?renderer=webgl`。默认优先使用 WebGL。开发构建支持 TSX 节点定位和文件修改后重载。发布构建去掉调试桥和源码映射。需要启动多文件版本时通过 HTTP 打开 `dist/web/index.html`，本地双击请使用 `standalone.html`。

## 公共运行时

[工程配置](cocos.json) 选择了 `builtin-web`。CLI 从 [公共 Web 运行时](../../packages/runtime/web/index.ts) 编译相机、材质、Canvas 适配、TSX 视图和资源目录。开发工具默认用 375 × 667 的窗口检查登录页。原控制器、测试 SDK、登录和关卡留在本工程。新游戏可直接使用[横竖屏模板](../../docs/09-web-starter.md)。

## 代码入口

| 要改的内容 | 所在位置 |
| --- | --- |
| 启动、分辨率、相机、加载进度 | [main.tsx](src/main.tsx)、[UIRootUICtrl.ts](src/Scripts/UI/UIRootUICtrl.ts) |
| 页面、棋子、特效和教学节点 | [视图索引](src/views/index.ts)、[主界面](src/views/GUI/UIMain.tsx)、[对局](src/views/GUI/UIGame.tsx)、[方块](src/views/Direction/Title.tsx) |
| 配牌、寻路、消除和移动 | [Game](src/Scripts/Game/)、[BlockManager](src/Scripts/Manager/BlockManager.ts)、[Collapse](src/Scripts/Collapse/) |
| 关卡、方案、地图、字库和图集 | [Tables](public/BundleLLK/Tables/)、[资源索引](public/catalog.json)、[资源加载](src/platform/resources.ts) |
| 测试服、登录和 SDK | [HttpManager](src/FrameWork/manager/HttpManager.ts)、[UILogin](src/Scripts/UI/UILoginUICtrl.ts)、[SDKAdapter](src/Scripts/SDKAdapter.ts)、[Web 适配](src/Scripts/WebHLDDZSDKManager.ts) |

项目来自 LinkUpClient 的 `67ac509b` 工作副本。运行时只读本工程打包的文件及指定测试服。无需 Creator、原项目目录、Prefab、场景文件、UUID 索引或导入缓存。

[视图装配](../../packages/runtime/web/layout.ts) 先创建节点和原生组件，再解析同一个视图中的引用。每个 `Piece` 及其组件的 `slot` 在该视图内唯一。修改节点顺序时保留目标引用和控制器使用的名称。原管理器通过 `cc.instantiate` 获取独立实例。原项目管理器之间存在循环导入，因此本工程在 `cocos.json` 单独开启 `allowCircularImports`。

## 验收

以下命令从 CLI 根目录运行。前四条使用本地数据。最后一条的原项目参数仅用于只读核对来源。

```powershell
.\cocos.cmd test --project examples/link-up
node examples/link-up/tests/stages.mjs
node examples/link-up/tests/stages.mjs 31 39 49
node examples/link-up/tests/audit.mjs
node examples/link-up/tests/audit.mjs F:\LinkUpClient\LinkUpClient\assets
```

[本地回包](tests/fixtures.mjs) 只在 Playwright 测试进程生效。以下命令会向测试服发出正常游戏请求并可能更新测试进度、结算和上报记录。先构建 Web 包，再按需要单独执行。主页检查依赖已通过首关的账号。

```powershell
node examples/link-up/tests/live.mjs --standalone --home
node examples/link-up/tests/live.mjs --settle
node examples/link-up/tests/live.mjs --stage=12
```

详见[验收记录](ACCEPTANCE.md)。服务回包、会话令牌和真实排行名单不写入报告。此工程仅用于本机技术实验，引擎、游戏素材和平台的商业使用及分发许可需另行确认。
