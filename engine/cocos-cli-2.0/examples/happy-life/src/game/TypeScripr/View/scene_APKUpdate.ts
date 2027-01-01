import { GameData } from "../Model/M_Basics/GameData";
import { httpServer } from "../Model/network/httpSever";
const { ccclass, property } = cc._decorator;
/** 更新APK */
@ccclass("scene_APKUpdate") export default class scene_APKUpdate extends cc.Component {


    @property({ type: cc.Node, displayName: "DialogLayer", tooltip: "提示框" })
    DialogLayer: cc.Node = null;

    @property({ type: cc.Node, displayName: "TipsTxt", tooltip: "提示文字" })
    TipsTxt: cc.Node = null;

    /*** 跳过按钮 */
    @property({ type: cc.Node, displayName: "CloseBtn", tooltip: "跳过按钮" })
    CloseBtn: cc.Node = null;

    /** 升级按钮 */
    @property({ type: cc.Node, displayName: "UPBtn", tooltip: "升级按钮" })
    UPBtn: cc.Node = null;


    /** 错误码 */
    errcode: number = 0;
    /** 服务端 apk 版本 */
    VersionNum: number = 0;

    // LIFE-CYCLE CALLBACKS:

    // onLoad () {}

    start() {
        let _this = this;
        this.DialogLayer.active = false;
        this.CloseBtn.active = false;
        this.UPBtn.active = false;
        this.VersionNum = 0;

        this.CloseBtn.on(cc.Node.EventType.TOUCH_END, function (event) {
            cc.director.loadScene('HotUpdateScene');
        }, this)

        this.UPBtn.on(cc.Node.EventType.TOUCH_END, function (event) {
            switch (this.errcode) {
                case 0:
                    {
                        cc.sys.openURL(`http://47.106.211.251:9089/apk/nzcyzn_${_this.VersionNum}.apk`);
                    }
                    break;
                case 1: // 失败
                    {
                        cc.game.end(); // 退出
                    }
                    break;
            }
        }, this)

        if (cc.sys.isNative) {
            this.httpPost();
        } else {
            cc.log("web 平台不需更新APK");
            cc.director.loadScene('HotUpdateScene');
        }

    }

    httpPost() {
        let _this = this;
        httpServer.httpPost("http://47.106.211.251:9059/user/getVersionInfo", null, function (rsp) {
            if (rsp.errcode == 0)  // 成功
            {
                _this.VersionNum = rsp.data.version;
                if (_this.VersionNum != GameData.instance.APKVersion) {
                    _this.TipsTxt.getComponent(cc.Label).string = "客户端发现新版本请更新！";
                    _this.DialogLayer.active = true;
                    if (rsp.data.type == 1) // 强制更新apk
                    {
                        _this.CloseBtn.active = false;
                        _this.UPBtn.active = true;
                        _this.UPBtn.x = 0;
                        cc.log("强制 更新APK");
                    } else {
                        _this.CloseBtn.active = true;
                        _this.CloseBtn.x = -150;
                        _this.UPBtn.active = true;
                        _this.UPBtn.x = 150;
                        cc.log("不强制 更新APK");
                    }
                } else {
                    cc.log("无需 更新APK");
                    cc.director.loadScene('HotUpdateScene');
                }
            }
            else if (rsp.errcode == 1)  // 失败
            {
                cc.log("错误");
                _this.TipsTxt.getComponent(cc.Label).string = rsp.sucess;
                _this.CloseBtn.active = false;
                _this.UPBtn.active = true;
                _this.UPBtn.x = 0;
            }
        })
    }

    // update (dt) {}
}
