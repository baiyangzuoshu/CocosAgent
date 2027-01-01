import { ServerConfig, UrlConst } from '../UrlConst'
import NameTs from '../../common/NameTs'
import Ajax from '../ServerMgr/Ajax'

/** 仅使用本地玩法和存档。网络、统计、广告及账户操作均不调用原生桥。 */
export default class XMSDK {
    static openNetWorkCount = 0
    static initialize() {}
    static finishCocosLaunch() {}
    static getLiuHaiHeight() { return 0 }
    static getAppName() { return '塔防无敌' }
    static toast(text: string, _duration?: number, _pos?: number, _state?: number) {
        cc.director.emit(NameTs.Show_Toast, text)
    }
    static track(_event: object, callback?: Function) { callback?.() }
    static trackUserProperties(_event: object, callback?: Function) { callback?.() }
    static exitGame() { this.toast('关闭当前页面即可退出') }
    static authWechat() { this.toast('本地试玩不支持登录和提现') }
    static launchSceneSdkPage(_params: object) { this.toast('本地试玩不连接外部页面') }
    static showCustomerService() { this.toast('本地试玩不连接客服') }
    static cancelAccount() { this.toast('本地试玩未绑定账号') }
    static post(config: ServerConfig) {
        if (config.url === UrlConst.wallet_get) {
            const message = '本地试玩不支持提现'
            config.onSuccess?.({code: -1, data: null, message})
            config.onComplete?.()
            this.toast(message)
            return
        }
        this.getdataStr(config)
    }
    static getdataStr(config: ServerConfig) {
        Ajax.getdata(config)
    }
}
