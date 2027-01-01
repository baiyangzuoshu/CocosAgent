-- JSON for request bodies and local save files. Empty sequences on the wire
-- are [] (the Cocos UI iterates them), use object() for an empty object.
local M = { null = {} }
local object_mt = {}

function M.object()
    return setmetatable({}, object_mt)
end

local escapes = { ['"']='"', ['\\']='\\', ['/']='/', b='\b', f='\f', n='\n', r='\r', t='\t' }

function M.decode(s)
    assert(type(s) == "string" and utf8.len(s), "invalid UTF-8")
    local pos = 1
    local function peek()
        pos = s:find("[^ \r\n\t]", pos) or #s + 1
        return s:sub(pos, pos)
    end
    local function hex4()
        local hex = s:sub(pos, pos+3)
        assert(hex:match("^%x%x%x%x$"))
        pos = pos + 4
        return tonumber(hex, 16)
    end
    local function str()
        assert(s:sub(pos,pos) == '"')
        pos = pos + 1
        local chunks = {}
        while true do
            local at = assert(s:find('["\\%z\1-\31]', pos))
            chunks[#chunks+1] = s:sub(pos,at-1)
            pos = at + 1
            if s:byte(at) == 34 then return table.concat(chunks) end
            assert(s:byte(at) == 92)
            local code = s:sub(pos,pos)
            pos = pos + 1
            if code == 'u' then
                local cp = hex4()
                if cp >= 0xd800 and cp <= 0xdbff then
                    assert(s:sub(pos,pos+1) == "\\u")
                    pos = pos + 2
                    local low = hex4()
                    assert(low >= 0xdc00 and low <= 0xdfff)
                    cp = 0x10000 + ((cp-0xd800)<<10) + low-0xdc00
                end
                assert(cp < 0xd800 or cp > 0xdfff)
                chunks[#chunks+1] = utf8.char(cp)
            else
                chunks[#chunks+1] = assert(escapes[code])
            end
        end
    end
    local function parse(depth)
        assert(depth <= 32)
        local c = peek()
        if c == '"' then return str() end
        if c == "{" or c == "[" then
            local dict = c == "{"
            local result = dict and M.object() or {}
            local finish = dict and "}" or "]"
            pos = pos + 1
            if peek() ~= finish then
                repeat
                    local key = #result+1
                    if dict then
                        peek()
                        key = str()
                        assert(result[key] == nil and peek() == ":")
                        pos = pos + 1
                    end
                    result[key] = parse(depth+1)
                    if peek() ~= "," then break end
                    pos = pos + 1
                until false
                assert(peek() == finish)
            end
            pos = pos + 1
            return result
        end
        if s:sub(pos,pos+3) == "true" then pos=pos+4; return true end
        if s:sub(pos,pos+4) == "false" then pos=pos+5; return false end
        if s:sub(pos,pos+3) == "null" then pos=pos+4; return M.null end
        local number = assert(s:match('^%-?%d+%.?%d*[eE]?[+-]?%d*', pos))
        assert(not number:match('^%-?0%d') and not number:match('%.[eE]') and number:match('%d$'))
        pos = pos + #number
        local value = assert(tonumber(number))
        assert(math.abs(value) < math.huge)
        return value
    end
    local value = parse(0)
    assert(peek() == "")
    return value
end

local function quote(s)
    return '"' .. s:gsub('["\\%z\1-\31]', function(c)
        return ("\\u%04x"):format(c:byte())
    end) .. '"'
end

local function encode(value)
    if value == M.null then return "null" end
    local t = type(value)
    if t == "string" then return quote(value) end
    if t == "boolean" or t == "number" then return tostring(value) end
    assert(t == "table")
    local entries = {}
    if type(next(value)) == "string" or getmetatable(value) == object_mt then
        for key, item in pairs(value) do entries[#entries+1] = quote(key)..":"..encode(item) end
        return "{"..table.concat(entries,",").."}"
    end
    for i,item in ipairs(value) do entries[i] = encode(item) end
    return "["..table.concat(entries,",").."]"
end
M.encode = encode
return M
