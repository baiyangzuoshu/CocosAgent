import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_DeliverGoods } from "../../Model/M_instance/DMA_DeliverGoods";
import { DMA_FreightStation } from "../../Model/M_instance/DMA_FreightStation";
import { DMA_KitchenRoom } from "../../Model/M_instance/DMA_KitchenRoom";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 厨房 */
@ccclass("V_KitchenRoomPre") export default class V_KitchenRoomPre extends UI_ctrl {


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

    /** 分类列表 */
    CategoryList: cc.Node = null;

    /** 加工列表 */
    MachiningList: cc.Node = null;
    /** 一键领取 */
    Onekey: cc.Node = null;

    /** 物品加工图标 */
    _icon: cc.Node = null;
    /**物品加工订单所需数量 */
    _orderNum: cc.Node = null;
    /**物品加工库存 */
    _Num: cc.Node = null;
    /** 物品加工名称 */
    _Name: cc.Node = null;
    /** 物品加工描述 */
    _Describe: cc.Node = null;
    /** 物品加工周期 */
    _cycle_: cc.Node = null;
    /** 物品加工原料 */
    _materials: cc.Node = null;
    /** 加工按钮 */
    _Processing: cc.Node = null;

    /** 可加工列表 */
    listNode: cc.Node = null;

    /** 升级按钮 */
    _KitchenUpBtn: cc.Node = null;
    /** 厨房等级 */
    _Kitchenlevel: cc.Node = null;
    /** 厨房等级 */
    _ReceiveVideo: cc.Node = null;


    /** 分类ID */
    CategoryID: number = 0;
    /** 可加工选中ID */
    listSelect: number = 0;
    /** 分类Id 数组 */
    sortArr: Array<any> = [];

    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("CloseGamePrefab", "KitchenRoomPre");
    }

    /** 打开 初始化 */
    init(Data) {
        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;

        this.CategoryID = Data.MainType;
        this.listSelect = Data.Subtype;

        this.scheduleOnce((dt) => {

            /** 分类Id */
            this.sortArr = Object.keys(GameData.instance.kitchen_sortItem);

            this.MachiningList = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Shang/list");
            this.Onekey = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Shang/Onekey");

            this._Name = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Zhong/name_");
            this._icon = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Zhong/Kuang/icon");

            this._orderNum = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Zhong/Ordernum_");
            this._Num = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Zhong/num_");
            this._cycle_ = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Zhong/BtnProcessing/cycle_");
            this._Describe = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Zhong/describe_");
            this._materials = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Zhong/node");
            this._Processing = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Zhong/BtnProcessing");

            this.listNode = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/Xia/ScrollView/view/content");
            this.CategoryList = cc.find("Canvas/UIAddNode/KitchenRoomPre/Btnlist");

            this._KitchenUpBtn = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/ShuoMing/UpBtn");
            this._Kitchenlevel = cc.find("Canvas/UIAddNode/KitchenRoomPre/DiBan/ShuoMing/Level_");

            this.RefreshUI_left();
            this.RefreshUI_upper();
            this.RefreshUI_Medium();
            this.RefreshUI_lower();
            this.RefreshUI_upLevel();

            let len1 = this.sortArr.length;
            let self = this;
            /** 添加点击事件- 右 */
            for (let index = 0; index < len1; index++) {
                this.add_button_Listen(this.CategoryList.children[index].getChildByName("Btn"), this, function () {
                    if (self.CategoryID != index && GameData.instance.MasterData.KitchenRoomLevel >= index) {
                        UI_PlayMS.instance.playSound("button");
                        cc.log(index);
                        self.CategoryID = index;
                        self.listSelect = 0;
                        self.listNode.x = 0;
                        self.RefreshUI_left();
                        self.RefreshUI_upper();
                        self.RefreshUI_Medium();
                        self.RefreshUI_lower();
                    } else if (GameData.instance.MasterData.KitchenRoomLevel < index) {
                        UI_PlayMS.instance.playSound("button");
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Kitchen.unlockLevel", [`${index + 1}`]));
                    }
                }, 0);
            }
            /** 添加点击事件- 上 */
            for (let index = 0; index < 10; index++) {
                this.add_button_Listen(this.MachiningList.children[index].getChildByName("Btn"), this, function () {
                    if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
                        cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
                        return;
                    } else {
                        GameData.instance.ClickTimeCount = 0;
                    }
                    UI_PlayMS.instance.playSound("button");
                    self.Func_MachiningList(self.CategoryID, index)
                }, 0);
            }

            /** 添加点击事件 开始加工 */
            this.add_button_Listen(this._Processing, this, this.Func_Processing, 0)
            /** 添加点击事件 一键领取 */
            this.add_button_Listen(this.Onekey.getChildByName("Onekey"), this, this.Func_Onekey, 0)
            /** 添加点击事件 一键双倍领取 */
            this.add_button_Listen(this.Onekey.getChildByName("OnekeyVideo"), this, this.Func_OnekeyVideo, 0)

            /** 添加点击事件 一键双倍领取 */
            this.add_button_Listen(this._KitchenUpBtn, this, this.Func_KitchenUp, 0)

            // 添加事件 关闭界面
            this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);
            UI_Events.instance.onEvents("V_KitchenRoomPre_updatetime", this.updatetime_, this);
            UI_Events.instance.onEvents("V_KitchenRoomPre_RefreshUI_left", this.RefreshUI_left, this);
            UI_Events.instance.onEvents("V_KitchenRoomPre_RefreshUI_lower", this.RefreshUI_lower, this);
            UI_Events.instance.onEvents("V_KitchenRoomPre_RefreshUI_upLevel", this.RefreshUI_upLevel, this);

            this.listNode.x = 0;
            if (GameData.instance.IsGuidePattern == true) //   引导模式 
            {
                this.scheduleOnce(function () {
                    UI_Events.instance.emitEvents("Game_startGuide");
                    UI_Events.instance.emitEvents("CloseMask");
                }, 0.1)
            }
            else  //   非 引导模式 
            {
                UI_Events.instance.emitEvents("CloseMask");
            }


        });
    }
    onDisable() {
        this.remove_button_Listen();
        this.IsItSmall = true;
        UI_Events.instance.offEvents("V_KitchenRoomPre_updatetime", this.updatetime_, this);
        UI_Events.instance.offEvents("V_KitchenRoomPre_RefreshUI_left", this.RefreshUI_left, this);
        UI_Events.instance.offEvents("V_KitchenRoomPre_RefreshUI_lower", this.RefreshUI_lower, this);
        UI_Events.instance.offEvents("V_KitchenRoomPre_RefreshUI_upLevel", this.RefreshUI_upLevel, this);
    }

    /** 刷新UI- 右 */
    RefreshUI_left() {
        let len1 = this.sortArr.length;
        for (let index = 0; index < len1; index++) {
            if (GameData.instance.MasterData.KitchenRoomLevel >= index) // 已解锁
            {
                this.CategoryList.children[index].getChildByName("Suo").active = false;
                if (this.CategoryID == index) // 已选中
                {
                    this.CategoryList.children[index].getChildByName("icon").active = false;
                    this.CategoryList.children[index].getChildByName("TXT").color = new cc.Color(214, 173, 107);
                }
                else// 未选中
                {
                    this.CategoryList.children[index].getChildByName("icon").active = true;
                    this.CategoryList.children[index].getChildByName("TXT").color = new cc.Color(141, 129, 109);
                }
            }
            else // 未解锁
            {
                this.CategoryList.children[index].getChildByName("Suo").active = true;
                this.CategoryList.children[index].getChildByName("icon").active = true;
                this.CategoryList.children[index].getChildByName("TXT").color = new cc.Color(141, 129, 109);
            }
            this.CategoryList.children[index].getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`itemsort.${this.sortArr[index]}`);
        }
    }

    /** 刷新UI- 上 */
    RefreshUI_upper() {
        let num = DMA_KitchenRoom.instance.BuyData[this.CategoryID];
        let len = DMA_KitchenRoom.instance.MachiningData[this.CategoryID].length;
        for (let index = 0; index < 10; index++) {
            if (index < num) // 已购买
            {
                if (index < len) // 存在加工
                {
                    UI_Manager.instance.loadNewReleaseOld(this.MachiningList.children[index].getChildByName("icon"), `texture/goods/${DMA_KitchenRoom.instance.MachiningData[this.CategoryID][index].id}`, null, false);
                    this.MachiningList.children[index].getChildByName("state0").active = false;
                    switch (DMA_KitchenRoom.instance.MachiningData[this.CategoryID][index].state) {
                        case 0: // 等待中
                            {
                                this.MachiningList.children[index].getChildByName("state1").active = true;
                                this.MachiningList.children[index].getChildByName("state2").active = false;
                                this.MachiningList.children[index].getChildByName("state3").active = false;
                            }
                            break;
                        case 1: // 加工中
                            {
                                this.MachiningList.children[index].getChildByName("state1").active = false;
                                this.MachiningList.children[index].getChildByName("state2").active = true;
                                this.MachiningList.children[index].getChildByName("state3").active = false;
                                this.updatetime_({ Category: this.CategoryID, index: index, state: false });
                            }
                            break;
                        case 2: //成熟未收获
                            {
                                this.MachiningList.children[index].getChildByName("state1").active = false;
                                this.MachiningList.children[index].getChildByName("state2").active = false;
                                this.MachiningList.children[index].getChildByName("state3").active = true;
                            }
                            break;
                    }
                }
                else // 空位
                {
                    this.MachiningList.children[index].getChildByName("icon").getComponent(cc.Sprite).spriteFrame = null;
                    this.MachiningList.children[index].getChildByName("icon")["tagid"] = null;
                    this.MachiningList.children[index].getChildByName("state0").active = true;
                    this.MachiningList.children[index].getChildByName("state1").active = false;
                    this.MachiningList.children[index].getChildByName("state2").active = false;
                    this.MachiningList.children[index].getChildByName("state3").active = false;
                }

                this.MachiningList.children[index].getChildByName("state4").active = false;
            }
            else //未购买
            {
                this.MachiningList.children[index].getChildByName("icon").getComponent(cc.Sprite).spriteFrame = null;
                this.MachiningList.children[index].getChildByName("icon")["tagid"] = null;
                this.MachiningList.children[index].getChildByName("state0").active = false;
                this.MachiningList.children[index].getChildByName("state1").active = false;
                this.MachiningList.children[index].getChildByName("state2").active = false;
                this.MachiningList.children[index].getChildByName("state3").active = false;
                this.MachiningList.children[index].getChildByName("state4").active = true;
                this.MachiningList.children[index].getChildByName("state4").getChildByName("Btn").getChildByName("GemNum").getComponent(cc.Label).string = `${RoomConfig.KitchenRoomPosUnlock_config[index]}`;
            }
        }

        this.Onekey.getChildByName("OnekeyVideo").active = VideoSwitch.instance.kitchenRoomOnekeyDouble;

    }
    /** 刷新 成熟时间 */
    updatetime_(data: { Category: number, index: number, state: boolean }) {
        if (data.state == false && data.Category == this.CategoryID) {
            this.MachiningList.children[data.index].getChildByName("state2").getChildByName("shiJian").getChildByName("time_").getComponent(cc.Label).string = `${FuncCommon.formatTime2(DMA_KitchenRoom.instance.MachiningData[this.CategoryID][data.index].endTime - GameData.instance.TimeServer)}`;
            let id = DMA_KitchenRoom.instance.MachiningData[this.CategoryID][data.index].id;
            let quickenTime = BasicsConfig.Item_config[id].quicken * 1000;
            let endTime = DMA_KitchenRoom.instance.MachiningData[this.CategoryID][data.index].endTime;
            let gem = Math.ceil((endTime - GameData.instance.TimeServer) / quickenTime);
            this.MachiningList.children[data.index].getChildByName("state2").getChildByName("Btn").getChildByName("GemNum").getComponent(cc.Label).string = `x${gem}`;
        } else {
            this.RefreshUI_upper();
            this.RefreshUI_Medium();
        }
    }

    /** 刷新UI- 中 */
    RefreshUI_Medium() {

        /** 此类物品ID */
        let nameArr = GameData.instance.kitchen_sortItem[this.sortArr[this.CategoryID]];
        let itemId = nameArr[this.listSelect];

        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/goods/${itemId}`, null, false);
        this._Name.getComponent(cc.Label).string = i18nMgr._getString(`item.${itemId}._Name`);
        this._Describe.getComponent(cc.Label).string = i18nMgr._getString(`item.${itemId}._Describe`);

        let Num = DMA_DeliverGoods.instance.DeliverGoods_ViewItemNum(itemId) + DMA_FreightStation.instance.FreightStation_ViewItemNum(itemId);
        this._orderNum.getComponent(cc.Label).string = i18nMgr._getString("Kitchen.orderNeed") + `${Num}`;

        this._Num.getComponent(cc.Label).string = i18nMgr._getString("Kitchen.Inventory") + `${DMA_StorageRoom.instance.ViewItemNumber(itemId)}`;
        this._cycle_.getComponent(cc.Label).string = `${FuncCommon.formatTime2(BasicsConfig.Item_config[itemId].Cycle * 1000)}`;

        let material = BasicsConfig.Item_config[itemId].material;
        let materialarr = Object.keys(material);
        let len = materialarr.length;
        for (let index = 0; index < 4; index++) {

            this._materials.children[index].getChildByName("Btn").targetOff(this);
            if (index < len) {
                this._materials.children[index].active = true;
                UI_Manager.instance.loadNewReleaseOld(this._materials.children[index].getChildByName("icon"), `texture/goods/${materialarr[index]}`, null, false);
                /** 仓库数量 */
                let itemNum: number = DMA_StorageRoom.instance.ViewItemNumber(materialarr[index]);
                /** 需求量 */
                let Num: number = material[materialarr[index]]
                /** 名称 */
                let goodsName = i18nMgr._getString(`item.${materialarr[index]}._Name`);

                if (itemNum >= Num) // 满足
                {
                    this._materials.children[index].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#6D5220>${goodsName}</color><color=#99e06e><outline color= #233e10 width=2 >${itemNum}/${Num}</outline></color>`;
                }
                else // 不满足
                {
                    this._materials.children[index].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#6D5220>${goodsName}</color><color=#EE7171><outline color= #442812 width=2 >${itemNum}/${Num}</outline></color>`;
                }

                this._materials.children[index].getChildByName("Btn")["index"] = index;
                this._materials.children[index].getChildByName("Btn")["ItemId"] = materialarr[index];
                this._materials.children[index].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.MaterialDetails, this);

            } else {
                this._materials.children[index].active = false;
            }
        }

    }

    /** 刷新UI- 下 */
    RefreshUI_lower() {
        /** 此类物品ID */
        let nameArr = GameData.instance.kitchen_sortItem[this.sortArr[this.CategoryID]];
        /** 存在孩子 */
        let len1 = this.listNode.children.length;
        /** 此类数量 */
        let len2 = nameArr.length;
        let len = Math.max(len1, len2);
        for (let index = 0; index < len; index++) {
            if (index < len2) {
                if (this.listNode.children[index] == undefined || this.listNode.children[index] == null) // 不存在
                {
                    this.listNode.addChild(cc.instantiate(this.listNode.children[0]));
                }
                this.listNode.children[index].active = true;

                this.listNode.children[index].getChildByName("Btn").off(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);
                this.listNode.children[index].getChildByName("Btn").off(cc.Node.EventType.TOUCH_START, this.SelectedTips, this);


                this.listNode.children[index].getChildByName("Btn")["tagid"] = index;
                if (GameData.instance.MasterData.KitchenRoomLevel >= BasicsConfig.Item_config[nameArr[index]].machining) // 已解锁
                {
                    UI_Manager.instance.loadNewReleaseOld(this.listNode.children[index].getChildByName("icon"), `texture/goods/${nameArr[index]}`, null, false);
                    this.listNode.children[index].getChildByName("Suo").active = false;
                    this.listNode.children[index].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);
                }
                else // 未解锁
                {
                    UI_Manager.instance.loadNewReleaseOld(this.listNode.children[index].getChildByName("Suo").getChildByName("icon"), `texture/goods/${nameArr[index]}`, null, false);
                    this.listNode.children[index].getChildByName("Suo").active = true;
                    this.listNode.children[index].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.SelectedTips, this);
                }
                this.listNode.children[index].getChildByName("Guang").active = (index == this.listSelect ? true : false);

                this.listNode.children[index].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${nameArr[index]}._Name`);


            } else {
                if (this.listNode.children[index] == undefined || this.listNode.children[index] == null) // 不存在
                {
                    // 不做处理
                }
                else// 存在
                {
                    this.listNode.children[index].active = false;
                }
            }
        }
    }

    /** 刷新UI- 下(升级) */
    RefreshUI_upLevel() {
        this._Kitchenlevel.getComponent(cc.Label).string = i18nMgr._getString("Kitchen.Level", [`${GameData.instance.MasterData.KitchenRoomLevel + 1}`]);
    }

    /** 选中 事件 */
    SelectedEvent(e) {
        if (this.listSelect == e.target["tagid"]) {
            return;
        }
        UI_PlayMS.instance.playSound("button");

        let nameArr = GameData.instance.kitchen_sortItem[this.sortArr[this.CategoryID]];

        this.listSelect = e.target["tagid"];
        let len = nameArr.length;
        for (let index = 0; index < len; index++) {
            this.listNode.children[index].getChildByName("Guang").active = (index == this.listSelect ? true : false);
        }

        this.RefreshUI_Medium();
    }

    /** 未解锁提醒 */
    SelectedTips(e) {
        UI_PlayMS.instance.playSound("button");
        let tagid = e.target["tagid"];
        /** 此类物品ID */
        let nameArr = GameData.instance.kitchen_sortItem[this.sortArr[this.CategoryID]];
        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Kitchen.unlockLevel", [`${BasicsConfig.Item_config[nameArr[tagid]].machining + 1}`]));

    }

    /** 材料详情并获取 */
    MaterialDetails(e) {
        UI_PlayMS.instance.playSound("button");
        let index = e.target["index"];
        let ItemId = e.target["ItemId"];

        // cc.log("厨房 clickObj", index, ItemId);

        let clickObj = this._materials.children[index];

        let Obj = cc.find("Canvas/UIAddNode/GetGoodsPre");
        Obj.active = true;

        // 坐标装换 局部 转 世界 坐标
        let WorldPos = clickObj.parent.convertToWorldSpaceAR(clickObj.getPosition());
        // 坐标装换    世界 转 局部 坐标
        let Pos = cc.find("Canvas/UIAddNode").parent.convertToNodeSpaceAR(WorldPos);
        Obj.getChildByName("DiBan").setPosition(Pos);
        let Index = cc.find("Canvas/UIAddNode").children.length + 1;
        Obj.setSiblingIndex(Index)

        Obj.getComponent("V_GetGoodsPre").init(ItemId, "Kitchen");
    }

    /** 开始加工 */
    Func_Processing() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        /** 此类物品ID */
        let nameArr = GameData.instance.kitchen_sortItem[this.sortArr[this.CategoryID]];

        switch (DMA_KitchenRoom.instance.StartMaking(this.CategoryID, nameArr[this.listSelect])) {
            case 0: // OK
                {
                    this.RefreshUI_upper();
                    this.RefreshUI_Medium();
                }
                break;
            case 1: // 无位置
                {
                    UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Kitchen.PosTips"));
                }
                break;
            case 2: // 材料 不足
                {
                    UI_Manager.instance.AddFloatLabel(i18nMgr._getString("machiningMaterial_No"));
                }
                break;
        }
    }

    /** 加工列表事件 */
    Func_MachiningList(TypeID: number, PosID: number) {
        UI_PlayMS.instance.playSound("button");
        let num = DMA_KitchenRoom.instance.BuyData[this.CategoryID];
        let len = DMA_KitchenRoom.instance.MachiningData[this.CategoryID].length;

        if (PosID < num) // 已购买
        {
            if (PosID < len) // 存在加工
            {

                switch (DMA_KitchenRoom.instance.MachiningData[TypeID][PosID].state) {
                    case 0: // 等待中
                        {
                            cc.log(TypeID, PosID, "等待中 忽略不做处理");
                        }
                        break;
                    case 1: // 可加速
                        {
                            switch (DMA_KitchenRoom.instance.FastMaking(TypeID, PosID)) {
                                case 0: // ok
                                    {
                                        this.RefreshUI_upper();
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
                        break;
                    case 2: //成熟未收获
                        {
                            let id = DMA_KitchenRoom.instance.MachiningData[TypeID][PosID].id;
                            let num = DMA_KitchenRoom.instance.MachiningData[TypeID][PosID].num;
                            switch (DMA_KitchenRoom.instance.colheitaMaking(TypeID, PosID)) {
                                case 0: // ok
                                    {
                                        UI_PlayMS.instance.playSound("confirm");
                                        UI_Manager.instance.AddFloatSprite(0.5, this.MachiningList.children[PosID].getChildByName("icon"), cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/${id}`, num,);
                                        this.RefreshUI_upper();
                                        this.RefreshUI_Medium();
                                    }
                                    break;
                                case 1: // 仓库容量不足
                                    {
                                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Public_CKRLBU1"));
                                    }
                                    break;
                            }
                        }
                        break;
                }
            }
            else // 空位
            {
                cc.log(TypeID, PosID, "空位 忽略不做处理");
            }

        }
        else //未购买
        {
            switch (DMA_KitchenRoom.instance.BuyKitchenRoom(TypeID, PosID)) {
                case 0: // ok
                    {
                        this.RefreshUI_upper();
                    }
                    break;
                case 4: // 请按顺序购买
                    {
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Kitchen.OrderBuy"));
                    }
                    break;
                case 5: // 宝石不足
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

    }

    /** 一键领取 */
    Func_Onekey() {

        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }

        let len = DMA_KitchenRoom.instance.MachiningData[this.CategoryID].length;
        if (len == 0) {
            return;
        }
        UI_PlayMS.instance.playSound("button");


        let idArr = [];
        let numArr = [];
        for (let index = 0; index < len; index++) {
            if (DMA_KitchenRoom.instance.MachiningData[this.CategoryID][index].state == 2 || GameData.instance.TimeServer >= DMA_KitchenRoom.instance.MachiningData[this.CategoryID][index].endTime) {
                idArr.push(DMA_KitchenRoom.instance.MachiningData[this.CategoryID][index].id);
                numArr.push(DMA_KitchenRoom.instance.MachiningData[this.CategoryID][index].num);
            }
        }

        switch (DMA_KitchenRoom.instance.OneClickColheitaMaking(this.CategoryID, false, 1)) {
            case 0: // ok
                {
                    this.RefreshUI_upper();
                    this.RefreshUI_Medium();
                    let len2 = numArr.length;
                    UI_PlayMS.instance.playSound("confirm");
                    for (let TT = 0; TT < len2; TT++) {
                        UI_Manager.instance.AddFloatSprite(0.5, this.MachiningList.children[TT].getChildByName("icon"), cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/${idArr[TT]}`, numArr[TT],);
                    }
                }
                break;
            case 1: // 仓库容量不足
                {
                    UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Public_CKRLBU1"));
                }
                break;
            case 2: // 加工未完成
                {
                    UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Kitchen.Incomplete"));
                }
                break;
        }

    }
    /** 一键双倍领取 */
    Func_OnekeyVideo() {

        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }

        if (DMA_KitchenRoom.instance.MachiningData[this.CategoryID].length == 0) {
            return;
        }
        UI_PlayMS.instance.playSound("button");

        let result = DMA_KitchenRoom.instance.VideoCollectCapacity(this.CategoryID)

        if (result == 0)// ok
        {
            let self = this;
            GameSDK.postEvent2("ads_start_position", 13);
            GameSDK.FcunVideoTsOc((Result) => {
                switch (Result) {
                    case 0: // 未请求到视频
                        {
                            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                        }
                        break;
                    case 1: // OK
                        {
                            let idArr = [];
                            let numArr = [];
                            let len = DMA_KitchenRoom.instance.MachiningData[self.CategoryID].length;
                            for (let index = 0; index < len; index++) {
                                if (DMA_KitchenRoom.instance.MachiningData[self.CategoryID][index].state == 2 || GameData.instance.TimeServer >= DMA_KitchenRoom.instance.MachiningData[self.CategoryID][index].endTime) {
                                    idArr.push(DMA_KitchenRoom.instance.MachiningData[self.CategoryID][index].id);
                                    numArr.push(DMA_KitchenRoom.instance.MachiningData[self.CategoryID][index].num);
                                }
                            }

                            DMA_KitchenRoom.instance.OneClickColheitaMaking(self.CategoryID, true, 2);

                            self.RefreshUI_upper();
                            self.RefreshUI_Medium();
                            let len2 = numArr.length;
                            UI_PlayMS.instance.playSound("confirm");
                            for (let TT = 0; TT < len2; TT++) {
                                UI_Manager.instance.AddFloatSprite(0.5, self.MachiningList.children[TT].getChildByName("icon"), cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/${idArr[TT]}`, numArr[TT] * 2,);
                            }

                            GameSDK.postEvent2("ads_finish_position", 13);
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
        else if (result == 1) // 加工未完成
        {
            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Kitchen.Incomplete"));
        }
        else if (result == 2) // 仓库容量不足
        {
            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Public_CKRLBU1"));
        }

    }

    /** 升级厨房 */
    Func_KitchenUp() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 0, Subtype: -1 });

    }
}
