import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_MainRoom } from "../../Model/M_instance/DMA_MainRoom";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 主房 */
@ccclass("V_MainRoomPre") export default class V_MainRoomPre extends UI_ctrl {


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

    /** 图标 */
    _icon: cc.Node = null;
    /** 等级 */
    _Level: cc.Node = null;
    /** 等级 */
    _MaxLevel: cc.Node = null;

    /** 解锁功能 */
    _unlockNode: cc.Node = null;

    /** 所需材料 */
    _material: cc.Node = null;

    /** 升级按钮 */
    _upBtn: cc.Node = null;


    /** 打开 初始化 */
    init(Data) {
        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;

        this._icon = cc.find("Canvas/UIAddNode/MainRoomPre/DiBan/shang/icon");
        this._Level = cc.find("Canvas/UIAddNode/MainRoomPre/DiBan/shang/Level");
        this._MaxLevel = cc.find("Canvas/UIAddNode/MainRoomPre/DiBan/MaxLevel");

        this._unlockNode = cc.find("Canvas/UIAddNode/MainRoomPre/DiBan/zhong/node");

        this._material = cc.find("Canvas/UIAddNode/MainRoomPre/DiBan/xia/node");

        this._upBtn = cc.find("Canvas/UIAddNode/MainRoomPre/DiBan/UpBtn");

        this.UIInitialize();

        // 添加事件 关闭界面
        this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);
        this.add_button_Listen(this._upBtn, this, this.FunUpMainRoom, 0);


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
        UI_Events.instance.emitEvents("CloseGamePrefab", "MainRoomPre");
    }

    /** UI 初始化 */
    UIInitialize() {
        /** 纪录可解锁功能数量 */
        let Maximum: number = 0;
        this._Level.getComponent(cc.Label).string = `Lv.${GameData.instance.MasterData.MainRoomLevel + 1}`;
        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_ZhuFang${Math.floor(GameData.instance.MasterData.MainRoomLevel / 3)}`, null, false);

        if (DMA_MainRoom.instance.isMaxMainRoom() == false) // 可升级
        {
            this.node.getChildByName("DiBan").height = 1700;
            this._unlockNode.parent.active = true;
            this._material.parent.active = true;
            this._upBtn.active = true;
            this._MaxLevel.active = false;

            this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.MainRoom_config[GameData.instance.MasterData.MainRoomLevel + 1].Price)}`;

            let obj = RoomConfig.MainRoom_config[GameData.instance.MasterData.MainRoomLevel + 1].facility;
            let count = 0;
            for (const key in obj) {
                if (obj[key] == -1) {
                    this._unlockNode.children[count].active = false;
                } else {
                    Maximum++;
                    this._unlockNode.children[count].active = true;


                    if (key == "farming" || key == "farm" || key == "orchard" || key == "fish" || key == "flowers")  // 数量
                    {
                        if (key == "farm") {
                            this._unlockNode.children[count].getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`MainRoom.farm${obj[key]}`);
                        }
                        else {
                            this._unlockNode.children[count].getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`MainRoom.${key}`, [`${obj[key]}`]);
                        }
                    }
                    else if (key == "freightStation" || key == "transitStation" || key == "kitchen" || key == "canteen" || key == "deliverGoods" || key == "rarbageStation" || key == "messHallStation")  // 等级
                    {
                        this._unlockNode.children[count].getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`MainRoom.${key}`, [`${obj[key] + 1}`]);
                    }


                    let Url = "";
                    switch (key) {
                        case "farming": // 耕田
                            {
                                Url = `texture/icon/icon_TianDi`;
                            }
                            break;
                        case "farm": // 养殖
                            {
                                Url = `texture/icon/icon_YangZhi_${obj[key] - 1}_0`;
                            }
                            break;
                        case "orchard": // 果园
                            {
                                Url = `texture/icon/icon_GuoYuan`;
                            }
                            break;
                        case "fish": // 水产
                            {
                                Url = `texture/icon/icon_ShuiChan_0`;
                            }
                            break;
                        case "flowers": // 花园
                            {
                                Url = `texture/icon/icon_HuaYuan`;
                            }
                            break;
                        case "freightStation": // 货运站
                            {
                                Url = `texture/icon/icon_HuoYunZhan${Math.floor(obj[key] / 2)}`;
                            }
                            break;
                        case "transitStation": // 公交站
                            {
                                Url = `texture/icon/icon_GongJiaoZhan${Math.floor(obj[key] / 2)}`;
                            }
                            break;
                        case "kitchen": // 厨房
                            {
                                Url = `texture/icon/icon_ChuFang${Math.floor(obj[key] / 2)}`;
                            }
                            break;
                        case "canteen": // 小卖部
                            {
                                Url = `texture/icon/icon_XiaoMaiBu${Math.floor(obj[key] / 2)}`;
                            }
                            break;
                        case "deliverGoods": // 物流中心
                            {
                                Url = `texture/icon/icon_WuLiuZhongXin${Math.floor(obj[key] / 3)}`;
                            }
                            break;
                        case "rarbageStation": // 垃圾站
                            {
                                Url = `texture/icon/icon_LaJiZhan${Math.floor(obj[key] / 2)}`;
                            }
                            break;
                        case "messHallStation": // 食堂
                            {
                                Url = `texture/icon/icon_CanGuan${Math.floor(obj[key] / 2)}`;
                            }
                            break;
                    }

                    UI_Manager.instance.loadNewReleaseOld(this._unlockNode.children[count].getChildByName("icon"), Url, null, false);
                }
                count++;
            }


            let mat = RoomConfig.MainRoom_config[GameData.instance.MasterData.MainRoomLevel + 1].material;
            let count1 = 0;
            for (const key in mat) {
                /** 仓库数量 */
                let itemNum: number = DMA_StorageRoom.instance.ViewItemNumber(key);
                /** 名称 */
                let goodsName = i18nMgr._getString(`item.${key}._Name`);
                if (itemNum >= mat[key]) // 满足
                {
                    this._material.children[count1].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#FFF2CE>${goodsName} </color><color=#99e06e><outline color= #233e10 width=2 >x${mat[key]}</outline></color>`;
                }
                else // 不满足
                {
                    this._material.children[count1].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#FFF2CE>${goodsName} </color><color=#EE7171><outline color= #442812 width=2 >x${mat[key]}</outline></color>`;
                }

                UI_Manager.instance.loadNewReleaseOld(this._material.children[count1].getChildByName("icon"), `texture/goods/${key}`, null, false);

                count1++;
            }

            
        }
        else // 满级
        {
            this.node.getChildByName("DiBan").height = 1000;
            this._unlockNode.parent.active = false;
            this._material.parent.active = false;
            this._upBtn.active = false;
            this._MaxLevel.active = true;
        }
    }

    /** 升级主房 */
    FunUpMainRoom() {

        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        switch (DMA_MainRoom.instance.UpMainRoom()) {
            case 0: //OK
                {
                    // this.UIInitialize();
                    UI_Events.instance.emitEvents("Game_BuildingRefresh_ZhuFang");
                    UI_Events.instance.emitEvents("CloseGamePrefab", "MainRoomPre");
                }
                break;
            case 1: //钞票 不足
                {
                    UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                        if (JG == true) {
                            UI_Events.instance.emitEvents("openRecharge_Cash");
                        }
                    })
                }
                break;
            case 2: //材料 不足
                {
                    UI_Manager.instance.OpenPopup(1, i18nMgr._getString("material_isUp"), function (JG) {
                        if (JG == true) {
                            UI_Events.instance.emitEvents("openRecharge_material");
                        }
                    })
                }
                break;
        }

    }


}
