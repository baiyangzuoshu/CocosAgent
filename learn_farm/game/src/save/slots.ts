import { migrate } from './extended.ts'
import { preflight,missingContent } from './preflight.ts'
import type { Snapshot } from '../app/game.ts'

export type Slot = 'a'|'b'
export const locations = { a:'溪畔', b:'南坡' } as const
export const slotIds:Slot[]=['a','b']
export type StoragePort = Pick<Storage,'getItem'|'setItem'>
const prefix='valley-farm.'
const generation=(id:Slot,n:number)=>prefix+id+'.'+n
const head=(id:Slot)=>prefix+id+'.head'
const activeKey=prefix+'active'

export interface RecordInfo {
    id:Slot
    state?:Snapshot
    version?:number
    stamp?:number
    error?:string
    fallback?:boolean
    missing?:string[]
}

function decode(id:Slot,raw:string|null):RecordInfo {
    if (raw===null) return {id}
    try {
        const file=JSON.parse(raw)
        if (file.schema===1 && file.content===1) file.state=migrate(file.state)
        else if (file.schema!==2 || ![1,2,3].includes(file.content)) return {id,error:'存档版本不兼容'}
        if (!Number.isSafeInteger(file.stamp) || file.stamp<0) return {id,error:'存档时间损坏'}
        const error=preflight(file.state)
        if (error.startsWith('缺少物品 ')) return {id,error,missing:missingContent(file.state)}
        return error ? {id,error} : {id,state:file.state,stamp:file.stamp}
    } catch { return {id,error:'存档损坏，原件已保留'} }
}

export class Slots {
    private store:StoragePort
    id:Slot='a'
    constructor(store:StoragePort) {
        this.store=store
        try { if (store.getItem(activeKey)==='b') this.id='b' } catch { /* 禁止存储时仍可进行本次游戏。 */ }
    }
    inspect(id=this.id):RecordInfo {
        try {
            const pointer=this.store.getItem(head(id))
            const version=pointer==='1'?1:0
            const current=decode(id,this.store.getItem(generation(id,version)))
            if (current.state) return {...current,version}
            const previous=decode(id,this.store.getItem(generation(id,1-version)))
            if (previous.state) return {...previous,version:1-version,fallback:true,error:current.error ?? '当前代缺失',missing:current.missing}
            const issue=current.error?current:previous
            return {id,error:issue.error || (pointer===null?undefined:'找不到记录'),missing:issue.missing}
        } catch { return {id,error:'本机存储不可用'} }
    }
    list() { return slotIds.map(id=>this.inspect(id)).sort((a,b)=>(b.stamp??0)-(a.stamp??0)) }
    // 读回候选代并预检，成功后才改指针。若最近一次文件损坏，恢复需要显式确认。
    save(snapshot:Snapshot,id=this.id,restore=false) {
        const old=this.inspect(id)
        if (old.error && !(restore && old.fallback)) return old.error
        const error=preflight(snapshot)
        if (error) return error
        const next=old.version===0?1:0
        const file=JSON.stringify({schema:2,content:3,stamp:Date.now(),state:snapshot})
        try {
            const key=generation(id,next)
            if (old.fallback) this.store.setItem(head(id),String(old.version))
            this.store.setItem(key,file)
            const actual=this.store.getItem(key)
            if (actual!==file || !decode(id,actual).state) return '存档写入未通过复查'
            this.store.setItem(head(id),String(next))
            this.store.setItem(activeKey,id)
            this.id=id
            return ''
        } catch { return '未保存，请检查浏览器存储空间' }
    }
    switchTo(id:Slot) {
        const record=this.inspect(id)
        if (record.error || !record.state) return record
        try {
            this.store.setItem(activeKey,id)
            this.id=id
            return record
        } catch { return {id,error:'无法切换存档'} }
    }
}

export function browserSlots() {
    return new Slots({
        getItem:key=>window.localStorage.getItem(key),
        setItem:(key,value)=>window.localStorage.setItem(key,value)
    })
}
