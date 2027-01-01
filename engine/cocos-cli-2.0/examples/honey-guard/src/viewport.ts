import { screenInsets, type GameContext } from '@cocos/runtime/web'
import { H, W } from './maps'
import { child } from './painter'

// 原画的木条、风景与菜单分别布局。塔位、路径与战场始终共用原始坐标。
export function fitForest(root:cc.Node,ctx:GameContext){
    const grove=child(root,'Grove')
    const picture=grove.getComponent(cc.Sprite)!
    const texture=picture.spriteFrame.getTexture()
    const strip=(start:number,end:number)=>{
        const y=Math.round(start*texture.height/H)
        const h=Math.round(end*texture.height/H)-y
        return ctx.own(new cc.SpriteFrame(texture,cc.rect(0,y,texture.width,h)))
    }
    function layer(parent:cc.Node,name:string,frame:cc.SpriteFrame,h:number){
        const node=new cc.Node(name)
        const sprite=node.addComponent(cc.Sprite)
        sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        sprite.spriteFrame=frame
        node.setContentSize(W,h)
        node.parent=parent
        node.setSiblingIndex(0)
        return node
    }
    const wood=strip(1,25)
    picture.spriteFrame=wood
    const wallet=layer(grove,'WalletBoard',strip(0,111),111)
    const tabs=layer(grove,'TabBoard',strip(1181,H),153)
    const sky=layer(grove,'Clearing',strip(111,1181),1070)
    const backing=layer(root,'SafeEdges',wood,H)
    const offsets=new Map<cc.Node,number>()
    function shift(parent:cc.Node,dy:number,...names:string[]){
        for(const name of names){
            const n=child(parent,name)
            if(!offsets.has(n))offsets.set(n,n.y)
            n.y=offsets.get(n)!+dy
        }
    }
    function layout(){
        const frame=cc.game.canvas.getBoundingClientRect()
        if(!frame.width||!frame.height)return
        const safe=screenInsets()
        if(!safe)return
        const height=frame.height*W/frame.width
        const extra=(height-H)/2
        const top=extra-safe.top
        const bottom=extra-safe.bottom
        root.height=grove.height=backing.height=height
        wallet.y=H/2+top-wallet.height/2
        tabs.y=-H/2-bottom+tabs.height/2
        const a=wallet.y-wallet.height/2,b=tabs.y+tabs.height/2
        sky.y=(a+b)/2
        sky.scale=Math.max(1,(a-b+2)/sky.height)
        shift(grove,top,'Profile','Wallet')
        shift(grove,-bottom,'Tabs')
        shift(grove,sky.y-21,'Party','Portals')
        shift(grove,-bottom*.5,'Route')
        shift(grove,-bottom*.75,'Depart')
        shift(grove,-bottom*.9,'Advice')
        shift(root,Math.min(105,top),'Header','Lives','Gold','Wave','Speed','Pause','Exit','Summon','Sign')
        shift(root,-bottom,'Dock','Hint','Cards','Ready')
        for(const [screen,mask] of [['Overlay','Block'],['Atlas','Mask'],['Transit','Shield']]){
            child(child(root,screen),mask).height=height
        }
    }
    ctx.on(cc.view,'design-resolution-changed',layout)
    layout()
}
