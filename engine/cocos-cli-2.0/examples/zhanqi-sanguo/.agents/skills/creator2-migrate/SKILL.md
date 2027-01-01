---
name: creator2-migrate
description: 将有完整源码及元数据的 Creator 2.4 TypeScript 工程迁入无编辑器 Web 工程，定位迁移差异。
---

先读[迁移映射](../../knowledge/creator2.md)和[规则](../../rules/local-web.md)。核对 project.json、creator.d.ts、assets 及 settings，运行 `cocos migrate creator2 --source <来源> --output <新目录>`。失败从报错中的 UUID、资源或组件查起。

在新目录核对 inventory.json 中的入口、忽略项和警告。运行 `cocos doctor`、`cocos asset analyze` 和 `cocos agent verify --task migrate`。用场景和 Prefab 数量定位差异，保留启动截图。随后按玩法增加用例。
