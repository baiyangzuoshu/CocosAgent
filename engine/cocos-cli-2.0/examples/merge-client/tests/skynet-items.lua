-- Rule-level examples only, with new in-memory objects. No server, account,
-- clock manipulation, filesystem access or interaction with a running game.
package.path = "./server/lib/?.lua;./server/.build/?.lua;"..package.path
local game = require "game"
local drops = require "drops"
local t = require "tables"
local pb = require "protobuf"
local checks = 0
local function ok(label)
    checks = checks+1
    print("PASS "..label)
end

local function board(...)
    local s = {grids={},items={{id=10003,gitemid=3,num=100},{id=10001,gitemid=1,num=50}},
               maps={},store={},store_count=5,bag={},discovered={},serial=100,seq=0,guide=25,
               trigger={},level=1,times=1,menus={},rechargeAt=0}
    for i=1,63 do s.grids[i] = {guid=i,mask=0} end
    for i,id in ipairs({...}) do
        s.maps[i] = {id=id,guid=i,gitemid=10+i,num=1,state=0,end_time=0,type=0}
    end
    return s
end

local function apply(s,name,data)
    local result = game[name](s,data)
    local wire = "S2C_Stage"..name.."_Res"
    local decoded = pb.decode(wire,pb.encode(wire,result))
    assert(#decoded.maps == #result.maps)
    game.check(s)
    return decoded
end

local s = board(46001,31103,21004)
assert(not pcall(game.Gem,s,{gitemid=11,dests="3"}))
s.grids[2].mask = 1
local gem = apply(s,"Gem",{gitemid=11,dests="2"})
assert(gem.show_maps[1].id == 31104 and #s.maps == 2 and s.grids[2].mask == 0)
ok("gem target validation and reveal")

s = board(45001,31104,45001)
local tool = apply(s,"Merge",{source=11,dest=13}).show_maps[1]
assert(tool.num == 2 and tool.id == 45001)
assert(not pcall(game.Clipper,s,{gitemid=tool.gitemid,dests="2,3"}))
local split = apply(s,"Clipper",{gitemid=tool.gitemid,dests="2,1"})
assert(split.show_maps[1].id == 31103 and split.show_maps[2].id == 31103)
assert(split.maps[2].num==1)
ok("scissor stacks, split a piece into two lower-level pieces")

s = board(47004,47006)
assert(not pcall(game.BaseBox,s,{gitemid=11,id=21004}))
local key = apply(s,"BaseBox",{gitemid=11,id=21001})
assert(key.show_maps[1].id==21001)
local options = game.box_info(s,{gitemid=12}).box_info
assert(#options == 3 and options[1]~=options[2] and options[2]~=options[3] and options[1]~=options[3])
assert(game.box_info(s,{gitemid=12}).box_info[2]==options[2])
assert(not pcall(game.BoxOpen,s,{id=21005}))
local chosen = apply(s,"BoxOpen",{id=options[2]})
assert(chosen.show_maps[1].id==options[2])
assert(not pcall(game.BoxOpen,s,{id=options[1]}))
ok("ordinary and order choice boxes, repeated choices rejected")

s = board(47046,44001)
s.maps[1].num = 0
local box = apply(s,"BuildItemOpen",{source=1}).show_maps[1]
apply(s,"Sand",{gitemid=12})
assert(s.maps[1].end_time == box.end_time-600)
apply(s,"BuildCd",{source=1,id=47046,cate=0})
assert(s.items[2].num == 40 and s.maps[1].end_time == 0)
assert(not pcall(game.BuildCd,s,{source=1,id=47046,cate=0}))
ok("hourglass and crystal cost from remaining time")

s = board(21005)
local spec = t.generator[21005]
for _,rate in ipairs({1,2,4,8}) do
    s.pity = spec.lucky_pity-1
    local id,tag = drops.next(s,s.maps[1],spec,rate)
    assert(t.chess[id] and tag == 9 and s.pity == 0)
end
assert(not pcall(game.Sell,s,{id=21005,source=1}))
ok("lucky threshold across all four multipliers, last top generator protected")

local http = require "http_api"
local daily = require "daily"
local json = require "json"
s = game.new()
assert(not pcall(http["task/info"],s))
s.level=5
local day = http["task/info"](s)
assert(#day.task==35 and day.task_level==5 and day.task_point.season > os.time())
local first = day.task[1].task_id
assert(day.task[1].status == 1 and day.task[1].count==1)
assert(not pcall(http["task/reward"],s,{id=first+2}))
local loginReward = http["task/reward"](s,{id=first})
assert(loginReward.task_point.point==10 and loginReward.show[1].id==10002)
assert(not pcall(http["task/reward"],s,{id=first}))
local restored=json.decode(json.encode(s))
local reloaded=http["task/info"](restored)
assert(reloaded.task[1].status==2 and reloaded.task[1].count==1 and reloaded.task_point.point==10)
local mergeTask=t.task[first+2]
assert(mergeTask.cate==4)
daily.event(restored,4,mergeTask.need-1)
assert(not pcall(http["task/reward"],restored,{id=mergeTask.id}))
daily.event(restored,4,1)
assert(http["task/reward"](restored,{id=mergeTask.id}).task_point.point==10+mergeTask.point)
assert(#http["task/dayseasonreward"](restored).show == 0)
ok("daily task level gate, login, progress threshold, round-trip and claim once")

local current,seen,sites,area=10001,{}, {},1
local count=0
while current>0 and current<=tonumber(t.config.linetask_max) do
    local task=assert(t.linetask[current])
    assert(not seen[current])
    seen[current],count=true,count+1
    if task.cate == 3 then
        area=area+1
        assert(task.value==area and t.area[area].coin)
    else
        local id=task.Building[1]
        local key=task.pos..":"..id
        assert(task.area<=area)
        if task.cate==1 then
            assert(not sites[key] and t.building[id].coin)
            sites[key]=1
        else
            assert(task.cate==2 and sites[key]+1==task.value and t.upgrade[id][task.value])
            sites[key]=task.value
        end
    end
    current=task.next
end
assert(seen[11011] and not seen[11012] and count==1011 and area==8)
ok("static task chain, prices and sites within the configured cap")
print("rule checks",checks)
