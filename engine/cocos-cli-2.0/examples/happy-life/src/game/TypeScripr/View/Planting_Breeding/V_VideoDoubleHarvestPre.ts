import { i18nMgr } from "../../i18n/i18nMgr";
import { GameData } from "../../Model/M_Basics/GameData";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import GameSDK from "../../Model/network/GameSDK";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/**  视频双倍 领取 0农作物 1果园 2花园 */
@ccclass("V_VideoDoubleHarvestPre") export default class V_VideoDoubleHarvestPre extends cc.Component {


    @property({ type: cc.Node, displayName: "container", tooltip: "" })
    container: cc.Node = null


    // onLoad () {}

    // start () { }

    // update (dt) {}


    /** 类型 */
    type: number = 0;

    /** 数据 */
    Data: any = null;

    /** 总数 */
    total: number = 0;

    init(_Obj: { Type: number, data: any }) {
        this.type = _Obj.Type;
        this.Data = _Obj.data;

        let count = 0;
        for (const key in _Obj.data) {
            this.container.children[count].active = true;

            UI_Manager.instance.loadNewReleaseOld(this.container.children[count].getChildByName("icon"), `texture/goods/${key}`, null, false);
            this.container.children[count].getChildByName("cycle_").getComponent(cc.Label).string = i18nMgr._getString(`item.${key}._Name`) + ` x${_Obj.data[key]}`;
            this.total += _Obj.data[key];
            count++;
        }

        for (let index = count; index < 22; index++) {
            this.container.children[index].active = false;
        }
       
    }



    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        this.node.active = false;
    }

    /** 双倍 */
    DoubleHarvestFunc() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        if (DMA_StorageRoom.instance.ViewResidualCapacity() < this.total) {
            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Public_CKRLBU1"));
        } else {
            let self = this;
            switch (self.type) {
                case 0:
                    {
                        GameSDK.postEvent2("ads_start_position", 8);
                    }
                    break;
                case 1:
                    {
                        GameSDK.postEvent2("ads_start_position", 9);
                    }
                    break;
                case 2:
                    {
                        GameSDK.postEvent2("ads_start_position", 10);
                    }
                    break;
            }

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
                            let count = 0;
                            for (const key in self.Data) {
                                DMA_StorageRoom.instance.ModifyNum(key, self.Data[key]);
                                UI_Manager.instance.AddFloatSprite(0.5, self.container.children[count], cc.find("Canvas/UIMap/CangKu"), `texture/goods/${key}`, self.Data[key]);
                                count++;
                            }
                            self.node.active = false;
                            UI_Manager.instance.OpenPopup(0, i18nMgr._getString("popup_LQXG"), function () { });

                            switch (self.type) {
                                case 0:
                                    {
                                        GameSDK.postEvent2("ads_finish_position", 8);
                                    }
                                    break;
                                case 1:
                                    {
                                        GameSDK.postEvent2("ads_finish_position", 9);
                                    }
                                    break;
                                case 2:
                                    {
                                        GameSDK.postEvent2("ads_finish_position", 10);
                                    }
                                    break;
                            }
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

}
