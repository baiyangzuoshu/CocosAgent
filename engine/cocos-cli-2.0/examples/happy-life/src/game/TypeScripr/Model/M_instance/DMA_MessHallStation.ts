import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";
import { DMC_Task } from "./DMC_Task";

/** 食堂  */
export class DMA_MessHallStation {

    /** 实例化对象 */
    private static _New: DMA_MessHallStation;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMA_MessHallStation();
        }
        return this._New;
    }

    /** 食堂桌椅数据 -1未购买 0已购买 1使用中 */
    TablesChairs_Data: Array<number> = [];

    /** 食堂加工数据 */
    messHall_machiningData: {

        /** 加工位拥有 数量 */
        ownNum: number,

        /** 累计收益 */
        profit: number,

        data: Array<{

            /** 产出 物品 id  */
            id: string,

            /** 产出 物品  数量*/
            NUm: number,

            /** 结束时间  */
            endTime: Array<number>,

            /** 成熟周期 单位秒 */
            cycle: Array<number>,

        }>
    } = {
            ownNum: 0,
            data: [],
            profit: 0
        }

    /** 食堂菜品 库存数据 */
    messHall_itemsNum: {
        /** 物品标识ID */
        [propertys: string]: number,
    } = {}


    /** 初始化 食堂 */
    initMessHallStation() {
        let len = RoomConfig.messHallStationTable_config.length;
        for (let index = 0; index < len; index++) {
            this.TablesChairs_Data[index] = (index == 0 ? 1 : -1);
        }
        this.TablesChairs_Data = FuncCommon.getStorage("TablesChairs_Data", this.TablesChairs_Data);
        cc.log(`%c 食堂桌椅 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.TablesChairs_Data);

        this.messHall_machiningData.ownNum = 3;
        this.messHall_machiningData.profit = 0;
        for (let index = 0; index < 3; index++) {
            this.messHall_machiningData.data = [];
        }
        this.messHall_machiningData = FuncCommon.getStorage("messHall_machiningData", this.messHall_machiningData);
        cc.log(`%c 食堂加工 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.messHall_machiningData);


        for (const key in BasicsConfig.dishes_config) {
            if (this.messHall_itemsNum.hasOwnProperty(key) == false) {
                this.messHall_itemsNum[key] = 0;
            }
        }
        this.messHall_itemsNum = FuncCommon.getStorage("messHall_itemsNum", this.messHall_itemsNum);
        cc.log(`%c 食堂菜品 库存 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.messHall_itemsNum);

    }

    /**
     * 购买 桌椅
     * @param index 位置ID
     */
    BuyTablesChairs(index: number) {

        if (GameData.instance.MasterData.messHallStationLevel == -1)
            return 4; //未购买食堂

        let UpPrice = RoomConfig.messHallStationTable_config[index].Price;
        let unlockLevel = RoomConfig.messHallStationTable_config[index].unlock;

        if (unlockLevel > GameData.instance.MasterData.MainRoomLevel)
            return 1;  // 主房等级不足

        if (RoomConfig.messHallStationTable_config[index].PriceType == 0) {
            if (GameData.instance.MasterData.GameCash < UpPrice)
                return 2;  // 钞票 不足

            //扣除 钞票
            GameData.instance.setGameCash(0 - UpPrice);

        } else {
            if (GameData.instance.MasterData.GameGem < UpPrice)
                return 3;  //  宝石不足

            //扣除 宝石
            GameData.instance.setGameGem(0 - UpPrice);
        }


        let ID: number = this.TablesChairs_Data.indexOf(1);
        if (ID != -1) {
            this.TablesChairs_Data[ID] = 0;
        }

        this.TablesChairs_Data[index] = 1;


        FuncCommon.setStorage("TablesChairs_Data", this.TablesChairs_Data);
        return 0;  // OK

    }

    /**
    * 使用 桌椅
    * @param index 位置ID
    */
    useTablesChairs(index: number) {

        let ID: number = this.TablesChairs_Data.indexOf(1);
        if (ID != -1) {
            this.TablesChairs_Data[ID] = 0;
        }

        this.TablesChairs_Data[index] = 1;

        FuncCommon.setStorage("TablesChairs_Data", this.TablesChairs_Data);
        return 0;  // OK

    }


    /** 购买-升级食堂 */
    UpMessHall() {
        if (GameData.instance.MasterData.transitStationLevel == -1)
            return 5; // 需先建造公交站

        let level = GameData.instance.MasterData.messHallStationLevel + 1;
        let Maxlevel = RoomConfig.messHallStation_config.length;
        if (level >= Maxlevel)
            return 1;  // 等级 已满


        if (GameData.instance.MasterData.MainRoomLevel < RoomConfig.messHallStation_config[level].unlock)
            return 2;  // 主房等级不足

        /** 升级价格 */
        let cash = RoomConfig.messHallStation_config[level].Price;
        if (GameData.instance.MasterData.GameCash < cash)
            return 3; // 钞票不足

        let material = RoomConfig.messHallStation_config[level].material;
        for (const key in material) {
            if (material[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
                return 4;  // 材料 不足
            }
        }

        //扣除 材料
        for (const key in material) {
            DMA_StorageRoom.instance.ModifyNum(key, 0 - material[key]);
        }

        //扣除 钞票
        GameData.instance.setGameCash(0 - cash);


        GameData.instance.MasterData.messHallStationLevel += 1;
        FuncCommon.setStorage("MasterData", GameData.instance.MasterData);


        /** 主线任务 进度 */
        DMC_Task.instance.addTaskThread("messHallStation");


        GameSDK.postEvent2("goodsstation_level", GameData.instance.MasterData.messHallStationLevel + 1);

        return 0; // OK
    }

    /** 购买加工位 */
    BuyMachining(index: number,) {

        if (index >= 10)
            return 1; // 位置超出

        if (index != this.messHall_machiningData.ownNum)
            return 2; // 请按顺序购买

        let gem = RoomConfig.messHallStation_PosUnlock_config[index];
        if (GameData.instance.MasterData.GameGem < gem)
            return 3; // 宝石不足

        // 修改 宝石
        GameData.instance.setGameGem(0 - gem);

        this.messHall_machiningData.ownNum += 1;
        FuncCommon.setStorage("messHall_machiningData", this.messHall_machiningData);
        return 0;  //OK
    }

    /**
     * 开始加工
     * @param itemID  物品ID
     */
    StartMachining(itemID: string): 0 | 1 | 2 {

        let len1 = this.messHall_machiningData.ownNum;
        let len2 = this.messHall_machiningData.data.length;

        /** 加工所需原材料 */
        let material = BasicsConfig.dishes_config[itemID].material;
        let cycle = RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel].Cycle;

        if (len2 == 0) {
            for (const key in material) {
                if (material[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
                    return 1;  // 材料 不足
                }
            }
            /** 扣除材料 */
            for (const key in material) {
                DMA_StorageRoom.instance.ModifyNum(key, 0 - material[key]);
            }

            let endTime = GameData.instance.TimeServer + (cycle * 1000);
            this.messHall_machiningData.data.push({
                id: itemID,
                NUm: 3,
                endTime: [endTime],
                cycle: [cycle],
            })

            FuncCommon.setStorage("messHall_machiningData", this.messHall_machiningData);

            // 支线任务 进度
            DMC_Task.instance.addTaskBranchLine("messHall", 1);

            // 成就进度
            DMC_Achievement.instance.progressAddAchievement("messHall", 1);

            return 0;  //OK
        } else {

            // 遍历 查找是否存在正在加工
            for (let index = 0; index < len2; index++) {
                if (this.messHall_machiningData.data[index].id == itemID) {

                    for (const key in material) {
                        if (material[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
                            return 1;  // 材料 不足
                        }
                    }
                    /** 扣除材料 */
                    for (const key in material) {
                        DMA_StorageRoom.instance.ModifyNum(key, 0 - material[key]);
                    }

                    let len3 = this.messHall_machiningData.data[index].endTime.length;
                    let endTime = this.messHall_machiningData.data[index].endTime[len3 - 1] + (cycle * 1000);
                    this.messHall_machiningData.data[index].NUm = 3;
                    this.messHall_machiningData.data[index].cycle.push(cycle);
                    this.messHall_machiningData.data[index].endTime.push(endTime);

                    FuncCommon.setStorage("messHall_machiningData", this.messHall_machiningData);

                    // 支线任务 进度
                    DMC_Task.instance.addTaskBranchLine("messHall", 1);

                    // 成就进度
                    DMC_Achievement.instance.progressAddAchievement("messHall", 1);

                    return 0;  //OK
                }
            }

            if (len1 == len2 || len2 == 10)
                return 2;// 无位置


            for (const key in material) {
                if (material[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
                    return 1;  // 材料 不足
                }
            }
            /** 扣除材料 */
            for (const key in material) {
                DMA_StorageRoom.instance.ModifyNum(key, 0 - material[key]);
            }

            let endTime = GameData.instance.TimeServer + (cycle * 1000);
            this.messHall_machiningData.data.push({
                id: itemID,
                NUm: 3,
                endTime: [endTime],
                cycle: [cycle],
            })

            FuncCommon.setStorage("messHall_machiningData", this.messHall_machiningData);

            // 支线任务 进度
            DMC_Task.instance.addTaskBranchLine("messHall", 1);

            // 成就进度
            DMC_Achievement.instance.progressAddAchievement("messHall", 1);

            return 0;  //OK

        }

    }


    /**
     * 加速 完成
     * @param index 位置
     * @param Type 0默认 1宝石
     */
    quickenMachining(index: number, Type: number,) {
        let gem = this.messHall_machiningData.data[index].endTime.length;

        if (Type == 1) {
            if (GameData.instance.MasterData.GameGem < gem)
                return 1; // 宝石不足

            // 修改宝石
            GameData.instance.setGameGem(0 - gem);

            for (let TT = gem - 1; TT >= 0; TT--) {
                this.messHall_itemsNum[this.messHall_machiningData.data[index].id] += this.messHall_machiningData.data[index].NUm;
                this.messHall_machiningData.data[index].endTime.splice(TT, 1);
                this.messHall_machiningData.data[index].cycle.splice(TT, 1);
                if (this.messHall_machiningData.data[index].endTime.length == 0) {
                    this.messHall_machiningData.data.splice(index, 1);
                }

            }


        } else if (Type == 0) {
            for (let TT = gem - 1; TT >= 0; TT--) {
                if (this.messHall_machiningData.data[index].endTime[TT] <= GameData.instance.TimeServer) {
                    this.messHall_itemsNum[this.messHall_machiningData.data[index].id] += this.messHall_machiningData.data[index].NUm;
                    this.messHall_machiningData.data[index].endTime.splice(TT, 1);
                    this.messHall_machiningData.data[index].cycle.splice(TT, 1);
                    if (this.messHall_machiningData.data[index].endTime.length == 0) {
                        this.messHall_machiningData.data.splice(index, 1);
                    }
                }
            }

        }


        FuncCommon.setStorage("messHall_machiningData", this.messHall_machiningData);
        FuncCommon.setStorage("messHall_itemsNum", this.messHall_itemsNum);
        return 0; // OK
    }


    /** 生成订单 */
    OrderEstablish() {

        let ID: number = this.TablesChairs_Data.indexOf(1);

        if (ID == (RoomConfig.messHallStationTable_config.length - 1)) {
            /** 餐位费 */
            let MealFee: number = RoomConfig.messHallStationTable_config[ID].MealFee;
            this.messHall_machiningData.profit += MealFee;
        }

        let ArrObject = [];
        for (const key in BasicsConfig.dishes_config) {
            if (GameData.instance.MasterData.messHallStationLevel >= BasicsConfig.dishes_config[key].unlock && this.messHall_itemsNum[key] >= 1) {
                ArrObject.push(key)
            }
        }

        if (ArrObject.length >= 1) {
            let Arrid = [];

            ArrObject = FuncCommon.Func_Array_shuffle(ArrObject);
            let len1 = RoomConfig.messHallStationTable_config[ID].num;
            let len2 = ArrObject.length;
            let len = Math.min(len1, len2);
            for (let index = 0; index < len; index++) {
                Arrid.push(ArrObject[index]);
                this.messHall_itemsNum[ArrObject[index]] -= 1;

                this.messHall_machiningData.profit += GameData.instance.dishesPrice[ArrObject[index]] * GameData.instance.basePrice_CanTing;
            }


            FuncCommon.setStorage("messHall_machiningData", this.messHall_machiningData);
            FuncCommon.setStorage("messHall_itemsNum", this.messHall_itemsNum);

            // 支线任务 进度
            DMC_Task.instance.addTaskBranchLine("haveDinner", 1);

            // 每日任务 进度
            DMC_Task.instance.addTaskEveryDay("haveDinner", 1);

            // 成就进度
            DMC_Achievement.instance.progressAddAchievement("haveDinner", 1);

            return { code: 1, id: Arrid, };
        } else {
            return { code: 0, id: [], };
        }






    }

    /**
     * 领取收益
     * @param multiples 倍数 1默认 2视频
     * @returns 
     */
    receiveMessHallIncome(multiples: number = 1): 0 | 1 {
        if (this.messHall_machiningData.profit <= 0) {
            return 1; // 暂无收益
        }

        //修改 钞票
        GameData.instance.setGameCash(this.messHall_machiningData.profit * multiples);
        this.messHall_machiningData.profit = 0;
        FuncCommon.setStorage("messHall_machiningData", this.messHall_machiningData);
        return 0; // OK
    }





}
