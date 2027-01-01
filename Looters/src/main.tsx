import { createResources, startViewGame } from '@cocos/runtime/web'
import { VillageView } from './view'
import { Game } from './game'
import type { Data } from './model'
const resources=createResources({views:{VillageView}})
let game:Game
startViewGame({
    scene:'Looters',size:[960,640],fit:'landscape',view:'VillageView',resources,pauseOnHide:true,
    snapshot:()=>game?.snapshot()||{},
    async setup(node){
        const [,config]=await Promise.all([resources.preload(),resources.asset('data',cc.JsonAsset)])
        const data=config.json as Data
        const frames=new Map<string,cc.SpriteFrame>()
        const sounds=new Map<string,cc.AudioClip>()
        await Promise.all(data.keys.map(async key=>frames.set(key,await resources.asset(key,cc.SpriteFrame))))
        await Promise.all(data.audio.map(async key=>sounds.set(key,await resources.asset(key,cc.AudioClip))))
        game=new Game(node,data,frames,sounds)
        game.start()
    }
})
