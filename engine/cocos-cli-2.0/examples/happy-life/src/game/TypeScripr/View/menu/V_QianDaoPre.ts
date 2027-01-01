
import { i18nMgr } from "../../i18n/i18nMgr";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { AuxiliaryConfig } from "../../Model/M_config/AuxiliaryConfig";
import { DMD_7DaySignIn } from "../../Model/M_instance/DMD_7DaySignIn";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 7天签到 */
@ccclass("V_QianDaoPre") export default class V_QianDaoPre extends UI_ctrl {


    // LIFE-CYCLE CALLBACKS:

    // 函数调用顺序为： onLoad -> onEnable -> start -> update -> lateUpdate -> onDisable -> onDestroy

    // onLoad () {}

    // start () { }

    // update (dt) {}

    // /**节点的 active 属性从 false 变为 true 时，会激活 onEnable 回调 */
    // onEnable() { }

    // /**所在节点的 active 属性从 true 变为 false 时，会激活 onDisable 回调 */
    // onDisable() {}

    // /**当组件或者所在节点调用了 destroy()，则会调用 onDestroy 回调 */
    // onDestroy() {}


    content: cc.Node = null;

    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("CloseGamePrefab", "QianDaoPre");
    }

    /** 打开 初始化 */
    init(Data) {
        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;

        this.content = cc.find("Canvas/UIAddNode/QianDaoPre/DiBan/content");

        this.InitializeUI();

        // 添加事件 关闭界面
        this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);
        UI_Events.instance.emitEvents("CloseMask");

    }


    /** 初始化 */
    InitializeUI() {

        for (let index = 0; index < 7; index++) {

            this.content.children[index].getChildByName("node").getChildByName("QianDaoBtn").off(cc.Node.EventType.TOUCH_START, this.Func_Receive, this);
            this.content.children[index].getChildByName("node").getChildByName("QianDaoBtnVideo").off(cc.Node.EventType.TOUCH_START, this.Func_Receive, this);

            this.content.children[index].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString("SignIn.Day", [`${index + 1}`]);
            if (index < 6) {
                this.content.children[index].getChildByName("Num1_").getComponent(cc.Label).string = `x${AuxiliaryConfig.config7DaySignIn[index].gem}`;
            } else {
                this.content.children[index].getChildByName("Num1_").getComponent(cc.Label).string = `x${AuxiliaryConfig.config7DaySignIn[index].gem}`;
                this.content.children[index].getChildByName("Num2_").getComponent(cc.Label).string = `x${AuxiliaryConfig.config7DaySignIn[index].material.material_DaoCao * 3}`;
            }

            if (index < DMD_7DaySignIn.instance.SignIn7Data.day) // 已达成
            {
                if (DMD_7DaySignIn.instance.SignIn7Data.getAward[index] == 1) // 已领取
                {
                    this.content.children[index].getChildByName("Kuang").active = true;
                    this.content.children[index].getChildByName("DuiHao").active = true;
                    this.content.children[index].getChildByName("node").active = false;
                    this.content.children[index].getChildByName("TXT_").active = false;
                }
                else // 未领取
                {
                    this.content.children[index].getChildByName("Kuang").active = false;
                    this.content.children[index].getChildByName("DuiHao").active = false;
                    this.content.children[index].getChildByName("node").active = true;
                    this.content.children[index].getChildByName("TXT_").active = false;

                    this.content.children[index].getChildByName("node").getChildByName("QianDaoBtn").on(cc.Node.EventType.TOUCH_START, this.Func_Receive, this);
                    this.content.children[index].getChildByName("node").getChildByName("QianDaoBtnVideo").on(cc.Node.EventType.TOUCH_START, this.Func_Receive, this);

                    this.content.children[index].getChildByName("node").getChildByName("QianDaoBtn")["index"] = index;
                    this.content.children[index].getChildByName("node").getChildByName("QianDaoBtnVideo")["index"] = index;

                    this.content.children[index].getChildByName("node").getChildByName("QianDaoBtn")["multiple"] = 1;
                    this.content.children[index].getChildByName("node").getChildByName("QianDaoBtnVideo")["multiple"] = 2;

                    this.content.children[index].getChildByName("node").getChildByName("QianDaoBtnVideo").active = VideoSwitch.instance.SignInDouble;
                }
            }
            else // 未达成
            {
                this.content.children[index].getChildByName("Kuang").active = true;
                this.content.children[index].getChildByName("DuiHao").active = false;
                this.content.children[index].getChildByName("node").active = false;
                this.content.children[index].getChildByName("TXT_").active = true;

            }
        }
    }


    /** 普通领取 */
    Func_Receive(e) {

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

        if (multiple == 1) //1普通领取
        {

            DMD_7DaySignIn.instance.ReceiveRewards(index, 1);
            this.InitializeUI();


            UI_PlayMS.instance.playSound("confirm");
            UI_Manager.instance.AddFloatSprite(1, this.content.children[index].getChildByName("icon"), cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, AuxiliaryConfig.config7DaySignIn[index].gem);

            if (index == 6) {
                UI_Manager.instance.AddFloatSprite(0.5, this.content.children[index].getChildByName("icon1"), cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_MuCai`, AuxiliaryConfig.config7DaySignIn[index].material.material_MuCai);
                UI_Manager.instance.AddFloatSprite(0.5, this.content.children[index].getChildByName("icon1"), cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_DaoCao`, AuxiliaryConfig.config7DaySignIn[index].material.material_DaoCao);
                UI_Manager.instance.AddFloatSprite(0.5, this.content.children[index].getChildByName("icon1"), cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_ShaZi`, AuxiliaryConfig.config7DaySignIn[index].material.material_ShaZi);
            }
        }
        else if (multiple == 2) //2视频双倍领取
        {
            let self = this;
            GameSDK.postEvent2("ads_start_position", 25);
            GameSDK.FcunVideoTsOc((Result) => {
                switch (Result) {
                    case 0: // 未请求到视频
                        {
                            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                        }
                        break;
                    case 1: // OK
                        {
                            DMD_7DaySignIn.instance.ReceiveRewards(index, 2);
                            self.InitializeUI();

                            UI_PlayMS.instance.playSound("confirm");
                            UI_Manager.instance.AddFloatSprite(1, self.content.children[index].getChildByName("icon"), cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, AuxiliaryConfig.config7DaySignIn[index].gem * 2);

                            if (index == 6) {
                                UI_Manager.instance.AddFloatSprite(0.5, self.content.children[index].getChildByName("icon1"), cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_MuCai`, AuxiliaryConfig.config7DaySignIn[index].material.material_MuCai * 2);
                                UI_Manager.instance.AddFloatSprite(0.5, self.content.children[index].getChildByName("icon1"), cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_DaoCao`, AuxiliaryConfig.config7DaySignIn[index].material.material_DaoCao * 2);
                                UI_Manager.instance.AddFloatSprite(0.5, self.content.children[index].getChildByName("icon1"), cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_ShaZi`, AuxiliaryConfig.config7DaySignIn[index].material.material_ShaZi * 2);
                            }

                            GameSDK.postEvent2("ads_finish_position", 25);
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
