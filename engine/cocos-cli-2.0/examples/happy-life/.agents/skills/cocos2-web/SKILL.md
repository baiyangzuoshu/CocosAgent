---
name: cocos2-web
description: 在 cocos-cli-2.0 中开发 TSX 玩法、调整 UI 或诊断 Web 场景加载，运行并验收实际发布包。
---

读[开发入口](../../knowledge/web.md)和[规则](../../rules/local-web.md)。新项目用 `cocos create <目录> --template portrait` 或 landscape。已有项目从当前入口和对应业务控制器查找修改位置。

先确定一条玩家操作及可见结果。修改 TSX、绑定和对应测试，运行 `cocos scene validate`、`cocos dev --port 0`。在 tests/play.mjs 中加入交互断言，执行 `cocos agent verify --task web`。如需分关，按[连续验收](../../knowledge/rounds.md)接入。
