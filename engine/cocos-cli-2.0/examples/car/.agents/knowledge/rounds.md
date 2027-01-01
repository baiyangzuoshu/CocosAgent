# 引导、操作与结算

tests/rounds.mjs 导出 rounds({ page, web, count, scenario })，返回 open、可选 guide、step、settle。open 报告当局关卡。guide 返回 { name, handle }，执行只点一次真实引导。step 返回小写操作名，完成后返回 null。settle 比对界面与业务回执并返回 { ok, passed, next }。重复局设置 repeat 并使 open 返回 true。

web.dragPath(page, start, points, { steps, hold, release }) 按路径拖动，坐标由画布投影或 web.createUI().point 取得。web.stageRecords 和 web.settleOnce 校验关卡身份、开局、提交、唯一结算和下一关。不要把地图搜索、广告或道具选择写进公共执行器。

使用 ctx.metric 记录有限数值，ctx.capture 保存无隐私截图。失败先看 report.json 的 failure、最后的失败截图和关卡事件，再重跑最短路线。
