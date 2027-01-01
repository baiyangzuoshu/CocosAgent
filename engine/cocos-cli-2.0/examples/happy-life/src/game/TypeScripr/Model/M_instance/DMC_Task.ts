import { UI_Events } from "../../View/currency/UI_Events";
import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { AuxiliaryConfig } from "../M_config/AuxiliaryConfig";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMB_Farm } from "./DMB_Farm";
import { DMB_Farming } from "./DMB_Farming";
import { DMB_Fish } from "./DMB_Fish";
import { DMB_Flowers } from "./DMB_Flowers";
import { DMB_Orchard } from "./DMB_Orchard";

/** 任务  */
export class DMC_Task {

    /** 实例化对象 */
    private static _New: DMC_Task;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMC_Task();
        }
        return this._New;
    }


    /***********************************************************************************************************************************************************************************************************************
    **************************************************************************************     主线任务  2      **********************************************************************************************************
    ************************************************************************************************************************************************************************************************************************/
    /** 主线任务 数据 */
    Thread_Task_Data: {
        /** 任务ID  -1既主线任务已全部完成*/
        taskID: number,
        /** 任务类型 */
        type: string,
        /** 任务是否完成 */
        complete: boolean,
    } = {
            taskID: -1,
            type: "",
            complete: false
        };

    /** 初始化主线任务 */
    initTaskThread() {
        this.Thread_Task_Data = FuncCommon.getStorage("Thread_Task_Data", {
            taskID: 0,
            type: "farming",
            complete: false
        });

        cc.log(`%c 主线任务 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Thread_Task_Data);
    }

    /**
     * 添加主线任务 进度
     * @param type 
     * @explain  level  升级主房   🙆🏻‍♂️
     * @explain  farming  购买 耕田   🙆🏻‍♂️
     * @explain  farm  建造 养殖   🙆🏻‍♂️
     * @explain  orchard  购买 果园  🙆🏻‍♂️
     * @explain  fish  建造 水产   🙆🏻‍♂️
     * 
     * @explain  flowers   购买 花园   🙆🏻‍♂️
     * @explain  freightStation  升级 货运站   🙆🏻‍♂️
     * @explain  transitStation  升级 公交站   🙆🏻‍♂️
     * @explain  kitchen  升级 厨房   🙆🏻‍♂️
     * @explain  canteen  升级 小卖部   🙆🏻‍♂️
     * 
     * @explain  deliverGoods  升级 物流中心   🙆🏻‍♂️
     * @explain  rarbageStation  升级 垃圾站   🙆🏻‍♂️
     * @explain  messHallStation  升级 食堂   🙆🏻‍♂️
     */
    addTaskThread(type: string) {
        let taskID: number = this.Thread_Task_Data.taskID;
        let MaxID: number = AuxiliaryConfig.taskThread_config.length;

        if (taskID >= MaxID) // 任务全部完成
        {
            return;
        }

        if (type != AuxiliaryConfig.taskThread_config[taskID].type) // 任务类型不配
        {
            return;
        }

        if (this.Thread_Task_Data.complete == true)  // 当前任务已完成 但未领取奖励
        {
            UI_Events.instance.emitEvents("RefreshHomeTask");
            return;
        }

        let target = AuxiliaryConfig.taskThread_config[taskID].target;

        switch (type) {
            case "level": // 主房 等级
                {
                    if (GameData.instance.MasterData.MainRoomLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "farming": // 耕田 数量
                {
                    if (DMB_Farming.instance.Farming_data.count >= target) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "farm": // 养殖 数量
                {
                    let Num_ = 0;
                    for (let index = 0; index < 6; index++) {
                        if (DMB_Farm.instance.Farm_Data.own[index] == 1) {
                            Num_++;
                        }
                    }
                    if (Num_ >= target) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "orchard": // 果园 数量
                {
                    if (DMB_Orchard.instance.Orchard_data.count >= target) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "fish": // 水产 数量
                {
                    let Num_ = 0;
                    for (let index = 0; index < 4; index++) {
                        if (DMB_Fish.instance.Fish_Data.own[index] == 1) {
                            Num_++;
                        }
                    }
                    if (Num_ >= target) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "flowers": // 花园 数量
                {
                    if (DMB_Flowers.instance.Flowers_data.count >= target) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "freightStation": // 货运站 等级
                {
                    if (GameData.instance.MasterData.FreightStationLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "transitStation": // 公交站 等级
                {
                    if (GameData.instance.MasterData.transitStationLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "kitchen": // 厨房 等级
                {
                    if (GameData.instance.MasterData.KitchenRoomLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "canteen": // 小卖部 等级
                {
                    if (GameData.instance.MasterData.CanteenLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "deliverGoods": // 物流中心 等级
                {
                    if (GameData.instance.MasterData.deliverGoodsLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "rarbageStation": // 垃圾站 等级
                {
                    if (GameData.instance.MasterData.rarbageStationLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "messHallStation": // 食堂 等级
                {
                    if (GameData.instance.MasterData.messHallStationLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
        }


        UI_Events.instance.emitEvents("RefreshHomeTask");
        FuncCommon.setStorage("Thread_Task_Data", this.Thread_Task_Data);

    }

    /** 判断主线任务 是否存在奖励未领取 */
    IsNotClaimed_TaskThread() {

        let taskID: number = this.Thread_Task_Data.taskID;
        let MaxID: number = AuxiliaryConfig.taskThread_config.length;

        if (taskID >= MaxID) // 任务全部完成
        {
            return false;
        }

        if (this.Thread_Task_Data.complete == true)  // 当前任务已完成 但未领取奖励
        {
            return true;
        }

        let type = AuxiliaryConfig.taskThread_config[this.Thread_Task_Data.taskID].type;
        let target = AuxiliaryConfig.taskThread_config[this.Thread_Task_Data.taskID].target;

        switch (type) {
            case "level": // 主房 等级
                {
                    if (GameData.instance.MasterData.MainRoomLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "farming": // 耕田 数量
                {
                    if (DMB_Farming.instance.Farming_data.count >= target) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "farm": // 养殖 数量
                {
                    let Num_ = 0;
                    for (let index = 0; index < 6; index++) {
                        if (DMB_Farm.instance.Farm_Data.own[index] == 1) {
                            Num_++;
                        }
                    }
                    if (Num_ >= target) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "orchard": // 果园 数量
                {
                    if (DMB_Orchard.instance.Orchard_data.count >= target) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "fish": // 水产 数量
                {
                    let Num_ = 0;
                    for (let index = 0; index < 4; index++) {
                        if (DMB_Fish.instance.Fish_Data.own[index] == 1) {
                            Num_++;
                        }
                    }
                    if (Num_ >= target) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "flowers": // 花园 数量
                {
                    if (DMB_Flowers.instance.Flowers_data.count >= target) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "freightStation": // 货运站 等级
                {
                    if (GameData.instance.MasterData.FreightStationLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "transitStation": // 公交站 等级
                {
                    if (GameData.instance.MasterData.transitStationLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "kitchen": // 厨房 等级
                {
                    if (GameData.instance.MasterData.KitchenRoomLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "canteen": // 小卖部 等级
                {
                    if (GameData.instance.MasterData.CanteenLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "deliverGoods": // 物流中心 等级
                {
                    if (GameData.instance.MasterData.deliverGoodsLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "rarbageStation": // 垃圾站 等级
                {
                    if (GameData.instance.MasterData.rarbageStationLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
            case "messHallStation": // 食堂 等级
                {
                    if (GameData.instance.MasterData.messHallStationLevel >= (target - 1)) {
                        this.Thread_Task_Data.complete = true;
                    }
                }
                break;
        }

        FuncCommon.setStorage("Thread_Task_Data", this.Thread_Task_Data);
        return this.Thread_Task_Data.complete;
    }

    /**
     * 领取 主线任务 奖励 
     * @param multiple 倍率 1 2
     */
    ReceiveTaskThreadReward(multiple: number = 1) {

        let object = AuxiliaryConfig.taskThread_config[this.Thread_Task_Data.taskID].rewardMaterial;

        // 修改 材料
        for (const key in object) {
            DMA_StorageRoom.instance.ModifyNum(key, object[key] * multiple);
        }

        // 修改 钞票
        GameData.instance.setGameCash(AuxiliaryConfig.taskThread_config[this.Thread_Task_Data.taskID].rewardCash * multiple);

        // 修改 宝石
        GameData.instance.setGameGem(AuxiliaryConfig.taskThread_config[this.Thread_Task_Data.taskID].rewardGem * multiple);

        this.Thread_Task_Data.taskID += 1;
        if (this.Thread_Task_Data.taskID < AuxiliaryConfig.taskThread_config.length)   // 存在任务
        {
            this.Thread_Task_Data.type = AuxiliaryConfig.taskThread_config[this.Thread_Task_Data.taskID].type;
        } else {
            this.Thread_Task_Data.type = "";
        }
        this.Thread_Task_Data.complete = false;

        FuncCommon.setStorage("Thread_Task_Data", this.Thread_Task_Data);

        UI_Events.instance.emitEvents("RefreshHomeTask");
    }


















    /***********************************************************************************************************************************************************************************************************************
    **************************************************************************************     支线任务(待办事项)  1       **********************************************************************************************************
    ************************************************************************************************************************************************************************************************************************/
    /** 支线任务数据 */
    taskBranchLineData: {

        /** 数量 要求  */
        target: number,

        /** 当前 进度 */
        value: number,

        /** 类型 */
        type: string,

        /** 物品 部分需要*/
        item: string,

        /** 是否完成 */
        complete: boolean,

        /**奖励 钞票 */
        rewardCash: number,

        /**奖励 宝石 */
        rewardGem: number,

        /**奖励 材料 */
        rewardMaterial: {
            /** 木材 */
            material_MuCai: number,
            /** 石头 */
            material_DaoCao: number,
            /** 粘土 */
            material_ShaZi: number
        }

    } = {
            target: 0,
            value: 0,
            type: "",
            item: "",
            complete: false,
            rewardCash: 0,
            rewardGem: 0,
            rewardMaterial: {
                material_MuCai: 0,
                material_DaoCao: 0,
                material_ShaZi: 0
            }
        };

    /** 初始化 支线任务 */
    initTaskBranchLine() {
        this.taskBranchLineData = FuncCommon.getStorage("taskBranchLineData", {
            type: "kitchen",
            target: 2,
            item: "noodle_ManTou",
            value: 0,
            complete: false,
            rewardCash: (750 + (50 * Math.floor(GameData.instance.MasterData.MainRoomLevel / 2))) * GameData.instance.basePrice_Task,
            rewardGem: 3,
            rewardMaterial: {
                material_MuCai: 1,
                material_DaoCao: 1,
                material_ShaZi: 1
            }
        });

        cc.log(`%c 支线任务 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.taskBranchLineData);
    }

    /** 生成 支线任务 */
    GenerateTaskBranchLine() {
        let data = {
            type: "",
            target: 0,
            item: "",
            value: 0,
            complete: false,
            rewardCash: (750 + (50 * Math.floor(GameData.instance.MasterData.MainRoomLevel / 2))) * GameData.instance.basePrice_Task,
            rewardGem: 3,
            rewardMaterial: {
                material_MuCai: 1,
                material_DaoCao: 1,
                material_ShaZi: 1
            }
        }



        /** 已解锁的任务类型 */
        let Arr = [];
        let object = AuxiliaryConfig.taskBranchLine_config;
        for (const key in object) {
            if (GameData.instance.MasterData.MainRoomLevel >= object[key].unlockLevel) // 满足解锁
            {
                Arr.push(key);
            }
        }
        Arr = FuncCommon.Func_Array_shuffle(Arr);
        data.type = Arr[0];


        if (data.type == "farming" || data.type == "orchard" || data.type == "flowers" || data.type == "fish" || data.type == "farm" || data.type == "kitchen") {
            // 耕地种植 果园种植 花园种植 水产 养殖 厨房加工

            /** 任意类型 已解锁物品 */
            let unlockItem = [];
            let len = GameData.instance.sortItem[data.type].length;

            for (let index = 0; index < len; index++) {
                let key = GameData.instance.sortItem[data.type][index];
                if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[key].unlock) {
                    unlockItem.push(key)
                }
            }
            unlockItem = FuncCommon.Func_Array_shuffle(unlockItem);
            data.item = unlockItem[0];
        } else {
            data.item = "";
        }

        let target = AuxiliaryConfig.taskBranchLine_config[data.type].target;
        let Num = FuncCommon.GetRandNum(target[0], target[1])
        data.target = Num;
        return data;

    }

    /**
     * 更换  支线任务 
     * @param type 1宝石 2 视频
     */
    changeTaskBranchLine(type: number) {
        if (type == 1) {
            if (GameData.instance.MasterData.GameGem < 5) {
                return 1; // 宝石不足
            }
            GameData.instance.setGameGem(0 - 5);
        }
        this.taskBranchLineData = this.GenerateTaskBranchLine();
        FuncCommon.setStorage("taskBranchLineData", this.taskBranchLineData);

        UI_Events.instance.emitEvents("RefreshHomeTask");
        return 0; // OK
    }


    /**
     * 支线任务 进度
     * @param type 类型
     * @param val  数量
     * @param item 物品名
     * @returns 
     * @explain farming 耕地种植次数  2参数 🙆🏻‍♂️
     * @explain orchard 种树种植次数  2参数 🙆🏻‍♂️
     * @explain flowers 种花种植次数  2参数 🙆🏻‍♂️
     * @explain fish 养鱼种植次数  2参数  🙆🏻‍♂️
     * @explain farm 养殖种植次数  2参数 🙆🏻‍♂️
     * @explain kitchen 厨房加工次数  2参数 🙆🏻‍♂️
     * @explain delivery 货运站送货次数  1参数 🙆🏻‍♂️
     * @explain messHall 食堂加工次数  1参数 🙆🏻‍♂️
     * @explain freight 物流送货次数  1参数 🙆🏻‍♂️
     * @explain canteen 小卖部接待客人  1参数  🙆🏻‍♂️
     * @explain haveDinner 食堂接待客人  1参数  🙆🏻‍♂️
     * @explain collection 垃圾回收次数  1参数 🙆🏻‍♂️
     * @explain goOut 赶集次数  1参数 🙆🏻‍♂️
     * 
     * 
     */
    addTaskBranchLine(type: string, val: number, item: string = "") {

        if (type != this.taskBranchLineData.type) {
            return;
        }

        if (item != this.taskBranchLineData.item) {
            return;
        }

        if (this.taskBranchLineData.value >= this.taskBranchLineData.target) {
            return;
        }

        this.taskBranchLineData.value += val;

        if (this.taskBranchLineData.value >= this.taskBranchLineData.target) {
            this.taskBranchLineData.complete = true;
        }

        FuncCommon.setStorage("taskBranchLineData", this.taskBranchLineData);

        UI_Events.instance.emitEvents("RefreshHomeTask");
    }

    /**
     * 领取 支线任务 奖励 
     * @param multiple 倍率 1 2
     */
    ReceiveTaskBranchLineReward(multiple: number = 1) {

        let object = this.taskBranchLineData.rewardMaterial;

        // 修改 材料
        for (const key in object) {
            DMA_StorageRoom.instance.ModifyNum(key, object[key] * multiple);
        }


        //修改 钞票
        GameData.instance.setGameCash(this.taskBranchLineData.rewardCash * multiple);

        //修改 宝石
        GameData.instance.setGameGem(this.taskBranchLineData.rewardGem * multiple);


        this.taskBranchLineData = this.GenerateTaskBranchLine();

        FuncCommon.setStorage("taskBranchLineData", this.taskBranchLineData);

        UI_Events.instance.emitEvents("RefreshHomeTask");

        // 已完成一次每日任务(待办事项)
        this.addTaskEveryDay("branchLine", 1);
    }
















    /***********************************************************************************************************************************************************************************************************************
    **************************************************************************************     每日任务 0        **********************************************************************************************************
    ************************************************************************************************************************************************************************************************************************/

    /** 每日任务数据 */
    EveryDay_Task_Data: {

        /** 任务生成时间 */
        TaskTime: number,

        /**  进度 */
        progress: number,

        /**  数量  */
        value: number,

        /** 奖励 宝石  -1代表已领取*/
        rewardGem: number,

        /** 奖励 材料 */
        rewardMaterial: {
            /** 木材 */
            material_MuCai: number,
            /** 石头 */
            material_DaoCao: number,
            /** 粘土 */
            material_ShaZi: number
        },

        /** 任务列表 */
        list: {
            [propertys: string]: {

                /**  需求值 */
                target: number,

                /**  进度 */
                value: number,

                /** 视频 立即完成 false不可以  true可以 */
                videoComplete: boolean,

                /** 奖励 宝石 -1代表已领取 */
                rewardGem: number,

            }
        }
    } = {
            TaskTime: 0,
            progress: 0,
            value: 0,
            rewardGem: 0,
            rewardMaterial: {
                material_MuCai: 0,
                material_DaoCao: 0,
                material_ShaZi: 0
            },
            list: {}
        }

    /** 初始化 每日任务 */
    initTaskEveryDay() {

        this.EveryDay_Task_Data = FuncCommon.getStorage("EveryDay_Task_Data", this.EveryDay_Task_Data);

        if (FuncCommon.isSameDay(this.EveryDay_Task_Data.TaskTime, GameData.instance.TimeServer) == false) {
            this.GenerateTaskEveryDay();
        }

        cc.log(`%c 每日任务 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.EveryDay_Task_Data);

    }


    /** 生成 每日任务 */
    GenerateTaskEveryDay() {

        this.EveryDay_Task_Data.TaskTime = GameData.instance.TimeServer;
        this.EveryDay_Task_Data.value = 0;
        this.EveryDay_Task_Data.rewardGem = 20;
        this.EveryDay_Task_Data.rewardMaterial = {
            material_MuCai: 10,
            material_DaoCao: 10,
            material_ShaZi: 10
        };

        this.EveryDay_Task_Data.progress = 0;
        this.EveryDay_Task_Data.list = {}

        for (const key in AuxiliaryConfig.configEverydayTask) {
            if (GameData.instance.MasterData.MainRoomLevel >= AuxiliaryConfig.configEverydayTask[key].unlock) {
                this.EveryDay_Task_Data.list[key] = {
                    target: AuxiliaryConfig.configEverydayTask[key].target,
                    value: 0,
                    videoComplete: AuxiliaryConfig.configEverydayTask[key].Complete,
                    rewardGem: AuxiliaryConfig.configEverydayTask[key].reward,
                }
                this.EveryDay_Task_Data.value += 1;
            }
        }
        cc.log("新的一天 生成每日任务");
        FuncCommon.setStorage("EveryDay_Task_Data", this.EveryDay_Task_Data);

    }


    /**
     * 每日任务 进度
     * @param key 
     * @param val 
     * @explain video 观看视频广告次数 🙆🏻‍♂️
     * @explain time 游戏时长达到30分钟 🙆🏻‍♂️
     * @explain farming 耕地 次数 🙆🏻‍♂️
     * @explain orchard 果园 次数 🙆🏻‍♂️
     * @explain farm 养殖 次数  🙆🏻‍♂️
     * 
     * @explain fish 水产 次数 🙆🏻‍♂️
     * @explain flowers 种花 次数 🙆🏻‍♂️
     * @explain kitchen 厨房加工次数 🙆🏻‍♂️
     * @explain delivery 货运站送货次数 🙆🏻‍♂️
     * @explain freight 物流送货次数 🙆🏻‍♂️
     * 
     * @explain canteen 小卖部接待客人 🙆🏻‍♂️
     * @explain haveDinner 食堂接待客人 🙆🏻‍♂️
     * @explain branchLine 完成待办事项   🙆🏻‍♂️
     * @explain gem 消费宝石数量 🙆🏻‍♂️
     * @explain exchange 垃圾兑换次数 🙆🏻‍♂️
     * 
     * @explain goOut 赶集 次数 🙆🏻‍♂️
     * @returns
     */
    addTaskEveryDay(key: string, val: number) {

        if (this.EveryDay_Task_Data.list.hasOwnProperty(key) == false) // 不存在
            return;

        if (this.EveryDay_Task_Data.list[key].value >= this.EveryDay_Task_Data.list[key].target) // 已完成
            return;

        this.EveryDay_Task_Data.list[key].value += val;
        FuncCommon.setStorage("EveryDay_Task_Data", this.EveryDay_Task_Data);

        UI_Events.instance.emitEvents("RefreshHomeTask");
    }

    /** 视频 完成 每日任务 */
    CompleteNowTaskEveryDay(key: string): 0 | 1 {

        if (this.EveryDay_Task_Data.list[key].videoComplete == false)
            return 1;

        this.EveryDay_Task_Data.list[key].value = this.EveryDay_Task_Data.list[key].target;
        FuncCommon.setStorage("EveryDay_Task_Data", this.EveryDay_Task_Data);

        UI_Events.instance.emitEvents("RefreshHomeTask");
        return 0;
    }

    /**
     * 领取 每日任务 奖励 
     * @param multiple 倍率 1 2
     */
    ReceiveTaskEveryDayReward(key: string, multiple: number = 1) {
        //增加 宝石
        GameData.instance.setGameGem(this.EveryDay_Task_Data.list[key].rewardGem * multiple);
        this.EveryDay_Task_Data.list[key].rewardGem = -1;
        this.EveryDay_Task_Data.progress += 1;
        FuncCommon.setStorage("EveryDay_Task_Data", this.EveryDay_Task_Data);

        UI_Events.instance.emitEvents("RefreshHomeTask");
    }

    /**
     * 领取总奖励 每日任务 奖励 
     * @param multiple 倍率 1 2
     */
    ReceiveTaskEveryDayReward2(multiple: number = 1) {

        if (this.EveryDay_Task_Data.progress < this.EveryDay_Task_Data.value)
            return 1;

        let object = this.EveryDay_Task_Data.rewardMaterial;
        for (const key in object) {
            DMA_StorageRoom.instance.ModifyNum(key, object[key] * multiple);
        }

        //增加 宝石
        GameData.instance.setGameGem(this.EveryDay_Task_Data.rewardGem * multiple);
        this.EveryDay_Task_Data.rewardGem = -1;

        FuncCommon.setStorage("EveryDay_Task_Data", this.EveryDay_Task_Data);

        UI_Events.instance.emitEvents("RefreshHomeTask");
        return 0;  // OK
    }


    /** 每日任务是否存在未领取奖励 */
    SatisfyTaskEveryDay() {

        for (const key in this.EveryDay_Task_Data.list) {
            if (this.EveryDay_Task_Data.list[key].value >= this.EveryDay_Task_Data.list[key].target && this.EveryDay_Task_Data.list[key].rewardGem != -1)  // 已完成 但未领取
            {
                return true;
            }
        }
        if (this.EveryDay_Task_Data.progress >= this.EveryDay_Task_Data.value && this.EveryDay_Task_Data.rewardGem != -1) // 已完成 但未领取
        {
            return true;
        }
        return false;

    }
}