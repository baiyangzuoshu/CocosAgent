import { maps, unlocked } from './maps'
import type { Save } from './battle'

import type { Player } from './player'

export const storage='honeygrove-defense-v1'
export function restore(raw:string|null) {
    let profile: { stars?:number[], level?:number, checkpoint?:Save, sound?:boolean, player?:Player }={}
    try { profile=JSON.parse(raw||'null')??{} }catch{}
    const stars=maps.map((_,i)=>{
        const value=profile.stars?.[i]
        return value===1||value===2||value===3?value:0
    })
    let level=profile.level??0
    if(!Number.isInteger(level)||!unlocked(level,stars))level=0
    // 老版本结束第三关后没有进行中的布防。更新后可直接续到第四关。
    if(profile.stars?.length===3&&stars[2]&&level===2&&!profile.checkpoint)level=3
    return {level,stars,player:profile.player,checkpoint:profile.checkpoint,sound:profile.sound!==false}
}
