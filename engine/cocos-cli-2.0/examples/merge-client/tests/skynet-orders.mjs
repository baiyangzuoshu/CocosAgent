// Independent protocol run. Only standard requests and the resulting
// StatePatch stream drive this board, including all three task settlements.
import assert from 'node:assert/strict'
import {P,numbers} from './client-protocol.mjs'

export async function orders({post,send,req,passed,login}) {
    const initial=await post('stage/enter')
    const cells=new Map(initial.maps.map(v=>[v.guid,v]))
    const at=key=>assertItem(cells.get(key),key)
    function assertItem(v,key) {
        assert.ok(v,'Missing piece at '+key)
        return v
    }
    let request=1,seq=0
    const guides=[]
    const invoke=async (route,data,code=0) => {
        const kind=(route==='LineReward'||route==='MenuReward'?'Task':'Stage')+route
        const {patch,response}=await send(++request,route,req(kind,data),code)
        if(code)return
        assert.equal(patch.server_seq,++seq)
        for(const v of patch.maps||[]) {
            for(const [k,old] of cells)if(old.gitemid===v.gitemid)cells.delete(k)
            if(v.guid)cells.set(v.guid,v)
        }
        const result=numbers(P['decodeS2C_'+kind+'_Res'](response.body))
        if(result.guide>=31)guides.push(result.guide)
        return patch
    }
    const merge=(a,b)=>invoke('Merge',{source:at(a).gitemid,dest:at(b).gitemid})
    const build=(dest,source=32,code=0)=>invoke('Build',{id:at(source).id,source,dest},code)
    const guide=guide=>post('role/guide',{guide:String(guide)})
    const coins=items=>items.find(v=>v.id===10002).num
    async function deliver(id,cell,expect) {
        const patch=await invoke('MenuReward',{id,chess:String(at(cell).gitemid)})
        assert.equal(coins(patch.items),expect)
    }
    async function task(task_id,id) {
        await post('development/buybuilding',{area:1,task_id,id})
        await invoke('LineReward',{id:task_id})
    }
    const play=async steps=>{
        for(const step of steps) {
            if(Array.isArray(step))await merge(...step)
            else await build(step)
        }
    }
    await guide(1)
    await play([[23,30],[30,31],[31,32]])
    await guide(5)
    await play([31,30])
    await guide(6)
    await play([[30,31],[31,24]])
    await deliver(1,24,2)
    await guide(10)
    await play([31,24,[24,31],24,30,[24,30],[30,31],[31,29],[29,22],[22,33],[33,17],[17,16]])
    await guide(11)
    await deliver(2,16,34)
    await task(10001,64)
    await guide(17)
    await play([33,31,[31,33],[33,26],[26,40],33,31,[31,33],31,24,[24,31],[31,33],
        31,24,[24,31],24,26,[24,26],[26,31],[31,33],[33,40]])
    await guide(18)
    await deliver(3,40,16)
    await task(10002,212)
    assert.equal((await guide(24)).next,'25')
    assert.equal(seq,45)
    const info=()=>post('stage/enterinfo')
    const next=await info()
    assert.deepEqual([next.bag_id,next.bag_count],[21004,4])
    assert.deepEqual(next.menus.map(m=>m.id),[4,5])
    // Prepare the fourth order using the starter cart before its upgrade.
    async function cook(level) {
        if(level===1) {
            const dest=initial.grids.find(g=>!cells.has(g.guid)).guid
            await build(dest)
            return dest
        }
        const a=await cook(level-1),b=await cook(level-1)
        await merge(a,b)
        return b
    }
    await merge(await cook(5),39)
    await deliver(4,39,12)
    const take=async (dest,expected)=>{
        await invoke('Acquire',{dest})
        assert.equal(at(dest).id,expected)
    }
    await take(31,21004)
    await merge(31,32)
    assert.equal(at(32).id,21005)
    await build(31)
    assert.equal(at(31).id,31201)
    await merge(31,38)
    await merge(38,25)
    await merge(25,37)
    await deliver(5,37,26)
    await task(10003,47)
    assert.equal((await post('task/line'))[0].task_id,10004)
    const map=await post('development/get')
    assert.equal(map.show.find(b=>b.id===1).level,5)
    assert.ok(map.show.some(b=>b.id===47))
    passed('前五单、暖心餐车与蓝莓引导、建造绝味拉面馆并进入任务 10004')
    await take(30,47046)
    assert.equal(at(30).num,0)
    await build(31,30,400)
    await invoke('BuildItemOpen',{source:30})
    assert.ok(at(30).end_time>0)
    await invoke('BuildItemOpen',{source:30},400)
    await build(31,30,400)
    const speed={source:30,cate:0,id:47046}
    const done=await invoke('BuildCd',speed)
    assert.equal(done.items.find(v=>v.id===10001).num,50)
    assert.equal(at(30).end_time,0)
    await invoke('BuildCd',speed,400)
    assert.deepEqual(guides,[31,32,33,34,35,36,37])
    passed('触发引导 31–37、宝箱未解锁拒绝产出、免费加速不扣水晶且不可重复')
    async function collect(source,count,expected) {
        const collected=[]
        for(let i=0;i<count;i++){
            await build(31,source)
            const id=at(31).id
            collected.push(id)
            await invoke('Sell',{source:31,id})
        }
        assert.ok(!cells.has(source))
        assert.deepEqual(collected.sort(),expected)
    }
    await collect(30,7,[41001,41001,41002,42001,42002,42002,42002])
    await take(30,47047)
    await collect(30,5,[43001,43001,43002,43003,43004])
    await take(30,31201)
    assert.equal((await info()).bag_count,0)
    const restored=await login()
    assert.deepEqual(restored.role.guide_trigger,guides)
    assert.equal(restored.role.guide,'25')
    assert.deepEqual(restored.line.map(x=>x.task_id),[10004])
    passed('礼物盒和体力箱共 12 件固定奖励逐件收取，重登无重复引导')
    return {orders:[1,2,3,4,5],buildings:[64,212,47],guides,task:10004,sequence:seq}
}
