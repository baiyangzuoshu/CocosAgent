import { i18nMgr } from "../i18n/i18nMgr";
import { GameData } from "../Model/M_Basics/GameData";
import { DMA_RarbageStation } from "../Model/M_instance/DMA_RarbageStation";
import { UI_Manager } from "./currency/UI_Manager";
import { UI_ObjectPool } from "./currency/UI_ObjectPool";
import { UI_PlayMS } from "./currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 垃圾 */
@ccclass("V_LaJiPre") export default class V_LaJiPre extends cc.Component {

    // onLoad () {}

    // start() {  }

    // update (dt) {}


    @property({ type: cc.Node, displayName: "Icon", tooltip: "" })
    Icon: cc.Node = null;

    /** 刷新计数 */
    updateCount: number = 0;

    update(dt) {
        this.updateCount += dt;
        if (this.updateCount > 90) {
            UI_ObjectPool.instance.Killed_CS_Enemy("LaJiPre", this.node);
        }
    }

    itemId: string = null;

    init(item) {
        this.updateCount = 0;
        this.itemId = item;
        UI_Manager.instance.loadNewReleaseOld(this.Icon, `texture/goods/%s`, this.itemId, false);
    }

    Btn_PickingGarbage() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        switch (DMA_RarbageStation.instance.PickingGarbage(this.itemId)) {
            case 0: // OK
                {

                    UI_PlayMS.instance.playSound("confirm");
                    UI_Manager.instance.AddFloatSprite(0.3, this.node, cc.find("Canvas/UIMap/LaJiZhan/Btn"), `texture/goods/${this.itemId}`, 1);
                    UI_ObjectPool.instance.Killed_CS_Enemy("LaJiPre", this.node);
                }
                break;
            case 1: // 已满
                {
                    UI_Manager.instance.AddFloatLabel(i18nMgr._getString("rarbageStation.Tips2"));
                }
                break;
        }
    }
}
