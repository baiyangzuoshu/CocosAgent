-- Mirror IndexedPriority.h, including tie ordering and reverse-index updates.
local R={}
function R.queue(score)
    local heap,index={},{}
    local function swap(i,j)
        heap[i],heap[j]=heap[j],heap[i]
        index[heap[i]],index[heap[j]]=i,j
    end
    local function push(cell)
        local i=index[cell]
        if not i then
            i=#heap+1
            heap[i],index[cell]=cell,i
        end
        while i>1 and score[heap[i//2]]>score[heap[i]] do
            swap(i//2,i)
            i=i//2
        end
    end
    local function pop()
        swap(1,#heap)
        local cell=heap[#heap]
        heap[#heap],index[cell]=nil,nil
        local i=1
        while i*2<=#heap do
            local j=i*2
            if j<#heap and score[heap[j]]>score[heap[j+1]] then j=j+1 end
            if score[heap[i]]<=score[heap[j]] then break end
            swap(i,j)
            i=j
        end
        return cell
    end
    return heap,push,pop
end
local edge=17.888544
function R.distance(a,b,n)
    local x,y,r=a.x-b.x,a.y-b.y,n*edge*.5
    local dx,dy=math.abs(x-y)*16-r,math.abs(x+y)*8-r
    return dx*dx+dy*dy
end
function R.box(a,b,n,range)
    return math.max(math.abs(a.x-b.x),math.abs(a.y-b.y))<=n*.5+range
end
local ratios={}
function R.ellipse(a,b,range)
    local rx=math.floor(range*edge)
    local ry=rx*3//4
    if ry==0 then return false end
    local x,y=a.x-b.x,a.y-b.y
    local dx,dy=(x-y)*16,(x+y)*8
    local ratio=ratios[rx]
    if not ratio then
        ratio=string.unpack("f",string.pack("f",rx/ry))
        ratios[rx]=ratio
    end
    return dx*dx+dy*dy*ratio*ratio<=rx*rx
end
return R
