---
name: play
description: 修改本项目的玩法、星图布局或加载流程，并检查开发版和发布包。
---

1. 读[玩法入口](../../knowledge/play.md)和[规则](../../rules/game.md)。用 `cocos scene validate` 检查槽位与资源引用，用 `cocos scene tree` 查看声明，用 `cocos runtime inspect --id Star0` 查看实际实例。
2. 修改视图、状态或资源目录，运行 `cocos doctor` 与 `cocos asset analyze`。
3. 同步 [交互验收](../../../tests/play.json) 和 [发布验收](../../../tests/play.mjs) 的预期。运行 `cocos agent verify --task play` 再运行 `cocos test`，检查报告与截图。
