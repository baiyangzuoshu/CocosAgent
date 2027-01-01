import assert from 'node:assert/strict'
import path from 'node:path'
import {home} from '../tools/common.cjs'
import {engine} from '../tools/project.cjs'
import {createStore,inspect} from '../tools/box-store.cjs'
import {host} from '../tools/box-host.cjs'
import {checkBox,checkViewport} from '../tools/box-test.mjs'

// 只对自带的非黑底场景检查边缘像素。通用 box test 允许游戏自行绘制黑色背景。
async function edges(page){
    await checkViewport(page)
    const result=await page.evaluate(()=>new Promise(resolve=>{
        cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>{
            const gl=cc.game._renderContext,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
            const scan=(x,y,dx,dy)=>{
                const bytes=new Uint8Array(dx*dy*4)
                gl.readPixels(x,y,dx,dy,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
                let lit=0
                for(let i=0;i<bytes.length;i+=4)if(Math.max(bytes[i],bytes[i+1],bytes[i+2])>12)lit++
                return Math.round(100*lit/(dx*dy))
            }
            resolve({scene:cc.director.getScene().name,frame:[innerWidth,innerHeight],buffer:[w,h],
                edges:[scan(0,0,w,1),scan(0,h-1,w,1),scan(0,0,1,h),scan(w-1,0,1,h)]})
        })
    }))
    assert.ok(result.edges.every(p=>p>85),'画面边缘没有铺满 '+JSON.stringify(result))
    return result
}
async function resize({page,web,game,capture}){
    const car=game.orientation==='landscape'
    const shots=[]
    async function check(name){
        await page.waitForTimeout(550)
        const measured=await edges(page)
        if(game.id==='link-up'||game.id==='color-block-jam'){
            const clearance=await page.evaluate(designHeight=>{
                const base='Canvas/UIRoot/RootCanvas/MiddlePanel/'
                const root=cc.find(base+'UIMain')?.activeInHierarchy?cc.find(base+'UIMain'):cc.find(base+'UIGame')
                const canvas=cc.game.canvas,rect=canvas.getBoundingClientRect()
                const y=(node,localY)=>{
                    const world=node.convertToWorldSpaceAR(cc.v2(0,localY))
                    const p=cc.Camera.main.getWorldToScreenPoint(world)
                    return rect.bottom-p.y*cc.view.getScaleY()*rect.height/canvas.height
                }
                const top=y(cc.find('top',root),designHeight/2)
                const tool=cc.find('bottomBtn/bag/matchBtn',root)
                return {top:top-document.getElementById('bar').getBoundingClientRect().bottom,
                    bottom:tool?rect.bottom-y(tool,-tool.height/2):rect.bottom-y(cc.find('bottom',root),-designHeight/2)}
            },game.resolution[1])
            assert.ok(clearance.top>=-1&&clearance.bottom>=-1,game.id+' '+name+' 操作栏越界 '+JSON.stringify(clearance))
            measured.clearance=clearance
        }
        shots.push(measured)
        await capture(name)
    }
    await page.waitForTimeout(1000)
    await check('device')
    const tap=async(path,turned=false)=>{
        const p=await web.createUI('Canvas').point(page,path)
        if(turned){
            const {width,height}=page.viewportSize()
            await page.touchscreen.tap(width-p.y*width/height,p.x*height/width)
        }else await page.touchscreen.tap(p.x,p.y)
    }
    if(car){
        assert.ok(await page.evaluate(()=>cc.sys.isMobile&&cc.game.canvas.width>cc.game.canvas.height))
        await tap('UIRoot/RootCanvas/MiddlePanel/UIGame/node/new/guide',true)
        await page.waitForFunction(()=>cc.find('Canvas/UIRoot')._components.some(m=>m.carGoCount>0),null,{timeout:15000})
        await page.setViewportSize({width:1334,height:640})
        await check('landscape')
    }else if(game.id==='happy-life'){
        await tap('Node2/Button')
        await page.waitForFunction(()=>cc.director.getScene().name==='scene_Game')
    }else if(game.id==='honey-guard'){
        await tap('Forest/Grove/Depart')
        await page.waitForFunction(()=>!cc.find('Canvas/Forest/Grove').activeInHierarchy)
    }
    await page.setViewportSize({width:390,height:844})
    await check('phone')
    await page.setViewportSize({width:375,height:667})
    await check('short')
    await page.setViewportSize({width:640,height:1334})
    await check('restored')
    return shots
}
const games=['honey-guard','car','link-up','color-block-jam','happy-life']
const core=engine({}),ids=process.argv[2]==='--dist'?games:process.argv.slice(2)
assert.ok(ids.every(id=>games.includes(id)),'请指定已知示例游戏')
const snapshot=ids.length?{revision:0,packages:new Map(ids.map(id=>[id,inspect(path.join(home,'examples',id,'dist/bundle'),core)]))}:
    createStore(path.join(home,'.local/gamebox'),core).snapshot()
assert.ok([...snapshot.packages.keys()].every(id=>games.includes(id)),'自定义游戏请使用 box test')
const adapters=Object.fromEntries([...snapshot.packages.keys()].map(id=>[id,resize]))
console.log(await checkBox(await host(snapshot,core),{mobile:true,adapters,log:console.log}))
