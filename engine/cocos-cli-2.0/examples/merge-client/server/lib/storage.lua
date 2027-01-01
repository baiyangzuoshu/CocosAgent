local json = require "json"
local game = require "game"
local crypt = require "skynet.crypt"
local windows = package.config:sub(1,1) == "\\"
local platform = windows and require "platform"
local dir = os.getenv("MERGE_SAVE_DIR") or "./data"
local storage = {}

function storage.secret()
    if windows then return crypt.hexencode(platform.random_bytes()) end
    local f <close> = assert(io.open("/dev/urandom","rb"))
    local bytes = assert(f:read(32))
    assert(#bytes == 32)
    return crypt.hexencode(bytes)
end

local function file(id)
    assert(#id == 64 and id:match("^%x+$"))
    return dir.."/"..id..".json"
end

function storage.read(id)
    local f <close>, _, code = io.open(file(id),"rb")
    if not f then
        assert(code == 2, "cannot open save")
        return
    end
    local record = json.decode(f:read("a"))
    assert(record.version == 1 and type(record.name) == "string", "unknown save format")
    game.check(record.state)
    return record
end

-- One writer per slot. Encode and close the whole candidate before replacing
-- the last committed snapshot. A leftover .tmp is never read on startup.
function storage.commit(id,name,state)
    game.check(state)
    local bytes = json.encode({version=1,name=name,state=state})
    local path = file(id)
    local tmp = path..".tmp"
    local f = assert(io.open(tmp,"wb"), "cannot create save")
    local ok = f:write(bytes)
    assert(f:close() and ok, "cannot write save")
    if windows then platform.replace(tmp,path)
    else assert(os.rename(tmp,path), "cannot replace save") end
end

return storage
