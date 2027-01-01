// 最小大厅。所有进场按钮通过真实 TSX 节点响应点击。
import { Piece, template, startWebGame, mountWebScene, type WebOptions } from '@cocos/runtime/web'

const box = (window as any).boxM0
const games: Record<string,{name:string}> = (window as any).gameVersions
const [first,second] = Object.keys(games)
const label = (string: string, fontSize: number) =>
    ({ type:'Label', props:{ string, fontSize, lineHeight:fontSize+10, enableBold:true } })
const button = { type:'Button' }
const lobby = template(() =>
    <Piece name="Lobby" size={[750,1000]}>
        <Piece name="Title" at={[0,302,0]} size={[0,0]} tint={[152,235,202]} parts={[label('GAMEBOX',70)]}/>
        <Piece name="Sub" at={[0,222,0]} size={[0,0]} tint={[180,206,221]} parts={[label('共享引擎  /  2.4.15',26)]}/>
        <Piece name={first} at={[0,55,0]} size={[560,108]} tint={[255,213,120]}
            parts={[button,label(games[first].name+'    ›',48)]}/>
        <Piece name={second} at={[0,-90,0]} size={[560,108]} tint={[122,207,255]}
            parts={[button,label(games[second].name+'    ›',48)]}/>
        <Piece name="Check" at={[0,-330,0]} size={[490,86]} tint={[165,183,198]}
            parts={[button,label('测试加载失败与版本切换',26)]}/>
    </Piece>)

const options: WebOptions = {
    scene:'GameBox',size:[750,1000],fit:'contain',
    mount(root) {
        const tree = cc.instantiate(lobby)
        tree.parent = root
        // 本机示例只用矢量图形和系统字体，进入游戏前完全不请求子包。
        const g: any = tree.addComponent((cc as any).Graphics)
        const panel = (x: number, y: number, w: number, h: number, r: number, color: number[]) => {
            g.fillColor = cc.color(color[0],color[1],color[2])
            g.roundRect(x-w/2,y-h/2,w,h,r)
            g.fill()
        }
        panel(0,0,3000,3000,0,[13,28,40])
        panel(0,405,58,10,5,[152,235,202])
        panel(0,55,560,108,30,[60,50,37])
        panel(0,-90,560,108,30,[24,53,77])
        panel(0,-238,240,2,1,[47,70,86])
        for (const id of [first,second,'Check'])
            tree.getChildByName(id)!.on('click', () => box.select(id))
    }
}
const status = document.getElementById('status')!
box.show = (game: WebOptions = options) => mountWebScene(game, status, game.size!)
startWebGame(options).then(() => box.ready())
