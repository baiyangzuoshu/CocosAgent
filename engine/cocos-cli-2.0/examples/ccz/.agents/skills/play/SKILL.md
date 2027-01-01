---
name: play
description: 维护三国志曹操传的剧情、军议、战斗和存档，验证开发场景和发布包。
---

1. 读[玩法入口](../../knowledge/play.md)和[项目规则](../../rules/game.md)。在 CLI 根目录运行 `node tools/cli.cjs scene validate --project examples/ccz`，以 Theatre/Welcome/Start 检查首屏。
2. 按修改范围检查剧情队列、阵营切换、出兵限制、交易和存档。用 `node examples/ccz/tests/scripts.cjs` 和 `node examples/ccz/tests/simulation.cjs 45 --all --report` 复查脚本与战斗。
3. 检查[开发交互](../../../tests/play.json)和[发布包实测](../../../tests/play.mjs)。运行 `node tools/cli.cjs agent verify --project examples/ccz --task play` 和 `node tools/cli.cjs agent verify --project examples/ccz --task web`。战役变动还要运行[两条结局与演练](../../../README.md)并打开失败截图核对。
