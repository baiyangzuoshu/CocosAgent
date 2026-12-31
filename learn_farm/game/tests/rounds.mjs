import assert from 'node:assert/strict'
import { choose } from './field.mjs'
import { driver } from './market.mjs'

// 同一农场连续经营。每轮卖一份、补种一粒，不重置余额或跳过作物生长。
export function rounds({page,mode,web}) {
    assert.equal(mode,'webgl')
    const {click,label,waitLabel,row,close}=driver(page,web)
    let phase=0,turn=0
    return {
        repeat:true,
        async open({index}) {
            turn=index
            phase=0
            if (index===1) await click('Wallet')
            assert.equal(await label('Wallet/Cash'),String((turn-1)*3))
            return true
        },
        async step({capture}) {
            switch(phase++) {
                case 0:
                    await choose(page,['A1','H8','D4'][(turn-1)%3])
                    if (await label('Tools/Kind')==='草地') await click('Tools/Edit')
                    await waitLabel('Tools/Kind','耕地')
                    return 'till'
                case 1:
                    await click('Tools/Use')
                    await waitLabel('Tools/Use/UseName','采收')
                    await capture('grown')
                    return 'sow'
                case 2:
                    await click('Tools/Use')
                    await waitLabel('Tools/Kind','耕地')
                    return 'harvest'
                case 3:
                    await click('Pockets/Shop')
                    await row('出售小青菜')
                    await row('确认出售')
                    return 'sell'
                case 4:
                    await row('购买青菜种')
                    await row('确认购买')
                    await close()
                    return 'buy'
                default:return null
            }
        },
        async settle({metric}) {
            const cash=Number(await label('Wallet/Cash'))
            assert.equal(cash,turn*3)
            assert.equal(await label('Tools/Use/SeedStock'),'青菜种 × 2')
            metric('cash',cash)
            metric('harvest',1)
            return {ok:true}
        }
    }
}
