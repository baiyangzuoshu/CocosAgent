---
name: star-merge
description: 修改星潮灯塔的合成规则、棋盘交互或模块生命周期，并验证规则回放与实际画面。
---

1. 读[合成知识](../../knowledge/merge.md)。修改规则时同步检查 [回放输入](../../../tests/merge.json) 和事件顺序。保留拒绝输入。
2. 用 `cocos simulate --module merge --json` 检查棋盘和事件。规则或配置语义不兼容时更新版本与用例。
3. 用 `cocos dev --module merge` 复现界面问题，按 Cell0 至 Cell3 的原生按钮定位当前实例。视图只发指令。
4. 执行 `cocos agent verify --task merge`，检查状态、标签、截图与遮挡对照。失败时用 `cocos replay --input 报告路径` 复现，保留原报告。
