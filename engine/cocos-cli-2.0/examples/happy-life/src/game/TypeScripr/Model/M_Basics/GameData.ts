import { gameContext } from '@cocos/runtime/web'
/****************************************************************************************************************************************************************************************************************************
********************************************************** 全局变量   *********************************************************************************************************************************************************
****************************************************************************************************************************************************************************************************************************/

import { UI_Events } from "../../View/currency/UI_Events";
import { AuxiliaryConfig } from "../M_config/AuxiliaryConfig";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { DMA_Canteen } from "../M_instance/DMA_Canteen";
import { DMA_DeliverGoods } from "../M_instance/DMA_DeliverGoods";
import { DMA_FreightStation } from "../M_instance/DMA_FreightStation";
import { DMA_GoOut } from "../M_instance/DMA_GoOut";
import { DMA_KitchenRoom } from "../M_instance/DMA_KitchenRoom";
import { DMA_MessHallStation } from "../M_instance/DMA_MessHallStation";
import { DMA_RarbageStation } from "../M_instance/DMA_RarbageStation";
import { DMA_StorageRoom } from "../M_instance/DMA_StorageRoom";
import { DMB_Farm } from "../M_instance/DMB_Farm";
import { DMB_Farming } from "../M_instance/DMB_Farming";
import { DMB_Fish } from "../M_instance/DMB_Fish";
import { DMB_Flowers } from "../M_instance/DMB_Flowers";
import { DMB_Orchard } from "../M_instance/DMB_Orchard";
import { DMC_Achievement } from "../M_instance/DMC_Achievement";
import { DMC_Task } from "../M_instance/DMC_Task";
import { DMD_7DaySignIn } from "../M_instance/DMD_7DaySignIn";
import { DME_Decoration } from "../M_instance/DME_Decoration";
import { DME_Pet } from "../M_instance/DME_Pet";
import { DME_Theme } from "../M_instance/DME_Theme";
import GameSDK from "../network/GameSDK";
import { FuncCommon } from "./CommonFun";




const subscribeGame = (type: string, fn: () => void, owner: any) => {
    if (gameContext) gameContext.on(cc.game, type, fn, owner)
    else cc.game.on(type, fn, owner)
}
subscribeGame(cc.game.EVENT_HIDE, function () {
    cc.log("游戏进入后台");
}, this);

subscribeGame(cc.game.EVENT_SHOW, function () {
    cc.log("游戏进入前台");
    GameSDK.FcunServerTimeTsOc();
    GameData.instance.initTimeData();

    DMD_7DaySignIn.instance.init7DaySignIn();
    DMC_Task.instance.initTaskEveryDay();

    UI_Events.instance.emitEvents("CashGem_HongDianTips");
    if (DMD_7DaySignIn.instance.SignIn7Data.eject == true && GameData.instance.IsGuidePattern == false) {// 新的一天自动打开签到
        UI_Events.instance.emitEvents("SignIn7_HongDianTips");
        DMD_7DaySignIn.instance.SignIn7Data.eject = false;
        UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "QianDaoPre", MainType: -1, Subtype: -1 });
    }

}, this);


/** 全局变量 */
export class GameData {

    private static _instance: GameData;
    public static get instance() {
        if (null == this._instance) {
            this._instance = new GameData();
        }
        return this._instance;
    }

    /** ↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓  游戏 常量 */

    /** 物品及菜品 基础 价格系数 👌🏻🙆🏻‍♂️👌🏻*/
    readonly basePrice_Item: number = 1.3;

    /** 食堂 出售 价格系数 👌🏻🙆🏻‍♂️👌🏻*/
    readonly basePrice_CanTing: number = 2;

    /** 仓库 出售 价格系数 */
    readonly basePrice_CangKu: number = 1;

    /** 货运站 出售 价格系数 👌🏻🙆🏻‍♂️👌🏻*/
    readonly basePrice_FreightStation: number = 6;

    /** 物流中心 单个出售 价格系数 👌🏻🙆🏻‍♂️👌🏻*/
    readonly basePrice_deliverGoods1: number = 3;

    /** 物流中心 总的出售 价格系数 👌🏻🙆🏻‍♂️👌🏻*/
    readonly basePrice_deliverGoods2: number = 2;

    /** 小卖部 出售 价格系数 👌🏻🙆🏻‍♂️👌🏻 */
    readonly basePrice_Canteen: number = 2;

    /** 主线 支线 任务 钞票奖励系数 👌🏻🙆🏻‍♂️👌🏻 */
    readonly basePrice_Task: number = 2;

    /** ↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑↑  游戏 常量 */

    /** 游戏APK版本号 */
    APKVersion: number = 0;

    /** 服务器时间  */
    TimeServer: number = 0;

    /** 点击间隔时间  */
    ClickTimeMax: number = 0.3;

    /** 点击时间计数  */
    ClickTimeCount: number = 1;

    /** 游戏时间数据 */
    TimeData = {

        /** 上次登录时间 */
        Lastlogin: 0,

        /** 每天时长  */
        EveryDay: 0,

        /** 游戏累计  */
        GameCumulative: 0,

    };

    /** 观看视频累计 */
    videoCount = {

        /** 累计 观看视频次数 */
        Count: 0,

        /** 每天 观看视频获取钞票次数 */
        CountCash: 0,

        /** 每天 观看视频获取宝石次数 */
        CountGem: 0,

        /** 每天 观看视频最大次数 */
        CountMaxNum: 30,

    };

    /** 是否为引导模式 */
    IsGuidePattern: boolean = false;


    /** 用户ID */
    GameUserID: string = "1";

    /** 基础数据 */
    MasterData = {

        /** 多语言参数 0简体中文  */
        language: 0,

        /** 首次登录  0首次登陆 */
        FirstSignIn: 0,

        /** 音乐状态   */
        MusicState: true,

        /** 音效状态   */
        SoundState: true,

        /** 钞票 */
        GameCash: 30000000,

        /** 宝石   */
        GameGem: 50000,

        /** 厨房 等级 */
        KitchenRoomLevel: 0,

        /** 主房 等级 */
        MainRoomLevel: 0,

        /** 库房 等级 */
        StorageRoomLevel: 0,

        /** 货运站 等级 */
        FreightStationLevel: 0,

        /** 食堂 等级 */
        messHallStationLevel: -1,

        /** 小卖部 等级 */
        CanteenLevel: -1,

        /** 垃圾站 等级 */
        rarbageStationLevel: -1,

        /** 物流中心 等级 */
        deliverGoodsLevel: -1,

        /** 公交站 等级 */
        transitStationLevel: -1,

    };

    /** 体力 */
    Energy: {
        /** 剩余体力 */
        Existing: number,
        /** 最大体力 */
        MaxVal: number,
        /** 恢复周期 */
        Cycle: number,
        /** 上次刷新时间 */
        LastTime: number
    } = {
            Existing: 30,
            MaxVal: 30,
            Cycle: 30,
            LastTime: 0,
        };

    /** 外出购货回来 */
    BackFromShopping: boolean = false;

    /** 所有物品 分类 */
    sortItem: { [propertys: string]: Array<string> } = {};

    /** 厨房物品 分类 */
    kitchen_sortItem: { [propertys: string]: Array<string> } = {};

    /** 小卖部物品 分类 */
    stall_sortItem: { [propertys: string]: Array<string> } = {};

    /** 食堂物品 分类 */
    dishes_sortItem: Array<Array<string>> = [];

    /** 所有物品价格 */
    foodPrice: { [propertys: string]: number } = {};

    /** 所有食堂菜品价格 */
    dishesPrice: { [propertys: string]: number } = {};

    /** 已解锁物品 */
    unlockItem: Array<string> = [];

    /** 初始化游戏数据 */
    init(): void {

        GameSDK.FcunServerTimeTsOc();

        this.GameUserID = FuncCommon.getStorage("GameUserID", this.GameUserID);
        if (this.GameUserID == "1") {
            this.GameUserID = FuncCommon.randomString(12);
            if (cc.sys.os === cc.sys.OS_ANDROID) {
                this.GameUserID = "AND-" + this.GameUserID;
            } else if (cc.sys.os === cc.sys.OS_IOS) {
                this.GameUserID = "IOS-" + this.GameUserID;
            }
            FuncCommon.setStorage("GameUserID", this.GameUserID);
        }
        cc.log("用户ID", this.GameUserID);


        GameData.instance.BackFromShopping = false;

        this.MasterData = FuncCommon.getStorage("MasterData", this.MasterData);
        cc.log(`%c 游戏基础数据`, 'font-size : 12px ; color : #FF0F00 ;', this.MasterData);

        this.Energy = FuncCommon.getStorage("Energy", this.Energy);
        cc.log(`%c 体力 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Energy);

        this.initSortItem();
        this.PriceGenerator();
        this.UnlockedItems();

        DMA_KitchenRoom.instance.initKitchenRoom();
        DMA_StorageRoom.instance.initStorageRoom();
        DMA_Canteen.instance.initCanteen();
        DMA_FreightStation.instance.initFreightStation();
        DMA_DeliverGoods.instance.initDeliverGoods();

        DMB_Farming.instance.initFarming();
        DMB_Flowers.instance.initFlowers();
        DMB_Orchard.instance.initOrchard();
        DMB_Farm.instance.initFarm();
        DMB_Fish.instance.initFish();
        DMD_7DaySignIn.instance.init7DaySignIn();
        DMC_Achievement.instance.initAchievement();
        DME_Decoration.instance.initDecoration();
        DME_Theme.instance.initTheme();
        DMA_MessHallStation.instance.initMessHallStation();
        DMA_RarbageStation.instance.initRarbageStation();
        DMA_GoOut.instance.initGoOut();

        AuxiliaryConfig.initTaskThread();

        DMC_Task.instance.initTaskEveryDay();
        DMC_Task.instance.initTaskBranchLine();
        DMC_Task.instance.initTaskThread();

        DME_Pet.instance.initPet();

        this.initTimeData()



    }


    /** 时间线处理 */
    initTimeData() {

        UI_Events.instance.emitEvents("closeTimer");

        this.videoCount = FuncCommon.getStorage("videoCount", this.videoCount);
        cc.log(`%c 观看视频 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.videoCount);


        this.TimeData = FuncCommon.getStorage("TimeData", this.TimeData);
        if (FuncCommon.isSameDay(this.TimeData.Lastlogin, this.TimeServer) == false)  // 新的一天
        {
            this.TimeData.EveryDay = 0;

            this.videoCount.CountGem = 0;
            this.videoCount.CountCash = 0;
            this.videoCount.CountMaxNum = 30;
            FuncCommon.setStorage("videoCount", this.videoCount);
        }

        this.TimeData.Lastlogin = this.TimeServer;
        FuncCommon.setStorage("TimeData", this.TimeData);

        // 1分钟执行一次
        let Timer = setInterval(function () {
            cc.log("1分钟执行一次")
            GameData.instance.TimeData.EveryDay += 60000;
            GameData.instance.TimeData.GameCumulative += 60000;
            FuncCommon.setStorage("TimeData", GameData.instance.TimeData);
            if (GameData.instance.TimeData.EveryDay < 2400000) {
                // 每日任务 进度
                DMC_Task.instance.addTaskEveryDay("time", 1);
            }
        }, 60000);

        let closeTimer = function () {
            clearInterval(Timer);
            cc.log("关闭定时器");
        }
        gameContext?.defer(() => clearInterval(Timer));
        UI_Events.instance.onEvents("closeTimer", closeTimer, this);

        cc.log(`%c 游戏时间 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.TimeData);
    }


    /**
     * 纪录视频次数
     * @param Type Cash 钞票 Gem 宝石
     */
    RecordVideoSrequency(Type: string) {
        if (Type == "Cash") {
            this.videoCount.CountCash++;
        } else if (Type == "Gem") {
            this.videoCount.CountGem++;
        }
        FuncCommon.setStorage("videoCount", this.videoCount);
    }

    /** 初始化物品 */
    initSortItem(): void {
        for (const key in BasicsConfig.Item_config) {
            let Type = BasicsConfig.Item_config[key].Type;
            if (this.sortItem.hasOwnProperty(Type) == false) {
                this.sortItem[Type] = [];
            }
            if (this.sortItem[Type].indexOf(key) == -1) {
                this.sortItem[Type].push(key)
            }
        }
        cc.log(`%c 物品 分类`, ' font-size : 10px ; color : #8FDC67 ;', this.sortItem);

        let item = this.sortItem["stall"];
        let len1 = item.length;
        for (let index = 0; index < len1; index++) {
            let key = item[index];
            let Type = BasicsConfig.Item_config[key].TypeSub;
            if (this.stall_sortItem.hasOwnProperty(Type) == false) {
                this.stall_sortItem[Type] = [];
            }
            if (this.stall_sortItem[Type].indexOf(key) == -1) {
                this.stall_sortItem[Type].push(key)
            }
        }
        cc.log(`%c 小卖部物品 分类`, 'font-size : 12px ; color : #8FDC67 ;', this.stall_sortItem);


        let food = this.sortItem["kitchen"];
        let len2 = food.length;
        for (let index = 0; index < len2; index++) {
            let key = food[index];
            let Type = BasicsConfig.Item_config[key].TypeSub;
            if (this.kitchen_sortItem.hasOwnProperty(Type) == false) {
                this.kitchen_sortItem[Type] = [];
            }
            if (this.kitchen_sortItem[Type].indexOf(key) == -1) {
                this.kitchen_sortItem[Type].push(key)
            }
        }
        cc.log(`%c 厨房物品 分类`, 'font-size : 12px ; color : #8FDC67 ;', this.kitchen_sortItem);

        this.dishes_sortItem = [[], [], [], []];
        for (const key in BasicsConfig.dishes_config) {
            let Type = BasicsConfig.dishes_config[key].Type;
            this.dishes_sortItem[Type].push(key);
        }
        cc.log(`%c 食堂物品 分类`, 'font-size : 12px ; color : #8FDC67 ;', this.dishes_sortItem);
    }

    /** 价格生成器 */
    PriceGenerator(): void {

        let getPrice = function (key1) {
            let material = BasicsConfig.Item_config[key1].material;
            let price = 0;
            for (const key2 in material) {
                if (BasicsConfig.Item_config.hasOwnProperty(key2)) {
                    if (BasicsConfig.Item_config[key2].hasOwnProperty('Price')) // 存在
                    {
                        price += BasicsConfig.Item_config[key2].Price * material[key2];
                        continue;
                    }
                    else // 不存在 
                    {
                        price += getPrice(key2) * material[key2];
                    }
                } else {
                    cc.log(`厨房加工 ${key1} => 材料 ${key2} 不存在`)
                }
            }
            return price;
        }

        for (const key in BasicsConfig.Item_config) {
            if (BasicsConfig.Item_config[key].hasOwnProperty('Price')) // 存在
            {
                this.foodPrice[key] = BasicsConfig.Item_config[key].Price;
            }
            else // 不存在 
            {
                this.foodPrice[key] = getPrice(key) * this.basePrice_Item;
            }
        }
        cc.log(`%c 物品 价格`, 'font-size : 12px ; color : #8FDC67 ;', this.foodPrice, Object.keys(this.foodPrice).length);

        for (const key1 in BasicsConfig.dishes_config) {
            let material = BasicsConfig.dishes_config[key1].material;
            let price = 0;
            for (const key2 in material) {
                if (this.foodPrice.hasOwnProperty(key2)) // 存在
                {
                    price += this.foodPrice[key2] * material[key2];
                }
                else // 不存在 
                {
                    cc.log(`食堂加工 ${key1} => 材料 ${key2} 不存在`);
                }
            }
            this.dishesPrice[key1] = price * this.basePrice_Item;
        }
        cc.log(`%c 食堂菜品 价格`, 'font-size : 12px ; color : #8FDC67 ;', this.dishesPrice, Object.keys(this.dishesPrice).length);
    }

    /**  已解锁 基础物品 */
    UnlockedItems() {
        for (const key in BasicsConfig.Item_config) {
            if (BasicsConfig.Item_config[key].Type != "stall" && BasicsConfig.Item_config[key].Type != "rare" && BasicsConfig.Item_config[key].Type != "material" && this.MasterData.MainRoomLevel >= BasicsConfig.Item_config[key].unlock) {
                if (this.unlockItem.indexOf(key) == -1) {
                    this.unlockItem.push(key)
                }
            }
        }
        // cc.log(`%c 已解锁基础物品(订单需要 )`, 'font-size : 12px ; color : #8FDC67 ;', this.unlockItem);
    }

    /**
    * 设置语言
    * @param val 
    * @param state 是否立即储存 true是 false否
    */
    setLanguage(val: number): void {
        this.MasterData.language = val;
        FuncCommon.setStorage("MasterData", this.MasterData);
    }

    /**
    * 设置首次登录 状态 
    * @param state 是否立即储存 true是 false否
    */
    setFirstSignIn(): void {
        this.MasterData.FirstSignIn++;
        FuncCommon.setStorage("MasterData", this.MasterData);
    }

    /**
    * 修改钞票
    * @param val 加 或 减
    * @param state 是否立即储存 true是 false否
    */
    setGameCash(val: number, state: boolean = true): void {
        this.MasterData.GameCash = this.MasterData.GameCash + val;
        if (this.MasterData.GameCash < 0) {
            this.MasterData.GameCash = 0;
        }
        if (state == true) {
            FuncCommon.setStorage("MasterData", this.MasterData);
        }
        UI_Events.instance.emitEvents("RefreshCashGem");
        UI_Events.instance.emitEvents("GoOutRefreshCashGem");


    }

    /**
    * 修改宝石
    * @param val 加 或 减
    * @param state 是否立即储存 true是 false否
    */
    setGameGem(val: number, state: boolean = true): void {
        this.MasterData.GameGem = this.MasterData.GameGem + val;
        if (this.MasterData.GameGem < 0) {
            this.MasterData.GameGem = 0;
        }
        if (state == true) {
            FuncCommon.setStorage("MasterData", this.MasterData);
        }
        UI_Events.instance.emitEvents("RefreshCashGem");
        UI_Events.instance.emitEvents("GoOutRefreshCashGem");

        if (val < 0) {
            // 每日任务 进度
            DMC_Task.instance.addTaskEveryDay("gem", Math.abs(val));
        }
    }

}
