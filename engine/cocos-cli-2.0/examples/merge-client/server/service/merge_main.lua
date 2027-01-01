-- Loopback only. Same-origin static assets, HTTP and WebSocket are all
-- handled by the native Skynet socket thread, with no JS gateway.
local skynet = require "skynet"
require "skynet.manager"
local socket = require "skynet.socket"
local driver = require "skynet.socketdriver"
local helper = require "http.sockethelper"
local httpd = require "http.httpd"
local websocket = require "http.websocket"
local login_lock = require "skynet.queue"()
local storage = require "storage"
local json = require "json"
local pb = require "protobuf"
local files = require "webfiles"

local port = assert(tonumber(skynet.getenv "port"))
local host = "127.0.0.1:"..port
local origin = "http://"..host
local players = {}
local mime = {html="text/html; charset=utf-8",js="text/javascript; charset=utf-8",
              json="application/json",png="image/png",jpg="image/jpeg",mp3="audio/mpeg",txt="text/plain"}
local function reply(fd,code,body,content,cookie,file)
    local headers = {
        ["Content-Type"]=content or "text/plain; charset=utf-8",
        ["Cache-Control"]="no-store", ["Connection"]="close", ["X-Content-Type-Options"]="nosniff",
        ["Cross-Origin-Resource-Policy"]="same-origin", ["X-Frame-Options"]="DENY",
        ["Set-Cookie"]=cookie, ["Server"]="Merge-Skynet",
    }
    if file then
        headers["Content-Length"] = assert(file:seek("end"))
        assert(file:seek("set",0))
    else
        body = body or ""
    end
    local parts = {}
    assert(httpd.write_response(function(chunk) parts[#parts+1]=chunk end,code,body,headers))
    if socket.write(fd,table.concat(parts)) and file then
        local sent = 0
        for chunk in file:lines(128*1024) do
            if not socket.write(fd,chunk) then break end
            sent = sent+#chunk
            -- Give the socket thread time to drain the large JS bundles.
            if sent >= 512*1024 then skynet.sleep(1); sent = 0 end
        end
    end
end

local function login(id,name)
    local entry = players[id]
    if entry and entry.name == name then return id,entry end
    local count = 0
    for _ in pairs(players) do count = count+1 end
    if count >= 32 then return nil end
    if entry or not id then
        id = storage.secret()
    else
        local record = storage.read(id)
        if not record or record.name ~= name then id = storage.secret() end
    end
    local agent = skynet.newservice("merge_player")
    local ok,opened = pcall(skynet.call,agent,"lua","open",id,name)
    if not ok or not opened then
        skynet.kill(agent)
        error("player open failed")
    end
    entry = {agent=agent,name=name,active=os.time(),sockets=0}
    players[id] = entry
    return id,entry
end

local function expire()
    local cutoff = os.time()-3600
    for id,entry in pairs(players) do
        if entry.active < cutoff and entry.sockets == 0 then
            players[id] = nil
            skynet.kill(entry.agent)
        end
    end
    skynet.timeout(6000,expire)
end

local function upgrade(fd,headers,entry,addr)
    local ready = false
    local function message(_,data,format)
        if format == "text" and data == "M" then
            ready = true
            return websocket.write(fd,"A","text")
        end
        local ok,req = pcall(pb.request,data)
        if not ready or format ~= "binary" or not ok then
            return websocket.close(fd,1003,"Invalid game packet")
        end
        entry.active = os.time()
        local frames = skynet.call(entry.agent,"lua","ws",fd,req)
        for _,frame in ipairs(frames) do websocket.write(fd,frame,"binary") end
    end
    entry.sockets = entry.sockets+1
    local ok,accepted = pcall(websocket.accept,fd,{message=message},"ws",addr,{
        upgrade={header=headers,method="GET",url="/ws"}
    })
    entry.sockets = entry.sockets-1
    if not ok or not accepted then skynet.error("WS connection closed during handshake or I/O") end
end

local function serve(fd,addr)
    if not socket.start(fd) then return end
    driver.nodelay(fd)
    socket.limit(fd,512*1024)
    local reading = true
    skynet.timeout(1500,function() if reading then socket.shutdown(fd) end end)
    local code,url,method,h,body = httpd.read_request(helper.readfunc(fd),128*1024)
    reading = false
    if not code then return end
    if code ~= 200 then return reply(fd,code) end
    if h.host ~= host or (h.origin and h.origin ~= origin) then return reply(fd,403) end
    local path = url:match("^/([^?]*)")
    if not path then return reply(fd,400) end
    if method == "GET" and path ~= "ws" then
        if path == "" then path = "index.html" end
        path = path:gsub("%%(%x%x)",function(hex) return string.char(tonumber(hex,16)) end)
        if not files[path] then return reply(fd,404) end
        local f <close> = io.open("../dist/web/"..path,"rb")
        if not f then return reply(fd,404) end
        local ext = path:match("%.([%w]+)$") or ""
        return reply(fd,200,nil,mime[ext:lower()] or "application/octet-stream",nil,f)
    end
    if h.origin ~= origin then return reply(fd,403) end
    local id = (";"..(h.cookie or "")..";"):match(";%s*mergeSky=([a-f0-9]+);")
    if id and #id ~= 64 then id = nil end
    local entry = players[id]
    if method == "GET" and url == "/ws" then
        if not entry then return reply(fd,401) end
        return upgrade(fd,h,entry,addr)
    end
    if method ~= "POST" then return reply(fd,405) end
    local key = path:match("^koigame/merge/([%w_/]+)$")
    if not key then return reply(fd,404) end
    local ok,request = pcall(json.decode,body)
    if not ok or type(request) ~= "table" then return reply(fd,400) end
    local cookie
    if key == "login" then
        local name = type(request.param) == "table" and request.param.openid
        if type(name) ~= "string" or not name:find("%S") or #name > 512 then return reply(fd,400) end
        id,entry = login_lock(login,id,name)
        if not entry then return reply(fd,503) end
        cookie = "mergeSky="..id.."; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000"
    end
    if not entry then return reply(fd,401) end
    entry.active = os.time()
    local result = skynet.call(entry.agent,"lua","http",key,request,origin)
    return reply(fd,200,result,"application/json; charset=utf-8",cookie)
end

skynet.start(function()
    local ok,err = pcall(function()
        local listener = socket.listen("127.0.0.1",port)
        assert(socket.start(listener,function(fd,addr)
            local worked = pcall(serve,fd,addr)
            if not worked then
                skynet.error("Merge connection failed")
                pcall(reply,fd,500)
            end
            socket.close(fd)
        end))
        skynet.timeout(6000,expire)
        skynet.error("MERGE_SKYNET_READY",origin.."/",_VERSION)
    end)
    if not ok then
        io.stderr:write("Skynet startup error: "..tostring(err).."\n")
        skynet.abort()
    end
end)
