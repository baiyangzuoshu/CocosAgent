import { gameContext } from '@cocos/runtime/web'
import { calendar, describe, items, market, setsOfTasks, type Item, type Keeper, type Report } from './player'
import { heroes, qualities, skillText, elements, combos, sets, bonuses, gearNames, affixes, relics, relicBonus, type Gear } from './roster'
import { offers } from './local-sdk'
import { towers, type Battle } from './battle'
import { maps, stageNo } from './maps'

export const titles={
    Profile:'守林人档案',Pack:'我的背包',Recruit:'花田招募',Book:'蜜林图鉴',SignIn:'七日签到',Gift:'蜂巢礼包',Guide:'守林指南',
    Shop:'蜜林集市',Heroes:'英雄小队',Smith:'松果工坊',Jobs:'任务与成就',Report:'战斗统计',Orders:'本机订单',Checkout:'本机测试 SDK',
    Hero:'英雄培养',Relics:'圣物台',Forge:'装备锻造',Gear:'装备详情',Summon:'召唤与强化',Draw:'招募结果',Energy:'体力补给'
}
export type Page=keyof typeof titles
export const img=(key:string,cls='')=>{
    const path='assets/'+key+'.png'
    return `<img class="${cls}" alt="" draggable="false" src="${gameContext?.url(path)||window.embeddedImages?.[path]||path}">`
}
export const btn=(action:string,label:string,cls='',disabled=false)=>
    `<button data-do="${action}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`
export const small=(s:string)=>'<small>'+s+'</small>'
export const note=(s:string)=>'<p>'+s+'</p>'
export const h=(s:string)=>'<h2>'+s+'</h2>'
export const pane=(s:string,cls='')=>'<div class="pane '+cls+'">'+s+'</div>'
const grid=(s:string[],cls='')=>'<div class="grid '+cls+'">'+s.join('')+'</div>'
const flag=(s:string)=>'<span class="flag">'+s+'</span>'
const fill=(n:number,max:number)=>`<div class="meter"><i style="width:${Math.min(n/max*100,100)}%"></i></div>`
const row=(key:string,title:string,desc:string,cta='')=>pane((key?img(key):'')+'<div class="flex">'+title+note(desc)+'</div>'+cta,'row')
const escapeName=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const heroImg=(i:number)=>img('hero'+i)
const star=(n:number)=>'★'.repeat(n)
const itemIcons={gold:'coin',gems:'gem',energy:'leaf',box:'chest',ticket:'gacha',wild:'blade',juice:'pot',rune:'compass',ore:'smith',nectar:'pot',xp:'quest'}
const lootIcon=(key:Item)=>'icon'+itemIcons[key]
const gearIcon=(slot:number)=>slot?'iconchain':'iconblade'
const egg=(i:number)=>['iconpot','iconchain','iconcompass'][i]
const gearTitle=(g:Gear)=>gearNames[g.set][g.slot]+' +'+g.lv
const gearBonus=(g:Gear)=>{
    const n=g.lv+g.quality
    return '攻击 +'+3.5*n+'% · '+affixes[g.affix]+' '+['攻击 +'+2.5*n+'%','攻速 +'+2.5*n+'%','射程 +'+6*n][g.affix]
}
const equipped=(k:Keeper,id:number)=>k.p.gear.filter(g=>g.owner===id)
function suit(k:Keeper,id:number){
    const list=equipped(k,id)
    return list.length===2&&list[0].set===list[1].set?flag(sets[list[0].set]+'套装 · '+bonuses[list[0].set]):'同套装穿戴两件，激活额外属性'
}
function synergy(colors:number[],all=false,preview=false){
    return combos.map(([a,b,name,desc])=>{
        const active=colors.includes(a)&&colors.includes(b)
        return active||all?pane(flag(elements[a]+' + '+elements[b])+'　'+name+(active?(preview?'　可合击':'　已激活'):'')+note(desc),active?'q0':''):''
    }).join('')
}
export function wallet(k:Keeper){
    const b=k.p.bag
    return '<div class="funds">'+(['gold','gems','energy','ticket'] as const).map(key=>'<span>'+img(lootIcon(key))+b[key]+(key==='energy'?'/20':'')+'</span>').join('')+'</div>'
}
export function profile(k:Keeper,sound:boolean){
    const p=k.p,b=p.bag
    return pane(img('hero'+p.face,'large')+h(escapeName(p.name)+' · Lv.'+k.level)+fill(b.xp%100,100)+
        note('经验 '+b.xp%100+'/100　完成战役可升级并获得招募券')+
        `<div class="line"><input id="nickname" aria-label="昵称" maxlength="6" value="${escapeName(p.name)}">${btn('rename','改名')}</div>`,'center')+
        h('更换头像')+grid(heroes.map((hero,i)=>btn('face:'+i,heroImg(i),'card q'+hero.tier+(i===p.face?' active':''),!p.heroes[i].lv)),'four')+
        grid([btn('audio','音效 · '+(sound?'开':'关'),'pale'),btn('Report','上次战报','green')],'two')+
        note('进度保存在本机浏览器。共获胜 '+(p.counts.wins||0)+' 次，累计击退 '+(p.counts.kills||0)+' 只。')
}
export function inventory(k:Keeper){
    const p=k.p,b=p.bag
    return row('iconchest','蜂巢宝箱 ×'+b.box,'必得装备、金叶、花蜜、星砂和圣印',btn('open','开宝箱','green',!b.box))+
        row('iconpot','花露饮 ×'+b.juice,'恢复 6 点体力，可超过上限',btn('drink','使用','',!b.juice))+
        grid((['nectar','wild','ore','rune','ticket','gems'] as Item[]).map(id=>pane(img(lootIcon(id))+small(items[id]+' ×'+b[id]),'center')))+
        h('英雄碎片')+grid(heroes.map((v,i)=>pane(heroImg(i)+small(v.name+' ×'+p.heroes[i].chips),'center')),'four')+
        btn('Smith','管理装备 · '+p.gear.length+' 件','full')
}
export function team(k:Keeper){
    const p=k.p
    return h('出战 '+p.party.length+' / 3　点头像撤下')+grid(p.party.map(i=>btn('toggle:'+i,heroImg(i)+small(heroes[i].name+' · 撤下'),'card q'+heroes[i].tier)))+
        synergy(p.party.map(id=>heroes[id].color),false,true)+
        btn('Recruit','招募英雄　·　剩余 '+p.bag.ticket+' 券','full')+
        h('我的英雄　'+p.heroes.filter(v=>v.lv).length+' / 8')+
        grid(heroes.map((hero,id)=>{
            const u=p.heroes[id]
            return btn('hero:'+id,heroImg(id)+hero.name+small(!u.lv?'待招募':(p.party.includes(id)?'出战 · ':'')+'Lv.'+u.lv)+small(qualities[hero.tier]+' · '+elements[hero.color]),'card q'+hero.tier+(u.lv?'':' muted'))
        }))+note('合击只在对应元素的英雄都召唤到战场后生效。')
}
export function heroInfo(k:Keeper,id:number){
    const a=heroes[id],u=k.p.heroes[id],x=k.unit(id)
    const page=pane(img('hero'+id,'large')+'<div class="flex">'+flag(qualities[a.tier]+' · '+elements[a.color])+h(a.name+' · '+a.animal)+
        (u.lv?'Lv.'+u.lv+'　'+star(u.stars):'尚未收集')+'</div>','row center q'+a.tier)+
        pane(a.skill+'　Lv.'+u.skill+note(skillText[a.color]))
    if(!u.lv)return page+btn('Recruit','去花田招募','full green')
    const active=k.p.party.includes(id)
    const train=(act:string,name:string,lv:number,max:number)=>
        row('',name+'　'+lv+' / '+max,lv<max?describe(k.price(id,act)):'已达到上限',btn('train:'+id+':'+act,name,'',lv>=max))
    return page+pane('攻击 '+x.power+'　间隔 '+x.delay.toFixed(2)+' 秒　射程 '+x.range,'center')+
        grid([btn('toggle:'+id,active?'撤下':'加入阵容',active?'pale':'green'),btn('smith:'+id,'管理装备')],'two')+
        train('level','升级',u.lv,20)+train('skill','技能',u.skill,5)+train('star','升星',u.stars,5)+
        note('持有 '+u.chips+' 枚专属碎片、'+k.p.bag.wild+' 枚万能碎片。升星需要 '+u.stars*8+' 枚，优先使用专属碎片。')+
        pane(equipped(k,id).map(g=>gearTitle(g)).join('　')+note(suit(k,id)))+
        note('升级、升星、提升技能分别增加基础伤害的 8%、24%、14%。属性在召唤或进化时更新。')
}
export function recruit(k:Keeper){
    const cost=(n:number)=>{
        const gift=Math.min(n,k.p.bag.ticket)
        return small((gift?gift+' 券 ':'')+(gift<n?(n-gift)*40+' 蜜晶':''))
    }
    return '<div class="clip">'+img('grove','scene')+'<b>传奇伙伴 · 蜂后小葵</b>'+img('hero7','mascot')+'</div>'+
        h('再招募 '+(10-k.p.pity)+' 次必得传奇')+fill(k.p.pity,10)+
        grid([btn('draw:1','招募一次'+cost(1),'pale'),btn('draw:10','招募十次'+cost(10),'green')],'two')+
        pane('每次招募优先使用 1 张招募券，不足时使用 40 蜜晶。'+note('精锐 60%　稀有 30%　传奇 10%。品质内等概率，每十次内至少获得一名传奇。抽到传奇后重新计数。重复英雄转化为 6 枚专属碎片。'))+
        btn('Heroes','查看我的英雄','full')
}
export function drawResult(rolls:{id:number,fresh:boolean}[]){
    return h('花田来信')+grid(rolls.map(({id,fresh},i)=>
        `<div class="flip" style="animation-delay:${i*.055}s">`+btn('hero:'+id,heroImg(id)+heroes[id].name+small(qualities[heroes[id].tier])+small(fresh?'新伙伴':'碎片 ×6'),'card full q'+heroes[id].tier)+'</div>'),rolls.length===10?'ten':'')+
        btn('Heroes','去组建阵容','green full')
}
export function smith(k:Keeper,id:number){
    const p=k.p,x=k.unit(id)
    return grid([btn('Forge','锻造装备','green'),btn('Relics','强化圣物')],'two')+
        h('选择穿戴者')+grid(heroes.flatMap((a,i)=>p.heroes[i].lv?[btn('owner:'+i,heroImg(i)+small(a.name),'card '+(id===i?'active green':'pale'))]:[]),'four')+
        pane(heroes[id].name+'　攻击 '+x.power+'　间隔 '+x.delay.toFixed(2)+' 秒　射程 '+x.range+note(suit(k,id)),'center')+
        grid([0,1].map(slot=>{
            const g=p.gear.find(v=>v.owner===id&&v.slot===slot)
            return g?btn('gear:'+g.id,img(gearIcon(slot))+small(gearTitle(g)),'q'+g.quality):pane(img(gearIcon(slot))+small(slot?'饰品 · 待穿戴':'武器 · 待穿戴'),'center muted')
        }),'two')+h('全部装备　'+p.gear.length)+
        p.gear.map(g=>row(gearIcon(g.slot),gearTitle(g)+' · '+qualities[g.quality],sets[g.set]+' / '+affixes[g.affix]+' / '+(g.owner<0?'闲置':heroes[g.owner].name),btn('gear:'+g.id,'查看','q'+g.quality))).join('')+
        note('穿戴装备会替换同一位置的旧装备。更换穿戴者前请先卸下。')
}
export function gearDetail(k:Keeper,g:Gear,id:number,confirm:boolean){
    const cost=g.lv<6?'星砂 ×'+3*g.lv+'　金叶 ×'+50*g.lv:'已满级'
    return pane(img(gearIcon(g.slot),'large')+h(gearTitle(g))+
        flag(qualities[g.quality]+' · '+(g.slot?'饰品':'武器'))+h(gearBonus(g))+note(sets[g.set]+'套装 · 两件 '+bonuses[g.set]),'center q'+g.quality)+
        pane('星砂 ×'+k.p.bag.ore+'　·　'+(g.owner===-1?'未穿戴':heroes[g.owner].name+' 已穿戴'))+
        (g.owner<0?btn('wear','给 '+heroes[id].name+' 穿戴','full green'):btn('remove','卸下装备','full pale'))+
        btn('temper','强化　'+cost,'full',g.lv===6)+
        (g.owner===-1?btn(confirm?'break':'checkBreak',(confirm?'再次点击确认分解':'分解')+'　获得星砂 ×'+(5+g.quality*2+g.lv),'full red'):'')+
        note('品质越高，攻击与随机词条加成越大。分解后装备消失。')
}
export function forge(k:Keeper){
    return pane('星砂 ×'+k.p.bag.ore+note('每次消耗 15 星砂、120 金叶。选择图纸，随机获得品质与附加词条。'))+
        sets.map((set,i)=>h(set+'套装 · '+bonuses[i])+grid(gearNames[i].map((name,j)=>btn('forge:'+i+':'+j,img(gearIcon(j))+small('锻造 '+name),'pale')),'two')).join('')
}
export function relicPage(k:Keeper){
    return pane('圣印 ×'+k.p.bag.rune+note('圣物对所有英雄生效，每级加成可叠加，最高 8 级。'))+
        relics.map((name,id)=>{
            const lv=k.p.relic[id]
            return pane('<div class="row">'+img(egg(id))+'<div class="flex">'+name+'　Lv.'+lv+note('每级 '+relicBonus[id])+fill(lv,8)+'</div></div>'+
                btn('relic:'+id,lv>=8?'已满级':(lv?'升级':'激活')+'　圣印 ×'+(4+lv*2)+'　金叶 ×'+(100+lv*30),'full',lv>=8))
        }).join('')
}
export function shop(k:Keeper){
    return btn('Gift','免费礼包 · 本机模拟广告与支付','green full')+
        grid(market.map((it,i)=>{
            const spare=it.limit-k.p.day.bought[i]
            return pane(img(lootIcon(Object.keys(it.goods)[0] as Item))+h(describe(it.goods))+note('今日剩余 '+spare+' / '+it.limit)+
                btn('buy:'+i,spare?describe(it.price):'已售罄','full',!spare),'center')
        }),'two')+note('本机时间每天 0 点补货。金叶由通关、签到和任务获得。')
}
export function energy(k:Keeper){
    const b=k.p.bag
    return pane(img('iconleaf','large')+h('体力 '+b.energy+' / 20')+fill(b.energy,20)+'<div id="refill"></div>'+
        note('每关首次迎战消耗 2 点，首胜返还 2 点。重开会重新消耗，演练免费。'),'center')+
        btn('drink','使用花露饮 ×1　恢复 6 点（持有 '+b.juice+'）','full green',!b.juice)+
        btn('Shop','去商店购买','full')+btn('Gift','去领花田补给','full pale')
}
export function jobs(k:Keeper){
    return [false,true].map(long=>h(long?'成长成就':'每日任务 · 零点刷新')+
        setsOfTasks.map((t,i)=>{
            if(!!t.long!==long)return ''
            const {value,need,claimed}=k.task(i)
            return row('',t.label+'　'+Math.min(value,need)+' / '+need,fill(value,need)+describe(t.prize),
                btn('claim:'+i,claimed?'已领取':value<need?'进行中':'领取','green',claimed||value<need))
        }).join('')).join('')
}
export function signIn(k:Keeper){
    const p=k.p,current=(p.signedDays+(p.day.signed?6:0))%7
    return h('累计签到 '+p.signedDays+' 天')+note('每个自然日可签到一次，集满七天后重新开始。')+
        grid(calendar.map((prize,i)=>pane('第 '+(i+1)+' 天<br>'+img(lootIcon(Object.keys(prize)[0] as Item))+small(describe(prize).replace('　',i===6?'　':'<br>'))+
            (i<current||i===current&&p.day.signed?flag('已领'):i===current?flag('今天'):''),'center '+(i===current?'q0':''))),'week')+
        btn('sign',p.day.signed?'今天已签到':'领取今日奖励','green full',p.day.signed)
}
export function gifts(k:Keeper){
    const day=k.p.day
    return pane('本机测试 SDK'+note('离线模拟广告与支付，所有礼包均不扣款。'),'center')+
        row('icongift','每日免费礼包','金叶 ×80　花露饮 ×1',btn('free',day.gift?'已领取':'免费领取','green',day.gift))+
        offers.map((o,i)=>row(i===0?'iconleaf':'iconchest',o.title,describe(o.items),
            btn('order:'+i,i?'模拟 ¥'+o.amount:'看 5 秒'+small('剩余 '+(3-day.ads)+' 次'),i?'':'green',!i&&day.ads>=3))).join('')+
        btn('Orders','订单记录','full pale')
}
export function checkout(k:Keeper){
    const order=k.p.orders[0],o=offers.find(v=>v.sku===order.sku)!
    return h((o.amount?'模拟支付':'本机模拟广告')+' · 不扣款')+
        (!o.amount?'<div class="clip ad">'+img('grove','scene')+'<b>花田补给 · 领取花蜜能量</b>'+img('hero7','mascot')+fill(0,5)+'</div>':'')+
        pane((o.amount?img('icongift','large'):'')+h(o.title+(o.amount?'　¥'+o.amount:''))+describe(o.items)+note('本机订单 #'+order.serial+'　无实际交易'),'center')+
        btn('paid',o.amount?'确认模拟支付 · 不扣款':'请观看 5 秒','full green',!o.amount)+
        grid([btn('cancelled','取消','pale'),btn('failed','模拟失败','red')],'two')
}
export function orders(k:Keeper){
    return note('仅保留最近 30 条本机记录，刷新将取消未完成的交易。')+
        (k.p.orders.map(o=>{
            const it=offers.find(v=>v.sku===o.sku)
            const status={paid:'已发奖',cancelled:'已取消',failed:'失败',pending:'待处理'}[o.status]
            return row(it?.type==='video'?'iconleaf':'icongift','#'+o.serial+'　'+(it?.title||'未知')+'　'+status,escapeName(o.day)+'　'+(it?.amount?'模拟 ¥'+it.amount:'本机广告')+(it&&o.status==='paid'?'<br>'+describe(it.items):''))
        }).join('')||pane('还没有本机订单','center'))
}
export function guide(k:Keeper){
    const intro=[
        ['整装出发','点击大厅「开始守护」进入战役。遇到困难可点关卡名进入选关，未解锁的关卡可免费演练。'],
        ['选择塔位','点击路边的 ＋，再点下方芽弹塔完成建造。点已建的塔可以升级或出售。'],
        ['召唤英雄','点击右上方「召唤」，选择英雄助战。同一英雄再次召唤会合成进化。'],
        ['迎击虫群','点击「迎战」放出虫群。战斗中再次点击可释放全屏闪电。击败最后一波的首领后回大厅领取任务奖励。']
    ]
    return intro.map(([name,tip],i)=>row(['iconvillage','tower0','hero0','bolt'][i],(i+1)+' · '+name+(i===k.p.tutorial?'　'+flag('当前'):''),tip)).join('')+
        btn('tutorial','从头跟随指引','full green')+btn('skip','跳过指引','full pale')+
        note('首次通关会返还体力。多余的装备可在工坊分解，招募到重复英雄时会获得专属碎片。')
}
export function book(k:Keeper){
    const insects=['瓢虫','飞虫','厚壳甲虫','蜂蜜大盗','石甲虫','疾风蛾','萤灯虫']
    const about=['成群行动，适合范围伤害。','移动迅速，可用冰晶塔减速。','生命高，升级速射塔持续攻击。','首领抵抗控制，突破会直接失守。','护甲减半速射伤害，火系命中破甲。','每隔一段时间冲刺，减速可压制。','每 3 秒治疗周围受伤的普通虫群。']
    return h('英雄 · '+k.p.heroes.filter(x=>x.lv).length+' / 8')+
        grid(heroes.map((v,i)=>btn('hero:'+i,heroImg(i)+small(v.animal)+small(v.skill),'card q'+v.tier)),'four')+
        h('元素合击')+synergy([],true)+h('防御塔')+
        towers.map((t,i)=>row('tower'+i,t.name+' · '+t.kind,'基础伤害 '+t.power+'　射程 '+t.range+'　建造 '+t.cost)).join('')+
        h('虫群')+insects.map((name,i)=>row('bug'+i,name,about[i])).join('')
}
export function report(r?:Report,live=false){
    if(!r)return pane('战役结算后会记录最近一场战报。','center')
    const summary=Object.entries(r.damage).sort((a,b)=>b[1]-a[1])
    const total=summary.reduce((s,[,n])=>s+n,0)
    return pane(h(stageNo(r.level)+'　'+maps[r.level].title+' · '+(live?'进行中':r.won?'守护成功':'失守'))+
        flag('蜂屋 '+r.hp+'/10')+'　'+flag('击退 '+r.kills)+'　'+flag('战斗 '+r.time+' 秒')+
        note('召唤 '+r.summons+' 次 · 合成 '+r.merges+' 次　'+star(r.stars)),'center')+
        (r.loot?pane('本次收获'+note(escapeName(r.loot))):'')+h('有效伤害　'+total)+
        summary.map(([key,n])=>{
            const hero=heroes.findIndex(x=>x.name===key)
            return row(key==='闪电'?'bolt':hero>=0?'hero'+hero:'tower'+Math.max(0,towers.findIndex(v=>v.name===key)),escapeName(key)+'　'+n+'　'+Math.round(100*n/total)+'%',fill(n,total))
        }).join('')
}
export function autoPad(b:Battle,pick:number){
    const idle=(i:number)=>!b.guards.some(g=>g.pad===i)
    if(pick>=0&&idle(pick))return pick
    const built=b.slots.findIndex((v,i)=>v&&idle(i))
    return built>=0?built:b.slots.findIndex((_,i)=>idle(i))
}
export function summon(k:Keeper,b:Battle,pick:number){
    const colors=b.guards.map(g=>g.unit.color),spot=autoPad(b,pick)
    const ids=[...new Set([...b.guards.map(g=>g.unit.id),...k.p.party])]
    return pane('花粉 ×'+b.pollen+'　·　每波 +2，操作消耗 2'+note('重复召唤原位合成，每阶增加 65% 基础伤害。'+(b.guards.length>=3?'场上英雄已满。':spot===pick?'将放在选中的地块。':'自动选择空位，也可以先在战场点选地块。')))+
        ids.map(id=>{
            const hero=heroes[id],g=b.guards.find(v=>v.unit.id===id)
            return row('hero'+id,hero.name+' · '+hero.skill+(g?' '+star(g.rank):''),skillText[hero.color],
                btn('summon:'+id,g?g.rank===3?'满阶':'合成进化':'召唤','green',b.pollen<2||(!g&&b.guards.length>=3)||g?.rank===3))
        }).join('')+h('本关英雄强化')+
        grid(['伤害 +16%','攻速 +13%','射程 +24'].map((text,i)=>btn('boost:'+i,text+small('Lv.'+b.boosts[i]+' / 3'),'card',b.boosts[i]>=3||b.pollen<2)))+
        btn('close','返回战场','full green')+h('合击效果')+synergy(colors,true)
}
