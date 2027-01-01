import type { Item } from './items.ts'
export const styles=['leaf','pod','bloom','purple','root']
export function audit(table:Record<string,Item>) {
    for (const [key,value] of Object.entries(table)) {
        if (!value.name.trim()) throw Error('缺名称 '+key)
        for (const n of [value.sell,value.buy]) if (n!==undefined && (!Number.isSafeInteger(n) || n<=0)) throw Error('价格无效 '+key)
        const c=value.crop
        if (!c) continue
        if (key!==c.product+'Seed' || !table[c.product]?.sell) throw Error(key+' 收成引用错误 '+c.product)
        if (!styles.includes(c.model) || !/^#[a-f0-9]{6}$/i.test(table[c.product].icon??'')) throw Error(key+' 缺模型或图标')
        if (!value.buy || !Number.isSafeInteger(c.growth) || c.growth<1 || (c.repeat!==undefined &&
            (!Number.isSafeInteger(c.repeat) || c.repeat<1 || c.repeat>c.growth))) throw Error('作物周期或价格错误 '+key)
    }
}
