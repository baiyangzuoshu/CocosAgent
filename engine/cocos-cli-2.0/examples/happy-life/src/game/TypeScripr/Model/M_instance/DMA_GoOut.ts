import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { RoomConfig } from "../M_config/RoomConfig";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";

/** 外出  */
export class DMA_GoOut {

    /** 实例化对象 */
    private static _New: DMA_GoOut;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMA_GoOut();
        }
        return this._New;
    }

    /** 已解锁物品 */
    UnlockedItem: {
        /** 稀有 */
        rare: Array<string>,
        /** 文具 */
        stationery: Array<string>
        /** 食品 */
        food: Array<string>
        /** 生活 */
        life: Array<string>
    } = {
            rare: [],
            stationery: [],
            food: [],
            life: []
        }

    /** 外出数据 */
    GoOut_DSata: {

        /** 外出车 -1未购买 0已购买 1使用中 */
        car: Array<number>,

        /** 外出出售物品 */
        sell: Array<{
            /** 物品标识ID */
            [propertys: string]: number,
        }>,

        /** 外出获得物品 */
        get: {
            /** 已装载数量 */
            Mounted: number,

            /** 容量  */
            capacity: number,

            /** 稀有 */
            rare: {
                /** 物品标识ID */
                [propertys: string]: number
            },

            /** 文具 食品 生活 */
            other: {
                /** 物品标识ID */
                [propertys: string]: number
            },
        }
    } = {
            car: [],
            sell: [],
            get: {
                Mounted: 0,
                capacity: 0,
                rare: {},
                other: {},
            }
        }

    /** 初始化 外出 */
    initGoOut() {

        this.GoOut_DSata = FuncCommon.getStorage("GoOut_DSata", this.GoOut_DSata);

        if (this.GoOut_DSata.sell.length == 0) {
            let len = RoomConfig.goOutCar_config.length;
            for (let index = 0; index < len; index++) {
                this.GoOut_DSata.car[index] = (index == 0 ? 1 : -1);
            }

            this.GoOut_DSata.sell = this.GenerateSellGoods();

            this.GoOut_DSata.get.Mounted = 0;
            this.GoOut_DSata.get.capacity = RoomConfig.goOutCar_config[0].capacity;
            this.GoOut_DSata.get.rare = {};
            this.GoOut_DSata.get.other = {};
            FuncCommon.setStorage("GoOut_DSata", this.GoOut_DSata);
        }
        cc.log(`%c 外出 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.GoOut_DSata);

        this.UnlockedGoods();
    }

    /**
     * 购买外出车辆
     * @param index  索引
     */
    BuyCar(index: number) {

        let len = RoomConfig.goOutCar_config.length;
        if (index >= len)
            return 1; // 超出

        let id = this.GoOut_DSata.car.indexOf(1);
        if (index == id)
            return 2; // 重复购买

        let cash = RoomConfig.goOutCar_config[index].Price;
        if (GameData.instance.MasterData.GameCash < cash)
            return 3;  // 钞票 不足

        if (GameData.instance.MasterData.MainRoomLevel < RoomConfig.goOutCar_config[index].unlock)
            return 4;  // 主房等级不足

        //扣除 钞票
        GameData.instance.setGameCash(0 - cash);

        if (index > id) // 高级车辆直接更换
        {
            this.GoOut_DSata.car[id] = 0;
            this.GoOut_DSata.car[index] = 1;
            this.GoOut_DSata.get.capacity = RoomConfig.goOutCar_config[index].capacity;
        }
        else  //  低级车辆需手动更换
        {
            this.GoOut_DSata.car[index] = 0;
        }

        FuncCommon.setStorage("GoOut_DSata", this.GoOut_DSata);
        return 0;  // OK
    }

    /** 更换外出车辆 */
    replaceCar(index: number) {

        if (this.GoOut_DSata.get.Mounted != 0)
            return 1;// 上次外出货物未卸载

        if (this.GoOut_DSata.car[index] == -1)
            return 2;//  未购买

        let id = this.GoOut_DSata.car.indexOf(1);
        this.GoOut_DSata.car[id] = 0;
        this.GoOut_DSata.car[index] = 1;
        this.GoOut_DSata.get.capacity = RoomConfig.goOutCar_config[index].capacity;

        FuncCommon.setStorage("GoOut_DSata", this.GoOut_DSata);
        return 0;  // OK
    }

    /** 生成外出携带物品 */
    GenerateSellGoods() {

        /** 打乱已解锁物品 */
        let itemArr: Array<string> = FuncCommon.Func_Array_shuffle(GameData.instance.unlockItem);

        let sell: Array<{
            /** 物品标识ID */
            [propertys: string]: number,
        }> = []

        for (let index = 0; index < 4; index++) {
            sell[index] = {};
            sell[index][itemArr[index]] = FuncCommon.GetRandNum(10, 15);
        }

        return sell;
    }

    /**
     * 刷新外出携带物品
     * @param type  0视频默认 1宝石
     */
    RefreshSellGoods(type: number = 0) {
        if (type == 1) {
            if (GameData.instance.MasterData.GameGem < 5)
                return 1; // 宝石不足

            //修改宝石
            GameData.instance.setGameGem(0 - 5);
        }

        this.GoOut_DSata.sell = this.GenerateSellGoods();
        FuncCommon.setStorage("GoOut_DSata", this.GoOut_DSata);
        return 0;  // OK
    }


    /** 生成事件类型 0文具 1食品 2生活 3稀有  4出售*/
    BuildEventType() {

        /** 事件配置 */
        let Type_config = [];

        if (GameData.instance.MasterData.MainRoomLevel >= 8) {
            Type_config = [0, 0, 3, 3, 4, 4, 4];
        }

        if (GameData.instance.MasterData.MainRoomLevel >= 14) {
            Type_config = [0, 0, 1, 1, 3, 3, 3, 4, 4, 4];
        }

        if (GameData.instance.MasterData.MainRoomLevel >= 20) {
            Type_config = [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 4];
        }

        let lastEvent: any = null;
        let blankNumber: number = 0;

        let GetEventList = function (eventArray: Array<any>, eventNum: number) {
            lastEvent = null;
            blankNumber = 0;

            let eventList: Array<number> = [];
            for (let i = 0; i < eventNum; i++) {
                eventList.push(createEvent(eventArray));
            }
            eventList[eventNum - 1] = -1;
            eventList[0] = -1;

            return eventList;
        }

        let createEvent = function (eventArray: Array<any>) {
            let tempArray: Array<number> = [];
            for (let i = 0; i < eventArray.length; i++) {
                if (eventArray[i] !== lastEvent) {
                    tempArray.push(eventArray[i]);
                }
            }

            let random = Math.random() * 100;
            if (random <= 50) {
                return SelectEvent(tempArray);
            }
            else {
                blankNumber++;
            }

            if (blankNumber === 2) {
                return SelectEvent(tempArray);
            }

            return -1;
        }

        let SelectEvent = function (tempArray: Array<any>) {
            let index = Math.floor(Math.random() * 100) % tempArray.length;
            lastEvent = tempArray[index];
            blankNumber = 0;
            return lastEvent;
        }

        let Event: Array<number> = GetEventList(Type_config, 14);

        cc.log("事件类型", Event);
        return Event;
    }


    /** 已解锁 物品 */
    UnlockedGoods() {
        let Object1 = GameData.instance.stall_sortItem["stationery"];
        let Object2 = GameData.instance.stall_sortItem["food"];
        let Object3 = GameData.instance.stall_sortItem["life"];
        let Object4 = GameData.instance.sortItem["rare"];

        for (let index = 0; index < Object1.length; index++) {
            let key = Object1[index];
            if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[key].unlock && this.UnlockedItem.stationery.indexOf(key) == -1) {
                this.UnlockedItem.stationery.push(key)
            }
        }

        for (let index = 0; index < Object2.length; index++) {
            let key = Object2[index];
            if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[key].unlock && this.UnlockedItem.food.indexOf(key) == -1) {
                this.UnlockedItem.food.push(key)
            }
        }

        for (let index = 0; index < Object3.length; index++) {
            let key = Object3[index];
            if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[key].unlock && this.UnlockedItem.life.indexOf(key) == -1) {
                this.UnlockedItem.life.push(key)
            }
        }

        for (let index = 0; index < Object4.length; index++) {
            let key = Object4[index];
            if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[key].unlock && this.UnlockedItem.rare.indexOf(key) == -1) {
                this.UnlockedItem.rare.push(key)
            }
        }
        cc.log(`%c 已解锁 外出及小卖部 物品`, 'font-size : 12px ; color : #8FDC67 ;', this.UnlockedItem);
    }


    /**
   * 刷新外出 生成外出( 购入,卖出) 物品
   * @param Type  0文具 1食品 2生活 3稀有 4出售
   */
    createGoOutBuyGoods(Type: number) {
        let order: {
            data: Array<{ [propertys: string]: number, }>,
            profit: number
        } = {
            data: [],
            profit: 0,
        }


        if (Type == 4) {

            let id = this.GoOut_DSata.car.indexOf(1);
            let Income = RoomConfig.goOutCar_config[id].Income;

            let arr = FuncCommon.Func_Array_shuffle(this.GoOut_DSata.sell);
            let Num = FuncCommon.GetRandNum(2, 4);
            for (let index = 0; index < Num; index++) {
                order.data[index] = {};
                let num_ = FuncCommon.GetRandNum(2, 4);
                for (const key in arr[index]) {
                    order.data[index][key] = num_;
                    // cc.log(GameData.instance.foodPrice[key]);
                    order.profit += GameData.instance.foodPrice[key] * num_ * (1 + Income);
                }
            }
            return order;
        } else {

            let arr = [];
            if (Type == 0) {
                arr = FuncCommon.Func_Array_shuffle(this.UnlockedItem.stationery);
            } else if (Type == 1) {
                arr = FuncCommon.Func_Array_shuffle(this.UnlockedItem.food);
            } else if (Type == 2) {
                arr = FuncCommon.Func_Array_shuffle(this.UnlockedItem.life);
            } else if (Type == 3) {
                arr = FuncCommon.Func_Array_shuffle(this.UnlockedItem.rare);
            }
            for (let index = 0; index < 4; index++) {
                order.data[index] = {};
                let num_ = FuncCommon.GetRandNum(3, 8);

                if (Type == 3) // 3稀有
                {
                    num_ = 1;
                }

                order.data[index][arr[index]] = num_;
                order.profit += BasicsConfig.Item_config[arr[index]].seedPrice * num_;
            }
            return order;
        }
    }


    /**
     * 交易 物品
     * @param Data  数据
     * @param Type 0文具 1食品 2生活 3稀有 4出售
     * @param multiples 倍数 默认1
     */
    SaleOrPurchase(Data: any, Type: number, multiples: number = 1) {

        if (Type == 4) {
            let len = Data.data.length
            for (let index = 0; index < len; index++) {
                for (const key in Data.data[index]) {
                    let Num = DMA_StorageRoom.instance.ViewItemNumber(key);
                    if (Data.data[index][key] > Num)
                        return 2; // 物品数量不足 交易失败
                }
            }

            for (let index = 0; index < len; index++) {
                for (const key in Data.data[index]) {
                    DMA_StorageRoom.instance.ModifyNum(key, 0 - Data.data[index][key]);
                }
            }

            //修改 钞票
            GameData.instance.setGameCash(Data.profit * multiples);

            // 成就进度
            DMC_Achievement.instance.progressAddAchievement("sell", 1);

            return 0;

        } else {
            let Num = this.GoOut_DSata.get.capacity - this.GoOut_DSata.get.Mounted;

            let count = 0;
            let len = Data.data.length
            for (let index = 0; index < len; index++) {
                for (const key in Data.data[index]) {
                    count += Data.data[index][key];
                }
            }

            if (count > Num) {
                return 1; // 容量不足
            }

            if (GameData.instance.MasterData.GameCash < Data.profit)
                return 3; // 钞票不足

            for (let index = 0; index < len; index++) {

                if (Type == 3) {
                    for (const key in Data.data[index]) {
                        if (this.GoOut_DSata.get.rare.hasOwnProperty(key) == true) // 存在
                        {
                            this.GoOut_DSata.get.rare[key] += Data.data[index][key]
                        } else {
                            this.GoOut_DSata.get.rare[key] = Data.data[index][key]
                        }
                    }
                    // 成就进度
                    DMC_Achievement.instance.progressAddAchievement("buy", 1);

                } else {
                    for (const key in Data.data[index]) {
                        if (this.GoOut_DSata.get.other.hasOwnProperty(key) == true) // 存在
                        {
                            this.GoOut_DSata.get.other[key] += Data.data[index][key]
                        } else {
                            this.GoOut_DSata.get.other[key] = Data.data[index][key]
                        }
                    }

                    // 成就进度
                    DMC_Achievement.instance.progressAddAchievement("purchase", 1);
                }
            }

            this.GoOut_DSata.get.Mounted += count;


            //修改 钞票
            GameData.instance.setGameCash(0 - Data.profit);

            FuncCommon.setStorage("GoOut_DSata", this.GoOut_DSata);

            return 0;

        }

    }

    /**
     * 卸载物品
     * @param offHand 是否立即卸载
     * @param multiples 1默认 2视频
     * @returns 
     */
    uninstallItem(offHand: boolean, multiples: number = 1) {
        let Num = DMA_StorageRoom.instance.ViewResidualCapacity();

        let count = 0;

        if (offHand == false)  // 先判断是否可以观看视频
        {
            // 判断稀有物品数量
            if (JSON.stringify(DMA_GoOut.instance.GoOut_DSata.get.rare) != "{}") {

                for (const key in DMA_GoOut.instance.GoOut_DSata.get.rare) {
                    count += DMA_GoOut.instance.GoOut_DSata.get.rare[key];
                }

                if (Num < (count * multiples)) {
                    return 1; // 仓库容量不足
                } 

            }

            return 2; // 可以观看视频


        }
        else // 是的立即收获
        {
            // 判断稀有物品数量
            if (JSON.stringify(DMA_GoOut.instance.GoOut_DSata.get.rare) != "{}") {

                for (const key in DMA_GoOut.instance.GoOut_DSata.get.rare) {
                    count += DMA_GoOut.instance.GoOut_DSata.get.rare[key];
                }

                if (Num < (count * multiples)) {
                    return 1; // 仓库容量不足
                }

                for (const key in DMA_GoOut.instance.GoOut_DSata.get.rare) {
                    DMA_StorageRoom.instance.ModifyNum(key, DMA_GoOut.instance.GoOut_DSata.get.rare[key] * multiples);
                    delete DMA_GoOut.instance.GoOut_DSata.get.rare[key];
                }
            }

            // 判断其他物品数量
            if (JSON.stringify(DMA_GoOut.instance.GoOut_DSata.get.other) != "{}") {
                for (const key in DMA_GoOut.instance.GoOut_DSata.get.other) {
                    DMA_StorageRoom.instance.ModifyNum(key, DMA_GoOut.instance.GoOut_DSata.get.other[key] * multiples);
                    delete DMA_GoOut.instance.GoOut_DSata.get.other[key];
                }
            }

            DMA_GoOut.instance.GoOut_DSata.get.rare = {};
            DMA_GoOut.instance.GoOut_DSata.get.other = {};
            DMA_GoOut.instance.GoOut_DSata.get.Mounted = 0;

            FuncCommon.setStorage("GoOut_DSata", this.GoOut_DSata);
            return 0; // OK
        }


    }


}
