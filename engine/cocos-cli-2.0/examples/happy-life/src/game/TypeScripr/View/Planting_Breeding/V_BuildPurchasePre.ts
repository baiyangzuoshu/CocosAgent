import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMB_Farm } from "../../Model/M_instance/DMB_Farm";
import { DMB_Farming } from "../../Model/M_instance/DMB_Farming";
import { DMB_Fish } from "../../Model/M_instance/DMB_Fish";
import { DMB_Flowers } from "../../Model/M_instance/DMB_Flowers";
import { DMB_Orchard } from "../../Model/M_instance/DMB_Orchard";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 购买建造 0耕地 1果园 2花园 3养殖 4水产 */
@ccclass("V_BuildPurchasePre") export default class V_BuildPurchasePre extends UI_ctrl {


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

    /** 数据 */
    _Data: any = null;
    /** 图标 */
    _icon: cc.Node = null;
    /** 名字 */
    _Name: cc.Node = null;
    /** 解锁 */
    _Unlock: cc.Node = null;
    /** 购买按钮 */
    _purchaseBtn: cc.Node = null;



    /** 打开 初始化 */
    init(Data) {
        this._Data = Data;
        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;

        this._icon = cc.find("Canvas/UIAddNode/BuildPurchasePre/DiBan/DiSe/Kuang/icon");
        this._Name = cc.find("Canvas/UIAddNode/BuildPurchasePre/DiBan/DiSe/Kuang/Name");
        this._Unlock = cc.find("Canvas/UIAddNode/BuildPurchasePre/DiBan/Tips");
        this._purchaseBtn = cc.find("Canvas/UIAddNode/BuildPurchasePre/DiBan/purchaseBtn");

        // 添加事件 关闭界面
        this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);
        this.add_button_Listen(this._purchaseBtn, this, this.purchaseFunc, 0);

        this.RefreshUI();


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
        UI_Events.instance.emitEvents("CloseGamePrefab", "BuildPurchasePre");
    }

    /** 刷新UI */
    RefreshUI() {
        /** 解锁等级 */
        let unlock = 0;
        /** 解锁价格 */
        let Price = 0

        switch (this._Data.MainType) {
            case 0: // 0耕地 
                {
                    UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/build/TianDi_1`, null, false);
                    this._Name.getComponent(cc.Label).string = i18nMgr._getString("buildfarming", [`${this._Data.Subtype + 1}`]);

                    /** 解锁等级 */
                    unlock = RoomConfig.farming_config[this._Data.Subtype].unlock;
                    /** 解锁价格 */
                    Price = RoomConfig.farming_config[this._Data.Subtype].Price;
                }
                break;
            case 1: // 1果园 
                {
                    UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/build/GuoYuan_1`, null, false);
                    this._Name.getComponent(cc.Label).string = i18nMgr._getString("buildorchard", [`${this._Data.Subtype + 1}`]);

                    /** 解锁等级 */
                    unlock = RoomConfig.orchard_config[this._Data.Subtype].unlock;
                    /** 解锁价格 */
                    Price = RoomConfig.orchard_config[this._Data.Subtype].Price;
                }
                break;
            case 2:// 2花园 
                {
                    UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/build/HuaYuan_ZL_Hou_1`, null, false);
                    this._Name.getComponent(cc.Label).string = i18nMgr._getString("buildflowers", [`${this._Data.Subtype + 1}`]);

                    /** 解锁等级 */
                    unlock = RoomConfig.flowers_config[this._Data.Subtype].unlock;
                    /** 解锁价格 */
                    Price = RoomConfig.flowers_config[this._Data.Subtype].Price;
                }
                break;
            case 3: // 3养殖 
                {
                    UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_YangZhi_${this._Data.Subtype}_0`, null, false);
                    this._Name.getComponent(cc.Label).string = i18nMgr._getString(`buildfarm${this._Data.Subtype}`);

                    /** 解锁等级 */
                    unlock = RoomConfig.farm_config[this._Data.Subtype].unlock;
                    /** 解锁价格 */
                    Price = RoomConfig.farm_config[this._Data.Subtype].UpPrice[0];
                }
                break;
            case 4: // 4水产
                {
                    UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_ShuiChan_0`, null, false);
                    this._Name.getComponent(cc.Label).string = i18nMgr._getString("buildfish", [`${this._Data.Subtype + 1}`]);

                    /** 解锁等级 */
                    unlock = RoomConfig.fish_config[this._Data.Subtype].unlock;
                    /** 解锁价格 */
                    Price = RoomConfig.fish_config[this._Data.Subtype].UpPrice[0];
                }
                break;
        }

        if (GameData.instance.MasterData.MainRoomLevel >= unlock) // 已解锁
        {
            this._Unlock.getComponent(cc.Label).string = "";
            this._purchaseBtn.active = true;
            this._purchaseBtn.getChildByName("Num").getComponent(cc.Label).string = FuncCommon.Funcformat_0(Price);
        }
        else //未解锁
        {
            this._Unlock.getComponent(cc.Label).string = i18nMgr._getString("unlockLevel", [`${unlock + 1}`]);
            this._purchaseBtn.active = false;
        }
    }

    /** 购买事件 */
    purchaseFunc() {
        UI_PlayMS.instance.playSound("button");

        if (this._Data.MainType == 0) // 0耕地 
        {
            switch (DMB_Farming.instance.buyFarming(this._Data.Subtype)) {
                case 0: // OK 
                    {
                        // 刷新耕田UI            
                        UI_Events.instance.emitEvents("V_farming_InitUI");
                        UI_Events.instance.emitEvents("CloseGamePrefab", "BuildPurchasePre");
                    }
                    break;
                case 1: // 无需重复购买 
                    {
                        UI_Manager.instance.AddFloatLabel("无需重复购买");
                    }
                    break;
                case 2: // 顺序购买 
                    {
                        UI_Manager.instance.AddFloatLabel("顺序购买");
                    }
                    break;
                case 3: // 已全部购买 
                    {
                        UI_Manager.instance.AddFloatLabel("已全部购买");
                    }
                    break;
                case 4: // 钞票不足 
                    {
                        UI_Manager.instance.AddFloatLabel("钞票不足");
                    }
                    break;
            }
        }
        else if (this._Data.MainType == 1) // 1果园 
        {
            switch (DMB_Orchard.instance.buyOrchard(this._Data.Subtype)) {
                case 0: // OK 
                    {
                        // 刷新果园UI            
                        UI_Events.instance.emitEvents("V_orchard_InitUI");
                        UI_Events.instance.emitEvents("CloseGamePrefab", "BuildPurchasePre");
                    }
                    break;
                case 1: // 无需重复购买 
                    {
                        UI_Manager.instance.AddFloatLabel("无需重复购买");
                    }
                    break;
                case 2: // 顺序购买 
                    {
                        UI_Manager.instance.AddFloatLabel("顺序购买");
                    }
                    break;
                case 3: // 已全部购买 
                    {
                        UI_Manager.instance.AddFloatLabel("已全部购买");
                    }
                    break;
                case 4: // 钞票不足 
                    {
                        UI_Manager.instance.AddFloatLabel("钞票不足");
                    }
                    break;
            }
        }
        else if (this._Data.MainType == 2) // 2花园 
        {
            switch (DMB_Flowers.instance.buyFlowers(this._Data.Subtype)) {
                case 0: // OK 
                    {
                        // 刷新花园UI            
                        UI_Events.instance.emitEvents("V_flowers_InitUI");
                        UI_Events.instance.emitEvents("CloseGamePrefab", "BuildPurchasePre");
                    }
                    break;
                case 1: // 无需重复购买 
                    {
                        UI_Manager.instance.AddFloatLabel("无需重复购买");
                    }
                    break;
                case 2: // 顺序购买 
                    {
                        UI_Manager.instance.AddFloatLabel("顺序购买");
                    }
                    break;
                case 3: // 已全部购买 
                    {
                        UI_Manager.instance.AddFloatLabel("已全部购买");
                    }
                    break;
                case 4: // 钞票不足 
                    {
                        UI_Manager.instance.AddFloatLabel("钞票不足");
                    }
                    break;
            }
        }
        else if (this._Data.MainType == 3) // 3养殖 
        {
            switch (DMB_Farm.instance.buyFarm(this._Data.Subtype)) {
                case 0: // OK 
                    {
                        // 刷新养殖UI            
                        UI_Events.instance.emitEvents("V_farm_RefreshUI");
                        UI_Events.instance.emitEvents("CloseGamePrefab", "BuildPurchasePre");
                    }
                    break;
                case 1: //  无需重复购买
                    {
                        UI_Manager.instance.AddFloatLabel("无需重复购买");
                    }
                    break;
                case 2://  已全部购买
                    {
                        UI_Manager.instance.AddFloatLabel("已全部购买");
                    }
                    break;
                case 3: //  钞票不足
                    {
                        UI_Manager.instance.AddFloatLabel("钞票不足");
                    }
                    break;
            }
        }
        else if (this._Data.MainType == 4) // 4水产 
        {
            switch (DMB_Fish.instance.buyFish(this._Data.Subtype)) {
                case 0: // OK 
                    {
                        // 刷新养殖UI            
                        UI_Events.instance.emitEvents("V_fish_RefreshUI");
                        UI_Events.instance.emitEvents("CloseGamePrefab", "BuildPurchasePre");
                    }
                    break;
                case 1: //  无需重复购买
                    {
                        UI_Manager.instance.AddFloatLabel("无需重复购买");
                    }
                    break;
                case 2://  已全部购买
                    {
                        UI_Manager.instance.AddFloatLabel("已全部购买");
                    }
                    break;
                case 3: //  钞票不足
                    {
                        UI_Manager.instance.AddFloatLabel("钞票不足");
                    }
                    break;
            }
        }







    }


}
