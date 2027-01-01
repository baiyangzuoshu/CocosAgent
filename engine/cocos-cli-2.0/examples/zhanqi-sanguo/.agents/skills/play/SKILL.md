---
name: play
description: 验证战棋三国登录、出征、战斗与结算。
---

读[玩法入口](../../knowledge/play.md)及[开发规则](../../rules/game.md)。在 CLI 根检查 doctor、asset analyze 和 scene validate。对照 [交互用例](../../../tests/play.json) 检查开发场景切换。按 [浏览器用例](../../../tests/play.mjs) 走完首战，在 [连续闯关](../../../tests/rounds.mjs) 验证自动作战与读档。使用独立的临时浏览器，保留现有玩家进度。
