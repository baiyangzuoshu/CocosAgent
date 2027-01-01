import type {Game,Page} from './game'
import {black,brown,cream,green,red,white,yellow} from './layout'
import {clock,clamp,costFor,resourcePrice,count,currency,duration} from './model'
import type {Structure,Money} from './model'
import {rate,timeLimit} from './battle'
import {servedBySkynet} from './online'
import {drawBuilder,button,label} from './builder'
import type {Bindings} from './builder'
import {drawSocial} from './social'

const icon={gold:'ui_public_icon_gold',food:'ui_public_icon_water',gems:'ui_public_icon_gem'}
const shopNames=['商店','宝藏','生产','装饰','军事','防御','保护']
const categories=[[],[],[202,200,203,201,500],[],[2,1,3,5,4],[300,400,301,304,303,302,305,503,501,502],[]]
const number=(n:number)=>Math.floor(n).toLocaleString('en-US')
function close(g:Game,x:number,y:number){
    g.s.button('Close','ui_public_btn_closed',x,y,66,58,()=>g.back())
}
function panel(g:Game,title:string){
    const {s}=g,x=s.w/2,y=s.h/2
    s.img('Panel','ui_public_bg0',x,y,835,590)
    s.text('Title',title,x,y-267,29,cream)
    close(g,x+375,y-260)
    return {x,y}
}
function strip(g:Game){
    const {s,p,v}=g,r=s.w,x=r/2
    drawBuilder(g,'Map',{
        onBtnShop:button('Shop',()=>g.shop(0)),onBtnPVP:button('Attack',()=>g.open('attack')),
        onNAdd:button('WorkersPlus',()=>g.shop(2)),onGAdd:button('GemPlus',()=>g.shop(1)),
        onFAdd:button('ShieldPlus',()=>g.shop(6)),onMail:button('Mail',()=>g.open('mail')),
        onSettings:button('Settings',()=>g.open('settings')),
        nameLabel:label('Chief',p.name,164),lvLabel:label('Level',p.level,43),pvpLabel:label('Cups',p.cups,82),
        experienceLabel:label('Experience',number(p.xp)+' / '+number(g.d.xp[p.level-1]),135,18),
        experienceS:{id:'ExperienceBar',fill:p.xp/g.d.xp[p.level-1]},
        goldS:{id:'goldBar',fill:p.gold/v.cap('gold')},potionsS:{id:'foodBar',fill:p.food/v.cap('food')},
        goldLabel:label('gold',number(p.gold),139),potionsLabel:label('food',number(p.food),139),
        gemLabel:label('gems',number(p.gems),66),peasantLabel:label('Workers',v.free+' / '+v.workers,53),
        protectLabel:label('Shield',p.shield>clock()?duration(p.shield-clock()):'无',57,18),
        protectLabel2:label('ShieldName','保护时间',120,17),peasantLabel2:label('WorkersName','建筑工人',120,17),
        goldMaxLabel:label('goldMax','上限 '+number(v.cap('gold')),158,17),
        potionsMaxLabel:label('foodMax','上限 '+number(v.cap('food')),158,17),l_nameLeve:false
    })
    s.hit('Profile',110,42,211,68,()=>g.open('settings'))
    s.hit('CupRank',92,98,144,44,()=>g.open('ranking'))
    for(const [i,m] of (['gold','food','gems'] as const).entries())s.hit(m+'Store',r-110,42+i*62,204,48,()=>g.shop(1))
    if(g.net?.id){
        s.img('ConnectionBg','ui_public_article7',x,92,164,27,226)
        s.text('Connection',g.net.pending?'同步中…':'联机村庄  #'+g.net.id,x,92,16,cream,2,150)
        s.button('Community','ui_union_menuicon',54,s.h-346,62,62,()=>{g.section=0;g.open('social');g.net?.refresh()})
    }
    s.button('Achievements','ui_map_btn_chengjiu',r-52,s.h-267,63,68,()=>g.open('achieve'))
    s.button('Ranking','ui_map_btn_paihangbang',55,s.h-267,75,68,()=>g.open('ranking'))
    if(v.task&&!g.selected&&!g.plan&&(!g.net||g.net.id)){
        s.img('TaskCard','ui_public_article7',x,s.h-56,358,76,240)
        s.fit('TaskGuide','t_role_normal',x-132,s.h-77,94,117)
        s.text('TaskTitle',v.task.name,x+9,s.h-69,24,yellow)
        s.text('TaskNumber','新手任务   '+(p.tutorial+1)+' / 13',x+9,s.h-40,17)
        s.img('TaskArrow','ui_pvp_direction',x+140,s.h-55,28,36,255,white,true)
        s.hit('TaskCard',x,s.h-56,358,85,()=>{g.open('tutorial');g.play(g.taskLines()[0].sound)})
    }
}
function toolbar(g:Game){
    const {s,v,plan}=g,x=s.w/2,y=s.h
    if(plan){
        const valid=v.canPlace(plan.t,plan.x,plan.y,plan.existing?.id)
        s.img('PlotHint','ui_public_article7',x,y-105,363,40)
        s.text('PlotName',valid?'拖动放置 · '+g.d.defs[plan.t*100+1].name:'这里已被占用',x,y-105,21,valid?cream:red)
        s.button('CancelPlot','ui_public_btn_closed',x-58,y-47,81,71,()=>g.back())
        s.button('ConfirmPlot','ui_public_btn_ok',x+58,y-47,81,71,()=>g.confirmPlot(),valid)
        return
    }
    const b=g.active
    if(!b)return
    const d=v.info(b),t=b.t
    const buttons:[string,string,string,()=>void][]=[]
    const add=(key:string,title:string,page:Page)=>buttons.push([page,'ui_map_icon_'+key,title,()=>g.open(page)])
    add('info','信息','info')
    if(b.job){
        add('BuiltToCancel','取消','cancel');add('build_gem','加速 '+costFor(b.finish-clock()),'hurry')
    }else{
        if(t>=600)add('remove','清除','upgrade')
        else if(b.locked)add('build','修复','upgrade')
        else {
            if(v.next(b))add('build','升级','upgrade')
            if(d.rate)buttons.push(['Collect','ui_map_icon_collect'+(t===202?'G':'P'),'',()=>g.collect(b)])
            if(t===2||t===5)add(t===2?'recruiting':'magic',t===2?'训练':'制法术','train')
            if(t===3)add('Up','研究','research')
            if(t===1||t===4)add('tradeUnion','部队','army')
            if(t===100)add('tradeUnion','战报','mail')
            if(b.queue.length||t===3&&g.p.research)add('build_gem','加速','hurry')
            buttons.push(['Move','ui_map_icon_remove','移动',()=>{g.plan={x:b.x,y:b.y,t:b.t,existing:b}}])
        }
    }
    const width=104*buttons.length,start=x-(width-104)/2
    s.img('ActionTitleBg','ui_public_article7',x,y-143,366,36,219)
    s.text('ActionTitle',d.name+(t<600?'（'+b.l+'级）':'')+(b.job?' · '+duration(b.finish-clock()):''),x,y-143,21)
    buttons.forEach(([id,key,title,fn],i)=>{
        const xx=start+i*104
        s.button('Action'+id,key,xx,y-73,94,95,fn)
        if(title)s.text('Caption'+i,title,xx,y-27,20,cream)
    })
}
function pageArrows(g:Game,pages:number,y:number){
    if(pages<=1)return
    const {s}=g,x=s.w/2
    s.text('Pager',(g.index+1)+' / '+pages,x,y,21,brown,0)
    for(const sign of [-1,1]){
        const valid=g.index+sign>=0&&g.index+sign<pages
        const px=x+sign*90
        s.img('Page'+sign,'ui_pvp_direction',px,y,33,42,valid?255:95,white,sign>0)
        if(valid)s.hit('Page'+sign,px,y,65,60,()=>{g.index+=sign})
    }
}
function shop(g:Game){
    const {s,p,v,section:k}=g,x=s.w/2,y=s.h/2
    const widgets:Bindings={
        node1:{id:'Store'},onBtnClosedShop:button('Close',()=>g.open('home')),
        onBtnNextShop:k?button('AllShop',()=>g.shop(0)):false,
        l_p:label('Cash1',number(p.food)),l_g:label('Cash0',number(p.gold)),l_gem:label('Cash2',number(p.gems))
    }
    if(!k)for(let i=1;i<=6;i++)widgets['onBox'+i]=button('Category'+i,()=>g.shop(i))
    drawBuilder(g,'Shop',widgets)
    s.text('Title',shopNames[k],x,y-278,29,cream)
    if(!k)return
    if(k===1||k===6){
        for(let i=0;i<3;i++){
            const cx=x+(i-1)*282
            if(k===6){
                const [hours,price,cool]=g.d.shields[i]
                s.img('ShieldCard'+i,'ui_shop_dec',cx,y,254,412)
                s.text('Days'+i,hours/24+' 天护盾',cx,y-163,25)
                s.img('ShieldPicture'+i,'ui_public_icon_protection',cx,y-43,112,119)
                const wait=(p.cooldown[i]||0)-clock()
                s.text('Cooldown'+i,wait>0?'剩余 '+duration(wait):'冷却 '+cool/86400+' 天',cx,y+48,20,brown,0)
                s.action('BuyShield'+i,price+' 宝石',cx,y+145,187,()=>{
                    if(wait>0)return g.say('护盾正在冷却')
                    if(p.gems<price)return g.say('宝石不足')
                    if(g.net)return g.net.act('shield',{pack:i},()=>g.say('已开启保护'))
                    p.gems-=price;p.shield=Math.max(p.shield,clock())+hours*3600;p.cooldown[i]=clock()+cool
                    g.say('已开启保护')
                },wait<=0&&p.gems>=price)
            }else for(const [j,m] of (['gold','food'] as const).entries()){
                const n=Math.min(v.cap(m)-p[m],Math.ceil(v.cap(m)*[.1,.5,1][i])),cy=y+j*224-115,id=m+i
                const price=resourcePrice(g.d,n)
                s.img(id+'Base','ui_shop_box1',cx,cy,251,207)
                s.rect(id+'BG',cx,cy-5,225,169,0xd8ba73)
                s.fit(id+'Icon','ui_shop_resources'+(6+i+j*3),cx,cy-21,124,79)
                s.text(id+'Text',n>0?currency[m]+' +'+number(n):'仓库已满',cx,cy-72,21,white,2)
                s.action(id+'Buy',price+' 宝石',cx,cy+54,170,()=>g.purchase(m,n,price,i),n>0&&p.gems>=price)
            }
        }
        return
    }
    const types=k===3?[600,604,605,608]:categories[k]
    types.slice(g.index*4,g.index*4+4).forEach((t,i)=>{
        const d=g.d.defs[t*100+1],reason=k===3?'':v.cannotBuild(t)
        const cx=x+(i-1.5)*224,cy=y-12,id='Buy'+t
        s.button(id,'ui_shop_dec',cx,cy,213,395,()=>{
            if(reason)return g.say(reason)
            if(k===3){
                const cost=100
                if(p.gold<cost)return g.say('金币不足')
                g.place(t)
            }else g.place(t)
        },!reason)
        s.text(id+'Name',d.name,cx,cy-160,24,cream,3,176)
        s.fit(id+'Art',d.img,cx,cy-50,177,138)
        if(t===300)s.fit(id+'ArtGun','build_basic_turret_lvl1_base_left2_0000',cx,cy-95,76,89)
        if(t===304)s.fit(id+'ArtGun',g.d.anims.build_mortar_lvl1_idle_1[0][0],cx,cy-80,110,113)
        s.text(id+'Time',k===3?'装饰':duration(d.seconds),cx,cy+53,20,brown,0)
        s.text(id+'Count',reason||(k===3?'村庄美化':v.number(t)+' / '+v.limit(t)),cx,cy+95,20,reason?cream:brown,reason?2:0,195)
        const m=k===3?'gold':d.currency
        s.img(id+'PriceBg','ui_shop_infobg',cx,cy+150,184,44)
        s.img(id+'Icon',icon[m],cx+63,cy+150,34,38)
        s.text(id+'Price',number(k===3?100:v.cost(t)),cx-20,cy+150,22,white,2,117)
    })
    pageArrows(g,Math.ceil(types.length/4),y+221)
}

function meters(items:[string,number,number,string][],b:Bindings){
    for(let index=1;index<=3;index++){
        const row=items[index-1]
        const [title,value,limit,key]=row||['',0,1,'']
        b['s_info_icon'+index]=row?{key}:false
        b['s_info'+index]=row?{fill:value/Math.max(1,limit)}:false
        b['s_info_bg'+index]=row?{}:false
        b['s_info_lbg'+index]=row?{}:false
        b['l_info'+index]=row?{text:title+'   '+number(value),show:true,max:235,size:19}:false
    }
}
function buildingInfo(g:Game,b:Structure){
    const {s,v}=g,x=s.w/2,y=s.h/2,upgrade=g.page==='upgrade',d=upgrade?v.next(b):v.info(b)
    const reason=v.check(b),action=b.t>=600?'清除':b.locked?'修复':'升级'
    const showCost=upgrade&&d.currency!=='gems'
    const bindings:Bindings={
        onClose:button('Close',()=>g.back()),
        l_buildName:label('Title',d.name+(b.t<600?'  ·  '+d.l+' 级':'')),
        l_updata_time:label('Time',duration(d.seconds),124,18),s_updata_hong:false,l_updata_text:false,
        onUpDataLevel:showCost?{id:'ConfirmUpgrade',key:d.currency==='gold'?'ui_info_btn_g':'ui_info_btn_p',
            color:reason?0x999999:white,run:()=>{
                if(reason)return g.say(reason)
                if(g.net)return g.net.act('upgrade',{id:b.id},()=>{g.play('wall_place_01');g.open('home')})
                if(!v.upgrade(b))return g.say(v.check(b))
                g.play('wall_place_01');g.open('home')
            }}:false
    }
    const bars:[string,number,number,string][]=[]
    for(const [stat,name,frame] of [['hp','生命值','hp'],['damage','攻击力','a'],['gold','金币容量','p1'],
        ['food','粮食容量','p1'],['space','容纳数量','p1'],['rate','每小时产量','p1'],['cap','产量上限','p1'],
        ['queue','训练队列','p1']] as const){
        if(d[stat]>0&&bars.length<3)bars.push([name,d[stat],Math.max(...Object.values(g.d.defs).filter(q=>q.t===b.t).map(q=>q[stat])),'ui_info_icon_'+frame])
    }
    meters(bars,bindings)
    const details=[['占地',d.n+' × '+d.n],['所需工人',b.t>=501&&b.t<=503?'0':'1'],['所需资源',number(d.cost)+' '+currency[d.currency]]]
    if(d.damage)details.splice(1,2,['攻击间隔',d.interval+' 秒'],['射程',d.radius+' 格'])
    if(d.trigger)details.splice(1,2,['触发半径',d.trigger+' 格'],d.eject?['弹出上限',d.eject+' 人口']:['爆炸伤害',String(d.power)])
    details.forEach(([key,value],i)=>{
        bindings['l_info_name'+(i+1)]={text:key,color:brown,size:21}
        bindings['l_info_num'+(i+1)]={text:value,max:178,color:brown,size:21}
    })
    drawBuilder(g,'Info2',bindings)
    s.fit('Art',d.img,x-228,y-128,239,169)
    if(d.t===300&&d.l<=7)s.fit('ArtGun','build_basic_turret_lvl'+d.l+'_base_left2_0000',x-228,y-164,110,98)
    if(d.t===304&&d.l<7)s.fit('ArtGun',g.d.anims['build_mortar_lvl'+Math.min(d.l,4)+'_idle_1'][0][0],x-228,y-151,127,122)
    if(showCost){
        s.text('Price',number(d.cost),x-16,y+199,23,white,2,119)
        s.text('Requirement',reason||action,x,y+255,20,reason?red:cream,2)
    }else if(upgrade){
        s.action('ConfirmUpgrade',action+' '+d.cost+' 宝石',x,y+199,248,()=>{
            if(reason)return g.say(reason)
            if(g.net)return g.net.act('upgrade',{id:b.id},()=>g.open('home'))
            if(v.upgrade(b))g.open('home')
        },!reason)
    }else s.action('Understood','知道了',x,y+199,205,()=>g.back())
}
function unitInfo(g:Game){
    const {s,v,inspection:t}=g,u=v.unit(t),lab=g.inspectFrom==='research',x=s.w/2,y=s.h/2
    const next=g.d.units[t*100+u.l+1],target=lab&&next?next:u
    const bindings:Bindings={
        l_biaoti:{text:target.name+'  ·  '+target.l+' 级',show:true},onBtnInfoCancel:button('Close',()=>g.back()),
        onnextBtn:button('Roster',()=>g.back()),l_info_mubiaonum:{text:['不限','不限','不限','资源','防御','城墙','防御','不限','友军','不限','不限'][t]||'范围'},
        l_info_leixingnum:{text:u.damage<0?'治疗':u.splash>0?'范围':'单体'},
        l_info_duixiangnum:{text:[2,7,9].includes(t)?'地面和空中':'地面',max:125},
        l_info_renkounum:{text:u.size},l_info_shijiannum:{text:duration(u.seconds),max:129},
        l_info_shudunum:{text:u.speed||'—'},l_info_time:{text:duration(u.research),max:138,size:18},
        onUpDataLevel:lab&&next?button('ResearchUnit',()=>{
            const done=()=>{g.back();g.say('研究开始')}
            if(g.net)return g.net.act('research',{id:g.active!.id,t},done)
            const error=v.study(g.active!,t)
            if(error)g.say(error);else done()
        }):false
    }
    meters([[u.damage<0?'治疗量':'伤害',Math.abs(target.damage),Math.abs(target.damage),'ui_info_icon_a'],
        ['生命值',target.hp||0,target.hp||1,'ui_info_icon_hp'],['训练费用',target.cost,target.cost,'ui_info_icon_p1']],bindings)
    drawBuilder(g,'Info',bindings)
    s.fit('UnitArt',t>10?'ui_map_icon_magic':'soldiers_Icon'+t,x-230,y+12,204,271)
    if(lab&&next)s.text('StudyCost',number(u.upgrade),x+145,y+234,21,white,2,116)
}
function building(g:Game,b:Structure){
    if(g.page==='upgrade'||g.page==='info')return buildingInfo(g,b)
    const {s,v,page,p}=g,now=clock(),d=v.info(b)
    const {x,y}=panel(g,page==='cancel'?'取消工程':'立即完成')
    const obj=d
    s.img('Illustration','ui_info_bg3',x-188,y-37,316,257)
    s.fit('Art',obj.img,x-188,y-48,261,201)
    if(obj.t===300&&obj.l<=7)s.fit('ArtGun','build_basic_turret_lvl'+Math.min(obj.l,7)+'_base_left2_0000',x-188,y-94,124,125)
    s.text('LevelName',b.t>=600?d.name:obj.l+' 级'+d.name,x-188,y+116,25,brown,0)
    const stats=[
        ['生命值',number(obj.hp)],
        ...(obj.rate?[['每小时产量',number(obj.rate)],['产量上限',number(obj.cap)],['待收集',number(v.stored(b))]]:[]),
        ...(obj.damage?[['攻击力',number(obj.damage)],['攻击间隔',obj.interval+' 秒'],['射程',obj.radius+' 格']]:[]),
        ...(obj.gold?[['金币容量',number(obj.gold)]]:[]),...(obj.food?[['粮食容量',number(obj.food)]]:[]),
        ...(obj.space?[['容纳数量',number(obj.space)]]:[]),...(obj.queue?[['队列容量',number(obj.queue)]]:[]),
        ['占地',obj.n+' × '+obj.n],
        ...(['info','upgrade'].includes(page)?[['耗时',duration(obj.seconds)]]:[])]
    stats.forEach(([k,v],i)=>{
        const yy=y-159+50*i
        s.img('StatBg'+i,'ui_info_bg4',x+174,yy,345,41)
        s.text('StatName'+i,k,x+19,yy,20,cream,2,133,0)
        s.text('StatValue'+i,v,x+330,yy,21,white,2,172,1)
    })
    if(page==='cancel'){
        s.text('Requirement','取消后返还一半建造费用',x,y+166,22,brown,0)
        s.action('ConfirmCancel','取消工程',x,y+229,240,()=>{
            const done=()=>{g.selected=0;g.back()}
            if(g.net)return g.net.act('cancel',{id:b.id},done)
            v.cancel(b);done()
        })
    }else{
        const t=b.job?b.finish-now:b.t===3&&p.research?p.research.finish-now:v.trainingTime(b)
        s.text('Requirement','剩余 '+duration(t),x,y+166,22,brown,0)
        s.action('Accelerate','立即完成  '+costFor(t)+' 宝石',x,y+229,292,()=>{
            if(g.net)return g.net.act('hurry',{id:b.id},()=>{g.play('building_finished_01');g.burst(b);g.open('home')})
            if(!v.hurry(b))return g.say('宝石不足')
            g.play('building_finished_01');g.burst(b);g.open('home')
        })
    }
}
function recruit(g:Game){
    const {v,p,s,page}=g,b=g.active!,lab=page==='research',army=page==='army',magic=b.t===5
    const {x,y}=panel(g,army?'部队总览':lab?'实验室':magic?'魔法屋':'训练部队')
    const ids=magic?[11,12,13,14]:[1,2,3,4,5,6,7,8,9,10]
    if(army||lab)ids.push(11,12,13,14)
    const shift=ids.length>10?105:72
    const columns=ids.length>10?7:magic?4:5
    const w=ids.length>10?102:142
    s.text('TrainingHeader','部队 '+v.used(false,false)+' / '+v.space()+'       法术 '+v.used(true,false)+' / '+v.space(true)+'       '+(magic?'金币 '+number(p.gold):'粮食 '+number(p.food)),x,y-206,23,brown,0)
    for(const [i,t] of ids.entries()){
        const u=v.unit(t),next=g.d.units[t*100+u.l+1],lock=lab?(!next||b.l<u.lab):!army&&b.l<u.level
        const cx=x+(i%columns-(columns-1)/2)*(w+6),cy=y-shift+Math.floor(i/columns)*(ids.length>10?148:160)
        const key='Type'+t
        s.button(key,'ui_public_bg3',cx,cy,w,ids.length>10?138:152,()=>{
            if(army||lab){
                g.inspection=t;g.inspectFrom=army?'army':'research';g.open('unit');return
            }
            if(g.net)return g.net.act('train',{id:b.id,t},()=>g.play('troop_housing_placing_06'))
            const reason=v.teach(b,t)
            if(reason)g.say(reason)
            else g.play('troop_housing_placing_06')
        },!lock)
        s.fit('Portrait'+t,t<=10?'soldiers_Icon'+(lock?'_Disabled':'')+t:'ui_map_icon_magic',cx,cy-6,w*.76,91)
        s.text('UnitTitle'+t,u.name+' '+u.l+'级',cx,cy-52,17,cream,2,w-7)
        const price=lab?(next?number(u.upgrade):'最高级'):lock?u.level+'级解锁':number(u.cost)
        s.text('UnitPrice'+t,army?'×'+(p.army[t]||0):price,cx,cy+50,19,lock?cream:white,2,w-7)
        const amount=b.queue.filter(k=>k===t).length
        if(amount)s.text('Queued'+t,'×'+amount,cx+w*.28,cy+24,25,yellow)
    }
    if(army){
        s.text('CampHelp','在兵营训练部队，出战后消耗已投放的士兵',x,y+174,21,brown,0)
        s.action('GoAttack','进攻',x,y+233,209,()=>g.open('attack'))
    }else if(lab){
        s.text('Researching',p.research?'研究中 · '+v.unit(p.research.t).name+'  '+duration(p.research.finish-clock()):'选择兵种或法术，消耗粮食进行研究',x,y+168,22,brown,0)
        if(p.research)s.action('HurryStudy','立即完成',x,y+233,222,()=>g.open('hurry'))
    }else{
        const u=b.queue[0],remaining=v.trainingTime(b)
        s.text('Queue',u?v.unit(u).name+'  '+duration(b.trained-clock())+'    队列 '+b.queue.length+'    总计 '+duration(remaining):'点击头像加入训练队列',x,y+192,21,brown,0)
        if(u){
            s.button('UndoTrain','ui_public_btn_minus',x-252,y+193,42,44,()=>g.net?g.net.act('undo',{id:b.id}):v.untrain(b))
            s.action('TrainAll','立即完成  '+costFor(remaining)+' 宝石',x,y+245,281,()=>{
                if(g.net)return g.net.act('hurry',{id:b.id},()=>g.play('building_finished_01'))
                if(v.hurry(b))g.play('building_finished_01');else g.say('宝石不足')
            })
        }
    }
}
function stars(g:Game,id:string,n:number,x:number,y:number,size:number){
    for(let i=0;i<3;i++)g.s.img(id+i,i<n?'ui_pve_star':'ui_pve_starbg',x+(i-1)*size,y,size,size)
}
function attack(g:Game){
    const {v,p,s}=g,x=s.w/2,y=s.h/2
    const max=Math.min(49,Object.keys(p.stars).filter(k=>p.stars[+k]>0).length)
    const map=()=>{g.open('map');g.index=Math.floor(max/10);g.stage=max}
    drawBuilder(g,'PvpAndPve',{
        s_map_02:false,s_map_03:false,onDirection:button('Direction',map),
        onBtuPVP:button('Find',()=>g.fight(-Math.min(8,v.hall))),
        onBtnPVPCancel:button('Close',()=>g.back()),l_costgold:label('WarCost1',v.rules.cost)
    })
    s.img('StagePlaque','ui_public_article7',x-259,y-174,354,60,230)
    s.text('WarStage0','第 '+(max+1)+' 关  ·  '+g.d.levels[max].name,x-259,y-174,26,cream,3,324)
    s.fit('WarPic0','t_role_thief',x-259,y-26,204,200)
    s.button('Campaign','ui_seek_selectlevel',x-259,y+145,212,120,map)
    s.text('WarCost0','已获 '+count(p.stars)+' / 150 颗星',x-259,y+245,22)
    s.text('WarStage1',g.net?'玩家对战':'前哨对战',x+236,y-233,28,cream)
    s.text('ReadyCount',v.used(false,false)+' / '+v.space(),x+214,y+252,22)
    s.text('PvpCups',p.cups,x+365,y+252,22)
}
function campaign(g:Game){
    const {p,s,d}=g,x=s.w/2,y=s.h/2
    s.img('CampaignMap','ui_pve_map_0'+(g.index%3+1),x,y,960,640)
    s.img('CampaignTop','ui_public_article7',x,y-264,398,61)
    s.text('CampaignTitle','单人战役     '+count(p.stars)+' / 150 ★',x,y-265,25,cream)
    close(g,x+431,y-269)
    const pts=[[-375,97],[-294,-24],[-385,-154],[-210,-172],[-126,-59],[-180,98],[-35,111],[25,-7],[10,-160],[142,-104]]
    pts.forEach(([dx,dy],i)=>{
        const k=g.index*10+i,atX=x+dx,atY=y+dy,locked=k>0&&!p.stars[k-1]
        if(i){
            const [a,b]=pts[i-1]
            for(let j=1;j<=7;j++)s.img('Path'+i+'-'+j,'local6',x+a+(dx-a)*j/8,y+b+(dy-b)*j/8,10,10,198,0x74451d)
        }
        if(k===g.stage)s.img('Marker','t_quan',atX,atY,101,93)
        s.button('Stage'+k,locked?'ui_pve_lock_01':'ui_pve_lock_02',atX,atY,61,64,()=>{g.stage=k})
        if(!locked)s.text('StageNum'+i,k+1,atX,atY,22)
        stars(g,'Stars'+k+'-',p.stars[k]||0,atX,atY+43,23)
    })
    const level=d.levels[g.stage],rem=p.raided[g.stage]||[0,0],lock=g.stage>0&&!p.stars[g.stage-1]
    s.img('TargetPanel','ui_shop_dec',x+312,y+14,266,445)
    s.text('MapName',level.name,x+312,y-160,25,cream,3,238)
    s.fit('MapArt','buildPVE_5x5',x+312,y-76,143,124)
    stars(g,'Score',p.stars[g.stage]||0,x+312,y+12,39)
    for(const [i,m] of (['gold','food'] as const).entries()){
        s.img('StageIcon'+i,icon[m],x+382,y+64+i*42,35,38)
        s.text('Loot'+i,number(level[m]-rem[i]),x+284,y+64+i*42,23,white,3,128)
    }
    s.button('StartBattle','ui_pve_attack',x+312,y+173,161,76,()=>g.fight(g.stage),!lock)
    const old=g.index
    pageArrows(g,5,y+252)
    for(const h of s.hits)if(h.id.startsWith('Page')){
        const change=h.run
        h.run=()=>{change();if(g.index!==old)g.stage=g.index*10}
    }
}
function starLayers(n:number):Bindings{
    return {s_star_01:n>=1?{}:false,s_star_02:n>=2?{}:false,s_star_03:n>=3?{}:false}
}
function battle(g:Game){
    const {s,battle:a,replay}=g,w=s.w,h=s.h,x=w/2
    if(!a)return
    const seconds=Math.max(0,Math.ceil((timeLimit-a.tick)/rate))
    const time=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
    if(replay){
        drawBuilder(g,'BattleReplay',{onReturnHome:button('EndBattle',()=>g.leave()),
            l_overallDamage:label('Destruction',a.percent+'%',106),...starLayers(a.stars)})
        s.text('Opponent',a.m.name,x,27,26,cream,3,285)
        s.text('Countdown','战斗回放   '+time,x,64,24)
        s.img('ArmyStrip','ui_ingame_peopleline',x,h-32,w,64)
    }else{
        const p=g.p,v=g.v,versus=a.m.level<0,end=button('EndBattle',()=>g.leave())
        const next=versus&&!a.applied&&!a.m.revenge
        drawBuilder(g,'PVP_Map',{
            onCancel:!a.applied?end:false,onEnd:a.applied?end:false,
            onNext:next?button('NextOpponent',()=>{
                if(g.net)g.net.act('nextOpponent')
                else g.fight(a.m.level===-8?-1:a.m.level-1)
            }):false,l_seek_playergold:false,soldiersIcon_bg:{id:'ArmyStrip',w},
            s_gold:{fill:p.gold/v.cap('gold')},s_potions:{fill:p.food/v.cap('food')},
            l_gold:label('gold',number(p.gold),137),l_potions:label('food',number(p.food),137),
            l_gem:label('gems',number(p.gems),102),l_goldmax:label('goldMax','上限 '+number(v.cap('gold')),151,16),
            l_potionsmax:label('foodMax','上限 '+number(v.cap('food')),151,16),
            l_mplayerName:label('Opponent',a.m.name,268),l_mathplayer_lv:label('EnemyLevel',a.m.level>=0?a.m.level+1:'★',41),
            l_mplayerGold:label('Enemygold',number(a.m.gold-a.plunder(a.m.gold,true)),142),
            l_mplayerPotions:label('Enemyfood',number(a.m.food-a.plunder(a.m.food,false)),142),
            s_mplayerAddTrophy:versus?{}:false,s_mplayerCutTrophy:versus?{}:false,
            l_mplayerAddTrophy:versus?label('CupsWin','+'+(a.m.win??16)):false,l_mplayerCutTrophy:versus?label('CupsLoss',String(a.m.loss??-16)):false,
            l_countdown:{...label('Countdown',time,164,30),dy:13,color:seconds<30?red:white},
            l_tipHelp:!a.applied?label('DeployHint','选择兵种后点击空地投兵，长按可连续投放',493,22):false,
            l_tipWarning:false,l_overallDamage:label('Destruction',a.percent+'%',116),...starLayers(a.stars)
        })
        if(next){
            const cost=g.d.screens.PVP_Map.find(row=>row.name==='l_seek_playergold')!
            s.text('SearchFee',number(v.rules.cost),w-960+cost.x,h-cost.y,24,white,2,82)
        }
    }
    const ids=Object.keys(a.m.army).map(Number).filter(t=>a.m.army[t])
    const step=Math.min(94,(w-(replay?330:122))/Math.max(ids.length,1))
    ids.forEach((t,i)=>{
        const xx=22+(i+.5)*step,yy=h-(t===g.pickUnit?70:51),on=a.stock[t]>0
        const size=Math.min(86,step-3)
        if(t===g.pickUnit)s.img('Chosen','ui_public_bg3',xx,yy,size+10,size+11)
        s.button('Drop'+t,t<=10?'soldiers_Icon'+(on?'':'_Disabled')+t:'ui_map_icon_magic',xx,yy,size,size,()=>{if(!replay&&on)g.pickUnit=t},on)
        s.text('Stock'+t,'×'+a.stock[t],xx,yy-size*.4,23,yellow,3)
        if(t>10)s.text('SpellName'+t,g.v.unit(t).name.slice(0,2),xx,yy+20,15)
    })
    if(replay)s.action('Pause',g.paused?'继续':'暂停',w-236,h-49,118,()=>{g.paused=!g.paused})
    s.action('Speed',g.speed+' ×',w-83,h-49,114,()=>{g.speed=g.speed===4?1:g.speed*2})
    if(g.page==='finish'){
        s.hits=[];s.rect('FinishShade',x,h/2,w,h,0x17110e,156)
        s.img('Dialog','ui_public_bg0',x,h/2,534,258)
        s.text('FinishQuestion','结束本次战斗？',x,h/2-38,29,brown,0)
        s.action('Resume','继续战斗',x-114,h/2+55,190,()=>g.open('battle'))
        s.action('Settle','确认结束',x+114,h/2+55,190,()=>g.finish())
    }
}
function result(g:Game){
    const m=g.result!,s=g.s,x=s.w/2,y=s.h/2
    drawBuilder(g,'Over',{node2:{id:'Over'},s_win:m.stars?{}:false,s_with:m.stars?false:{},
        s_star1:m.stars>=1?{}:false,s_star2:m.stars>=2?{}:false,s_star3:m.stars>=3?{}:false,
        l_gold:label('Reward0',number(m.loot[0])),l_water:label('Reward1',number(m.loot[1])),
        l_cup:label('Reward2',number(m.cups)),onHome:button('Return',()=>g.home())})
    s.text('Score',m.name+'  ·  摧毁 '+m.percent+'%',x,y-288,26,cream)
    const troops=Object.keys(m.army).map(Number).filter(t=>m.orders.some(o=>o[1]===t))
    const sz=Math.min(63,696/troops.length)
    troops.forEach((t,i)=>{
        const xx=x+(i-(troops.length-1)/2)*(sz+4)
        s.img('Spent'+i,t>10?'ui_map_icon_magic':'soldiers_Icon'+t,xx,y+197,sz,sz)
        s.text('SpentCount'+i,'×'+m.orders.filter(o=>o[1]===t).length,xx,y+217,19,yellow)
    })
    s.action('HomeVillage','返回村庄',x,y+272,226,()=>g.home(),true,64)
}


function settings(g:Game){
    const {s,p}=g,x=s.w/2,y=s.h/2
    const toggle=(key:'music'|'sound')=>button(key,()=>{
        if(g.net)return g.net.act('toggle',{key},()=>g.soundtrack())
        p[key]=!p[key];g.soundtrack()
    })
    drawBuilder(g,'Settings',{
        onClose:button('Close',()=>g.back()),onMusicOn:p.music?toggle('music'):false,
        onMusicOff:p.music?false:toggle('music'),onWavOn:p.sound?toggle('sound'):false,
        onWavOff:p.sound?false:toggle('sound'),onHelp:button('GuideButton',()=>g.open('guide')),
        onAbout:button('About',()=>g.say('部落战争 · Looters   |   Cocos Creator 2.4.15')),
        onLogin:!g.net&&servedBySkynet()?button('Online',()=>location.reload()):false
    })
    s.action('NameEdit','改名',x-111,y-27,132,()=>g.open('rename'),true,51)
    if(g.net)s.action('Logout','退出账号',x+64,y-27,184,()=>g.net?.act('logout'),true,51)
    else if(!servedBySkynet())s.action('Profiles','切换村庄',x+64,y-27,184,()=>g.open('profiles'),true,51)
    if(!g.net&&servedBySkynet())s.action('Profiles','切换村庄',x+64,y+53,184,()=>g.open('profiles'),true,51)
    else s.action('Locate','回到大厅',x+64,y+53,184,()=>g.home(),true,51)
    s.text('Saved',g.net?p.name+'  ·  联机村庄 #'+g.net.id:p.name+'  ·  本机自动存档',x,y+209,19,brown,0,320)
}
function rename(g:Game){
    const change=()=>{
        const name=window.prompt('村庄名称（最多 10 个字）',g.p.name)?.trim().slice(0,10)
        if(!name)return
        if(g.net)return g.net.act('rename',{name},()=>g.home())
        g.p.name=name
        if(g.p.tutorial===10){g.p.stats.renamed=1;g.v.advance();g.home()}else g.back()
    }
    drawBuilder(g,'Account_1',{
        name_textfield:button('EditField',change),name_tiplabel:{...label('VillageName',g.p.name,234),dx:31,color:brown},
        name_tiplabel2:{...label('NameLimit','点击输入，最多 10 个字',280,20),color:brown},
        onOk:button('Rename',change)
    },'Rename',0,110)
    close(g,g.s.w/2+183,g.s.h/2-117)
}
function mail(g:Game){
    const {s,p}=g,x=s.w/2,y=s.h/2,defending=!!g.net&&g.defense
    const reports=defending?p.defense||[]:p.reports
    const switchTab=button('LogSwitch',()=>{
        if(!g.net)return g.say('联机村庄可以查看防守日志')
        g.defense=!g.defense;g.index=0;g.net.refresh()
    })
    drawBuilder(g,'Mail',{
        onDemolitionsDark:defending?false:switchTab,onDemolitionsLight:defending?button('DefenseTab',()=>{}):false,
        onJournalDark:defending?switchTab:false,onJournalLight:defending?false:button('AttackTab',()=>{}),
        onClose:button('Close',()=>g.back())
    })
    const grant=g.net?.grants[0]
    if(grant)s.action('ClaimGrant','领取 '+grant.amount+' 宝石',x+193,y-269,207,()=>{
        g.net?.act('claimGrant',{grant:grant.id},()=>g.say('补偿已到账'))
    },true,48)
    else s.text('ReportType',defending?'防守记录':'进攻记录',x+193,y-269,23,cream)
    if(!reports.length){
        s.img('Letter','ui_map_btn_box',x,y-65,126,120)
        s.text('Empty',defending?'暂时没有受到攻击':'还没有战报，出战后可以在这里观看回放',x,y+57,23,brown,0)
        s.action('Challenge','去进攻',x,y+163,206,()=>g.open('attack'))
    }
    reports.slice(2*g.index,2*g.index+2).forEach((m,i)=>{
        const won=defending?!m.stars:!!m.stars,yy=y-114+i*241
        const replay=button('Replay'+i,()=>g.begin(m,true))
        drawBuilder(g,'Mail_Item',{
            item_s_win:won?{}:false,item_s_lose:won?false:{},onReplay:replay,
            onNormalRevenge:defending&&!m.revenged?button('Revenge'+i,()=>g.fight(-1,g.index*2+i+1)):false,
            item_l_gold:label('LogGold'+i,number(m.loot[0]),82,19),item_l_shui:label('LogFood'+i,number(m.loot[1]),82,19),
            item_l_time:label('LogTime'+i,duration(m.ticks/rate),103,19),
            item_l_playername:label('EnemyName'+i,m.name+'   '+m.percent+'%',180,23),
            item_l_lv:label('LogLevel'+i,m.level<0?'★':m.level+1,42),
            node16:false,node24:false,l_enemy_levelandpvp:false,b_refresh:false,
            onRefresh:g.net?button('Refresh'+i,()=>g.net?.refresh()):false,
            s_star_01:{show:m.stars>0},s_star_02:{show:m.stars>1},s_star_03:{show:m.stars>2}
        },'Log'+i,62,yy-y-202)
        const spent=new Map<number,number>()
        for(const [,t] of m.orders)spent.set(t,1+(spent.get(t)||0))
        const step=Math.min(70,440/spent.size)
        Array.from(spent).forEach(([t,n],j)=>{
            const px=x-345+(j+.5)*step,key='LogUnit'+i+'_'+t
            s.fit(key,t>10?'ui_map_icon_magic':'soldiers_Icon'+t,px,yy,step-5,59)
            s.text(key+'Count','×'+n,px,yy+23,17,yellow)
        })
        s.text('LogCups'+i,m.cups>0?'+'+m.cups:m.cups,x+205,yy+8,21,brown,0,50)
        s.text('LogWhen'+i,new Date(m.when*1000).toLocaleDateString(),x+297,yy,18,brown,0,140)
        if(defending&&m.revenged)s.text('Revenge'+i,'已复仇',x+154,yy+65,21,brown,0)
    })
    pageArrows(g,Math.ceil(reports.length/2),y+267)
}
function tutorial(g:Game){
    const {s,v,p}=g,x=s.w/2,y=s.h/2
    const t=v.task
    if(!t)return
    const lines=g.taskLines(),line=lines[g.line]||lines[0]
    const right=line.enemy?1:-1
    const job=p.buildings.find(b=>b.t===t.t&&b.job)
    const action=g.line<lines.length-1?'继续':job?'查看工程':p.tutorial===1?'迎战':t.train?'打开兵营':t.t?(t.level>1?'升级大厅':'放置建筑'):p.tutorial===10?'设置名称':p.tutorial===12?'查看成就':'进入战役'
    s.img('LessonCard','ui_public_bg0',x,y,824,443)
    s.text('LessonTitle','第 '+(p.tutorial+1)+' / 13 步    '+t.name,x,y-195,25,cream)
    close(g,x+364,y-190)
    s.fit('Guide',right>0?'t_role_thief':p.tutorial===0?'t_role_surprised':'t_role_normal',x+right*235,y+9,219,314)
    const cx=x-right*108
    const chunks:string[]=[]
    let rest=line.text
    while(rest.length>17){
        const from=Math.max(6,Math.floor(rest.length/2)-4)
        const split=rest.slice(from,17).search(/[。！？…，、]/u)
        let end=split<0?Math.min(17,Math.ceil(rest.length/2)):from+split+1
        while(/[。！？…，、]/u.test(rest.charAt(end)))end++
        chunks.push(rest.slice(0,end));rest=rest.slice(end)
    }
    chunks.push(rest)
    chunks.forEach((part,i)=>s.text('Story'+i,part,cx,y-83+i*39,24,brown,0,430))
    if(t.amount)s.text('LessonPrize','奖励   '+number(t.amount)+' '+currency[t.reward],cx,y+34,22,0x705207,0)
    if(t.train)s.text('Trained','训练完成   '+Math.min(t.train,p.stats.trained||0)+' / '+t.train,cx,y+34,22,0x705207,0)
    if(job)s.text('LessonTime',duration(job.finish-clock()),cx,y+75,19,brown,0)
    s.action('LessonNext',action,cx,y+131,233,()=>g.followTask(),true,68)
}
function awards(g:Game,x:number,y:number){
    const {p,v,s,d}=g
    const rows=[]
    for(let i=0;i<d.achievements.length;i+=3){
        let k=i
        while(k<i+2&&p.prizes.includes(k))k++
        rows.push(k)
    }
    rows.slice(g.index*5,g.index*5+5).forEach((k,i)=>{
        const item=d.achievements[k],yy=y-173+86*i
        const won=p.prizes.includes(k),n=v.progress(k),ready=n>=item.target&&!won
        stars(g,'Badge'+i,item.rank+Number(won),x-309,yy,27)
        s.text('Goal'+i,item.title,x-196,yy-9,22,brown,0,143)
        s.text('GoalXP'+i,'经验 +'+item.xp,x-196,yy+18,16,0x805225,0)
        s.bar('Progress'+i,x+29,yy,231,32,n/item.target)
        s.text('Value'+i,number(Math.min(item.target,n))+' / '+number(item.target),x+29,yy,18,white,2,200)
        s.action('Prize'+i,won?'已领取':item.gems+' 宝石',x+267,yy,162,()=>{
            if(!ready)return g.say(won?'已领取':'尚未达成')
            if(g.net)return g.net.act('reward',{index:k},()=>g.play('collect_diamonds_01'))
            if(v.claim(k))g.play('collect_diamonds_01')
        },ready)
    })
    pageArrows(g,Math.ceil(rows.length/5),y+243)
}
function other(g:Game){
    const {s,p,v,page}=g
    const titles:Partial<Record<Page,string>>={settings:'设置',mail:'战斗日志',profiles:'本机村庄',guide:'村庄指南',ranking:'本机战绩',achieve:'成就'}
    if(g.net){titles.ranking='玩家排名';titles.social='部落与好友';titles.mail=g.defense?'防守日志':'进攻日志'}
    const {x,y}=panel(g,titles[page]||'部落战争')
    if(g.net&&(page==='social'||page==='ranking'))return drawSocial(g,x,y)
    if(page==='guide'){
        s.fit('Guide','t_role_normal',x-227,y+29,244,414)
        const lines=['拖动地图，滚轮或双指缩放。','点建筑再拖动，可以调整位置。','点击矿场或农场的气泡收集产出。','商店里可以建造兵营和防御塔。','点击进攻，在敌方建筑外侧投兵。','战斗结束后，从信封查看回放。']
        lines.forEach((t,i)=>s.text('GuideLine'+i,t,x+113,y-144+i*55,i?21:25,brown,0,460))
        s.action('Accept','返回村庄',x+113,y+208,237,()=>g.open('home'),true,68)
    }else if(page==='profiles'){
        s.text('SlotDescription','首格为新手村，其他村庄使用配套的八套前哨布局',x,y-199,21,brown,0)
        for(let i=0;i<9;i++){
            const cx=x+(i%3-1)*236,cy=y-96+Math.floor(i/3)*132
            s.button('Slot'+i,'ui_shop_dec',cx,cy,221,120,()=>g.switchSlot(i),i!==g.slot)
            s.fit('SlotHouse'+i,'build_town_hall_lvl'+Math.max(1,i),cx-58,cy,88,91)
            s.text('SlotName'+i,i?'前哨 '+i:'新手村',cx+45,cy-13,23,cream)
            s.text('SlotLoad'+i,i===g.slot?'当前村庄':'进入',cx+45,cy+26,17,brown,0)
        }
    }else if(page==='ranking'){
        const scores=[...p.reports].sort((a,b)=>b.stars-a.stars||b.percent-a.percent||a.ticks-b.ticks)
        s.text('Best','奖杯 '+p.cups+'     战役星数 '+count(p.stars)+' / 150',x,y-187,26,brown,0)
        if(!scores.length)s.text('NoLog','完成首场战斗后，这里将显示你的最佳战绩',x,y+12,22,brown,0)
        scores.slice(0,5).forEach((m,i)=>{
            const yy=y-104+i*72
            s.img('RankingBg'+i,'ui_info_bg4',x,yy,653,54)
            s.text('BestName'+i,(i+1)+'    '+m.name,x-287,yy,21,cream,2,210,0)
            stars(g,'Medal'+i,m.stars,x,yy,32)
            s.text('BestScore'+i,m.percent+'%    '+duration(m.ticks/rate),x+183,yy,21)
        })
    }else if(page==='achieve')awards(g,x,y)
}
export function drawHUD(g:Game){
    const {s,page}=g
    if(page==='home'){strip(g);toolbar(g);return}
    if(page==='battle'||page==='finish'){battle(g);return}
    s.rect('Shade',s.w/2,s.h/2,s.w,s.h,black,159)
    if(page==='tutorial')tutorial(g)
    else if(page==='unit')unitInfo(g)
    else if(page==='settings')settings(g)
    else if(page==='rename')rename(g)
    else if(page==='mail')mail(g)
    else if(page==='shop')shop(g)
    else if(page==='attack')attack(g)
    else if(page==='map')campaign(g)
    else if(page==='result')result(g)
    else if(g.active&&['info','upgrade','cancel','hurry'].includes(page))building(g,g.active)
    else if(['train','research','army'].includes(page))recruit(g)
    else other(g)
}

