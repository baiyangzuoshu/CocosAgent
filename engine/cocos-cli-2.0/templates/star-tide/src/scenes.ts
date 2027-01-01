import { modules } from './modules/registry'
import { createRuntime, ModuleSlot, type AssetPool } from '@cocos/runtime'
import { game } from '../game.config'
import { Wallet } from './wallet'

export type Page = 'Harbor' | 'Logbook' | 'Activity'

export function createSession(assets: AssetPool, material: cc.Material | null) {
    const runtime = createRuntime({
        size: [game.width, game.height],
        material,
        frame: assets.frame,
        retain: assets.retain
    })
    const name = (globalThis as { cocosModule?: string }).cocosModule ?? 'merge'
    let back: () => void
    const slots = new Map<string, ModuleSlot>()
    function getModule(id: string) {
        if (!Object.hasOwn(modules, id)) throw new Error('未注册模块 ' + id)
        let slot = slots.get(id)
        if (!slot) {
            slot = new ModuleSlot(id, () => modules[id]({ runtime, assets, back: () => back() }))
            slots.set(id, slot)
        }
        return slot
    }
    return { runtime, assets, getModule, slot: getModule(name), wallet: new Wallet(),
        onBack(fn: () => void) { back = fn } }
}

export type Session = ReturnType<typeof createSession> & { go(page: Page): void }
