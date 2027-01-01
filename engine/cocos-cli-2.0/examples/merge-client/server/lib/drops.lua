-- Generated item tables come from the same build as the browser.
local t = require "tables"
local drops = {}

local function draw(options, total)
    if not total then
        total = 0
        for _,r in ipairs(options) do total = total + r.num end
    end
    if total < 1 then return end
    local roll = math.random(total)
    for _,r in ipairs(options) do
        roll = roll - r.num
        if roll <= 0 then return r.id end
    end
end

-- Recreate the same shuffled box from its instance and remaining amount.
-- A retry, a move and a restart must not redraw the contents of a fixed box.
local function fixed(s, spec, v)
    local list = {}
    for _,r in ipairs(spec.chess1) do
        for _=1,r.num do list[#list+1] = r.id end
    end
    local seed = (s.dropSeed or 1) ~ v.gitemid
    for i=#list,2,-1 do
        seed = (1664525 * seed + 1013904223) & 0xffffffff
        local j = seed % i + 1
        list[i],list[j] = list[j],list[i]
    end
    return assert(list[v.num])
end

local minimum = {9,7,9,7,8,0,9,9,7}
local function needs(s, high)
    local result = {}
    for _,menu in ipairs(s.menus) do
        for _,bill in ipairs(menu.bills) do
            local row = t.chess[bill.bill_id]
            if row and (not high or row.level >= (minimum[row.subseries] or 0)) then
                result[row.subseries] = math.max(result[row.subseries] or 0,row.level)
            end
        end
    end
    return result
end

local function super_lucky(s,spec,offset)
    if #spec.super_lucky == 0 then return end
    local demand = needs(s,true)
    local eligible,best,highest = {},nil,-1
    for _,r in ipairs(spec.super_lucky) do
        local base,up = t.chess[r.id],t.chess[r.id+offset]
        local series = base and base.subseries
        local level = demand[series]
        if level and up and up.series == base.series and up.subseries == series then
            if level > highest or (level == highest and series < best) then
                highest,best,eligible = level,series,{}
            end
            if series == best then eligible[#eligible+1] = r end
        end
    end
    if best then return draw(eligible,10000) end
end

function drops.next(s,v,spec,rate)
    local kind = spec.type
    if (kind == 4 or kind == 8 or kind == 9) and spec.pro > 0 and spec.pro == spec.ttl_amount then
        return fixed(s,spec,v),0
    end
    if kind == 9 then
        local demand,eligible = needs(s),{}
        for _,r in ipairs(spec.chess1) do
            local chess = t.chess[r.id]
            if chess and demand[chess.subseries] then eligible[#eligible+1] = r end
        end
        return assert(draw(eligible) or draw(spec.chess1)),0
    end
    if #spec.lucky > 0 or #spec.super_lucky > 0 then
        local offset = t.speed[rate].lucky
        local id = super_lucky(s,spec,offset)
        local tag = id and 10 or 9
        id = id or draw(spec.lucky,10000)
        if not id and spec.lucky_pity > 0 then
            s.pity = (s.pity or 0)+1
            if s.pity >= spec.lucky_pity then id = assert(draw(spec.lucky)) end
        end
        if id and t.chess[id+offset] then
            if spec.lucky_pity > 0 then s.pity = 0 end
            return id+offset,tag
        end
    end
    return assert(draw(spec["chess"..rate])),0
end

function drops.choices(s,id)
    local wanted = needs(s)
    local options = {}
    for _,chess in pairs(t.chess) do
        if chess.box_chess_id == id then
            options[#options+1] = {id=chess.id,priority=wanted[chess.subseries] or 0,random=math.random()}
        end
    end
    table.sort(options,function(a,b)
        if a.priority ~= b.priority then return a.priority > b.priority end
        return a.random < b.random
    end)
    return {options[1].id,options[2].id,options[3].id}
end

return drops
