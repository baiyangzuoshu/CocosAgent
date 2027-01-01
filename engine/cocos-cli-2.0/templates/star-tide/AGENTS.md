# 星潮灯塔开发入口

从游戏根目录运行 cocos。只加载当前任务的资料，索引见 [工作流](.agents/hooks/workflow.json)。

| 任务 | 入口 | 验收 |
| --- | --- | --- |
| 合成 | `cocos agent context --task merge`，从 [模块公开接口](src/modules/merge/public.ts) 开始 | `cocos agent verify --task merge` |
| 领奖 | `cocos agent context --task wallet`，从 [钱包](src/wallet.ts) 开始 | `cocos agent verify --task wallet` |

保持 [项目约束](.agents/rules/game.md)。源码放在 src 和根配置，dist 与 .cocos 可重建。交付时说明用例、报告位置、模拟范围和未验证平台。本地验收不包括对外发布。
