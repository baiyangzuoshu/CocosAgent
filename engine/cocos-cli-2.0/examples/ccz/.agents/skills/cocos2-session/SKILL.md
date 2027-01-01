---
name: cocos2-session
description: 接入 Cocos Web 游戏的登录表单、接口回包和已授权测试环境，排查开局或结算协议。
---

读[会话说明](../../knowledge/session.md)与[规则](../../rules/local-web.md)。从客户端确定接口目录、请求字段、业务成功码和按钮路径。先以本地回包覆盖登录、开局、操作与结算，并断言请求顺序和页面结果。运行 `cocos agent verify --task session`。

只有授权的测试服脚本接入实际地址。先限定接口与账号，再提交一次；结算响应缺失时核实服务端状态，避免重复写入。
