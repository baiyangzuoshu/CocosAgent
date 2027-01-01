# 蜜林守卫开发入口

先读[玩法与运行方式](README.md)和[本地运行规则](.agents/rules/local-web.md)。工程使用 CLI 内置 Web 运行时和 2.4.15 引擎，开发时无需 Creator。请保持与其他游戏的源码、素材和存档相互独立。

- 在此目录执行 `node ../../tools/cli.cjs agent list`。界面与发布包选 `web`，点击和遮挡选 `play`，战斗或关卡调整选 `rounds`。用 `node ../../tools/cli.cjs agent context --task web` 加载对应资料，用同名任务的 `agent verify` 验收。
- [地图](src/maps.ts)由战斗和插画共用。更改路线或塔位后执行 `node art/render.cjs` 并核对战场、选关图集和 57 张按需加载的 JPEG。修改数值时运行 `node tests/rules.cjs`，再跑界面测试。测试布防方案位于 [orders.json](tests/orders.json)，关卡名称、波次和全歼数量由 [stages.json](tests/stages.json) 独立核对。先跑 `node ../../tools/cli.cjs test --rounds 1`，再跑 60 关完整验收。
- [玩家模块](src/player.ts)和[英雄模块](src/roster.ts)负责养成和经济。战斗内的金币、花粉与大厅货币分开。新老玩家共用 `honeygrove-defense-v1`，存储改动保留旧关卡、布防和星级。演练不扣体力、不发奖、不写入战役数据。
- [本机 SDK](src/local-sdk.ts)仅作离线演示，禁止引入真实广告、收款或账号凭证。修改相关配置时同时回归成功、失败、取消、刷新中断和重复回执。
- 大厅与战斗使用 [Cocos 视图](src/view.tsx)，二级菜单使用 [Web 面板](src/lodge.ts)。新增插画须兼容单文件内嵌资源。修改大厅后运行 `node tests/player.cjs`，构建后运行 `node tests/village.mjs` 和 `node tests/touch.mjs`，检查触屏、滚动、战报和离线资源。
- 本地存档记录准备阶段的可恢复状态。保留三关旧档兼容逻辑。进入演练时冻结原战役，演练结果不计星、不覆盖战役进度。验证通过按钮、标签和浏览器存档读数完成。开发桥仅用于开发构建。不要修改运行中页面的金币、时间或星级。
- 交付前核对[验收记录](ACCEPTANCE.md)中的构建摘要、关卡和报告路径。构建产物位于 `dist/web`，截图与报告位于 `.cocos`。
