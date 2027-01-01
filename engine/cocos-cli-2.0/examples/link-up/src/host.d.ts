// 仅描述 CP 宿主注入的接口。浏览器使用原工程 WebHLDDZSDKManager。
declare namespace hlddzSdk {
    interface Result<T = void> {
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
        expStrategies: number[]
        challengeStartResult?: { scoreKey: string, subScoreKey?: number }
    }
    function requestAuth(id: number): Promise<Result<PlayerAuth>>
    function recommendBuyDiamond(count: number): Promise<Result<RecommendBuyResult>>
    function buyDiamondByShopID(id: number): Promise<Result>
    function buyDiamond(): Promise<Result>
    function payDiamond(id: number, options: {payDiamondId: number, billNo: string}): Promise<Result<number>>
    function runFakeLink(url: string): Promise<void>
    function getExtraStr(): string
    function backToHLDDZ(): void
    function queryViewableAdCount(): number
    function getPlayerProfile(): unknown
    function showRewardedVideoAd(): Promise<Result>
    function shareMessage(text: string, options: object): Promise<Result>
    function onEnterFromShareLink(callback: Function): void
    function showShareRewardsGuide(): void
}
declare const platform: { isMiniGame(): boolean }
declare const wx: {
    vibrateShort(options: object): void
    getRankManager(): Record<'update' | 'getScore' | 'createChallenge' | 'onChallengeStart' |
        'offChallengeStart' | 'middleUpdate' | 'abort', (options: object) => void>
}
