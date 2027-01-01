import { createResources, startViewGame, gameStorage, gameContext } from '@cocos/runtime/web'
import { Battle, bossWave, cost, stats, tactics, towers, type Save } from './battle'
import { chapters, chapterOf, maps, perChapter, stageNo, unlocked } from './maps'
import { restore, storage } from './progress'
import { atlasKeys, Scenery, showChapter } from './campaign'
import { Keeper } from './player'
import { heroes } from './roster'
import { Lodge } from './lodge'
import type { Page } from './panels'
import { Forest, portals, tabs } from './view'
import { fitForest } from './viewport'
import { Painter, child, label, move, paint, picture, type Frames } from './painter'
import { Sound } from './sound'

const resources=createResources({views:{Forest}})
const sound=new Sound()
let raw:string|null=null
try{raw=gameStorage().getItem(storage)}catch{}
const profile=restore(raw)
const stars:number[]=profile.stars
const keeper=new Keeper(profile.player,Date.now(),stars.filter(Boolean).length)
sound.enabled=profile.sound
let checkpoint:Save|undefined=profile.checkpoint
const next=!checkpoint&&keeper.p.last?.won&&keeper.p.last.level===profile.level&&stars[profile.level]&&profile.level+1<maps.length
let battle=new Battle(next?profile.level+1:profile.level,checkpoint)
let campaign:Battle|undefined
const speeds=[1,2,3,6,12]
let picked=-1,card=-1,speed=1
type Screen='home'|'game'|'pause'|'levels'|'result'|'help'|'restart'|'travel'|'practice'|'error'
const entry=Number(new URLSearchParams(location.search).get('campaign'))
const showBook=Number.isInteger(entry)&&entry>=1&&entry<=chapters.length
let page=showBook?entry-1:chapterOf(battle.level)
let screen:Screen=showBook?'levels':'home'
let previous:Screen='game'
let target=0
let message='',life=0,tip=0
const frames:Frames=new Map()

function saveDraft(){
    gameStorage().setItem(storage,JSON.stringify({stars,player:keeper.p,sound:sound.enabled,level:(campaign??battle).level,checkpoint}))
}
if(gameContext?.checkpoint){
    const slot=gameContext.checkpoint
    gameContext.lifecycle({exit(){
        saveDraft()
        if(checkpoint)slot.save('campaign-'+checkpoint.level,{level:checkpoint.level})
        else slot.clear()
    }})
}
function save(){
    try{saveDraft()}
    catch{message='本机无法保存进度';life=2}
}
function remember(){
    if(!campaign&&battle.phase==='ready'){checkpoint=battle.snapshot();save()}
}
function snapshot(){
    return {level:battle.level+1,practice:!!campaign,chapter:page+1,phase:battle.phase,screen,gold:battle.gold,lives:battle.lives,
        wave:battle.wave,kills:battle.kills,speed,selected:picked,card,count:battle.slots.filter(Boolean).length}
}

async function setup(root:cc.Node){
    await resources.preload()
    const keys=['builtin/white','range','spark','pad','base','card','action','jade','blue','red','bolt','play','shade',
        ...atlasKeys,...heroes.map((_,id)=>'hero'+id),'bug3','bug4','bug5','bug6','cross','wide','row',...[0,1,2].flatMap(i=>['tower'+i,'bug'+i,'shot'+i,'field'+i])]
    await Promise.all(keys.map(async k=>frames.set(k,await resources.asset(k,cc.SpriteFrame))))
    if(gameContext?.platform)fitForest(root,gameContext)
    const painter=new Painter(root,frames)
    let bank=0
    const node=(id:string)=>child(root,id)
    const set=(n:cc.Node,id:string,s:string)=>{const l=label(n,id);if(l.string!==s)l.string=s}
    const pic=(n:cc.Node,k:string)=>picture(n,k,frames)
    const modal=node('Overlay'),ready=node('Ready')
    const book=node('Atlas'),transit=node('Transit')
    const scenery=new Scenery(node('Field'),frames)
    await scenery.show(battle.level)
    const pos=(i:number)=>battle.map.pads[i]
    const medals=child(modal,'Medals')
    const options=[0,1,2,3].map(i=>child(child(modal,'Options'),'Option'+i))
    const pad=(i:number)=>child(node('Plots'),'Pad'+i)
    const button=(i:number)=>child(node('Cards'),'Card'+i)
    const clear=()=>{picked=card=-1;life=0}
    const feedback=(s:string)=>{message=s;life=1.8}
    const on=(n:cc.Node,fn:()=>void)=>n.on('click',()=>{
        if(transit.active||lodge.active)return
        sound.unlock();sound.pop('tap')
        fn()
        sync()
    })
    const grove=node('Grove'),p=keeper.p
    const member=(i:number)=>child(child(grove,'Party'),'Member'+i)
    const portalsNode=child(grove,'Portals'),tabsNode=child(grove,'Tabs')
    const wallet=(i:number)=>child(child(grove,'Wallet'),'Fund'+i)
    const lodge=new Lodge({
        keeper,sound,battle:()=>battle,picked:()=>picked,practice:()=>!!campaign,reportLive:()=>screen==='pause'||!!campaign,
        update(changed){
            if(changed){
                if(!campaign&&battle.phase==='ready')checkpoint=battle.snapshot()
                painter.draw(battle,0)
            }
            if(!campaign)save()
            sync()
        }
    })
    const returning=()=>battle.phase==='won'&&battle.level+1<maps.length?battle.level+1:battle.level
    function showHome(){
        const avatar=child(grove,'Profile'),level=returning()
        pic(child(child(avatar,'Frame'),'Face'),'hero'+p.face)
        set(avatar,'Level','Lv.'+keeper.level+' · '+p.bag.xp%100+'%')
        set(avatar,'Name',Array.from(p.name).length>5?Array.from(p.name).slice(0,4).join('')+'…':p.name)
        const amount=(n:number)=>n>=100000?Math.floor(n/1000)+'k':String(n)
        ;[amount(p.bag.gold),amount(p.bag.gems),amount(p.bag.energy)+'/20'].forEach((v,i)=>set(wallet(i),'Total',v))
        for(let i=0;i<3;i++){
            const n=member(i)
            n.active=i<p.party.length
            if(n.active)pic(n,'hero'+p.party[i])
        }
        const dots:Record<string,boolean>={Jobs:keeper.tasksReady,Pack:!!p.bag.box,SignIn:!p.day.signed,Gift:!p.day.gift,Guide:p.tutorial<4}
        for(const [id] of portals)child(child(portalsNode,id),'Dot').active=!!dots[id]
        for(const [id] of tabs)child(child(tabsNode,id),'Dot').active=!!dots[id]
        set(child(grove,'Route'),'Title',stageNo(level)+'  '+maps[level].title+'　·　选关 '+stars.filter(Boolean).length+'/60')
        const ongoing=!battle.finished&&(battle.paid||battle.wave>0||battle.gold!==battle.map.gold||battle.pollen!==6)
        set(child(grove,'Depart'),'Go',ongoing?'继续守护':stars[level]?'再次挑战':'开始守护')
        set(child(grove,'Advice'),'Tip',p.tutorial<4?'新手指引 · 点上方按钮进入战场':
            ongoing&&battle.paid?'本关已消耗体力 · 继续守护':'迎战消耗 2 体力　·　首胜返还')
        animateHome()
    }
    let time=0,nextCheck=0
    function animateHome(){
        for(let i=0;i<p.party.length;i++){
            const offset=i-(p.party.length-1)/2
            const n=member(i)
            move(n,375+offset*166,777-Math.abs(offset)*22+Math.sin(time*2.75+i*2)*6)
            n.angle=3*Math.sin(time*2.06+i*2)
            n.scale=1.07-.08*Math.abs(offset)
        }
        const bee=child(grove,'Wander')
        move(bee,369+Math.sin(time*.92)*176,489+Math.cos(time*2.16)*72)
        bee.scaleX=Math.cos(time*.92)>0?1:-1
        child(grove,'Depart').scale=1+.015*Math.sin(time*3.52)
    }
    function home(){
        if(campaign){void travel(campaign.level,'return');return}
        screen='home';clear()
    }
    function depart(){
        if(p.tutorial===0){p.tutorial=1;save()}
        if(battle.finished)restart(returning())
        else screen='game'
    }
    on(child(grove,'Profile'),()=>lodge.open('Profile'))
    for(const [id] of portals)on(child(portalsNode,id),()=>lodge.open(id as Page))
    for(const [id] of tabs)on(child(tabsNode,id),()=>{
        if(id==='Home')explore()
        else lodge.open(id as Page)
    })
    for(let i=0;i<3;i++){
        on(wallet(i),()=>lodge.open((['Shop','Gift','Energy'] as const)[i]))
        on(member(i),()=>lodge.open('Hero',p.party[i]))
    }
    on(child(grove,'Depart'),depart)
    on(child(grove,'Route'),explore)
    on(child(grove,'Advice'),()=>lodge.open(p.tutorial<4?'Guide':'Energy'))
    on(node('Exit'),()=>{if(screen==='game')home()})
    on(node('Summon'),()=>{if(screen==='game')lodge.open('Summon')})
    on(child(modal,'Lobby'),home)
    on(child(modal,'Report'),()=>lodge.open('Report'))
    // 演练只暂存战役对象，不修改当前波、最高星数或存档。
    async function travel(level:number,mode:'campaign'|'practice'|'return'){
        transit.active=true
        try{
            await scenery.show(level)
        }catch{
            transit.active=false
            screen='error'
            sync()
            return
        }
        painter.reset()
        if(mode==='practice')campaign??=battle
        battle=mode==='return'?campaign!:new Battle(level)
        if(mode==='return')campaign=undefined
        page=chapterOf(level)
        clear();screen=battle.finished?'result':'game';bank=0
        transit.active=false
        remember();painter.draw(battle,0)
        sync()
    }
    function restart(level:number){
        void travel(level,campaign?'practice':'campaign')
    }
    function explore(){
        previous=screen
        screen='levels';page=chapterOf(battle.level)
    }
    function visit(index:number){
        target=page*perChapter+index
        if(target===battle.level&&!battle.finished){screen='game';return}
        if(!campaign&&!unlocked(target,stars)){screen='practice';return}
        if(!battle.finished&&(battle.wave||battle.gold!==battle.map.gold||battle.pollen!==6)){screen='travel';return}
        restart(target)
    }
    function menu(){
        grove.active=screen==='home'
        if(grove.active)showHome()
        book.active=screen==='levels'
        if(book.active)showChapter(book,frames,page,battle.level,stars,!!campaign)
        modal.active=screen!=='game'&&!book.active&&!grove.active
        if(!modal.active)return
        child(modal,'Lobby').active=child(modal,'Report').active=screen==='pause'||screen==='result'
        set(child(modal,'Lobby'),'Text',campaign?'返回战役':'回到大厅')
        child(modal,'Close').active=screen!=='result'
        let heading='',detail='',names:string[]=[]
        const b=battle
        const region=(b.level+1)+' · '+b.map.title
        if(screen==='pause'){
            heading=campaign?'自由演练':'蜜林守卫'
            detail=region+'　  已暂停'
            names=['继续防守','重新开始','选择关卡',campaign?'返回战役':'玩法说明　·　音效'+(sound.enabled?'开':'关')]
        }else if(screen==='practice'){
            heading='自由演练'
            detail=stageNo(target)+'　'+maps[target].title+'　·　不计入战役进度'
            names=['开始演练','返回选关']
        }else if(screen==='travel'){
            heading='切换关卡？'
            detail='当前布防将重置，已获得的星星保留'
            names=['前往 '+stageNo(target)+' '+maps[target].title,'返回选关']
        }else if(screen==='error'){
            heading='地图加载失败'
            detail='已保留原布防，请检查本地游戏文件'
            names=['返回']
        }else if(screen==='restart'){
            heading='重新开始？';detail='将清除本关布防，保留通关星数'
            names=['保留当前进度','确认重开']
        }else if(screen==='help'){
            heading='防守手册'
            detail=['点空位再选塔，点击已有的塔可升级','冰晶减速，火菇炮爆破，芽弹补刀','首领突破会直接失守，留好闪电'][tip]
            names=['如何建造和升级？','怎样组合防御塔？','怎样应对首领？',sound.enabled?'关闭音效':'开启音效']
        }else{
            const won=b.phase==='won'
            heading=campaign?(won?'演练成功':'演练结束'):won?(b.level===maps.length-1?'蜜林全境守住了！':'守护成功'):'蜂屋失守'
            detail=won?'击退 '+b.kills+' 只　蜂屋生命 '+b.lives+' / 10':'第 '+b.wave+' 波失守，试试在弯道布置冰晶塔'
            names=campaign?['重新演练','选择关卡','返回战役']:won?[b.level<maps.length-1?((b.level+1)%perChapter?'前往下一关':'前往下一章'):'再战第一关','重玩本关','选择关卡']:['重新挑战','选择关卡']
        }
        set(modal,'Heading',heading);set(modal,'Detail',detail)
        medals.active=screen==='result'&&b.phase==='won'
        if(medals.active){
            for(let i=0;i<3;i++)child(medals,'Medal'+i).opacity=i<b.stars?255:55
        }
        options.forEach((btn,i)=>{
            btn.y=(medals.active?-21:names.length===2?8:55)-i*93
            btn.active=!!names[i]
            if(!btn.active)return
            btn.opacity=255
            pic(btn,i===(screen==='help'?tip:0)?'wide':'row')
            set(btn,'Title',names[i])
        })
    }
    function option(i:number){
        if(screen==='pause'){
            if(i===2)explore()
            else if(i===3&&campaign)void travel(campaign.level,'return')
            else screen=(['game','restart','levels','help'] as const)[i]
        }else if(screen==='restart'){
            if(i===0)screen='game'
            else restart(battle.level)
        }else if(screen==='practice'||screen==='travel'){
            if(i===1)screen='levels'
            else if(screen==='practice')void travel(target,'practice')
            else restart(target)
        }else if(screen==='error'){
            screen=battle.finished?'result':'game'
        }else if(screen==='help'){
            if(i===3){sound.enabled=!sound.enabled;sound.unlock();save()}
            else tip=i
        }else if(screen==='result'){
            if(campaign){
                if(i===0)restart(battle.level)
                else if(i===1)explore()
                else void travel(campaign.level,'return')
            }else if(i===0)restart(battle.phase==='won'?(battle.level+1)%maps.length:battle.level)
            else if(i===1&&battle.phase==='won')restart(battle.level)
            else explore()
        }
    }
    function sync(){
        const b=battle,existing=b.slots[picked],fighting=b.phase==='battle'
        set(node('Exit'),'Text',campaign?'回战役':'回大厅')
        set(node('Summon'),'Text','召唤 · '+b.pollen)
        set(root,'Lives',String(b.lives));set(root,'Gold',String(b.gold))
        set(root,'Wave',b.wave+' / '+b.map.waves)
        set(node('Sign'),'Region',stageNo(b.level)+(campaign?' 演练 ':' / '+maps.length+'  ')+b.map.title)
        set(node('Speed'),'Value','×'+speed)
        const ring=node('Ring'),range=node('Range')
        ring.active=picked>=0;range.active=!!existing||picked>=0&&card>=0
        if(picked>=0){
            move(ring,...pos(picked));move(range,...pos(picked))
            if(range.active){
                const radius=existing?stats(existing).range:towers[card].range
                range.setContentSize(radius*2,radius*2)
            }
        }
        b.slots.forEach((t,i)=>{
            const slot=pad(i),plant=child(slot,'Plant'),badge=child(slot,'Rank')
            move(slot,...pos(i));pic(child(slot,'Base'),t?'base':'pad')
            // 触摸区域向上延伸到塔冠，底座的绘制坐标保持不变。
            slot.setContentSize(135,t?156:105)
            slot.setAnchorPoint(.5,t?52.5/156:.5)
            plant.active=badge.active=!!t
            if(t){pic(plant,'tower'+t.kind);set(badge,'Stars','★'.repeat(t.rank))}
        })
        let hint=fighting?'点击塔可升级　·　闪电能眩晕全场':
            b.wave===0?'点击 ＋ 建塔，守住右下方的蜂屋':
            b.wave===b.map.waves-1?'首领即将出动！拦住它，别让它靠近蜂屋':'第 '+b.wave+' 波守住了！可继续布防'
        if(b.level===1&&!b.wave&&!fighting)hint='点击 ＋ 建塔，守住左下方的蜂屋'
        if(!fighting&&b.level>=3)hint=bossWave(b.level,b.wave+1)?'下一波有首领，提前准备火力！':tactics[b.map.squad]
        if(fighting&&bossWave(b.level,b.wave))hint='蜂蜜大盗突破会直接失守，留好闪电！'
        if(b.finished)hint=b.phase==='won'?'全程击退 '+b.kills+' 只虫子，蜂屋守住了！':'蜂屋失守，在弯道多建几座塔吧'
        if(!campaign&&!fighting&&!b.finished&&!b.wave&&p.tutorial<4){
            hint=['点击 ＋ 选择塔位','① 点击 ＋ 建塔，再点下方芽弹塔','② 点右上角召唤英雄 · 每次消耗 2 花粉','③ 点迎战开始守护，闪电能眩晕虫群'][p.tutorial]
        }
        if(existing){
            const t=existing,s=stats(t)
            hint=towers[t.kind].name+' '+t.rank+' 级　·　伤害 '+s.damage+'　射程 '+s.range+'　'+towers[t.kind].kind
        }else if(picked>=0)hint='选一座防御塔建在这里'
        else if(card>=0)hint=towers[card].name+' · '+towers[card].kind+'　点击 ＋ 选择位置'
        set(root,'Hint',life>0?message:hint)
        towers.forEach((t,i)=>{
            const btn=button(i),icon=child(btn,'Icon'),price=child(btn,'Cost'),caption=child(btn,'Name')
            child(btn,'Focus').active=card===i
            if(!existing){
                pic(btn,'card');pic(icon,'tower'+i)
                set(btn,'Name',t.name)
                caption.y=-17
                price.setPosition(16,-64)
                paint(price,255,238,180)
                set(btn,'Cost',String(t.cost))
                btn.opacity=b.gold<t.cost?165:255
            }else{
                const full=existing.rank===3,fee=full?0:cost(existing.kind,existing.rank)
                pic(btn,['jade','red','blue'][i])
                pic(icon,['tower'+existing.kind,'base','cross'][i])
                caption.y=-17;price.setPosition(0,-60);paint(price,82,40,24)
                set(btn,'Name',[full?'满级':'升级','卖出','返回'][i])
                set(btn,'Cost',[full?'★★★':'−'+fee,'+'+stats(existing).sell,'取消'][i])
                btn.opacity=!i&&(full||b.gold<fee)?163:255
            }
        })
        pic(ready,fighting?'blue':'action');pic(child(ready,'Symbol'),fighting?'bolt':'play')
        set(ready,'Action',fighting?'闪电':'迎战')
        set(ready,'Next',fighting?(b.recharge>0?Math.ceil(b.recharge)+' 秒':'已就绪'):'第 '+Math.min(b.wave+1,b.map.waves)+' 波')
        ready.opacity=fighting&&b.recharge>0?165:255
        menu()
    }
    function build(i:number,k:number){
        if(battle.build(i,k)){
            if(!campaign&&p.tutorial<2)p.tutorial=2
            clear();remember();sound.pop('build')
        }else feedback('金币不足，还需 '+(towers[k].cost-battle.gold)+' 枚')
    }
    function chooseSpot(i:number){
        if(screen!=='game')return
        life=0
        if(battle.slots[i]){picked=picked===i?-1:i;card=-1}
        else if(card>=0)build(i,card)
        else picked=picked===i?-1:i
    }
    function chooseCard(i:number){
        if(screen!=='game')return
        life=0
        const t=battle.slots[picked]
        if(t){
            if(i===0){
                if(t.rank===3)feedback('已经升到最高等级')
                else if(!battle.improve(picked))feedback('升级还需 '+(cost(t.kind,t.rank)-battle.gold)+' 枚金币')
                else {sound.pop('build');remember()}
            }else{if(i===1){battle.sell(picked);remember()}clear()}
        }else if(picked>=0)build(picked,i)
        else if(towers[i].cost>battle.gold)feedback('金币不足，还需 '+(towers[i].cost-battle.gold)+' 枚')
        else card=card===i?-1:i
    }
    battle.slots.forEach((_,i)=>on(pad(i),()=>chooseSpot(i)))
    towers.forEach((_,i)=>on(button(i),()=>chooseCard(i)))
    options.forEach((n,i)=>on(n,()=>option(i)))
    on(child(modal,'Close'),()=>{
        if(screen==='travel'||screen==='practice')screen='levels'
        else screen=screen==='pause'?'game':battle.finished?'result':'pause'
    })
    on(node('Sign'),()=>{if(screen==='game')explore()})
    on(child(book,'Close'),()=>{screen=previous})
    on(child(book,'Prev'),()=>{page=Math.max(0,page-1)})
    on(child(book,'Next'),()=>{page=Math.min(chapters.length-1,page+1)})
    for(let i=0;i<perChapter;i++)on(child(child(book,'List'),'Entry'+i),()=>visit(i))
    on(node('Field'),()=>{if(screen==='game')clear()})
    on(node('Speed'),()=>{if(screen==='game')speed=speeds[(speeds.indexOf(speed)+1)%speeds.length]})
    on(node('Pause'),()=>{if(screen==='game')screen='pause'})
    on(ready,()=>{
        if(screen!=='game')return
        clear()
        if(battle.phase==='ready'){
            if(!campaign&&!battle.paid){
                try{keeper.stamina()}catch{lodge.open('Energy');return}
                battle.paid=true
            }
            if(!campaign)p.tutorial=4
            remember();battle.start()
        }
        else if(battle.thunder())sound.pop('thunder')
        else feedback(battle.recharge?'闪电还在充能':'等待虫群出现')
    })

    function tick(){
        const dt=Math.max(0,Math.min(cc.director.getDeltaTime(),.12))
        time+=dt
        if(time>=nextCheck&&!campaign){
            nextCheck=time+.25
            if(keeper.refresh()){save();lodge.refresh();sync()}
            lodge.clock()
        }
        if(lodge.active||transit.active)return
        if(screen==='home'){animateHome();return}
        if(screen!=='game')return
        const b=battle,prev=b.phase,coins=b.gold,hp=b.lives,cd=Math.ceil(b.recharge),hot=life>0
        life-=dt
        // 渲染独立于逻辑步长，倍速只改变战斗时间，界面提示沿用实际秒数。
        if(b.phase==='battle'){
            bank+=dt*speed
            while(bank>=1/60){b.step(1/60);bank-=1/60}
        }else bank=0
        if(b.events.some(e=>e.kind==='hit'))sound.pop('hit')
        painter.draw(b,dt)
        if(b.phase!==prev){
            clear()
            if(b.finished){
                sound.pop(b.phase==='won'?'win':'lose')
                if(!campaign){
                    keeper.refresh()
                    keeper.finish(b.report(),!stars[b.level])
                    stars[b.level]=Math.max(stars[b.level],b.stars)
                    checkpoint=undefined;save()
                }
                screen='result'
            }else remember()
        }
        if(b.phase!==prev||coins!==b.gold||hp!==b.lives||cd!==Math.ceil(b.recharge)||hot&&life<=0)sync()
    }
    const hide=()=>{if(screen==='game'&&battle.phase==='battle'){screen='pause';sync()}}
    cc.game.on(cc.game.EVENT_HIDE,hide)
    cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,tick)
    // setup 在首次 runScene 之前执行，离开本场景时再解绑。
    cc.director.once(cc.Director.EVENT_BEFORE_SCENE_LAUNCH,()=>{
        cc.director.once(cc.Director.EVENT_BEFORE_SCENE_LAUNCH,()=>{
            cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,tick)
            cc.game.off(cc.game.EVENT_HIDE,hide)
        })
    })
    if(keeper.restoredChanges)save()
    sync();painter.draw(battle,0)
}
startViewGame({scene:'HoneyGrove',view:'Forest',resources,size:[750,1334],fit:'contain',setup,snapshot})
