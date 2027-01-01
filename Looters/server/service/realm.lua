local skynet=require "skynet"
local json=require "json"
local storage=require "storage"
local V=require "village"
local check=V.check
local db=storage.open(os.getenv("LOOTERS_DB") or "./data/world.sqlite")
db("PRAGMA journal_mode=WAL")
db("PRAGMA synchronous=FULL")
db("PRAGMA foreign_keys=ON")
db([[CREATE TABLE IF NOT EXISTS players(
    id INTEGER PRIMARY KEY, account TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, verifier TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1, name TEXT NOT NULL, cups INTEGER NOT NULL DEFAULT 0,
    shield INTEGER NOT NULL DEFAULT 0, village TEXT NOT NULL)]])
local sessions,byUser,failures={},{},{}
local passwords,arbiter={},nil
local inFlight={}
-- Password derivation runs on at most two of the four Skynet worker threads.
-- Limit the queue separately from the per-account throttle so gameplay can continue.
local function derive(...)
    local slot=inFlight[1]<=inFlight[2] and 1 or 2
    check(inFlight[slot]<32,"登录繁忙，请稍后重试")
    inFlight[slot]=inFlight[slot]+1
    local success,value=pcall(skynet.call,passwords[slot],"lua",...)
    inFlight[slot]=inFlight[slot]-1
    if not success then error(value) end
    return value
end
local function auth(a)
    check(type(a.account)=="string" and a.account:match("^[%w_]+$") and #a.account>=3 and #a.account<=24,
        "账号需要 3 至 24 位字母、数字或下划线")
    check(type(a.password)=="string" and #a.password>=8 and #a.password<=128,"密码需要 8 至 128 字节")
    local account=a.account:lower()
    local now=os.time()
    local f=failures[account]
    if not f or now-f.since>60 then f={since=now,count=0} failures[account]=f end
    check(f.count<8,"尝试次数过多，请稍后再试")
    f.count=f.count+1
    local row=db("SELECT id,salt,verifier FROM players WHERE account=?",account)[1]
    if a.op=="register" then
        check(not row,"账号已注册")
        local name=V.text(a.name,10)
        local salt=storage.token()
        local key=derive(a.password,salt)
        local _,changes,id=db("INSERT OR IGNORE INTO players(account,salt,verifier,name,village) VALUES(?,?,?,?,?)",
            account,salt,key,name,json.encode(V.new(name,skynet.time())))
        check(changes==1,"账号已注册")
        row={id=id}
    else
        local ok=derive(a.password,row and row.salt or storage.token(),row and row.verifier or "")
        check(row and ok,"账号或密码错误")
    end
    failures[account]=nil
    local token=storage.token()
    if byUser[row.id] then sessions[byUser[row.id]]=nil end
    sessions[token]={id=row.id,expires=os.time()+86400}
    byUser[row.id]=token
    return token
end
local function loadPlayer(id,now)
    local row=check(db("SELECT version,village FROM players WHERE id=?",id)[1])
    local p=json.decode(row.village)
    V.tick(p,now)
    return p,row.version
end
local function save(id,p,rev)
    local _,n=db([[UPDATE players SET version=version+1,name=?,cups=?,shield=?,village=? WHERE id=? AND version=?]],
        p.name,p.cups,math.ceil(p.shield),json.encode(p),id,rev)
    check(n==1,"存档已变化，请刷新")
    return rev+1
end
local raids=require("raids")(db,loadPlayer,save)
local social=require("social")(db,loadPlayer,save)
require("schema")(db)
local function pending(id)
    return json.array(db("SELECT id,amount FROM support_grants WHERE player=? AND claimed IS NULL ORDER BY id LIMIT 10",id))
end
local function dispatch(id,a,score)
    local now=skynet.time()
    local p,rev=loadPlayer(id,now)
    local reply={player=p,rev=rev,id=id,now=now,grants=pending(id)}
    if a.op=="sync" then reply.social=social.snapshot(id) return reply end
    if a.rev~=rev then reply.error="进度已更新，已重新同步" return reply end
    if a.op=="start" or a.op=="nextOpponent" or a.op=="orders" or a.op=="finish" or a.op=="withdraw" then
        raids.run(id,p,a,now,score)
    else
        check(not p.active,"请先完成战斗")
        if a.op=="shield" then check(not raids.locked(id,now),"村庄正在被进攻") end
        if a.op=="claimGrant" then
            local grant=check(db("SELECT amount FROM support_grants WHERE id=? AND player=? AND claimed IS NULL",
                V.integer(a.grant,1,math.maxinteger),id)[1],"补偿不存在或已领取")
            local _,updated=db("UPDATE support_grants SET claimed=? WHERE id=? AND player=? AND claimed IS NULL",
                os.time(),a.grant,id)
            check(updated==1,"补偿已领取")
            p.gems=p.gems+grant.amount
            reply.grants=pending(id)
        elseif social.ops[a.op] then
            social.ops[a.op](id,p,a,now)
            reply.social=social.snapshot(id)
        else
            local op=check(V.ops[a.op],"未知操作")
            op(p,a,now)
        end
    end
    V.tick(p,now)
    reply.rev=save(id,p,rev)
    return reply
end
-- No yields between BEGIN and COMMIT. A failed response may arrive after commit,
-- so clients resync before the next command and never repeat a stale mutation.
local function handle(body,token)
    local ok,a=pcall(json.decode,body)
    check(ok and type(a)=="table" and type(a.op)=="string","请求格式错误")
    local login=a.op=="login" or a.op=="register"
    if login then token=auth(a) a.op="sync" end
    local s=sessions[token]
    if not s or s.expires<=os.time() then return {signedOut=true,error="请重新登录"} end
    if a.op=="logout" then
        sessions[token],byUser[s.id]=nil,nil
        return {signedOut=true}
    end
    -- Replay on a separate Skynet actor. Recheck the session and version after yielding.
    local score
    if a.op=="orders" or a.op=="finish" then
        local p,rev=loadPlayer(s.id,skynet.time())
        if rev==a.rev and p.active then
            score=skynet.call(arbiter,"lua",json.encode(p.active),body)
            if sessions[token]~=s or s.expires<=os.time() then return {signedOut=true,error="请重新登录"} end
        end
    end
    db(a.op=="sync" and "BEGIN" or "BEGIN IMMEDIATE")
    local pass,result=pcall(function()
        local reply=dispatch(s.id,a,score)
        db("COMMIT")
        return reply
    end)
    if not pass then pcall(db,"ROLLBACK") error(result,0) end
    if login then result.token=token end
    return result
end
local function prune()
    local now=os.time()
    for key,s in pairs(sessions) do
        if s.expires<=now then sessions[key],byUser[s.id]=nil,nil end
    end
    for key,f in pairs(failures) do if now-f.since>60 then failures[key]=nil end end
    skynet.timeout(6000,prune)
end
skynet.start(function()
    for i=1,2 do
        passwords[i]=skynet.newservice("passwords")
        inFlight[i]=0
    end
    arbiter=skynet.newservice("arbiter")
    prune()
    skynet.dispatch("lua",function(_,_,body,token)
        local ok,result=pcall(handle,body,token)
        if not ok and type(result)~="table" then
            skynet.error("Game request failed",tostring(result):match("^.-:%d+:") or "storage")
            result={error="服务器处理失败，请重新同步"}
        end
        skynet.retpack(json.encode(result))
    end)
end)
