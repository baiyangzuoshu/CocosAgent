-- Seven-day task rounds. All dates use UTC+8 even on a host in another zone.
local t = require "tables"
local daily = {}
local DAY, OFFSET = 86400,8*3600
local function monday(day)
    return day-(day+3)%7
end

local function opened(s)
    for _,lock in ipairs(t.level[s.level].lock) do
        if lock == 3 then return true end
    end
    return false
end

local function group(first)
    local date = tonumber(os.date("!%Y%m%d",first*DAY))
    local found
    for _,r in ipairs(t.base.linetask_rule) do
        if r.num <= date and date < r.rate then
            if found then return 1 end
            found = r.id
        end
    end
    return found or 1
end

local function progress(w,category,count)
    for _,entry in ipairs(w.tasks) do
        local spec = t.task[entry.task_id]
        if spec.cate == category and entry.status == 0 then
            local need,level = spec.need,0
            for _,r in ipairs(spec.need_buff) do
                if r.id <= w.level and r.id > level then need,level = r.num,r.id end
            end
            entry.count = entry.count+count
            if entry.count >= need then entry.status = 1 end
        end
    end
end

local function append(dst,items)
    for _,r in ipairs(items) do dst[#dst+1] = {id=r.id,num=r.num} end
end

local function add_points(w,n,prizes)
    local point = w.point
    point.point = point.point+n
    for _,r in ipairs(t.dailyreward) do
        if r.type == 1 and r.id > point.reward and r.point <= point.point then
            append(prizes,r.reward)
            point.reward = r.id
            if r.point == t.dailyreward[5].point then
                point.star_count = point.star_count+1
                point.star_season = point.season
                if point.star_count == 3 then
                    append(prizes,t.dailyreward[6].reward)
                    point.grand_count = point.grand_count+1
                end
            end
        end
    end
end

local function settle(w)
    for _,entry in ipairs(w.tasks) do
        if entry.status == 1 then
            local spec = t.task[entry.task_id]
            append(w.pending,spec.rewards)
            add_points(w,spec.point,w.pending)
        end
    end
end

function daily.refresh(s)
    if not opened(s) then return false end
    local now = os.time()
    local day = (now+OFFSET)//DAY
    local w = s.week
    if not w or now >= w.point.season then
        local first = monday(day)
        local last = first+7
        local stars,missed,grand,previous = 0,0,0,0
        if w then
            settle(w)
            local old = w.point
            stars,grand,previous = old.star_count,old.grand_count,old.star_season
            if stars >= 3 then stars = 0 end
            if stars > 0 and old.point < t.dailyreward[5].point then
                stars,missed = stars-1,1
            end
        elseif day ~= first then
            last = first+14
        end
        w = {level=s.level,first=first,group=group(first),tasks={},pending=w and w.pending or {},
            point={season=last*DAY-OFFSET,start_time=not w and now or nil,point=0,reward=0,
                star_count=stars,star_season=previous,grand_count=grand,last_star=missed}}
        for _,spec in pairs(t.task) do
            if spec.group == w.group then
                w.tasks[#w.tasks+1]={task_id=spec.id,status=0,count=0}
            end
        end
        table.sort(w.tasks,function(a,b) return a.task_id < b.task_id end)
        assert(#w.tasks > 0)
        s.week = w
    end
    if w.day == day then return false end
    w.day = day
    progress(w,1,1)
    return true
end

function daily.event(s,category,count)
    if not count or count <= 0 then return end
    daily.refresh(s)
    if s.week then progress(s.week,category,count) end
end

local function response(s)
    local w = assert(s.week)
    local point = w.point
    point.pending = {}
    for _,entry in ipairs(w.tasks) do
        if entry.status == 1 then point.pending[#point.pending+1] = entry.task_id end
    end
    return {task_level=w.level,task=w.tasks,task_point=point,items=s.items,show={},
            bag_id=s.bag[#s.bag] or 0,bag_count=#s.bag,
            card_id=s.cards and s.cards[#s.cards] or 0,card_bag_count=s.cards and #s.cards or 0}
end

function daily.info(s)
    daily.refresh(s)
    return response(s)
end

function daily.claim(s,id,grant)
    daily.refresh(s)
    local w = assert(s.week)
    local prizes = {}
    if id then
        local spec = assert(t.task[id])
        assert(spec.group == w.group and spec.reward_daily <= math.min(7,w.day-w.first+1))
        local chosen
        for _,entry in ipairs(w.tasks) do
            if entry.task_id == id then chosen = entry end
        end
        assert(chosen and chosen.status == 1)
        chosen.status = 2
        append(prizes,spec.rewards)
        add_points(w,spec.point,prizes)
    else
        prizes,w.pending = w.pending,{}
    end
    local show = grant(s,prizes)
    local res = response(s)
    res.show = show
    return res
end

return daily
