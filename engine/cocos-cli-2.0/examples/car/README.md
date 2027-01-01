# 谁是菜王 · Cocos CLI 2.0 Web 测试版

双击本机生成的 `dist/web/standalone.html`，使用预填测试账号点击「登录」。进入主页后点击底部的开局按钮。新账号可能直接进入教学。选一辆箭头方向没有障碍、颜色与队首果蔬相同的车。车辆停靠后会自动装载，装满后驶离。注意留出空车位。

单文件包含 2.4.15 Web 引擎、游戏代码和本地资源。**真实登录、关卡布局、结算和排行仍需联网**。Web 登录固定使用原测试服 `https://hlddzcptest.huanle.qq.com`。账号可编辑，登录和游戏会产生测试记录。没有正式服和局域网服入口。

## 启动和构建

在已配置 [CLI 工具链和引擎](../../docs/04-m1-typescript-cli.md) 的工作区运行以下命令。开发地址由终端输出。停止预览后再执行构建，或另开一个终端。

```powershell
Set-Location -LiteralPath F:\github\CocosAgent\engine\cocos-cli-2.0
.\cocos.cmd doctor --project examples/car
.\cocos.cmd dev --project examples/car --port 0
.\cocos.cmd build web --project examples/car
```

用 HTTP 服务打开 `dist/web/index.html`，或直接打开同目录的 `standalone.html`。可在预览地址末尾加 `?renderer=canvas` 或 `?renderer=webgl`。开发预览支持节点定位、源码映射和修改后重载。

## 修改游戏

[工程配置](cocos.json) 使用 [公共 Web 运行时](../../packages/runtime/web/index.ts) 和原项目的 1334 × 750 横屏适配。CLI 验收窗口为 1067 × 600。原管理器之间存在循环导入，本工程单独启用 `allowCircularImports`。开发、构建和运行都无需启动 Creator 或访问原项目。

| 内容 | 入口 |
| --- | --- |
| 启动、资源分阶段加载、前后台切换 | [main.tsx](src/main.tsx)、[入口配置](src/cp.start.ts)、[UIRoot](src/Scripts/UI/UIRootUICtrl.ts)、[资源加载](src/platform/resources.ts) |
| 页面和节点 | [TSX 索引](src/views/index.ts)、[主页](src/views/GUI/UIMain.tsx)、[对局](src/views/GUI/UIGame.tsx)、[弹窗控制器](src/Scripts/UI/) |
| 车辆、碰撞、停车、装载和过关 | [Map](src/Scripts/Map/)、[MapManager](src/Scripts/Manager/MapManager.ts)、[GameManager](src/Scripts/Manager/GameManager.ts)、[UIGame](src/Scripts/UI/UIGameUICtrl.ts) |
| 图集、字体、动画、音乐和表 | [目录](public/catalog.json)、[音乐](src/platform/music.ts)、[关卡表](public/BundleSSCW/Tables/car-map.json)、[清单](inventory.json) |
| 登录、请求和平台回调 | [登录](src/Scripts/UI/UILoginUICtrl.ts)、[HttpRequest](src/FrameWork/manager/Net/HttpRequest.ts)、[SDKAdapter](src/Scripts/SDKAdapter.ts)、[Web SDK](src/Scripts/WebHLDDZSDKManager.ts) |

TSX 视图替代原 Prefab 文件。修改时保留控制器按路径查找的节点名，以及同一棵树内节点、组件的唯一 `slot` 和对应引用。车位、车库、传送带等业务逻辑仍在原项目的 TypeScript 控制器中。

## 验证

在 CLI 根目录执行。本地浏览器测试通过 [Playwright 夹具](tests/fixtures.mjs) 提供人工布局和回包，不会更改测试账号。最后一条命令仅用于与原项目做只读比对，省略路径也可单独检查本工程。

```powershell
.\cocos.cmd asset analyze --project examples/car
.\cocos.cmd scene validate --project examples/car
.\cocos.cmd runtime inspect --project examples/car --id loginBtn
.\cocos.cmd test --project examples/car
node examples/car/tests/features.mjs
node examples/car/tests/audit.mjs F:\CarClient\CarClient\assets
```

需要真实联调时，先构建，再单独执行 `node examples/car/tests/live.mjs`。它使用预填账号登录、开局并点击一辆车，会写入测试服记录。截图和报告保存在本地 `.cocos/`，联调脚本跳过登录页截图。

详见[验收记录](ACCEPTANCE.md)。本工程用于本机技术验证，未对外发布。引擎工具用途、游戏资源和平台的商业使用及分发授权需另行确认。
