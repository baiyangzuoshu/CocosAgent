local skynet=require "skynet"
local storage=require "storage"
-- A slow password derivation must never hold a game transaction.
skynet.start(function()
    skynet.dispatch("lua",function(_,_,...)
        skynet.retpack(storage.password(...))
    end)
end)
