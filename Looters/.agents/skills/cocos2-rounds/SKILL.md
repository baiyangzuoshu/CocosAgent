---
name: cocos2-rounds
description: 为 Cocos 游戏实现连续闯关、拖动输入、引导处理和结算校验，排查卡关。
---

读[适配器约定](../../knowledge/rounds.md)与[规则](../../rules/local-web.md)。按一个回合实现引导、输入和回执，先运行 `cocos test --rounds 1`，再测试连续关卡。把重试限制在可确定未提交的输入，并保留卡关截图。将验收轮数写入项目任务配置，执行 `cocos agent verify --task rounds`。
