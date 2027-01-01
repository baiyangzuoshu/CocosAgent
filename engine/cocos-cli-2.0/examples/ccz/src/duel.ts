import type { Game } from './main'
import type { Row } from './army'
import { gold, sideInk } from './layout'

// ArenaUnit tags are independent of the battlefield pose numbers. The script
// owns the duel outcome. These actions never inflict an extra battle hit.
const idle=(pose:number)=>({
    2:'SPC-4',4:'SPC-3',5:'SPC-1',7:'ATK-9',11:'MOV-10',12:'SPC-1'
} as Record<number,string>)[pose] || 'MOV-9'

export function drawDuel(app:Game,c:Row) {
    const {g,ui}=app, {duel,arena}=g.s
    if (!duel || !arena) return
    const stage=ui.image('BattleStartBg',0,0,960,640,ui.root,'Arena')
    const opening=c.InstructType===67
    const attack=c.InstructType===73 || c.InstructType===74
    const blocked=c.IsBlock || [1,2].includes(c.ArenaAttack1ActionTag)
    if (opening) {
        const badge=ui.image('VsBadge',0,16,202,138,stage)
        badge.scale=1.7
        cc.tween(badge).to(.21,{scale:1}).start()
    }
    duel.forEach((id,index)=>{
        const u=g.unit(id), a=arena[index], prev=c.before?.[index] || a
        const home=index?-237:237
        ui.text('Name'+index,g.name(id),home,213,32,index?sideInk[2]:gold,stage,0,'center',true)
        if (opening) {
            const face=ui.image(g.face(id),home*1.6,16,187,237,stage,'Portrait'+index)
            cc.tween(face).to(.26,{x:home}).start()
            return
        }
        if (!u || (!a.visible && !prev.visible)) return
        const actor=ui.node('Fighter'+index,prev.x,9,228,228,stage)
        const active=id===c.UnitID
        const moving=prev.x!==a.x
        const attacking=active && (attack || [8,9].includes(c.ArenaActionTag))
        const frames=new Map<string,cc.Node>()
        const pose=(name:string)=>{
            if (!cc.isValid(actor,true)) return
            for (const frame of frames.values()) frame.active=false
            if (!frames.has(name)) frames.set(name,ui.image('Unit'+g.skin(u)+name,0,0,228,228,actor))
            const frame=frames.get(name)!
            frame.active=true
            frame.scaleX=a.dir>0?-1:1
        }
        pose(idle(a.pose))
        if (a.fallen) { actor.opacity=87; actor.angle=-a.dir*76; return }
        if (!prev.visible) {actor.opacity=0;cc.tween(actor).to(.24,{opacity:255}).start()}
        if (!a.visible) {cc.tween(actor).to(.5,{opacity:0}).start(); return}
        if (moving) {
            pose('MOV-5')
            cc.tween(actor).to(.13,{x:(a.x+prev.x)/2}).call(()=>pose('MOV-6'))
                .to(.13,{x:a.x}).call(()=>pose(idle(a.pose))).start()
        }
        if (attacking) {
            const seq=cc.tween(actor).to(attack ? .26 : .025,{})
            for (let i=0;i<(a.pose===9?2:1);i++) {
                seq.call(()=>{pose('ATK-9');ui.sound.play('Se7.wav')}).to(.08,{})
                    .call(()=>pose('ATK-10')).to(.09,{x:a.x+32*a.dir})
                    .call(()=>pose('ATK-11')).to(.11,{x:a.x})
            }
            seq.call(()=>pose('MOV-9')).start()
        } else if (attack) {
            const dodge=c.ArenaAttack1ActionTag===4
            cc.tween(actor).to(.38,{}).call(()=>{
                pose(dodge?'MOV-6':blocked?'SPC-3':'SPC-1')
                ui.sound.play(blocked?'Se8.wav':'Se35.wav')
                if (blocked || c.IsCrit || dodge)
                    ui.text('Hit',dodge?'闪避':blocked?'格挡':'会心',0,133,23,gold,actor,0,'center',true)
            }).to(.1,{x:a.x-a.dir*(blocked?10:37),y:dodge?41:9}).to(.14,{x:a.x,y:9})
                .call(()=>pose('MOV-9')).start()
        }
    })
}
