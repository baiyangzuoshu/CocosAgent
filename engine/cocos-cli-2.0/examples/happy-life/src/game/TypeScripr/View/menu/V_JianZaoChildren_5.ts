import { i18nMgr } from "../../i18n/i18nMgr";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DME_Pet } from "../../Model/M_instance/DME_Pet";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 建造 -- 宠物  */
@ccclass("V_JianZaoChildren_5") export default class V_JianZaoChildren_5 extends cc.Component {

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
        cc.log(index)
        this.Id = index;
        if (DME_Pet.instance.Pet_Data[index] == 0) // 未购买
        {
            this.node.getChildByName("BtnBuy").active = true;
            this.node.getChildByName("beingUsed").active = false;
            this.node.getChildByName("BtnBuy").getChildByName("Num").getComponent(cc.Label).string = `${RoomConfig.Pet_config[index].gem}`;
        }
        else // 已购买
        {
            this.node.getChildByName("BtnBuy").active = false;
            this.node.getChildByName("beingUsed").active = true;
        }


        UI_Manager.instance.loadNewReleaseOld(this.node.getChildByName("Kuang").getChildByName("icon"), `texture/icon/icon_Pets_${RoomConfig.Pet_config[index].name}`, null, false);
        this.node.getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`buildShop.${RoomConfig.Pet_config[index].name}._Name`);
        this.node.getChildByName("describe_").getComponent(cc.Label).string = i18nMgr._getString(`buildShop.${RoomConfig.Pet_config[index].name}._Describe`);
    }


    Func_BuyPet() {
        UI_PlayMS.instance.playSound("button");
        switch (DME_Pet.instance.BuyPet(this.Id)) {
            case 0:
                {
                    this.init(this.Id);
                    UI_Events.instance.emitEvents("RefresPet");
                }
                break;
            case 1: // 宝石不足
                {
                    UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Gem_isUp"), function (JG) {
                        if (JG == true) {
                            UI_Events.instance.emitEvents("openRecharge_Gem");
                        }
                    })
                }
                break;
        }
    }


}
