import type { Game } from '../app/game'
import { success,type Result } from '../app/result'
import { balance,bonus,boundary,claim,consign,contracts,open,order,present,promote,promotion,vegetables,voyage } from '../trade/wharf'
import { itemName } from '../content/items'
import type { Hud,Choice } from './hud'
import { ranking,type Fair } from '../trade/wharf'

export function port(g:Game,ui:Hud,finish:(r:Result)=>void,shop:()=>void,works:()=>void) {
    function trade() {
        const d=g.data.dock,trip=voyage(g.data.tick)
        const again=(result:Result)=>{finish(result);trade();ui.status(result.message)}
        const rows:Choice[]=[
            {text:'改为 '+(14-d.price)+' 枚一份',detail:'当前单价 '+d.price,act:()=>{
                d.price=14-d.price
                again(success('只影响之后的成交'))
            }},
            ...vegetables.map(key=>({text:'寄售'+itemName(key),detail:'背包 '+g.quantity(key)+' · 船上 '+(d.cargo.find(c=>c.item===key)?.units??0),
                act:()=>ui.show({title:'寄售'+itemName(key),back:trade,subtitle:'寄售后不能交给茶棚，收船再取回余货',
                    rows:[...new Set([1,5,10,g.quantity(key)])].filter(n=>n>0).map(n=>({text:'交船 '+n+' 份',detail:'单价 '+d.price+' 枚',
                        act:()=>again(consign(g,key,n,trip))}))})})),
            {text:d.combo?'拼篮已购':'购拼篮 · 1 枚',detail:(bonus(g)?'生效':'需三种菜')+'  ·  每份 +'+promotion(g.data.tick),
                act:d.combo?undefined:()=>again(promote(g,trip))},
            {text:'收船账本',detail:'待取 '+d.receipts.length+' 笔',act:ledger,accent:true}
        ]
        ui.show({title:'第 '+trip+' 班 · 寄售',subtitle:'距'+(open(g.data.tick)?'离港':'开市')+' '+Math.ceil(boundary(g.data.tick)/10)+' 秒   ·   本班未结 '+d.due+' 枚',rows,live:trade})
    }
    function ledger() {
        const d=g.data.dock
        const rows:Choice[]=d.receipts.map(r=>({text:'领取第 '+r.trip+' 班',accent:true,
            detail:r.cash+' 枚 · 余 '+r.rest.reduce((n,c)=>n+c.units,0)+' 份',act:()=>{const x=claim(g,r.trip);finish(x);ledger();ui.status(x.message)}}))
        for (const x of d.deals) rows.push({text:itemName(x.item)+' × 1',detail:'成交 '+x.price+' 枚'})
        if (!rows.length) rows.push({text:'暂无记录',detail:'第三天每 10 秒一位客人'})
        const bill=balance(d)
        ui.show({title:'收船账本',subtitle:'现金 '+g.data.cash+' · 未结 '+bill.pending+' · 可领 '+bill.ready+' 枚 · 余货 '+bill.rest+' 份',rows,back:trade,live:ledger})
    }
    function tea() {
        const d=g.data.dock,trip=voyage(g.data.tick)
        const rows:Choice[]=contracts.map((k,i)=>({text:'交一份'+itemName(k),detail:d.orders[i]?'已完成':'现有 '+g.quantity(k)+' 份 · 6 枚',
            act:d.orders[i]?undefined:()=>finish(order(g,i,trip))}))
        rows.push({text:'山梨品评',detail:'纪念章 '+d.medals+' 枚',act:show})
        ui.show({title:'茶棚订单',subtitle:'第 '+trip+' 班  ·  交齐另得 4 枚，离港后换单',rows})
    }
    function reveal(fair:Fair,n=1) {
        const list=ranking(fair),count=list.length
        const rows:Choice[]=list.slice(-n).map(p=>({text:'第 '+p.rank+' 名 · '+p.name,detail:p.grams+' 克'+(p.id===3?' · 本场':'')}))
        if(n<count) rows.push(
            {text:'揭晓下一位',detail:'还有 '+(count-n)+' 位',act:()=>reveal(fair,n+1),accent:true},
            {text:'跳过揭晓',detail:'查看完整榜单',act:()=>reveal(fair,count)})
        else rows.push({text:'再看一遍',detail:'仅回放，不再发章',act:()=>reveal(fair)})
        ui.show({title:'第 '+fair.trip+' 班 · 山梨榜',subtitle:'同重并列 · 达 200 克得章 · 已有 '+g.data.dock.medals+' 枚',rows,back:show})
    }
    function show() {
        const d=g.data.dock,trip=voyage(g.data.tick)
        const rows:Choice[]=d.pears.map(p=>({text:'山梨 '+p.id+' 号',detail:p.grams+' 克',act:()=>ui.show({
            title:p.grams+' 克山梨',subtitle:'每班参评一次，达到 200 克获得纪念章',back:show,rows:[
                {text:'送评',detail:d.entry?'本班已评':'确认送出',act:d.entry?undefined:()=>{
                    const result=present(g,p.id,true,trip)
                    finish(result)
                    if (result.ok && d.lastShow) reveal(d.lastShow)
                }},
                {text:'售出',detail:'4 枚',act:()=>finish(present(g,p.id,false,trip))}
            ]})}))
        if(!rows.length) rows.push({text:'品评篮为空',detail:'去田间栽树摘梨'})
        if(d.lastShow) rows.unshift({text:'回看山梨榜',detail:'第 '+d.lastShow.trip+' 班',act:()=>reveal(d.lastShow!,4)})
        ui.show({title:'渡口品评',subtitle:'纪念章 '+d.medals+' 枚  ·  '+(d.entry?'本班 '+d.entry.grams+' 克':'本班未参评'),back:tea,rows})
    }
    function visitor() {
        ui.show({title:'赶船的挑担客',talking:true,subtitle:'“船来之前，我要去茶棚喝口热茶。”',rows:[
            {text:'问船期',detail:'每三天一班，第三天开市'},
            {text:'问行情',detail:'三种菜一起卖有加价'},
            {text:'查看茶棚',detail:'交单与品评',act:tea}
        ]})
    }
    return {trade,ledger,visitor,enter:(i:number)=>[shop,tea,works][i]()}
}
