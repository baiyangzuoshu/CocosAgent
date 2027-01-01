import { i18nMgr } from "../../i18n/i18nMgr";
import { GameData } from "../../Model/M_Basics/GameData";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 库房 */
@ccclass("V_StorageRoomPre_86f62ZQQDlHyZetlzzIzoxC") export default class V_StorageRoomPre extends UI_ctrl {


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

    /** 物品列表 */
    listNode: cc.Node = null;

    /** 等级 */
    _level: cc.Node = null;
    /** 容量 */
    _capacity: cc.Node = null;
    /** 升级按钮 */
    _UpBtn: cc.Node = null;

    /** 出售 */
    _SellNode: cc.Node = null;

    /** 分类ID */
    CategoryID: number = 0;
    /** 分类Id 数组 */
    sortArr: Array<any> = [];

    /** 打开 初始化 */
    init(Data) {
        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;

        this.sortArr = Object.keys(GameData.instance.sortItem);
        this.CategoryID = Data.MainType;

        this.CategoryList = cc.find("Canvas/UIAddNode/StorageRoomPre/Btnlist");
        this.listNode = cc.find("Canvas/UIAddNode/StorageRoomPre/DiBan/ScrollView/view/content");

        this._level = cc.find("Canvas/UIAddNode/StorageRoomPre/DiBan/ShuoMing/Level_");
        this._capacity = cc.find("Canvas/UIAddNode/StorageRoomPre/DiBan/ShuoMing/capacity");
        this._UpBtn = cc.find("Canvas/UIAddNode/StorageRoomPre/DiBan/ShuoMing/UpBtn");
        this._SellNode = cc.find("Canvas/UIAddNode/StorageRoomPre/SellNode");


        this._SellNode.active = false;

        this.RefreshUI_left();
        this.RefreshUI_goodsList();
        this.RefreshLevel();

        let self = this;
        let len = this.sortArr.length;
        for (let index = 0; index < len; index++) {
            if (this.sortArr[index] != "stall") // 文具  食品  生活
            {
                this.add_button_Listen(this.CategoryList.children[index].getChildByName("Btn"), this, function () {
                    if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
                        cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
                        return;
                    } else {
                        GameData.instance.ClickTimeCount = 0;
                    }
                    if (self.CategoryID != index) {
                        UI_PlayMS.instance.playSound("button");
                        self.CategoryID = index
                        self.RefreshUI_left();
                        self.RefreshUI_goodsList();
                    }
                }, 0);
            }
        }

        this.add_button_Listen(this._UpBtn, this, this.FuncUpStorageRoom, 0);

        // 添加事件 关闭界面
        this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);
        UI_Events.instance.onEvents("V_StorageRoomPre_RefreshLevel", this.RefreshLevel, this);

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


    }

    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("CloseGamePrefab", "StorageRoomPre");
    }

    onDisable() {
        this.remove_button_Listen();
        this.IsItSmall = true;
        UI_Events.instance.offEvents("V_StorageRoomPre_RefreshLevel", this.RefreshLevel, this);
    }

    /** 刷新UI- 右 */
    RefreshUI_left() {

        let len = this.sortArr.length;
        for (let index = 0; index < len; index++) {
            if (this.sortArr[index] == "stall")  // 文具  食品  生活
            {
                this.CategoryList.children[index].active = false;
            } else {
                this.CategoryList.children[index].active = true;
                this.CategoryList.children[index].getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`itemsort.${this.sortArr[index]}`);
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

        }
    }

    /** 刷新物品列表 */
    RefreshUI_goodsList() {
        // cc.log(this.sortArr[this.CategoryID], GameData.instance.sortItem[this.sortArr[this.CategoryID]])
        let len1 = this.listNode.children.length;
        let len2 = GameData.instance.sortItem[this.sortArr[this.CategoryID]].length;
        let len = Math.max(len1, len2);
        for (let index = 0; index < len; index++) {
            if (index < len2) {
                if (this.listNode.children[index] == undefined || this.listNode.children[index] == null) // 不存在
                {
                    this.listNode.addChild(cc.instantiate(this.listNode.children[0]));
                }
                this.listNode.children[index].active = true;
                this.ItemDetails(index);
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

    /** 详情 */
    ItemDetails(index: number) {
        this.listNode.children[index].getChildByName("Btn").off(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);

        let itemId = GameData.instance.sortItem[this.sortArr[this.CategoryID]][index];
        let itemNum = DMA_StorageRoom.instance.ViewItemNumber(itemId);


        UI_Manager.instance.loadNewReleaseOld(this.listNode.children[index].getChildByName("icon"), `texture/goods/${itemId}`, null, false);
        this.listNode.children[index].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${itemId}._Name`);
        this.listNode.children[index].getChildByName("Num_").getComponent(cc.Label).string = `x${itemNum} `;

        if (BasicsConfig.Item_config[itemId].Type != "material") {
            this.listNode.children[index].getChildByName("Btn")["TypeId"] = this.CategoryID;
            this.listNode.children[index].getChildByName("Btn")["PosId"] = index;
            this.listNode.children[index].getChildByName("Btn")["itemId"] = itemId;
            this.listNode.children[index].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);
        }

        this.listNode.children[index].getChildByName("JiaGe_").getComponent(cc.Label).string = ""; // GameData.instance.foodPrice[itemId].toFixed(2);
        if (itemNum <= 0) //库存小于0 不显示
        {
            this.listNode.children[index].active = false;
        }
    }

    /** 刷新等级 */
    RefreshLevel() {

        this._level.getComponent(cc.Label).string = i18nMgr._getString("StorageRoom.Level", [`${GameData.instance.MasterData.StorageRoomLevel + 1}`]);
        /** 库房物品总量 */
        let ItemTotal = DMA_StorageRoom.instance.ViewItemTotal();
        /** 库房容量 */
        let Capacity = RoomConfig.StorageRoom_config[GameData.instance.MasterData.StorageRoomLevel].capacity;
        if (ItemTotal > Capacity) {
            this._capacity.color = new cc.Color(160, 0, 0);
        } else {
            this._capacity.color = new cc.Color(100, 30, 0);
        }
        this._capacity.getComponent(cc.Label).string = `${ItemTotal}/${Capacity}`;


    }


    /** 选中 事件 */
    SelectedEvent(e) {
        UI_PlayMS.instance.playSound("button");
        // cc.log(e.target["TypeId"], e.target["PosId"], e.target["itemId"]);

        this._SellNode.active = true;
        let self = this;
        this._SellNode.getComponent("V_StorageRoomSellPre").init(e.target["itemId"], function (JG) {
            self._SellNode.active = false;
            if (JG == true) {
                self.ItemDetails(e.target["PosId"]);
                self.RefreshLevel();
            }
        })

    }

    /** 升级 事件 */
    FuncUpStorageRoom() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 1, Subtype: -1 });
    }


}
