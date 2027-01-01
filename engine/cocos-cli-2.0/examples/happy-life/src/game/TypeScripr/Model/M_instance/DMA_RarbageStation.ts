import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";
import { DMC_Task } from "./DMC_Task";

/** 垃圾站  */
export class DMA_RarbageStation {

    /** 实例化对象 */
    private static _New: DMA_RarbageStation;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMA_RarbageStation();
        }
        return this._New;
    }

    /** 垃圾站数据 */
    rarbageStation_Data: {

        /** 收集物 */
        collect: {
            /**  容量 */
            capacity: number,
            /**  数据 */
            data: Array<{
                /** 进度 */
                progress: number,
                /** 奖励 */
                reward: number,
            }>,
        },

        /** 订单 */
        order: Array<{
            /** 奖励材料 */
            Material: string,
            /** 显示时间 -1立即显示 */
            endTime: number,
            /** 数据 */
            data: {
                [propertys: string]: number,
            }
        }>,

        /** 库存 */
        stock: Array<string>
    } = {
            collect: {
                capacity: 0,
                data: []
            },
            order: [],
            stock: []
        }


    /** 已解锁 */
    UnlockedItem: Array<string> = [];

    /** 已解锁2 */
    Unlocked2_Item: Array<{
        /** 垃圾名 */
        flag: string,
        /** 垃圾权重 */
        weight: number,

    }> = [];

    /** 初始化 垃圾站 */
    initRarbageStation(): void {

        this.rarbageStation_Data.collect = {
            capacity: 0,
            data: []
        }

        this.rarbageStation_Data.order = [
            { Material: "material_MuCai", endTime: -1, data: {} },
            { Material: "material_DaoCao", endTime: -1, data: {} },
            { Material: "material_ShaZi", endTime: -1, data: {} },
        ];

        this.rarbageStation_Data.stock = [];


        this.rarbageStation_Data = FuncCommon.getStorage("rarbageStation_Data", this.rarbageStation_Data);
        cc.log(`%c 垃圾站 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.rarbageStation_Data);

        this.GenerateUnlockedItem();


    }




    /** 建造 升级垃圾站 */
    UpgradeRarbageStation() {
        let level = GameData.instance.MasterData.rarbageStationLevel + 1;

        if (level >= RoomConfig.rarbageStation_config.length)
            return 1;  // 等级 已满

        if (GameData.instance.MasterData.MainRoomLevel < RoomConfig.rarbageStation_config[level].unlock)
            return 2;  // 主房等级不足

        let UpCash = RoomConfig.rarbageStation_config[level].Price

        if (GameData.instance.MasterData.GameCash < UpCash)
            return 3;  // 钞票 不足

        let material = RoomConfig.rarbageStation_config[level].material;
        for (const key in material) {
            if (material[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
                return 4;  // 材料 不足
            }
        }

        //扣除 钞票
        GameData.instance.setGameCash(0 - UpCash);

        //扣除 材料
        for (const key in material) {
            DMA_StorageRoom.instance.ModifyNum(key, 0 - material[key]);
        }

        GameData.instance.MasterData.rarbageStationLevel += 1;
        FuncCommon.setStorage("MasterData", GameData.instance.MasterData);

        this.GenerateUnlockedItem();

        if (GameData.instance.MasterData.rarbageStationLevel == 0) {
            this.rarbageStation_Data.collect.capacity = 20;
            this.rarbageStation_Data.collect.data[0] = { progress: 0, reward: 0, };
            this.rarbageStation_Data.collect.data[1] = { progress: 0, reward: 0, };
            this.rarbageStation_Data.collect.data[2] = { progress: 0, reward: 0, };
            this.rarbageStation_Data.collect.data[3] = { progress: 0, reward: 0, };
            this.rarbageStation_Data.order[0].data = this.GenerateOrder();
            this.rarbageStation_Data.order[1].data = this.GenerateOrder();
            this.rarbageStation_Data.order[2].data = this.GenerateOrder();

            let len = RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel].capacity
            for (let index = 0; index < len; index++) {
                this.rarbageStation_Data.stock.push(null);
            }
        } else {
            let len1 = RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel - 1].capacity
            let len2 = RoomConfig.rarbageStation_config[GameData.instance.MasterData.rarbageStationLevel].capacity
            for (let index = len1; index < len2; index++) {
                this.rarbageStation_Data.stock.push(null);
            }
        }

        FuncCommon.setStorage("rarbageStation_Data", this.rarbageStation_Data);

        /** 主线任务 进度 */
        DMC_Task.instance.addTaskThread("rarbageStation");


        GameSDK.postEvent2("trash_level", GameData.instance.MasterData.rarbageStationLevel + 1);
        
        return 0;  // ok
    }


    /** 已解锁物品 */
    GenerateUnlockedItem() {
        let level = GameData.instance.MasterData.rarbageStationLevel;
        if (level == -1) {
            return;
        }

        for (const key in BasicsConfig.rubbish_config) {
            if (level >= BasicsConfig.rubbish_config[key].unlock) // 已解锁
            {
                if (this.UnlockedItem.indexOf(key) == -1) {
                    this.UnlockedItem.push(key);

                    let len = this.Unlocked2_Item.length;
                    if (len == 0) {
                        this.Unlocked2_Item.push({
                            flag: key,
                            weight: FuncCommon.random(1, 3),
                        })
                    } else {
                        this.Unlocked2_Item.push({
                            flag: key,
                            weight: this.Unlocked2_Item[len - 1].weight,
                        })
                    }

                }
            }
        }




        // cc.log(`%c 垃圾站已解锁物品`, 'font-size : 12px ; color : #8FDC67 ;', this.UnlockedItem);
        cc.log(`%c 垃圾站已解锁物品`, 'font-size : 12px ; color : #8FDC67 ;', this.Unlocked2_Item);

    }

    /** 生成订单 */
    GenerateOrder() {

        this.UnlockedItem = FuncCommon.Func_Array_shuffle(FuncCommon.Func_Array_shuffle(this.UnlockedItem));
        /** 数据 */
        let data: {
            [propertys: string]: number,
        } = {}

        let num = Math.floor(GameData.instance.MasterData.rarbageStationLevel / 3);
        data[this.UnlockedItem[0]] = FuncCommon.random(2, 3 + num);
        data[this.UnlockedItem[1]] = FuncCommon.random(2, 3 + num);
        data[this.UnlockedItem[2]] = FuncCommon.random(2, 3 + num);

        return data;

    }

    /**
     * 删除订单
     * @param index 索引ID
     */
    deleteOrder(index: number) {
        this.rarbageStation_Data.order[index].data = this.GenerateOrder();
        this.rarbageStation_Data.order[index].endTime = 120 * 1000 + GameData.instance.TimeServer;
        FuncCommon.setStorage("rarbageStation_Data", this.rarbageStation_Data);
    }

    /**
     * 立即获取订单
     * @param type 0宝石 1视频默认
     * @param index 索引ID
     */
    RefreshOrder(type: number, index: number) {
        if (type == 0) {
            let gem = 3;
            if (GameData.instance.MasterData.GameGem < gem)
                return 1;  // 宝石不足

            // 修改 宝石
            GameData.instance.setGameGem(0 - gem);
        }

        this.rarbageStation_Data.order[index].endTime = -1;
        FuncCommon.setStorage("rarbageStation_Data", this.rarbageStation_Data);

        return 0;  // OK
    }

    /**
     * 订单兑换
     * @param index 索引ID
     */
    OrderExchange(index: number) {

        let _Object = DMA_RarbageStation.instance.rarbageStation_Data.order[index].data;
        for (const key in _Object) {
            let len = DMA_RarbageStation.instance.rarbageStation_Data.stock.length;
            let count = 0;
            for (let SS = 0; SS < len; SS++) {
                if (DMA_RarbageStation.instance.rarbageStation_Data.stock[SS] == key) {
                    count++;
                }
            }
            if (count < _Object[key]) {
                return 1; // 不满足
            }
        }

        let len = this.rarbageStation_Data.stock.length;
        for (const key in this.rarbageStation_Data.order[index].data) {
            let num = this.rarbageStation_Data.order[index].data[key];
            let count = 0;
            for (let TT = 0; TT < len; TT++) {
                if (this.rarbageStation_Data.stock[TT] == key) {
                    if (count < num) {
                        this.rarbageStation_Data.stock[TT] = null;
                        count++;
                    } else {
                        break;
                    }
                }
            }
        }
        DMA_StorageRoom.instance.ModifyNum(this.rarbageStation_Data.order[index].Material, 3);
        this.deleteOrder(index);

        // 每日任务 进度
        DMC_Task.instance.addTaskEveryDay("exchange", 1);

        // 成就进度
        DMC_Achievement.instance.progressAddAchievement("exchange", 1);


        return 0; // OK
    }


    /**
     * 装载  任务
     * @param index 索引ID
     * @param posID1 位置下标
     * @param posID2 位置下标
     */
    loadOrder(index: number, posID1: number, posID2: number) {  // 

        if (this.rarbageStation_Data.collect.data[index].progress >= 20)
            return 1; // 已满

        let Price1 = BasicsConfig.rubbish_config[this.rarbageStation_Data.stock[posID1]].Price;
        let Price2 = BasicsConfig.rubbish_config[this.rarbageStation_Data.stock[posID2]].Price;

        this.rarbageStation_Data.collect.data[index].reward += (Price1 + Price2);
        this.rarbageStation_Data.collect.data[index].progress += 2;

        this.rarbageStation_Data.stock[posID1] = null;
        this.rarbageStation_Data.stock[posID2] = null;

        FuncCommon.setStorage("rarbageStation_Data", this.rarbageStation_Data);
        return 0;// OK
    }


    /**
     * 领取 回收 奖励
     * @param index 索引ID
     */
    ReceiveRewards(index: number) {
        if (this.rarbageStation_Data.collect.data[index].progress < 20)
            return 1;

        //修改 钞票
        GameData.instance.setGameCash(this.rarbageStation_Data.collect.data[index].reward);
        this.rarbageStation_Data.collect.data[index].reward = 0;
        this.rarbageStation_Data.collect.data[index].progress = 0;
        FuncCommon.setStorage("rarbageStation_Data", this.rarbageStation_Data);


        // 支线任务 进度
        DMC_Task.instance.addTaskBranchLine("collection", 1);

        // 成就进度
        DMC_Achievement.instance.progressAddAchievement("collection", 1);


        return 0;
    }

    /** 拾取 垃圾 */
    PickingGarbage(name: string) {
        let len = this.rarbageStation_Data.stock.length;
        for (let index = 0; index < len; index++) {
            if (this.rarbageStation_Data.stock[index] == null) {
                this.rarbageStation_Data.stock[index] = name;
                FuncCommon.setStorage("rarbageStation_Data", this.rarbageStation_Data);

                // 成就进度
                DMC_Achievement.instance.progressAddAchievement("pickUp", 1);

                return 0; // OK
            }
        }

        return 1; // 已满
    }


    resultArr = {};

    /** 客人制造垃圾 */
    guestAddGarbage() {
        let len = this.Unlocked2_Item.length;
        // let len2 = FuncCommon.random(0, len - 2);
        let fun = function (weight) {
            let selectIndex = -1;
            let minWeight = 1000000000000;

            for (let i = 0; i < len; i++) {
                let resultWeight = DMA_RarbageStation.instance.Unlocked2_Item[i].weight + weight;
                if (resultWeight < minWeight) {
                    minWeight = resultWeight;
                    selectIndex = i;
                }
            }

            return selectIndex;
        }

        let index = fun(10);
        let addWeight = Math.floor(Math.random() * 1000) % 2 + 1;
        DMA_RarbageStation.instance.Unlocked2_Item[index].weight += addWeight;

        if (DMA_RarbageStation.instance.Unlocked2_Item[index].weight > 1000000000000) {
            DMA_RarbageStation.instance.Unlocked2_Item[index].weight = 0;
        }

        return DMA_RarbageStation.instance.Unlocked2_Item[index].flag;

    }

}