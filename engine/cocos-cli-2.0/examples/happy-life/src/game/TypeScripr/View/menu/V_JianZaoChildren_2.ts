import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DME_Decoration } from "../../Model/M_instance/DME_Decoration";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 建造 --  装饰  */
@ccclass("V_JianZaoChildren_2") export default class V_JianZaoChildren_2 extends UI_ctrl {

    // LIFE-CYCLE CALLBACKS:

    // 函数调用顺序为： onLoad -> onEnable -> start -> update -> lateUpdate -> onDisable -> onDestroy

    // onLoad () {}

    // start () { }

    // update (dt) {}

    // /**节点的 active 属性从 false 变为 true 时，会激活 onEnable 回调 */
    // onEnable() { }

    // /**所在节点的 active 属性从 true 变为 false 时，会激活 onDisable 回调 */
    // onDisable() {}

    // /**当组件或者所在节点


    _type: number = 0
    _Id: number = 0;

    init(Type: number, index: number) {
        this._type = Type;
        this._Id = index;

        /** 解锁 等级 */
        let unlockLevel = RoomConfig.Decoration_config[Type][index].unlock;
        if (GameData.instance.MasterData.MainRoomLevel >= unlockLevel) // 已解锁
        {
            let ownState = DME_Decoration.instance.Decoration_Data[Type][index];

            if (ownState == -1)  //未购买
            {
                this.node.getChildByName("BtnBuy").active = true;
                this.node.getChildByName("BtnUsed").active = false;
                this.node.getChildByName("beingUsed").active = false;
                this.node.getChildByName("UnlockLevel").active = false;
                this.node.getChildByName("BtnBuy").getChildByName("Num").getComponent(cc.Label).string = FuncCommon.Funcformat_0(RoomConfig.Decoration_config[Type][index].Price);
            }
            if (ownState == 0)  // 已购买未使用
            {

                this.node.getChildByName("BtnBuy").active = false;
                this.node.getChildByName("BtnUsed").active = true;
                this.node.getChildByName("beingUsed").active = false;
                this.node.getChildByName("UnlockLevel").active = false;
            }
            if (ownState == 1) // 使用中
            {
                this.node.getChildByName("BtnBuy").active = false;
                this.node.getChildByName("BtnUsed").active = false;
                this.node.getChildByName("beingUsed").active = true;
                this.node.getChildByName("UnlockLevel").active = false;
            }
        }
        else // 未解锁
        {
            this.node.getChildByName("BtnBuy").active = false;
            this.node.getChildByName("BtnUsed").active = false;
            this.node.getChildByName("beingUsed").active = false;
            this.node.getChildByName("UnlockLevel").active = true;
            this.node.getChildByName("UnlockLevel").getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString("unlockLevel", [`${unlockLevel + 1}`]);
        }

        this.node.getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`Decoration.sort${Type}_${index}._Name`);
        this.node.getChildByName("describe_").getComponent(cc.Label).string = i18nMgr._getString(`Decoration.sort${Type}_${index}._Describe`);

        UI_Manager.instance.loadNewReleaseOld(this.node.getChildByName("Kuang").getChildByName("icon"), `texture/icon/icon_zhuangshi${Type + 1}_${index + 1}`, null, false);

    }

    /** 购买方法 */
    FuncBuy() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        switch (DME_Decoration.instance.BuyDecoration(this._type, this._Id)) {
            case 0: // OK
                {
                    UI_Events.instance.emitEvents("V_JianZaoPre_decorateDetails", -1);
                    UI_Events.instance.emitEvents("Game_Ornament_Refresh_Public", this._type);
                }
                break;
            case 1: // 主房等级不足
                {
                    UI_Manager.instance.AddFloatLabel(i18nMgr._getString("MainRoomLevel_No"));
                }
                break;
            case 2: // 钞票不足
                {
                    UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                        if (JG == true) {
                            UI_Events.instance.emitEvents("openRecharge_Cash");
                        }
                    })
                }
                break;
            default: break;
        }
    }

    /** 使用方法 */
    FuncUsed() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        switch (DME_Decoration.instance.useDecoration(this._type, this._Id)) {
            case 0: // OK
                {
                    UI_Events.instance.emitEvents("V_JianZaoPre_decorateDetails", -1);
                    UI_Events.instance.emitEvents("Game_Ornament_Refresh_Public", this._type);
                }
                break;
        }

    }
}
