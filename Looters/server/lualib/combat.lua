-- Deterministic 20 Hz replay. Only tower, spell and soldier state is simulated.
-- Rendering, particles and sound remain client-side. Keep in sync with src/battle.ts.
local V=require "village"
local R=require "roads"
local json=require "json"
local check,integer,data=V.check,V.integer,V.data
local min,max,abs,floor,sqrt=math.min,math.max,math.abs,math.floor,math.sqrt
local function clamp(n,l,h) return min(h,max(l,n)) end
local function distance(a,b)
    local x,y=b.x-a.x,b.y-a.y
    return sqrt(x*x+y*y)
end
local function near(a,b)
    local x,y=max(0,abs(a.x-b.x)-b.d.n/2),max(0,abs(a.y-b.y)-b.d.n/2)
    return sqrt(x*x+y*y)
end
local function cell(p) return floor(p.y)*44+floor(p.x) end
local function coord(i) return {x=i%44+.5,y=floor(i/44)+.5} end
local function delay(d) return max(1,floor(d.interval*20+.5)) end
local function scoring(t) return t<600 and t~=400 and (t<501 or t>503) end
local function resource(t) return t>=200 and t<=203 end
local dirs={{0,-1},{-1,0},{0,1},{1,0},{-1,-1},{-1,1},{1,-1},{1,1}}
local flanks={{1,2},{3,2},{1,4},{3,4}}
local function half(i) return {x=(i%88+.5)/2,y=(floor(i/88)+.5)/2} end
local function preferred(d,f)
    return d.prefer==200 and resource(f.d.t) or d.prefer==300 and f.d.damage>0 or d.prefer==400 and f.d.t==400
end
local function search(tiles,u,target,indexed,retarget)
    local start=floor(clamp(u.x*2,0,87))+88*floor(clamp(u.y*2,0,87))
    local open,cost,score,parent,closed={start},{[start]=0},{[start]=0},{},{}
    local function at(x,y) return tiles[(x//2)+44*(y//2)] end
    local last,push,pop=start
    if indexed then
        open,push,pop=R.queue(score)
        push(start)
    end
    while #open>0 do
        local cur
        if indexed then cur=pop()
        else
            local best=1
            for i=2,#open do if score[open[i]]<score[open[best]] then best=i end end
            cur=open[best]
            open[best]=open[#open]
            open[#open]=nil
        end
        closed[cur]=true
        local x,y=cur%88,cur//88
        last=cur
        if indexed then
            if R.box(half(cur),target,target.d.n,u.d.radius) then goto found end
        elseif near(half(cur),target)<=max(.26,u.d.radius) then break end
        local here=at(x,y)
        if here and here.d.t==400 and here.hp>0 and cur~=start then
            u.target=here last=parent[cur] goto found
        end
        local pass={}
        for i,dir in ipairs(dirs) do
            if i>4 and not pass[flanks[i-4][1]] and not pass[flanks[i-4][2]] then goto continue end
            local a,b=x+dir[1],y+dir[2]
            if a<0 or b<0 or a>=88 or b>=88 then goto continue end
            local obstacle=at(a,b)
            local solid=obstacle and obstacle.hp>0 and not obstacle.hidden
            if solid and (preferred(u.d,obstacle) or retarget and u.d.prefer==-1 and obstacle.d.t~=400) then
                u.target=obstacle goto found
            end
            if solid and obstacle.d.t~=400 then goto continue end
            if i<5 then pass[i]=true end
            local n=b*88+a
            if not closed[n] then
                local g=cost[cur]+(i<5 and 10 or 14)+(solid and 140 or 0)
                if g<(cost[n] or math.huge) then
                    if not indexed and not cost[n] then open[#open+1]=n end
                    parent[n],cost[n]=cur,g
                    score[n]=g+(abs(a-target.x*2)+abs(b-target.y*2))*10
                    if indexed then push(n) end
                end
            end
            ::continue::
        end
    end
    if indexed then return {} end
    ::found::
    local route={}
    while last~=start and parent[last] do
        table.insert(route,1,last)
        last=parent[last]
    end
    return route
end
local function path(tiles,u,f)
    local start,goal=cell(u),cell(f)
    local open,seen,prev,dist,score={start},{[start]=true},{},{[start]=0},{[start]=0}
    local range=max(.51,u.d.radius)
    local current=start
    while #open>0 do
        local best=1
        for i=2,#open do if score[open[i]]<score[open[best]] then best=i end end
        current=open[best]
        seen[current]=nil
        open[best]=open[#open]
        open[#open]=nil
        if near(coord(current),f)<=range or current==goal then break end
        local x,y=current%44,floor(current/44)
        for _,n in ipairs({x>0 and current-1 or -1,x<43 and current+1 or -1,
                           y>0 and current-44 or -1,y<43 and current+44 or -1}) do
            if n>=0 then
                local b=tiles[n]
                local blocking=b and b.hp>0 and b~=f
                if not blocking or b.d.t==400 then
                    local cost=dist[current]+1+(blocking and clamp(b.hp/200,5,24) or 0)
                    if cost<(dist[n] or math.huge) then
                        prev[n],dist[n],score[n]=current,cost,cost+distance(coord(n),f)
                        if not seen[n] then open[#open+1]=n seen[n]=true end
                    end
                end
            end
        end
    end
    local route={}
    while current~=start and prev[current] do
        table.insert(route,1,current)
        current=prev[current]
    end
    for i,n in ipairs(route) do
        local wall=tiles[n]
        if wall and wall.d.t==400 and wall.hp>0 then
            u.target=wall
            for k=#route,i,-1 do route[k]=nil end
            break
        end
    end
    return route
end
local function snap(v) return floor(v*1e6+.5)/1e6 end
local function walk(u,dest,speed)
    local n=min(1,speed/max(.001,distance(dest,u)))
    u.x,u.y=snap(u.x+(dest.x-u.x)*n),snap(u.y+(dest.y-u.y)*n)
end
local function replay(m,orders,ticks)
    check(json.isarray(orders) and #orders>=#m.orders and #orders<=500)
    integer(ticks,m.ticks,3600)
    for i,o in ipairs(orders) do
        check(json.isarray(o) and #o==4)
        local tick,t,x,y=table.unpack(o)
        integer(tick,i>1 and orders[i-1][1] or 0,ticks)
        integer(t,1,14)
        check(type(x)=="number" and type(y)=="number" and x>=0 and x<44 and y>=0 and y<44)
        if i<=#m.orders then
            for k=1,4 do check(m.orders[i][k]==o[k],"投兵记录冲突") end
        else check(tick>=m.ticks) end
    end
    local timed=m.rules==5
    local retarget=m.rules==4 or timed
    local indexed=m.rules==3 or retarget
    local modern=m.rules==2 or indexed
    local special,projectiles={},{}
    local forts,tiles,troops,fields,stock={},{},{},{},{}
    local total,done,hall,serial=0,0,false,0
    local layout=m.layout or data.levels[m.level+1].layout
    for t,n in pairs(m.army) do stock[t]=n end
    for _,row in ipairs(layout) do
        local t,l,x,y=table.unpack(row)
        local d=data.defs[t*100+l]
        local f={d=d,x=x+d.n/2,y=y+d.n/2,hp=d.hp,next=0,guards={}}
        for j=7,#row,2 do for k=1,row[j+1] do table.insert(f.guards,row[j]) end end
        table.insert(forts,f)
        if d.trigger or modern and d.reveal>0 then
            f.hidden=true
            if modern then table.insert(special,f) end
        end
        if t<600 and not d.trigger then
            for i=x,x+d.n-1 do for j=y,y+d.n-1 do tiles[j*44+i]=f end end
            if scoring(t) then total=total+1 end
        end
    end
    local function spawn(d,p,guard)
        serial=serial+1
        table.insert(troops,{d=d,x=snap(p.x+math.cos(serial*2.4)*.16),y=snap(p.y+math.sin(serial*2.4)*.16),
            hp=d.hp,next=0,route={},guard=guard})
    end
    local function hit(f,n)
        if f.hp<=0 or f.d.trigger or f.hidden then return end
        f.hp=max(0,f.hp-n)
        if f.hp<=0 then
            if scoring(f.d.t) then done=done+1 end
            if f.d.t==100 then hall=true end
        end
    end
    local function choose(u,jump)
        local best=math.huge
        local t=u.d.t
        for _,f in ipairs(forts) do
            local k=f.d.t
            local valid=k~=400 or t==5
            if modern and k==400 and t==5 then
                local index=cell(f)
                local x,y=index%44,index//44
                local function wall(i,j)
                    if retarget and (i<0 or i>=44 or j<0 or j>=44) then return false end
                    local b=tiles[j*44+i]
                    return b and b.d.t==400 and b.hp>0
                end
                -- Match the original UnitWorld.cpp second probe, even off the diagonal.
                local secondX=retarget and y+1 or x+1
                valid=wall(x-1,y) and wall(secondX,y) or wall(x,y-1) and wall(x,y+1)
            end
            if f.hp>0 and not f.hidden and not f.d.trigger and k<600 and valid then
                local pref=t==3 and resource(k) or (t==4 or t==6) and f.d.damage>0 or t==5 and k==400
                if modern then pref=preferred(u.d,f) end
                local score=indexed and R.distance(u,f,f.d.n)+(pref and -1e7 or 0) or near(u,f)+(pref and -90 or 0)
                if score<best then best=score u.target=f end
            end
        end
        if u.target then u.route=jump and {} or modern and search(tiles,u,u.target,indexed,retarget) or path(tiles,u,u.target) end
    end
    local function strike(u,damage,foe,f)
        local d=u.d
        if foe then
            if d.t==8 and modern then
                for _,ally in ipairs(troops) do
                    if not ally.guard and not ally.d.flying and ally.hp>0 and distance(ally,foe)<=d.splash then
                        ally.hp=min(ally.d.hp,ally.hp-damage)
                    end
                end
            else foe.hp=min(foe.d.hp,foe.hp-damage) end
            return
        end
        if d.t==3 and resource(f.d.t) or d.t==5 and f.d.t==400 then damage=damage*d.factor end
        hit(f,damage)
        if d.splash>0 then
            for _,other in ipairs(forts) do
                if other~=f and other.d.t<600 and near(f,other)<=d.splash then hit(other,damage) end
            end
        end
        if d.t==5 then u.hp=0 end
    end
    local function beginAttack(owner,tick,windup)
        local period=floor(owner.d.interval*20+1e-6)
        local ready=max((owner.deadline or tick+period)+1,tick+windup)
        owner.deadline,owner.next=ready+period,ready+1
    end
    local function startStrike(u,tick,damage,foe,fort)
        if timed then
            beginAttack(u,tick,u.d.windup)
            u.swing={due=tick+u.d.windup,foe=foe,fort=fort,damage=damage}
        else
            u.next=tick+delay(u.d)
            strike(u,damage,foe,fort)
        end
    end
    local function soldier(u,tick)
        local cast=u.swing
        if cast then
            if (cast.foe or cast.fort).hp<=0 then
                u.swing,u.next,u.deadline=nil,0,nil
            else
                if tick>=cast.due then
                    u.swing=nil
                    strike(u,cast.damage,cast.foe,cast.fort)
                end
                return
            end
        end
        local d=u.d
        local healing=d.t==8
        local speed,damage,jump=d.speed/20,d.damage,d.flying
        if not u.guard then
            for _,a in ipairs(fields) do
                if distance(a.p,u)<a.u.radius then
                    if a.u.t==13 then speed=speed*1.5 damage=damage*(1+a.u.boost/100) end
                    if a.u.t==14 then jump=true end
                end
            end
        end
        local foe,shortest=nil,(healing or u.guard) and math.huge or 4.5
        if u.guard or healing or (not timed or not u.target) and (d.t<3 or d.t>6) then
            for _,other in ipairs(troops) do
                local valid=healing and not other.guard and other.d.t~=8 or not healing and other.guard~=u.guard
                if timed and not u.guard and not healing and not (d.flying and other.d.air or not d.flying and other.d.ground) then valid=false end
                if modern and healing and (other.d.flying or other.hp>=other.d.hp) then valid=false end
                if other~=u and other.hp>0 and valid and (healing or not other.d.flying or modern and d.air or not modern and (d.t==2 or d.t==7 or d.t==9)) then
                    local r=distance(other,u)
                    if r<shortest then foe,shortest=other,r end
                end
            end
        end
        if foe then
            u.target,u.route=nil,{}
            if shortest>max(.7,d.radius) then return walk(u,foe,speed) end
            if u.next<=tick then startStrike(u,tick,damage,foe) end
            return
        end
        if u.guard or healing then return end
        if not u.target or u.target.hp<=0 then
            u.target=nil
            choose(u,jump)
            if timed then return end
        end
        local f=u.target
        if not f then return end
        if indexed and not R.box(u,f,f.d.n,d.radius) or not indexed and near(u,f)>max(.53,d.radius) then
            local dest=f
            if not jump and #u.route>0 then
                dest=modern and half(u.route[1]) or coord(u.route[1])
                if distance(u,dest)<speed+.01 then table.remove(u.route,1) end
            end
            return walk(u,dest,speed)
        end
        if u.next<=tick then startStrike(u,tick,damage,nil,f) end
    end
    local function traps(tick)
        for _,f in ipairs(special) do
            local d=f.d
            if f.hp<=0 then goto continue end
            if f.hidden then
                local reveal=d.reveal>0 and floor(done*100/total)>=51
                for _,u in ipairs(troops) do
                    if u.hp>0 and not u.guard and (d.reveal>0 or not u.d.flying) and distance(u,f)<=(d.trigger or d.reveal) then
                        reveal=true
                        if d.eject and d.eject>0 then
                            f.victims=f.victims or {}
                            table.insert(f.victims,u)
                        end
                    end
                end
                if reveal then
                    f.hidden=false
                    f.next=tick+(d.delay or 0)
                end
            elseif d.trigger and tick>=f.next then
                f.hp=0
                local remaining=d.eject
                for _,u in ipairs(f.victims or troops) do
                    if u.hp>0 and not u.guard and not u.d.flying then
                        if d.eject>0 then
                            if u.d.size<=remaining then remaining=remaining-u.d.size u.hp=0 end
                        elseif distance(u,f)<=d.blast then u.hp=u.hp-d.power end
                    end
                end
            end
            ::continue::
        end
    end
    local function impact(f,victim,at)
        local d=f.d
        if timed then
            if victim.hp>0 then victim.hp=max(0,victim.hp-d.damage) end
            return
        end
        for _,u in ipairs(troops) do
            if not u.guard and u.hp>0 and (u.d.flying and d.air or not u.d.flying and d.ground) then
                if d.splash>0 and distance(u,at)<=d.splash or d.splash==0 and u==victim then u.hp=u.hp-d.damage end
            end
        end
    end
    local production={}
    local function plunder(value,gold)
        if m.stores then
            local total=0
            for i,row in ipairs(m.stores) do
                local f=forts[row[1]]
                local n=floor(row[gold and 3 or 4]*(f.d.hp-max(0,f.hp))/f.d.hp+.5)
                if f.d.t==(gold and 202 or 200) then production[i]=n end
                total=total+n
            end
            return total
        end
        local targets={}
        for _,f in ipairs(forts) do
            local k=f.d.t
            if k==100 or gold and (k==202 or k==203) or not gold and (k==200 or k==201) then
                targets[#targets+1]=f
            end
        end
        local sum=0
        for i,f in ipairs(targets) do
            local amount=floor(value*i/#targets)-floor(value*(i-1)/#targets)
            sum=sum+floor(amount*(f.d.hp-max(0,f.hp))/f.d.hp+.5)
        end
        return sum
    end
    local function release(f,victim,tick)
        if f.d.travel==0 then impact(f,victim,victim) return end
        table.insert(projectiles,{f=f,victim=victim,at={x=victim.x,y=victim.y},due=tick+f.d.travel})
    end
    local function timedTower(f,tick)
        local d=f.d
        if f.lock and f.lock.hp<=0 then f.lock,f.cast,f.next=nil,nil,0 end
        if f.cast then
            if tick>=f.cast.launch then
                f.facing,f.cast=f.cast.to,nil
                release(f,f.lock,tick)
            end
            return
        end
        if tick<f.next then return end
        local function inside(p,o)
            return R.ellipse(p,o,d.radius) and not R.ellipse(p,o,d.min)
        end
        if not f.lock then
            local best=math.huge
            for _,u in ipairs(troops) do
                if u.hp>0 and not u.guard and (u.d.flying and d.air or not u.d.flying and d.ground) and inside(u,f) then
                    local n=R.distance(u,f,0)
                    if n<best or best==0 then f.lock,best=u,n end
                end
            end
            if f.lock and f.deadline then f.deadline=tick+floor(d.interval*20+1e-6) end
            return
        end
        local base={x=f.x+d.n/2,y=f.y+d.n/2}
        local target=f.lock
        if not inside(target,base) then f.lock=nil return end
        local from=f.facing or 1
        local to=from
        if d.t==304 then
            local dx,dy=target.x-base.x,target.y-base.y
            local alpha=math.atan(-(dx+dy)*8,(dx-dy)*16)
            local right=alpha<0 and alpha>=-math.pi/3 or alpha>0 and alpha<math.pi*2/3
            to=clamp(from+(right and 1 or -1),1,3)
        end
        local windup=d.windup+(from~=to and d.turn or 0)
        beginAttack(f,tick,windup)
        if windup>0 then f.cast={launch=tick+windup,to=to}
        else release(f,target,tick) end
    end
    local function defend(f,tick)
        local d=f.d
        if f.hidden or f.hp<=0 or d.damage==0 and #f.guards==0 then return end
        if timed and #f.guards==0 then return timedTower(f,tick) end
        if f.next>tick then return end
        local nearest,dist=nil,math.huge
        for _,u in ipairs(troops) do
            local skip=u.d.flying and (d.t==300 or d.t==304) or not u.d.flying and d.t==303
            if modern and #f.guards==0 then skip=u.d.flying and not d.air or not u.d.flying and not d.ground end
            if u.hp>0 and not u.guard and not skip then
                local tower=indexed and #f.guards==0
                local n=tower and R.distance(u,f,0) or distance(u,f)
                local visible=(modern and n>d.min or not modern and n>=d.min) and n<=(#f.guards>0 and 7 or d.radius)
                if tower then visible=R.ellipse(u,f,d.radius) and not R.ellipse(u,f,d.min) end
                if visible then
                    if modern and f.lock==u then nearest=u break end
                    if n<dist then nearest,dist=u,n end
                end
            end
        end
        if not nearest then return end
        if #f.guards>0 then
            spawn(data.units[table.remove(f.guards,1)*100+1] or data.units[101],f,true)
            f.next=tick+8
        else
            f.next=tick+delay(d)
            if modern then
                f.lock=nearest
                if d.flight>0 then
                    table.insert(projectiles,{f=f,victim=nearest,at={x=nearest.x,y=nearest.y},due=tick+d.flight})
                else impact(f,nearest,nearest) end
                return
            end
            for _,u in ipairs(troops) do
                if not u.guard and (u==nearest or d.splash>0 and distance(u,nearest)<=d.splash) then u.hp=u.hp-d.damage end
            end
        end
    end
    local applied,ended=0,false
    for tick=0,ticks do
        while orders[applied+1] and orders[applied+1][1]==tick do
            check(not ended and tick<3600)
            local o=orders[applied+1]
            local t,p=o[2],{x=o[3],y=o[4]}
            check((stock[t] or 0)>0,"兵力不足")
            stock[t]=stock[t]-1
            local u=data.units[t*100+(m.ranks[t] or 1)]
            if t<=10 then
                for _,f in ipairs(forts) do check(f.hp<=0 or f.d.t>=600 or f.d.trigger or near(p,f)>=1,"投放位置无效") end
                spawn(u,p,false)
            else
                table.insert(fields,{u=u,p=p,next=tick,expires=tick+math.ceil(u.interval*u.hits*20)})
            end
            applied=applied+1
        end
        if tick==ticks or ended then ticks=tick break end
        for _,a in ipairs(fields) do
            if a.next<=tick then
                a.next=a.next+delay(a.u)
                if a.u.t==11 then
                    for _,b in ipairs(forts) do if b.d.t<600 and near(a.p,b)<=a.u.radius then hit(b,a.u.damage) end end
                elseif a.u.t==12 then
                    for _,u in ipairs(troops) do if not u.guard and distance(a.p,u)<=a.u.radius then u.hp=min(u.d.hp,u.hp-a.u.damage) end end
                end
            end
        end
        traps(tick)
        local i=1
        while i<=#projectiles do
            local shot=projectiles[i]
            if shot.due<=tick then
                impact(shot.f,shot.victim,shot.at)
                table.remove(projectiles,i)
            else i=i+1 end
        end
        for _,f in ipairs(forts) do defend(f,tick) end
        for _,u in ipairs(troops) do if u.hp>0 then soldier(u,tick) end end
        if timed then
            local breach=false
            for _,u in ipairs(troops) do
                if u.target and u.target.d.t==400 and u.target.hp<=0 then breach=true break end
            end
            for _,u in ipairs(troops) do
                local f=u.target
                if f and (f.hp<=0 or breach and f.d.t==400 and u.d.prefer~=400) then
                    u.target,u.route,u.swing,u.next,u.deadline=nil,{},nil,0,nil
                end
            end
        end
        for i=#fields,1,-1 do if fields[i].expires<=tick+1 then table.remove(fields,i) end end
        local attackers,reserve=false,false
        for t,n in pairs(stock) do
            if t<=10 and n>0 then reserve=true if t~=8 then attackers=true end end
        end
        for i=#troops,1,-1 do
            local u=troops[i]
            if u.hp<=0 then table.remove(troops,i)
            elseif not u.guard and u.d.t~=8 then attackers=true end
        end
        if not attackers then
            for i=#troops,1,-1 do if not troops[i].guard then table.remove(troops,i) end end
        end
        ended=done==total or not reserve and not attackers and #fields==0
    end
    check(applied==#orders)
    local percent=floor(done*100/total)
    local destroyed,xp={},0
    for _,f in ipairs(forts) do
        if f.hp<=0 and not f.d.trigger then destroyed[f.d.t]=(destroyed[f.d.t] or 0)+1 xp=xp+(f.d.destroyXP or 0) end
    end
    return {percent=percent,xp=xp,destroyed=destroyed,production=production,gold=modern and plunder(m.gold or 0,true) or nil,
        food=modern and plunder(m.food or 0,false) or nil,stars=(percent>=50 and 1 or 0)+(percent==100 and 1 or 0)+(hall and 1 or 0),ticks=ticks}
end
return replay
