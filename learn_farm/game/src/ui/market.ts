import { itemName, items, soldHere } from '../content/items'
import { recovery } from '../trade/wharf'
import { amount, capacity, lookup } from '../bag/stacks'
import { cellName } from '../farm/field'
import { phase, remaining } from '../farm/crops'
import { quote, type Deal } from '../trade/checkout'
import type { Game, Result } from '../app/game'
import type { Choice, Hud } from './hud'

export function market(game:Game,ui:Hud,finish:(r:Result)=>void,preview:()=>void,canPlace:()=>boolean,pin:()=>void) {
    function bag() {
        const b=game.data.bag
        const rows:Choice[]=b.slots.map(s=>{
            const quick=b.quick.indexOf(s.id)
            return {text:itemName(s.item)+' × '+s.count,icon:items[s.item].crop?.product??(items[s.item].icon?s.item:undefined),detail:(quick>=0?'快捷 '+(quick+1)+'  ':'')+
                (b.equipped===s.id?'正在装备':items[s.item].crop?'选择种子':'查看'),
                accent:s.id===b.equipped,act:()=>stack(s.id)}
        })
        if (!rows.length) rows.push({text:'暂时空空',detail:'去田里收获，或去菜社'})
        rows.push({text:'前往菜社',detail:'购买种子 · 出售收成',act:()=>shop()})
        ui.show({title:'随身背包',subtitle:'已用 '+b.slots.length+' / '+capacity+' 格    ·    数字键 1–4 选择快捷栏物品',rows})
    }
    function stack(id:number) {
        const s=lookup(game.data.bag,id)
        if (!s) { bag(); return }
        const item=items[s.item],rows:Choice[]=[]
        if (item.crop) rows.push({text:'装备种子',detail:'选择耕地后点播种',accent:true,act:()=>finish(game.stock('equip',id))})
        if (canPlace() && s.item==='pond') rows.push({text:'放到田间',detail:'先预览 2 × 2 格',accent:true,act:preview})
        if (item.sell) rows.push({text:'卖到菜社',detail:'每份 '+item.sell+' 枚',accent:true,act:()=>checkout('sell',s.item,1)})
        if (s.count>=2) rows.push({text:'拆出一半',detail:'新一叠 '+Math.floor(s.count/2)+' 份',act:()=>finish(game.stock('split',id))})
        if (game.data.bag.slots.some(t=>t.item===s.item && t!==s))
            rows.push({text:'合并同类',detail:'同时更新快捷栏',act:()=>finish(game.stock('merge',id))})
        rows.push({text:'同类合计',detail:game.quantity(s.item)+' 份'})
        ui.show({title:item.name+' × '+s.count,subtitle:'物品编号 '+id+'   ·   点击下方操作',back:bag,rows})
    }
    function shop(message='') {
        const s=game.data
        const rows:Choice[]=[]
        for (const key of Object.keys(items)) {
            const n=amount(s.bag,key)
            if (items[key].sell && n) rows.push({text:'出售'+itemName(key),icon:items[key].icon?key:undefined,detail:n+' 份  ·  每份 '+items[key].sell+' 枚',
                accent:true,act:()=>checkout('sell',key,1)})
        }
        for (const key of soldHere()) {
            if ((items[key].unlock??0)>s.sales) {
                rows.push({text:itemName(key),detail:'累计卖到 '+items[key].unlock+' 枚解锁'})
                continue
            }
            const price=items[key].buy!
            rows.push({text:'购买'+itemName(key),icon:items[key].crop?.product,detail:price+' 枚  ·  持有 '+amount(s.bag,key),
                act:()=>checkout('buy',key,1)})
        }
        rows.push({text:'打开背包',detail:'选择种子和设施',act:bag})
        if (game.quantity('pond')) rows.push({text:'回售闲置水池',detail:'4 枚 · 不计销售',act:()=>finish(recovery(game,true))})
        rows.push({text:'申请救济种',detail:'无可用资源 · 每班一次',act:()=>finish(recovery(game))})
        ui.show({title:'溪谷菜社',subtitle:message || '可用 '+s.cash+' 枚    ·    累计销售 '+s.sales+' 枚',rows})
    }
    function checkout(kind:Deal,key:string,request:number) {
        const q=quote(game.data,kind,key,request)
        const change=(n:number)=>()=>checkout(kind,key,Math.max(1,n))
        const buy=kind==='buy'
        const rows:Choice[]=[
            {text:buy?'购买数量':'出售数量',detail:q.units+' 份  ×  '+q.price+' 枚'},
            {text:'减少一份',detail:'− 1',act:q.units>1 ? change(q.units-1):undefined},
            {text:'增加一份',detail:'+ 1',act:q.units<q.max ? change(q.units+1):undefined},
            {text:buy?'增加十份':'出售一半',detail:buy?'+ 10':'向下取整为 '+Math.floor(q.max/2),
                act:buy ? (q.units<q.max?change(q.units+10):undefined) : (q.max>=2?change(Math.floor(q.max/2)):undefined)},
            {text:buy?'买到上限':'出售全部',detail:'最多 '+q.max+' 份',act:q.max?change(q.max):undefined},
            {text:q.units?'确认'+(buy?'购买':'出售'):'暂不能成交',detail:q.units?(buy?'支出 ':'收入 ')+q.total+' 枚':'余额、容量或货物不足',
                accent:q.units>0,act:q.units?()=>{
                    const r=game.trade(q)
                    finish(r)
                    shop(r.message+'  ·  余额 '+game.data.cash+' 枚')
                }:undefined}
        ]
        ui.show({title:(buy?'买入 · ':'卖出 · ')+itemName(key),
            subtitle:'余额 '+game.data.cash+' 枚    ·    '+q.reason+' '+q.max+' 份'+(q.units<request?'（已限制）':''),
            rows,back:()=>shop()})
    }
    function details() {
        const p=game.plant
        if (!p) {
            ui.show({title:'蓄水池',subtitle:'占用 2 × 2 格  ·  地类保留',rows:[
                {text:'收回设施',detail:'原样放入背包',act:()=>finish(game.reclaim())}
            ]})
            return
        }
        const spec=items[p.seed].crop!
        const rack=game.data.land.racks.includes(game.selected)
        ui.show({title:cellName(game.selected)+' · '+itemName(spec.product),live:()=>game.plant===p?details():ui.close(),subtitle:spec.repeat?
            (rack?'已搭架 · 采后 4 秒再结果':'无架也能采 · 采后 5 秒再结果'):'整株收获，保留耕地',rows:[
            {text:'锁定田间详情',detail:'水 '+game.bed.water+' · 健康 '+game.bed.health,act:pin},
            {text:'当前阶段',detail:game.alive?phase(p):'枯萎'},
            {text:'生长进度',detail:Math.floor(p.age/spec.growth*100)+' %'},
            {text:'距离采收',detail:!game.alive?'已枯萎':!remaining(p)?'可以采收':!game.bed.water?(p.age?'缺水停长':'干种休眠'):Math.ceil(remaining(p)/10)+' 秒'},
            {text:'本株采摘',detail:p.picked+' 次'},
            {text:'柜台单价',detail:items[spec.product].sell+' 枚'}
        ]})
    }
    return {shop,bag,stack,details}
}
