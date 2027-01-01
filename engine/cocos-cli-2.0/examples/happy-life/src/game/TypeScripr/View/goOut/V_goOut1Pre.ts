

import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { DMA_GoOut } from "../../Model/M_instance/DMA_GoOut";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 外出 状态 1 */
@ccclass("V_goOut1Pre") export default class V_goOut1Pre extends UI_ctrl {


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

    /** 外出车 */
    carIcon: cc.Node = null;

    /** 换车按钮 */
    changeBtn: cc.Node = null;

    /** 容量 */
    capacity: cc.Node = null;

    /** 体力 */
    Energy: cc.Node = null;

    /** 物品 */
    WuPinNode: cc.Node = null;

    /** 刷新 */
    RefreshBtn: cc.Node = null;
    /** 视频 刷新 */
    RefreshVideoBtn: cc.Node = null;

    /** 是否满足出发 */
    MeetDeparture: boolean = true;

    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("CloseGamePrefab", "goOut1Pre");
    }


    /** 打开 初始化 */
    init(Data) {
        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;

        this.carIcon = cc.find("Canvas/UIAddNode/goOut1Pre/DiBan/shang/Che");
        this.changeBtn = cc.find("Canvas/UIAddNode/goOut1Pre/DiBan/shang/GengHuan");
        this.capacity = cc.find("Canvas/UIAddNode/goOut1Pre/DiBan/shang/RongLiang");
        this.Energy = cc.find("Canvas/UIAddNode/goOut1Pre/DiBan/shang/TiLi");
        this.WuPinNode = cc.find("Canvas/UIAddNode/goOut1Pre/DiBan/Zhong/WuPin");
        this.RefreshBtn = cc.find("Canvas/UIAddNode/goOut1Pre/DiBan/Zhong/Btn/Refresh");
        this.RefreshVideoBtn = cc.find("Canvas/UIAddNode/goOut1Pre/DiBan/Zhong/Btn/RefreshVideo");

        this.RefreshUI();

        this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("Zhong").getChildByName("Btn_ChuFa"), this, this.Func_setOut, 0);
        this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("shang").getChildByName("GengHuan"), this, this.replaceCar, 0);

        this.add_button_Listen(this.RefreshBtn, this, this.Func_Refresh, 0);
        this.add_button_Listen(this.RefreshVideoBtn, this, this.Func_RefreshVideo, 0);
        this.add_button_Listen(this.Energy, this, this.VideoRecharge_physical, 0);


        this.RefreshVideoBtn.active = VideoSwitch.instance.goOutGoodsRefresh;


        // 添加事件 关闭界面
        this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);

        UI_Events.instance.onEvents("V_goOut1_RefreshUI", this.RefreshUI, this);
        UI_Events.instance.onEvents("V_goOut_RefreshTimeEnergy", this.RefreshTimeEnergy, this);

        UI_Events.instance.emitEvents("CloseMask");



    }
    onDisable() {
        this.remove_button_Listen();
        this.IsItSmall = true;
        UI_Events.instance.offEvents("V_goOut1_RefreshUI", this.RefreshUI, this);
        UI_Events.instance.offEvents("V_goOut_RefreshTimeEnergy", this.RefreshTimeEnergy, this);
    }


    /** 刷新UI */
    RefreshUI() {
        this.MeetDeparture = true;
        let id = DMA_GoOut.instance.GoOut_DSata.car.indexOf(1);
        UI_Manager.instance.loadNewReleaseOld(this.carIcon, `texture/icon/icon_GoOut_%s`, id, false);
        this.capacity.getComponent(cc.Label).string = i18nMgr._getString("goOut.capacity2") + `${DMA_GoOut.instance.GoOut_DSata.get.capacity}`;


        let object = DMA_GoOut.instance.GoOut_DSata.sell;
        cc.log(object);
        for (let index = 0; index < 4; index++) {

            this.WuPinNode.children[index].off(cc.Node.EventType.TOUCH_END, this.MaterialDetails, this);

            for (const key in object[index]) {
                UI_Manager.instance.loadNewReleaseOld(this.WuPinNode.children[index].getChildByName("icon"), `texture/goods/%s`, key, false);
                /** 仓库数量 */
                let itemNum: number = DMA_StorageRoom.instance.ViewItemNumber(key);

                this.WuPinNode.children[index].getChildByName("Num_").getComponent(cc.Label).string = `${itemNum}/${object[index][key]}`;
                if (itemNum >= object[index][key]) // 满足
                {
                    this.WuPinNode.children[index].getChildByName("Num_").color = new cc.Color(143, 220, 103);
                }
                else // 不满足
                {
                    this.MeetDeparture = false;
                    this.WuPinNode.children[index].getChildByName("Num_").color = new cc.Color(255, 117, 0);
                }

                this.WuPinNode.children[index].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${key}._Name`);

                this.WuPinNode.children[index]["index"] = index;
                this.WuPinNode.children[index]["ItemId"] = key;
                this.WuPinNode.children[index].on(cc.Node.EventType.TOUCH_END, this.MaterialDetails, this);
            }
        }

    }


    /** 刷新时间 和 体力 */
    RefreshTimeEnergy(data) {
        this.Energy.getChildByName("num").getComponent(cc.Label).string = `${GameData.instance.Energy.Existing}/${GameData.instance.Energy.MaxVal}`;
        this.Energy.getChildByName("time").getComponent(cc.Label).string = FuncCommon.formatTime1(data);
    }

    /** 材料详情并获取 */
    MaterialDetails(e) {
        let index = e.target["index"];
        let clickObj = this.WuPinNode.children[index];
        let ItemId = e.target["ItemId"];

        let Obj = cc.find("Canvas/UIAddNode/GetGoodsPre");
        Obj.active = true;

        // 坐标装换 局部 转 世界 坐标
        let WorldPos = clickObj.parent.convertToWorldSpaceAR(clickObj.getPosition());
        // 坐标装换    世界 转 局部 坐标
        let Pos = cc.find("Canvas/UIAddNode").parent.convertToNodeSpaceAR(WorldPos);
        Obj.getChildByName("DiBan").setPosition(Pos);
        let Index = cc.find("Canvas/UIAddNode").children.length + 1;
        Obj.setSiblingIndex(Index)

        Obj.getComponent("V_GetGoodsPre").init(ItemId, "goOut");
    }

    /** 更换车 */
    replaceCar() {

        UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "JianZaoPre", MainType: 0, Subtype: 0 });

    }


    /** 出发  */
    Func_setOut() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("OpenMask");

        if (this.MeetDeparture == false) {

            UI_Manager.instance.OpenPopup(1, "未满足所需物品(影响市场交易),是否忽略直接出发?", function (JG) {
                if (JG == true) {
                    if (GameData.instance.Energy.Existing >= 5) {
                        GameData.instance.Energy.Existing -= 5
                        // 储存
                        FuncCommon.setStorage("Energy", GameData.instance.Energy);
                        cc.director.loadScene('scene_GoOut');
                    } else {
                        UI_Manager.instance.AddFloatLabel("体力不足");
                        UI_Events.instance.emitEvents("CloseMask");
                    }
                } else {
                    UI_Events.instance.emitEvents("CloseMask");
                }
            })
        } else {
            if (GameData.instance.Energy.Existing >= 5) {
                GameData.instance.Energy.Existing -= 5
                // 储存
                FuncCommon.setStorage("Energy", GameData.instance.Energy);
                cc.director.loadScene('scene_GoOut');
            } else {
                UI_Manager.instance.AddFloatLabel("体力不足");
                UI_Events.instance.emitEvents("CloseMask");
            }
        }


    }


    /** 宝石刷新 */
    Func_Refresh() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        switch (DMA_GoOut.instance.RefreshSellGoods(1)) {
            case 0: // OK
                {
                    this.RefreshUI();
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

    /** 视频刷新 */
    Func_RefreshVideo() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        let self = this;
        GameSDK.postEvent2("ads_start_position", 27);
        GameSDK.FcunVideoTsOc((Result) => {
            switch (Result) {
                case 0: // 未请求到视频
                    {
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                    }
                    break;
                case 1: // OK
                    {
                        DMA_GoOut.instance.RefreshSellGoods(0);
                        self.RefreshUI();

                        GameSDK.postEvent2("ads_finish_position", 27);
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

    /** 视频 充值体力 */
    VideoRecharge_physical() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("openRecharge_physical");
    }

}
