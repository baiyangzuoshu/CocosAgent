-- BattleManagerImpl uses integer division for (RB-RA)/400, including negative differences.
local json=require "json"
local V=require "village"
local d=V.data
local E={}
local floor,min,max=math.floor,math.min,math.max
function E.rating(ra,rb,stars)
    local step=math.modf((rb-ra)/400)
    local expected=1/(1+10^step)
    return math.ceil(stars>0 and 32*(1-expected)*stars/3 or -32*expected)
end
function E.protection(percent)
    return (percent>=90 and 16 or percent>=40 and 12 or 0)*3600
end
function E.snapshot(m,other,now)
    local rates=d.plunderRates[min(#d.plunderRates,V.hall(other))]
    local capacity={gold=0,food=0}
    local used={gold=0,food=0}
    local function info(b) return d.defs[b.t*100+b.l] end
    for _,b in ipairs(other.buildings) do
        if b.job~="build" then
            local f=info(b)
            capacity.gold=capacity.gold+f.gold
            capacity.food=capacity.food+f.food
        end
    end
    -- Save files have pooled balances. Distribute by capacity with cumulative
    -- rounding before applying the distinct town hall and storehouse rates.
    local function share(b,k)
        local cap=info(b)[k]
        if cap==0 then return 0 end
        local prior=used[k]
        used[k]=prior+cap
        local n=floor(used[k]*other[k]/capacity[k])-floor(prior*other[k]/capacity[k])
        return b.t==100 and n or floor(n*rates[2]/100)
    end
    m.layout,m.stores=json.array(),json.array()
    m.gold,m.food=0,0
    for _,b in ipairs(other.buildings) do
        if b.job~="build" then
            table.insert(m.layout,json.array{b.t,b.l,b.x,b.y,0,b.locked and 1 or 0})
            local g,f=share(b,"gold"),share(b,"food")
            if b.t==202 then g=floor(V.stored(b,now)*rates[1]/100) end
            if b.t==200 then f=floor(V.stored(b,now)*rates[1]/100) end
            if g+f>0 then
                table.insert(m.stores,json.array{#m.layout,b.id,g,f})
                m.gold,m.food=m.gold+g,m.food+f
            end
        end
    end
end
function E.debit(m,p,score,now,gold,food)
    local produced={0,0}
    if m.stores then
        local byid={}
        for _,b in ipairs(p.buildings) do byid[b.id]=b end
        for i,row in ipairs(m.stores) do
            local t=m.layout[row[1]][1]
            if t==200 or t==202 then
                local k=t==202 and 1 or 2
                local requested=score.production[i] or 0
                if k==1 then gold=gold-requested else food=food-requested end
                local b=byid[row[2]]
                if b and b.t==t and requested>0 then
                    local stored=V.stored(b,now)
                    local taken=min(requested,floor(stored))
                    b.stamp,b.bank=now,stored-taken
                    produced[k]=produced[k]+taken
                end
            end
        end
    end
    gold,food=min(p.gold,gold),min(p.food,food)
    p.gold,p.food=p.gold-gold,p.food-food
    return gold+produced[1],food+produced[2]
end
return E
