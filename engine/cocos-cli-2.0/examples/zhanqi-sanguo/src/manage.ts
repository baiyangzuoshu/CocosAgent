import { gold,green,muted,paper,red,wrap } from './layout'
import { ids,clamp } from './model'
import type { Game } from './main'

export function manage(g:Game){
    const {p,c,s,route}=g
    const titles:Record<string,string>={heroes:'武 将',bag:'军 备',forge:'锻 造',shop:'商 店',recruit:'招募武将',codex:'武将图鉴',sign:'每日签到',tasks:g.tab?'每日任务':'主线任务',options:'设 置'}
    g.title(titles[route])
    p.text('铜钱  '+s.gold+'    元宝  '+s.jade,197,34,17,gold,348)
    p.panel(480,292,886,435)
    const commit=(msg:string)=>{c.persist();g.toast(msg)}
    if(route==='options'){
        const settings:[string,boolean,()=>void][]=[
            ['背景音乐',s.music,()=>{s.music=!s.music;g.music()}],
            ['游戏音效',s.sound,()=>{s.sound=!s.sound}],
            ['战场网格',s.grid,()=>{s.grid=!s.grid}]]
        settings.forEach(([label,on,fn],i)=>{
            const y=133+i*64
            p.text(label,363,y,20)
            p.button('Setting'+i,on?'已开启':'已关闭',596,y,137,()=>{fn();c.persist();g.render()},on?1:3)
        })
        p.text('战斗速度',363,325,20)
        p.button('Speed',s.speed+' 倍',596,325,137,()=>{s.speed=s.speed%3+1;c.persist();g.render()})
        p.text('当前主公　'+c.heroes[s.lord].name+'　·　已通关 '+Object.keys(s.clear).length+' 战　·　共获胜 '+s.wins+' 次',480,396,18,gold)
        p.text('进度自动保存在当前浏览器。粮草每五分钟恢复 1 点，上限 100。',480,454,16,muted)
        return
    }
    if(route==='sign'){
        c.refreshDay()
        const today=new Date(),month=today.getMonth()+1,signed=s.sign===today.toDateString()
        const rows=c.data.calendar.filter(r=>r.month===month)
        p.text(month+' 月签到　·　本月已签 '+s.days.length+' 天　·　累计 '+s.signs+' 天',480,103,19,gold)
        rows.forEach((r,i)=>{
            const x=112+i%8*105,y=159+Math.floor(i/8)*80,done=r.date<=s.days.length,now=r.date===s.days.length+(signed?0:1)
            const item=c.items[r.goodsID]
            p.box(x,y,98,74,now?'#784321':'#37231b',now?'#ffe486':'#775135',5)
            p.image('items/'+item.image_id,x+6,y-10,42,42)
            p.text(r.date,x-33,y-22,14,now?gold:muted,26)
            p.text(done?'已领取':item.name+' ×'+r.count,x,y+23,13,done?green:paper,93)
        })
        p.button('Collect',signed?'今日已签':'领取奖励',480,470,192,()=>g.toast(c.signIn()),signed?3:1,47)
        return
    }
    if(route==='tasks'){
        p.button('SwitchTasks',g.tab?'主线任务':'每日任务',758,36,145,()=>{g.tab=1-g.tab;g.page=0;g.render()},3,38)
        if(g.tab){
            const tasks=c.dailyTasks(),day=s.daily
            g.page=clamp(g.page,0,Math.max(0,Math.ceil(tasks.length/4)-1))
            p.text('活跃度 '+day.points,151,115,18,gold,145)
            c.data.net_task_lively.forEach((r,i)=>{
                const done=day.boxes.includes(r.lv),ready=!done&&day.points>=r.lively
                p.button('Chest'+r.lv,done?'已领取':r.lively+' 活跃宝箱',314+i*164,114,151,()=>{
                    const current=c.refreshDay()
                    if(current.boxes.includes(r.lv)||current.points<r.lively)return g.toast('宝箱尚不可领取')
                    current.boxes.push(r.lv)
                    c.give(ids(r.box)[0],ids(r.num)[0]||1)
                    commit('获得 '+c.items[ids(r.box)[0]].name)
                },ready?1:3,40)
            })
            if(!tasks.length)p.text('今日任务已完成',480,270,23,gold)
            tasks.slice(g.page*4,g.page*4+4).forEach(({task:t,desc,value,total,ready},i)=>{
                const y=183+i*75
                p.box(480,y,836,68,'#37241d','#805837',5)
                p.text(t.name,155,y,20,gold,144)
                p.text(desc+'　'+value+'/'+total,453,y-13,17,ready?green:paper,409)
                p.text('经验池 +'+t.exp_add+'　铜钱 +'+t.gold+'　活跃 +'+t.lively+'　'+c.items[ids(t.box)[0]].name,453,y+14,14,muted,421)
                p.button('Daily'+t.id,ready?'领取':'进行中',788,y,140,()=>g.toast(c.claimTask(t.id)),ready?1:3,41)
            })
            g.arrows(tasks.length,4,471)
            return
        }
        const open=c.liveCities().size-1
        const equipment=new Set([...Object.keys(s.inventory).map(Number).filter(i=>s.inventory[i]>0),...Object.values(s.heroes).flatMap(h=>h.slots)].filter(id=>id>0&&id<1000))
        const list=c.data.net_task_main.filter(t=>!s.tasks.includes(t.id))
        const tasks=[1,2,3].map(n=>list.find(t=>t.order===n)).filter(t=>!!t)
        if(!tasks.length)p.text('全部主线任务已完成',480,280,22,gold)
        tasks.forEach((t,i)=>{
            const r=c.data.net_task_case.find(x=>x.case===t.case)!
            const value=t.order===1?open:t.order===2?c.roster().length:equipment.size
            const ready=value>=r.num,y=158+i*130
            p.box(480,y,837,114,'#37241d','#805837',5)
            p.image('Task_box',124,y,78,72)
            p.text(t.name,247,y-22,21,gold)
            p.text(r.info+'   '+value+'/'+r.num,483,y-22,17,ready?green:paper,294)
            p.text('经验 +'+t.exp+'      铜钱 +'+t.gold+'      '+(c.items[ids(t.box)[0]]?.name||''),398,y+22,16,muted,445)
            p.button('Task'+t.id,ready?'领取':'进行中',775,y,147,()=>{
                if(!ready)return g.toast(r.info)
                s.tasks.push(t.id);c.playerXP(t.exp);s.gold+=t.gold;c.give(ids(t.box)[0],ids(t.num)[0]||1);commit('任务完成')
            },ready?1:3)
        })
        return
    }
    if(route==='shop'){
        const list=[1,2,3,4,5,11,13,16,19,101,103,105,6,7,9,10,12,14,15,17,18,20,21,22,2000,2001,2002,2003,2004,2005,2008,2009,2018,2020,2021,2022]
        list.slice(g.page*12,g.page*12+12).forEach((id,i)=>{
            const item=c.items[id],price=item.price
            const x=169+i%4*207,y=153+Math.floor(i/4)*116
            p.box(x,y,192,104,'#402b20','#7b5135',5)
            p.image('items/'+item.image_id,x-55,y-12,58,58)
            p.text(item.name,x+28,y-28,18,gold,99)
            const attr=id<2000?'属性':id===2018?'三星关卡扫荡':id===2005||id===2008?'解除异常':[2003,2004,2021,2022].includes(id)?'策略':'生命'
            p.text(attr+(item.power?' +'+item.power:''),x+27,y-5,14,paper,100)
            p.button('Buy'+id,'购买  '+price,x+2,y+30,153,()=>{
                if(s.gold<price)return g.toast('铜钱不足')
                s.gold-=price;c.give(id);c.progress(6);commit('获得 '+item.name)
            },1,32)
        })
        g.arrows(list.length,12,466)
        p.button('Exchange','10 元宝换 2000 铜钱',194,465,234,()=>{
            if(s.jade<10)return g.toast('元宝不足')
            s.jade-=10;s.gold+=2000;c.progress(3);commit('铜钱 +2000')
        },3,37)
        p.button('Supply','20 元宝换 50 粮草',762,465,222,()=>{
            if(s.jade<20)return g.toast('元宝不足')
            s.jade-=20;s.food+=50;c.progress(4);commit('粮草 +50')
        },3,37)
        return
    }
    if(route==='bag'||route==='forge'){
        const forging=route==='forge'
        const list=Object.keys(s.inventory).map(Number).filter(id=>s.inventory[id]>0&&c.items[id])
        const equipped=c.roster().flatMap(id=>s.heroes[id].slots.map((item,slot)=>({id,item,slot}))).filter(v=>v.item)
        const total=forging?equipped.length:list.length
        if(!total){
            p.text(forging?'请在武将界面给武将穿戴装备，再来强化。':'背包空空如也，前往商店购买装备。',480,243,21,paper)
            p.button('Goto',forging?'前往武将':'前往商店',480,341,194,()=>{g.hero=s.lord;g.go(forging?'heroes':'shop')})
            return
        }
        g.page=clamp(g.page,0,Math.ceil(total/15)-1)
        g.item=clamp(g.item,0,total-1)
        for(let i=0;i<15;i++){
            const index=i+g.page*15
            if(index>=total)break
            const id=forging?equipped[index].item:list[index],r=c.items[id]
            const n=p.group('Item'+index,114+i%5*96,159+Math.floor(i/5)*113,88,98)
            p.box(44,40,76,76,'#33211d',index===g.item?gold:'#895f40',6,n)
            p.image('items/'+r.image_id,44,40,63,63,n)
            p.text(forging?c.heroes[equipped[index].id].name:r.name,44,90,14,paper,89,n)
            if(!forging)p.text('×'+s.inventory[id],64,66,15,gold,47,n)
            p.click(n,()=>{g.item=index;g.render()})
        }
        const eq=equipped[g.item],id=forging?eq.item:list[g.item],r=c.items[id]
        p.box(717,276,326,337,'#171110','#765533',6)
        p.text(r.name,717,145,25,gold)
        p.image('items/'+r.image_id,717,212,83,83)
        wrap(r.info||'',17).slice(0,3).forEach((t,i)=>p.text(t,717,279+i*23,16,paper,290))
        if(forging){
            const h=s.heroes[eq.id],lv=h.up[eq.slot],price=(lv+1)*120
            p.text('强化 +'+lv+'     属性 '+(r.power+lv*r.up_val)+' → '+(r.power+(lv+1)*r.up_val),717,355,17,green)
            p.button('Upgrade','强化  '+price,717,405,184,()=>{
                if(lv>=20)return g.toast('已达强化上限')
                if(s.gold<price)return g.toast('铜钱不足')
                s.gold-=price;h.up[eq.slot]++;c.progress(7);commit('强化成功')
            })
        }else{
            const recipe=c.data.net_item_compose.find(o=>o.good_id===id)
            if(recipe)p.button('Compose','合成  '+s.inventory[id]+' / '+recipe.number,717,397,197,()=>g.toast(c.compose(id)))
            else if(c.data.zzz_openGoods.some(row=>row.item===id))p.button('Open','打开宝箱',717,397,171,()=>g.toast(c.openChest(id)))
            else if(r.price>0)p.button('Sell','出售  +'+Math.floor(r.price/2),717,396,173,()=>{
                s.inventory[id]--;s.gold+=Math.floor(r.price/2);c.progress(11);commit('已出售 '+r.name)
            },3)
        }
        g.arrows(total,15,472)
        return
    }

    const owned=route==='heroes',recruit=route==='recruit'
    if(recruit){
        p.button('DrawGold',c.refreshDay().free?'免费聚将':'铜钱聚将 '+c.data.draw_hero_sys[0].price,223,482,181,()=>g.toast(c.draw(false)),1,36)
        p.button('DrawToken','聚将令 ×'+(s.inventory[10004]||0),765,35,153,()=>g.toast(c.draw(true)),3,38)
    }
    const list=owned?c.roster():c.data.net_hero_list.map(v=>v.hid as number)
    if(!list.includes(g.hero))g.hero=list[0]
    list.slice(g.page*12,g.page*12+12).forEach((id,i)=>{
        const h=s.heroes[id],r=c.heroes[id]
        const n=p.group('Hero'+id,104+i%4*99,157+Math.floor(i/4)*111,90,104)
        p.head(r.face_id,45,41,76,n,h?.star||r.quality)
        if(g.hero===id)p.image('Public_icon_select',45,41,92,92,n)
        p.text(r.name,45,92,16,h?gold:muted,94,n)
        if(h)p.text('Lv.'+h.lv,46,66,13,paper,65,n)
        p.click(n,()=>{g.hero=id;g.render()})
    })
    const id=g.hero,h=s.heroes[id],book=c.book[id],hero=c.heroes[id]
    const stats=c.stats(id,h?.lv||1,!!h)
    p.box(662,285,466,382,'#221715','#825839',6)
    p.image('Hero_card0'+clamp(h?.star||hero.quality,1,5),550,257,212,290)
    p.image('portraits/'+hero.face_id,551,267,206,258)
    p.text((book?.TOP_party||'')+'　'+hero.name,771,135,23,gold,193)
    p.text((book?.TOP_job||c.job[hero.jobid].name)+'  '+(h?'Lv.'+h.lv:'未招募'),770,172,17,paper)
    p.text('★'.repeat(clamp(h?.star||hero.quality,1,5)),770,201,18,gold)
    for(const [i,t] of ['攻击 '+stats.atk+'　防御 '+stats.def,'精神 '+stats.int+'　爆发 '+stats.burst,'生命 '+stats.maxHp+'　策略 '+stats.maxMp].entries())p.text(t,772,238+i*26,16,paper,205)
    const skills=c.learn(id,150)
    skills.slice(0,3).forEach(({skill,at},i)=>{
        const x=705+65*i
        p.image('skills/'+skill.imgid,x,339,45,45)
        p.text(skill.name,x,374,13,paper,61)
        p.text('Lv.'+at,x,393,12,at<=(h?.lv||1)?green:muted,60)
    })
    if(owned){
        p.button('Experience','经验池 '+s.xpPool,758,36,168,()=>{
            if(h.lv>=150)return g.toast('等级已满')
            const need=c.data.net_hero_exp[h.lv-1].exp-h.xp
            if(s.xpPool<need)return g.toast('升级需要 '+need+' 武将经验')
            s.xpPool-=need;h.xp=0;h.lv++;c.progress(12)
            commit(hero.name+'提升至 '+h.lv+' 级')
        },3,38)
        p.text('经验 '+h.xp+' / '+c.data.net_hero_exp[h.lv-1].exp,552,380,15,gold)
        for(let slot=0;slot<2;slot++){
            const cur=h.slots[slot]
            const gear=Object.keys(s.inventory).map(Number).filter(n=>{
                const v=c.items[n]
                return n<1000&&v&&s.inventory[n]>0&&c.equip[hero.jobid]?.[v.itid]&&(v.itid>=50?1:0)===slot
            }).sort((a,b)=>c.items[b].power-c.items[a].power)
            p.button('Equip'+slot,cur?c.items[cur].name+' +'+h.up[slot]:slot?'穿戴防具':'穿戴武器',533+165*slot,438,151,()=>{
                const next=gear[0]
                if(!cur&&!next)return g.toast('没有合适装备，请前往商店')
                if(cur)c.give(cur)
                if(next&&(!cur||c.items[next].power>c.items[cur].power)){s.inventory[next]--;h.slots[slot]=next}
                else h.slots[slot]=0
                commit(h.slots[slot]?'穿戴成功':'已卸下装备')
            },3,39)
        }
        p.button('Train','训练',834,438,93,()=>{
            if(h.lv>=150)return g.toast('等级已满')
            const price=100*h.lv
            if(s.gold<price)return g.toast('训练需 '+price+' 铜钱')
            s.gold-=price;h.lv++;commit('消耗 '+price+' 铜钱，等级提升至 '+h.lv)
        },1,39)
    }else if(recruit){
        const q=c.data.net_hero_quality[(h?.star||book.quality)-1]
        const n=h?q.rank_soul:q.call_soul
        const have=s.inventory[book.good_id]||0
        p.text('将魂  '+have+' / '+n,543,437,16,gold,158)
        p.button('Summon',h?'升星':'招募',691,438,101,()=>{
            if(h&&h.star>=5)return g.toast('已达最高星级')
            if(have<n)return g.toast('将魂不足，通关对应关卡可获得将魂')
            if(h&&s.gold<q.gold)return g.toast('升星需要 '+q.gold+' 铜钱')
            s.inventory[book.good_id]-=n
            if(h){s.gold-=q.gold;h.star++}else c.recruit(id)
            commit(h?'升星成功':'武将加入')
        },1,40)
        p.button('Obtain','获取',815,438,100,()=>{
            const w=c.levels[ids(book.hero_warid)[0]]
            if(w)g.pick(w)
            else g.toast('该武将暂无对应主线关卡')
        },3,40)
    }else wrap(hero.info,26).slice(0,2).forEach((v,i)=>p.text(v,663,425+i*24,16,paper,425))
    g.arrows(list.length,12,478)
}
