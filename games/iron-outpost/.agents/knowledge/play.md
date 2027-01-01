# 铁甲防线开发入口

[关卡配置](../../public/levels.json) 定义地图、波次和同时在场的敌车上限。[战斗逻辑](../../src/battle.ts) 以场地左上角为格心原点，按 60 Hz 推进。键盘和触屏统一在 [controls.ts](../../src/controls.ts) 采样。[主流程](../../src/main.tsx) 在玩家操作、结算和暂停时切换界面。

[TSX 节点](../../src/view.tsx) 的根为 `Canvas/Outpost`，场地和精灵池由 [renderer.ts](../../src/renderer.ts) 管理。[布局](../../src/layout.ts) 将整数格心转换为 Cocos 坐标。资源由 [清单](../../public/catalog.json) 引用。测试入口见 [README](../../README.md)。
