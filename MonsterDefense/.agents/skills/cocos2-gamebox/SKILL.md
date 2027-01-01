---
name: cocos2-gamebox
description: 在 cocos-cli-2.0 中接入 GameBox 子游戏，完成独立 Web 与原生分包双构建、检查挂载和退出，定位重进或版本切换失败。
---

读[分包与缓存](../../knowledge/gamebox.md)和[宿主约束](../../rules/gamebox.md)。先核对 `game.json` 和唯一入口。横竖屏项目使用 `@cocos/runtime/web` 的 `startViewGame` 或 `startWebGame`，异步首屏可以声明 `ready` 节点路径。把存档、图片 URL、定时器和清理交给会话。

在游戏目录运行 `cocos agent verify --task gamebox`。检查 `acceptance.json` 的两个构建摘要、浏览器报告和离场计数。用 `cocos agent verify --task web` 复验独立版。玩法改动另用实际操作验证保存和重进，区分首屏往返和完整对局。

仅需验收时不用安装。需要加入本机游戏厅时运行 `cocos box install`，更新时用 `cocos box update`。再用 `cocos box list` 和 `cocos box test --id <游戏标识> --rounds 2` 核对版本与重进。报告失败时从失败步骤、截图和摘要定位问题。
