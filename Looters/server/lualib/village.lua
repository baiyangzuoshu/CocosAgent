local json = require "json"
local array = json.array
local V = {}
local cfg <close> = assert(io.open(os.getenv("LOOTERS_WEB") and os.getenv("LOOTERS_WEB").."/public/game.json" or "../public/game.json","rb"))
local d = json.decode(cfg:read("a"))
V.data = d
local floor, ceil, min, max = math.floor, math.ceil, math.min, math.max

-- Domain rejections roll back the entire request in the owner service.
local function check(ok,msg)
    if not ok then error({error=msg or "操作不合法"},0) end
    return ok
end
V.check=check
local function integer(k,lo,hi)
    check(math.type(k)=="integer" and k>=lo and k<=hi)
    return k
end
V.integer=integer
function V.text(s,n)
    check(type(s)=="string" and s:match("%S") and not s:find("%c") and utf8.len(s)<=n,"名称或内容不符合要求")
    return s
end
local function building(id,t,l,x,y,now,locked)
    return {id=id,t=t,l=l,x=x,y=y,bank=0,stamp=now,locked=locked,finish=0,queue=array(),trained=0}
end
function V.new(name,now)
    local p={name=V.text(name,10),buildings=array(),uid=#d.villages[1],
        gold=d.init[1],food=d.init[2],gems=d.init[3],xp=d.init[4],level=1,cups=0,
        army={},ranks={},stars={},raided={},shield=0,cooldown=array{0,0,0},
        reports=array(),defense=array(),music=true,sound=true,reward=array(),gift=false,prizes=array(),stats={},tutorial=0}
    for i,r in ipairs(d.villages[1]) do
        p.buildings[i]=building(i,r[1],r[2],r[3],r[4],now-r[5],r[6]~=0)
    end
    return p
end
local function info(b) return d.defs[b.t*100+b.l] end
local function nextdef(b)
    if b.locked or b.t>=600 then return info(b) end
    return check(d.defs[b.t*100+b.l+1],"已达到最高等级")
end
local function unit(p,t) return check(d.units[t*100+(p.ranks[t] or 1)]) end
local function ready(b,t) return b.t==t and b.job~="build" and not b.locked end
local function find(p,id)
    for i,b in ipairs(p.buildings) do if b.id==id then return b,i end end
    check(false,"未找到建筑")
end
local function count(p,t,all)
    local n=0
    for _,b in ipairs(p.buildings) do if ready(b,t) or (all and b.t==t) then n=n+1 end end
    return n
end
function V.hall(p)
    for _,b in ipairs(p.buildings) do if b.t==100 then return b.l end end
end
local function capacity(p,m)
    if m=="gems" then return 99999999 end
    local n=0
    for _,b in ipairs(p.buildings) do if b.job~="build" then n=n+info(b)[m] end end
    return n
end
function V.used(p,magic,queued)
    local used=0
    local function add(t,n)
        if (t>10)==magic then used=used+n*unit(p,t).size end
    end
    for t,n in pairs(p.army) do add(t,n) end
    if queued then
        for _,b in ipairs(p.buildings) do for _,t in ipairs(b.queue) do add(t,1) end end
    end
    return used
end
function V.room(p,magic)
    local n=0
    for _,b in ipairs(p.buildings) do if ready(b,magic and 5 or 1) then n=n+info(b).space end end
    return n-V.used(p,magic,true)
end
function V.gain(p,m,n)
    local inc=max(0,min(floor(n),capacity(p,m)-p[m]))
    p[m]=p[m]+inc
    return inc
end
function V.spend(p,m,n)
    check(n>=0 and p[m]>=n,({food="粮食",gold="金币",gems="宝石"})[m].."不足")
    p[m]=p[m]-n
end
function V.xp(p,n)
    p.xp=p.xp+n
    while p.level<#d.xp and p.xp>=d.xp[p.level] do
        p.xp=p.xp-d.xp[p.level]
        p.level=p.level+1
    end
end
local function stored(b,now)
    local f=info(b)
    return min(f.cap,b.bank+max(0,now-b.stamp)*f.rate/3600)
end
V.stored=stored
function V.price(n)
    for i=#d.prices,1,-1 do
        local tier=d.prices[i]
        if n>=tier[1] then return floor(n*tier[2]/tier[1]) end
    end
    return 1
end
local function cost(sec)
    if sec<=60 then return sec>0 and 1 or 0 end
    if sec<=3600 then return ceil(1+(sec-60)*19/3540) end
    if sec<=86400 then return ceil(20+(sec-3600)*240/82800) end
    return ceil(260+(sec-86400)*740/518400)
end
function V.add(p,key,n)
    p.stats[key]=(p.stats[key] or 0)+(n or 1)
end
function V.advance(p)
    local s=p.stats
    s.victory_points=max(s.victory_points or 0,p.cups)
    local prior=p.tutorial
    while p.tutorial<#d.missions do
        local a=d.missions[p.tutorial+1]
        local done=false
        if a.t>0 then
            local amount=0
            for _,b in ipairs(p.buildings) do if ready(b,a.t) and b.l>=a.level then amount=amount+1 end end
            done=amount>=a.count
        elseif a.train>0 then done=(s.trained or 0)>=a.train
        elseif p.tutorial==1 then done=s.defended==1
        elseif p.tutorial==10 then done=s.renamed==1
        elseif p.tutorial==12 then done=s.opened==1
        else done=(p.stars[a.stage] or 0)>0 end
        if not done then break end
        if a.amount>0 then V.gain(p,a.reward,a.amount) end
        if a.xp>0 then V.xp(p,a.xp) end
        if a.troops>0 then p.gift=true s.support=a.troops end
        p.tutorial=p.tutorial+1
    end
    if s.support and s.support>0 then
        local n=min(s.support,V.room(p,false)//unit(p,7).size)
        if n>0 then p.army[7]=(p.army[7] or 0)+n s.support=s.support-n end
    end
    return prior~=p.tutorial
end
local function progress(p,a)
    if a.action=="upgrade" then
        local level=0
        for _,b in ipairs(p.buildings) do if ready(b,a.t) then level=max(level,b.l) end end
        return level
    end
    if a.action=="npc_stars" then
        local stars=0
        for _,n in pairs(p.stars) do stars=stars+n end
        return stars
    end
    if a.action=="unit_unlock" then
        for _,b in ipairs(p.buildings) do if ready(b,2) and b.l>=unit(p,a.t).level then return 1 end end
        return 0
    end
    local key=a.action=="destroy" and "destroy"..a.t or a.action=="loot" and "loot"..a.resource or a.action
    return p.stats[key] or 0
end
function V.tick(p,now)
    p.tutorial=p.tutorial or (p.gift and #d.missions or 0)
    p.stats=p.stats or {}
    p.prizes=p.prizes or array()
    local changed=false
    for i=#p.buildings,1,-1 do
        local b=p.buildings[i]
        if b.job and b.finish<=now then
            local f=b.job=="build" and info(b) or nextdef(b)
            if b.job=="clear" then
                table.remove(p.buildings,i)
                if f.loot~="" then V.gain(p,f.loot,f.amount) end
                V.add(p,"clear_obstacles")
            elseif b.job=="upgrade" then
                b.bank=stored(b,b.finish)
                b.stamp=b.finish
                b.l=b.l+1
            elseif b.job=="build" then b.stamp=b.finish
            else b.locked=false end
            V.xp(p,floor(math.sqrt(f.seconds)))
            b.job,b.finish,b.paid=nil,0,nil
            changed=true
        end
        while #b.queue>0 and b.trained<=now do
            local t=table.remove(b.queue,1)
            p.army[t]=(p.army[t] or 0)+1
            if t<=10 then V.add(p,"trained") end
            b.trained=#b.queue>0 and b.trained+unit(p,b.queue[1]).seconds or 0
            changed=true
        end
    end
    if p.research and p.research.finish<=now then
        local t=p.research.t
        p.ranks[t]=(p.ranks[t] or 1)+1
        p.research=nil
        changed=true
    end
    return V.advance(p) or changed
end
local function plot(p,t,x,y,ignore)
    local n=check(d.defs[t*100+1]).n
    integer(x,4,40-n)
    integer(y,4,40-n)
    for _,b in ipairs(p.buildings) do
        local w=info(b).n
        check(b==ignore or x>=b.x+w or x+n<=b.x or y>=b.y+w or y+n<=b.y,"请换一块空地")
    end
end
local function buildcost(p,f,price)
    check(f.hall<=V.hall(p),"城镇大厅等级不足")
    local free=count(p,500)
    for _,b in ipairs(p.buildings) do if b.job then free=free-1 end end
    check(free>0 or f.t==500,"工人正在忙碌")
    V.spend(p,f.currency,price)
end
local ops={}
function ops.place(p,a,now)
    local t=integer(a.t,1,608)
    local f=check(d.defs[t*100+1])
    plot(p,t,a.x,a.y)
    local b=building(p.uid+1,t,1,a.x,a.y,now,false)
    if t>=600 then
        check((t==600 or t==604 or t==605 or t==608) and count(p,t,true)<10,"装饰已达到上限")
        V.spend(p,"gold",100)
    else
        check(count(p,t,true)<(d.hall[V.hall(p)].max[t] or 0),"已到上限或尚未解锁")
        b.paid=t==500 and ({0,250,500,1000,2000})[count(p,500,true)+1] or f.cost
        buildcost(p,f,b.paid)
        b.finish=now+f.seconds
        b.stamp,b.job=b.finish,"build"
    end
    p.uid=b.id
    table.insert(p.buildings,b)
end
function ops.move(p,a)
    local b=find(p,a.id)
    check(b.t<600 and not b.locked and not b.job)
    plot(p,b.t,a.x,a.y,b)
    b.x,b.y=a.x,a.y
end
function ops.upgrade(p,a,now)
    local b=find(p,a.id)
    check(not b.job and #b.queue==0 and not (b.t==3 and p.research),"请先完成当前任务")
    local f=nextdef(b)
    buildcost(p,f,f.cost)
    b.job=b.locked and "repair" or b.t>=600 and "clear" or "upgrade"
    b.finish,b.paid=now+f.seconds,f.cost
end
function ops.cancel(p,a)
    local b,i=find(p,a.id)
    check(b.job,"已完工")
    local f=b.job=="build" and info(b) or nextdef(b)
    V.gain(p,f.currency,b.paid/2)
    if b.job=="build" then table.remove(p.buildings,i) end
    b.job,b.finish,b.paid=nil,0,nil
end
function ops.collect(p,a,now)
    check(a.t==202 or a.t==200)
    for _,b in ipairs(p.buildings) do
        if ready(b,a.t) then
            local value=stored(b,now)
            b.bank,b.stamp=value-V.gain(p,a.t==202 and "gold" or "food",value),now
        end
    end
end
function ops.train(p,a,now)
    local b=find(p,a.id)
    local t=integer(a.t,1,14)
    local u,magic=unit(p,t),t>10
    check(not b.job and ready(b,magic and 5 or 2) and b.l>=u.level,"建筑等级不足")
    local n=u.size
    for _,k in ipairs(b.queue) do n=n+unit(p,k).size end
    check(n<=info(b).queue and u.size<=V.room(p,magic),"队列或营地已满")
    V.spend(p,magic and "gold" or "food",u.cost)
    if #b.queue==0 then b.trained=now+u.seconds end
    table.insert(b.queue,t)
end
function ops.undo(p,a)
    local b=find(p,a.id)
    local t=check(table.remove(b.queue),"队列已空")
    V.gain(p,t>10 and "gold" or "food",unit(p,t).cost)
    if #b.queue==0 then b.trained=0 end
end
function ops.research(p,a,now)
    local b=find(p,a.id)
    local t=integer(a.t,1,14)
    local u=unit(p,t)
    check(ready(b,3) and not b.job and not p.research and b.l>=u.lab and d.units[t*100+u.l+1],"无法研究")
    local unlocked=false
    for _,k in ipairs(p.buildings) do if ready(k,t>10 and 5 or 2) and k.l>=u.level then unlocked=true end end
    check(unlocked,"请先解锁该单位")
    V.spend(p,"food",u.upgrade)
    p.research={t=t,finish=now+u.research}
end
function ops.hurry(p,a,now)
    local b=find(p,a.id)
    local job=b.job and b or b.t==3 and p.research
    if job then
        V.spend(p,"gems",cost(job.finish-now))
        job.finish=now
    else
        check(#b.queue>0,"已完成")
        local n=b.trained-now
        for i=2,#b.queue do n=n+unit(p,b.queue[i]).seconds end
        V.spend(p,"gems",cost(n))
        b.trained=b.trained-n-1
    end
end
function ops.drill(p,a,now)
    check(p.tutorial==1,"当前不是防守任务")
    local m={rules=5,level=0,name="地精来袭",gold=0,food=0,army={[3]=d.invaders},ranks={},
        orders=array(),ticks=0,when=now,layout=array(),percent=0,stars=0,cups=0,loot=array{0,0}}
    local tower
    for _,b in ipairs(p.buildings) do
        if b.job~="build" then
            table.insert(m.layout,array{b.t,b.l,b.x,b.y,0,b.locked and 1 or 0})
            if not tower and b.t==300 then tower=b end
        end
    end
    check(tower,"请先建造加农炮")
    local x,y,best
    for j=0,43 do for i=0,43 do
        local len=(i-tower.x-1)^2+(j-tower.y-1)^2
        if len>=25 and (not best or len<best) then
            local empty=true
            for _,b in ipairs(p.buildings) do
                local n=info(b).n
                if b.t<600 and i>=b.x-1 and i<=b.x+n and j>=b.y-1 and j<=b.y+n then empty=false break end
            end
            if empty then x,y,best=i+.5,j+.5,len end
        end
    end end
    check(best,"请调整加农炮位置")
    local orders=array()
    for i=1,d.invaders do table.insert(orders,array{0,3,x,y}) end
    local score=require("combat")(m,orders,900)
    m.orders,m.ticks,m.percent,m.stars=orders,score.ticks,score.percent,score.stars
    p.drill=m
    if score.stars==0 and score.ticks<900 then p.stats.defended=1 end
end
function ops.journal(p)
    check(p.tutorial==12,"尚未到查看成就任务")
    p.stats.opened=1
end
function ops.buy(p,a)
    check(a.m=="gold" or a.m=="food")
    local cap=capacity(p,a.m)
    local n=min(cap-p[a.m],ceil(cap*({0.1,0.5,1})[integer(a.pack,0,2)+1]))
    check(n>0,"仓库已满")
    V.spend(p,"gems",V.price(n))
    V.gain(p,a.m,n)
end
function ops.shield(p,a,now)
    local i=integer(a.pack,0,2)+1
    local f=d.shields[i]
    check(p.cooldown[i]<=now,"护盾正在冷却")
    V.spend(p,"gems",f[2])
    p.shield,p.cooldown[i]=max(now,p.shield)+f[1]*3600,now+f[3]
end
function ops.reward(p,a)
    local i=integer(a.index,0,#d.achievements-1)
    local item=d.achievements[i+1]
    local unlocked=item.rank==0
    for _,k in ipairs(p.prizes) do
        check(k~=i,"已领取")
        if k==i-1 then unlocked=true end
    end
    check(unlocked and progress(p,item)>=item.target,"尚未达成")
    table.insert(p.prizes,i)
    p.gems=p.gems+item.gems
    V.xp(p,item.xp)
end
function ops.rename(p,a)
    p.name=V.text(a.name,10)
    if p.tutorial==10 then p.stats.renamed=1 end
end
function ops.toggle(p,a)
    check(a.key=="music" or a.key=="sound")
    p[a.key]=not p[a.key]
end
V.ops=ops
return V
