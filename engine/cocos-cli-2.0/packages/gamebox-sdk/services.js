'use strict'

// Desk Web SDK. Each commit replaces one record, including its recovery copy.
;(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory
    else root.createBoxSDK = factory
})(globalThis, function createBoxSDK({storage,platform,environment='local',user,providers={},random=()=>crypto.randomUUID()}) {
    const check = (ok,message) => { if(!ok) throw Error(message) }
    check(/^[a-z][a-z0-9-]*$/.test(environment),'环境名无效')
    const guest = 'gb/v1/'+environment+'/visitor'
    if(!user) {
        user = storage.getItem(guest)
        if(!user) storage.setItem(guest,user=random())
    }
    check(/^[a-zA-Z0-9_-]{1,100}$/.test(user),'游客标识无效')
    const prefix = 'gb/v1/'+environment+'/'+user+'/'
    const identity = Object.freeze({id:user,environment})
    const parse = value => {
        if(value===null) return null
        try { return JSON.parse(value) } catch { return undefined }
    }
    const initial = () => ({schema:1,seq:0,values:{},progress:null,checkpoint:null,paid:[]})
    const valid = data => data?.schema===1 && Number.isSafeInteger(data.seq) &&
        data.values && typeof data.values==='object' && !Array.isArray(data.values) && Array.isArray(data.paid) &&
        (data.gameSchema===undefined||Number.isSafeInteger(data.gameSchema)&&data.gameSchema>=1)
    function access(id,signal) {
        check(/^[a-z][a-z0-9-]*$/.test(id),'无效游戏')
        const key = prefix+id
        function read() {
            const raw = storage.getItem(key)
            if (raw===null) return initial()
            const record = parse(raw)
            if (valid(record?.current)) return record.current
            check(record?.current?.schema===undefined || record.current.schema===1,'存档需要新版运行时')
            check(valid(record?.previous),'存档损坏，原数据已保留')
            return record.previous
        }
        function commit(change) {
            signal?.throwIfAborted()
            const previous = read()
            const next = structuredClone(previous)
            if (change(next)===false) return false
            next.seq++
            check(valid(next),'无效存档')
            storage.setItem(key,JSON.stringify({current:next,previous}))
            return true
        }
        const local = {
            getItem(k) { const state=read(); return Object.hasOwn(state.values,k) ? state.values[k] : null },
            setItem(k,v) { commit(state=>{ state.values = {...state.values,[k]:String(v)} }) },
            removeItem(k) { commit(state=>{ delete state.values[k] }) }
        }
        const checkpoint = {
            read() { return read().checkpoint },
            // Transform only the owning game's JSON payload. The envelope, run ID and reward log stay private.
            migrate(to,convert) {
                check(Number.isSafeInteger(to) && to>=1 && typeof convert==='function','无效的迁移参数')
                return commit(s=>{
                    const from = s.gameSchema??1
                    check(from<=to,'该存档需要更新的游戏版本')
                    if(from===to)return false
                    const value=convert(from,{progress:s.progress,checkpoint:s.checkpoint?.value??null})
                    check(value && value.progress!==undefined && value.checkpoint!==undefined &&
                        (!!s.checkpoint===(value.checkpoint!==null)),'迁移必须保留检查点归属')
                    s.progress=value.progress
                    if(s.checkpoint)s.checkpoint.value=value.checkpoint
                    s.gameSchema=to
                })
            },
            save(runId,value) {
                check(typeof runId==='string' && runId && value!==undefined,'无效的检查点')
                return commit(s=>{
                    if (s.paid.includes(runId)) return false
                    s.checkpoint={ schema:1,runId,value }
                })
            },
            settle(runId,progress) {
                check(typeof runId==='string' && runId && progress!==undefined,'无效的结算')
                return commit(s=>{
                    if (s.paid.includes(runId)) return false
                    check(s.checkpoint?.runId===runId,'检查点与结算不符')
                    s.progress=progress
                    s.checkpoint=null
                    s.paid.push(runId)
                })
            },
            clear() { return commit(s=>{ s.checkpoint=null }) },
            progress() { return read().progress }
        }
        return {storage:local,checkpoint,read}
    }
    function services(game,ctx) {
        const {signal} = ctx
        const area = access(game.id,signal)
        const kind = environment==='local' ? 'local' : game.dataProvider || environment
        const provider = providers[kind]
        const platformAPI = {
            getMenuButtonRect:()=>platform.menu(),
            getSafeArea:()=>platform.safe(),
            onResize(handler) { ctx.on(window,'resize',()=>handler(platform.safe())) },
            exit:ctx.exit
        }
        return {
            user:identity,storage:area.storage,checkpoint:area.checkpoint,platform:platformAPI,
            data:{kind,async request(route,input) {
                signal.throwIfAborted()
                check(typeof provider==='function','当前环境没有配置该数据服务')
                const result = await provider({game,route,input,signal,identity,storage:area.storage})
                signal.throwIfAborted()
                return result
            }},
            flush() { signal.throwIfAborted(); area.read() }
        }
    }
    return { identity,services,settings:access('gamebox').storage,inspect:id=>access(id).read() }
})
