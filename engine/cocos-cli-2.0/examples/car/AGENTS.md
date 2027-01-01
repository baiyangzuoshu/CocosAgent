# Cocos 2.4.15 项目入口

先读[项目规则](.agents/rules/local-web.md)。运行 `cocos agent list` 确认本项目支持的任务。使用 `cocos agent context --task <任务>` 按需读取知识和操作步骤。

- `web` [玩法开发与三模式运行](.agents/skills/cocos2-web/SKILL.md)
- `session` [本地登录与协议](.agents/skills/cocos2-session/SKILL.md)

用 `session` 检查本地登录、开局和结算，不自动运行联调脚本。

按任务补充操作断言，再用 `cocos agent verify --task <任务>` 校验。浏览器脚本只在受信任的工程中运行。
