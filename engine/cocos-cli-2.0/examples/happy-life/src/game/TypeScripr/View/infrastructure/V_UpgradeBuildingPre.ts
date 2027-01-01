import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_Canteen } from "../../Model/M_instance/DMA_Canteen";
import { DMA_DeliverGoods } from "../../Model/M_instance/DMA_DeliverGoods";
import { DMA_FreightStation } from "../../Model/M_instance/DMA_FreightStation";
import { DMA_KitchenRoom } from "../../Model/M_instance/DMA_KitchenRoom";
import { DMA_MessHallStation } from "../../Model/M_instance/DMA_MessHallStation";
import { DMA_RarbageStation } from "../../Model/M_instance/DMA_RarbageStation";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import { DMA_TransitStation } from "../../Model/M_instance/DMA_TransitStation";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 建筑升级 */
@ccclass("V_UpgradeBuildingPre") export default class V_UpgradeBuildingPre extends UI_ctrl {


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


    /** 标题 */
    _Tittle: cc.Node = null;
    /** 等级 */
    _Level: cc.Node = null;
    /** 图标 */
    _icon: cc.Node = null;
    /** 描述 */
    _describe: cc.Node = null;
    /** 属性 */
    _attribute: cc.Node = null;

    /** 所需材料 */
    _material: cc.Node = null;

    /** 升级按钮 */
    _upBtn: cc.Node = null;

    /** 解锁提示内容 */
    _UnlockTips: cc.Node = null;

    /** 类型 0厨房 1库房 2小卖部 3货运站 4食堂 5垃圾站 6物流中心 7公交站*/
    _Type: number = 0;

    /** 打开 初始化 */
    init(Data) {
        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;
        this._Type = Data.MainType;

        this._Tittle = cc.find("Canvas/UIAddNode/UpgradeBuildingPre/DiBan/Tittle/TXT");
        this._Level = cc.find("Canvas/UIAddNode/UpgradeBuildingPre/DiBan/shang/Level");
        this._icon = cc.find("Canvas/UIAddNode/UpgradeBuildingPre/DiBan/shang/icon");
        this._describe = cc.find("Canvas/UIAddNode/UpgradeBuildingPre/DiBan/shang/Tips/Tips1");
        this._attribute = cc.find("Canvas/UIAddNode/UpgradeBuildingPre/DiBan/shang/Tips/Tips2");
        this._material = cc.find("Canvas/UIAddNode/UpgradeBuildingPre/DiBan/xia/node");
        this._upBtn = cc.find("Canvas/UIAddNode/UpgradeBuildingPre/DiBan/UpBtn");
        this._UnlockTips = cc.find("Canvas/UIAddNode/UpgradeBuildingPre/DiBan/UnlockTips");

        this.UIInitialize();

        // 添加事件 关闭界面
        this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);
        this.add_button_Listen(this._upBtn, this, this.Fun_upBtn, 0);
        UI_Events.instance.emitEvents("CloseMask");

    }

    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        UI_Events.instance.emitEvents("CloseGamePrefab", "UpgradeBuildingPre");
    }

    /** UI 初始化 */
    UIInitialize() {
        /** 解锁所需材料 */
        let mat: any = null;
        let levelVal = 0;
        switch (this._Type) {
            case 0: // 0厨房
                {

                    this._Tittle.getComponent(cc.Label).string = i18nMgr._getString(`Kitchen.TITTLE`);
                    levelVal = GameData.instance.MasterData.KitchenRoomLevel + 1;
                    this._describe.getComponent(cc.Label).string = i18nMgr._getString(`Kitchen.UpTips`);
                    this._attribute.getComponent(cc.Label).string = "";

                    if (GameData.instance.MasterData.KitchenRoomLevel == -1)  // 需建造
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_ChuFang${0}`, null, false);
                        mat = RoomConfig.KitchenRoom_config[GameData.instance.MasterData.KitchenRoomLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`build`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.KitchenRoom_config[GameData.instance.MasterData.KitchenRoomLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }
                    else if ((GameData.instance.MasterData.KitchenRoomLevel + 1) == RoomConfig.KitchenRoom_config.length) //  已建造 已满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_ChuFang${Math.floor(GameData.instance.MasterData.KitchenRoomLevel / 2)}`, null, false);
                        mat = RoomConfig.KitchenRoom_config[GameData.instance.MasterData.KitchenRoomLevel].material;
                        this._upBtn.active = false;
                        this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString("MaxLevel");
                    }
                    else //  已建造 未满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_ChuFang${Math.floor(GameData.instance.MasterData.KitchenRoomLevel / 2)}`, null, false);
                        mat = RoomConfig.KitchenRoom_config[GameData.instance.MasterData.KitchenRoomLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`upgrade`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.KitchenRoom_config[GameData.instance.MasterData.KitchenRoomLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }

                }
                break;
            case 1: // 1库房
                {
                    this._Tittle.getComponent(cc.Label).string = i18nMgr._getString(`StorageRoom.TITTLE`);
                    levelVal = GameData.instance.MasterData.StorageRoomLevel + 1;
                    this._describe.getComponent(cc.Label).string = i18nMgr._getString(`StorageRoom.UpTips`);

                    if (GameData.instance.MasterData.StorageRoomLevel == -1)  // 需建造
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_KuFang${0}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("StorageRoom.attribute1", [`${RoomConfig.StorageRoom_config[0].capacity}`]);
                        mat = RoomConfig.StorageRoom_config[GameData.instance.MasterData.StorageRoomLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`build`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.StorageRoom_config[GameData.instance.MasterData.StorageRoomLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }
                    else if ((GameData.instance.MasterData.StorageRoomLevel + 1) == RoomConfig.StorageRoom_config.length) //  已建造 已满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_KuFang${Math.floor(GameData.instance.MasterData.StorageRoomLevel / 4)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("StorageRoom.attribute1", [`${RoomConfig.StorageRoom_config[GameData.instance.MasterData.StorageRoomLevel].capacity}`]);
                        mat = RoomConfig.StorageRoom_config[GameData.instance.MasterData.StorageRoomLevel].material;
                        this._upBtn.active = false;
                        this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString("MaxLevel");
                    }
                    else //  已建造 未满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_KuFang${Math.floor(GameData.instance.MasterData.StorageRoomLevel / 4)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("StorageRoom.attribute1", [`${RoomConfig.StorageRoom_config[GameData.instance.MasterData.StorageRoomLevel].capacity}`]) + i18nMgr._getString("StorageRoom.attribute11", [`${RoomConfig.StorageRoom_config[GameData.instance.MasterData.StorageRoomLevel + 1].capacity}`]);
                        mat = RoomConfig.StorageRoom_config[GameData.instance.MasterData.StorageRoomLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`upgrade`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.StorageRoom_config[GameData.instance.MasterData.StorageRoomLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }

                }
                break;
            case 3: // 3货运站
                {

                    this._Tittle.getComponent(cc.Label).string = i18nMgr._getString(`transportCar.TITTLE`);
                    levelVal = GameData.instance.MasterData.FreightStationLevel + 1;
                    this._describe.getComponent(cc.Label).string = i18nMgr._getString(`transportCar.Tips`);

                    if (GameData.instance.MasterData.FreightStationLevel == -1)  // 需建造
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_HuoYunZhan${0}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("transportCar.attribute_1", [`${RoomConfig.freightStation_config[0].Income}`]) + "\n" + i18nMgr._getString("transportCar.attribute_2", [`${RoomConfig.freightStation_config[0].Num}`]) + "\n" + i18nMgr._getString("transportCar.attribute_3", [`${RoomConfig.freightStation_config[0].Cycle}`]);
                        mat = RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`build`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }
                    else if ((GameData.instance.MasterData.FreightStationLevel + 1) == RoomConfig.freightStation_config.length) //  已建造 已满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_HuoYunZhan${Math.floor(GameData.instance.MasterData.FreightStationLevel / 2)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("transportCar.attribute_1", [`${RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel].Income}`]) + "\n" + i18nMgr._getString("transportCar.attribute_2", [`${RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel].Num}`]) + "\n" + i18nMgr._getString("transportCar.attribute_3", [`${RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel].Cycle}`]);
                        mat = RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel].material;
                        this._upBtn.active = false;
                        this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString("MaxLevel");
                    }
                    else //  已建造 未满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_HuoYunZhan${Math.floor(GameData.instance.MasterData.FreightStationLevel / 2)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("transportCar.attribute_1", [`${RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel].Income}`]) + i18nMgr._getString("transportCar.attribute_11", [`${RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel + 1].Income}`]) + "\n" + i18nMgr._getString("transportCar.attribute_2", [`${RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel].Num}`]) + i18nMgr._getString("transportCar.attribute_22", [`${RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel + 1].Num}`]) + "\n" + i18nMgr._getString("transportCar.attribute_3", [`${RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel].Cycle}`]) + i18nMgr._getString("transportCar.attribute_33", [`${RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel + 1].Cycle}`]);
                        mat = RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`upgrade`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }

                }
                break;
            case 2: // 2小卖部
                {

                    this._Tittle.getComponent(cc.Label).string = i18nMgr._getString(`Canteen.TITTLE`);
                    levelVal = GameData.instance.MasterData.CanteenLevel + 1;
                    this._describe.getComponent(cc.Label).string = i18nMgr._getString(`Canteen.UpTips`);

                    if (GameData.instance.MasterData.CanteenLevel == -1)  // 需建造
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_XiaoMaiBu${0}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("Canteen.attribute_1", [`${RoomConfig.Canteen_config[0].num}`]) + "\n" + i18nMgr._getString("Canteen.attribute_2", [`${RoomConfig.Canteen_config[0].income}`]) + "\n" + i18nMgr._getString("Canteen.attribute_3", [`${RoomConfig.Canteen_config[0].waiting}`]);
                        mat = RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`build`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }
                    else if ((GameData.instance.MasterData.CanteenLevel + 1) == RoomConfig.Canteen_config.length) //  已建造 已满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_XiaoMaiBu${Math.floor(GameData.instance.MasterData.CanteenLevel / 2)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("Canteen.attribute_1", [`${RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel].num}`]) + "\n" + i18nMgr._getString("Canteen.attribute_2", [`${RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel].income}`]) + "\n" + i18nMgr._getString("Canteen.attribute_3", [`${RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel].waiting}`]);
                        mat = RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel].material;
                        this._upBtn.active = false;
                        this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString("MaxLevel");
                    }
                    else //  已建造 未满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_XiaoMaiBu${Math.floor(GameData.instance.MasterData.CanteenLevel / 2)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("Canteen.attribute_1", [`${RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel].num}`]) + i18nMgr._getString("Canteen.attribute_11", [`${RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel + 1].num}`]) + "\n" + i18nMgr._getString("Canteen.attribute_2", [`${RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel].income}`]) + i18nMgr._getString("Canteen.attribute_22", [`${RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel + 1].income}`]) + "\n" + i18nMgr._getString("Canteen.attribute_3", [`${RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel].waiting}`]) + i18nMgr._getString("Canteen.attribute_33", [`${RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel + 1].waiting}`]);
                        mat = RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`upgrade`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }

                }
                break;
            case 4: // 4食堂
                {

                    this._Tittle.getComponent(cc.Label).string = i18nMgr._getString(`MessHallStatio.TITTLE`);
                    levelVal = GameData.instance.MasterData.messHallStationLevel + 1;
                    this._describe.getComponent(cc.Label).string = i18nMgr._getString(`MessHallStatio.Tips`);

                    if (GameData.instance.MasterData.messHallStationLevel == -1)  // 需建造
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_CanGuan${0}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("MessHallStatio.attribute_1", [`${RoomConfig.messHallStation_config[0].Cycle}`]) + "\n" + i18nMgr._getString("MessHallStatio.attribute_2", [`${RoomConfig.messHallStation_config[0].Income}`]);
                        mat = RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`build`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }
                    else if ((GameData.instance.MasterData.messHallStationLevel + 1) == RoomConfig.messHallStation_config.length) //  已建造 已满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_CanGuan${Math.floor(GameData.instance.MasterData.messHallStationLevel / 2)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("MessHallStatio.attribute_1", [`${RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel].Cycle}`]) + "\n" + i18nMgr._getString("MessHallStatio.attribute_2", [`${RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel].Income}`]);
                        mat = RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel].material;
                        this._upBtn.active = false;
                        this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString("MaxLevel");
                    }
                    else //  已建造 未满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_CanGuan${Math.floor(GameData.instance.MasterData.messHallStationLevel / 2)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("MessHallStatio.attribute_1", [`${RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel].Cycle}`]) + i18nMgr._getString("MessHallStatio.attribute_11", [`${RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel + 1].Cycle}`]) + "\n" + i18nMgr._getString("MessHallStatio.attribute_2", [`${RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel].Income}`]) + i18nMgr._getString("MessHallStatio.attribute_22", [`${RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel + 1].Income}`]);
                        mat = RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`upgrade`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }

                }
                break;
            case 5: // 5垃圾站
                {

                    this._Tittle.getComponent(cc.Label).string = i18nMgr._getString(`rarbageStation.TITTLE`);
                    levelVal = GameData.instance.MasterData.rarbageStationLevel + 1;
                    this._describe.getComponent(cc.Label).string = i18nMgr._getString(`rarbageStation.Tips`);

                    if (GameData.instance.MasterData.rarbageStationLevel == -1)  // 需建造
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_LaJiZhan${0}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("rarbageStation.attribute1", [`${RoomConfig.rarbageStation_config[0].capacity}`]) + "\n" + i18nMgr._getString("rarbageStation.attribute2", [`${RoomConfig.rarbageStation_config[0].Income}`]);
                        mat = RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`build`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }
                    else if ((GameData.instance.MasterData.rarbageStationLevel + 1) == RoomConfig.rarbageStation_config.length) //  已建造 已满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_LaJiZhan${Math.floor(GameData.instance.MasterData.rarbageStationLevel / 2)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("rarbageStation.attribute1", [`${RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel].capacity}`]) + "\n" + i18nMgr._getString("rarbageStation.attribute2", [`${RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel].Income}`]);
                        mat = RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel].material;
                        this._upBtn.active = false;
                        this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString("MaxLevel");
                    }
                    else //  已建造 未满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_LaJiZhan${Math.floor(GameData.instance.MasterData.rarbageStationLevel / 2)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("rarbageStation.attribute1", [`${RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel].capacity}`]) + i18nMgr._getString("rarbageStation.attribute11", [`${RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel + 1].capacity}`]) + "\n" + i18nMgr._getString("rarbageStation.attribute2", [`${RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel].Income}`]) + i18nMgr._getString("rarbageStation.attribute22", [`${RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel + 1].Income}`]);
                        mat = RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel + 1].material;

                        let unlock = RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel + 1].unlock;
                        if (GameData.instance.MasterData.MainRoomLevel >= unlock)  // 可以升级
                        {
                            this._upBtn.active = true;
                            this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`upgrade`);
                            this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel + 1].Price)}`;
                            this._UnlockTips.getComponent(cc.Label).string = "";
                        }
                        else // 等级不足
                        {
                            this._upBtn.active = false;
                            this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString(`unlockLevel`, [`${unlock + 1}`]);
                        }

                    }

                }
                break;
            case 6: // 6物流中心
                {

                    this._Tittle.getComponent(cc.Label).string = i18nMgr._getString(`logistics.TITTLE`);
                    levelVal = GameData.instance.MasterData.deliverGoodsLevel + 1;
                    this._describe.getComponent(cc.Label).string = i18nMgr._getString(`logistics.Tips2`);

                    if (GameData.instance.MasterData.deliverGoodsLevel == -1) // 需建造
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_WuLiuZhongXin${0}`, null, false);

                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("logistics.attribute1", [`${RoomConfig.deliverGoods_config[0].Cycle}`]) + "\n" + i18nMgr._getString("logistics.attribute2", [`${RoomConfig.deliverGoods_config[0].Income}`]);

                        mat = RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`build`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }
                    else if ((GameData.instance.MasterData.deliverGoodsLevel + 1) == RoomConfig.deliverGoods_config.length) //  已建造 已满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_WuLiuZhongXin${Math.floor(GameData.instance.MasterData.deliverGoodsLevel / 3)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("logistics.attribute1", [`${RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel].Cycle}`]) + "\n" + i18nMgr._getString("logistics.attribute2", [`${RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel].Income}`]);
                        mat = RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel].material;
                        this._upBtn.active = false;
                        this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString("MaxLevel");
                    }
                    else //  已建造 未满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_WuLiuZhongXin${Math.floor(GameData.instance.MasterData.deliverGoodsLevel / 3)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("logistics.attribute1", [`${RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel].Cycle}`]) + i18nMgr._getString("logistics.attribute11", [`${RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel + 1].Cycle}`]) + "\n" + i18nMgr._getString("logistics.attribute2", [`${RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel].Income}`]) + i18nMgr._getString("logistics.attribute22", [`${RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel + 1].Income}`]);
                        mat = RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel + 1].material;
                        let unlock = RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel + 1].unlock;
                        if (GameData.instance.MasterData.MainRoomLevel >= unlock)  // 可以升级
                        {
                            this._upBtn.active = true;
                            this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`upgrade`);
                            this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel + 1].Price)}`;
                            this._UnlockTips.getComponent(cc.Label).string = "";
                        }
                        else // 等级不足
                        {
                            this._upBtn.active = false;
                            this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString(`unlockLevel`, [`${unlock + 1}`]);
                        }
                    }

                }
                break;
            case 7: // 7公交站
                {

                    this._Tittle.getComponent(cc.Label).string = i18nMgr._getString(`transitStation.TITTLE`);
                    levelVal = GameData.instance.MasterData.transitStationLevel + 1;
                    this._describe.getComponent(cc.Label).string = i18nMgr._getString("transitStation.Tips");

                    if (GameData.instance.MasterData.transitStationLevel == -1)  // 需建造
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_GongJiaoZhan${0}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("transitStation.attribute1", [`${RoomConfig.transitStation_config[0].Cycle}`]) + "\n" + i18nMgr._getString("transitStation.attribute2", [`${RoomConfig.transitStation_config[0].numGuest}`]);
                        mat = RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel + 1].material;
                        this._upBtn.active = true;
                        this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`build`);
                        this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel + 1].Price)}`;
                        this._UnlockTips.getComponent(cc.Label).string = "";
                    }
                    else if ((GameData.instance.MasterData.transitStationLevel + 1) == RoomConfig.transitStation_config.length) // 已建造 已满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_GongJiaoZhan${Math.floor(GameData.instance.MasterData.transitStationLevel / 3)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("transitStation.attribute1", [`${RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel].Cycle}`]) + "\n" + i18nMgr._getString("transitStation.attribute2", [`${RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel].numGuest}`]);
                        mat = RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel].material;
                        this._upBtn.active = false;
                        this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString("MaxLevel");
                    }
                    else // 已建造 未满级
                    {
                        UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/icon/icon_GongJiaoZhan${Math.floor(GameData.instance.MasterData.transitStationLevel / 3)}`, null, false);
                        this._attribute.getComponent(cc.Label).string = i18nMgr._getString("transitStation.attribute1", [`${RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel].Cycle}`]) + i18nMgr._getString("transitStation.attribute11", [`${RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel + 1].Cycle}`]) + "\n" + i18nMgr._getString("transitStation.attribute2", [`${RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel].numGuest}`]) + i18nMgr._getString("transitStation.attribute22", [`${RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel + 1].numGuest}`]);
                        mat = RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel + 1].material;

                        let unlock = RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel + 1].unlock;
                        if (GameData.instance.MasterData.MainRoomLevel >= unlock)  // 可以升级
                        {
                            this._upBtn.active = true;
                            this._upBtn.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`upgrade`);
                            this._upBtn.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel + 1].Price)}`;
                            this._UnlockTips.getComponent(cc.Label).string = "";
                        }
                        else // 等级不足
                        {
                            this._upBtn.active = false;
                            this._UnlockTips.getComponent(cc.Label).string = i18nMgr._getString(`unlockLevel`, [`${unlock + 1}`]);
                        }
                    }

                }
                break;
        }

        if (levelVal == 0) {
            this._Level.getComponent(cc.Label).string = "";
        } else {
            this._Level.getComponent(cc.Label).string = `Lv.${levelVal}`;
        }



        let count1 = 0;
        for (const key in mat) {

            UI_Manager.instance.loadNewReleaseOld(this._material.children[count1].getChildByName("icon"), `texture/goods/${key}`, null, false);

            /** 仓库数量 */
            let itemNum: number = DMA_StorageRoom.instance.ViewItemNumber(key);
            /** 名称 */
            let goodsName = i18nMgr._getString(`item.${key}._Name`);
            if (itemNum >= mat[key]) // 满足
            {
                this._material.children[count1].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#FFF2CE>${goodsName}</color><color=#99e06e><outline color= #233e10 width=2 >${itemNum}/${mat[key]}</outline></color>`;
            }
            else // 不满足
            {
                this._material.children[count1].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#FFF2CE>${goodsName}</color><color=#EE7171><outline color= #442812 width=2 >${itemNum}/${mat[key]}</outline></color>`;
            }
            count1++;
        }
    }

    /** 升级按钮 */
    Fun_upBtn() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        let self = this;
        UI_PlayMS.instance.playSound("button");
        switch (this._Type) {
            case 0: // 0厨房
                {
                    switch (DMA_KitchenRoom.instance.UpKitchenRoom()) {
                        case 0: // ok
                            {
                                UI_Events.instance.emitEvents("V_KitchenRoomPre_RefreshUI_left");
                                UI_Events.instance.emitEvents("V_KitchenRoomPre_RefreshUI_lower");
                                UI_Events.instance.emitEvents("V_KitchenRoomPre_RefreshUI_upLevel");
                                UI_Events.instance.emitEvents("Game_BuildingRefresh_ChuFang");

                                UI_Events.instance.emitEvents("CloseGamePrefab", "UpgradeBuildingPre");
                            }
                            break;
                        case 1: // 钞票 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_Cash");
                                    }
                                })
                            }
                            break;
                        case 2: // 材料 不足 
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("material_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_material");
                                    }
                                })
                            }
                            break;
                        case 3: //  主房等级不足
                            {
                                let level = RoomConfig.KitchenRoom_config[GameData.instance.MasterData.KitchenRoomLevel + 1].UnlockLevel;
                                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
                            }
                            break;
                    }
                }
                break;
            case 1: // 1库房
                {
                    switch (DMA_StorageRoom.instance.UpgradeStorageRoom()) {
                        case 0: // OK
                            {
                                UI_Events.instance.emitEvents("V_StorageRoomPre_RefreshLevel");
                                UI_Events.instance.emitEvents("Game_BuildingRefresh_KuFang");

                                UI_Events.instance.emitEvents("CloseGamePrefab", "UpgradeBuildingPre");
                            }
                            break;
                        case 2: // 钞票 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_Cash");
                                    }
                                })
                            }
                            break;
                        case 3: // 材料 不足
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
                break;
            case 2: // 2小卖部
                {
                    switch (DMA_Canteen.instance.upCanteen()) {
                        case 0: // OK
                            {
                                UI_Events.instance.emitEvents("V_CanteenPre_RefreshUI_sort");
                                UI_Events.instance.emitEvents("V_CanteenPre_RefreshUI_Level");

                                if (GameData.instance.MasterData.CanteenLevel == 0) {
                                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "CanteenPre", MainType: -1, Subtype: -1 });
                                }
                                UI_Events.instance.emitEvents("Game_BuildingRefresh_XiaoMaiBu");
                                UI_Events.instance.emitEvents("CloseGamePrefab", "UpgradeBuildingPre");
                            }
                            break;
                        case 2: // 主房等级不足
                            {
                                let level = RoomConfig.Canteen_config[GameData.instance.MasterData.CanteenLevel + 1].unlock;
                                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
                            }
                            break;
                        case 3: // 钞票 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_Cash");
                                    }
                                })
                            }
                            break;
                        case 4: // 材料 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("material_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_material");
                                    }
                                })
                            }
                            break;
                        case 5: // 需先建造公交站
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("transitStation.Tips2"), (result: boolean) => {
                                    if (result) {
                                        self._Type = 7;
                                        self.UIInitialize();
                                    }
                                });
                            }
                            break;
                    }
                }
                break;
            case 3: // 3货运站
                {
                    switch (DMA_FreightStation.instance.UpFreightStation()) {
                        case 0: // OK
                            {
                                UI_Events.instance.emitEvents("V_FreightStationPre_RefreshUI_orderList");
                                UI_Events.instance.emitEvents("Game_BuildingRefresh_HuoYuanZhan");

                                UI_Events.instance.emitEvents("CloseGamePrefab", "UpgradeBuildingPre");
                            }
                            break;
                        case 2: // 钞票 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_Cash");
                                    }
                                })
                            }
                            break;
                        case 3: // 材料 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("material_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_material");
                                    }
                                })
                            }
                            break;
                        case 4: // 主房等级不足
                            {
                                let level = RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel + 1].unlock;
                                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
                            }
                            break;
                    }
                }
                break;
            case 4: // 4食堂
                {
                    switch (DMA_MessHallStation.instance.UpMessHall()) {
                        case 0: // OK
                            {

                                UI_Events.instance.emitEvents("V_MessHallStationPre_RefreshUI_Medium");
                                UI_Events.instance.emitEvents("V_MessHallStationPre_RefreshUI_lower");
                                UI_Events.instance.emitEvents("V_MessHallStationPre_RefreshUI_upLevel");
                                UI_Events.instance.emitEvents("Game_BuildingRefresh_CanGuan");
                                if (GameData.instance.MasterData.messHallStationLevel == 0) {
                                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "MessHallStationPre", MainType: -1, Subtype: -1 });
                                    UI_Events.instance.emitEvents("Game_BuildingRefresh_CanGuanZhuoYi");
                                }
                                UI_Events.instance.emitEvents("CloseGamePrefab", "UpgradeBuildingPre");
                            }
                            break;
                        case 2: // 未解锁
                            {
                                let level = RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel + 1].unlock;
                                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
                            }
                            break;
                        case 3: // 钞票 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_Cash");
                                    }
                                })
                            }
                            break;
                        case 4: // 材料 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("material_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_material");
                                    }
                                })
                            }
                            break;
                        case 5: // 需先建造公交站
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("transitStation.Tips2"), (result: boolean) => {
                                    if (result) {
                                        self._Type = 7;
                                        self.UIInitialize();
                                    }
                                });
                            }
                            break;
                    }
                }
                break;
            case 5: // 5垃圾站
                {
                    switch (DMA_RarbageStation.instance.UpgradeRarbageStation()) {
                        case 0: // OK
                            {

                                UI_Events.instance.emitEvents("V_RarbageStationPre_RefreshRarbageList");
                                UI_Events.instance.emitEvents("Game_BuildingRefresh_LaJiZhan");
                                if (GameData.instance.MasterData.rarbageStationLevel == 0) {
                                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "RarbageStationPre", MainType: -1, Subtype: -1 });
                                }
                                UI_Events.instance.emitEvents("CloseGamePrefab", "UpgradeBuildingPre");
                            }
                            break;
                        case 2: // 主房等级不足
                            {
                                let level = RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel + 1].unlock;
                                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
                            }
                            break;
                        case 3: // 钞票 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_Cash");
                                    }
                                })
                            }
                            break;
                        case 4: // 材料 不足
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
                break;
            case 6: // 6物流中心
                {
                    switch (DMA_DeliverGoods.instance.UpBuyDeliverGoods()) {
                        case 0: // OK
                            {
                                UI_Events.instance.emitEvents("V_DeliverGoodsPre_RefreshOrderList");
                                UI_Events.instance.emitEvents("V_DeliverGoodsPre_RefreshDeliverLevel");
                                UI_Events.instance.emitEvents("Game_BuildingRefresh_WuLiuZhongXin");
                                if (GameData.instance.MasterData.deliverGoodsLevel == 0) {
                                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "DeliverGoodsPre", MainType: -1, Subtype: -1 });
                                }
                                UI_Events.instance.emitEvents("CloseGamePrefab", "UpgradeBuildingPre");
                            }
                            break;
                        case 2: // 主房等级不足
                            {
                                let level = RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel + 1].unlock;
                                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
                            }
                            break;
                        case 3: // 钞票 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_Cash");
                                    }
                                })
                            }
                            break;
                        case 4: // 材料 不足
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
                break;
            case 7: // 7公交站
                {
                    switch (DMA_TransitStation.instance.UpBuyTransitStation()) {
                        case 0: // OK
                            {
                                UI_Events.instance.emitEvents("Game_BuildingRefresh_GongJiaoZhan");
                                UI_Events.instance.emitEvents("CloseGamePrefab", "UpgradeBuildingPre");
                            }
                            break;
                        case 2: // 主房等级不足
                            {
                                let level = RoomConfig.deliverGoods_config[GameData.instance.MasterData.transitStationLevel + 1].unlock;
                                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
                            }
                            break;
                        case 3: // 钞票 不足
                            {
                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Cash_isUp"), function (JG) {
                                    if (JG == true) {
                                        UI_Events.instance.emitEvents("openRecharge_Cash");
                                    }
                                })
                            }
                            break;
                        case 4: // 材料 不足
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
                break;
        }
    }

}
