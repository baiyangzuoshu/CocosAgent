local skynet=require "skynet"
local json=require "json"
local replay=require "combat"
skynet.start(function()
    skynet.dispatch("lua",function(_,_,mission,body)
        local m,a=json.decode(mission),json.decode(body)
        local ok,result=pcall(replay,m,a.orders,a.ticks)
        if not ok and type(result)~="table" then skynet.error("Replay failed",result) end
        skynet.retpack(ok and result or {error=type(result)=="table" and result.error or "无法验证战斗"})
    end)
end)
