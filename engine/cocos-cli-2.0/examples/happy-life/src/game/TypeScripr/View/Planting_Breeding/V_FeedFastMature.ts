import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 耕田 果园 花圃 快速完成  */
@ccclass("V_FeedFastMature") export default class V_FeedFastMature extends cc.Component {

    // LIFE-CYCLE CALLBACKS:

    // 函数调用顺序为： onLoad -> onEnable -> start -> update -> lateUpdate -> onDisable -> onDestroy

    // onLoad () {}

    // start () { }

    // update (dt) {}

    // /**节点的 active 属性从 false 变为 true 时，会激活 onEnable 回调 */
    // onEnable() { }

    // /**所在节点的 active 属性从 true 变为 false 时，会激活 onDisable 回调 */
    // onDisable() {}

    // /**当组件或者所在节点调用了 destroy()，则会调用 onDestroy 回调 */
    // onDestroy() {}

    /** 图标 */
    @property({ type: cc.Node, displayName: "icon_", tooltip: "图标" })
    icon_: cc.Node = null;

    /** 倒计时 */
    @property({ type: cc.Node, displayName: "time_", tooltip: "倒计时" })
    time_: cc.Node = null;

    /** 宝石 */
    @property({ type: cc.Node, displayName: "Gem_", tooltip: "宝石" })
    Gem_: cc.Node = null;


    /** 计数 */
    _Count: number = 0;

    /** 回调函数 */
    _Block: Function = null;

    /** 数据 */
    _Data: any = null;

    /**
     * 初始化
     * @param Data 数据
     * @param block 回调
     */
    init(Data: any, block: Function) {

        this._Data = Data;
        this._Count = 0;
        this._Block = block;

        let itemId = this._Data.itemId;
        UI_Manager.instance.loadNewReleaseOld(this.icon_, `texture/goods/${itemId}`, null, false);
        let quickenTime = BasicsConfig.Item_config[itemId].quicken * 1000;
        let gem = Math.ceil((this._Data.endTime - GameData.instance.TimeServer) / quickenTime);
        this.Gem_.getComponent(cc.Label).string = `${gem}`;
        this.time_.getComponent(cc.Label).string = FuncCommon.formatTime2(this._Data.endTime - GameData.instance.TimeServer);

    }

    update(dt) {
        this._Count += dt;
        if (this._Count >= 3) {
            this._Data = null;
            this.node.active = false;
        }

        if (this._Data != null) {
            if (this._Data.endTime > GameData.instance.TimeServer) {

                let itemId = this._Data.itemId;
                let quickenTime = BasicsConfig.Item_config[itemId].quicken * 1000;
                let gem = Math.ceil((this._Data.endTime - GameData.instance.TimeServer) / quickenTime);
                this.Gem_.getComponent(cc.Label).string = `${gem}`;
                this.time_.getComponent(cc.Label).string = FuncCommon.formatTime2(this._Data.endTime - GameData.instance.TimeServer);
            } else {
                this._Data = null;
                this.node.active = false;
            }
        }
    }

    /** 加速按钮 */
    AccelerationButton(e) {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }

        UI_PlayMS.instance.playSound("button");
        this._Block();
        this._Data = null;
        this.node.active = false;

    }

}
