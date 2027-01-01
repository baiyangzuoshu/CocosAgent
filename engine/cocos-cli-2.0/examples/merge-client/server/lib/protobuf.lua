-- Wire types used by the migrated client. Keep IDs as Lua integers.
local schema = require "schema"
local messages, enums = schema.messages, schema.enums
local by_tag = {}
for name, fields in pairs(messages) do
    local index = {}
    for _, f in ipairs(fields) do
        local kind = f[3]
        f.wire = (messages[kind] or kind == "bytes" or kind == "string") and 2 or 0
        index[f[1]] = f
    end
    by_tag[name] = index
end

local function varint(n)
    n = assert(math.tointeger(n), "not an integer")
    local bytes = {}
    repeat
        local b = n & 127
        n = n >> 7
        bytes[#bytes+1] = string.char(n == 0 and b or b | 128)
    until n == 0
    return table.concat(bytes)
end

local function integer(buf, pos)
    local n = 0
    for bit=0,63,7 do
        local b = assert(buf:byte(pos), "truncated varint")
        assert(bit < 63 or b < 2, "varint overflow")
        pos = pos + 1
        n = n | ((b & 127) << bit)
        if b < 128 then return n, pos end
    end
    error("invalid varint")
end

local function encode(name, record)
    local parts = {}
    for _, f in ipairs(assert(messages[name],name)) do
        local tag, key, kind, repeated = table.unpack(f)
        local v = record[key]
        if v ~= nil then
            for _, val in ipairs(repeated and v or {v}) do
                parts[#parts+1] = varint((tag << 3) | f.wire)
                if f.wire == 2 then
                    local data = messages[kind] and encode(kind, val) or val
                    parts[#parts+1] = varint(#data)
                    parts[#parts+1] = data
                else
                    if enums[kind] then val = assert(enums[kind][val])
                    elseif kind == "bool" then val = val and 1 or 0 end
                    parts[#parts+1] = varint(val)
                end
            end
        end
    end
    return table.concat(parts)
end

local function scalar(kind, n)
    if enums[kind] then
        for key, value in pairs(enums[kind]) do
            if value == n then return key end
        end
        error("unknown enum")
    end
    if kind == "bool" then return n ~= 0 end
    if kind == "uint64" or kind == "uint32" then assert(n >= 0) end
    return n
end

local function decode(name, buf, depth)
    depth = depth or 0
    assert(depth <= 16)
    local index = assert(by_tag[name],name)
    local result, pos = {}, 1
    while pos <= #buf do
        local tag, value
        tag, pos = integer(buf,pos)
        local wire, number = tag & 7, tag >> 3
        assert(number > 0)
        local f = index[number]
        if wire == 0 then value, pos = integer(buf,pos)
        elseif wire == 2 then
            local size
            size, pos = integer(buf,pos)
            assert(size >= 0 and size <= #buf-pos+1)
            value, pos = buf:sub(pos,pos+size-1), pos+size
        elseif wire == 1 or wire == 5 then
            pos = pos + (wire == 1 and 8 or 4)
            assert(pos <= #buf+1)
        else error("invalid wire type") end
        if f then
            local _, key, kind, repeated = table.unpack(f)
            local packed = repeated and f.wire == 0 and wire == 2
            assert(f.wire == wire or packed)
            if repeated and not result[key] then result[key] = {} end
            if packed then
                local off = 1
                while off <= #value do
                    local n
                    n, off = integer(value,off)
                    table.insert(result[key],scalar(kind,n))
                end
            else
                if messages[kind] then value = decode(kind,value,depth+1)
                elseif wire == 0 then value = scalar(kind,value)
                elseif kind == "string" then assert(utf8.len(value)) end
                if repeated then table.insert(result[key],value) else result[key] = value end
            end
        end
    end
    return result
end

local function request(data)
    local prefix, route, start = data:sub(1,256):match("^(%$?%d*);default;;([%w_]+);0;0;()")
    assert(start and #route <= 64, "invalid socket header")
    local packet = decode("SocketPacket", data:sub(start))
    assert(packet.type == "PacketRequest" and (not packet.route or packet.route == route))
    local id = packet.requestID
    if route ~= "_OnNamespaceConnect" then
        assert(id and id:match("^%d+$") and #id <= 10)
    end
    return { prefix=prefix, route=route, id=id, body=packet.body or "" }
end

local function frame(req, route, body, code, msg)
    local prefix = req and route ~= "Pong" and req.prefix or ""
    return prefix..";default;;"..route..";0;0;"..encode("SocketPacket", {
        type=req and "PacketResponse" or "PacketPush", route=route,
        requestID=req and req.id, body=body, code=code, msg=msg,
    })
end

return { encode=encode, decode=decode, request=request, frame=frame }
