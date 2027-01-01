import assert from 'node:assert/strict'
import { driver } from './market.mjs'
import { choose,project } from './field.mjs'

// 取实际绘制的红框中心，与地块的独立世界坐标投影对照。
async function previewAt(page,x,z) {
    const expected=await project(page,x,z,.16)
    const pixels=await page.evaluate(()=>new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>{
        const canvas=cc.game.canvas,gl=canvas.getContext('webgl'),rect=canvas.getBoundingClientRect()
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,colors=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,colors)
        let count=0,left=w,right=0,top=h,bottom=0
        for (let i=0;i<colors.length;i+=4) {
            if (colors[i]!==255 || colors[i+1]!==105 || colors[i+2]!==81) continue
            const x=(i/4)%w,y=Math.floor(i/4/w)
            count++
            left=Math.min(left,x);right=Math.max(right,x)
            top=Math.min(top,y);bottom=Math.max(bottom,y)
        }
        resolve({count,x:rect.left+(left+right+1)*rect.width/(2*w),y:rect.bottom-(top+bottom+1)*rect.height/(2*h)})
    })))
    assert.ok(pixels.count>40 && Math.hypot(pixels.x-expected.x,pixels.y-expected.y)<3,JSON.stringify({expected,pixels}))
    return pixels
}

export async function content(page,web,capture) {
    const {click,row,label,text,close,waitLabel}=driver(page,web)
    const key=k=>page.keyboard.press(k)
    async function snap(name) {
        await page.evaluate(()=>new Promise(done=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>requestAnimationFrame(()=>done(true)))))
        await capture(name)
    }
    const estate=()=>page.evaluate(()=>[cc.find('ValleyLand/Estate/Deed').active,cc.find('ValleyLand/Plots').children.length])
    const field=async (...names)=>{await click('Actions/Field');for(const name of names) await row(name)}
    await click('Pockets/Save');await row('进入试玩');await key('p');await key('p')
    assert.deepEqual(await estate(),[true,4])
    await snap('deed')
    await field('地契与工具','溪湾地契');await close()
    assert.equal(await label('Wallet/Cash'),'36')
    assert.deepEqual(await estate(),[true,4])
    await row('溪湾地契');await row('确认购地')
    assert.deepEqual(await estate(),[false,6])
    await field('地契与工具','已购溪湾')
    assert.equal(await label('Wallet/Cash'),'24')
    await close();await close()
    await choose(page,'I3')
    await snap('annex')
    await choose(page,'B2');await key('Space')
    await key('b');await row('蓄水池 × 1');await row('放到田间')
    await choose(page,'I3')
    assert.equal(await label('Tools/Use/UseName'),'无法放置')
    await snap('annex-preview')
    const preview=await previewAt(page,8.5,2.5)
    await key('f')
    assert.match(await label('Notice/Result'),/水池限主田/)
    await choose(page,'B2')
    await waitLabel('Tools/Use/UseName','确认建造')
    await key('f');await waitLabel('Tools/Edit/Action','收回水池')
    await choose(page,'I3')
    await field('果木与堆肥','种山梨树')
    await field('地契与工具','改装宽嘴')
    await field('地契与工具','加大水壶')
    await choose(page,'D5');await key('Space')
    await key('s');await row('购买樱桃萝卜种');await row('确认购买');await close()
    await key('b');await row('樱桃萝卜种 × 1');await row('装备种子')
    await key('f')
    await waitLabel('Tools/Use/SeedStock','樱桃萝卜')
    await key('p');await key('p')
    await waitLabel('Tools/Use/UseName','采收')
    await snap('radish')
    await key('f');await key('s')
    await row('出售樱桃萝卜');await row('确认出售');await close()
    const remaining=36-12-3-5-3-4+8
    assert.equal(await label('Wallet/Cash'),String(remaining))
    await choose(page,'I3')
    await waitLabel('Tools/Use/UseName','采果')
    await key('p');await key('f')
    await field('果木与堆肥','砍树')
    await field('果木与堆肥','扫落叶')
    await key('b');await row('落叶 × 1');await close();await close()
    await key('t');await key('ArrowRight');await key('Enter');await row('山梨品评')
    await row('山梨 1 号');await row('送评')
    await row('揭晓下一位');await row('跳过揭晓')
    const results=await text(),subtitle=await label('Sheet/Desk/Summary')
    assert.equal(results.length,5)
    assert.ok(results.some(([s])=>s.includes('我的山梨 1 号')))
    await snap('rank')
    await row('再看一遍');await row('跳过揭晓')
    await close();await row('回看山梨榜')
    assert.deepEqual(await text(),results)
    assert.equal(await label('Sheet/Desk/Summary'),subtitle)
    await close();await close();await close()
    await key('t')
    await click('Pockets/Save');await row('回到个人农场')
    await page.waitForFunction(()=>cc.find('ValleyLand/Plots').children.length===4)
    assert.deepEqual(await estate(),[true,4])
    return {results,subtitle,remaining,preview}
}
