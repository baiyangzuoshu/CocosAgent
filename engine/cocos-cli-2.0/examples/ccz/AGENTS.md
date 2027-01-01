# 三国志曹操传

从[操作与构建说明](README.md)和[项目规则](.agents/rules/game.md)开始。在 cocos-cli-2.0 根目录运行 `node tools/cli.cjs agent list --project examples/ccz` 和 `node tools/cli.cjs agent context --project examples/ccz --task play`。修改浏览器打包或连续战役时分别读取 web 和 rounds 任务。

- 原 iOS 工程只读。导入时使用[资源转换工具](tools/import_ccz.py)，保留原始剧本编号、阵营、角色和物品编号。运行时逻辑在 src 中。
- 修改剧情、战斗、装备和行军后，用 [脚本检查](tests/scripts.cjs) 和 [双线模拟](tests/simulation.cjs) 先检查，随后按[验收说明](ACCEPTANCE.md)运行对应的浏览器回归。同一目录的 CLI 生成与验证任务依次执行。
- 游戏状态只能由玩家操作和剧本事件推进。浏览器验收只读取存档，不注入存档、修改时钟或直接触发胜利。保留战败和分支选择。
- `dist/` 和 `.cocos/` 是本机构建与报告。共享 CLI、原工程和无关项目不随游戏改动。
