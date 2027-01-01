import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import { DMB_Farming } from "../../Model/M_instance/DMB_Farming";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/**  耕田 种子列表*/
@ccclass("V_farming_seed") export default class V_farming_seed extends UI_ctrl {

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

    /** 列表 */
    @property({ type: cc.Node, displayName: "ListNode", tooltip: "列表" })
    ListNode: cc.Node = null;
    /** 手 */
    @property({ type: cc.Node, displayName: "Hand", tooltip: "手" })
    Hand: cc.Node = null;

    /** 当前位置触摸位置 */
    gtPos = -1;
    /** 种子包围盒  世界坐标系 */
    seedboxArr: Array<cc.Rect> = [];
    /** 土地包围盒 世界坐标系 */
    landboxArr: Array<cc.Rect> = [];
    /** 种子ID */
    itemId: string = "";
    /** 种子图 */
    seedImg: cc.Node = null;

    /** 可否关闭界面 (仅引导需要) */
    isClose: boolean = false;

    init(): void {

        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;
        this.gtPos = -1;
        this.seedboxArr = [];
        this.landboxArr = [];
        this.itemId = "";
        this.seedImg = null;

        /** 物品名数组 */
        let nameArr = GameData.instance.sortItem["farming"];
        let len = nameArr.length;
        let childrenNum = this.ListNode.children.length;
        for (let index = 0; index < childrenNum; index++) {
            if (index < len) {
                this.ListNode.children[index].active = true;

                this.ListNode.children[index].getChildByName("name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${nameArr[index]}._Name`);
                if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[nameArr[index]].unlock) // 已解锁
                {
                    this.ListNode.children[index].getChildByName("num_").getComponent(cc.Label).string = `x${DMA_StorageRoom.instance.ViewItemNumber(nameArr[index])}`;
                    this.ListNode.children[index].getChildByName("price_").getComponent(cc.Label).string = `${BasicsConfig.Item_config[nameArr[index]].seedPrice}`;
                    this.ListNode.children[index].getChildByName("cycle_").getComponent(cc.Label).string = `${FuncCommon.formatTime1(BasicsConfig.Item_config[nameArr[index]].Cycle * 1000)}`;
                    this.ListNode.children[index].getChildByName("Unlock").active = false;
                    UI_Manager.instance.loadNewReleaseOld(this.ListNode.children[index].getChildByName("Icon"), `texture/goods/%s`, nameArr[index], false);
                }
                else // 未解锁
                {
                    this.ListNode.children[index].getChildByName("Unlock").active = true;
                    this.ListNode.children[index].getChildByName("Unlock").getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString("unlockLevel", [`${BasicsConfig.Item_config[nameArr[index]].unlock}`]);
                    UI_Manager.instance.loadNewReleaseOld(this.ListNode.children[index].getChildByName("Unlock").getChildByName("Icon"), `texture/goods/%s`, nameArr[index], false);
                }
            } else {
                this.ListNode.children[index].active = false;
            }
        }

        this.add_button_Listen(this.node, this, this.CloseEvent, 0);
        this.add_button_Listen(this.ListNode, this, this.START_Fun, 0);
        this.add_button_Listen(this.ListNode, this, this.MOVE_Fun, 1);
        this.add_button_Listen(this.ListNode, this, this.END_Fun, 2);
        this.add_button_Listen(this.ListNode, this, this.END_Fun, 3);

        if (GameData.instance.IsGuidePattern == true) //   引导模式 
        {
            this.Hand.active = true;
            this.isClose = false;
        }
        else  //   非 引导模式 
        {
            this.Hand.active = false;
            this.isClose = true;
        }
    }

    /** 关闭事件 */
    CloseEvent() {
        if (this.isClose == true) {
            // cc.log("关闭 种子列表");
            UI_PlayMS.instance.playSound("button");
            this.node.setPosition(0, -2500);
            this.node.active = false;
        }
    }


    /** 触摸到屏幕时 */
    START_Fun(event) {
        // cc.log("触摸到屏幕时");
        this.gtPos = -1;
        /** 物品名数组 */
        let nameArr = GameData.instance.sortItem["farming"];
        let len = nameArr.length;

        if (this.seedboxArr.length == 0) {
            //  获取包围盒
            for (let index = 0; index < len; index++) {
                this.seedboxArr[index] = this.ListNode.children[index].getChildByName("Btn").getBoundingBoxToWorld(); // 返回节点在世界坐标系下的对齐轴向的包围盒
            }
        }

        if (this.landboxArr.length == 0) {
            let len2 = RoomConfig.farming_config.length;
            let FarmingNode = cc.find("Canvas/UIMap/farming");
            for (let index = 0; index < len2; index++) {
                this.landboxArr[index] = FarmingNode.children[index].getChildByName("Btn").getBoundingBoxToWorld(); // 返回节点在世界坐标系下的对齐轴向的包围盒
            }
        }

        /** 触摸点世界空间坐标系 */
        let pos = cc.find("Canvas").parent.convertToWorldSpaceAR(event.getLocation());
        for (let index = 0; index < len; index++) {
            if (this.seedboxArr[index].contains(pos)) {
                if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[nameArr[index]].unlock) // 已解锁
                {

                    this.itemId = nameArr[index];
                    this.seedImg = new cc.Node();
                    this.seedImg.addComponent(cc.Sprite);
                    UI_Manager.instance.loadNewReleaseOld(this.seedImg, `texture/goods/AZhongZi_ZuoWu`, null, false);
                    this.seedImg.anchorX = 0.5;
                    this.seedImg.anchorY = 0.5;
                    this.seedImg.scale = 0.75;
                    let WorldPos = this.ListNode.children[index].parent.convertToWorldSpaceAR(this.ListNode.children[index].getPosition());
                    this.seedImg.setPosition(WorldPos);
                    cc.director.getScene().addChild(this.seedImg);

                    //  判断种子价格 
                    // if (GameData.instance.MasterData.GameCash >= BasicsConfig.Item_config[nameArr[index]].seedPrice) {
                    // } else {
                    //     this.itemId = "";
                    //     UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Farm.CashInsufficient"));
                    // }
                }
            }
        }
    }

    /** 屏幕上移动  */
    MOVE_Fun(event) {
        // cc.log("屏幕上移动");
        if (this.itemId == "") {
            return;
        }
        /** 触摸点世界空间坐标系 */
        let pos = cc.find("Canvas").parent.convertToWorldSpaceAR(event.getLocation());

        // 修改种子位置
        if (this.seedImg) {
            this.seedImg.setPosition(pos);
        }

        // 计算耕地位置
        let len = RoomConfig.farming_config.length;
        for (let index = 0; index < len; index++) {
            if (this.landboxArr[index].contains(pos) && this.gtPos !== index) {
                if (index < DMB_Farming.instance.Farming_data.count && DMB_Farming.instance.Farming_data.data[index].state == 0) // 已购买且空位
                {
                    cc.log(`耕田位置=>${index}`);
                    this.gtPos = index;
                    UI_Events.instance.emitEvents("V_farming_cropsPlanting", { index: index, itemId: this.itemId });
                }
            }
        }
    }

    /** 离开屏幕*/
    END_Fun(event) {
        // cc.log("离开屏幕");
        if (this.seedImg) {
            this.seedImg.destroy();
            this.seedImg = null;
        }


        if (GameData.instance.IsGuidePattern == true && this.isClose == true) //   引导模式 
        {
            UI_Events.instance.emitEvents("Game_startGuide");
            this.node.setPosition(0, -2500);
            this.node.active = false;
        }
    }
}