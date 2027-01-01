---
name: star-wallet
description: 修改星潮灯塔的星光领奖、余额显示或日志回读，排查重复点击和画面不同步。
---

读[钱包知识](../../knowledge/wallet.md)。用 `cocos runtime inspect --id Collect --type Button` 定位事件。更改奖励时将业务期望同步到 [领奖用例](../../../tests/claim.json) 与 [跨场景验收](../../../tests/play.mjs)。

执行 `cocos agent verify --task wallet`，核对一次点击的事件数、数值、余额区域像素和无输入页。涉及场景重入时再执行 `cocos test`，检查返回后第二次领取结果。
