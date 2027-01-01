# 登录与协议

测试适配器从 CLI 得到 web。调用 web.loginForm(page, { endpoint, address, button, account, name, submit })，传完整节点路径，submit 执行 UI 点击。先核对登录页地址，再填入测试名。

本地验收用 web.mockPost(page, endpoint, respond)，respond 接收相对路径和正文，返回游戏需要的 JSON。在 play 的返回值中保留 calls 路径数组。session 任务会核对 login、stage/play 或 stage/playtest、stage/result 的先后顺序。不同路由可在适配器里映射成上述事件名。未命中请求应失败。单独的授权联调脚本可使用 web.connectTestServer(page, { local, endpoint, allowed, requests, errors })，返回的函数按相对路径检查 HTTP 200 和业务码 200。服务根路径和游戏子路径要分开配置。

连连看使用子目录和 stage/playtest，谁是菜王使用站点根和 stage/play。两者的账号、字段、地图及胜利条件都在项目适配器内配置。
