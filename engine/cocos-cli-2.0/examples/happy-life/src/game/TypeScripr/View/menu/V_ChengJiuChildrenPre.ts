

import { i18nMgr } from "../../i18n/i18nMgr";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { DMC_Achievement } from "../../Model/M_instance/DMC_Achievement";
import GameSDK from "../../Model/network/GameSDK";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;

@ccclass("V_ChengJiuChildrenPre") export default class V_ChengJiuChildrenPre extends cc.Component {

    /** 此分类数量 */
    keyArr: ChengJiuDataInterface

    setData(data: ChengJiuDataInterface, TT: number) {
        this.keyArr = data;

        this.node.getChildByName("state1").getChildByName("receive").off(cc.Node.EventType.TOUCH_START, this.ReceiveAchievement, this);
        this.node.getChildByName("state1").getChildByName("receiveVideo").off(cc.Node.EventType.TOUCH_START, this.ReceiveAchievement, this);


        UI_Manager.instance.loadNewReleaseOld(this.node.getChildByName("icon"), `texture/icon/icon_ChengJiu`, null, false);
        this.node.getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`attainment.${this.keyArr[TT].key}`, [`${this.keyArr[TT].need}`]);
        this.node.getChildByName("progress_").getComponent(cc.Label).string = i18nMgr._getString("attainment.progress", [`${this.keyArr[TT].progress}`, `${this.keyArr[TT].need}`]);


        if (this.keyArr[TT].reward == -1) // 当前成就全部完成
        {
            this.node.getChildByName("state0").active = false;
            this.node.getChildByName("state1").active = false;
            this.node.getChildByName("state2").active = true;
        }
        else // 当前成就未全部完成
        {
            if (this.keyArr[TT].progress < this.keyArr[TT].need) // 进行中
            {
                this.node.getChildByName("state0").active = true;
                this.node.getChildByName("state1").active = false;
                this.node.getChildByName("state2").active = false;
                this.node.getChildByName("state0").getChildByName("Num").getComponent(cc.Label).string = `x${this.keyArr[TT].reward}`;

            }
            else // 待领取
            {
                this.node.getChildByName("state0").active = false;
                this.node.getChildByName("state1").active = true;
                this.node.getChildByName("state2").active = false;
                this.node.getChildByName("state1").getChildByName("receive").getChildByName("Num").getComponent(cc.Label).string = `x${this.keyArr[TT].reward}`;

                this.node.getChildByName("state1").getChildByName("receive")["key"] = this.keyArr[TT].key;
                this.node.getChildByName("state1").getChildByName("receive")["index"] = TT;
                this.node.getChildByName("state1").getChildByName("receive")["multiple"] = 1;

                this.node.getChildByName("state1").getChildByName("receiveVideo")["key"] = this.keyArr[TT].key;
                this.node.getChildByName("state1").getChildByName("receiveVideo")["index"] = TT;
                this.node.getChildByName("state1").getChildByName("receiveVideo")["multiple"] = 2;


                this.node.getChildByName("state1").getChildByName("receive").on(cc.Node.EventType.TOUCH_START, this.ReceiveAchievement, this);
                this.node.getChildByName("state1").getChildByName("receiveVideo").on(cc.Node.EventType.TOUCH_START, this.ReceiveAchievement, this);

                this.node.getChildByName("state1").getChildByName("receiveVideo").active = VideoSwitch.instance.AchievementDouble;

            }
        }
    }
    /** 奖励领取 */
    ReceiveAchievement(e) {

        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");


        let index = e.target["index"];

        // 1普通领取 2视频双倍领取
        let multiple = e.target["multiple"];

        let key = e.target["key"];

        let Gem = this.keyArr[index].reward;

        if (multiple == 1) //1普通领取
        {
            DMC_Achievement.instance.receiveRewardsAchievement(key, 1);
            UI_Events.instance.emitEvents("V_ChengJiuPre_RefreshUI");

            UI_PlayMS.instance.playSound("confirm");
            UI_Manager.instance.AddFloatSprite(1, this.node.getChildByName("state1").getChildByName("receive"), cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, Gem);

        }
        else if (multiple == 2) //2视频双倍领取
        {
            let self = this;
            GameSDK.postEvent2("ads_start_position", 19);
            GameSDK.FcunVideoTsOc((Result) => {
                switch (Result) {
                    case 0: // 未请求到视频
                        {
                            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                        }
                        break;
                    case 1: // OK
                        {

                            DMC_Achievement.instance.receiveRewardsAchievement(key, 2);
                            UI_Events.instance.emitEvents("V_ChengJiuPre_RefreshUI");
                            UI_PlayMS.instance.playSound("confirm");
                            UI_Manager.instance.AddFloatSprite(1, self.node.getChildByName("state1").getChildByName("receiveVideo"), cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, Gem * 2);


                            GameSDK.postEvent2("ads_finish_position", 19);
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

    // update (dt) {}
}
