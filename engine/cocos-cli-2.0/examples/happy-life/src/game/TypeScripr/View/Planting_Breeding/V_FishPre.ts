import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMB_Fish } from "../../Model/M_instance/DMB_Fish";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 养殖 水产 */
@ccclass("V_FishPre") export default class V_FishPre extends UI_ctrl {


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
    /**等级图 */
    levelicon : cc.Node = null;
    /** 水产产出数量说明 */
    FishTips: cc.Node = null;
    /** 水产升级按钮 */
    upBtn: cc.Node = null;
    /** 产物物品图标 */
    _icon: cc.Node = null;
    /** 产出物品数量 */
    _Num: cc.Node = null;
    /** 产出物品名称 */
    _Name: cc.Node = null;
    /** 产出物品描述 */
    _Describe: cc.Node = null;
    /** 状态 */
    _Status: cc.Node[] = [];

    /** 列表 */
    listNode: cc.Node = null;
    /** 列表选中ID */
    listSelect: number = 0;

    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("CloseGamePrefab", "FishPre");
    }

    /** 打开 初始化 */
    init(Data) {
        this.typeid = Data.MainType;

        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;

        this.levelicon = cc.find("Canvas/UIAddNode/FishPre/DiBan/Node/children/icon");
        this.FishTips = cc.find("Canvas/UIAddNode/FishPre/DiBan/Node/Tips");
        this.upBtn = cc.find("Canvas/UIAddNode/FishPre/DiBan/Node/Feeding");

        this._icon = cc.find("Canvas/UIAddNode/FishPre/DiBan/Zhong/Kuang/icon");
        this._Num = cc.find("Canvas/UIAddNode/FishPre/DiBan/Zhong/Kuang/num");
        this._Name = cc.find("Canvas/UIAddNode/FishPre/DiBan/Zhong/Name_");
        this._Describe = cc.find("Canvas/UIAddNode/FishPre/DiBan/Zhong/describe_");
        this._Status[0] = cc.find("Canvas/UIAddNode/FishPre/DiBan/Zhong/state0");
        this._Status[1] = cc.find("Canvas/UIAddNode/FishPre/DiBan/Zhong/state1");
        this._Status[2] = cc.find("Canvas/UIAddNode/FishPre/DiBan/Zhong/state2");

        this.listNode = cc.find("Canvas/UIAddNode/FishPre/DiBan/Xia/ScrollView/view/content");

        if (Data.Subtype == - 1) {
            this.listSelect = 0;
            let nameArr = GameData.instance.sortItem["fish"];
            let len = nameArr.length;
            for (let i = 0; i < len; i++) {
                if (DMB_Fish.instance.Fish_Data.data[this.typeid].itemId == nameArr[i]) {
                    this.listSelect = i;
                }
            }
        } else {
            this.listSelect = Data.Subtype;
        }

        this.RefreshUI_upper();
        this.RefreshUI_Medium();
        this.RefreshUI_lower();

        // 添加事件 关闭界面
        this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);
        this.add_button_Listen(this.upBtn, this, this.BuyFunc, 0);
        this.add_button_Listen(this._Status[0].getChildByName("FeedingBtn"), this, this.FeedingFunc, 0);
        this.add_button_Listen(this._Status[1].getChildByName("node").getChildByName("GetNowGem"), this, this.GetNowGemFunc, 0);
        this.add_button_Listen(this._Status[1].getChildByName("node").getChildByName("GetNowVideo"), this, this.GetNowVideoFunc, 0);
        this.add_button_Listen(this._Status[2].getChildByName("Receive"), this, this.ReceiveFunc, 0);
        this.add_button_Listen(this._Status[2].getChildByName("ReceiveVideo"), this, this.ReceiveVideoFunc, 0);

        UI_Events.instance.onEvents("V_FishPre_updatetime_", this.updatetime_, this);
        UI_Events.instance.emitEvents("CloseMask");
        this.listNode.x = 0;
    }


    onDisable() {
        this.remove_button_Listen();
        this.IsItSmall = true;
        UI_Events.instance.offEvents("V_FishPre_updatetime_", this.updatetime_, this);
    }

    /** 刷新UI- 上 */
    RefreshUI_upper() {
        let Poslevel = DMB_Fish.instance.Fish_Data.data[this.typeid].Poslevel;

        UI_Manager.instance.loadNewReleaseOld(this.levelicon, `texture/build/ShuiChan_${Poslevel - 1}`, null, false);
        this.FishTips.getComponent(cc.Label).string = i18nMgr._getString("Farm.GetQuantity", [`${Poslevel}`]);
        if (Poslevel >= RoomConfig.fish_config[this.typeid].UpPrice.length) {
            this.upBtn.active = false;
        } else {
            this.upBtn.active = true;
            this.upBtn.getChildByName("Price_").getComponent(cc.Label).string = `${RoomConfig.fish_config[this.typeid].UpPrice[Poslevel]}`
        }
    }

    /** 刷新UI- 中 */
    RefreshUI_Medium() {
        let nameArr = GameData.instance.sortItem["fish"];
        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/goods/%s`, nameArr[this.listSelect], false);
        this._Name.getComponent(cc.Label).string = i18nMgr._getString(`item.${nameArr[this.listSelect]}._Name`);
        this._Describe.getComponent(cc.Label).string = i18nMgr._getString(`item.${nameArr[this.listSelect]}._Describe`);

        if (DMB_Fish.instance.Fish_Data.data[this.typeid].state == 0) // 0-未种植
        {
            this._Status[0].active = true;
            this._Status[1].active = false;
            this._Status[2].active = false;

            this._Num.getComponent(cc.Label).string = `x${DMB_Fish.instance.Fish_Data.data[this.typeid].Poslevel}`;
            this._Status[0].getChildByName("timeTXT").getComponent(cc.Label).string = `${BasicsConfig.Item_config[nameArr[this.listSelect]].Cycle}s`;
        }
        else if (DMB_Fish.instance.Fish_Data.data[this.typeid].state == 1) // 1-生长中
        {
            this._Status[0].active = false;
            this._Status[1].active = true;
            this._Status[2].active = false;

            this._Num.getComponent(cc.Label).string = `x${DMB_Fish.instance.Fish_Data.data[this.typeid].itemNum}`;
            this._Status[1].getChildByName("node").getChildByName("GetNowVideo").active = VideoSwitch.instance.fishFast;
            this.updatetime_({ index: this.typeid, state: false });

        }
        else if (DMB_Fish.instance.Fish_Data.data[this.typeid].state == 2) // 2-成熟未收获
        {
            this._Status[0].active = false;
            this._Status[1].active = false;
            this._Status[2].active = true;

            this._Num.getComponent(cc.Label).string = `x${DMB_Fish.instance.Fish_Data.data[this.typeid].itemNum}`;
            this._Status[2].getChildByName("ReceiveVideo").active = VideoSwitch.instance.fishDouble;
        }
    }

    /** 刷新UI- 下 */
    RefreshUI_lower() {
        /** 物品名数组 */
        let nameArr = GameData.instance.sortItem["fish"];
        let len = nameArr.length;
        for (let i = 0; i < len; i++) {

            this.listNode.children[i].getChildByName("Btn").off(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);
            this.listNode.children[i].getChildByName("Btn").off(cc.Node.EventType.TOUCH_START, this.SelectedTips, this);


            this.listNode.children[i].getChildByName("Guang").active = (i == this.listSelect ? true : false);
            this.listNode.children[i].getChildByName("Btn")["tagid"] = i;

            if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[nameArr[i]].unlock) // 已解锁
            {
                UI_Manager.instance.loadNewReleaseOld(this.listNode.children[i].getChildByName("icon"), `texture/goods/%s`, nameArr[i], false);
                this.listNode.children[i].getChildByName("Suo").active = false;
                this.listNode.children[i].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);
            }
            else // 未解锁
            {
                UI_Manager.instance.loadNewReleaseOld(this.listNode.children[i].getChildByName("Suo").getChildByName("icon"), `texture/goods/%s`, nameArr[i], false);
                this.listNode.children[i].getChildByName("Suo").active = true;
                this.listNode.children[i].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.SelectedTips, this);
            }
        }
    }

    /** 刷新 成熟时间 */
    updatetime_(data: { index: number, state: boolean }) {
        if (data.state == false) {
            if (data.index == this.typeid) {
                this._Status[1].getChildByName("timeTXT").getComponent(cc.Label).string = i18nMgr._getString("Farm.RemainingTime", [`${FuncCommon.formatTime2(DMB_Fish.instance.Fish_Data.data[data.index].endTime - GameData.instance.TimeServer)}`]);
                let itemId = DMB_Fish.instance.Fish_Data.data[data.index].itemId;
                let quickenTime = BasicsConfig.Item_config[itemId].quicken * 1000;
                let endTime = DMB_Fish.instance.Fish_Data.data[data.index].endTime;
                let gem = Math.ceil((endTime - GameData.instance.TimeServer) / quickenTime);
                this._Status[1].getChildByName("node").getChildByName("GetNowGem").getChildByName("gemNum").getComponent(cc.Label).string = `x${gem}`;
            }
        } else {
            this.RefreshUI_Medium();
        }

    }

    /** 购买事件 */
    BuyFunc() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        switch (DMB_Fish.instance.upFish(this.typeid)) {
            case 0: // ok
                {
                    this.RefreshUI_upper();
                    this.RefreshUI_Medium();
                    UI_Events.instance.emitEvents("V_fish_playAnimation", this.typeid);
                    UI_Events.instance.emitEvents("V_fish_RefreshUI");
                }
                break;
            case 1: // 水产结束后在升级
                {
                    UI_Manager.instance.AddFloatLabel("水产结束后在升级");
                }
                break;
            case 2: // 等级已满
                {
                    UI_Manager.instance.AddFloatLabel("等级已满");
                }
                break;
            case 3: // 宝石不足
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
        let nameArr = GameData.instance.sortItem["fish"];
        switch (DMB_Fish.instance.startFish(this.typeid, nameArr[this.listSelect])) {
            case 0: //OK
                {
                    this.RefreshUI_Medium();
                    UI_Events.instance.emitEvents("V_fish_playAnimation", this.typeid);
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
        switch (DMB_Fish.instance.FastFish(this.typeid, 1)) {
            case 0: //OK
                {
                    this.RefreshUI_Medium();
                    UI_Events.instance.emitEvents("V_fish_playAnimation", this.typeid);
                    UI_PlayMS.instance.playSound("fish");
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
        GameSDK.postEvent2("ads_start_position", 1);
        GameSDK.FcunVideoTsOc((Result) => {
            switch (Result) {
                case 0: // 未请求到视频
                    {
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                    }
                    break;
                case 1: // OK
                    {
                        DMB_Fish.instance.FastFish(self.typeid, 0);
                        self.RefreshUI_Medium();
                        UI_Events.instance.emitEvents("V_fish_playAnimation", this.typeid);
                        UI_PlayMS.instance.playSound("fish");
                        GameSDK.postEvent2("ads_finish_position", 1);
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
        let id = DMB_Fish.instance.Fish_Data.data[this.typeid].itemId;
        let Num = DMB_Fish.instance.Fish_Data.data[this.typeid].itemNum;
        cc.log("领取");
        switch (DMB_Fish.instance.collectFish(this.typeid, 1)) {
            case 0: // OK
                {
                    this.RefreshUI_Medium()
                    UI_PlayMS.instance.playSound("confirm");
                    UI_Manager.instance.AddFloatSprite(0.5, this._icon, cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/${id}`, Num,);
                    UI_Events.instance.emitEvents("V_fish_playAnimation", this.typeid);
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
        if (DMB_Fish.instance.VideoCollectCapacity(this.typeid)) // 仓库容量充足
        {
            GameSDK.postEvent2("ads_start_position", 12);
            GameSDK.FcunVideoTsOc((Result) => {
                switch (Result) {
                    case 0: // 未请求到视频
                        {
                            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                        }
                        break;
                    case 1: // OK
                        {
                            let id = DMB_Fish.instance.Fish_Data.data[self.typeid].itemId;
                            let Num = DMB_Fish.instance.Fish_Data.data[self.typeid].itemNum;

                            DMB_Fish.instance.collectFish(self.typeid, 2);
                            self.RefreshUI_Medium();
                            UI_PlayMS.instance.playSound("confirm");
                            UI_Manager.instance.AddFloatSprite(0.5, self._icon, cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/${id}`, Num * 2);
                            UI_Events.instance.emitEvents("V_fish_playAnimation", this.typeid);

                            GameSDK.postEvent2("ads_finish_position", 12);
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

    /** 选中 事件 */
    SelectedEvent(e) {
        if (this.listSelect == e.target["tagid"]) {
            return;
        }
        if (DMB_Fish.instance.Fish_Data.data[this.typeid].state != 0) {
            return;
        }

        UI_PlayMS.instance.playSound("button");
        this.listSelect = e.target["tagid"];
        let nameArr = GameData.instance.sortItem["fish"];
        let len = nameArr.length;
        for (let i = 0; i < len; i++) {
            this.listNode.children[i].getChildByName("Guang").active = (i == this.listSelect ? true : false);
        }
        this.RefreshUI_Medium();
    }

    /** 未解锁提醒 */
    SelectedTips(e) {
        UI_PlayMS.instance.playSound("button");
        let tagid = e.target["tagid"];
        let nameArr = GameData.instance.sortItem["fish"];
        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${BasicsConfig.Item_config[nameArr[tagid]].unlock + 1}`]));
    }

}
