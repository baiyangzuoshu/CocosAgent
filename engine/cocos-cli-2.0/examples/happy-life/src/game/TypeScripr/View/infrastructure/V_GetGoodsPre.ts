import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import { DMB_Farm } from "../../Model/M_instance/DMB_Farm";
import { DMB_Fish } from "../../Model/M_instance/DMB_Fish";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 物品详情 并获取 */
@ccclass("V_GetGoodsPre") export default class V_GetGoodsPre extends cc.Component {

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

    /** 物品ID */
    ItemId_ = "";

    /** 类型名 */
    TypeName: string = "";


    // onLoad() { }


    close_Btn() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }

        UI_PlayMS.instance.playSound("button");
        // 关闭 界面
        this.node.active = false;
    }

    /**
     * @param ItemId 物品ID
     * @param Type 类型 指的 厨房 订单
     */
    init(ItemId: string, Type: string = null) {

        this.ItemId_ = ItemId;
        this.TypeName = Type;

        if (BasicsConfig.Item_config[ItemId].Cycle) {
            this.node.getChildByName("DiBan").getChildByName("time_").getComponent(cc.Label).string = FuncCommon.formatTime1(BasicsConfig.Item_config[ItemId].Cycle * 1000);
        } else {
            this.node.getChildByName("DiBan").getChildByName("time_").getComponent(cc.Label).string = "";
        }
        this.node.getChildByName("DiBan").getChildByName("stock_").getComponent(cc.Label).string = i18nMgr._getString("Kitchen.Inventory") + DMA_StorageRoom.instance.ViewItemNumber(ItemId);
        this.node.getChildByName("DiBan").getChildByName("name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${ItemId}._Name`);
        this.node.getChildByName("DiBan").getChildByName("describe_").getComponent(cc.Label).string = i18nMgr._getString(`item.${ItemId}._Describe`);

        UI_Manager.instance.loadNewReleaseOld(this.node.getChildByName("DiBan").getChildByName("icon"), `texture/goods/${ItemId}`, null, false);

    }

    Func_HuoQu() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }

        UI_PlayMS.instance.playSound("button");

        // 厨房
        if (this.TypeName != "Kitchen") {
            UI_Events.instance.emitEvents("CloseGamePrefab", "KitchenRoomPre");
        } else {
            if (BasicsConfig.Item_config[this.ItemId_].Type != "kitchen") {
                UI_Events.instance.emitEvents("CloseGamePrefab", "KitchenRoomPre");
            }
        }


        // 货运站
        UI_Events.instance.emitEvents("CloseGamePrefab", "FreightStationPre");

        // 食堂
        UI_Events.instance.emitEvents("CloseGamePrefab", "MessHallStationPre");

        // 外出
        UI_Events.instance.emitEvents("CloseGamePrefab", "goOut1Pre");

        this.node.active = false;

        let ItemType = BasicsConfig.Item_config[this.ItemId_].Type;
        if (ItemType == "farming") // 跳转 农作物
        {
            let obj_ = cc.find("Canvas/UIAddNode/SeedSelection_farming")
            obj_.setPosition(0, 0);
            obj_.active = true;
            obj_.getComponent("V_farming_seed").init();
            // let len = DMB_Farming.instance.Farming_data.data.length;
            // for (let i = 0; i < len; i++) {
            //     if (DMB_Farming.instance.Farming_data.data[i].state == 0)  // 空位置
            //     {
            //         break;
            //     }
            // }
        }
        else if (ItemType == "orchard") // 跳转 果园
        {
            let obj_ = cc.find("Canvas/UIAddNode/SeedSelection_orchard");
            obj_.setPosition(0, 0);
            obj_.active = true;
            obj_.getComponent("V_orchard_seed").init();
            // let len = DMB_Orchard.instance.Orchard_data.data.length;
            // for (let i = 0; i < len; i++) {
            //     if (DMB_Orchard.instance.Orchard_data.data[i].state == 0)  // 空位置
            //     {
            //         break;
            //     }
            // }
        }
        else if (ItemType == "flowers") // 跳转 花卉
        {
            let obj_ = cc.find("Canvas/UIAddNode/SeedSelection_flowers");
            obj_.setPosition(0, 0);
            obj_.active = true;
            obj_.getComponent("V_flowers_seed").init();
            // let len = DMB_Flowers.instance.Flowers_data.data.length;
            // for (let i = 0; i < len; i++) {
            //     if (DMB_Flowers.instance.Flowers_data.data[i].state == 0)  // 空位置
            //     {
            //         break;
            //     }
            // }
        }
        else if (ItemType == "farm") // 跳转 养殖
        {
            let ItrmArr = GameData.instance.sortItem["farm"];
            let len = ItrmArr.length
            for (let TT = 0; TT < len; TT++) {
                if (ItrmArr[TT] == this.ItemId_) {
                    if (DMB_Farm.instance.Farm_Data.own[TT] == 1) // 已购买
                    {
                        UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FarmPre", MainType: -1, Subtype: TT });
                    }
                    // else  // 未购买
                    // {
                    //     UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "BuildPurchasePre", MainType: 3, Subtype: TT });
                    // }
                    break;
                }
            }
        }
        else if (ItemType == "fish") // 跳转 水产
        {

            // 判断是否正在养殖
            for (let index = 0; index < 4; index++) {
                if (DMB_Fish.instance.Fish_Data.own[index] == 1) // 已购买
                {
                    if (DMB_Fish.instance.Fish_Data.data[index].itemId == this.ItemId_) {
                        UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FishPre", MainType: index, Subtype: -1 });
                        return;
                    }
                }
            }

            // 判断是否存在空位
            for (let index = 0; index < 4; index++) {
                if (DMB_Fish.instance.Fish_Data.own[index] == 1) // 已购买
                {
                    if (DMB_Fish.instance.Fish_Data.data[index].state == 0) {
                        let ItrmArr = GameData.instance.sortItem["fish"];
                        let len = ItrmArr.length
                        for (let TT = 0; TT < len; TT++) {
                            if (ItrmArr[TT] == this.ItemId_) {
                                UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FishPre", MainType: index, Subtype: TT });
                                return;
                            }
                        }
                    }
                }
            }
        }
        else if (ItemType == "rare") // 跳转 稀有物品
        {

        }
        else if (ItemType == "kitchen") // 跳转 厨房加工
        {
            if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[this.ItemId_].unlock && GameData.instance.MasterData.KitchenRoomLevel >= BasicsConfig.Item_config[this.ItemId_].machining) //  此物品已解锁
            {
                // if (this.TypeName != "Kitchen") {
                // } else {
                // }

                /** 分类Id */
                let sortArr = Object.keys(GameData.instance.kitchen_sortItem);
                let TypeSub = BasicsConfig.Item_config[this.ItemId_].TypeSub;
                let Index: number = sortArr.indexOf(TypeSub);

                let PosId: number = 0;
                let ItrmArr = GameData.instance.kitchen_sortItem[TypeSub];
                let len = ItrmArr.length
                for (let TT = 0; TT < len; TT++) {
                    if (ItrmArr[TT] == this.ItemId_) {
                        PosId = TT;
                        break;
                    }
                }

                UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "KitchenRoomPre", MainType: Index, Subtype: PosId });
            }
            else // 此物品还未解锁
            {
                UI_Manager.instance.AddFloatLabel("此物品还未解锁,尽快升级厨房解锁此物品");
            }
        }
    }



}
