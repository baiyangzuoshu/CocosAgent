-- All mutations run on a candidate snapshot in the owning player's Lua VM.
-- No yields, client-provided rewards, prices or balances.
local t = require "tables"
local drops = require "drops"
local daily = require "daily"
local game = { config=t.config }
local ENERGY, EXP = 10003, 10004

local function find(list, key, value)
    for i,v in ipairs(list) do
        if v[key] == value then return v,i end
    end
end

local function item(s, id)
    return find(s.items, "id", id)
end

local function serial(s)
    s.serial = s.serial + 1
    return s.serial
end

local function award(s, rewards, sign)
    for _,r in ipairs(rewards) do
        local entry = item(s, r.id)
        if not entry then
            entry = { id=r.id, gitemid=serial(s), num=0, guid=0, type=0 }
            table.insert(s.items, entry)
        end
        entry.num = entry.num + r.num * (sign or 1)
        assert(entry.num >= 0, "insufficient balance")
        if r.id == 10002 and sign ~= -1 then daily.event(s,2,r.num) end
        if r.id == 10001 and sign == -1 then daily.event(s,5,r.num) end
    end
end

local function order(id)
    local spec = t.originorder[id]
    if not spec then return {} end
    local bills = {}
    for product in spec.chess_ids:gmatch("%d+") do
        table.insert(bills, {bill_id=tonumber(product)})
    end
    return {{id=id, guid=id, bills=bills, show_reward=spec.rewards, state=0,
             type=0, smile=1, avatar=spec.animal, chess_reward={}}}
end

local function task(id)
    return t.linetask[id] and id <= tonumber(t.config.linetask_max) and {{task_id=id,count=0,status=1}} or {}
end

local function piece(s, id, guid, count)
    local spec = t.generator[id]
    if spec then count = spec.type == 4 and 0 or math.max(1,spec.ttl_amount) end
    local v = {id=id, guid=guid, num=count or 1, gitemid=serial(s), end_time=0, state=0, type=0}
    table.insert(s.maps,v)
    if s.grids[guid].mask == 0 then s.discovered[tostring(id)] = true end
    return v
end

function game.new()
    local s = {serial=1000, maps={}, grids={}, level=1, items={}, menus=order(1), line=task(10001),
               guide=1, trigger={}, builds={}, discovered={}, store={}, store_count=5, bag={},
               seq=0, times=1, rechargeAt=0, area=1, effect_mode=0, nextOrder=2,
               dropSeed=math.random(1,0x7fffffff)}
    for i,n in ipairs({0,0,100,0}) do
        s.items[i] = {id=10000+i, num=n, gitemid=i, type=0, guid=0}
    end
    for _,cell in ipairs(t.board) do
        s.grids[cell.id] = {guid=cell.id, mask=cell.mask}
        if cell.itemid ~= 0 then piece(s,cell.itemid,cell.id) end
    end
    for _,b in ipairs(t.island) do
        table.insert(s.builds,{area=1,id=b.id,gitemid=b.uid,x=b.x,y=b.y,level=1,upgrade_end_time=0})
    end
    return s
end

function game.check(s)
    local occupied, ids = {}, {}
    for _,v in ipairs(s.maps) do
        assert(s.grids[v.guid] and not occupied[v.guid] and not ids[v.gitemid] and v.num >= 0)
        occupied[v.guid], ids[v.gitemid] = true,true
    end
    for _,v in ipairs(s.store) do
        assert(not ids[v.gitemid] and v.guid == 0)
        ids[v.gitemid] = true
    end
    for _,v in ipairs(s.items) do assert(v.num >= 0 and not ids[v.gitemid]) end
    assert(#s.store <= s.store_count and s.guide >= 0)
end

-- Login sends completed IDs. Completing a gated step requires
-- the corresponding board operation, even if the UI report arrives first.
local function completed(s,id)
    for _,n in ipairs(s.trigger) do if n == id then return true end end
    return false
end

local function pending(s,id)
    return s.guide == 25 and not completed(s,id) and (id == 31 or completed(s,id-1))
end

local function finish(s,id,value)
    if t.triggers[id] == value and pending(s,id) then
        s.trigger[#s.trigger+1] = id
        return id
    end
end

function game.recharge(s)
    local now = os.time()
    local energy = item(s,ENERGY)
    local max, interval = t.base.on_hook_max_energy, t.base.on_hook_time
    if energy.num >= max then
        s.rechargeAt = 0
    elseif s.rechargeAt == 0 then
        s.rechargeAt = now + interval
    elseif s.rechargeAt <= now then
        local count = 1 + (now - s.rechargeAt) // interval
        energy.num = math.min(energy.num + count, max)
        s.rechargeAt = energy.num == max and 0 or s.rechargeAt + interval * count
    end
    for _,v in ipairs(s.maps) do
        if v.end_time > 0 and now >= v.end_time and t.generator[v.id] then
            if t.generator[v.id].type == 4 then finish(s,37,v.id) end
            v.num, v.end_time = t.generator[v.id].ttl_amount, 0
        end
    end
    return s.rechargeAt
end

local function advance(s)
    local spec = t.guide[s.guide]
    s.guide = spec and tonumber(spec.next) or 0
end

function game.report_guide(s,id)
    local spec = t.guide[s.guide]
    if tonumber(id) == s.guide and spec and (spec.cate == 0 or spec.cate == 1 or s.guide == 10) then
        advance(s)
    end
    return {next=tostring(s.guide)}
end

function game.max_level(s, id)
    local target = t.chess[id] or t.generator[id]
    local level = 0
    if target then
        for key in pairs(s.discovered) do
            local v = t.chess[tonumber(key)] or t.generator[tonumber(key)]
            if v and v.series == target.series and v.subseries == target.subseries then
                level = math.max(level,v.level)
            end
        end
    end
    return level
end

local function at(s,cell)
    assert(s.grids[cell] and s.grids[cell].mask == 0, "locked cell")
    return find(s.maps,"guid",cell)
end

local function remove(s,v)
    local _,i = find(s.maps,"gitemid",v.gitemid)
    table.remove(s.maps,assert(i))
    v.guid = 0
    return v
end

function game.Move(s,p)
    local a = assert(find(s.maps,"gitemid",p.source))
    local b = at(s,p.dest)
    assert(at(s,a.guid) == a and a ~= b)
    if b then b.guid = a.guid end
    a.guid = p.dest
    local maps = {a,b}
    return {maps=maps, show_maps=maps}
end

local function reveal(s,cell)
    local function coord(row)
        local y,x = row.pos:match("^(%d+)%-(%d+)$")
        return tonumber(x),tonumber(y)
    end
    s.grids[cell].mask = 0
    local x,y = coord(t.board[cell])
    for _,row in ipairs(t.board) do
        local xx,yy = coord(row)
        if s.grids[row.id].mask == 2 and math.abs(xx-x)+math.abs(yy-y) == 1 then
            s.grids[row.id].mask = 1
        end
    end
end

function game.Merge(s,p)
    local a = assert(find(s.maps,"gitemid",p.source))
    local b = assert(find(s.maps,"gitemid",p.dest))
    assert(a ~= b and a.id == b.id and at(s,a.guid) == a and s.grids[b.guid].mask <= 1)
    local upgrade = t.item[a.id].update
    assert(upgrade and upgrade > 0)
    local spec = t.generator[upgrade]
    if spec then
        local building = find(s.builds,"id",spec.series)
        if building then building.level = math.max(building.level,spec.level) end
    end
    local cell = b.guid
    remove(s,a)
    remove(s,b)
    reveal(s,cell)
    local result = piece(s,upgrade,cell,t.item[a.id].cate == 5 and (a.num+b.num) or 1)
    local rule = t.guide[s.guide]
    if rule and rule.cate == 5 and rule.value == a.id then advance(s) end
    local guide = finish(s,32,a.id) or finish(s,34,a.id) or s.guide
    daily.event(s,4,1)
    return {show_maps={result},maps={a,b,result},guide=guide}
end

local function product(options)
    local sum = 0
    for _,v in ipairs(options) do sum = sum + v.num end
    assert(sum > 0)
    local roll = math.random(sum)
    for _,v in ipairs(options) do
        roll = roll - v.num
        if roll <= 0 then return v.id end
    end
end

local function produce(s,v,spec,dest)
    local energy = item(s,ENERGY)
    local kind = spec.type
    assert(kind ~= 0 and kind ~= 6 and kind ~= 7)
    local cost = (kind == 2 or kind == 4 or kind == 8 or kind == 9) and 0 or s.times
    local rate = (kind == 1 or kind == 3) and s.times or 1
    assert(v.id == spec.id and v.num > 0 and v.end_time <= os.time() and not at(s,dest) and energy.num >= cost)
    local output,tag = drops.next(s,v,spec,rate)
    v.num = math.max(0,v.num-rate)
    if v.num == 0 then
        if kind == 3 or kind == 4 or kind == 8 or kind == 9 then
            remove(s,v)
            v.end_time,v.state = 0,1
        else
            v.end_time = os.time()+math.max(1,spec.time)
        end
    end
    energy.num = energy.num-cost
    game.recharge(s)
    local created = piece(s,output,dest)
    created.type = tag
    return created
end

function game.Build(s,p)
    local v = assert(at(s,p.source))
    if pending(s,33) and v.id == p.id and v.id == t.item[t.triggers[32]].update then
        assert(not at(s,p.dest))
        local output = piece(s,t.triggers[33],p.dest)
        return {maps={output},show_maps={output},guide=finish(s,33,output.id)}
    end
    local maps = {v,produce(s,v,assert(t.generator[p.id]),p.dest)}
    return {maps=maps,show_maps=maps,guide=s.guide}
end

function game.BuildAuto(s,p)
    local v = assert(at(s,p.source))
    local spec = assert(t.generator[p.id])
    assert(spec.type == 2 and p.dest:match("^%d[%d,]*$") and #p.dest <= 256)
    local maps = {v}
    for dest in p.dest:gmatch("%d+") do
        maps[#maps+1] = produce(s,v,spec,tonumber(dest))
    end
    return {maps=maps,show_maps=maps}
end

function game.BuildItemOpen(s,p)
    local v = assert(at(s,p.source))
    local spec = assert(t.generator[v.id])
    assert(spec.type == 4 and v.num == 0 and v.end_time == 0)
    v.num,v.end_time = spec.ttl_amount,os.time()+spec.time
    return {maps={v},show_maps={v},guide=finish(s,36,v.id) or s.guide}
end

function game.BuildCd(s,p)
    local v = assert(at(s,p.source))
    local spec = assert(t.generator[v.id])
    local remaining = v.end_time-os.time()
    assert(v.id == p.id and (p.cate or 0) == 0 and remaining > 0)
    local guide = finish(s,37,v.id)
    if not guide then
        local cost
        for _,tier in ipairs(t.gemcost) do
            if tier.time >= spec.time then
                cost = math.ceil(remaining*tier.gem/tier.time)
                break
            end
        end
        assert(cost and cost > 0)
        award(s,{{id=10001,num=cost}},-1)
    end
    v.num,v.end_time = spec.ttl_amount,0
    return {maps={v},show_maps={v},guide=guide or s.guide}
end

local function owned(s,key,category)
    local v = assert(find(s.maps,"gitemid",key))
    assert(v.num > 0 and at(s,v.guid) == v and t.item[v.id].cate == category)
    return v
end

local function consume(s,v)
    v.num = v.num-1
    if v.num == 0 then
        remove(s,v)
        v.state = 1
    end
    return v
end

function game.Gem(s,p)
    local gem = owned(s,p.gitemid,6)
    local cell = tonumber(assert(p.dests:match("^%d+$")))
    local target = assert(find(s.maps,"guid",cell))
    assert(s.grids[cell].mask <= 1 and gem ~= target)
    local spec = t.item[target.id]
    assert(spec.cate ~= 2 and spec.update > 0 and t.item[spec.update].cate ~= 2)
    reveal(s,cell)
    remove(s,target)
    local result = piece(s,spec.update,cell)
    return {maps={target,result,consume(s,gem)},show_maps={result}}
end

function game.Clipper(s,p)
    local tool = owned(s,p.gitemid,5)
    local a,b = p.dests:match("^(%d+),(%d+)$")
    a,b = tonumber(a),tonumber(b)
    local x,y = at(s,a),at(s,b)
    assert(a ~= b and (x==nil) ~= (y==nil))
    local target = x or y
    assert(target ~= tool and t.item[target.id].level > 1)
    local before = assert(t.item[target.id-1])
    assert(before.update == target.id)
    remove(s,target)
    local one,two = piece(s,before.id,a),piece(s,before.id,b)
    return {maps={target,consume(s,tool),one,two},show_maps={one,two}}
end

function game.Sand(s,p)
    local tool = owned(s,p.gitemid,9)
    local duration = assert(find(t.base.sand_timer,"id",tool.id)).num
    local now,maps,shown = os.time(),{consume(s,tool)},{}
    for _,v in ipairs(s.maps) do
        if t.generator[v.id] and v.end_time > now then
            v.end_time = math.max(now,v.end_time-duration)
            maps[#maps+1],shown[#shown+1] = v,v
        end
    end
    game.recharge(s)
    return {maps=maps,show_maps=shown}
end

local function choose(s,box,id)
    local cell = box.guid
    remove(s,box)
    local result = piece(s,id,cell)
    return {maps={box,result},show_maps={result}}
end

function game.BaseBox(s,p)
    local box = owned(s,p.gitemid,2)
    local spec = t.generator[box.id]
    assert(spec.type == 6 and find(spec.chess1,"id",p.id))
    return choose(s,box,p.id)
end

function game.box_info(s,p)
    local box = owned(s,p.gitemid,2)
    assert(t.generator[box.id].type == 7)
    if not s.choice or s.choice.key ~= box.gitemid then
        s.choice = {key=box.gitemid,ids=drops.choices(s,box.id)}
    end
    return {box_info=s.choice.ids}
end

function game.BoxOpen(s,p)
    local box = owned(s,assert(s.choice).key,2)
    assert(t.generator[box.id].type == 7)
    for _,id in ipairs(s.choice.ids) do
        if id == p.id then
            s.choice = nil
            return choose(s,box,id)
        end
    end
    error("not offered")
end

-- Local ordinary orders: use unlocked generator series, configured energy
-- tiers, bill counts and chess prices. Event and long orders are separate.
local function ordinary(s)
    local available, choices = {},{}
    for _,collection in ipairs({s.maps,s.store}) do
        for _,v in ipairs(collection) do
            local spec = t.generator[v.id]
            if spec and (v.guid == 0 or s.grids[v.guid].mask == 0) then
                for _,out in ipairs(spec.chess1) do
                    local c = t.chess[out.id]
                    if c then available[c.subseries] = true end
                end
            end
        end
    end
    for _,v in pairs(t.chess) do
        if available[v.subseries] and v.energy > 0 and v.price[1] and v.series > 0 then
            choices[#choices+1] = v
        end
    end
    if #choices == 0 then return end
    local tier = t.base.order_tier[product(t.level[s.level].order_diff)]
    local budget = math.random(tier.id,tier.num)
    local count = 1
    for _,row in ipairs(t.bill_count) do
        if budget >= row.min and budget <= row.max then count = product(row.weights); break end
    end
    local bills,rewards = {},{}
    for i=count,1,-1 do
        local best,score
        for _,choice in ipairs(choices) do
            local d = math.abs(choice.energy-budget/i)
            if not score or d < score or (d == score and math.random(2)==1) then best,score = choice,d end
        end
        bills[#bills+1] = {bill_id=best.id}
        for _,price in ipairs(best.price) do
            local reward = find(rewards,"id",price.id)
            if reward then reward.num = reward.num+price.num
            else rewards[#rewards+1] = {id=price.id,num=price.num} end
        end
        budget = budget-best.energy
        if budget <= 0 then break end
    end
    local id = serial(s)
    return {id=id,guid=id,bills=bills,show_reward=rewards,state=0,type=0,smile=1,avatar=0,chess_reward={}}
end

local function fill_orders(s)
    local limit = t.level[s.level].max_order
    while #s.menus < limit do
        local fixed = t.originorder[s.nextOrder]
        if fixed then
            table.insert(s.menus,order(fixed.id)[1])
            s.nextOrder = fixed.next
        else
            local extra = ordinary(s)
            if not extra then break end
            table.insert(s.menus,extra)
        end
    end
end

function game.MenuReward(s,p)
    local menu,index = assert(find(s.menus,"guid",p.id))
    assert(p.chess:match("^%d[%d,]*$") and not p.chess:find(",,") and not p.chess:match(",$"))
    local needed, gone = {}, {}
    for _,bill in ipairs(menu.bills) do needed[bill.bill_id] = (needed[bill.bill_id] or 0)+1 end
    for key in p.chess:gmatch("%d+") do
        local v = assert(find(s.maps,"gitemid",tonumber(key)))
        assert(at(s,v.guid) == v and (needed[v.id] or 0) > 0)
        needed[v.id] = needed[v.id]-1
        table.insert(gone,remove(s,v))
    end
    assert(#gone == #menu.bills)
    award(s,menu.show_reward)
    daily.event(s,6,1)
    daily.event(s,3,menu.smile)
    table.remove(s.menus,index)
    fill_orders(s)
    local rule = t.guide[s.guide]
    if rule and rule.cate == 2 and rule.value == p.id and rule.id ~= 10 then advance(s) end
    return {show=menu.show_reward, maps=gone, menus=s.menus, guide=s.guide}
end

function game.construct(s,p)
    local current = assert(s.line[1])
    local spec = assert(t.linetask[p.task_id])
    local building = assert(t.building[p.id])
    assert(p.area == spec.area and p.area <= s.area)
    assert(current.task_id == spec.id and current.status == 1 and spec.cate == 1)
    local permitted = false
    for _,id in ipairs(spec.Building) do if id == p.id then permitted = true end end
    assert(permitted)
    local x,y = spec.pos:match("^(%d+),(%d+)$")
    assert(x and y)
    award(s,building.coin,-1)
    local placed = {area=spec.area,id=p.id,gitemid=serial(s),level=1,x=tonumber(x),y=tonumber(y),upgrade_end_time=0}
    table.insert(s.builds,placed)
    current.status,current.count = 2,1
    local rule = t.guide[s.guide]
    if rule and rule.cate == 3 and rule.value == spec.id then advance(s) end
    return {show={placed},items=s.items,area=s.area,guide=s.guide}
end

function game.buy_area(s)
    local current = assert(s.line[1])
    local spec = assert(t.linetask[current.task_id])
    assert(spec.cate == 3 and current.status == 1 and spec.value == s.area+1)
    award(s,t.area[spec.value].coin,-1)
    s.area = spec.value
    current.status,current.count = 2,1
    return {area=s.area,items=s.items,long_id=0,long_tag=0}
end

function game.upgrade(s,p)
    local current = assert(s.line[1])
    local spec = assert(t.linetask[current.task_id])
    local v = assert(find(s.builds,"gitemid",p.building_id))
    assert(not p.task_id or p.task_id == 0 or p.task_id == spec.id)
    assert(spec.cate == 2 and current.status == 1 and v.level+1 == spec.value)
    assert(v.id == spec.Building[1])
    award(s,assert(t.upgrade[v.id][spec.value]),-1)
    v.level = spec.value
    current.status,current.count = 2,1
    return {area=s.area,show={v},items=s.items}
end

function game.relocate(s,p)
    local v = assert(find(s.builds,"gitemid",p.building_id))
    local spec = t.building[v.id]
    local x,y = assert(math.tointeger(p.x)),assert(math.tointeger(p.y))
    assert(x>=0 and y>=0 and x+spec.lotx<=t.land.width and y+spec.loty<=t.land.height)
    assert(p.area <= s.area and t.land.cells[y*t.land.width+x+1] == p.area)
    for _,other in ipairs(s.builds) do
        if v ~= other then
            local b = t.building[other.id]
            assert(x+spec.lotx<=other.x or other.x+b.lotx<=x or y+spec.loty<=other.y or other.y+b.loty<=y)
        end
    end
    v.x,v.y,v.area = x,y,p.area
    return {area=s.area,show={v}}
end

local function grant(s,rewards)
    local ordered,show = {},{}
    for i,r in ipairs(rewards) do ordered[i] = {index=i,entry=r} end
    table.sort(ordered,function(a,b)
        local x,y = a.entry.rate or 0,b.entry.rate or 0
        return x < y or (x == y and a.index < b.index)
    end)
    for _,v in ipairs(ordered) do
        local r = v.entry
        if t.item[r.id] and t.item[r.id].cate == 1 then
            award(s,{r})
        elseif t.item[r.id] and t.item[r.id].cate == 10 then
            s.cards = s.cards or {}
            for _=1,r.num do table.insert(s.cards,r.id) end
        else
            for _=1,r.num do table.insert(s.bag,r.id) end
        end
        table.insert(show,{id=r.id,num=r.num})
    end
    return show
end

function game.daily_reward(s,p)
    return daily.claim(s,assert(p.id),grant)
end

function game.season_reward(s)
    return daily.claim(s,nil,grant)
end

function game.LineReward(s,p)
    local current = assert(s.line[1])
    assert(current.task_id == p.id and current.status == 2)
    local spec = t.linetask[p.id]
    local show = {}
    for _,v in ipairs(spec.exp_rewards) do table.insert(show,v) end
    award(s,spec.exp_rewards)
    for _,v in ipairs(grant(s,spec.chess_rewards)) do table.insert(show,v) end
    s.line = task(spec.next)
    for _,rule in pairs(t.guide) do
        if rule.cate == 3 and rule.value == p.id and tonumber(rule.next) == s.guide then
            advance(s)
            break
        end
    end
    local level,level_reward = t.level[s.level]
    if level and level.exp[1] and item(s,EXP).num >= level.exp[1].num and t.level[s.level+1] then
        award(s,level.exp,-1)
        s.level = s.level + 1
        daily.refresh(s)
        level_reward = grant(s,level.reward)
        fill_orders(s)
    end
    return {show=show, level=s.level, task=s.line, guide=s.guide,
            level_reward=level_reward, new_reward=grant(s,spec.new_reward),menus=level_reward and s.menus}
end

function game.Acquire(s,p)
    assert(#s.bag > 0 and not at(s,p.dest))
    local id = table.remove(s.bag)
    local maps = {piece(s,id,p.dest)}
    return {maps=maps,show_maps=maps,guide=finish(s,31,id) or finish(s,35,id) or s.guide}
end

function game.PutIn(s,p)
    local v = assert(at(s,p.source))
    assert(v.gitemid == p.item and #s.store < s.store_count)
    remove(s,v)
    v.index = #s.store+1
    table.insert(s.store,v)
    return {maps={v},store=s.store,store_count=s.store_count}
end

function game.PullOut(s,p)
    assert(not at(s,p.dest))
    local v,i = find(s.store,"gitemid",p.item)
    assert(v)
    table.remove(s.store,i)
    for n,entry in ipairs(s.store) do entry.index = n end
    v.guid,v.index = p.dest,nil
    table.insert(s.maps,v)
    return {maps={v},show_maps={v},guide=s.guide}
end

function game.expand(s)
    local cost = assert(find(t.base.warehouse_cost,"id",s.store_count+1))
    award(s,{{id=10001,num=cost.num}},-1)
    s.store_count = s.store_count+1
    return {items=s.items,store_count=s.store_count,store=s.store}
end

function game.Sell(s,p)
    local v = assert(at(s,p.source))
    assert(p.id == v.id)
    local spec = assert(t.item[v.id])
    if spec.cate == 2 then
        local generator = assert(t.generator[v.id])
        local hasPeer,producer = false,false
        for _,list in ipairs({s.maps,s.store}) do
            for _,other in ipairs(list) do
                local peer = t.generator[other.id]
                if peer and peer.series == generator.series and other ~= v then
                    hasPeer = hasPeer or peer.level >= generator.level
                    producer = producer or peer.pro > 0
                end
            end
        end
        assert(hasPeer and (generator.pro > 0 or producer))
    end
    local price = {}
    for _,r in ipairs(spec.price) do
        if r.id > 0 and r.num > 0 then price[#price+1] = r end
    end
    award(s,price)
    s.undo = {piece=remove(s,v),price=price}
    return {maps={{id=v.id,gitemid=v.gitemid,guid=0,num=0,end_time=0,state=2,type=v.type}},
            item_id=v.id,show_items=price}
end

function game.Recall(s,p)
    assert(s.undo and not at(s,p.dest))
    local v = s.undo.piece
    award(s,s.undo.price,-1)
    s.undo = nil
    v.guid = p.dest
    table.insert(s.maps,v)
    return {maps={v},show_maps={v},item_id=v.id}
end

return game
