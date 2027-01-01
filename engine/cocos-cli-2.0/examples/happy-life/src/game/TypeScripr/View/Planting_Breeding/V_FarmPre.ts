import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMB_Farm } from "../../Model/M_instance/DMB_Farm";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 养殖 家畜 */
@ccclass("V_FarmPre") export default class V_FarmPre extends UI_ctrl {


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

    /** 类型ID */
    typeid: number = -1;
    /** 列表 */
    listNode: cc.Node = null;
    /** 产物图标 */
    _icon: cc.Node = null;
    /** 产出数量 */
    _Num: cc.Node = null;
    /** 状态 */
    _Status: cc.Node[] = [];

    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("CloseGamePrefab", "FarmPre");
    }

    /** 打开 初始化 */
    init(Data) {
        this.typeid = Data.Subtype;

        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;

        this.listNode = cc.find("Canvas/UIAddNode/FarmPre/DiBan/Node");
        this._icon = cc.find("Canvas/UIAddNode/FarmPre/DiBan/DiKuang/farmReep/icon");
        this._Num = cc.find("Canvas/UIAddNode/FarmPre/DiBan/DiKuang/farmReep/Num");
        this._Status[0] = cc.find("Canvas/UIAddNode/FarmPre/DiBan/DiKuang/Status0");
        this._Status[1] = cc.find("Canvas/UIAddNode/FarmPre/DiBan/DiKuang/Status1");
        this._Status[2] = cc.find("Canvas/UIAddNode/FarmPre/DiBan/DiKuang/Status2");

        this.RefreshUI();

        let self = this;
        // 添加事件 关闭界面
        this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);

        this.add_button_Listen(this.listNode.children[1].getChildByName("Suo").getChildByName("but"), this, function () { self.BuyFunc(1) }, 0);
        this.add_button_Listen(this.listNode.children[2].getChildByName("Suo").getChildByName("but"), this, function () { self.BuyFunc(2) }, 0);
        this.add_button_Listen(this.listNode.children[3].getChildByName("Suo").getChildByName("but"), this, function () { self.BuyFunc(3) }, 0);

        this.add_button_Listen(this._Status[0].getChildByName("Feeding"), this, this.FeedingFunc, 0);
        this.add_button_Listen(this._Status[1].getChildByName("node").getChildByName("GetNowGem"), this, this.GetNowGemFunc, 0);
        this.add_button_Listen(this._Status[1].getChildByName("node").getChildByName("GetNowVideo"), this, this.GetNowVideoFunc, 0);
        this.add_button_Listen(this._Status[2].getChildByName("Receive"), this, this.ReceiveFunc, 0);
        this.add_button_Listen(this._Status[2].getChildByName("ReceiveVideo"), this, this.ReceiveVideoFunc, 0);



        UI_Events.instance.onEvents("V_FarmPre_updatetime_", this.updatetime_, this);
        UI_Events.instance.emitEvents("CloseMask");

    }

    onDisable() {
        this.remove_button_Listen();
        this.IsItSmall = true;

        UI_Events.instance.offEvents("V_FarmPre_updatetime_", this.updatetime_, this);
    }

    /** 刷新UI */
    RefreshUI() {
        let _Name = RoomConfig.farm_config[this.typeid].itemId;
        let itemNum = DMB_Farm.instance.Farm_Data.data[this.typeid].itemNum;
        let Poslevel = DMB_Farm.instance.Farm_Data.data[this.typeid].Poslevel;

        for (let index = 0; index < 4; index++) {
            if (index < Poslevel) // 已解锁
            {
                UI_Manager.instance.loadNewReleaseOld(this.listNode.children[index].getChildByName("icon"), `texture/icon/icon_${_Name}`, null, false);
                this.listNode.children[index].getChildByName("Suo").active = false;
            }
            else  // 未解锁
            {
                this.listNode.children[index].getChildByName("Suo").active = true;
                this.listNode.children[index].getChildByName("Suo").getChildByName("but").getChildByName("GenNum").getComponent(cc.Label).string = `${RoomConfig.farm_config[this.typeid].UpPrice[index]}`
            }
        }

        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/goods/${_Name}`, null, false);

        switch (DMB_Farm.instance.Farm_Data.data[this.typeid].state) {
            case 0:
                {
                    this._Status[0].active = true;
                    this._Status[1].active = false;
                    this._Status[2].active = false;

                    this._Num.getComponent(cc.Label).string = i18nMgr._getString(`item.${_Name}._Name`) + `x${Poslevel}`;
                    this._Status[0].getChildByName("Cash").getComponent(cc.Label).string = `${BasicsConfig.Item_config[_Name].seedPrice * Poslevel}`;
                    this._Status[0].getChildByName("Feeding").getChildByName("time_").getComponent(cc.Label).string = `${FuncCommon.formatTime2(BasicsConfig.Item_config[_Name].Cycle * 1000)}`;
                }
                break;
            case 1:
                {
                    this._Status[0].active = false;
                    this._Status[1].active = true;
                    this._Status[2].active = false;

                    this._Num.getComponent(cc.Label).string = i18nMgr._getString(`item.${_Name}._Name`) + `x${itemNum}`;
                    this._Status[1].getChildByName("node").getChildByName("GetNowVideo").active = VideoSwitch.instance.farmFast;
                    this.updatetime_({ index: this.typeid, state: false });
                }
                break;
            case 2:
                {
                    this._Status[0].active = false;
                    this._Status[1].active = false;
                    this._Status[2].active = true;

                    this._Num.getComponent(cc.Label).string = i18nMgr._getString(`item.${_Name}._Name`) + `x${itemNum}`;
                    this._Status[2].getChildByName("ReceiveVideo").active = VideoSwitch.instance.farmDouble;
                }
                break;
        }
    }

    /** 刷新 成熟时间 */
    updatetime_(data: { index: number, state: boolean }) {
        if (data.state == false) {
            if (data.index == this.typeid) {
                this._Status[1].getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString("Farm.RemainingTime", [`${FuncCommon.formatTime2(DMB_Farm.instance.Farm_Data.data[data.index].endTime - GameData.instance.TimeServer)}`]);
                let itemId = DMB_Farm.instance.Farm_Data.data[data.index].itemId;
                let quickenTime = BasicsConfig.Item_config[itemId].quicken * 1000;
                let endTime = DMB_Farm.instance.Farm_Data.data[data.index].endTime;
                let gem = Math.ceil((endTime - GameData.instance.TimeServer) / quickenTime);
                this._Status[1].getChildByName("node").getChildByName("GetNowGem").getChildByName("gemNum").getComponent(cc.Label).string = `x${gem}`;
            }
        } else {
            this.RefreshUI();
        }

    }

    /** 购买事件 */
    BuyFunc(index: number) {
        UI_PlayMS.instance.playSound("button");

        switch (DMB_Farm.instance.upFarm(this.typeid, index)) {
            case 0: // OK 
                {
                    cc.log("购买事件");
                    this.RefreshUI();
                    UI_Events.instance.emitEvents("V_farm_playAnimation", this.typeid);
                    UI_Events.instance.emitEvents("V_farm_RefreshUI");

                }
                break;
            case 1: // 顺序购买 
                {
                    UI_Manager.instance.AddFloatLabel("顺序购买");
                }
                break;
            case 2: // 养殖结束后在升级 
                {
                    UI_Manager.instance.AddFloatLabel("养殖结束后在升级");
                }
                break;
            case 3: // 等级已满 
                {
                    UI_Manager.instance.AddFloatLabel("等级已满");
                }
                break;
            case 4: // 宝石不足 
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

    /** 开始养殖 */
    FeedingFunc() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        cc.log("开始养殖");
        switch (DMB_Farm.instance.startFarm(this.typeid)) {
            case 0: //OK
                {
                    this.RefreshUI();
                    UI_Events.instance.emitEvents("V_farm_playAnimation", this.typeid);
                }
                break;
            case 1: // 钞票不足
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

    /** 宝石加速 */
    GetNowGemFunc() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        cc.log("宝石加速");

        switch (DMB_Farm.instance.FastFarm(this.typeid, 1)) {
            case 0: //OK
                {
                    this.RefreshUI();
                    UI_Events.instance.emitEvents("V_farm_playAnimation", this.typeid);
                    UI_PlayMS.instance.playSound(`farm_${this.typeid}`);
                }
                break;
            case 1: // 钞票不足
                {
                    UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                        if (JG == true) {
                            UI_Events.instance.emitEvents("openRecharge_Cash");
                        }
                    })
                }
                break;
        }
    }

    /** 视频加速 */
    GetNowVideoFunc() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        cc.log("视频加速");
        let self = this;

        GameSDK.postEvent2("ads_start_position", 0);

        GameSDK.FcunVideoTsOc((Result) => {
            switch (Result) {
                case 0: // 未请求到视频
                    {
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                    }
                    break;
                case 1: // OK
                    {
                        DMB_Farm.instance.FastFarm(self.typeid, 0);
                        self.RefreshUI();
                        UI_Events.instance.emitEvents("V_farm_playAnimation", this.typeid);
                        UI_PlayMS.instance.playSound(`farm_${this.typeid}`);

                        GameSDK.postEvent2("ads_finish_position", 0);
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

    /** 领取 */
    ReceiveFunc() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        let id = DMB_Farm.instance.Farm_Data.data[this.typeid].itemId;
        let Num = DMB_Farm.instance.Farm_Data.data[this.typeid].itemNum;

        switch (DMB_Farm.instance.collectFarm(this.typeid, 1)) {
            case 0: // OK
                {
                    this.RefreshUI();
                    UI_PlayMS.instance.playSound("confirm");
                    UI_Manager.instance.AddFloatSprite(0.5, this._icon, cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/${id}`, Num,);
                    UI_Events.instance.emitEvents("V_farm_playAnimation", this.typeid);
                }
                break;
            case 1: // 仓库容量不足
                {
                    UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Public_CKRLBU1"));
                }
                break;
        }

    }

    /** 双倍领取 */
    ReceiveVideoFunc() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        cc.log("双倍领取");
        let self = this;
        if (DMB_Farm.instance.VideoCollectCapacity(this.typeid)) // 仓库容量充足
        {
            GameSDK.postEvent2("ads_start_position", 11);
            GameSDK.FcunVideoTsOc((Result) => {
                switch (Result) {
                    case 0: // 未请求到视频
                        {
                            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                        }
                        break;
                    case 1: // OK
                        {
                            let id = DMB_Farm.instance.Farm_Data.data[self.typeid].itemId;
                            let Num = DMB_Farm.instance.Farm_Data.data[self.typeid].itemNum;
                            DMB_Farm.instance.collectFarm(self.typeid, 2);
                            self.RefreshUI();
                            UI_PlayMS.instance.playSound("confirm");
                            UI_Manager.instance.AddFloatSprite(0.5, self._icon, cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/${id}`, Num * 2,);
                            UI_Events.instance.emitEvents("V_farm_playAnimation", this.typeid);

                            GameSDK.postEvent2("ads_finish_position", 11);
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
