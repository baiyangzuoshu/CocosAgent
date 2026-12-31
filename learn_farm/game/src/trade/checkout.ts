import { amount, give, space, take, type Bag } from '../bag/stacks.ts'
import { items } from '../content/items.ts'

export interface Account {
    cash: number
    sales: number
    revision: number
    bag: Bag
}
export type Deal = 'buy' | 'sell'
export type Proposal = ReturnType<typeof quote>

export function quote(s:Account,kind:Deal,item:string,request:number) {
    const price = kind==='buy' && s.sales<(items[item]?.unlock??0) ? 0 : items[item]?.[kind] ?? 0
    const cashLimit = price ? Math.floor(s.cash/price) : 0
    const room = space(s.bag,item)
    const max = !price ? 0 : kind==='buy' ? Math.min(cashLimit,room) : amount(s.bag,item)
    const units = Number.isSafeInteger(request) && request>0 ? Math.min(request,max) : 0
    const reason = !price ? '柜台不收售此物' : kind==='sell' ? '可售库存' : cashLimit<=room ? '金币上限' : '背包容量'
    return {kind,item,request,revision:s.revision,price,max,units,total:units*price,reason}
}

// 提案只代表用户看到的这次报价。确认时重算金额，旧版本不可重放。
export function pay(s:Account,proposal:Proposal) {
    const {kind,item,request,revision}=proposal
    const now=quote(s,kind,item,request)
    if (revision!==s.revision || now.units!==proposal.units || now.total!==proposal.total || !now.units) return false
    if (kind==='buy') {
        if (!give(s.bag,item,now.units)) return false
        s.cash-=now.total
    } else {
        if (!take(s.bag,item,now.units)) return false
        s.cash+=now.total
        s.sales+=now.total
    }
    s.revision++
    return true
}
