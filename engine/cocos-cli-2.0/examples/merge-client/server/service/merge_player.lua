-- One service owns one player's current snapshot. No skynet.call, wait or
-- coroutine yield between validation, commit and installation of a new state.
local skynet = require "skynet"
local game = require "game"
local daily = require "daily"
local storage = require "storage"
local http = require "http_api"
local pb = require "protobuf"
local json = require "json"

local slot, name, state, token, connection
local cache, ids, watermark = {}, {}, 0
local commands = {}

local function candidate()
    local copy = skynet.unpack(skynet.packstring(state))
    game.recharge(copy)
    return copy
end

local function commit(s)
    local ok,err = pcall(storage.commit,slot,name,s)
    if not ok then
        local detail = tostring(err):match("Win32 %d+") or "snapshot failed"
        skynet.error("Merge save rejected",detail)
        return false
    end
    state = s
    return true
end

function commands.open(id,nickname)
    assert(not slot)
    local record = storage.read(id)
    if record and record.name ~= nickname then return false end
    slot, name = id,nickname
    state = record and record.state or game.new()
    state.area, state.effect_mode = state.area or 1, state.effect_mode or 0
    if not state.nextOrder then
        local last = state.menus[#state.menus]
        local fixed = last and require("tables").originorder[last.id]
        state.nextOrder = fixed and fixed.next or 0
    end
    if not record and not commit(state) then return false end
    return true
end

local writes = {
    ["development/buybuilding"]=true, ["role/guide"]=true, ["role/guidetrigger"]=true,
    ["role/times"]=true, ["role/expand"]=true,
    ["development/buyarea"]=true, ["development/upgrade"]=true,
    ["development/savebuilding"]=true, ["role/effectmode"]=true,
    ["stage/boxinfo"]=true,
    ["task/reward"]=true, ["task/dayseasonreward"]=true,
}

function commands.http(key,body,endpoint)
    local function fail(code,msg)
        return json.encode({code=code,time=os.time(),msg=msg})
    end
    if key ~= "login" and (not token or token ~= body.token) then return fail(401,"请重新登录") end
    if not http[key] then return fail(404,"本地服未开放该功能") end
    local s = candidate()
    local refreshed = daily.refresh(s)
    local next_token = key == "login" and storage.secret() or token
    local ok, data = pcall(http[key],s,body.param or {},next_token,endpoint)
    if not ok then return fail(400,"请核对当前任务、道具和余额") end
    local result = json.encode({code=200,time=os.time(),data=data,msg=""})
    if writes[key] or refreshed or s.rechargeAt ~= state.rechargeAt then
        if not commit(s) then return fail(503,"进度暂时无法保存，请稍后重试") end
    else
        state = s
    end
    if key == "login" then
        token,connection = next_token,nil
        cache,ids,watermark = {},{},0
    end
    return result
end

local actions = {
    Merge="StageMerge", Move="StageMove", Build="StageBuild", MenuReward="TaskMenuReward",
    LineReward="TaskLineReward", PutIn="RolePutIn", PullOut="RolePullOut", Sell="StageSell",
    Recall="StageRecall", Acquire="StageAcquire",
    BuildAuto="StageBuildAuto", BuildItemOpen="StageBuildItemOpen", BuildCd="StageBuildCd",
    BaseBox="StageBaseBox", BoxOpen="StageBoxOpen", Gem="StageGem", Clipper="StageClipper", Sand="StageSand",
}
local empty = {ActivityGet=true,GiftInfo=true,GiftTrigger=true,GiftInfiniteInfo=true}

local function mutate(req)
    local kind = actions[req.route]
    local input = pb.decode("C2S_"..kind.."_Req",req.body)
    local s = candidate()
    local result = game[req.route](s,input)
    s.seq = s.seq+1
    local change = {request_id=req.id,server_seq=s.seq,maps=result.maps,items=s.items,menus=result.menus}
    if req.route == "PutIn" or req.route == "PullOut" then
        change.store, change.store_count = s.store,s.store_count
    end
    if req.route == "Acquire" or req.route == "LineReward" then
        change.bag_id, change.bag_count = tostring(s.bag[#s.bag] or 0),tostring(#s.bag)
        if s.cards then
            change.card_id,change.card_bag_count = tostring(s.cards[#s.cards] or 0),tostring(#s.cards)
        end
    end
    local patch = pb.frame(nil,"StatePatch",pb.encode("S2C_StatePatch_Notify",change))
    local response = pb.encode("S2C_"..kind.."_Res",result)
    return patch,response,s
end

function commands.ws(fd,req)
    local route = req.route
    local function fail(code,msg) return {pb.frame(req,route,nil,code,msg)} end
    if route == "_OnNamespaceConnect" then return {} end
    if route == "Login" then
        local ok, login = pcall(pb.decode,"C2S_EnterGame_Req",req.body)
        if not ok or not token or login.token ~= token then return fail(401,"登录已失效") end
        connection = fd
        return {pb.frame(req,route,pb.encode("S2C_EnterGame_Res",{result="ServerSuccess",config=game.config}))}
    end
    if fd ~= connection then return fail(401,"请重新登录") end
    if route == "Ping" then return {pb.frame(req,"Pong",pb.encode("S2C_Pong_Res",{time=os.time()}))} end
    if empty[route] then return {pb.frame(req,route,pb.encode("S2C_"..route.."_Res",{}))} end
    if not actions[route] then return fail(404,"本地服未开放该功能") end
    -- Request IDs are monotonic within a client login. A socket reconnect
    -- keeps the retry window. A new HTTP login rotates the token and IDs.
    local previous = cache[req.id]
    if previous then
        if previous.route ~= route or previous.body ~= req.body then return fail(409,"请求编号冲突") end
        return {previous.patch,pb.frame(req,route,previous.response)}
    end
    local n = tonumber(req.id)
    if n <= watermark then return fail(409,"请求已过期，请刷新棋盘") end
    local ok, patch, response, snapshot = pcall(mutate,req)
    if not ok then
        if os.getenv("SKY_TRACE") == "1" then
            skynet.error("Rejected",route,tostring(patch):match("[%w_]+%.lua:%d+") or "invalid body")
        end
        return fail(400,"当前棋盘或任务不满足操作条件")
    end
    if not commit(snapshot) then return fail(503,"进度暂时无法保存，请稍后重试") end
    watermark = n
    cache[req.id] = {route=route,body=req.body,patch=patch,response=response}
    table.insert(ids,req.id)
    if #ids > 128 then cache[table.remove(ids,1)] = nil end
    return {patch,pb.frame(req,route,response)}
end

skynet.start(function()
    skynet.dispatch("lua",function(_,_,op,...)
        skynet.retpack(commands[op](...))
    end)
end)
