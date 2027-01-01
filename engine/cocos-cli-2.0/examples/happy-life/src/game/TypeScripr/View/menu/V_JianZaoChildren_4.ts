import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_MessHallStation } from "../../Model/M_instance/DMA_MessHallStation";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/**  建造 -- 食堂桌椅  */
@ccclass("V_JianZaoChildren_4") export default class V_JianZaoChildren_4 extends UI_ctrl {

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

        if (GameData.instance.MasterData.messHallStationLevel == -1) // 未购买食堂
        {
            this.node.getChildByName("BtnBuy").active = false;
            this.node.getChildByName("BtnUsed").active = false;
            this.node.getChildByName("beingUsed").active = false;
            this.node.getChildByName("UnlockLevel").active = false;
            this.node.getChildByName("Unlock").active = true;
        }
        else    // 已购买食堂
        {
            this.node.getChildByName("Unlock").active = false;
            /** 解锁 等级 */
            let unlockLevel = RoomConfig.messHallStationTable_config[index].unlock;
            if (GameData.instance.MasterData.MainRoomLevel >= unlockLevel) // 已解锁
            {
                let ownState = DMA_MessHallStation.instance.TablesChairs_Data[index];

                if (ownState == -1)  //未购买
                {
                    this.node.getChildByName("BtnBuy").active = true;
                    this.node.getChildByName("BtnUsed").active = false;
                    this.node.getChildByName("beingUsed").active = false;
                    this.node.getChildByName("UnlockLevel").active = false;
                    if (RoomConfig.messHallStationTable_config[index].PriceType == 0) // 钞票购买
                    {
                        this.node.getChildByName("BtnBuy").getChildByName("cash").active = true;
                        this.node.getChildByName("BtnBuy").getChildByName("gem").active = false;
                    }
                    else // 宝石购买
                    {
                        this.node.getChildByName("BtnBuy").getChildByName("cash").active = false;
                        this.node.getChildByName("BtnBuy").getChildByName("gem").active = true;
                    }
                    this.node.getChildByName("BtnBuy").getChildByName("Num").getComponent(cc.Label).string = FuncCommon.Funcformat_0(RoomConfig.messHallStationTable_config[index].Price);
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
        }

        // 


        this.node.getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`MessHallStatio.table${index}._Name`);
        this.node.getChildByName("describe_").getComponent(cc.Label).string = i18nMgr._getString(`MessHallStatio.table${index}._Describe`);

        let Txt1 = i18nMgr._getString("MessHallStatio.attribute1");
        let Txt2 = i18nMgr._getString("MessHallStatio.attribute2");
        let Txt3 = i18nMgr._getString("MessHallStatio.attribute3");
        let Txt4 = i18nMgr._getString("MessHallStatio.attribute4");

        let Num1 = RoomConfig.messHallStationTable_config[index].MealFee;
        let Num2 = RoomConfig.messHallStationTable_config[index].num;
        let Num3 = RoomConfig.messHallStationTable_config[index].eatTime;
        let Num4 = RoomConfig.messHallStationTable_config[index].etcTime;

        let RichText = `<color=#ffffff><outline color= #000000 width=2 >${Txt1}</outline> </color><color=#642000>${Num1}</color>              <color=#ffffff><outline color= #000000 width=2 >${Txt2}</outline> </color><color=#642000>${Num2}</color>\n<color=#ffffff><outline color= #000000 width=2 >${Txt3}</outline> </color><color=#642000>${Num3}s</color>              <color=#ffffff><outline color= #000000 width=2 >${Txt4}</outline> </color><color=#642000>${Num4}s</color>`;
        this.node.getChildByName("capacity_").getComponent(cc.RichText).string = RichText;

        UI_Manager.instance.loadNewReleaseOld(this.node.getChildByName("Kuang").getChildByName("icon"), `texture/icon/icon_ZhuoYi${index}`, null, false);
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
        switch (DMA_MessHallStation.instance.BuyTablesChairs(this.Id)) {
            case 0: // OK
                {
                    UI_Events.instance.emitEvents("V_JianZaoPre_TablesChairsDetails", -1);
                    UI_Events.instance.emitEvents("Game_BuildingRefresh_CanGuanZhuoYi");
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
            case 3: // 宝石不足
                {
                    UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Gem_isUp"), function (JG) {
                        if (JG == true) {
                            UI_Events.instance.emitEvents("openRecharge_Gem");
                        }
                    })
                }
                break;
            case 4: // 未购买食堂
                {
                    UI_Manager.instance.AddFloatLabel("食堂未建造");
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
        switch (DMA_MessHallStation.instance.useTablesChairs(this.Id)) {
            case 0: // OK
                {
                    UI_Events.instance.emitEvents("V_JianZaoPre_TablesChairsDetails", -1);
                    UI_Events.instance.emitEvents("Game_BuildingRefresh_CanGuanZhuoYi");
                }
                break;
        }
    }
}
