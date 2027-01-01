// 本工程只启用源项目的 Web 分支。宿主平台不可用时绝不返回广告或交易成功。
import type { DeviceBaseInfo, PlayerAuth as Auth, PlayerProfile } from './game/sdk/hlddz-sdk'
export type PlayerAuth = Auth & { extraStr: string }
export interface RecommendBuyResult { shopid: number, lacknum: number, chargePrice: number, getDiamondNum: number }
interface Result<T> {
    inspect(fn: (data: T) => void): void
    inspectErr(fn: (err: {message: string}) => void): void
    isOk(): boolean
    unwrap(): T
}
function unavailable(...args: unknown[]): never {
    throw new Error('当前是 Web 版，宿主 SDK 不可用')
}
function host<T>(...args: unknown[]): Promise<Result<T>> {
    return Promise.reject(new Error('当前是 Web 版，宿主 SDK 不可用'))
}
export const platform = { isMiniGame: () => false }
export const getExtraStr = unavailable
export const playMusic = unavailable
export const stopMusic = unavailable
export const recommendBuyDiamond = host<RecommendBuyResult>
export const buyDiamondByShopID = host<void>
export const payDiamond = host<number>
export const backToHLDDZ = unavailable
export const onKeyCodeBack = unavailable
export const queryViewableAdCount = host<number>
export const requestAuth = host<PlayerAuth>
export const getCPGameFPSById = unavailable
export const getDeviceBaseInfo = host<DeviceBaseInfo>
export const getPlayerProfile = host<PlayerProfile & {accountType: number, clientType: number}>
export const showRewardedVideoAd = host<void>
export const shareMessage = host<void>
export const buyDiamond = host<void>
export const gameHaptic = unavailable
export const onEnterFromShareLink = unavailable
export const showShareRewardsGuide = unavailable
