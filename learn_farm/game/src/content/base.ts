import type { Item } from './items.ts'
export const base: Record<string, Item> = {
    greensSeed: { name:'青菜种', buy:2, crop:{ product:'greens', growth:60, model:'leaf' } },
    beanSeed: { name:'藤豆种', buy:4, crop:{ product:'bean', growth:90, model:'pod', repeat:50 } },
    greens: { name:'小青菜', sell:5, icon:'#82b851' },
    bean: { name:'藤豆', sell:4, icon:'#dbaa26' },
    pond: { name:'蓄水池', buy:8 },
    leaves: { name:'落叶', sell:1 },
    oilseedSeed: { name:'油菜种', buy:3, unlock:5, crop:{product:'oilseed',growth:100,model:'bloom'} },
    oilseed: { name:'油籽', sell:5, icon:'#f7ba13' },
    oil: { name:'菜籽油', sell:18 },
    honey: { name:'蜂蜜', sell:9 },
    berry: { name:'浆果', sell:3 },
    wood: { name:'木柴', sell:2 },
    compost: { name:'基础堆肥', buy:3 },
    ash: { name:'草木灰', buy:1 },
    peat: { name:'腐殖土', buy:1 }
}
