import { groups, kinds } from './army'
import type { Officer, Unit, Save } from './army'
import { Campaign } from './campaign'
import { UI } from './ui'
import { gold, cream, jade } from './layout'
import { gameStorage } from '@cocos/runtime/web'

const prefix='ccz.ios.web.1.'
type Archive = {s:Save,time:string,start?:Save}
export function saveGame(g:Campaign,slot=0,start?:Save) {
    if (g.s.practice) return false
    try {
        gameStorage().setItem(prefix+slot,JSON.stringify({s:g.s,
            start:g.s.field && start?.at===g.s.at ? start : undefined,
            time:new Date().toLocaleString('zh-CN',{hour12:false})}))
        return true
    } catch { return false }
}
function loadGame(slot:number): Archive|undefined {
    try {
        const data=JSON.parse(gameStorage().getItem(prefix+slot)||'null')
        if (data?.s?.version===1 && Array.isArray(data.s.queue) && data.s.roster && data.s.at>=0 && data.s.at<=58) return data
    } catch {}
}

export class Council {
    constructor(readonly ui:UI, readonly g:Campaign,readonly back:()=>void,readonly begin:(start?:Save)=>void,
        readonly checkpoint:()=>Save|undefined) {}
    private pager(n:cc.Node,page:number,total:number,y:number,change:(page:number)=>void,x=0) {
        const ui=this.ui
        if (total<=1) return
        ui.button('Prev','上一页',x-116,y,96,44,()=>change(page-1),n,page>0?0:3)
        ui.text('Page',(page+1)+' / '+total,x,y,19,cream,n)
        ui.button('Next','下一页',x+116,y,96,44,()=>change(page+1),n,page+1<total?0:3)
    }
    archive(save:boolean) {
        const {ui,g,back}=this
        const body=ui.modal(save?'保存进度':'读取进度',back,734,536)
        const info=ui.text('Info',save?'请选择手动存档位置':'请选择要继续的进度',0,-233,18,gold,body)
        for (let slot=0;slot<4;slot++) {
            const record=loadGame(slot)
            const s=record?.s
            const row=ui.panel(0,141-slot*103,666,92,body,'#33251d','#795635','Slot'+slot)
            ui.image(g.face(0),-285,0,56,70,row)
            ui.text('Slot',slot?'存档 '+slot:'自动',-200,0,21,gold,row)
            if (s) {
                const tag=s.field ? '第 '+s.field.round+' 回合' : s.phase==='camp'?'军议':'剧情'
                ui.text('Chapter',(s.field?.name || s.event || s.chapter || '序章')+'　'+tag,-135,17,21,cream,row,0,'left')
                ui.text('Time',record!.time+'　金 '+s.money,-135,-17,16,'#d4b992',row,0,'left')
            } else ui.text('Empty','尚无记录',-65,0,20,'#afa38e',row)
            const ok=save ? slot!==0 : !!record
            ui.button('Action',save?'保存':'读取',251,0,116,50,()=>{
                if (save) {
                    if (record) {
                        const n=ui.modal('覆盖存档 '+slot+' 的进度？',()=>this.archive(true),536,205)
                        ui.button('Confirm','确定覆盖',0,-26,200,56,()=>{
                            if (saveGame(g,slot,this.checkpoint())) this.archive(false)
                            else {this.archive(true); this.warn()}
                        },n,1)
                    } else if (saveGame(g,slot,this.checkpoint())) {
                        info.getComponent(cc.Label)!.string='已保存'
                        this.archive(false)
                    } else this.warn()
                } else {
                    g.s=record!.s
                    this.begin(record!.start)
                }
            },row,ok?2:3)
        }
    }
    warn() {
        this.ui.text('SaveError','无法写入，请检查浏览器存储权限。',0,-288,19,gold,this.ui.overlay)
    }
    practice(page=0) {
        const {g,ui}=this
        const n=ui.modal('战役演练',this.back,870,572)
        ui.text('Desc','独立演练队伍　·　不写入主线与存档',0,191,19,'#d5bda1',n)
        g.db.S.slice(page*15,page*15+15).forEach((b,i)=>{
            const id=page*15+i
            ui.button('Battle'+id,String(id+1).padStart(2,'0')+'　'+b.PreSetting[0].PlaceName,(i%3-1)*270,130-Math.floor(i/3)*75,254,61,()=>{
                g.practice(id)
                this.begin()
            },n,0,19)
        })
        this.pager(n,page,Math.ceil(g.db.S.length/15),-242,p=>this.practice(p))
    }
    formation(page=0) {
        const {g,ui}=this, s=g.s
        const ids=[...new Set([...s.forced,...s.roster])]
        const n=ui.modal('出战部署　'+s.selected.length+' / '+s.max,this.back,902,590)
        const name=g.stage.PreSetting[0].PlaceName
        ui.text('BattleName',name,0,199,23,gold,n)
        ids.slice(page*15,page*15+15).forEach((id,i)=>{
            const u=g.officer(id),selected=s.selected.indexOf(id),required=s.forced.includes(id)
            const lock=s.banned.includes(id)
            const row=ui.panel((i%5-2)*172,119-Math.floor(i/5)*120,162,111,n,
                selected>=0?'#1f4337':'#372921',required?'#fac467':selected>=0?'#66b897':'#765937','Hero'+id)
            ui.image(g.face(id),-37,15,58,73,row)
            ui.text('Name',g.name(id),32,29,18,cream,row)
            ui.text('Level','Lv.'+u.lv,32,1,17,gold,row)
            ui.text('Status',lock?'不可出战':required?'必出  '+(selected+1):selected>=0?'出战  '+(selected+1):g.team(u).Name,
                0,-37,18,selected>=0?jade:'#cfae84',row)
            if (!lock && !required) ui.bind(row,()=>{g.toggle(id); this.formation(page)})
        })
        ui.button('Fill','补齐队伍',-323,-243,172,54,()=>{g.fill();this.formation(page)},n)
        this.pager(n,page,Math.ceil(ids.length/15),-244,p=>this.formation(p))
        const march=ui.image(s.selected.length?'WarStartOff':'WarStartDisable',343,-235,106,99,n,'March')
        if (s.selected.length) ui.bind(march,()=>{g.march(); this.begin()})
    }
    troops(page=0) {
        const {ui,g}=this,s=g.s
        const n=ui.modal('武将整备',this.back,870,574)
        s.roster.slice(page*12,page*12+12).forEach((id,i)=>{
            const u=g.officer(id)
            const row=ui.panel((i%3-1)*268,159-Math.floor(i/3)*104,255,93,n,'#33251d','#936e42','Officer'+id)
            ui.image(g.face(id),-81,0,60,75,row)
            ui.text('Name',g.name(id)+'  Lv.'+u.lv,36,15,20,gold,row)
            ui.text('Team',g.team(u).Name,36,-16,18,cream,row)
            ui.bind(row,()=>this.details(u,()=>this.troops(page),true))
        })
        this.pager(n,page,Math.ceil(s.roster.length/12),-246,p=>this.troops(p))
    }
    details(u:Officer,close:()=>void,canEdit=false,story=false) {
        const {ui,g}=this
        const n=ui.modal(g.name(u.id)+'　'+g.team(u).Name+'　Lv.'+u.lv,close,840,544)
        ui.image(g.face(u.id),-307,102,126,158,n)
        const b=u as Unit
        ui.text('Life','体力  '+(b.hp??g.hp(u))+' / '+g.hp(u)+'　　策略  '+(b.mp??g.mp(u))+' / '+g.mp(u)+'　　经验  '+u.exp,68,158,21,jade,n)
        for (let i=0;i<5;i++) {
            const x=-148+i*110
            ui.text('Attr'+i,['攻击','防御','精神','爆发','士气'][i],x,99,20,gold,n)
            ui.text('Stat'+i,String(g.strength(u,i)),x,57,26,cream,n)
        }
        for (let k=1;k<=3;k++) {
            const item=g.item(k,u.equip[k])
            const row=ui.panel((k-2)*261,-41,246,86,n,'#35281e','#987448','Gear'+k)
            if (item) ui.image('Item'+item.NumIcon,-77,0,58,58,row)
            ui.text('Type',kinds[k]+(k!==3 && item?'  Lv.'+u.gearLv[k]:''),28,17,17,gold,row)
            if (k!==3 && item) ui.bar(row,28,-34,134,5,u.gearLv[k]>=(item.Price<0?9:3)?1:u.gearExp[k]/100,'#d7ad60')
            ui.text('Item',item?.Name || '未装备',28,-14,20,cream,row)
            ui.bind(row,()=>{
                if (canEdit) this.equipment(u,k,close)
                else {
                    const box=ui.modal(item?.Name||kinds[k],()=>this.details(u,close),590,290)
                    ui.text('Info',item?.Dspt||'未装备',0,-24,22,cream,box,500)
                }
            })
        }
        const t=story ? g.hero(u.id).Dspt : '移动力  '+g.team(u).Move+'　　'+(g.spells(u).map(x=>x.Name).join('、') || '尚未习得策略')
        ui.text('Legend',t,0,-148,18,cream,n,738,'left')
        ui.button('Legend',story?'查看策略':'武将列传',canEdit?-131:0,-232,207,45,()=>this.details(u,close,canEdit,!story),n)
        if (canEdit) ui.button('Consume','使用道具',131,-232,207,45,()=>this.equipment(u,0,close),n,2)
    }
    equipment(u:Officer,k:number,close:()=>void,page=0) {
        const {ui,g}=this
        const ids=Object.keys(g.db.ItemData[k]).map(Number).filter(i=>g.stock(k,i) && (k ? g.canWear(u,k,i) : g.item(0,i).NumEffect>=7))
        if (k && u.equip[k]>=0) ids.unshift(-1)
        const back=()=>this.details(u,close,true)
        const n=ui.modal(g.name(u.id)+'　'+kinds[k],back,855,555)
        if (!ids.length) ui.text('None','仓库中没有可用的'+kinds[k],0,0,22,cream,n)
        ids.slice(page*4,page*4+4).forEach((id,i)=>{
            const y=154-i*105, it=g.item(k,id===-1?u.equip[k]:id)
            ui.image('Item'+it.NumIcon,-348,y,62,62,n)
            ui.text('Name',it.Name+(id>=0?' ×'+g.stock(k,id):'  已装备'),-289,y+24,20,gold,n,0,'left')
            ui.text('Info',it.Dspt,-21,y-15,16,cream,n,534,'left')
            ui.button('Wear'+id,k ? id<0?'卸下':'装备':'使用',333,y,116,48,()=>{
                const ok=k?g.equip(u,k,id):g.use(u,id)
                if (ok) back()
                else this.ui.text('Error','当前无法使用',0,-225,20,gold,n)
            },n,2)
        })
        this.pager(n,page,Math.ceil(ids.length/4),-235,p=>this.equipment(u,k,close,p))
    }

    shop(k=0,buy=true,page=0,notice='') {
        const {ui,g}=this
        const ids=buy?g.shop(k):Object.keys(g.db.ItemData[k]).map(Number).filter(id=>g.stock(k,id)>0 && g.item(k,id).Price>0)
        const n=ui.modal('军需商店　　金 '+g.s.money,this.back,871,568)
        kinds.forEach((caption,i)=>ui.button('Kind'+i,caption,-333+i*135,181,125,46,()=>this.shop(i,buy),n,i===k?2:0))
        ui.button('Mode',buy?'切换至卖出':'切换至买入',279,181,201,46,()=>this.shop(k,!buy),n,1)
        if (!ids.length) ui.text('None',buy?'暂无此类商品':'暂无可出售的物品',0,-10,22,cream,n)
        ids.slice(page*4,page*4+4).forEach((id,i)=>{
            const item=g.item(k,id),y=102-i*90,price=item.Price
            const row=ui.panel(0,y,813,83,n,'#36281e','#7e5c34','Stock'+id)
            ui.image('Item'+item.NumIcon,-352,0,56,56,row)
            ui.text('Name',item.Name+'　　　'+price+' 金　　持有 '+g.stock(k,id),-300,17,20,gold,row,0,'left')
            ui.text('Detail',item.Dspt.length>30?item.Dspt.slice(0,29)+'…':item.Dspt,-300,-16,17,cream,row,0,'left')
            ui.button('Trade',buy?'买入':'卖出',315,0,129,48,()=>{
                const ok=g.trade(k,id,buy)
                const text=ok?(buy?'已买入 ':'已卖出 ')+item.Name:'金钱不足'
                this.shop(k,buy,!buy && !g.stock(k,id)?0:page,text)
            },row,2)
        })
        this.pager(n,page,Math.ceil(ids.length/4),-242,p=>this.shop(k,buy,p),-182)
        if (notice) ui.text('Notice',notice,182,-241,20,jade,n)
    }
}
