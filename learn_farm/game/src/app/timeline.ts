// 游戏只报告成功的经营动作，观察员另外标记停顿、提问和人工干预。
export type ActionKind='开垦'|'播种'|'采收'|'寄售'|'卖菜'|'收船'|'买种'
export type EventKind=ActionKind|'停顿'|'求助'|'人工提示'
export type Channel='菜社'|'茶棚'|'班船'
export type Screen={view:string,hint:string}
type Details=Screen & {kind:EventKind,cell:string,cash:number,item:string,channel?:Channel}
type Entry=Details & {seconds:number,words:string,previousAction?:number|null}
export function marker(kind:EventKind) {
    return kind==='停顿' || kind==='求助' || kind==='人工提示'
}

const limit=300_000
// 先用未舍入的现实毫秒比较截止点。保留毫秒精度，0 秒与无记录分开。
const seconds=(ms:number)=>Math.floor(ms)/1000
export function timeline() {
    const events:Entry[]=[]
    const harvests=new Set<string>()
    let previous:number|null=null,firstActionSeconds:number|null=null,firstHelpSeconds:number|null=null
    let completionSeconds:number|null=null,sale:number|null=null,prompts=0
    function append(ms:number,detail:Details) {
        if (completionSeconds!==null || !Number.isFinite(ms) || ms<0 || ms>limit) return
        const row:Entry={...detail,seconds:seconds(ms),words:''}
        const {kind,item}=row
        if (marker(kind)) {
            row.previousAction=previous
            if (kind==='求助') firstHelpSeconds??=row.seconds
            if (kind==='人工提示') prompts++
        } else {
            // 班船旅客会自动买菜，不能把这笔成交当成玩家刚才做的动作。
            if (!(kind==='卖菜' && row.channel==='班船')) {
                previous=events.length
                firstActionSeconds??=row.seconds
            }
            if (kind==='采收') harvests.add(item)
            if (kind==='卖菜' && harvests.has(item)) sale??=events.length
            if (kind==='买种' && sale!==null) completionSeconds=row.seconds
        }
        events.push(row)
        return row
    }
    function report(ms:number) {
        return {duration:completionSeconds??seconds(Math.min(limit,ms)),completionSeconds,
            firstActionSeconds,firstHelpSeconds,firstSale:sale,prompts,events}
    }
    return {append,report}
}
