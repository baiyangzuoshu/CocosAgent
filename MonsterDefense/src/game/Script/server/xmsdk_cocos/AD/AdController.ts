// 沿用源码本地预览模式，直接完成奖励回调，不加载广告。
export default class AdController {
    static loadAd(_position: number, callback: Function, _failback?: Function) { callback?.() }
    static loadInsertAd(_position: number, callback: Function) { callback?.() }
    static loadInfoAd(_position: number, _width: number, _box: cc.Node, _isGdtMinAd = false) {}
    static hideInfoAd(_position: number) {}
    static preVideoAd(_position: number) {}
    static preViewAd(_position: number) {}
}
