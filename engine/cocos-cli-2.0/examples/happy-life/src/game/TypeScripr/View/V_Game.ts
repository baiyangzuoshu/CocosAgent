import { i18nMgr } from "../i18n/i18nMgr";
import { GameData } from "../Model/M_Basics/GameData";
import { VideoSwitch } from "../Model/M_Basics/VideoSwitch";
import { RoomConfig } from "../Model/M_config/RoomConfig";
import { DMA_GoOut } from "../Model/M_instance/DMA_GoOut";
import { DMD_7DaySignIn } from "../Model/M_instance/DMD_7DaySignIn";
import GameSDK from "../Model/network/GameSDK";
import UI_ctrl from "./currency/UI_Ctrl";
import { UI_Events } from "./currency/UI_Events";
import { UI_Manager } from "./currency/UI_Manager";
import { UI_PlayMS } from "./currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 主界面 UI节点 */
@ccclass("V_Game") export default class V_Game extends UI_ctrl {

    /** 厨房 节点 */
    _ChuFangNode: cc.Node = null;
    /** 主房 节点 */
    _ZhuFangNode: cc.Node = null;
    /** 库房 节点 */
    _KuFangNode: cc.Node = null;
    /** 食堂 节点 */
    _ShiTangNode: cc.Node = null;
    /** 食堂餐桌 节点 */
    _CanZhuoNode: cc.Node = null;

    /** 小卖部 节点 */
    _XiaoMaiBuNode: cc.Node = null;
    /** 垃圾站 节点 */
    _LaJiZhanBuNode: cc.Node = null;
    /** 货运站 节点 */
    _HuoYunZhanBuNode: cc.Node = null;

    /** 物流中心 节点 */
    _YunShuZhanNode: cc.Node = null;
    /** 物流车 节点 */
    _YunShuCheNode: cc.Node = null;
    /** 公交站 节点 */
    _GongJiaoZhanNode: cc.Node = null;
    /** 公交车 节点 */
    _GongJiaoCheNode: cc.Node = null;

    /** 货运站车节点 */
    _HuoYunZhanCheNode: cc.Node = null;


    /** 装饰节点 */
    _ZhuangShiNode: cc.Node[] = [];


    /** 主题 0地面  */
    _floor: cc.Node = null;
    /** 主题 1围墙  */
    _wallTop: cc.Node = null;
    _wallBottum: cc.Node = null;
    _wallMenLou: cc.Node = null;
    /** 主题 2围栏  */
    _ZhaLan: cc.Node = null;
    /** 主题 3公路  */
    _road: cc.Node = null;


    /** 钞票 节点 */
    _CashNode: cc.Node = null;
    /** 钻石 节点  */
    _GemNode: cc.Node = null;

    /** 按钮 签到 */
    Btn_QianDao: cc.Node = null;
    /** 按钮 设置 */
    Btn_SheZhi: cc.Node = null;

    /** 按钮 建造 */
    Btn_JianZao: cc.Node = null;
    /** 按钮 外出 */
    Btn_WaiChu: cc.Node = null;
    /** 按钮 成就 */
    Btn_ChengJiu: cc.Node = null;
    /** 按钮 任务 */
    Btn_RenWu: cc.Node = null;


    /** 预制件添加节点 */
    _UIAddNode: cc.Node = null;

    /** 遮罩节点 */
    _UIMaskNode: cc.Node = null;

    /** 主线任务节点 */
    _ZhuXianTask: cc.Node = null;
    /** 待办事项(支线)任务节点 */
    _ZhiXianTask: cc.Node = null;

    /** 宠物 */
    _PetNode: cc.Node[] = [];
    _Petclick: Array<boolean> = [true, true, true];
    PetName: Array<string> = ["", "", ""];


    /** 视频奖励气球刷新 */
    VideoBalloonTime: number = 0;

    /** 双倍领取节点 */
    VideoDoubleHarvest: cc.Node = null;

    /** 获取对象节点 */
    getObjectNode() {

        this._ChuFangNode = cc.find("Canvas/UIMap/ChuFang");
        this._ZhuFangNode = cc.find("Canvas/UIMap/ZhuFang");
        this._KuFangNode = cc.find("Canvas/UIMap/CangKu");
        this._ShiTangNode = cc.find("Canvas/UIMap/ShiTang");
        this._CanZhuoNode = cc.find("Canvas/UIMap/CanZhuo");

        this._XiaoMaiBuNode = cc.find("Canvas/UIMap/XiaoMaiBu");
        this._LaJiZhanBuNode = cc.find("Canvas/UIMap/LaJiZhan");
        this._HuoYunZhanBuNode = cc.find("Canvas/UIMap/HuoYunZhan");

        this._YunShuZhanNode = cc.find("Canvas/UIMap/YunShuZhan");
        this._GongJiaoZhanNode = cc.find("Canvas/UIMap/GongJiaoZhan");

        this._YunShuCheNode = cc.find("Canvas/UIMap/CarAnimationNode/YunShuChe");
        this._GongJiaoCheNode = cc.find("Canvas/UIMap/CarAnimationNode/GongJiaoChe");
        this._HuoYunZhanCheNode = cc.find("Canvas/UIMap/CarAnimationNode/HuoYuanZhanChe");


        for (let index = 0; index < 6; index++) {
            this._ZhuangShiNode[index] = cc.find("Canvas/UIMap/Zhuangshi/Icon" + (index + 1));
        }

        this._floor = cc.find("Canvas/UIMap/floor");
        this._wallTop = cc.find("Canvas/UIMap/wallTop");
        this._wallBottum = cc.find("Canvas/UIMap/wallBottum");
        this._wallMenLou = cc.find("Canvas/UIMap/wallMenLou");
        this._ZhaLan = cc.find("Canvas/UIMap/ZhaLan");
        this._road = cc.find("Canvas/UIMap/road");


        this._CashNode = cc.find("Canvas/UIBtn/top/CashKuang");
        this._GemNode = cc.find("Canvas/UIBtn/top/GemKuang");

        this.Btn_SheZhi = cc.find("Canvas/UIBtn/top/SheZhi");
        this.Btn_QianDao = cc.find("Canvas/UIBtn/top/QianDao");

        this.Btn_JianZao = cc.find("Canvas/UIBtn/bottom/JianZao");
        this.Btn_WaiChu = cc.find("Canvas/UIBtn/bottom/WaiChu");
        this.Btn_ChengJiu = cc.find("Canvas/UIBtn/bottom/ChengJiu");
        this.Btn_RenWu = cc.find("Canvas/UIBtn/bottom/RenWu");

        this._UIAddNode = cc.find("Canvas/UIAddNode");
        this._UIMaskNode = cc.find("Canvas/UIMaks");

        this._ZhuXianTask = cc.find("Canvas/UIBtn/bottom/node/ZhuXian");
        this._ZhiXianTask = cc.find("Canvas/UIBtn/bottom/node/ZhiXian");

        this._PetNode[0] = cc.find("Canvas/UIMap/Pet_Dog");
        this._PetNode[1] = cc.find("Canvas/UIMap/Pet_Cat");
        this._PetNode[2] = cc.find("Canvas/UIMap/Pet_Parrot");

        this.VideoDoubleHarvest = cc.find("Canvas/UIAddNode/VideoDoubleHarvest");
        this.VideoDoubleHarvest.active = false;

        // this.PetName[0] = this._PetNode[0].getChildByName("Spine").getComponent(sp.Skeleton).animation;
        // this.PetName[1] = this._PetNode[1].getChildByName("Spine").getComponent(sp.Skeleton).animation;
        // this.PetName[2] = this._PetNode[2].getChildByName("Spine").getComponent(sp.Skeleton).animation;


        cc.find("Canvas/UIAddNode/GetGoodsPre").active = false;

        this._ChuFangNode.getChildByName("animation").getChildByName("Jiao").active = false;
        this._HuoYunZhanBuNode.getChildByName("animation").getChildByName("Jiao").active = false;
        this._ShiTangNode.getChildByName("animation").getChildByName("Jiao").active = false;
        this._XiaoMaiBuNode.getChildByName("animation").getChildByName("Jiao").active = false;
        this._ZhuFangNode.getChildByName("animation").getChildByName("Jiao").active = false;

        this.Little_OldManAnimation();
    }

    /** 添加点击事件 */
    Add_clickEvent() {

        let self = this;
        // 厨房 点击事件
        this.add_button_Listen(this._ChuFangNode.getChildByName("Btn"), this, function () { self.OpenGamePrefab({ _name: "KitchenRoomPre", MainType: 0, Subtype: 0 }) }, 0);

        // 主房 点击事件
        this.add_button_Listen(this._ZhuFangNode.getChildByName("Btn"), this, function () { self.OpenGamePrefab({ _name: "MainRoomPre", MainType: -1, Subtype: -1 }) }, 0);

        // 仓库 点击事件
        this.add_button_Listen(this._KuFangNode.getChildByName("Btn"), this, function () { self.OpenGamePrefab({ _name: "StorageRoomPre", MainType: 0, Subtype: -1 }) }, 0);

        // 货运站 点击事件
        this.add_button_Listen(this._HuoYunZhanBuNode.getChildByName("Btn"), this, function () { self.OpenGamePrefab({ _name: "FreightStationPre", MainType: -1, Subtype: -1 }) }, 0);
        this.add_button_Listen(this._HuoYunZhanCheNode, this, function () { self.OpenGamePrefab({ _name: "FreightStationPre", MainType: -1, Subtype: -1 }) }, 0);

        // 食堂 点击事件
        this.add_button_Listen(this._ShiTangNode.getChildByName("Btn"), this, function () {
            let level = RoomConfig.messHallStation_config[0].unlock
            if (GameData.instance.MasterData.MainRoomLevel >= level) // 已解锁
            {
                if (GameData.instance.MasterData.messHallStationLevel == -1)  // 未购买
                {
                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 4, Subtype: -1 });
                }
                else // 已购买
                {
                    self.OpenGamePrefab({ _name: "MessHallStationPre", MainType: -1, Subtype: -1 });
                }
            }
            else // 未解锁
            {
                UI_PlayMS.instance.playSound("button");
                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
            }
        }, 0);

        // 小卖部 点击事件
        this.add_button_Listen(this._XiaoMaiBuNode.getChildByName("Btn"), this, function () {
            let level = RoomConfig.Canteen_config[0].unlock
            if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
            {
                if (GameData.instance.MasterData.CanteenLevel == -1)  // 未购买
                {
                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 2, Subtype: -1 });
                }
                else // 已购买
                {
                    self.OpenGamePrefab({ _name: "CanteenPre", MainType: -1, Subtype: -1 });
                }

            }
            else // 未解锁
            {
                UI_PlayMS.instance.playSound("button");
                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
            }
        }, 0);


        // 物流中心 点击事件
        this.add_button_Listen(this._YunShuZhanNode.getChildByName("Btn"), this, function () {
            let level = RoomConfig.deliverGoods_config[0].unlock
            if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
            {
                if (GameData.instance.MasterData.deliverGoodsLevel == -1)  // 未购买
                {
                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 6, Subtype: -1 });
                }
                else // 已购买
                {
                    self.OpenGamePrefab({ _name: "DeliverGoodsPre", MainType: -1, Subtype: -1 })
                }
            }
            else // 未解锁
            {
                UI_PlayMS.instance.playSound("button");
                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
            }
        }, 0);
        this.add_button_Listen(this._YunShuCheNode, this, function () {
            let level = RoomConfig.deliverGoods_config[0].unlock
            if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
            {
                if (GameData.instance.MasterData.deliverGoodsLevel == -1)  // 未购买
                {
                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 6, Subtype: -1 });
                }
                else // 已购买
                {
                    self.OpenGamePrefab({ _name: "DeliverGoodsPre", MainType: -1, Subtype: -1 })
                }
            }
            else // 未解锁
            {
                UI_PlayMS.instance.playSound("button");
                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
            }
        }, 0);




        // 公交站 点击事件
        this.add_button_Listen(this._GongJiaoZhanNode.getChildByName("Btn"), this, function () {
            let level = RoomConfig.transitStation_config[0].unlock;
            if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
            {
                UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 7, Subtype: -1 });
            }
            else  // 未解锁
            {
                UI_PlayMS.instance.playSound("button");
                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
            }
        }, 0);
        this.add_button_Listen(this._GongJiaoCheNode, this, function () {
            let level = RoomConfig.transitStation_config[0].unlock;
            if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
            {
                UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 7, Subtype: -1 });
            }
            else  // 未解锁
            {
                UI_PlayMS.instance.playSound("button");
                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
            }
        }, 0);

        // 垃圾站 点击事件
        this.add_button_Listen(this._LaJiZhanBuNode.getChildByName("Btn"), this, function () {
            let level = RoomConfig.rarbageStation_config[0].unlock
            if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
            {
                if (GameData.instance.MasterData.rarbageStationLevel == -1)  // 未购买
                {
                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 5, Subtype: -1 });
                }
                else // 已购买
                {
                    self.OpenGamePrefab({ _name: "RarbageStationPre", MainType: -1, Subtype: -1 });
                }
            }
            else // 未解锁
            {
                UI_PlayMS.instance.playSound("button");
                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
            }

        }, 0);


        this.add_button_Listen(this._CashNode.getChildByName("Btn"), this, function () {
            UI_PlayMS.instance.playSound("button");
            self.openRecharge_Cash();
        }, 0);

        this.add_button_Listen(this._CashNode, this, function () {
            UI_PlayMS.instance.playSound("button");
            self.openRecharge_Cash();
        }, 0);

        this.add_button_Listen(this._GemNode.getChildByName("Btn"), this, function () {
            UI_PlayMS.instance.playSound("button");
            self.openRecharge_Gem();
        }, 0);

        this.add_button_Listen(this._GemNode, this, function () {
            UI_PlayMS.instance.playSound("button");
            self.openRecharge_Gem();
        }, 0);

        // 成就 点击事件
        this.add_button_Listen(this.Btn_ChengJiu, this, function () { self.OpenGamePrefab({ _name: "ChengJiuPre", MainType: 0, Subtype: -1 }) }, 0);

        // 建造 点击事件
        this.add_button_Listen(this.Btn_JianZao, this, function () { self.OpenGamePrefab({ _name: "JianZaoPre", MainType: 3, Subtype: 1 }) }, 0);

        // 设置 点击事件
        this.add_button_Listen(this.Btn_SheZhi, this, function () { self.OpenGamePrefab({ _name: "SheZhiPre", MainType: -1, Subtype: -1 }) }, 0);

        // 签到 点击事件
        this.add_button_Listen(this.Btn_QianDao, this, function () { self.OpenGamePrefab({ _name: "QianDaoPre", MainType: -1, Subtype: -1 }) }, 0);
        if (DMD_7DaySignIn.instance.SignIn7Data.eject == true && GameData.instance.IsGuidePattern == false)  // 新的一天自动打开签到
        {
            self.OpenGamePrefab({ _name: "QianDaoPre", MainType: -1, Subtype: -1 });
            DMD_7DaySignIn.instance.SignIn7Data.eject = false;
        }

        // 外出 点击事件
        this.add_button_Listen(this.Btn_WaiChu, this, function () {
            let level = RoomConfig.goOutunlockLevel;
            if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
            {
                if (DMA_GoOut.instance.GoOut_DSata.get.Mounted == 0)  // 新的外出
                {
                    self.OpenGamePrefab({ _name: "goOut1Pre", MainType: -1, Subtype: -1 });
                }
                else // 上次未卸载
                {
                    self.OpenGamePrefab({ _name: "goOut2Pre", MainType: -1, Subtype: -1 });
                }
            }
            else  // 未解锁
            {
                UI_PlayMS.instance.playSound("button");
                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
            }
        }, 0);

        if (GameData.instance.BackFromShopping == true && DMA_GoOut.instance.GoOut_DSata.get.Mounted > 0) {
            this.OpenGamePrefab({ _name: "goOut2Pre", MainType: -1, Subtype: -1 });
        }


        //  任务 点击事件
        this.add_button_Listen(this.Btn_RenWu, this, function () {
            if (GameData.instance.IsGuidePattern == true) //   引导模式 
            {
                self.OpenGamePrefab({ _name: "RenWuPre", MainType: 1, Subtype: -1 })
            }
            else  //   非 引导模式 
            {
                self.OpenGamePrefab({ _name: "RenWuPre", MainType: 0, Subtype: -1 })
            }

        }, 0);
        this.add_button_Listen(this._ZhiXianTask, this, function () { self.OpenGamePrefab({ _name: "RenWuPre", MainType: 1, Subtype: -1 }) }, 0);
        this.add_button_Listen(this._ZhuXianTask, this, function () { self.OpenGamePrefab({ _name: "RenWuPre", MainType: 2, Subtype: -1 }) }, 0);

        // 宠物 点击事件
        this.add_button_Listen(this._PetNode[0], this, function () { self.click_Pet(0); }, 0);
        this.add_button_Listen(this._PetNode[1], this, function () { self.click_Pet(1); }, 0);
        this.add_button_Listen(this._PetNode[2], this, function () { self.click_Pet(2); }, 0);


        // 气球 点击事件
        this.add_button_Listen(cc.find("Canvas/VideoRewards"), this, function () {
            /** 气球 */
            let Balloon = cc.find("Canvas/VideoRewards");
            let Px1 = (cc.winSize.width / 2) + 200;
            Balloon.stopAllActions(); // 停止所有动作
            Balloon.setPosition(Px1, 300);
            self.OpenGamePrefab({ _name: "BalloonRewardsPre", MainType: -1, Subtype: -1 })
        }, 0);

    }



    /**
     * 打开 
     * @param Data 
     * @param KitchenRoomPre 厨房 
     * @param MainRoomPre 主房 
     * @param StorageRoomPre 库房 
     * @param MessHallStationPre 食堂
     * @param CanteenPre 小卖部 
     * @param RarbageStationPre 垃圾站
     * @param FreightStationPre 货运站 
     * @param DeliverGoodsPre 物流中心 
     * @param TransitStationPre 公交站 (只有建造界面)
     * @param UpgradeBuildingPre 建筑升级  (MainType = > 0厨房 1库房 2小卖部 3货运站 4食堂 5垃圾站 6物流中心 7公交站)
     * 
     * @param BuildPurchasePre 购买建造( MainType= >  0耕地 1果园 2花园 3养殖 4水产) 
     * @param FarmPre 开始 养殖
     * @param FishPre 开始 水产 
     * 
     * @param ChengJiuPre 成就
     * @param SheZhiPre 设置
     * @param JianZaoPre 建造
     * @param goOut1Pre 外出
     * @param goOut2Pre 外出
     * @param QianDaoPre 签到
     * @param RenWuPre 任务 0每日 1支线 2主线
     * @param BalloonRewardsPre 视频奖励(气球)
     * @param VideoRewardsPre 视频奖励 0宝石 1钞票  2材料 3体力 
     * 
     */
    OpenGamePrefab(Data: { _name: string, MainType: number, Subtype: number }): void {
        UI_PlayMS.instance.playSound("button");

        let Index = this._UIAddNode.children.length + 1;
        let Pre = this._UIAddNode.getChildByName(`${Data._name}`);
        if (Pre == undefined || Pre == null) // 不存在
        {
            UI_Events.instance.emitEvents("OpenMask");
            UI_Manager.instance.show_ui_at(
                this._UIAddNode,
                RoomConfig.zIndexObj[Data._name].url,
                (item) => {
                    item.setPosition(0, 0);
                    item.opacity = 255;
                    item.setSiblingIndex(Index);
                    item.getComponent(`V_${Data._name}`).init(Data);
                },
                `V_${Data._name}`
            )
        }
        else  // 存在
        {
            Pre.setPosition(0, 0);
            Pre.opacity = 255;
            Pre.setSiblingIndex(Index);
            Pre.getComponent(`V_${Data._name}`).init(Data);
        }
    }

    /**
     * 关闭 基础建筑
     * @param _name  
     * @param KitchenRoomPre 厨房 
     * @param MainRoomPre 主房 
     * @param StorageRoomPre 库房 
     * @param MessHallStationPre 食堂
     * @param CanteenPre 小卖部 
     * @param RarbageStationPre 垃圾站
     * @param FreightStationPre 货运站 
     * @param DeliverGoodsPre 物流中心 
     * @param TransitStationPre 公交站
     * @param UpgradeBuildingPre 建筑升级  (MainType = > 0厨房 1库房 2小卖部 3货运站 4食堂 5垃圾站 6物流中心 7公交站)
     * 
     * @param BuildPurchasePre 购买建造( MainType= >  0耕地 1果园 2花园 3养殖 4水产) 
     * @param FarmPre 开始 养殖
     * @param FishPre 开始 水产 
     * 
     * @param ChengJiuPre 成就
     * @param SheZhiPre 设置
     * @param JianZaoPre 建造
     * @param goOut1Pre 外出
     * @param goOut2Pre 外出
     * @param QianDaoPre 签到
     * @param RenWuPre 任务
     * @param BalloonRewardsPre 视频奖励(气球)
     * @param VideoRewardsPre 视频奖励 0宝石 1钞票  2材料 3体力 
     */
    CloseGamePrefab(_name: string) {
        let Pre = this._UIAddNode.getChildByName(`${_name}`);
        if (Pre)  // 存在
        {
            Pre.setPosition(0, -2500);
            Pre.opacity = 0;
            // Pre.active = false;
            // Pre.destroy();
        }

        if (GameData.instance.IsGuidePattern == true) //   引导模式 
        {
            UI_Events.instance.emitEvents("Game_startGuide");
        }
        else //   非 引导模式 
        {
            if (_name == "BalloonRewardsPre") // 视频奖励(气球)
            {
                this.VideoBalloonTime = 0;
            }

        }

        if (_name != "BalloonRewardsPre" && _name != "VideoRewardsPre")  // 免费金币，宝石，材料，气球奖励，免费体力，双倍收取 不弹出插屏广告
        {
            GameSDK.ScreenAdvertisement();
        }



    }


    /** 打开双倍领取 */
    OpenDoubleHarvest(Data: any) {
        if (GameData.instance.IsGuidePattern == false) //   非 引导模式  
        {
            let itemArr = Object.keys(Data.data);
            if (itemArr.length == 1 && Data.data[itemArr[0]] == 1)
                return;



            this.VideoDoubleHarvest.active = true;
            this.VideoDoubleHarvest.getComponent("V_VideoDoubleHarvestPre").init(Data);
        }
    }


    /** 小孩 老头动画 */
    Little_OldManAnimation() {
        let self = this;
        let count = 0;
        this._ZhuFangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `z_wait`, true);
        this._ZhuFangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setCompleteListener((trackEntry) => {
            if (trackEntry.animation.name == "z_wait")  //待机
            {
                count++;
                if (count == 5)  // 动1
                {
                    self._ZhuFangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `z_play_1`, true);
                }
                else if (count == 10)  // 动2
                {
                    count = 0;
                    self._ZhuFangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `z_play_2`, true);
                }
            }
            else // 不是待机
            {
                self._ZhuFangNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `z_wait`, true);
            }
        })


        let count2 = 0;
        this._HuoYunZhanBuNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `z_wait_1`, true);
        this._HuoYunZhanBuNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setCompleteListener((trackEntry) => {
            if (trackEntry.animation.name == "z_wait_1")  //待机
            {
                count2++;
                if (count2 >= 6) {
                    count2 = 0;
                    self._HuoYunZhanBuNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `z_wait_2`, true);
                }
            }
            else // 不是待机
            {
                self._HuoYunZhanBuNode.getChildByName("animation").getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `z_wait_1`, true);
            }
        })

    }


    /** 点击宠物 */
    click_Pet(ID: number) {

        if (this._Petclick[ID] == false)
            return;

        let self = this;
        if (ID == 0) {
            if (this.PetName[ID] != "dog_touch") {
                UI_PlayMS.instance.playSound("pet_0");
                this._PetNode[ID].getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `dog_touch`, false);
                this.PetName[ID] = "dog_touch";
                this._PetNode[ID].getChildByName("Spine").getComponent(sp.Skeleton).setCompleteListener((trackEntry) => {
                    if (trackEntry.animation.name != "dog_wait") {
                        self._PetNode[ID].getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `dog_wait`, true);
                        self._Petclick[ID] = true;
                        self.PetName[ID] = "dog_wait";
                    }
                })
                // cc.log("播放声音 狗");
            }
        }
        else if (ID == 1) {
            if (this.PetName[ID] != "cat_touch") {
                UI_PlayMS.instance.playSound("pet_1");
                this._PetNode[ID].getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `cat_touch`, false);
                this.PetName[ID] = "cat_touch";
                this._PetNode[ID].getChildByName("Spine").getComponent(sp.Skeleton).setCompleteListener((trackEntry) => {
                    if (trackEntry.animation.name != "cat_wait") {
                        self._PetNode[ID].getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `cat_wait`, true);
                        self._Petclick[ID] = true;
                        self.PetName[ID] = "cat_wait";
                    }
                })
                // cc.log("播放声音 猫");
            }
        }
        else if (ID == 2) {
            if (this.PetName[ID] != "bird_touch") {
                UI_PlayMS.instance.playSound("pet_2");
                this._PetNode[ID].getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `bird_touch`, false);
                this.PetName[ID] = "bird_touch";
                this._PetNode[ID].getChildByName("Spine").getComponent(sp.Skeleton).setCompleteListener((trackEntry) => {
                    if (trackEntry.animation.name != "bird_wait") {
                        self._PetNode[ID].getChildByName("Spine").getComponent(sp.Skeleton).setAnimation(0, `bird_wait`, true);
                        self._Petclick[ID] = true;
                        self.PetName[ID] = "bird_wait";
                    }
                })
                // cc.log("播放声音 鹦鹉");
            }
        }
    }

    /** 充值宝石 */
    openRecharge_Gem() {
        if (VideoSwitch.instance.RechargeControl_Gem == false) // 打开充值
        {

        }
        else // 打开充值 视频奖励
        {
            if (GameData.instance.videoCount.CountGem >= GameData.instance.videoCount.CountMaxNum) {
                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("MaxvideoGem"));
            } else {
                this.OpenGamePrefab({ _name: "VideoRewardsPre", MainType: 0, Subtype: -1 });
            }
        }
    }


    /** 充值钞票 */
    openRecharge_Cash() {
        if (VideoSwitch.instance.RechargeControl_Cash == false) // 打开充值
        {

        }
        else // 打开充值 视频奖励
        {
            if (GameData.instance.videoCount.CountCash >= GameData.instance.videoCount.CountMaxNum) {
                UI_Manager.instance.AddFloatLabel(i18nMgr._getString("MaxvideoCash"));
            } else {

                this.OpenGamePrefab({ _name: "VideoRewardsPre", MainType: 1, Subtype: -1 });
            }
        }
    }

    /** 充值材料 */
    openRecharge_material() {
        if (VideoSwitch.instance.RechargeControl_material == false) // 打开充值
        {

        }
        else // 打开充值 视频奖励
        {
            this.OpenGamePrefab({ _name: "VideoRewardsPre", MainType: 2, Subtype: -1 });

        }

    }

    /** 充值 体力 */
    openRecharge_physical() {
        if (VideoSwitch.instance.RechargeControl_material == false) // 打开充值
        {
        }
        else // 打开充值 视频奖励
        {
            this.OpenGamePrefab({ _name: "VideoRewardsPre", MainType: 3, Subtype: -1 });
        }

    }
}
