---
name: cocos2-saves
description: 验证模拟经营游戏跨场景生产、交易、存档恢复及长时间帧率和 JS 堆趋势。
---

读[存档约定](../../knowledge/saves.md)、[关卡协议](../../knowledge/rounds.md)和[规则](../../rules/local-web.md)。先跑一次收支与入库检查，在场景切换、卸货和重入处加断言，通过后记录 reloads。为长测实现 soak，明确持续业务事件和最终读档条件。用 `cocos test --rounds <前置轮数> --soak 30` 实测，检查采样跨度、堆峰值、帧率低点及浏览器错误。
