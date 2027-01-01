# 战棋三国 Web 工程

从 [运行说明](README.md) 和 [开发规则](.agents/rules/game.md) 开始。修改体验前从 CLI 根目录运行 `node tools/cli.cjs agent context --project examples/zhanqi-sanguo --task play`。对应验证为 `agent verify --task play` 和 `agent verify --task web`，连续闯关另用 `test --rounds 6`，护送典韦使用 `test --rounds 7`。

原始 ZIP 仅用于读取。[转换工具](tools/import_game.py) 只处理桌面模拟器、Cocos Studio 图片、脚本参数和服务端数据表。游戏逻辑和验收均在本目录。离线存档与原服隔离。检查 [覆盖清单](inventory.json) 时区分文件齐全、能进入关卡和实际通关三种情况。
