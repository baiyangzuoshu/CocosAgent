import { createResources, gameStorage, startViewGame } from '@cocos/runtime/web'
import { Battle, STEP, type Level } from './battle'
import { Outpost } from './view'
import { child, caption, Display, pad } from './renderer'
import { palette } from './layout'
import { Controls } from './controls'
import { Effects } from './sound'

const resources = createResources({ views:{ Outpost } })
type Screen = 'home' | 'choose' | 'guide' | 'play' | 'pause' | 'won' | 'lost'
let screen:Screen = 'home', stage = 0, battle:Battle | undefined
const saveKey = 'iron-outpost.preview.v1'

startViewGame({
    scene:'IronOutpost',
    fit:'contain',
    resources,
    view:'Outpost',
    snapshot:()=>({ screen, stage:stage+1, score:battle?.score ?? 0, kills:battle?.killed ?? 0 }),
    async setup(root) {
        await resources.preload()
        const atlas = await resources.asset('sheet',cc.SpriteAtlas)
        const levels = (await resources.asset('levels',cc.JsonAsset)).json as Level[]
        const display = new Display(root,atlas)
        const fx = new Effects()
        const high = levels.map(()=>0)
        try {
            const saved = JSON.parse(gameStorage().getItem(saveKey) || '{}')
            fx.muted = saved.muted === true
            high.forEach((_,i)=>{ if (Number.isSafeInteger(saved.high?.[i])) high[i] = saved.high[i] })
        } catch { /* 存储不可用时仍可离线试玩。 */ }
        function save() {
            try { gameStorage().setItem(saveKey,JSON.stringify({ high, muted:fx.muted })) }
            catch { /* 本次会话继续使用内存分数。 */ }
        }
        const node = (path:string)=>child(root,path)
        const home = node('Home'), arena = node('Arena'), overlay = node('Overlay')
        const choose = node('Overlay/Choose'), guide = node('Overlay/Guide'), result = node('Overlay/Result')
        const lists = {
            home:['Start','Select','Help'].map(n=>child(home,n)),
            choose:[...[1,2,3,4,5].map(i=>child(choose,'List/Stage'+i)),child(choose,'Back'),child(choose,'Prev'),child(choose,'Next')],
            guide:[child(guide,'Back')],
            result:['Primary','Retry','Home'].map(n=>child(result,n))
        }
        let page=0, list:cc.Node[] = [], cursor = 0, accumulated = 0, time = 0, settle = 0
        const soundNodes = [node('Home/Audio'),node('Arena/HUD/Sound')]
        function speaker() {
            for (const n of soundNodes) {
                child(n,'Icon').getComponent(cc.Sprite)!.spriteFrame = atlas.getSpriteFrame(fx.muted?'mute':'sound')!
                caption(child(n,'Caption'),fx.muted?'静音 M':'音效 M')
            }
        }
        function toggle() {
            fx.muted = !fx.muted
            fx.unlock()
            fx.play('click')
            speaker()
            save()
        }
        function highlight(index:number) {
            cursor = (index+list.length)%list.length
            list.forEach((n,i)=>{
                const on = cursor === i
                n.getComponent(cc.Sprite)!.spriteFrame = atlas.getSpriteFrame(on?'focus':'plain')!
                child(n,'Caption').color = cc.color(...(on?palette.ink:palette.white))
                n.scale = on ? 1.035 : 1
            })
        }
        function show(next:Screen, selected=0) {
            screen = next
            input.reset()
            accumulated = 0
            home.active = next==='home' || next==='choose' || next==='guide'
            arena.active = !home.active
            overlay.active = next!=='home' && next!=='play'
            choose.active = next==='choose'
            guide.active = next==='guide'
            result.active = next==='pause' || next==='won' || next==='lost'
            list = next==='play' ? [] : next==='home' || next==='choose' || next==='guide' ? lists[next] : lists.result
            if (next==='choose') {
                page=Math.floor(selected/5)
                selected%=5
                caption(child(choose,'Head'),'选择关卡   '+(page+1)+' / '+Math.ceil(levels.length/5))
                levels.slice(page*5,page*5+5).forEach((level,i)=>{
                    const id=page*5+i
                    caption(child(list[i],'Caption'),pad(id+1)+'    '+level.title+'    '+(high[id] ? pad(high[id],5):'－－－'))
                })
            }
            if (result.active && battle) {
                const b=battle, final=stage===levels.length-1
                const lost = next==='lost', paused = next==='pause'
                caption(child(result,'Tag'),'第 '+pad(stage+1)+' 关   /   '+b.level.title)
                caption(child(result,'Head'),paused?'战斗暂停':lost?(b.baseHP?'装甲耗尽':'电台失守'):final?'要塞攻克':'防守成功')
                child(result,'Head').color = cc.color(...(lost?palette.red:palette.gold))
                caption(child(result,'Summary'),'击毁 '+b.killed+' / '+b.orders.length+'     得分 '+pad(b.score,6)+'     用时 '+Math.floor(b.time)+' 秒')
                caption(child(result,'Primary/Caption'),paused?'继续战斗':lost?'重新挑战':final?'选择关卡':'下一关')
                caption(child(result,'Retry/Caption'),lost?'选择关卡':'重新挑战')
            }
            if (list.length) highlight(selected)
        }
        function start(i:number) {
            stage = i
            battle = new Battle(levels[i])
            settle = 0
            show('play')
            display.begin(battle,stage)
        }
        function pause() {
            if (screen==='play' && !battle?.result) show('pause')
        }
        function activate(i:number) {
            fx.unlock()
            fx.play('click')
            if (screen==='home') {
                if (i===0) start(0)
                else if (i===1) show('choose',stage)
                else show('guide')
            } else if (screen==='choose') {
                if (i<5) start(page*5+i)
                else if(i===5) show('home',1)
                else show('choose',(levels.length+page*5+(i===6?-5:5))%levels.length)
            } else if (screen==='guide') show('home',2)
            else if (i===2) show('home')
            else if (screen==='lost' && i===1 || screen==='won' && i===0 && stage===levels.length-1) show('choose',stage)
            else if (i===1 || screen==='lost') start(stage)
            else if (screen==='pause') show('play')
            else if (screen==='won') start(stage+1)
        }
        function key(code:string) {
            if (code==='KeyM') { toggle(); return }
            if (code==='Escape'||code==='KeyP') {
                if (screen==='play') pause()
                else if (screen==='pause') show('play')
                else if (code==='Escape') show('home')
                return
            }
            if (!list.length) return
            if (['KeyW','ArrowUp','ArrowLeft','KeyA'].includes(code)) { highlight(cursor-1); fx.play('click') }
            if (['KeyS','ArrowDown','ArrowRight','KeyD'].includes(code)) { highlight(cursor+1); fx.play('click') }
            if (['Enter','NumpadEnter','Space','KeyJ'].includes(code)) activate(cursor)
        }

        const input = new Controls(node('Arena/HUD'),()=>screen==='play',key,()=>fx.unlock(),pause)
        for (const group of Object.values(lists)) group.forEach((n,i)=>{
            n.on('click',()=>{ if (list[i]===n) activate(i) })
            n.on('mouseenter',()=>{ if (list[i]===n) highlight(i) })
        })
        for (const n of soundNodes) n.on('click',()=>{ if (!overlay.active) toggle() })
        node('Arena/HUD/Pause').on('click',pause)
        speaker()
        show('home')

        function update() {
            const dt = Math.min(cc.director.getDeltaTime(),.15)
            time += dt
            if (home.active) display.home(time)
            if (screen!=='play'||!battle) return
            const b = battle
            accumulated += dt
            while (accumulated>=STEP) {
                accumulated -= STEP
                b.tick(input.read())
                if (b.result) settle += STEP
            }
            display.draw(b)
            for (const sound of b.sounds) fx.play(sound)
            b.sounds.length = 0
            if (b.result && settle>.55) {
                if (b.result==='won') {
                    high[stage] = Math.max(high[stage],b.score)
                    save()
                }
                show(b.result)
            }
        }
        const Driver = cc.Class({
            name:'IronOutpostDriver', extends:cc.Component,
            onEnable() { cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,update) },
            onDestroy() {
                cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,update)
                input.dispose()
                fx.close()
                resources.dispose()
            }
        })
        root.addComponent(Driver)
    }
})
