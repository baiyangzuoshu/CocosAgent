# 跨场景经营

每个操作都保留前后快照，核算现金、材料、库存和货物。遇到随机订单，以本次看到的报价和物品数量为准。跨场景使用 web.checkpoint({ read, transition, select })，select 返回稳定字段。web.readStorage(page, keys, { encoding, suffix }) 可解码 json 或 base64-json，缺键返回 null。读档比对通过后用 ctx.metric('reloads', 次数) 记录。不要将体力恢复、倒计时误判为存档损坏。

长测在前置关卡完成后调用适配器的 soak(ctx)，返回 tick(seconds) 和 verify()。tick 通过鼠标执行重复业务并记录数值。采样期间保持同一页面，verify 再刷新核对存档。运行器以 cc.director.getTotalFrames 的增量测帧率，Runtime.getHeapUsage 只统计页面 JS 堆。报告样本能定位下降区间，无法代表整机内存或真机帧率。
