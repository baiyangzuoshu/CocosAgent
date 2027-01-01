package.path="./lualib/?.lua"
local json=require "json"
local replay=require "combat"
local d=require("village").data
local E=require "economy"
local V=require "village"
for _,v in ipairs({{0,0,0,-16},{0,0,1,6},{0,0,2,11},{0,0,3,16},{399,0,3,16},{400,0,3,3},{0,400,3,30},{0,400,0,-2}}) do
    assert(E.rating(v[1],v[2],v[3])==v[4])
end
for _,v in ipairs({{39,0},{40,12},{89,12},{90,16},{100,16}}) do assert(E.protection(v[1])==v[2]*3600) end
for _,v in ipairs({{1,1},{100,1},{999,9},{1000,5},{10000,25},{100000,125},{1000000,600},{10000000,3000}}) do
    assert(V.price(v[1])==v[2])
end
local p,m=V.new("test",10000),{}
p.buildings[#p.buildings+1]={id=55,t=203,l=1,x=30,y=30}
E.snapshot(m,p,10000)
assert(m.gold==300+225+249 and m.food==750)
local g,f=E.debit(m,p,{production={[2]=249}},10000,m.gold,m.food)
assert(g==m.gold and f==m.food and p.gold==225 and p.food==0 and math.floor(p.buildings[2].bank)==250)
-- Exercise every threshold, rank prerequisite and duplicate check without writing a realm.
local hero=V.new("tests",10000)
hero.tutorial=13
hero.buildings[#hero.buildings+1]={t=203,l=11}
hero.buildings[#hero.buildings+1]={t=100,l=9}
hero.buildings[#hero.buildings+1]={t=2,l=10}
hero.buildings[#hero.buildings+1]={t=4,l=10}
for i,a in ipairs(d.achievements) do
    if a.action=="npc_stars" then hero.stars[0]=a.target
    else
        local key=a.action=="destroy" and "destroy"..a.t or a.action=="loot" and "loot"..a.resource or a.action
        hero.stats[key]=a.target
    end
    local before=hero.gems
    V.ops.reward(hero,{index=i-1})
    assert(hero.gems==before+a.gems)
    assert(not pcall(V.ops.reward,hero,{index=i-1}))
end
assert(#hero.prizes==45)
local clean=V.new("tests",10000)
local gems=clean.gems
local mushroom
for _,b in ipairs(clean.buildings) do if b.t==608 then mushroom=b break end end
V.ops.upgrade(clean,{id=mushroom.id},10000)
V.tick(clean,10011)
V.tick(clean,10012)
assert(clean.gems==gems+1 and clean.stats.clear_obstacles==1)
local old=V.new("tests",10000)
old.tutorial,old.stats,old.prizes,old.gift=nil,nil,nil,true
V.tick(old,10001)
assert(old.tutorial==13 and not old.army[7])
print("PASS: 45 Lua award tiers, timed clear, old gift migration")
local input <close> = assert(io.open("../.cocos/model/samples.json","rb"))
local samples=json.decode(input:read("a"))
local results=json.array()
for i,a in ipairs(samples) do
    local m={rules=a.rules,gold=a.gold,food=a.food,level=a.level,army=a.army,ranks=a.ranks,orders=json.array(),ticks=0}
    if a.level<0 then m.layout=d.villages[1-a.level] end
    results[i]=replay(m,a.orders,3600)
end
local file <close> = assert(io.open("../.cocos/model/parity.json","wb"))
file:write(json.encode(results))
