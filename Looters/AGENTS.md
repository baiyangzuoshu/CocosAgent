# 部落战争 · Looters

先读 [README](README.md) 和 [.agents/rules/game.md](.agents/rules/game.md)。在上一级的 engine/cocos-cli-2.0 运行 CLI，参数使用 --project ../../Looters。用 agent list、agent context --task web 确认任务。

源工程只读。图片、音频与配置由 tools/import_game.py 从用户提供的本机目录导入，调整转换逻辑后核对 import-report.json。业务逻辑在 src，保留 CLI 运行时。用 node tests/simulation.cjs 检查布局和回放，再执行 agent verify 的 play 和 web。测试只操作隔离的本机存档。
