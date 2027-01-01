import type {Game} from './game'
import {brown,cream,white,yellow} from './layout'

type User={id:number,name:string,cups:number}
type Post={sender:number,name:string,content:string,created:number}
export type Community={
    ranking:User[],friends:(User&{accepted:number,sender:number})[],inbox:Post[],world:Post[]
    clan?:{name:string,id:number,leader:number},members?:{id:number,name:string,requested:number,donated:number}[]
    clans?:{id:number,name:string,size:number}[],chat?:Post[]
}

export function drawSocial(g:Game,x:number,y:number){
    const net=g.net!,s=g.s,c=net.social,me=net.id,ranking=g.page==='ranking'
    if(!c)return
    const tab=ranking?-1:g.section
    if(!ranking)for(const [i,title] of ['部落','好友','世界','部落聊天','信箱'].entries()){
        const xx=x+(i-2)*145
        s.action('Tab'+i,title,xx,y-196,138,()=>{g.section=i;g.index=0;net.refresh()},i!==tab,50)
    }
    const prompt=(title:string,run:(v:string)=>void)=>{
        const text=window.prompt(title)?.trim()
        if(text)run(text)
    }
    const action=(key:string,label:string,dx:number,run:()=>void)=>s.action(key,label,x+dx,y+208,188,run)
    const row=(i:number,title:string,sub:string,first?:[string,()=>void],second?:[string,()=>void])=>{
        const yy=y-117+i*63
        s.img('SocialRow'+i,'ui_info_bg4',x,yy,739,57)
        s.text('SocialName'+i,title,x-345,yy,19,cream,2,183,0)
        s.text('SocialMsg'+i,sub,x-145,yy,18,white,2,second?218:first?348:492,0)
        for(const [j,btn] of [first,second].entries())if(btn){
            s.action('Row'+i+'Btn'+j,btn[0],x+282-j*126,yy,117,btn[1],true,44)
        }
    }
    let pages=1
    function each<T>(list:T[],empty:string,draw:(item:T,index:number)=>void){
        pages=Math.max(1,Math.ceil(list.length/5))
        g.index=Math.min(g.index,pages-1)
        if(!list.length)s.text('NoMessages',empty,x,y,22,brown,0)
        list.slice(g.index*5,g.index*5+5).forEach(draw)
    }
    if(ranking){
        s.text('RankHelp','奖杯排名    ·    我的奖杯 '+g.p.cups,x,y-193,25,brown,0)
        each(c.ranking,'暂无排名',(u,i)=>{
            const f=c.friends.find(r=>r.id===u.id)
            row(i,(g.index*5+i+1)+'  '+u.name,'#'+u.id+'    '+u.cups+' 奖杯'+(u.id===me?'  ·  我':f?.accepted?'  ·  好友':''),
                u.id===me||f?undefined:['加好友',()=>net.act('friend',{peer:u.id})])
        })
    }else if(tab===0){
        const clan=c.clan
        if(clan){
            each(c.members||[],'暂无成员',(u,i)=>{
                const peer=u.id,owner=clan.leader===me
                row(i,u.name+(peer===clan.leader?' · 首领':''),'捐兵 '+u.donated+(u.requested?'  求援 '+u.requested+' 人':''),
                    peer!==me&&u.requested?['支援',()=>net.act('donate',{peer})]:undefined,
                    peer!==me&&owner?['移出',()=>{if(confirm('确认移出该成员？'))net.act('kick',{peer})}]:undefined)
            })
            s.text('Clan',clan.name+'  ·  #'+clan.id,x-226,y+207,21,brown,0,255)
            action('RequestTroops','请求援军',42,()=>net.act('request'))
            action('LeaveClan','退出部落',261,()=>{if(confirm('确定退出部落？最后一名成员离开后部落将解散。'))net.act('leaveClan')})
        }else{
            each(c.clans||[],'还没有部落，创建一个邀请好友加入吧',(u,i)=>row(i,u.name,'#'+u.id+'    成员 '+u.size+' / 50',['加入',()=>net.act('join',{clan:u.id})]))
            action('CreateClan','创建部落',-118,()=>prompt('部落名称（最多 12 个字）',name=>net.act('createClan',{name})))
            action('JoinClan','按编号加入',118,()=>prompt('输入部落编号',v=>net.act('join',{clan:Number(v)})))
        }
    }else if(tab===1){
        each(c.friends,'在玩家排名中选一名玩家添加好友',(u,i)=>{
            const peer=u.id
            row(i,u.name+' #'+peer,u.accepted?u.cups+' 奖杯':u.sender===me?'已申请':'请求添加好友',
                u.accepted?['写信',()=>prompt('给 '+u.name+' 写信（最多 60 字）',text=>net.act('mail',{peer,text}))]:
                u.sender!==me?['接受',()=>net.act('friend',{peer})]:undefined,
                [u.accepted?'删除':u.sender===me?'撤回':'拒绝',()=>{if(!u.accepted||confirm('确定删除好友？'))net.act('removeFriend',{peer})}])
        })
        action('AddFriend','按编号添加',0,()=>prompt('输入玩家编号',v=>net.act('friend',{peer:Number(v)})))
    }else{
        const inbox=tab===4,guild=tab===3
        each(inbox?c.inbox:guild?c.chat||[]:c.world,guild&&!c.clan?'加入部落后即可发言':'暂无消息',(m,i)=>{
            const peer=m.sender
            const time=new Date(m.created*1000).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})
            row(i,time+'  '+m.name,Array.from(m.content).length>19?Array.from(m.content).slice(0,18).join('')+'…':m.content,
                ['查看',()=>window.alert(m.name+'  #'+peer+'\n'+m.content)])
        })
        if(!inbox&&(!guild||c.clan))action('SendMessage','发言',0,()=>prompt('消息（最多 60 字）',text=>{g.index=0;net.act('chat',{guild,text})}))
    }
    if(pages>1){
        s.text('MessagePager',(g.index+1)+' / '+pages,x,y+166,18,brown,0)
        for(const sign of [-1,1]){
            const i=g.index+sign
            if(i<0||i>=pages)continue
            s.img('SocialPage'+sign,'ui_pvp_direction',x+104*sign,y+166,26,31,255,yellow,sign>0)
            s.hit('SocialPage'+sign,x+104*sign,y+166,52,41,()=>g.index=i)
        }
    }
}
