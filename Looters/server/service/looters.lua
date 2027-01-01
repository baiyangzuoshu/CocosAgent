local skynet = require "skynet.manager"
local socket = require "skynet.socket"
local http = require "http.httpd"
local helper = require "http.sockethelper"

local port = assert(math.tointeger(os.getenv("LOOTERS_PORT") or "7588"))
assert(port>0 and port<=65535)
local localHost = "127.0.0.1:"..port
-- Remote connections must terminate TLS at a same-machine reverse proxy.
local external = os.getenv("LOOTERS_ORIGIN")
local publicHost = external and assert(external:match("^https://([%w%.%-]+:?%d*)$"), "Expected an HTTPS origin")
local web = (os.getenv("LOOTERS_WEB") or "../dist/web").."/"
local mime = {html="text/html; charset=utf-8", js="text/javascript", json="application/json",
    png="image/png",jpg="image/jpeg",wav="audio/wav",mp3="audio/mpeg"}
local game
local function route(fd)
    local code, url, method, headers, body = http.read_request(helper.readfunc(fd), 49152)
    if not code then return end
    local function reply(status, data, kind)
        return http.write_response(helper.writefunc(fd), status, data or "", {
            ["Content-Type"]=kind or mime.json, Connection="close", ["Cache-Control"]="no-store",
            ["X-Content-Type-Options"]="nosniff", ["X-Frame-Options"]="DENY",
        })
    end
    if code ~= 200 then return reply(code) end
    local origin=headers.host==localHost and "http://"..localHost or publicHost and headers.host==publicHost and external
    if not origin or headers.origin and headers.origin~=origin then return reply(403) end
    local path = url:match("^/([^?]*)")
    if method=="GET" and path=="health" then return reply(200,'{"engine":"skynet","version":2,"rules":5}') end
    if method=="POST" and path=="api/game" then
        if headers["content-type"]~="application/json" or type(headers.authorization or "")~="string" then return reply(400) end
        local token=(headers.authorization or ""):match("^Bearer (%x+)$")
        return reply(200,skynet.call(game,"lua",body,token))
    end
    if method~="GET" or not path then return reply(404) end
    if path=="" then path="index.html" end
    if path~="index.html" and path~="game.js" and path~="cocos2d-js.js" and
        not path:match("^assets/[%w_-]+%.png$") and not path:match("^public/[%w_-]+%.%w+$") and
        not path:match("^public/sound/[%w_-]+%.%w+$") then return reply(404) end
    local kind=mime[path:match("%.(%w+)$")]
    if not kind then return reply(404) end
    local f <close> = io.open(web..path,"rb")
    if not f then return reply(404) end
    local data=f:read("a")
    if path=="index.html" then data=data:gsub("<head>",'<head><meta name="looters-server" content="skynet">',1) end
    return reply(200,data,kind)
end

local function start()
    game=skynet.newservice("realm")
    local listen=socket.listen("127.0.0.1",port)
    socket.start(listen,function(fd)
        socket.start(fd)
        socket.limit(fd, 65536)
        local open=true
        skynet.timeout(1500,function() if open then socket.shutdown(fd) end end)
        local ok=pcall(route,fd)
        if not ok then skynet.error("HTTP request failed") end
        open=false
        socket.close(fd)
    end)
    skynet.error("Looters · Skynet http://"..localHost.."/")
end

skynet.start(function()
    local ok,err=pcall(start)
    if not ok then skynet.error(err) skynet.abort() end
end)
