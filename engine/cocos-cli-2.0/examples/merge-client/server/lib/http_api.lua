local game = require "game"
local json = require "json"
local handlers = {}

function handlers.login(s, _, token, endpoint)
    return {
        token=token, items=s.items, line=s.line, boxs={}, role_id=1,
        role={
            level=s.level,role_id=1,stage=1,guide=tostring(s.guide),guide_trigger=s.trigger,
            guide_action="",times=s.times,login=1,effect_mode=s.effect_mode,ad=0,new_role=s.guide == 1 and 0 or 1,
            order_id=s.menus[1] and s.menus[1].id or 0,line_task_version=0,
        },
        servers={{url=endpoint,load=0}},maps={},generators={},new_reward=0,
    }
end

function handlers.stage(s,p)
    return {max_level=game.max_level(s,p.id)}
end

handlers["stage/enter"] = function(s)
    return {maps=s.maps,grids=s.grids,items=s.items,store=s.store,store_count=s.store_count}
end

handlers["stage/enterinfo"] = function(s)
    return {menus=s.menus,items=s.items,bag_count=#s.bag,bag_id=s.bag[#s.bag] or 0,
            card_bag_count=s.cards and #s.cards or 0,card_id=s.cards and s.cards[#s.cards] or 0,
            air_drop=0,air_end_time=0,air_tag=0,good_feedback=0,max_good_feedback=0,pending={},show_bag={},
            bubble_count=0,build_count=0,first_enter=0,task_reward=s.week and s.week.pending or {},
            heatfire_tag=0,heatfire_count=0,heatfire_end_time=0}
end

handlers["task/menu"] = function(s) return {menus=s.menus,left_time=0,build=false} end
handlers["task/line"] = function(s) return s.line end
handlers["stage/boxinfo"] = game.box_info
handlers["role/store"] = function(s) return {store=s.store,store_count=s.store_count} end
handlers["role/expand"] = game.expand
handlers["role/heartbeat"] = function(s) return {items=s.items,ad=0,power_time=s.rechargeAt} end
handlers["role/times"] = function(s,p)
    local spec = assert(require("tables").speed[p.level])
    assert(s.level >= spec.level and (s.items[3].num >= spec.energy or s.times == p.level))
    s.times = p.level
    return {level=s.times,items=s.items}
end
handlers["development/get"] = function(s)
    return {area=s.area,model=1,show=s.builds,mini_area={},long_id=0,long_tag=0}
end
handlers["development/buybuilding"] = game.construct
handlers["development/buyarea"] = game.buy_area
handlers["development/upgrade"] = game.upgrade
handlers["development/savebuilding"] = game.relocate
handlers["role/effectmode"] = function(s,p)
    assert(p.id == 0 or p.id == 1)
    s.effect_mode = p.id
    return {effect_mode=s.effect_mode}
end
handlers["role/guide"] = function(s,p) return game.report_guide(s,p.guide) end
handlers["role/guidetrigger"] = function(s,p)
    local id = assert(math.tointeger(p.id))
    assert(id > 0 and id <= 100000)
    if id >= 31 and id <= 37 then return {id=id} end
    for _,value in ipairs(s.trigger) do if value == id then return {id=id} end end
    assert(#s.trigger < 512)
    table.insert(s.trigger,id)
    return {id=id}
end

handlers["task/info"] = require("daily").info
handlers["task/reward"] = game.daily_reward
handlers["task/dayseasonreward"] = game.season_reward

-- No external shops, ads, telemetry or social services in the local build.
handlers["shop/show"] = function() return {shop={},shop_conf={}} end
handlers["shop/giftinfo"] = function() return {gift={}} end
handlers["onhook/dailyshareinfo"] = function()
    return {count=0,reward_count=0,total_day=0,share_tag=0,share_role_id=0,owner_role_id=1,
            share_index=0,daily={},reward={}}
end
handlers["role/dayrefresh"] = function() return {bubble_count=0,build_count=0,ad=0} end
for _,route in ipairs({"role/subscribemsg","role/report","role/done","role/cityresidenttap","clientreport"}) do
    handlers[route] = json.object
end
return handlers
