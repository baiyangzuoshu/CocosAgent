import { i18nMgr } from "../../i18n/i18nMgr";
import { GameData } from "../../Model/M_Basics/GameData";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;

@ccclass("V_StorageRoomChildrenPre") export default class V_StorageRoomChildrenPre extends cc.Component {

    /** 分类ID */
    CategoryID: number = 0;
    /** 分类Id 数组 */
    sortArr: Array<any> = [];


    setData(CategoryID: number, index: number, sortArr: Array<any>,) {
        this.CategoryID = CategoryID;
        this.sortArr = sortArr;


        this.node.getChildByName("Btn").off(cc.Node.EventType.TOUCH_END, this.SelectedEvent, this);

        let itemId = GameData.instance.sortItem[this.sortArr[this.CategoryID]][index];
        let itemNum = DMA_StorageRoom.instance.ViewItemNumber(itemId);


        UI_Manager.instance.loadNewReleaseOld(this.node.getChildByName("icon"), `texture/goods/${itemId}`, null, false);
        this.node.getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${itemId}._Name`);
        this.node.getChildByName("Num_").getComponent(cc.Label).string = `x${itemNum} `;

        if (BasicsConfig.Item_config[itemId].Type != "material") {
            this.node.getChildByName("Btn")["TypeId"] = this.CategoryID;
            this.node.getChildByName("Btn")["PosId"] = index;
            this.node.getChildByName("Btn")["itemId"] = itemId;
            this.node.getChildByName("Btn").on(cc.Node.EventType.TOUCH_END, this.SelectedEvent, this);
        }

        this.node.getChildByName("JiaGe_").getComponent(cc.Label).string = ""; // GameData.instance.foodPrice[itemId].toFixed(2);
        if (itemNum <= 0) //库存小于0 不显示
        {
            this.node.active = false;
        }
    }

    /** 选中 事件 */
    SelectedEvent(e) {
        UI_PlayMS.instance.playSound("button");
        cc.log(e.target["TypeId"], e.target["PosId"], e.target["itemId"]);

        UI_Events.instance.emitEvents("V_StorageRoomPre_OPenChuShou", { itemId: e.target["itemId"], PosId: e.target["PosId"] })
    }

    // update (dt) {}
}
