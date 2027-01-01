export const size: [number,number] = [1334,750]

// 让可见区覆盖整个浏览器。窄屏保留按钮宽度，地块根据可见宽度缩放。
export function fitScreen() {
    const frame = cc.view.getFrameSize()
    const aspect = frame.width / frame.height
    const height = Math.max(size[1],720/aspect)
    cc.view.setDesignResolutionSize(height*aspect,height,cc.ResolutionPolicy.FIXED_HEIGHT)
}
export function positionHUD(root:cc.Node) {
    const { width, height }=cc.visibleRect
    const x=width/2, y=height/2
    const narrow=width<1130
    const at=(name:string,a:number,b:number)=>root.getChildByName(name)!.setPosition(a,b)
    at('Brand',-x+142,y-66)
    at('Progress',x-209,y-63)
    at('Help',x-59,y-63)
    at('Wallet',-29,y-(narrow?145:61))
    at('Pockets',-x+85,y-(narrow?252:238))
    at('Actions',x-97,y-(narrow?302:238))
    at('Can',x-145,y-(narrow?215:151))
    at('WharfBar',0,-y+78)
    const tight=width<810
    root.getChildByName('Hint')!.scale=tight?.78:1
    at('Hint',tight?-13:0,y-(narrow?224:128))
    at('Inspector',narrow && height<850?0:-x+154,narrow?y-449:y-459)
    at('Notice',0,-y+(narrow?355:156))
    at('Tools',0,-y+78)
    at('Navigation',-x+129,-y+(narrow?203:78))
    at('Zoom',x-62,-y+(narrow?238:111))
    root.getChildByName('HelpPanel')!.getChildByName('Backdrop')!.setContentSize(width+10,height+10)
    root.getChildByName('Sheet')!.getChildByName('Shade')!.setContentSize(width+10,height+10)
}
