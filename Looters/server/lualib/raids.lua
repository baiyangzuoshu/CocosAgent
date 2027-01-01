local json=require "json"
local V=require "village"
local E=require "economy"
local check,integer,array,d=V.check,V.integer,json.array,V.data
local min,max,floor=math.min,math.max,math.floor
local function push(log,m)
    table.insert(log,1,m)
    if #log>25 then table.remove(log) end
end

return function(db,loadPlayer,save)
    db([[CREATE TABLE IF NOT EXISTS targets(
        defender INTEGER PRIMARY KEY REFERENCES players(id),
        attacker INTEGER UNIQUE NOT NULL REFERENCES players(id), expires INTEGER NOT NULL)]])
    local R={}
    function R.locked(id,now)
        return db("SELECT 1 FROM targets WHERE defender=? AND expires>?",id,floor(now))[1]~=nil
    end
    local function begin(id,p,a,now,skip)
        check(not p.active and V.used(p,false,false)>0,"请先训练士兵")
        local level=integer(a.level,-1,#d.levels-1)
        local m={rules=5,level=level,orders=array(),ticks=0,stars=0,percent=0,loot=array{0,0},cups=0,when=now,
                 army={},ranks={}}
        for k,v in pairs(p.army) do m.army[k]=v end
        for k,v in pairs(p.ranks) do m.ranks[k]=v end
        if level>=0 then
            check(level==0 or (p.stars[level-1] or 0)>0,"请先通过上一关")
            local l=d.levels[level+1]
            local used=p.raided[level] or {0,0}
            m.name,m.gold,m.food=l.name,l.gold-used[1],l.food-used[2]
        else
            db("DELETE FROM targets WHERE expires<=?",floor(now))
            check(not R.locked(id,now),"村庄正在被进攻")
            local revenge=0
            if a.revenge then
                local report=check(p.defense[integer(a.revenge,1,25)])
                check(report.attacker and not report.revenged,"已经复仇")
                m.revenge=true
                revenge=report.attacker
                report.revenged=true
            end
            local target=db([[SELECT id FROM players WHERE id<>? AND id<>? AND shield<=?
                AND (?=0 OR id=?) AND id NOT IN (SELECT defender FROM targets)
                AND id NOT IN (SELECT attacker FROM targets)
                ORDER BY abs(cups-?),random() LIMIT 1]],id,skip or 0,floor(now),revenge,revenge,p.cups)[1]
            check(target,revenge>0 and "对方正在保护或战斗中" or "暂时没有合适的对手")
            local other=loadPlayer(target.id,now)
            if revenge==0 then V.spend(p,"gold",d.hall[V.hall(p)].cost) end
            E.snapshot(m,other,now)
            m.name,m.target=other.name,target.id
            m.ra,m.rb=p.cups,other.cups
            m.win,m.loss=E.rating(m.ra,m.rb,3),E.rating(m.ra,m.rb,0)
            db("INSERT INTO targets(defender,attacker,expires) VALUES(?,?,?)",target.id,id,floor(now)+900)
        end
        p.drill=nil
        p.active=m
    end
    local function settle(id,p,m,now,score)
        local gold,food=score.gold or floor(m.gold*m.percent/100),score.food or floor(m.food*m.percent/100)
        if m.level>=0 then
            local used=p.raided[m.level] or {0,0}
            p.raided[m.level]=array{used[1]+gold,used[2]+food}
            p.stars[m.level]=max(p.stars[m.level] or 0,m.stars)
        else
            local active=db("SELECT 1 FROM targets WHERE defender=? AND attacker=? AND expires>?",m.target,id,floor(now))[1]
            if active then
                local other,rev=loadPlayer(m.target,now)
                gold,food=E.debit(m,other,score,now,gold,food)
                local ra,rb=m.ra or p.cups,m.rb or other.cups
                local peak=max(rb,other.stats.victory_points or 0)
                m.cups=max(-p.cups,E.rating(ra,rb,m.stars))
                p.cups=p.cups+m.cups
                local defense={}
                for k,v in pairs(m) do defense[k]=v end
                defense.name,defense.attacker,defense.loot=p.name,id,array{-gold,-food}
                defense.cups=-min(other.cups,E.rating(ra,peak,m.stars))
                other.cups=other.cups+defense.cups
                local duration=E.protection(m.percent)
                if duration>0 then other.shield=max(other.shield,now+duration) end
                if m.stars==0 then V.add(other,"win_pvp_defense") end
                V.advance(other)
                push(other.defense,defense)
                save(m.target,other,rev)
            else
                gold,food=0,0
                m.expired=true
            end
        end
        m.loot=array{V.gain(p,"gold",gold),V.gain(p,"food",food)}
        if not m.expired then
            V.add(p,"lootgold",gold)
            V.add(p,"lootfood",food)
            if m.level<0 and m.stars>0 then V.add(p,"win_pvp_attack") end
            for t,n in pairs(score.destroyed) do V.add(p,"destroy"..t,n) end
            V.xp(p,score.xp)
        end
        push(p.reports,m)
        p.active=nil
        db("DELETE FROM targets WHERE attacker=?",id)
    end
    function R.run(id,p,a,now,score)
        if a.op=="start" then return begin(id,p,a,now) end
        local m=check(p.active,"战斗已结束")
        if a.op=="nextOpponent" then
            check(m.target and m.level<0 and not m.revenge and #m.orders==0,"当前无法更换对手")
            -- Reroll and charge in the same transaction. On failure the original lock and snapshot survive.
            db("DELETE FROM targets WHERE attacker=?",id)
            p.active=nil
            return begin(id,p,{level=-1},now,m.target)
        end
        if a.op=="withdraw" then
            check(#m.orders==0,"投兵后必须结算")
            db("DELETE FROM targets WHERE attacker=?",id)
            p.active=nil
            return
        end
        check(score and not score.error,score and score.error)
        check(#a.orders>0 and a.orders[1][1]==0,"缺少首次投兵")
        for i=#m.orders+1,#a.orders do
            local t=a.orders[i][2]
            check((p.army[t] or 0)>0,"兵力不足")
            p.army[t]=p.army[t]-1
        end
        m.orders,m.ticks=a.orders,score.ticks
        if m.level<0 then p.shield=0 end
        if a.op=="finish" then
            m.percent,m.stars=score.percent,score.stars
            settle(id,p,m,now,score)
        end
    end
    return R
end
