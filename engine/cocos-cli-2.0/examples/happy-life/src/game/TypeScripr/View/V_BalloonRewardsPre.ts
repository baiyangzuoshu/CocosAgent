
import { i18nMgr } from "../i18n/i18nMgr";
import { FuncCommon } from "../Model/M_Basics/CommonFun";
import { GameData } from "../Model/M_Basics/GameData";
import { DMA_StorageRoom } from "../Model/M_instance/DMA_StorageRoom";
import GameSDK from "../Model/network/GameSDK";
import UI_ctrl from "./currency/UI_Ctrl";
import { UI_Events } from "./currency/UI_Events";
import { UI_Manager } from "./currency/UI_Manager";
import { UI_PlayMS } from "./currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 视频奖励气球 */
@ccclass("V_BalloonRewardsPre") export default class V_BalloonRewardsPre extends UI_ctrl {


    /** 0材料 1宝石 */
    typeID: number = 0;

    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("CloseGamePrefab", "BalloonRewardsPre");
    }

    /** 打开 初始化 */
    init(Data) {
        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;


        if (FuncCommon.probability(50, 100)) {
            this.typeID = 0;
        } else {
            this.typeID = 1;
        }


        if (this.typeID == 0) // 材料
        {
            this.node.getChildByName("DiBan").getChildByName("node").children[0].active = true;
            this.node.getChildByName("DiBan").getChildByName("node").children[1].active = true;
            this.node.getChildByName("DiBan").getChildByName("node").children[2].active = true;
            this.node.getChildByName("DiBan").getChildByName("node").children[3].active = false;
        }
        else // 宝石
        {
            this.node.getChildByName("DiBan").getChildByName("node").children[0].active = false;
            this.node.getChildByName("DiBan").getChildByName("node").children[1].active = false;
            this.node.getChildByName("DiBan").getChildByName("node").children[2].active = false;
            this.node.getChildByName("DiBan").getChildByName("node").children[3].active = true;
        }

        UI_Events.instance.emitEvents("CloseMask");
    }

    VideoViewing() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        let self = this;
        GameSDK.postEvent2("ads_start_position", 34);
        GameSDK.FcunVideoTsOc((Result) => {
            switch (Result) {
                case 0: // 未请求到视频
                    {
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                    }
                    break;
                case 1: // OK
                    {

                        UI_PlayMS.instance.playSound("confirm");
                        if (self.typeID == 0) // 材料
                        {
                            DMA_StorageRoom.instance.ModifyNum("material_MuCai", 3);
                            DMA_StorageRoom.instance.ModifyNum("material_DaoCao", 3);
                            DMA_StorageRoom.instance.ModifyNum("material_ShaZi", 3);
                            UI_Manager.instance.AddFloatSprite(0.5, self.node.getChildByName("DiBan").getChildByName("node").children[0], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_MuCai`, 3);
                            UI_Manager.instance.AddFloatSprite(0.5, self.node.getChildByName("DiBan").getChildByName("node").children[1], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_DaoCao`, 3);
                            UI_Manager.instance.AddFloatSprite(0.5, self.node.getChildByName("DiBan").getChildByName("node").children[2], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_ShaZi`, 3);
                        }
                        else // 宝石
                        {
                            GameData.instance.setGameGem(10);
                            UI_Manager.instance.AddFloatSprite(1.0, self.node.getChildByName("DiBan").getChildByName("node").children[3], cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, 10);
                        }

                        UI_Events.instance.emitEvents("CloseGamePrefab", "BalloonRewardsPre");

                        UI_Manager.instance.OpenPopup(0, i18nMgr._getString("popup_LQXG"), function () { });

                        GameSDK.postEvent2("ads_finish_position", 34);
                    }
                    break;
                case 2: // 用户主动取消
                    {
                        cc.log("用户主动取消");
                    }
                    break;
            }
        })
    }


}
