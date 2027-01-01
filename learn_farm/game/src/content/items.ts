import { extra } from './extra.ts'
import { audit } from './audit.ts'
// 所有时间均为模拟步，10 步为 1 秒。种子定义和收成定义可独立核价。
export interface Item {
    name: string
    buy?: number
    sell?: number
    icon?: string
    unlock?: number
    crop?: { product: string, growth: number, model:string, repeat?: number }
}

import { base } from './base.ts'
export const items:Record<string,Item>={...base,...extra}
audit(items)
export const itemName = (id:string) => items[id]?.name ?? '未知物品'
export const soldHere = () => Object.keys(items).filter(k=>items[k].buy)
export const dayLength = 600
export const stepsPerSecond = 10
