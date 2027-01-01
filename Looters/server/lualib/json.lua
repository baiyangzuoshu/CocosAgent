-- JSON dictionaries retain their shape, including an empty army and stage zero.
-- Numeric dictionary keys are converted to integers for the game tables.
local json, list = {}, {}
json.null = {}
function json.array(t) return setmetatable(t or {}, list) end
function json.isarray(t) return type(t)=="table" and getmetatable(t)==list end
local escapes={['"']='\\"',['\\']='\\\\',['\n']='\\n',['\r']='\\r',['\t']='\\t'}
local function quote(s)
    return '"'..s:gsub('[%c\\"]', function(c) return escapes[c] or ("\\u%04x"):format(c:byte()) end)..'"'
end
local function encode(v)
    if v==json.null then return "null" end
    local t=type(v)
    if t=="string" then return quote(v) end
    if t=="number" then
        if math.type(v)=="integer" then return tostring(v) end
        assert(v>-math.huge and v<math.huge)
        return ("%.17g"):format(v)
    end
    if t=="boolean" then return tostring(v) end
    assert(t=="table")
    local out={}
    if json.isarray(v) then
        for i,x in ipairs(v) do out[i]=encode(x) end
        return "["..table.concat(out,",").."]"
    end
    for k,x in pairs(v) do out[#out+1]=quote(tostring(k))..":"..encode(x) end
    return "{"..table.concat(out,",").."}"
end
json.encode=encode

local dec={n="\n",r="\r",t="\t",f="\f",b="\b",['"']='"',['\\']='\\',["/"]="/"}
function json.decode(s)
    local pos=1
    local function skip()
        pos=s:match("^[ \t\r\n]*()",pos)
        return s:sub(pos,pos)
    end
    local function hex()
        local n=tonumber(assert(s:match("^(%x%x%x%x)",pos)),16)
        pos=pos+4
        return n
    end
    local function readstring()
        assert(s:sub(pos,pos)=='"')
        pos=pos+1
        local value=""
        while true do
            local i=assert(s:find('[%z\1-\31"\\]',pos))
            value=value..s:sub(pos,i-1)
            pos=i+1
            if s:byte(i)==34 then return value end
            assert(s:byte(i)==92)
            local e=s:sub(pos,pos)
            pos=pos+1
            if e=="u" then
                local n=hex()
                if n>=0xd800 and n<=0xdbff then
                    assert(s:sub(pos,pos+1)=="\\u")
                    pos=pos+2
                    local low=hex()
                    assert(low>=0xdc00 and low<=0xdfff)
                    n=0x10000+(n-0xd800)*1024+low-0xdc00
                else assert(n<0xdc00 or n>0xdfff) end
                value=value..utf8.char(n)
            else value=value..assert(dec[e]) end
        end
    end
    local function read(depth)
        assert(depth<24)
        local c=skip()
        if c=='"' then return readstring() end
        if c=="{" or c=="[" then
            local obj=c=="{"
            local stop=obj and "}" or "]"
            local t=obj and {} or json.array()
            pos=pos+1
            if skip()~=stop then
                while true do
                    local k=#t+1
                    if obj then
                        skip()
                        k=readstring()
                        if k:match("^%d+$") then k=assert(math.tointeger(k)) end
                        assert(skip()==":" and t[k]==nil)
                        pos=pos+1
                    end
                    t[k]=read(depth+1)
                    if skip()==stop then break end
                    assert(s:sub(pos,pos)==",")
                    pos=pos+1
                end
            end
            pos=pos+1
            return t
        end
        if s:sub(pos,pos+3)=="true" then pos=pos+4 return true end
        if s:sub(pos,pos+4)=="false" then pos=pos+5 return false end
        if s:sub(pos,pos+3)=="null" then pos=pos+4 return json.null end
        local start=pos
        pos=assert(s:match("^%-?0()",pos) or s:match("^%-?[1-9]%d*()",pos))
        if s:sub(pos,pos)=="." then pos=assert(s:match("^%.%d+()",pos)) end
        if s:find("^[eE]",pos) then pos=assert(s:match("^[eE][+-]?%d+()",pos)) end
        local n=assert(tonumber(s:sub(start,pos-1)))
        assert(n<math.huge and n>-math.huge)
        return n
    end
    assert(utf8.len(s))
    local result=read(0)
    assert(skip()=="")
    return result
end
return json
