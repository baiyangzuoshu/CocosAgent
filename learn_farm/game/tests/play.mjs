import assert from 'node:assert/strict'
import { center, check, choose, inspect, project, root } from './field.mjs'
import { journey } from './journey.mjs'
import { depth } from './depth.mjs'
import { render } from './render.mjs'
import { content } from './content.mjs'
import { observation } from './observation.mjs'
import { firstIncome,driver } from './market.mjs'

const draw = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() =>
    requestAnimationFrame(() => resolve(true)))))

async function resize(page, width, height) {
    await page.setViewportSize({width,height})
    await page.waitForFunction(([w,h]) => {
        const frame = cc.view.getFrameSize()
        return Math.abs(frame.width-w)<2 && Math.abs(frame.height-h)<2 &&
            Math.abs(cc.visibleRect.width / cc.visibleRect.height - w/h) < .003
    }, [width,height])
    await draw(page)
}

function camera(page) {
    return page.evaluate(() => {
        const node = cc.find('FarmCamera'), cam = node.getComponent(cc.Camera)
        const {x,y,z} = node.position
        const round = n => +n.toFixed(4)
        return { position:[x,y,z].map(round), yaw:round(node.eulerAngles.y),
            pitch:round(-node.eulerAngles.x), size:round(cam.orthoSize) }
    })
}

async function inventory(page, session) {
    const scene = await page.evaluate(() => {
        const land = cc.find('ValleyLand')
        const sprites = cc.find('Canvas/FieldView').getComponentsInChildren(cc.Sprite)
        return {
            roots:cc.director.getScene().children.map(n=>n.name),
            cameras:cc.director.getScene().getComponentsInChildren(cc.Camera).length,
            meshes:land.children.filter(n=>n.getComponent(cc.MeshRenderer)?.mesh).map(n=>n.name),
            clods:cc.find('ValleyLand/SoilBurst').children.map(s=>s.children.filter(n=>n.getComponent(cc.MeshRenderer)?.mesh).length),
            textures:new Set(sprites.map(n=>n.spriteFrame?.getTexture()).filter(Boolean)).size,
            renderer:cc.game.renderType, engine:cc.ENGINE_VERSION
        }
    })
    const { result } = await session.send('Runtime.evaluate',{expression:'cc.game.canvas'})
    const { listeners } = await session.send('DOMDebugger.getEventListeners',{objectId:result.objectId})
    await session.send('Runtime.releaseObject',{objectId:result.objectId})
    const events = listeners.map(l=>l.type).filter(t=>t.startsWith('pointer') || t==='wheel').sort()
    assert.deepEqual(events,['pointercancel','pointerdown','pointerleave','pointermove','pointerup','wheel'])
    assert.deepEqual(scene.roots,['Canvas','FarmCamera','ValleyLand'])
    assert.equal(scene.cameras,2)
    assert.deepEqual(scene.clods,[6,6,6])
    assert.deepEqual(scene.meshes,['Banks','Woodland','Meadow','Buildings','Selection','Hover'])
    return {...scene,events}
}

async function drag(page, a, b, button='left') {
    await page.mouse.move(a.x,a.y)
    await page.mouse.down({button})
    await page.mouse.move(b.x,b.y,{steps:5})
    await page.mouse.up({button})
    await draw(page)
}

async function fullField(page, ui, capture) {
    // 首先开出两畦。继续逐格点满，检查边角、进度条与 16 位索引容量。
    const route = new Set(['B3','C3','D3','B4','C4','D4','F5','F6','G5','G6'])
    for (let row=1; row<=8; row++) for (const col of 'ABCDEFGH') route.add(col+row)
    let count = 0
    for (const id of route) {
        await choose(page,id)
        await check(page,id,count,false)
        await ui.click(page,'Tools/Edit')
        await check(page,id,++count,true)
        if (count===10 || count===64) {
            await page.waitForFunction(() => !cc.find('ValleyLand/SoilBurst').active)
            await capture(count===10 ? 'beds' : 'all')
        }
    }
    assert.equal(await page.evaluate(() => cc.find('Canvas/FieldView/Progress/Fill').width),132)
    for (let i=0; i<4; i++) await ui.click(page,'Navigation/TurnLeft')
    await draw(page)
    await choose(page,'A1')
    await check(page,'A1',64,true)
    await capture('reverse')
    return count
}

async function touchTrial(page, session, ui) {
    // 浏览器产生真实触点流，不直接调用控制器。CLI 的默认页面是桌面 Chromium。
    await session.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2})
    const send = (type,...touchPoints) => session.send('Input.dispatchTouchEvent',{type,touchPoints})
    const tap = async p => {
        await send('touchStart',{...p,id:1})
        await send('touchEnd')
        await draw(page)
    }
    await tap(await center(page,'B6'))
    await check(page,'B6',0,false)
    await tap(await ui.point(page,'Tools/Edit'))
    await check(page,'B6',1,true)
    const before = await camera(page)
    await send('touchStart',{x:140,y:411,id:1},{x:245,y:411,id:2})
    await send('touchMove',{x:95,y:383,id:1},{x:290,y:383,id:2})
    await send('touchEnd')
    await draw(page)
    const after = await camera(page)
    assert.ok(after.size < before.size)
    assert.notDeepEqual(after.position,before.position)
    assert.equal(after.yaw,before.yaw)
    await check(page,'B6',1,true)
    await session.send('Emulation.setTouchEmulationEnabled',{enabled:false})
    return {selected:'B6',before,after}
}

export async function play({ page, control, capture, mode, web }) {
    page.setDefaultTimeout(60000)
    control.setDefaultTimeout(60000)
    const ui = web.createUI(root)
    const click = name => ui.click(page,name)
    const [backend] = await Promise.all([web.ready(page,mode,root,90000),web.ready(control,mode,root,90000)])
    if (mode === 'canvas') {
        const reason = await page.evaluate(root => {
            if (cc.find('FarmCamera') || cc.find(root+'/Tools').activeInHierarchy) throw Error('降级页面误启用三维操作')
            const prompt = cc.find(root+'/Unsupported')
            if (prompt.activeInHierarchy) return prompt.getComponent(cc.Label).string
        },root)
        assert.match(reason,/WebGL/)
        await capture('fallback')
        return {backend,reason}
    }
    assert.equal(backend,'webgl')
    const session = await page.context().newCDPSession(page)
    await check(page,'D4',0,false)
    const startup = await inventory(page,session)
    const initial = await camera(page)
    await capture('start')
    const picks = []
    async function corners() {
        const trial = { viewport:page.viewportSize(), camera:await camera(page), points:[] }
        for (const id of ['A1','H1','A8','H8','D4','E5']) trial.points.push(await choose(page,id))
        picks.push(trial)
    }
    for (const [width,height] of [[1067,600],[1334,750]]) {
        await resize(page,width,height)
        await corners()
        await click('Navigation/TurnRight')
        await click('Zoom/Minus')
        await draw(page)
        const unframed = await camera(page)
        assert.equal(unframed.yaw,73)
        assert.ok(unframed.size > initial.size)
        await corners()
        await capture('turned-'+width)
        await click('Navigation/Home')
        assert.deepEqual(await camera(page),initial)
    }
    // 使外侧点紧邻最末一列。若误用钳制取整，E5 会跳到边缘。
    const outside = []
    for (const [x,z] of [[-.055,3.5],[8.055,3.5],[3.5,-.055],[3.5,8.055]]) {
        const p = await project(page,x,z)
        await page.mouse.click(p.x,p.y)
        await check(page,'E5',0,false)
        outside.push({x,z,selected:'E5'})
    }
    const edit = await ui.point(page,'Tools/Edit')
    const target = await center(page,'A1')
    await drag(page,edit,target)
    await check(page,'E5',0,false)
    assert.deepEqual(await camera(page),initial)
    await click('Help')
    await ui.wait(page,'HelpPanel')
    await capture('help')
    await page.keyboard.press('Space')
    await page.mouse.click(682,386)
    await page.mouse.wheel(0,-110)
    await ui.wait(page,'HelpPanel')
    await page.keyboard.press('Escape')
    await ui.wait(page,'HelpPanel',false)
    await check(page,'E5',0,false)
    assert.deepEqual(await camera(page),initial)

    const point = await center(page,'D4')
    await drag(page, point, {x:point.x+160,y:point.y-43})
    const rotated = await camera(page)
    assert.notEqual(rotated.yaw,initial.yaw)
    assert.notEqual(rotated.pitch,initial.pitch)
    await check(page,'E5',0,false)
    await page.mouse.wheel(0,-120)
    await page.waitForFunction(() => cc.find('FarmCamera').getComponent(cc.Camera).orthoSize < 5.25)
    const magnified = await camera(page)
    await drag(page,point,{x:point.x-90,y:point.y+42},'right')
    const panned = await camera(page)
    assert.notDeepEqual(panned.position,magnified.position)
    await choose(page,'C6')
    await check(page,'C6',0,false)
    await capture('panned')
    await click('Navigation/Home')

    // 读网格对象身份，区分移动选框与重建地表。
    const meshes = await page.evaluateHandle(() => Object.fromEntries([...cc.find('ValleyLand').children,...cc.find('ValleyLand/Plots').children]
        .map(n=>[n.name,n.getComponent(cc.MeshRenderer)?.mesh])))
    const changed = () => page.evaluate(before => [...cc.find('ValleyLand').children,...cc.find('ValleyLand/Plots').children]
        .filter(n=>n.getComponent(cc.MeshRenderer)?.mesh !== before[n.name]).map(n=>n.name),meshes)
    await choose(page,'D4')
    assert.deepEqual(await changed(),[])
    await click('Tools/Edit')
    await check(page,'D4',1,true)
    const replaced = await changed()
    // D4 的四个角刚好跨过四个分区。四个旧缓冲都应释放，河岸与建筑保持原网格。
    assert.deepEqual(replaced,['Block0','Block1','Block2','Block3'])
    assert.ok(await page.evaluate(before => [0,1,2,3].every(i=>before['Block'+i].subMeshes.length===0),meshes))
    await meshes.dispose()
    await page.waitForFunction(() => !cc.find('ValleyLand/SoilBurst').active)
    await capture('first-plot')
    await click('Zoom/Plus')
    await click('Zoom/Plus')
    await draw(page)
    await capture('close')
    await click('Navigation/Home')
    await choose(page,'H8')
    for (let i=0; i<4; i++) {
        await click('Tools/Edit')
        await check(page,'H8',2,true)
        await click('Tools/Edit')
        await check(page,'H8',1,false)
    }
    await choose(page,'D4')
    await click('Tools/Undo')
    await check(page,'H8',2,true)
    await click('Tools/Undo')
    await check(page,'H8',1,false)
    for (let i=0; i<6; i++) await click('Tools/Undo')
    await check(page,'H8',1,false)
    await click('Tools/Undo')
    await check(page,'D4',0,false)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Space')
    await check(page,'E4',1,true)
    await click('Tools/Undo')
    await check(page,'E4',0,false)
    assert.deepEqual(await inventory(page,session),startup)
    await resize(page,390,844)
    await choose(page,'H1')
    await capture('tall')
    const touch = await touchTrial(page,session,ui)
    await capture('pinch')
    await resize(page,1067,600)
    await click('Navigation/Home')
    await choose(page,'B6')
    await check(page,'B6',1,true)
    await check(control,'D4',0,false)
    let reload, filled, trip
    if (mode==='webgl') {
        await page.reload({waitUntil:'commit',timeout:90000})
        await web.ready(page,mode,root,90000)
        await check(page,'B6',1,true,false)
        reload = await inventory(page,session)
        assert.deepEqual(reload.events,startup.events)
        assert.deepEqual(reload.meshes,startup.meshes)
        assert.equal(reload.cameras,startup.cameras)
    }
    await resize(page,1334,750)
    if (mode==='offline') {
        await click('Pockets/Save')
        await driver(page,web).row('读取溪畔  ·  当前')
    }
    const economy=await firstIncome(page,web,capture)
    if (mode==='webgl') {
        const {row,label}=driver(page,web)
        await page.reload({waitUntil:'commit',timeout:90000})
        await web.ready(page,mode,root,90000)
        assert.equal(await label('Wallet/Cash'),'2')
        assert.equal(await label('Tools/Use/SeedStock'),'藤豆')
        await click('Pockets/Save')
        await row('新建南坡')
        await check(page,'D4',0,false)
        trip=await journey(page,web,capture)
        trip.depth=await depth(page,web,capture,control)
        trip.graphics=await render(page,web,capture)
        trip.content=await content(page,web,capture)
        filled=await fullField(page,ui,capture)
        trip.practice=await observation(page,web,capture)
        await check(control,'D4',0,false)
    }
    await session.detach()
    return {backend,startup,picks,outside,rotated,magnified,panned,replaced,touch,reload,filled,economy,trip}
}
