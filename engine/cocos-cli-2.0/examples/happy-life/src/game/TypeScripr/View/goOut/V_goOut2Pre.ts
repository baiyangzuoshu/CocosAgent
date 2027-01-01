import { i18nMgr } from "../../i18n/i18nMgr";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { DMA_GoOut } from "../../Model/M_instance/DMA_GoOut";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 外出 状态 2 */
@ccclass("V_goOut2Pre") export default class V_goOut2Pre extends UI_ctrl {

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


    /** 小标题 */
    Tittlearr: cc.Node[] = [];

    /** 容器节点 */
    ContainerNode: cc.Node[] = [];



    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("CloseGamePrefab", "goOut2Pre");
    }


    /** 打开 初始化 */
    init(Data) {

        GameData.instance.BackFromShopping = false;

        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;

        this.Tittlearr[0] = cc.find("Canvas/UIAddNode/goOut2Pre/DiBan/ScrollView/view/content/Tittle0");
        this.Tittlearr[1] = cc.find("Canvas/UIAddNode/goOut2Pre/DiBan/ScrollView/view/content/Tittle1");

        this.ContainerNode[0] = cc.find("Canvas/UIAddNode/goOut2Pre/DiBan/ScrollView/view/content/node0");
        this.ContainerNode[1] = cc.find("Canvas/UIAddNode/goOut2Pre/DiBan/ScrollView/view/content/node1");


        this.RefreshUI();

        this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("Btn").getChildByName("uninstall"), this, this.Func_uninstall, 0);
        this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("Btn").getChildByName("uninstallVideo"), this, this.Func_uninstallVideo, 0);

        this.node.getChildByName("DiBan").getChildByName("Btn").getChildByName("uninstallVideo").active = VideoSwitch.instance.goOutDoubleUnloading;

        // 添加事件 关闭界面
        this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);

        UI_Events.instance.emitEvents("CloseMask");

    }


    /** 刷新UI */
    RefreshUI() {

        if (JSON.stringify(DMA_GoOut.instance.GoOut_DSata.get.rare) == "{}")  // 稀有物品为0
        {
            this.Tittlearr[0].active = false;
            this.ContainerNode[0].active = false;
        } else {
            this.Tittlearr[0].active = true;
            this.ContainerNode[0].active = true;
            let count = 0;
            for (const key in DMA_GoOut.instance.GoOut_DSata.get.rare) {
                if (this.ContainerNode[0].children[count] == undefined || this.ContainerNode[0].children[count] == null) // 不存在
                {
                    this.ContainerNode[0].addChild(cc.instantiate(this.ContainerNode[0].children[0]));
                }

                UI_Manager.instance.loadNewReleaseOld(this.ContainerNode[0].children[count].getChildByName("icon"), `texture/goods/%s`, key, false);
                this.ContainerNode[0].children[count].getChildByName("Num_").getComponent(cc.Label).string = `x${DMA_GoOut.instance.GoOut_DSata.get.rare[key]}`;
                this.ContainerNode[0].children[count].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${key}._Name`);


                count++;
            }
        }

        if (JSON.stringify(DMA_GoOut.instance.GoOut_DSata.get.other) == "{}")  // 其他物品为0
        {
            this.Tittlearr[1].active = false;
            this.ContainerNode[1].active = false;
        } else {
            this.Tittlearr[1].active = true;
            this.ContainerNode[1].active = true;
            let count = 0;
            for (const key in DMA_GoOut.instance.GoOut_DSata.get.other) {
                if (this.ContainerNode[1].children[count] == undefined || this.ContainerNode[1].children[count] == null) // 不存在
                {
                    this.ContainerNode[1].addChild(cc.instantiate(this.ContainerNode[1].children[0]));
                }

                UI_Manager.instance.loadNewReleaseOld(this.ContainerNode[1].children[count].getChildByName("icon"), `texture/goods/%s`, key, false);
                this.ContainerNode[1].children[count].getChildByName("Num_").getComponent(cc.Label).string = `x${DMA_GoOut.instance.GoOut_DSata.get.other[key]}`;
                this.ContainerNode[1].children[count].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${key}._Name`);

                count++;
            }
        }

    }

    /** 卸载 */
    Func_uninstall() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        switch (DMA_GoOut.instance.uninstallItem(true, 1)) {
            case 0: // OK
                {
                    UI_Events.instance.emitEvents("CloseGamePrefab", "goOut2Pre");
                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "goOut1Pre", MainType: -1, Subtype: -1 });
                }
                break;
            case 1: // 仓库容量不足
                {
                    UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Public_CKRLBU1"));
                }
                break;
        }

    }


    /** 视频卸载 */
    Func_uninstallVideo() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        if (DMA_GoOut.instance.uninstallItem(false, 2) == 2) // 可以观看视频
        {
            GameSDK.postEvent2("ads_start_position", 30);
            GameSDK.FcunVideoTsOc((Result) => {
                switch (Result) {
                    case 0: // 未请求到视频
                        {
                            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                        }
                        break;
                    case 1: // OK
                        {
                            DMA_GoOut.instance.uninstallItem(true, 2);
                            UI_Events.instance.emitEvents("CloseGamePrefab", "goOut2Pre");
                            UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "goOut1Pre", MainType: -1, Subtype: -1 });

                            GameSDK.postEvent2("ads_finish_position", 30);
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
        else // 仓库容量不足
        {
            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Public_CKRLBU1"));
        }
    }
}
