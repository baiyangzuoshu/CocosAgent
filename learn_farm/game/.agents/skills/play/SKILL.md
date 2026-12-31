---
name: play
description: 修改溪谷农场的三维试验田、相机拾取、工具栏或加载流程，验证开发版和 Web 发布包。
---

1. 读[玩法入口](../../knowledge/play.md)和[项目规则](../../rules/game.md)。用 `cocos scene validate` 检查槽位与资源引用，用 `cocos scene tree` 查看声明，用 `cocos runtime inspect --renderer webgl --id Edit` 查看实际按钮。
2. 修改视图、状态或资源目录，运行 `cocos doctor` 与 `cocos asset analyze`。单独使用 `node --experimental-strip-types tests/rules.mjs` 检查纯 TypeScript 规则。
3. 同步[交互验收](../../../tests/play.json)和[发布验收](../../../tests/play.mjs)的预期。运行 `cocos agent verify --task play` 再运行 `cocos test`，检查报告与截图。
