import { cellName } from '../farm/field'
import { phase, remaining } from '../farm/crops'
import { itemName, items, stepsPerSecond } from '../content/items'
import type { Game, Clock } from '../app/game'
import { diagnosis,type Mode } from './diagnosis'
import { obstruction } from '../farm/plots'
import { artwork } from './art'

export interface Choice {
    text: string
    detail: string
    act?: () => void
    accent?: boolean
}
export interface Sheet {
    title: string
    subtitle: string
    rows: Choice[]
    back?: () => void
    start?: number
    system?: boolean
    live?: () => void
}

export function hud(root:cc.Node, game:Game, clock:Clock) {
    const art=artwork()
    const node=(path:string) => path.split('/').reduce((p,key)=>p.getChildByName(key)!,root)
    const label=(path:string) => node(path).getComponent(cc.Label)!
    const panel=node('HelpPanel'), sheet=node('Sheet')
    const controls=['Brand','Progress','Help','Tools','Navigation','Zoom','Wallet','Pockets','WharfBar','Inspector','Actions'].map(node)
    for (const n of controls) if(n.name!=='Pockets' && n.name!=='Actions') art.apply(n)
    for (const path of [
        'Actions/Field','Actions/Works','Actions/Port','Hint','Pickup',
        'Tools/Undo','Navigation/TurnLeft','Navigation/Home','Navigation/TurnRight',
        'Zoom/Plus','Zoom/Minus','HelpPanel/Card','HelpPanel/Card/Close',
        'Pockets/Bag','Pockets/Shop','Pockets/Save','Sheet/Desk','Sheet/Desk/Leave',
        'Sheet/Desk/Prev','Sheet/Desk/Next','Notice'
    ]) art.apply(node(path))
    for (const key of ['West','Enter','East','Talk']) art.apply(node('WharfBar/'+key),'Primary')
    const cleanup:Array<()=>void>=[]
    function bind(path:string,action:()=>void) {
        const button=node(path)
        button.on('click',action)
        cleanup.push(()=>{ if (cc.isValid(button)) button.off('click',action) })
    }
    const fill=node('Progress/Fill'),undo=node('Tools/Undo')
    let locked=-1
    const mode:Mode={stop:-1,brush:'off',demo:false}
    function refresh(preview=false) {
        diagnosis(game,node,mode,locked)
        const tilled=game.soil.has(game.selected)
        const plant=game.plant, seed=game.seed
        const pond=game.pondAt(game.selected)!==undefined
        label('Tools/Cell').string=cellName(game.selected)
        label('Tools/Kind').string=plant?game.alive?phase(plant):'枯萎':obstruction(game,game.selected)||(tilled?'耕地':'草地')
        label('Tools/Edit/Action').string=preview?'取消放置':pond?'收回水池':plant?'作物详情':obstruction(game,game.selected)?'田间作业':tilled?'恢复草地':'开垦地块'
        label('Progress/Count').string='已开垦  '+game.soil.size+' / '+game.limit
        fill.active=game.soil.size>0
        if (fill.active) fill.width=132*game.soil.size/game.limit
        art.apply(node('Tools/PlotIcon'),tilled?'Soil':'Grass')
        art.apply(node('Tools/Edit'),tilled?'Restore':'Edit')
        undo.getComponent(cc.Button)!.interactable=game.canUndo && !preview
        undo.opacity=game.canUndo && !preview?255:82
        const ready=plant && game.alive && !remaining(plant)
        const valid=preview && game.preview().ok
        const use=node('Tools/Use')
        const status=preview ? (valid?'确认建造':'无法放置') : pond?'查看设施':
            plant ? (!game.alive?'清除枯株':ready?'采收':!game.bed.water?'缺水 · 去浇水':'还需 '+Math.ceil(remaining(plant)/stepsPerSecond)+' 秒') : seed?'播种':'选种'
        const caption=preview?'蓄水池 · 2 × 2':pond?'蓄水池':plant?itemName(items[plant.seed].crop!.product):
            seed?itemName(seed.item)+' × '+seed.count:'打开背包'
        label('Tools/Use/UseName').string=status
        label('Tools/Use/SeedStock').string=caption
        art.apply(use,ready?'Gold':(preview?!valid:(!tilled || plant))?'Quiet':'Primary')
        label('Wallet/Cash').string=game.data.cash>99999?Math.floor(game.data.cash/1000)+'k':String(game.data.cash)
        label('Wallet/Day').string='第 '+game.day+' 天'
        label('Wallet/Speed').string=clock.pause?'暂停':clock.speed+'×'
        // 菜单打开时世界仍在推进。重新读取当前页，保留翻页位置和短时操作回执。
        if (current?.live) {
            updating=true
            try { current.live() } finally { updating=false }
        }
    }
    // 按钮和菜单留白一并拦住世界输入。
    function blocks(p:cc.Point) {
        const x=p.x-cc.visibleRect.width/2, y=p.y-cc.visibleRect.height/2
        return panel.active || sheet.active || controls.some(n=>n.active && Math.abs(x-n.x)<=n.width/2 && Math.abs(y-n.y)<=n.height/2)
    }
    let noticeTimer=0
    function note(message:string) {
        window.clearTimeout(noticeTimer)
        node('Notice').active=!!message
        label('Notice/Result').string=message
        if (message) noticeTimer=window.setTimeout(()=>node('Notice').active=false,2100)
    }
    let current:Sheet|undefined
    let index=0
    let updating=false,receiptUntil=0
    const rowPath=(i:number)=>'Sheet/Desk/Rows/Row'+i
    function close() {
        sheet.active=false
        current=undefined
    }
    function show(info:Sheet, page=updating?index:info.start??0) {
        if (!updating) { note('');receiptUntil=0 }
        sheet.active=true
        current=info
        const pages=Math.max(1,Math.ceil(info.rows.length/6))
        index=Math.min(pages-1,Math.max(0,page))
        label('Sheet/Desk/Heading').string=info.title+(pages>1?'  '+(index+1)+' / '+pages:'')
        if (performance.now()>=receiptUntil) label('Sheet/Desk/Summary').string=info.subtitle
        for(let i=0;i<6;i++) {
            const path=rowPath(i), button=node(path)
            const row=info.rows[index*6+i]
            button.active=!!row
            if (!row) continue
            art.apply(button,row.accent?'Pick':row.act?'Row':'Read')
            button.getComponent(cc.Button)!.interactable=!!row.act
            label(path+'/Left'+i).string=row.text
            label(path+'/Right'+i).string=row.detail
        }
        node('Sheet/Desk/Prev').active=index>0
        node('Sheet/Desk/Next').active=index<pages-1
        label('Sheet/Desk/Leave/LeaveName').string=info.back?'返回':'回到田间'
    }
    function back() { if (current?.back) current.back(); else close() }
    for (let i=0;i<6;i++) bind(rowPath(i),()=>current?.rows[index*6+i]?.act?.())
    bind('Sheet/Desk/Prev',()=>{ if(current) show(current,index-1) })
    bind('Sheet/Desk/Next',()=>{ if(current) show(current,index+1) })
    bind('Sheet/Desk/Leave',back)
    bind('Sheet/Shade',close)
    refresh()
    bind('Inspector',()=>{locked=-1;node('Inspector').active=false})
    return { panel,sheet,blocks,node,mode,
        pin(id:number) {locked=id;node('Inspector').active=id>=0},
        status(text:string){receiptUntil=performance.now()+2100;label('Sheet/Desk/Summary').string=text},
        get pinned(){return locked},refresh,bind,show,close,back,note,
        get suspended() { return !!current?.system || panel.active },
        dispose() {
        window.clearTimeout(noticeTimer)
        cleanup.forEach(remove=>remove())
        art.dispose()
    }}
}
export type Hud=ReturnType<typeof hud>
