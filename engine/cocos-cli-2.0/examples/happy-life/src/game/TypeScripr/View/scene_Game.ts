
import { i18nMgr } from "../i18n/i18nMgr";
import { FuncCommon } from "../Model/M_Basics/CommonFun";
import { GameData } from "../Model/M_Basics/GameData";
import { VideoSwitch } from "../Model/M_Basics/VideoSwitch";
import { AuxiliaryConfig } from "../Model/M_config/AuxiliaryConfig";
import { RoomConfig } from "../Model/M_config/RoomConfig";
import { DMA_Canteen } from "../Model/M_instance/DMA_Canteen";
import { DMA_DeliverGoods } from "../Model/M_instance/DMA_DeliverGoods";
import { DMA_FreightStation } from "../Model/M_instance/DMA_FreightStation";
import { DMA_KitchenRoom } from "../Model/M_instance/DMA_KitchenRoom";
import { DMA_MessHallStation } from "../Model/M_instance/DMA_MessHallStation";
import { DMA_RarbageStation } from "../Model/M_instance/DMA_RarbageStation";
import { DMC_Achievement } from "../Model/M_instance/DMC_Achievement";
import { DMC_Task } from "../Model/M_instance/DMC_Task";
import { DMD_7DaySignIn } from "../Model/M_instance/DMD_7DaySignIn";
import { DME_Decoration } from "../Model/M_instance/DME_Decoration";
import { DME_Pet } from "../Model/M_instance/DME_Pet";
import { DME_Theme } from "../Model/M_instance/DME_Theme";
import GameSDK from "../Model/network/GameSDK";
import { UI_Events } from "./currency/UI_Events";
import { UI_Manager } from "./currency/UI_Manager";
import { UI_ObjectPool } from "./currency/UI_ObjectPool";
import { UI_PlayMS } from "./currency/UI_PlayMS";
import V_Game from "./V_Game";

const { ccclass, property } = cc._decorator;
/** 游戏主场景 */
@ccclass("scene_Game") export default class scene_Game extends cc.Component {


    /** UI节点 */
    @property({ type: V_Game, displayName: "UIGame", tooltip: "UI节点" })
    UIGame: V_Game = null;

    /** 厨房动画名 */
    ChuaFangAnimName: string = "";
    /** 食堂动画名 */
    ShiTangAnimName: string = "";



    /**当组件或者所在节点调用了 destroy()，则会调用 onDestroy 回调 */
    onDestroy() {

        this.removeMonitorEvent();
    }

    start() {

        UI_PlayMS.instance.playMusic2("season");

        this.UIGame.getObjectNode();
        this.UIGame.Add_clickEvent();

        // cc.log(cc.winSize)
        this.scheduleOnce((dt) => {

            this.CloseMask();
            this.RefreshCashGem();

            this.BuildingRefresh_ChuFang();
            this.BuildingRefresh_ZhuFang();
            this.BuildingRefresh_KuFang();
            this.BuildingRefresh_CanGuan();
            this.BuildingRefresh_CanGuanZhuoYi();
            this.BuildingRefresh_XiaoMaiBu();
            this.BuildingRefresh_LaJiZhan();
            this.BuildingRefresh_HuoYuanZhan();
            this.BuildingRefresh_WuLiuZhongXin();
            this.BuildingRefresh_GongJiaoZhan();


            for (let index = 0; index < 4; index++) {
                this.ThemeRefresh_Public(index)
            }

            for (let index = 0; index < 6; index++) {
                this.Ornament_Refresh_Public(index)
            }

            this.RefreshHomeTask();
            this.RefresPet();
            this.FreightStationAnimation(2);
            this.DeliverGoodsAnimation(2);

            this.CashGem_HongDianTips();
            this.CanteenPre_Tips();
            this.FreightStation_HongDianTips();
            this.DeliverGoods_HongDianTips();
            this.SignIn7_HongDianTips();
            this.Achievement_HongDianTips();

            this.addMonitorEvent();
        });
    }

    /** 添加 监听事件 */
    addMonitorEvent() {
        UI_Events.instance.onEvents("OpenMask", this.OpenMask, this);
        UI_Events.instance.onEvents("CloseMask", this.CloseMask, this);

        UI_Events.instance.onEvents("RefreshCashGem", this.RefreshCashGem, this);
        UI_Events.instance.onEvents("Game_BuildingRefresh_ChuFang", this.BuildingRefresh_ChuFang, this);
        UI_Events.instance.onEvents("Game_BuildingRefresh_ZhuFang", this.BuildingRefresh_ZhuFang, this);
        UI_Events.instance.onEvents("Game_BuildingRefresh_KuFang", this.BuildingRefresh_KuFang, this);
        UI_Events.instance.onEvents("Game_BuildingRefresh_CanGuan", this.BuildingRefresh_CanGuan, this);
        UI_Events.instance.onEvents("Game_BuildingRefresh_CanGuanZhuoYi", this.BuildingRefresh_CanGuanZhuoYi, this);
        UI_Events.instance.onEvents("Game_BuildingRefresh_XiaoMaiBu", this.BuildingRefresh_XiaoMaiBu, this);
        UI_Events.instance.onEvents("Game_BuildingRefresh_LaJiZhan", this.BuildingRefresh_LaJiZhan, this);
        UI_Events.instance.onEvents("Game_BuildingRefresh_HuoYuanZhan", this.BuildingRefresh_HuoYuanZhan, this);
        UI_Events.instance.onEvents("Game_BuildingRefresh_WuLiuZhongXin", this.BuildingRefresh_WuLiuZhongXin, this);
        UI_Events.instance.onEvents("Game_BuildingRefresh_GongJiaoZhan", this.BuildingRefresh_GongJiaoZhan, this);

        UI_Events.instance.onEvents("Game_ThemeRefresh_Public", this.ThemeRefresh_Public, this);
        UI_Events.instance.onEvents("Game_Ornament_Refresh_Public", this.Ornament_Refresh_Public, this);

        UI_Events.instance.onEvents("OpenGamePrefab", this.UIGame.OpenGamePrefab, this.UIGame);
        UI_Events.instance.onEvents("CloseGamePrefab", this.UIGame.CloseGamePrefab, this.UIGame);

        UI_Events.instance.onEvents("openRecharge_Cash", this.UIGame.openRecharge_Cash, this.UIGame);
        UI_Events.instance.onEvents("openRecharge_Gem", this.UIGame.openRecharge_Gem, this.UIGame);
        UI_Events.instance.onEvents("openRecharge_material", this.UIGame.openRecharge_material, this.UIGame);
        UI_Events.instance.onEvents("openRecharge_physical", this.UIGame.openRecharge_physical, this.UIGame);



        UI_Events.instance.onEvents("OpenDoubleHarvest", this.UIGame.OpenDoubleHarvest, this.UIGame);

        UI_Events.instance.onEvents("RefreshHomeTask", this.RefreshHomeTask, this);
        UI_Events.instance.onEvents("NPC_dropLitter", this.Func_dropLitter, this);

        UI_Events.instance.onEvents("FreightStationAnimation", this.FreightStationAnimation, this);
        UI_Events.instance.onEvents("DeliverGoodsAnimation", this.DeliverGoodsAnimation, this);
        UI_Events.instance.onEvents("RefresPet", this.RefresPet, this);


        UI_Events.instance.onEvents("CashGem_HongDianTips", this.CashGem_HongDianTips, this);
        UI_Events.instance.onEvents("CanteenPre_Tips", this.CanteenPre_Tips, this);
        UI_Events.instance.onEvents("FreightStation_HongDianTips", this.FreightStation_HongDianTips, this);
        UI_Events.instance.onEvents("DeliverGoods_HongDianTips", this.DeliverGoods_HongDianTips, this);
        UI_Events.instance.onEvents("SignIn7_HongDianTips", this.SignIn7_HongDianTips, this);
        UI_Events.instance.onEvents("Achievement_HongDianTips", this.Achievement_HongDianTips, this);

    }


    /** 移除 监听事件 */
    removeMonitorEvent() {
        UI_Events.instance.offEvents("OpenMask", this.OpenMask, this);
        UI_Events.instance.offEvents("CloseMask", this.CloseMask, this);

        UI_Events.instance.offEvents("RefreshCashGem", this.RefreshCashGem, this);
        UI_Events.instance.offEvents("Game_BuildingRefresh_ChuFang", this.BuildingRefresh_ChuFang, this);
        UI_Events.instance.offEvents("Game_BuildingRefresh_ZhuFang", this.BuildingRefresh_ZhuFang, this);
        UI_Events.instance.offEvents("Game_BuildingRefresh_KuFang", this.BuildingRefresh_KuFang, this);
        UI_Events.instance.offEvents("Game_BuildingRefresh_CanGuan", this.BuildingRefresh_CanGuan, this);
        UI_Events.instance.offEvents("Game_BuildingRefresh_CanGuanZhuoYi", this.BuildingRefresh_CanGuanZhuoYi, this);
        UI_Events.instance.offEvents("Game_BuildingRefresh_XiaoMaiBu", this.BuildingRefresh_XiaoMaiBu, this);
        UI_Events.instance.offEvents("Game_BuildingRefresh_LaJiZhan", this.BuildingRefresh_LaJiZhan, this);
        UI_Events.instance.offEvents("Game_BuildingRefresh_HuoYuanZhan", this.BuildingRefresh_HuoYuanZhan, this);
        UI_Events.instance.offEvents("Game_BuildingRefresh_WuLiuZhongXin", this.BuildingRefresh_WuLiuZhongXin, this);
        UI_Events.instance.offEvents("Game_BuildingRefresh_GongJiaoZhan", this.BuildingRefresh_GongJiaoZhan, this);

        UI_Events.instance.offEvents("Game_ThemeRefresh_Public", this.ThemeRefresh_Public, this);
        UI_Events.instance.offEvents("Game_Ornament_Refresh_Public", this.Ornament_Refresh_Public, this);

        UI_Events.instance.offEvents("OpenGamePrefab", this.UIGame.OpenGamePrefab, this.UIGame);
        UI_Events.instance.offEvents("CloseGamePrefab", this.UIGame.CloseGamePrefab, this.UIGame);

        UI_Events.instance.offEvents("openRecharge_Cash", this.UIGame.openRecharge_Cash, this.UIGame);
        UI_Events.instance.offEvents("openRecharge_Gem", this.UIGame.openRecharge_Gem, this.UIGame);
        UI_Events.instance.offEvents("openRecharge_material", this.UIGame.openRecharge_material, this.UIGame);
        UI_Events.instance.offEvents("openRecharge_physical", this.UIGame.openRecharge_physical, this.UIGame);

        UI_Events.instance.offEvents("OpenDoubleHarvest", this.UIGame.OpenDoubleHarvest, this.UIGame);

        UI_Events.instance.offEvents("RefreshHomeTask", this.RefreshHomeTask, this);
        UI_Events.instance.offEvents("NPC_dropLitter", this.Func_dropLitter, this);

        UI_Events.instance.offEvents("FreightStationAnimation", this.FreightStationAnimation, this);
        UI_Events.instance.offEvents("DeliverGoodsAnimation", this.DeliverGoodsAnimation, this);
        UI_Events.instance.offEvents("RefresPet", this.RefresPet, this);


        UI_Events.instance.offEvents("CashGem_HongDianTips", this.CashGem_HongDianTips, this);
        UI_Events.instance.offEvents("CanteenPre_Tips", this.CanteenPre_Tips, this);
        UI_Events.instance.offEvents("FreightStation_HongDianTips", this.FreightStation_HongDianTips, this);
        UI_Events.instance.offEvents("DeliverGoods_HongDianTips", this.DeliverGoods_HongDianTips, this);
        UI_Events.instance.offEvents("SignIn7_HongDianTips", this.SignIn7_HongDianTips, this);
        UI_Events.instance.offEvents("Achievement_HongDianTips", this.Achievement_HongDianTips, this);


    }


    /** 刷新 钞票 钻石 */
    RefreshCashGem() {
        // this._CashNode.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.formatFloatShort(GameData.instance.MasterData.GameCash)}`;
        this.UIGame._CashNode.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(GameData.instance.MasterData.GameCash)}`;
        this.UIGame._GemNode.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(GameData.instance.MasterData.GameGem)}`;
    }


    /** 打开 屏蔽层 */
    OpenMask() {
        this.UIGame._UIMaskNode.active = true;
    }

    /** 关闭 屏蔽层 */
    CloseMask() {
        this.UIGame._UIMaskNode.active = false;
    }


    /** 刷新 厨房 建筑 */
    BuildingRefresh_ChuFang() {
        // cc.log("刷新 厨房 建筑");
        let level1 = Math.ceil((GameData.instance.MasterData.KitchenRoomLevel + 1) / 2);        // 1开始 上取整
        let level2 = Math.floor(GameData.instance.MasterData.KitchenRoomLevel / 2);             // 0开始 下取整
        UI_Manager.instance.loadNewReleaseOld(this.UIGame._ChuFangNode, `texture/build/ChuFang_%s`, level2, true);
    }

    /** 刷新 主房 建筑 */
    BuildingRefresh_ZhuFang() {
        // cc.log("刷新 主房 建筑");
        let level2 = Math.floor(GameData.instance.MasterData.MainRoomLevel / 3);            // 0开始 下取整
        UI_Manager.instance.loadNewReleaseOld(this.UIGame._ZhuFangNode, `texture/build/ZhuFang_%s`, level2, true);
    }

    /** 刷新 仓库 建筑 */
    BuildingRefresh_KuFang() {
        // cc.log("刷新 仓库 建筑");
        let level2 = Math.floor(GameData.instance.MasterData.StorageRoomLevel / 4);             // 0开始 下取整
        UI_Manager.instance.loadNewReleaseOld(this.UIGame._KuFangNode, `texture/build/CangKu_%s`, level2, true);
    }

    /** 刷新 食堂 建筑 */
    BuildingRefresh_CanGuan() {
        // cc.log("刷新 食堂 建筑");
        if (GameData.instance.MasterData.messHallStationLevel >= 0)  // 未建造
        {
            let level2 = Math.floor(GameData.instance.MasterData.messHallStationLevel / 2);             // 0开始 下取整
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._ShiTangNode, `texture/build/CanYin_%s`, level2, true);
        }
        else  // 以建造
        {
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._ShiTangNode, `texture/build/CanYin_%s`, 0, true);
        }
    }

    /** 刷新 食堂桌椅  */
    BuildingRefresh_CanGuanZhuoYi() {
        // cc.log("刷新 食堂桌椅 建筑");

        if (GameData.instance.MasterData.messHallStationLevel >= 0)  // 未建造
        {
            let ID: number = DMA_MessHallStation.instance.TablesChairs_Data.indexOf(1);
            for (let index = 0; index < 2; index++) {
                this.UIGame._CanZhuoNode.children[index].active = true;
                UI_Manager.instance.loadNewReleaseOld(this.UIGame._CanZhuoNode.children[index].getChildByName("Zhuo"), `texture/build/messHall_Zhuo_%s`, ID, true);
                UI_Manager.instance.loadNewReleaseOld(this.UIGame._CanZhuoNode.children[index].getChildByName("Yi_Left"), `texture/build/messHall_Yi_%s`, ID, true);
                UI_Manager.instance.loadNewReleaseOld(this.UIGame._CanZhuoNode.children[index].getChildByName("Yi_Right"), `texture/build/messHall_Yi_%s`, ID, true);
            }
        }
        else  // 以建造
        {
            for (let index = 0; index < 2; index++) {
                this.UIGame._CanZhuoNode.children[index].active = false;
            }
        }
    }

    /** 刷新 小卖部 建筑 */
    BuildingRefresh_XiaoMaiBu() {
        // cc.log("刷新 小卖部 建筑");
        if (GameData.instance.MasterData.CanteenLevel >= 0)  // 未建造
        {
            let level2 = Math.floor(GameData.instance.MasterData.CanteenLevel / 2);             // 0开始 下取整
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._XiaoMaiBuNode, `texture/build/XiaoMaiBu_%s`, level2, true);
        }
        else  // 以建造
        {
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._XiaoMaiBuNode, `texture/build/XiaoMaiBu_%s`, 0, true);
        }
    }

    /** 刷新 垃圾站 建筑 */
    BuildingRefresh_LaJiZhan() {
        // cc.log("刷新 垃圾站 建筑");
        if (GameData.instance.MasterData.rarbageStationLevel >= 0)  // 未建造
        {
            let level2 = Math.floor(GameData.instance.MasterData.rarbageStationLevel / 2);             // 0开始 下取整
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._LaJiZhanBuNode, `texture/build/LaJiZhan_%s`, level2, true);
        }
        else  // 以建造
        {
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._LaJiZhanBuNode, `texture/build/LaJiZhan_%s`, 0, true);
        }
    }

    /** 刷新 货运站 建筑 */
    BuildingRefresh_HuoYuanZhan() {
        // cc.log("刷新 货运站 建筑");
        let level2 = Math.floor(GameData.instance.MasterData.FreightStationLevel / 2);             // 0开始 下取整
        UI_Manager.instance.loadNewReleaseOld(this.UIGame._HuoYunZhanBuNode, `texture/build/HuoYunZhan_%s`, level2, true);

    }

    /** 刷新 物流中心 建筑 */
    BuildingRefresh_WuLiuZhongXin() {
        // cc.log("刷新 物流中心 建筑");
        if (GameData.instance.MasterData.deliverGoodsLevel >= 0)  // 未建造
        {
            let level2 = Math.floor(GameData.instance.MasterData.deliverGoodsLevel / 3);             // 0开始 下取整
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._YunShuZhanNode, `texture/build/WuLiuZhongXin_%s`, level2, true);
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._YunShuCheNode, `texture/build/WuLiuChe_%s`, level2, true);
        }
        else  // 以建造
        {
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._YunShuZhanNode, `texture/build/WuLiuZhongXin_%s`, 0, true);
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._YunShuCheNode, `texture/build/WuLiuChe_%s`, 0, true);
        }

    }

    /** 刷新 公交站 建筑 */
    BuildingRefresh_GongJiaoZhan() {
        // cc.log("刷新 公交站 建筑");
        if (GameData.instance.MasterData.transitStationLevel >= 0)  // 以建造 
        {
            let level2 = Math.floor(GameData.instance.MasterData.transitStationLevel / 3);             // 0开始 下取整
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._GongJiaoZhanNode, `texture/build/GongJiaoZhan_%s`, level2, true);
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._GongJiaoCheNode, `texture/build/GongJiaoZhan_Che_%s`, level2, true);
        }
        else  // 未建造
        {
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._GongJiaoZhanNode, `texture/build/GongJiaoZhan_%s`, 0, true);
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._GongJiaoCheNode, `texture/build/GongJiaoZhan_Che_%s`, 0, true);

            this.UIGame._GongJiaoCheNode.setPosition(88, -1250);

        }
    }

    /** 刷新 主题 0地面 1围墙 2围栏 3公路 */
    ThemeRefresh_Public(type: number) {
        let ID: number = DME_Theme.instance.Theme_Data[type].indexOf(1);
        switch (type) {
            case 0: // 
                {
                    // cc.log("刷新 主题 0地面", ID);
                    UI_Manager.instance.loadNewReleaseOld(this.UIGame._floor, `texture/DiMianjpg/floor_%s`, ID, true);
                }
                break;
            case 1: // 1围墙
                {
                    // cc.log("刷新 主题 1围墙", ID);
                    UI_Manager.instance.loadNewReleaseOld(this.UIGame._wallTop, `texture/build/wall_B_%s`, ID + 1, true);   // 后墙
                    UI_Manager.instance.loadNewReleaseOld(this.UIGame._wallTop.getChildByName("Left"), `texture/build/wall_C_%s`, ID + 1, true);  // 侧墙 左
                    UI_Manager.instance.loadNewReleaseOld(this.UIGame._wallTop.getChildByName("Right"), `texture/build/wall_C_%s`, ID + 1, true);  // 侧墙 右
                    UI_Manager.instance.loadNewReleaseOld(this.UIGame._wallBottum, `texture/build/wall_Z_%s`, ID + 1, true); // 前墙

                    this.UIGame._wallMenLou.active = true;
                    UI_Manager.instance.loadNewReleaseOld(this.UIGame._wallMenLou, `texture/build/wall_T_%s`, ID + 1, true); // 门楼

                }
                break;
            case 2: // 2围栏
                {
                    // cc.log("刷新 主题 2围栏", ID);
                    UI_Manager.instance.loadNewReleaseOld(this.UIGame._ZhaLan.getChildByName("ZhaLan_S"), `texture/build/fence_TianDi_a%s`, ID, true);
                    UI_Manager.instance.loadNewReleaseOld(this.UIGame._ZhaLan.getChildByName("ZhaLan_C"), `texture/build/fence_TianDi_b%s`, ID, true);
                }
                break;
            case 3: // 3公路
                {
                    // cc.log("刷新 主题 3公路", ID);
                    UI_Manager.instance.loadNewReleaseOld(this.UIGame._road, `texture/build/road_%s`, ID, true);
                }
                break;
        }
    }

    /** 刷新 装饰   */
    Ornament_Refresh_Public(type: number) {
        let ID: number = DME_Decoration.instance.Decoration_Data[type].indexOf(1);

        // cc.log("刷新装饰", type, ID);
        if (ID == -1) {
            this.UIGame._ZhuangShiNode[type].active = false;
        } else {
            this.UIGame._ZhuangShiNode[type].active = true;
            UI_Manager.instance.loadNewReleaseOld(this.UIGame._ZhuangShiNode[type], `texture/build/zhuangshi${type + 1}_${ID + 1}`, null, true);
        }
    }


    /** 刷新主页任务 */
    RefreshHomeTask() {

        let taskID: number = DMC_Task.instance.Thread_Task_Data.taskID;
        let MaxID: number = AuxiliaryConfig.taskThread_config.length;

        if (taskID >= MaxID) // 主线任务全部完成
        {
            this.UIGame._ZhuXianTask.active = false;
        } else {
            this.UIGame._ZhuXianTask.active = true;
            this.UIGame._ZhuXianTask.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`task.Task_${DMC_Task.instance.Thread_Task_Data.type}`, [`${AuxiliaryConfig.taskThread_config[taskID].target}`]);
            this.UIGame._ZhuXianTask.getChildByName("DuiHao").active = DMC_Task.instance.IsNotClaimed_TaskThread();
        }

        let item = DMC_Task.instance.taskBranchLineData.item;
        let type = DMC_Task.instance.taskBranchLineData.type;
        let target = DMC_Task.instance.taskBranchLineData.target;
        if (item == "") {
            this.UIGame._ZhiXianTask.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`task.${type}`, [`${target}`]);
        } else {
            let Name = i18nMgr._getString(`item.${item}._Name`);
            this.UIGame._ZhiXianTask.getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`task.${type}1`, [`${Name}`, `${target}`]);
        }
        this.UIGame._ZhiXianTask.getChildByName("DuiHao").active = DMC_Task.instance.taskBranchLineData.complete;


        cc.find("Canvas/UIBtn/bottom/RenWu/Tips").active = (DMC_Task.instance.taskBranchLineData.complete == true || DMC_Task.instance.IsNotClaimed_TaskThread() == true || DMC_Task.instance.SatisfyTaskEveryDay() == true);

    }


    /** 刷新宠物 */
    RefresPet() {
        for (let index = 0; index < 3; index++) {
            if (DME_Pet.instance.Pet_Data[index] == 0) // 未购买
            {
                this.UIGame._PetNode[index].active = false;
            } else {
                this.UIGame._PetNode[index].active = true;
            }

        }
    }

    /**
     * 物流中心 动画
     * @param Type 0离开 1回来 2待机
     */
    DeliverGoodsAnimation(Type: number) {
        if (Type == 0) {
            this.UIGame._YunShuCheNode.setPosition(-75, -958);
            cc.tween(this.UIGame._YunShuCheNode)
                .to(3, { position: cc.v3(-75, -1250) })  // expoIn暂停-快  circIn慢-快 circInOut 快-慢-快
                .start();
        } else if (Type == 1) {
            this.UIGame._YunShuCheNode.setPosition(-75, -1250);
            cc.tween(this.UIGame._YunShuCheNode)
                .to(3, { position: cc.v3(-75, -958) })  // expoIn暂停-快  circIn慢-快 circInOut 快-慢-快
                .start();
        } else {
            if (DMA_DeliverGoods.instance.DeliverGoods_Data.endTime == -1) // 在站
            {
                this.UIGame._YunShuCheNode.setPosition(-75, -958);
            }
            else// 已出发
            {
                this.UIGame._YunShuCheNode.setPosition(-75, -1250);
            }
        }
    }




    /**
     * 货运站 动画
     * @param Type 0离开 1回来 2待机
     */
    FreightStationAnimation(Type: number) {
        this.UIGame._HuoYunZhanCheNode.stopAllActions(); // 停止所有动作

        let CarID = DMA_FreightStation.instance.FreightCar_Data.own.indexOf(1) + 1;

        if (Type == 0) {
            this.UIGame._HuoYunZhanBuNode.getChildByName("animation").active = false;

            this.UIGame._HuoYunZhanCheNode.getChildByName("truck").getComponent(sp.Skeleton).setAnimation(0, `truck_${CarID}_walk`, true);
            this.UIGame._HuoYunZhanCheNode.setPosition(380, -980);
            this.UIGame._HuoYunZhanCheNode.scaleX = 1;
            cc.tween(this.UIGame._HuoYunZhanCheNode)
                .to(3, { position: cc.v3(1100, -980) })  // expoIn暂停-快  circIn慢-快 circInOut 快-慢-快
                .call(() => {
                    this.UIGame._HuoYunZhanCheNode.getChildByName("truck").getComponent(sp.Skeleton).setAnimation(0, `truck_${CarID}_wait`, true);
                    this.UIGame._HuoYunZhanCheNode.scaleX = 1;
                })
                .start();
        } else if (Type == 1) {
            this.UIGame._HuoYunZhanCheNode.getChildByName("truck").getComponent(sp.Skeleton).setAnimation(0, `truck_${CarID}_walk`, true);
            this.UIGame._HuoYunZhanCheNode.setPosition(1100, -980);
            this.UIGame._HuoYunZhanCheNode.scaleX = -1;
            cc.tween(this.UIGame._HuoYunZhanCheNode)
                .to(3, { position: cc.v3(380, -980) })  // expoIn暂停-快  circIn慢-快 circInOut 快-慢-快
                .call(() => {
                    this.UIGame._HuoYunZhanCheNode.getChildByName("truck").getComponent(sp.Skeleton).setAnimation(0, `truck_${CarID}_wait`, true);
                    this.UIGame._HuoYunZhanCheNode.scaleX = 1;
                    this.UIGame._HuoYunZhanBuNode.getChildByName("animation").active = true;
                })
                .start();
        } else {

            this.UIGame._HuoYunZhanCheNode.getChildByName("truck").getComponent(sp.Skeleton).setAnimation(0, `truck_${CarID}_wait`, true);
            this.UIGame._HuoYunZhanCheNode.scaleX = 1;
            if (DMA_FreightStation.instance.FreightCar_Data.Data.state == 2) {// 已出发
                this.UIGame._HuoYunZhanCheNode.setPosition(1100, -980);
                this.UIGame._HuoYunZhanBuNode.getChildByName("animation").active = false;
            } else {
                this.UIGame._HuoYunZhanCheNode.setPosition(380, -980);
                this.UIGame._HuoYunZhanBuNode.getChildByName("animation").active = true;
            }

        }
    }


    /**
     * 刷新 厨房 动画
     * @param state1  人状态 true 播放 
     * @param state2  烟状态 true 播放 
     */
    Refresh_ChuFang_Animation({ state1, state2 }: { state1: boolean; state2: boolean; }) {

        if (!this.UIGame._ChuFangNode)
            return;

        // let animationName: string = this.UIGame._ChuFangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).animation;

        if (state1 == true) {
            if (this.ChuaFangAnimName != "b_cook") {
                this.ChuaFangAnimName = "b_cook";
                this.UIGame._ChuFangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `b_cook`, true);
            }
        } else {
            if (this.ChuaFangAnimName != "z_wait") {
                this.ChuaFangAnimName = "z_wait";
                this.UIGame._ChuFangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `z_wait`, true);
            }
        }

        if (this.UIGame._ChuFangNode.getChildByName("Yan").active != state2) {
            this.UIGame._ChuFangNode.getChildByName("Yan").active = state2;
        }
    }

    /** 刷新 食堂 动画  */
    Refresh_ShiTang_Animation(state: boolean) {
        if (!this.UIGame._ShiTangNode)
            return;
        // let animationName: string = this.UIGame._ShiTangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).animation;

        if (state == true) {
            if (this.ShiTangAnimName != "c_cook") {
                this.ShiTangAnimName = "c_cook";
                this.UIGame._ShiTangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `c_cook`, true);
            }
        } else {
            if (this.ShiTangAnimName != "z_wait") {
                this.ShiTangAnimName = "z_wait";
                this.UIGame._ShiTangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `z_wait`, true);
            }
        }
    }




    /** 刷新计数器1 */
    count: number = 0;

    /** 公交站计数器2 */
    transitCount: number = 0;

    /** 主角话术计数 */
    leadScriptCount: number = 0;

    update(dt) {

        this.count += dt;

        if (this.count >= 1) {
            this.count = 0;
            this.leadScriptCount++;

            if (this.leadScriptCount == 50) // 刷新 奶奶话术
            {
                this.UIGame._ChuFangNode.getChildByName("animation").getChildByName("Jiao").active = true;
                this.UIGame._ChuFangNode.getChildByName("animation").getChildByName("Jiao").getChildByName("Kuang").getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`secretary.lead1.${FuncCommon.random(1, 10)}`);
            }
            else if (this.leadScriptCount == 60) // 刷新 爷爷话术
            {
                this.UIGame._ChuFangNode.getChildByName("animation").getChildByName("Jiao").active = false;

                this.UIGame._HuoYunZhanBuNode.getChildByName("animation").getChildByName("Jiao").active = true;
                this.UIGame._HuoYunZhanBuNode.getChildByName("animation").getChildByName("Jiao").getChildByName("Kuang").getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`secretary.lead2.${FuncCommon.random(1, 10)}`);
            }
            else if (this.leadScriptCount == 70) // 刷新 妈妈话术
            {
                this.UIGame._HuoYunZhanBuNode.getChildByName("animation").getChildByName("Jiao").active = false;

                this.UIGame._ShiTangNode.getChildByName("animation").getChildByName("Jiao").active = true;
                this.UIGame._ShiTangNode.getChildByName("animation").getChildByName("Jiao").getChildByName("Kuang").getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`secretary.lead3.${FuncCommon.random(1, 10)}`);
            }
            else if (this.leadScriptCount == 80) // 刷新 爸爸话术
            {
                this.UIGame._ShiTangNode.getChildByName("animation").getChildByName("Jiao").active = false;

                this.UIGame._XiaoMaiBuNode.getChildByName("animation").getChildByName("Jiao").active = true;
                this.UIGame._XiaoMaiBuNode.getChildByName("animation").getChildByName("Jiao").getChildByName("Kuang").getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`secretary.lead4.${FuncCommon.random(1, 10)}`);
            }
            else if (this.leadScriptCount == 90) // 刷新 小孩话术
            {
                this.UIGame._XiaoMaiBuNode.getChildByName("animation").getChildByName("Jiao").active = false;

                this.UIGame._ZhuFangNode.getChildByName("animation").getChildByName("Jiao").active = true;
                this.UIGame._ZhuFangNode.getChildByName("animation").getChildByName("Jiao").getChildByName("Kuang").getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString(`secretary.lead5.${FuncCommon.random(1, 10)}`);
            }
            else if (this.leadScriptCount == 100) // 重置
            {
                this.leadScriptCount = 0;
                this.UIGame._ZhuFangNode.getChildByName("animation").getChildByName("Jiao").active = false;
            }


            // 刷新 厨房加工
            let len = DMA_KitchenRoom.instance.MachiningData.length;
            /** 厨房 人状态 */
            let KitchenRenState = false;
            /** 厨房 烟状态 */
            let KitchenYanState = false;
            for (let SS = 0; SS < len; SS++) {
                let len2 = DMA_KitchenRoom.instance.MachiningData[SS].length;
                for (let TT = 0; TT < len2; TT++) {
                    if (DMA_KitchenRoom.instance.MachiningData[SS][TT].endTime > GameData.instance.TimeServer) {
                        // 显示倒计时
                        UI_Events.instance.emitEvents("V_KitchenRoomPre_updatetime", { Category: SS, index: TT, state: false });
                        KitchenRenState = true;
                    } else {
                        if (DMA_KitchenRoom.instance.MachiningData[SS][TT].state == 1) {
                            DMA_KitchenRoom.instance.FastMaking(SS, TT);
                            // 刷新UI
                            UI_Events.instance.emitEvents("V_KitchenRoomPre_updatetime", { Category: SS, index: TT, state: true });
                        } else if (DMA_KitchenRoom.instance.MachiningData[SS][TT].state == 2) {
                            KitchenYanState = true;
                        }
                    }
                }
            }
            this.Refresh_ChuFang_Animation({ state1: KitchenRenState, state2: KitchenYanState })

            // 刷新 货运站 送货
            if (DMA_FreightStation.instance.FreightCar_Data.Data.state == 2) // 已出发
            {
                if (DMA_FreightStation.instance.FreightCar_Data.Data.endTime > GameData.instance.TimeServer) {
                    UI_Events.instance.emitEvents("V_FreightStationPre_updateOrderState", false);
                } else {
                    DMA_FreightStation.instance.FastDelivery(0);
                    UI_Events.instance.emitEvents("V_FreightStationPre_updateOrderState", true);
                    this.FreightStationAnimation(1);

                }
            }


            /** 食堂 人状态 */
            let messHallRenState = false;
            // 刷新食堂
            if (GameData.instance.MasterData.messHallStationLevel >= 0) {
                let len2 = DMA_MessHallStation.instance.messHall_machiningData.data.length;
                if (len2 >= 1) {
                    for (let index = 0; index < len2; index++) {
                        let endT = DMA_MessHallStation.instance.messHall_machiningData.data[index].endTime[0];
                        if (endT > GameData.instance.TimeServer) {
                            UI_Events.instance.emitEvents("V_MessHallStationPre_updatetime", index);
                            messHallRenState = true;
                        } else {
                            DMA_MessHallStation.instance.quickenMachining(index, 0);
                            UI_Events.instance.emitEvents("V_MessHallStationPre_updatetime", -1);
                            break;
                        }
                    }
                }
            }
            this.Refresh_ShiTang_Animation(messHallRenState)

            // 物流中心
            if (GameData.instance.MasterData.deliverGoodsLevel >= 0) {
                if (DMA_DeliverGoods.instance.DeliverGoods_Data.endTime != -1) {
                    if (DMA_DeliverGoods.instance.DeliverGoods_Data.endTime > GameData.instance.TimeServer) {
                        UI_Events.instance.emitEvents("V_DeliverGoodsPre_updateComeBack", false);
                    } else {
                        DMA_DeliverGoods.instance.transportFast(0);
                        UI_Events.instance.emitEvents("V_DeliverGoodsPre_updateComeBack", true);
                        this.DeliverGoodsAnimation(1);
                    }
                }
            }


            // 垃圾站
            if (GameData.instance.MasterData.rarbageStationLevel >= 0) {
                for (let index = 0; index < 3; index++) {
                    if (DMA_RarbageStation.instance.rarbageStation_Data.order[index].endTime != -1) // 倒计时
                    {
                        if (DMA_RarbageStation.instance.rarbageStation_Data.order[index].endTime > GameData.instance.TimeServer) {
                            UI_Events.instance.emitEvents("V_RarbageStationPre_updateOrder", index);
                        } else {
                            DMA_RarbageStation.instance.RefreshOrder(1, index);
                            UI_Events.instance.emitEvents("V_RarbageStationPre_updateOrder", -1);
                        }
                    }
                }
            }


            // 外出体力计算
            /** 时间差 */
            let time_past = GameData.instance.TimeServer - GameData.instance.Energy.LastTime; //当前时间 - 上次时间（体力恢复）
            if (time_past > 0)  // 时间差大于0
            {

                /** 可恢复体力 */
                let restore_point = Math.floor(time_past / (GameData.instance.Energy.Cycle * 1000)); // 时间差 / 恢复周期

                if (restore_point > 0) {
                    GameData.instance.Energy.Existing += restore_point;
                    if (GameData.instance.Energy.Existing > GameData.instance.Energy.MaxVal) {
                        GameData.instance.Energy.Existing = GameData.instance.Energy.MaxVal
                    }
                    GameData.instance.Energy.LastTime = GameData.instance.TimeServer;

                    // 储存
                    FuncCommon.setStorage("Energy", GameData.instance.Energy);
                }

                /** 下次刷新时间 */
                let left_sec = (GameData.instance.Energy.Cycle * 1000) - (time_past % (GameData.instance.Energy.Cycle * 1000));

                UI_Events.instance.emitEvents("V_goOut_RefreshTimeEnergy", left_sec);
            }
        }


        if (GameData.instance.MasterData.transitStationLevel >= 0) // 以建造公交站
        {

            this.transitCount += dt;
            if (this.transitCount >= RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel].Cycle) {
                this.transitCount = 0;

                let self = this;
                /** 进站动画 */
                let Arrival = function () {

                    /** 客人数量 */
                    let Num = RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel].numGuest;

                    self.UIGame._GongJiaoCheNode.stopAllActions(); // 停止所有动作

                    cc.tween(self.UIGame._GongJiaoCheNode)
                        .to(3, { position: cc.v3(88, -965) })  // expoIn暂停-快  circIn慢-快 circInOut 快-慢-快
                        .call(() => {
                            self.GenerateGuest();
                        })
                        .delay(Num)
                        .call(() => {
                            leave();
                        })
                        .start();
                }

                /** 离开动画 */
                let leave = function () {
                    self.UIGame._GongJiaoCheNode.stopAllActions(); // 停止所有动作
                    cc.tween(self.UIGame._GongJiaoCheNode)
                        .to(3, { position: cc.v3(88, -1250) })  // expoIn暂停-快  circIn慢-快 circInOut 快-慢-快
                        .start();
                }
                Arrival();
            }
        }



        // 视频奖励气球 固定刷新
        if (VideoSwitch.instance.balloonControl == true) {
            if (GameData.instance.IsGuidePattern == false) //   非 引导模式 
            {
                if (this.UIGame.VideoBalloonTime != -1) {
                    this.UIGame.VideoBalloonTime += dt;

                    if (this.UIGame.VideoBalloonTime >= 60) {
                        this.UIGame.VideoBalloonTime = -1;

                        /** 气球 */
                        let Balloon = cc.find("Canvas/VideoRewards");
                        let Px1 = (cc.winSize.width / 2) + 200;
                        let Px2 = -Px1;

                        Balloon.stopAllActions(); // 停止所有动作
                        Balloon.setPosition(Px1, 300);

                        let time = Math.abs(Px1 / 100);
                        cc.tween(Balloon)
                            .to(time, { position: cc.v3(0, 300) }, /*{ easing: "circInOut" }*/)  // expoIn暂停-快  circIn慢-快 circInOut 快-慢-快
                            .delay(1)
                            .to(time, { position: cc.v3(Px2, 300) }, /*{ easing: "circInOut" }*/)  // expoIn暂停-快  circIn慢-快 circInOut 快-慢-快
                            .call(() => {
                                Balloon.setPosition(Px1, 300)
                                this.UIGame.VideoBalloonTime = 0;
                            })
                            .start()
                    }
                }
            }
        }



    }

    /** 客人可去的位置 */
    userPos = [

        // 小卖部
        [
            false, false, false, false, false, false,
        ],

        // 食堂
        [
            false, false, false, false, false, false,
            false, false, false, false, false, false,
        ],

        // 其他院子
        [
            false, false, false, false, false, false, false,
        ]
    ]

    /** 上次类型  */
    LastType: number = -1;

    /** 生成客人 */
    GenerateGuest() {
        let self = this;

        /** 客人数量 */
        let Num = RoomConfig.transitStation_config[GameData.instance.MasterData.transitStationLevel].numGuest;

        // cc.log("新的一批客人", Num);

        this.schedule(function () {

            UI_ObjectPool.instance.create_CS_Enemy("SpineGuest", (enemy) => {

                /** 主 Id  -1直接离开   0小卖部 1食堂 2其他院子*/
                let main_Id = -1;

                /** 子 Id */
                let son_Id = -1;


                if (GameData.instance.MasterData.CanteenLevel != -1 && GameData.instance.MasterData.messHallStationLevel != -1) // 小卖部 食堂 都解锁
                {
                    if (self.LastType == -1) // 首次
                    {
                        main_Id = 0;
                        self.LastType = 0;
                    }
                    else // 再次
                    {
                        if (self.LastType == 0) {
                            self.LastType = 1;
                            main_Id = 1;
                        } else if (self.LastType == 1) {
                            self.LastType = 0;
                            main_Id = 0;
                        }

                        let len = self.userPos[main_Id].length;
                        let arr = [];
                        for (let index = 0; index < len; index++) {
                            if (self.userPos[main_Id][index] == false) {
                                arr.push(index)
                            }
                        }

                        if (arr.length > 0) {
                            arr = FuncCommon.Func_Array_shuffle(arr);
                            son_Id = arr[0];
                            self.userPos[main_Id][son_Id] = true;
                        }

                        if (main_Id == 0 && son_Id == -1) // 小卖部已满强制再找一次食堂
                        {
                            main_Id = 1;
                            let len = self.userPos[main_Id].length;
                            let arr = [];
                            for (let index = 0; index < len; index++) {
                                if (self.userPos[1][index] == false) {
                                    arr.push(index)
                                }
                            }

                            if (arr.length > 0) {
                                arr = FuncCommon.Func_Array_shuffle(arr);
                                son_Id = arr[0];
                                self.userPos[main_Id][son_Id] = true;
                            }
                        }
                    }
                } else {
                    if (GameData.instance.MasterData.CanteenLevel != -1 && GameData.instance.MasterData.messHallStationLevel == -1)  // 只解锁了 小卖部
                    {
                        main_Id = 0;
                    }
                    else if (GameData.instance.MasterData.CanteenLevel == -1 && GameData.instance.MasterData.messHallStationLevel != -1)  // 只解锁了 食堂
                    {
                        main_Id = 1;
                    }

                    if (main_Id != -1) {
                        let len = self.userPos[main_Id].length;
                        let arr = [];
                        for (let index = 0; index < len; index++) {
                            if (self.userPos[main_Id][index] == false) {
                                arr.push(index)
                            }
                        }

                        if (arr.length > 0) {
                            arr = FuncCommon.Func_Array_shuffle(arr);
                            son_Id = arr[0];
                            self.userPos[main_Id][son_Id] = true;
                        }
                    }

                }



                if (son_Id == -1) {
                    let len = self.userPos[2].length;
                    let arr = [];
                    for (let index = 0; index < len; index++) {
                        if (self.userPos[2][index] == false) {
                            arr.push(index)
                        }
                    }

                    if (arr.length > 0) {
                        arr = FuncCommon.Func_Array_shuffle(arr);
                        main_Id = 2;
                        son_Id = arr[0];
                        self.userPos[2][son_Id] = true;
                    }
                }


                // cc.log("位置", main_Id, son_Id);

                cc.find("Canvas/UIMap/NpcAnimationNode").addChild(enemy);
                enemy.getComponent("V_SpineGuest").init(main_Id, son_Id, function (main_, son_) {
                    self.userPos[main_][son_] = false;
                });
            })
        }, 1, Num - 1, 1);

    }


    /** 乱扔垃圾 */
    Func_dropLitter() {
        if (FuncCommon.probability(20, 100)) // 丢
        {
            let len2 = DMA_RarbageStation.instance.UnlockedItem.length;
            if (len2 > 0) {

                // let item = DMA_RarbageStation.instance.UnlockedItem[FuncCommon.random(0, len2 - 1)];
                // DMA_RarbageStation.instance.UnlockedItem = FuncCommon.Func_Array_shuffle(DMA_RarbageStation.instance.UnlockedItem);
                // let item = DMA_RarbageStation.instance.UnlockedItem[3];

                let item = DMA_RarbageStation.instance.guestAddGarbage();

                // cc.log("扔垃圾", i18nMgr._getString(`item.${item}._Name`));

                UI_ObjectPool.instance.create_CS_Enemy("LaJiPre", (enemy) => {
                    cc.find("Canvas/UIMap/NpcAnimationNode/addLaJi").addChild(enemy);
                    let PosX = FuncCommon.random(-3, 3) * 13;
                    let PosY = FuncCommon.random(-10, 10) * 50;
                    enemy.setPosition(PosX, PosY);
                    enemy.getComponent("V_LaJiPre").init(item);
                })
            }
        }
    }

    /** 钞票宝石红点提醒 */
    CashGem_HongDianTips() {

        cc.find("Canvas/UIBtn/top/GemKuang/Tips").active = (GameData.instance.videoCount.CountGem < GameData.instance.videoCount.CountMaxNum);
        cc.find("Canvas/UIBtn/top/CashKuang/Tips").active = (GameData.instance.videoCount.CountCash < GameData.instance.videoCount.CountMaxNum);
    }

    /** 货运站红点提醒 */
    FreightStation_HongDianTips() {
        if (DMA_FreightStation.instance.FreightStation_order_issatisfy() == true || DMA_FreightStation.instance.FreightCar_Data.Data.state == 3) {
            cc.find("Canvas/UIMap/HuoYunZhan/Tips").active = true;
        } else {
            cc.find("Canvas/UIMap/HuoYunZhan/Tips").active = false;
        }
    }

    /** 物流中心红点提醒 */
    DeliverGoods_HongDianTips() {
        if (DMA_DeliverGoods.instance.isLoadable() == true || DMA_DeliverGoods.instance.isAvailable() == true) {
            cc.find("Canvas/UIMap/YunShuZhan/Tips").active = true;
        } else {
            cc.find("Canvas/UIMap/YunShuZhan/Tips").active = false;
        }
    }

    /** 小卖部 钞票提醒 */
    CanteenPre_Tips() {
        cc.find("Canvas/UIMap/XiaoMaiBu/Tips").active = (DMA_Canteen.instance.Canteen_Data.profit >= 500);
    }


    /** 签到 红点提醒 */
    SignIn7_HongDianTips() {
        cc.find("Canvas/UIBtn/top/QianDao/Tips").active = DMD_7DaySignIn.instance.SatisfySignIn7();
    }

    /** 成就 红点提醒 */
    Achievement_HongDianTips() {
        cc.find("Canvas/UIBtn/bottom/ChengJiu/Tips").active = DMC_Achievement.instance.isCompleteAchievement();
    }


}
