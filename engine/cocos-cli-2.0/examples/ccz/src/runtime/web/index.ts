export { gameContext, type GameContext, type GameLifecycle } from '../game-context'
export { startWebGame, mountWebScene, screenResolution, screenInsets, type ScreenFit, type WebOptions } from './start'
export { startViewGame, type ViewGameOptions } from './view-game'
export { Piece, template, type PieceProps } from './layout'
export { createResources, type Catalog, type ResourceOptions } from './resources'
export { installCreatorMaterials } from './material'

import { gameContext } from '../game-context'

// 不提前读取 localStorage。Web 站点禁用存储时，仍由游戏自己的异常处理决定如何降级。
export function gameStorage() { return gameContext?.storage ?? window.localStorage }
export const gameTimeout: typeof window.setTimeout = (...args) =>
    gameContext ? gameContext.timeout(...args) : window.setTimeout(...args)
export const clearGameTimeout: typeof window.clearTimeout = id =>
    gameContext ? gameContext.clear(id) : window.clearTimeout(id)
