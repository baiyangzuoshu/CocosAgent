# 铁甲防线

从 [游戏说明](README.md) 开始。开发玩法或界面时先读 [项目规则](.agents/rules/game.md)，用 `cocos agent context --task play` 加载本任务的知识和步骤。完成后执行 `cocos agent verify --task play` 和 `cocos test`。

用 `cocos agent list` 查看其他任务。按需运行 `cocos agent context --task web`，开发连续测试时改用 rounds。每次调整地图、移动或火力后运行 `node tests/battle.mjs` 和 `cocos agent verify --task rounds`。用 Playwright 发送真实输入，保留关卡结算和失败证据。
