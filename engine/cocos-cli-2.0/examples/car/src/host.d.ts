// 仅描述 CP 宿主注入的接口。浏览器使用原工程 WebHLDDZSDKManager。
declare namespace hlddzSdk {
    interface Result<T = void> {
        unwrap(): T
        inspect(fn: (value: T) => void): void
        inspectErr(fn: (error: unknown) => void): void
    }
    interface RecommendBuyResult { shopid: number }
    interface PlayerAuth {
        userid: string
        sessionKey: string
        netType: number
        canBuyDiamond: number
        musicOn: number
        soundEffectOn: number
        extraStr: string
        channelId: number
        expStrategy?: number
        expStrategies: number[]
    }
    function requestAuth(id: number): Promise<Result<PlayerAuth>>
    function recommendBuyDiamond(count: number): Promise<Result<RecommendBuyResult>>
    function buyDiamondByShopID(id: number): Promise<Result>
    function buyDiamond(): Promise<Result>
    function payDiamond(id: number, options: {payDiamondId: number, billNo: string}): Promise<Result<number>>
    function backToHLDDZ(): void
    function queryViewableAdCount(): Promise<Result<number>>
    function playMusic(path: string, loop?: boolean): void
    function getPlayerProfile(): Promise<Result<{
        accountType: number, clientType: number, avatarUrl: string, diamondCount: number, nickName: string
    }>>
    function showRewardedVideoAd(): Promise<Result>
    function shareMessage(text: string, options: object): Promise<Result>
    function onEnterFromShareLink(callback: Function): void
    function showShareRewardsGuide(): void
}
declare const platform: { isMiniGame(): boolean, isMiniGameMac(): boolean, isMiniGameWin(): boolean }
declare const wx: {
    vibrateShort(options: object): void
}
