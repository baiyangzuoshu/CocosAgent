import {startWebGame,mountWebScene,type WebOptions} from '@cocos/runtime/web'
import {shelf,type Game} from './shelf'
import {art} from './art'
const $=(id:string)=>document.getElementById(id)!
const status=$('status'), dialog=$('dialog'), shade=$('shade'), bar=$('bar'), surface=$('game') as HTMLCanvasElement
const api=window as any
const area=()=>$('stage').getBoundingClientRect()
const sdk=api.createBoxSDK({storage:localStorage,platform:{menu:()=>bar.getBoundingClientRect(),safe:()=>$('safe').getBoundingClientRect()}})
const system=cc as any
let game:Game|undefined, room:ReturnType<typeof shelf>, runtime:any, loader:any
let lastError='',volume=Number(sdk.settings.getItem('volume')??'1')
const button=(id:string,text:string,fn:()=>void,primary=false)=>{
    const b=document.createElement('button')
    b.textContent=text
    b.id=id
    if(primary)b.className='primary'
    b.onclick=fn
    dialog.appendChild(b)
}
function show(title:string,text='') {
    dialog.replaceChildren()
    const h=document.createElement('h2')
    h.textContent=title
    dialog.appendChild(h)
    const p=document.createElement('p')
    p.textContent=text
    p.id='info'
    dialog.appendChild(p)
    shade.hidden=false
    $('stage').inert=true
    $('chrome').inert=true
}
function dismiss(){
    shade.hidden=true
    $('chrome').inert=false
    $('stage').inert=false
    dialog.replaceChildren()
}
function announce(state:any) {
    document.body.dataset.state=state.state
    if(state.state==='playing'||state.state==='paused')bar.hidden=false
    if(state.state==='entering'||state.state==='loading') status.hidden=true
    if(state.state==='lobby')bar.hidden=true
    const dataset=surface.dataset
    for(const k of ['entries','exits','releases','errors','textures','dropped','cancelled','pending','timers'])dataset[k]=String(state[k])
    dataset.scripts=String(loader.read().scripts)
}
function progress(percent:number,text:string) {
    const p=$('load') as HTMLProgressElement
    if(!p||!$('info'))return
    p.value=percent
    $('info').textContent=text+' · '+percent+'%'
}
function fail(err:any,retry?:()=>void) {
    lastError=String(err?.message||err)
    show('暂时无法继续',lastError)
    if(retry)button('retry','重试',retry,true)
    button('close','关闭',dismiss)
}
// 引擎会重写画布的像素尺寸。启动前保留设备基准，横屏交换长短边。
const portrait:[number,number]=[surface.width,surface.height]
const landscape:[number,number]=[surface.height,surface.width]
document.body.style.setProperty('--portrait',String(portrait[0]/portrait[1]))
const lobbySize=()=>innerWidth>innerHeight?landscape:portrait
function fitView([w,h]:[number,number],width:number,height:number){
    if(!width||!height)return
    const policy=width*h>w*height?cc.ResolutionPolicy.FIXED_HEIGHT:cc.ResolutionPolicy.FIXED_WIDTH
    cc.view.setDesignResolutionSize(w,h,policy)
}
function fitLobby(){
    if(document.body.dataset.game)return
    const design=lobbySize()
    const canvas=system.Canvas.instance
    const previous=canvas?.designResolution
    if(canvas&&(previous.width!==design[0]||previous.height!==design[1])){
        canvas.designResolution=cc.size(...design)
    }
    fitView(design,innerWidth,innerHeight)
    room.repaint()
}
const options=():WebOptions=>({
    scene:'GameBox',size:lobbySize(),fit:fitLobby,
    mount:root=>room.mount(root)
})
function fitGame(){
    if(!game||!document.body.dataset.game)return
    let {width,height}=area()
    if(document.body.dataset.rotate && width<height)[width,height]=[height,width]
    fitView(game.resolution,width,height)
    system.Canvas.instance?.node.getComponent(cc.Widget)?.updateAlignment()
}
function layout(g:Game){
    room.dispose()
    document.body.dataset.game=g.id
    document.body.dataset.orientation=g.orientation
    // 2.4.15 的移动 Web 旋转由 cc.view 同时处理画布、视口和触摸坐标。
    if(system.sys.isMobile && g.orientation==='landscape'){
        document.body.dataset.rotate='true'
        system.view.setOrientation(system.macro.ORIENTATION_LANDSCAPE)
    }
    const cover=document.createElement('canvas')
    cover.width=390;cover.height=244
    art(cover.getContext('2d')!,g.id,0,0,390,244,false)
    document.body.style.setProperty('--cover','url('+cover.toDataURL()+')')
    bar.setAttribute('aria-label',g.name)
    bar.hidden=false
    // 子游戏内部切场景也会重设分辨率，旧场景的 Widget 已被销毁。
    const launch=()=>{
        cc.view.setResizeCallback(fitGame)
        fitGame()
    }
    launch()
    cc.director.on(system.Director.EVENT_AFTER_SCENE_LAUNCH,launch)
    const listener=()=>{if(runtime.read().state==='playing'||runtime.read().state==='paused'){
        if(document.hidden)runtime.pause('hidden');else runtime.resume('hidden')
    }}
    document.addEventListener('visibilitychange',listener)
    return ()=>{
        bar.hidden=true
        delete status.dataset.error
        document.removeEventListener('visibilitychange',listener)
        delete document.body.dataset.game
        delete document.body.dataset.orientation
        document.body.style.removeProperty('--cover')
        if(document.body.dataset.rotate){
            delete document.body.dataset.rotate
            system.view.setOrientation(system.macro.ORIENTATION_AUTO)
        }
        cc.director.off(system.Director.EVENT_AFTER_SCENE_LAUNCH,launch)
        cc.view.setResizeCallback(()=>{})
        fitView(lobbySize(),innerWidth,innerHeight)
    }
}
async function enter(g:Game){
    if(runtime.read().state!=='lobby')return
    game=g
    delete status.dataset.error
    show(g.name,'正在准备游戏')
    const p=document.createElement('progress')
    p.max=100;p.id='load'
    dialog.appendChild(p)
    button('cancel','取消',()=>{runtime.cancel().catch(()=>{})})
    try{
        if(await runtime.enter(g)){
            room.recent(g.id)
            applyVolume()
            surface.focus({preventScroll:true})
        }
        dismiss()
    }catch(err){fail(err,()=>enter(g))}
}
async function exit(restart=false){
    if(!game||!['playing','paused'].includes(runtime.read().state))return
    const g=game
    show('正在保存进度')
    try {
        await runtime.exit()
        game=undefined
        dismiss()
        if(restart)await enter(g)
    }catch(err){
        fail(err,()=>exit(restart))
    }
}
function applyVolume(){
    system.audioEngine.setMusicVolume(volume)
    system.audioEngine.setEffectsVolume(volume)
    runtime.setMuted(!volume)
}
function menu(){
    if(!game||!['playing','paused'].includes(runtime.read().state))return
    runtime.pause()
    const id=game.id
    show(game.name,'已暂停')
    button('resume','继续游戏',()=>{runtime.resume();dismiss()},true)
    button('collect',room.saved(id)?'取消收藏':'收藏游戏',()=>{room.like(id);menu()})
    button('sound',volume?'关闭声音':'开启声音',()=>{volume=1-volume;sdk.settings.setItem('volume',String(volume));applyVolume();menu()})
    if(document.fullscreenEnabled)button('fullscreen',document.fullscreenElement?'退出全屏':'全屏显示',()=>{
        const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
        task.then(menu).catch(()=>{$('info').textContent='当前浏览器不支持全屏'})
    })
    button('restart','重新进入游戏',()=>exit(true))
    button('return','返回大厅',()=>exit())
}
async function main(){
    const response=await fetch('games.json')
    if(!response.ok)throw Error('无法读取游戏目录')
    const catalog=await response.json()
    if(catalog.engine.version!==cc.ENGINE_VERSION)throw Error('游戏目录与引擎不匹配')
    room=shelf(catalog.games,sdk,enter)
    loader=api.createBoxLoader({cc,origin:location.origin,engine:catalog.engine.sha256,progress})
    api.CocosGameBox=Object.freeze({register:loader.register})
    runtime=api.createBoxRuntime({cc,acquire:loader.acquire,services:sdk.services,layout,changed:announce,
        show:(o:WebOptions)=>mountWebScene({...o,fit:fitGame},status,o.size!),
        lobby:()=>mountWebScene(options(),status,lobbySize())})
    $('back').onclick=()=>exit()
    $('menu').onclick=menu
    document.addEventListener('keydown',e=>{
        if(e.key!=='Escape')return
        if($('resume'))$('resume').click()
        else if($('cancel'))$('cancel').click()
        else if(game)menu()
    })
    await startWebGame(options())
    if(!status.dataset.error)announce(runtime.read())
}
main().catch(e=>fail(e,()=>location.reload()))
