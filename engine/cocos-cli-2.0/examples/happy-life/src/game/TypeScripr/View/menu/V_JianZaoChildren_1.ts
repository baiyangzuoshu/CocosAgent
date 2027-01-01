import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_FreightStation } from "../../Model/M_instance/DMA_FreightStation";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 建造 --  运货车辆  */
@ccclass("V_JianZaoChildren_1") export default class V_JianZaoChildren_1 extends UI_ctrl {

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

    Id: number = 0;

    init(index: number) {
        this.Id = index;
        /** 解锁 等级 */
        let unlockLevel = RoomConfig.freightStationCar_config[index].unlock;
        if (GameData.instance.MasterData.MainRoomLevel >= unlockLevel) // 已解锁
        {
            let ownState = DMA_FreightStation.instance.FreightCar_Data.own[index];

            if (ownState == -1)  //未购买
            {
                this.node.getChildByName("BtnBuy").active = true;
                this.node.getChildByName("BtnUsed").active = false;
                this.node.getChildByName("beingUsed").active = false;
                this.node.getChildByName("UnlockLevel").active = false;
                this.node.getChildByName("BtnBuy").getChildByName("Num").getComponent(cc.Label).string = FuncCommon.Funcformat_0(RoomConfig.freightStationCar_config[index].Price);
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

        this.node.getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`transportCar.Car${index}._Name`);
        this.node.getChildByName("describe_").getComponent(cc.Label).string = i18nMgr._getString(`transportCar.Car${index}._Describe`);
        let Txt1 = i18nMgr._getString("transportCar.attribute1");
        let Txt2 = i18nMgr._getString("transportCar.attribute2");
        let capacity = RoomConfig.freightStationCar_config[index].capacity;
        let Cycle = RoomConfig.freightStationCar_config[index].Cycle;

        this.node.getChildByName("capacity_").getComponent(cc.RichText).string = `<color=#ffffff><outline color= #000000 width=2 >${Txt1}</outline> </color><color=#642000>${capacity}</color>              <color=#ffffff><outline color= #000000 width=2 >${Txt2}</outline> </color><color=#642000>${Cycle}s</color>`;

        UI_Manager.instance.loadNewReleaseOld(this.node.getChildByName("Kuang").getChildByName("icon"), `texture/icon/icon_HuoYuanChe_${index}`, null, false);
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
        switch (DMA_FreightStation.instance.buyDeliveryCar(this.Id)) {
            case 0: // OK
                {
                    UI_Events.instance.emitEvents("V_JianZaoPre_FreightCarDetails", -1);
                    UI_Events.instance.emitEvents("V_FreightStationPre_RefreshUI_orderState");
                    UI_Events.instance.emitEvents("FreightStationAnimation", 2);
                }
                break;
            case 1: // 钞票不足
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
        switch (DMA_FreightStation.instance.replaceDeliveryCar(this.Id)) {
            case 0: // OK
                {
                    UI_Events.instance.emitEvents("V_JianZaoPre_FreightCarDetails", -1);
                    UI_Events.instance.emitEvents("V_FreightStationPre_RefreshUI_orderState");
                    UI_Events.instance.emitEvents("FreightStationAnimation", 2);
                }
                break;
            case 1: // 已装载货物  不可更换
                {
                    UI_Manager.instance.AddFloatLabel("已装载货物 不可更换");
                }
                break;
            case 2: // 运输中  不可更换
                {
                    UI_Manager.instance.AddFloatLabel("已装载货物 不可更换");
                }
                break;
            case 3: // 未领取奖励
                {
                    UI_Manager.instance.AddFloatLabel("未领取奖励 不可更换");
                }
                break;
            default: break;
        }

    }

}
