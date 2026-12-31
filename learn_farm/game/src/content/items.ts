// 所有时间均为模拟步，10 步为 1 秒。种子定义和收成定义可独立核价。
export interface Item {
    name: string
    buy?: number
    sell?: number
    crop?: { product: string, growth: number, repeat?: number }
}

export const items: Record<string, Item> = {
    greensSeed: { name:'青菜种', buy:2, crop:{ product:'greens', growth:60 } },
    beanSeed: { name:'藤豆种', buy:4, crop:{ product:'bean', growth:90, repeat:50 } },
    greens: { name:'小青菜', sell:5 },
    bean: { name:'藤豆', sell:4 },
    pond: { name:'蓄水池', buy:8 }
}
export const itemName = (id:string) => items[id]?.name ?? '未知物品'
export const soldHere = () => Object.keys(items).filter(k=>items[k].buy)
export const dayLength = 600
export const stepsPerSecond = 10
