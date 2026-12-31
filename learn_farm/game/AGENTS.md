# 《溪谷农场》三维试验田

从[工程说明](README.md)和[课程架构](../技术架构.md#m0)开始。修改玩法前读[项目规则](.agents/rules/game.md)，用 `cocos agent context --task play` 加载本项目步骤。用 `cocos agent list` 查看任务，发布包和连续操作分别使用 `web` 和 `rounds`。

- 工程目标为 Creator 2.4.15 WebGL。Canvas 只核对降级提示。开发桥检查时显式指定 `--renderer webgl`。
- [Game](src/app/game.ts) 继承 [Field](src/farm/field.ts)，持有经营状态和地形。世界几何和 UI 读取同一份数据。三维拾取使用 FarmCamera，按钮由 MainCamera 和 cc.Button 处理。
- 地图、图形和代码独立创作。CLI 模板的项目运行时放在 `src/runtime`，保留引擎版本锁和项目内的分组适配。不要改上游 CLI 或引擎快照。
- 修改后运行 `node --experimental-strip-types tests/rules.mjs`、`node --experimental-strip-types tests/economy.mjs`、`node --experimental-strip-types tests/valley.mjs`、`cocos agent verify --task play`、`cocos test`。涉及连续操作时追加 `cocos agent verify --task rounds`。本地报告、构建和依赖均不入库。
