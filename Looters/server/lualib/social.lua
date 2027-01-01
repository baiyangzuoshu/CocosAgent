local V=require "village"
local json=require "json"
local array,check=json.array,V.check
return function(db,load,save)
    db([[CREATE TABLE IF NOT EXISTS clans(
        id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE NOT NULL,leader INTEGER NOT NULL REFERENCES players(id))]])
    db([[CREATE TABLE IF NOT EXISTS members(
        id INTEGER PRIMARY KEY REFERENCES players(id),clan INTEGER NOT NULL REFERENCES clans(id),
        requested INTEGER NOT NULL DEFAULT 0,donated INTEGER NOT NULL DEFAULT 0)]])
    db([[CREATE TABLE IF NOT EXISTS friends(
        sender INTEGER NOT NULL REFERENCES players(id),recipient INTEGER NOT NULL REFERENCES players(id),
        accepted INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(sender,recipient))]])
    db([[CREATE TABLE IF NOT EXISTS messages(
        id INTEGER PRIMARY KEY,channel INTEGER NOT NULL,sender INTEGER NOT NULL REFERENCES players(id),
        content TEXT NOT NULL,created INTEGER NOT NULL)]])
    db("CREATE INDEX IF NOT EXISTS by_channel ON messages(channel,id)")
    db("CREATE INDEX IF NOT EXISTS by_cups ON players(cups DESC,id)")
    local function clan(id)
        return db([[SELECT c.id,c.name,c.leader FROM members m JOIN clans c ON c.id=m.clan WHERE m.id=?]],id)[1]
    end
    local function post(channel,id,text,now)
        db("INSERT INTO messages(channel,sender,content,created) VALUES(?,?,?,?)",channel,id,V.text(text,60),math.floor(now))
        db([[DELETE FROM messages WHERE channel=? AND id<(SELECT id FROM messages WHERE channel=? ORDER BY id DESC LIMIT 1 OFFSET 99)]],channel,channel)
    end
    local function channelLog(channel)
        return array(db([[SELECT m.id,p.name,p.id AS sender,m.content,m.created FROM messages m JOIN players p ON p.id=m.sender
            WHERE m.channel=? ORDER BY m.id DESC LIMIT 30]],channel))
    end
    local function snapshot(id)
        local c=clan(id)
        local result={
            ranking=array(db("SELECT id,name,cups FROM players ORDER BY cups DESC,id LIMIT 50")),
            friends=array(db([[SELECT f.accepted,f.sender,p.id,p.name,p.cups FROM friends f
                JOIN players p ON p.id=(CASE WHEN f.sender=? THEN f.recipient ELSE f.sender END)
                WHERE f.sender=? OR f.recipient=? ORDER BY f.accepted,p.id]],id,id,id)),
            inbox=channelLog(-id),world=channelLog(0),clan=c,
        }
        if c then
            result.members=array(db([[SELECT p.name,p.id,m.requested,m.donated FROM members m JOIN players p ON p.id=m.id
                WHERE m.clan=? ORDER BY m.requested DESC,m.donated DESC,p.id]],c.id))
            result.chat=channelLog(c.id)
        else
            result.clans=array(db([[SELECT c.id,c.name,count(*) AS size FROM clans c JOIN members m ON m.clan=c.id
                GROUP BY c.id ORDER BY size DESC,c.id LIMIT 100]]))
        end
        return result
    end
    local function target(id,a)
        local peer=V.integer(a.peer,1,2147483647)
        check(peer~=id and db("SELECT 1 FROM players WHERE id=?",peer)[1],"找不到这名玩家")
        return peer
    end
    local ops={}
    function ops.friend(id,p,a,now)
        local peer=target(id,a)
        local f=db([[SELECT sender,accepted FROM friends WHERE (sender=? AND recipient=?) OR
            (sender=? AND recipient=?)]],id,peer,peer,id)[1]
        if not f then
            db("INSERT INTO friends(sender,recipient) VALUES(?,?)",id,peer)
            post(-peer,id,"请求加你为好友",now)
        else
            check(f.sender==peer and f.accepted==0,"已是好友或已发送申请")
            db("UPDATE friends SET accepted=1 WHERE sender=? AND recipient=?",peer,id)
            post(-peer,id,"已接受好友申请",now)
        end
    end
    function ops.removeFriend(id,p,a)
        local peer=target(id,a)
        db("DELETE FROM friends WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",id,peer,peer,id)
    end
    function ops.mail(id,p,a,now)
        local peer=target(id,a)
        check(db([[SELECT 1 FROM friends WHERE accepted=1 AND ((sender=? AND recipient=?) OR
            (sender=? AND recipient=?))]],id,peer,peer,id)[1],"请先加为好友")
        post(-peer,id,a.text,now)
    end
    function ops.createClan(id,p,a)
        check(not clan(id),"请先退出部落")
        local _,n,c=db("INSERT OR IGNORE INTO clans(name,leader) VALUES(?,?)",V.text(a.name,12),id)
        check(n==1,"已有同名部落")
        db("INSERT INTO members(id,clan) VALUES(?,?)",id,c)
    end
    function ops.join(id,p,a,now)
        check(not clan(id),"请先退出部落")
        local c=V.integer(a.clan,1,2147483647)
        check(db("SELECT 1 FROM clans WHERE id=?",c)[1] and db("SELECT count(*) AS n FROM members WHERE clan=?",c)[1].n<50,"部落已满或已解散")
        db("INSERT INTO members(id,clan) VALUES(?,?)",id,c)
        post(c,id,"加入了部落",now)
    end
    function ops.leaveClan(id,p,a,now)
        local c=check(clan(id))
        db("DELETE FROM members WHERE id=?",id)
        local successor=db("SELECT id FROM members WHERE clan=? ORDER BY donated DESC,id LIMIT 1",c.id)[1]
        if not successor then
            db("DELETE FROM messages WHERE channel=?",c.id)
            db("DELETE FROM clans WHERE id=?",c.id)
        else
            if c.leader==id then db("UPDATE clans SET leader=? WHERE id=?",successor.id,c.id) end
            post(c.id,id,"离开了部落",now)
        end
    end
    function ops.kick(id,p,a,now)
        local c=check(clan(id))
        local peer=target(id,a)
        check(c.leader==id and (clan(peer) or {}).id==c.id)
        db("DELETE FROM members WHERE id=?",peer)
        post(-peer,id,"你已被移出部落",now)
    end
    function ops.chat(id,p,a,now)
        post(a.guild and check(clan(id),"请先加入部落").id or 0,id,a.text,now)
    end
    function ops.request(id,p,a,now)
        local c=check(clan(id))
        local n=math.min(5,V.room(p,false))
        check(n>0,"营地已满")
        db("UPDATE members SET requested=? WHERE id=?",n,id)
        post(c.id,id,"请求支援 "..n.." 名野蛮人",now)
    end
    function ops.donate(id,p,a,now)
        local peer=target(id,a)
        local c=check(clan(id))
        local member=check(db("SELECT requested FROM members WHERE id=? AND clan=?",peer,c.id)[1])
        local other,rev=load(peer,now)
        check(not other.active,"对方正在战斗")
        local n=math.min(member.requested,V.room(other,false),p.army[1] or 0)
        check(n>0,"需要野蛮人和接收方的空余营位")
        p.army[1]=p.army[1]-n
        V.add(p,"donate_units",n)
        other.army[1]=(other.army[1] or 0)+n
        db("UPDATE members SET requested=requested-? WHERE id=?",n,peer)
        db("UPDATE members SET donated=donated+? WHERE id=?",n,id)
        post(-peer,id,"向你支援了 "..n.." 名野蛮人",now)
        save(peer,other,rev)
    end
    return {ops=ops,snapshot=snapshot}
end
