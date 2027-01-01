import type { AssetPool, Module, Runtime } from '@cocos/runtime'
import { createModule as merge } from './merge/public'

export interface ModuleContext { runtime: Runtime, assets: AssetPool, back(): void }
export const modules: Record<string, (context: ModuleContext) => Module> = {
    merge,
}
