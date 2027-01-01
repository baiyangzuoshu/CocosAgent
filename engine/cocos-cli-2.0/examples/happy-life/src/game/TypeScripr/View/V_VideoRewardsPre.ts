
import { i18nMgr } from "../i18n/i18nMgr";
import { FuncCommon } from "../Model/M_Basics/CommonFun";
import { GameData } from "../Model/M_Basics/GameData";
import { DMA_StorageRoom } from "../Model/M_instance/DMA_StorageRoom";
import GameSDK from "../Model/network/GameSDK";
import { UI_Events } from "./currency/UI_Events";
import { UI_Manager } from "./currency/UI_Manager";
import { UI_PlayMS } from "./currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 视频奖励 0宝石 1钞票  2材料 3体力 */
@ccclass("V_VideoRewardsPre") export default class V_VideoRewardsPre extends cc.Component {

    @property({ type: cc.Node, displayName: "Tittle_", tooltip: "标题" })
    Tittle_: cc.Node[] = [];


    @property({ type: cc.Node, displayName: "strTips", tooltip: "提示内容" })
    strTips: cc.Node = null;


    /** 类型 0宝石 1钞票  2材料 3体力  */
    _type: number = 0

    /** 钞票数量 */
    Cash: number = 0

    /** 宝石数量 */
    Gem: number = 0

    /**
     * 提示框
     * @param type 0宝石 1钞票  2材料 3体力
     * @param str  内容
     * @param block  回调函数
     */
    init(Data) {

        this._type = Data.MainType;
        this.Gem = 5;
        this.Cash = (500 + 100 * GameData.instance.MasterData.MainRoomLevel) * 2;

        for (let index = 0; index < 4; index++) {
            if (index == this._type) {
                this.Tittle_[index].active = true;
            } else {
                this.Tittle_[index].active = false;
            }
        }

        switch (this._type) {
            case 0: // 0宝石
                {
                    this.strTips.getComponent(cc.RichText).string = i18nMgr._getString("Gem_Recharge", [`${this.Gem}`, `${GameData.instance.videoCount.CountMaxNum - GameData.instance.videoCount.CountGem}`]);
                }
                break;
            case 1: // 1钞票
                {
                    this.strTips.getComponent(cc.RichText).string = i18nMgr._getString("Cash_Recharge", [`${this.Cash}`, `${GameData.instance.videoCount.CountMaxNum - GameData.instance.videoCount.CountCash}`])
                }
                break;
            case 2: // 2材料
                {
                    this.strTips.getComponent(cc.RichText).string = i18nMgr._getString("material_Recharge", [`${1}`])
                }
                break;
            case 3: // 3体力
                {
                    this.strTips.getComponent(cc.RichText).string = i18nMgr._getString("physical_Recharge", [`${5}`])
                }
                break;
        }


        UI_Events.instance.emitEvents("CloseMask");
    }

    Btn_No() {
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("CloseGamePrefab", "VideoRewardsPre");
    }

    Btn_Yes() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        switch (this._type) {
            case 0: // 0宝石
                {
                    GameSDK.postEvent2("ads_start_position", 31);
                }
                break;
            case 1: // 1钞票
                {
                    GameSDK.postEvent2("ads_start_position", 32);
                }
                break;
            case 2: // 2材料
                {
                    GameSDK.postEvent2("ads_start_position", 33);
                }
                break;
            case 3: // 3体力
                {
                    GameSDK.postEvent2("ads_start_position", 26);
                }
                break;
        }

        let self = this;
        GameSDK.FcunVideoTsOc((Result) => {
            switch (Result) {
                case 0: // 未请求到视频
                    {
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                    }
                    break;
                case 1: // OK
                    {

                        switch (self._type) {
                            case 0: // 0宝石
                                {
                                    GameData.instance.setGameGem(self.Gem);
                                    UI_PlayMS.instance.playSound("confirm");
                                    UI_Manager.instance.AddFloatSprite(1, cc.find("Canvas/UIAddNode"), cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, self.Gem);
                                    GameData.instance.RecordVideoSrequency("Gem");
                                    UI_Events.instance.emitEvents("CashGem_HongDianTips");
                                    UI_Manager.instance.OpenPopup(0, i18nMgr._getString("popup_LQXG"), function () { });

                                    GameSDK.postEvent2("ads_finish_position", 31);
                                }
                                break;
                            case 1: // 1钞票
                                {
                                    GameData.instance.setGameCash(self.Cash);
                                    UI_PlayMS.instance.playSound("confirm");
                                    UI_Manager.instance.AddFloatSprite(1, cc.find("Canvas/UIAddNode"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, self.Cash);
                                    GameData.instance.RecordVideoSrequency("Cash");
                                    UI_Events.instance.emitEvents("CashGem_HongDianTips");
                                    UI_Manager.instance.OpenPopup(0, i18nMgr._getString("popup_LQXG"), function () { });

                                    GameSDK.postEvent2("ads_finish_position", 32);
                                }
                                break;
                            case 2: // 2材料
                                {

                                    UI_PlayMS.instance.playSound("confirm");
                                    DMA_StorageRoom.instance.ModifyNum("material_MuCai", 1);
                                    DMA_StorageRoom.instance.ModifyNum("material_DaoCao", 1);
                                    DMA_StorageRoom.instance.ModifyNum("material_ShaZi", 1);


                                    UI_Manager.instance.AddFloatSprite(1, cc.find("Canvas/UIAddNode"), cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_MuCai`, 1);
                                    UI_Manager.instance.AddFloatSprite(1, cc.find("Canvas/UIAddNode"), cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_DaoCao`, 1);
                                    UI_Manager.instance.AddFloatSprite(1, cc.find("Canvas/UIAddNode"), cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_ShaZi`, 1);

                                    UI_Manager.instance.OpenPopup(0, i18nMgr._getString("popup_LQXG"), function () { });

                                    GameSDK.postEvent2("ads_finish_position", 33);
                                }
                                break;
                            case 3: // 3体力
                                {
                                    GameData.instance.Energy.Existing += 5;
                                    if (GameData.instance.Energy.Existing > GameData.instance.Energy.MaxVal) {
                                        GameData.instance.Energy.Existing = GameData.instance.Energy.MaxVal
                                    }
                                    // 储存
                                    FuncCommon.setStorage("Energy", GameData.instance.Energy);

                                    UI_Manager.instance.OpenPopup(0, i18nMgr._getString("popup_LQXG"), function () { });

                                    GameSDK.postEvent2("ads_finish_position", 26);
                                }
                                break;
                        }


                        UI_Events.instance.emitEvents("CloseGamePrefab", "VideoRewardsPre");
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



    // onLoad () {}

    // start() {  }

    // update (dt) {}
}
