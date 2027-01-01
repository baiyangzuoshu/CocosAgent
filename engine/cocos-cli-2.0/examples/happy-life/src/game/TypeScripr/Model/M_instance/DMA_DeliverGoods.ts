import { UI_Events } from "../../View/currency/UI_Events";
import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";
import { DMC_Task } from "./DMC_Task";

/** 物流中心 (码头功能)  */
export class DMA_DeliverGoods {

    /** 实例化对象 */
    private static _New: DMA_DeliverGoods;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMA_DeliverGoods();
        }
        return this._New;
    }

    /** 物流中心  数据  */
    DeliverGoods_Data: {
        /** 结束时间  -1为未出发点 */
        endTime: number,
        /** 订单详情 */
        data: Array<{
            /** 状态 0未领取 1已领取 */
            state: number,
            /** 进度 */
            progress: number,
            /** 单条 价值 */
            reward: number,
            /** 物品信息 */
            order: Array<{
                /** 物品Id */
                id: string,
                /** 物品数*/
                num: number,
                /** 是否装载 true false*/
                isload: boolean,
                /** 物品 价值 */
                TotalPrice: number,
            }>
        }>
    }

    /** 初始化 物流中心 */
    initDeliverGoods(): void {
        this.DeliverGoods_Data = FuncCommon.getStorage("DeliverGoods_Data", {
            endTime: -1,
            data: []
        });
        cc.log(`%c 物流中心 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.DeliverGoods_Data);
    }

    /** 生成订单 */
    generateDeliverGoodsOrder() {

        /** 物流中心 等级 */
        let Level = GameData.instance.MasterData.deliverGoodsLevel;
        if (Level == -1) {
            Level = 0;
        }

        let order: {
            /** id */
            id: string,
            /** 物品数*/
            num: number,
            /** 是否装载 true false*/
            isload: boolean,
            /** 物品总价值 */
            TotalPrice: number,
        } = {
            id: "",
            num: 0,
            isload: false,
            TotalPrice: 0
        }

        /**  收入增加系数 */
        let shipIncomeAdd = 1 + (RoomConfig.deliverGoods_config[Level].Income / 100);
        /** 打乱已解锁物品 */
        let itemArr = FuncCommon.Func_Array_shuffle(GameData.instance.unlockItem);
        let num = FuncCommon.GetRandNum(3, 5);

        order.id = itemArr[0];
        order.num = num
        order.isload = false;
        order.TotalPrice = GameData.instance.foodPrice[itemArr[0]] * num * shipIncomeAdd * GameData.instance.basePrice_deliverGoods1;

        UI_Events.instance.emitEvents("DeliverGoods_HongDianTips");
        return order;
    }




    /** 升级购买 物流中心*/
    UpBuyDeliverGoods() {

        /** 物流中心 等级 */
        let Level = GameData.instance.MasterData.deliverGoodsLevel + 1;
        let Maxlevel = RoomConfig.deliverGoods_config.length;
        if (Level >= Maxlevel)
            return 1; // 满级

        if (GameData.instance.MasterData.MainRoomLevel < RoomConfig.deliverGoods_config[Level].unlock)
            return 2;  // 主房等级不足

        /**升级 价格 */
        let cash = RoomConfig.deliverGoods_config[Level].Price;
        if (GameData.instance.MasterData.GameCash < cash)
            return 3; // 钞票不足

        /** 升级材料 */
        let UpMaterial = RoomConfig.deliverGoods_config[Level].material;
        for (const key in UpMaterial) {
            if (UpMaterial[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
                return 4;  // 材料 不足
            }
        }

        /** 扣除材料 */
        for (const key in UpMaterial) {
            DMA_StorageRoom.instance.ModifyNum(key, 0 - UpMaterial[key]);
        }

        // 修改钞票
        GameData.instance.setGameCash(0 - cash);


        /*******************************************************************************************************************/

        /** 现有条数 */
        let Num1 = this.DeliverGoods_Data.data.length;

        /**  收入增加系数 */
        let shipIncomeAdd = 1 + (RoomConfig.deliverGoods_config[Level].Income / 100);

        // 重新计算价格
        for (let index = 0; index < Num1; index++) {
            /** 订单 价值 */
            let profit = 0;
            for (let TT = 0; TT < 3; TT++) {
                let id = this.DeliverGoods_Data.data[index].order[TT].id;
                let num = this.DeliverGoods_Data.data[index].order[TT].num;
                let val = GameData.instance.foodPrice[id] * num * shipIncomeAdd * GameData.instance.basePrice_deliverGoods1;
                this.DeliverGoods_Data.data[index].order[TT].TotalPrice = val;
                profit += val;
            }
            this.DeliverGoods_Data.data[index].reward = profit
        }

        /** 当前的等级订单数量 */
        let Num2 = RoomConfig.deliverGoods_config[Level].Num;
        if (Num2 > Num1) {
            for (let index = Num1; index < Num2; index++) {
                let goods0 = this.generateDeliverGoodsOrder();
                let goods1 = this.generateDeliverGoodsOrder();
                let goods2 = this.generateDeliverGoodsOrder();
                let profit = (goods0.TotalPrice + goods1.TotalPrice + goods2.TotalPrice) * GameData.instance.basePrice_deliverGoods2;
                this.DeliverGoods_Data.data[index] = {
                    state: 0,
                    progress: 0,
                    reward: profit,
                    order: [goods0, goods1, goods2]
                }
            }
        }

        GameData.instance.MasterData.deliverGoodsLevel += 1;
        FuncCommon.setStorage("MasterData", GameData.instance.MasterData);
        FuncCommon.setStorage("DeliverGoods_Data", this.DeliverGoods_Data);


        /** 主线任务 进度 */
        DMC_Task.instance.addTaskThread("deliverGoods");


        GameSDK.postEvent2("bridge_level", GameData.instance.MasterData.deliverGoodsLevel + 1);
        
        return 0; // OK
    }

    /**
     * 刷新订单
     * @param type 0视频 1宝石 
     * @param index 订单id
     * @param PodId 位置id
     */
    RefreshDeliverGoodsOrder(type: number, index: number, PodId: number) {

        if (type == 1) {
            if (GameData.instance.MasterData.GameGem < 2)
                return 1; // 宝石不足

            // 修改宝石
            GameData.instance.setGameGem(0 - 2);
        }

        this.DeliverGoods_Data.data[index].order[PodId] = this.generateDeliverGoodsOrder();
        let profit = 0;
        for (let TT = 0; TT < 3; TT++) {
            profit += this.DeliverGoods_Data.data[index].order[TT].TotalPrice;
        }
        this.DeliverGoods_Data.data[index].state = 0;
        this.DeliverGoods_Data.data[index].progress = 0;
        this.DeliverGoods_Data.data[index].reward = profit;
        FuncCommon.setStorage("DeliverGoods_Data", this.DeliverGoods_Data);
        return 0; // OK
    }

    /**
     * 装载订单
     * @param index 订单id
     * @param PodId 位置id
     */
    LoadDeliverGoodsOrder(index: number, PodId: number) {

        let num = this.DeliverGoods_Data.data[index].order[PodId].num;
        let id = this.DeliverGoods_Data.data[index].order[PodId].id;
        if (num > DMA_StorageRoom.instance.ViewItemNumber(id))
            return 1; // 装载失败  物品不足

        DMA_StorageRoom.instance.ModifyNum(id, 0 - num);
        // 修改钞票
        GameData.instance.setGameCash(this.DeliverGoods_Data.data[index].order[PodId].TotalPrice);

        this.DeliverGoods_Data.data[index].order[PodId].isload = true;
        this.DeliverGoods_Data.data[index].progress += 1;
        FuncCommon.setStorage("DeliverGoods_Data", this.DeliverGoods_Data);
        UI_Events.instance.emitEvents("DeliverGoods_HongDianTips");
        return 0; // OK
    }

    /**
     * 领取 单条总 奖励
     * @param index 订单id
     * @param multiples 1默认 2视频
     */
    orderOneRevenue(index: number, multiples: number = 1) {
        if (this.DeliverGoods_Data.data[index].progress != 3)
            return 1; // 领取失败 未完成装载

        // 修改钞票
        GameData.instance.setGameCash(this.DeliverGoods_Data.data[index].reward * multiples);
        this.DeliverGoods_Data.data[index].state = 1;

        FuncCommon.setStorage("DeliverGoods_Data", this.DeliverGoods_Data);

        UI_Events.instance.emitEvents("DeliverGoods_HongDianTips");
        return 0; // OK
    }

    /**
     * 领取 先判断是否可领奖励
     * @param index 订单id
     */
    isRevenue(index: number,) {
        if (this.DeliverGoods_Data.data[index].progress != 3)
            return false;
        return true;
    }


    /**
     * 开始运输
     * @param Release  是否发放总奖励
     */
    transportStart(Release: boolean = false) {

        /** 物流中心 等级 */
        let Level = GameData.instance.MasterData.deliverGoodsLevel;
        if (Level < 0)
            return;

        /** 当前的等级订单数量 */
        let Num = RoomConfig.deliverGoods_config[Level].Num;

        /** 总奖励 */
        let TotalReward = 0;

        for (let index = 0; index < Num; index++) {
            TotalReward += this.DeliverGoods_Data.data[index].reward;
            let goods0 = this.generateDeliverGoodsOrder();
            let goods1 = this.generateDeliverGoodsOrder();
            let goods2 = this.generateDeliverGoodsOrder();
            let profit = (goods0.TotalPrice + goods1.TotalPrice + goods2.TotalPrice) * GameData.instance.basePrice_deliverGoods2;
            this.DeliverGoods_Data.data[index] = {
                state: 0,
                progress: 0,
                reward: profit,
                order: [goods0, goods1, goods2]
            }
        }

        this.DeliverGoods_Data.endTime = GameData.instance.TimeServer + (RoomConfig.deliverGoods_config[Level].Cycle * 1000);

        if (Release == true) {
            // 修改钞票
            GameData.instance.setGameCash(TotalReward);
        }
        FuncCommon.setStorage("DeliverGoods_Data", this.DeliverGoods_Data);


        // 支线任务 进度
        DMC_Task.instance.addTaskBranchLine("freight", 1);

        // 每日任务 进度
        DMC_Task.instance.addTaskEveryDay("freight", 1);

        // 成就进度
        DMC_Achievement.instance.progressAddAchievement("freight", 1);

    }


    /**
     * 加速运输
     * @param type 0默认视频 1宝石
     */
    transportFast(type: number) {
        if (type == 1) {

            if (GameData.instance.MasterData.GameGem < 5)
                return 1; // 宝石不足

            //修改宝石
            GameData.instance.setGameGem(0 - 5);
        }

        this.DeliverGoods_Data.endTime = -1;
        FuncCommon.setStorage("DeliverGoods_Data", this.DeliverGoods_Data);

        UI_Events.instance.emitEvents("DeliverGoods_HongDianTips");
        return 0; // OK
    }


    /** 码头 是否存在奖励未领取 */
    isAvailable() {
        /** 所有订单 */
        let len1 = this.DeliverGoods_Data.data.length;
        for (let index = 0; index < len1; index++) {
            /** 当前订单的物品种类 */
            let len2 = this.DeliverGoods_Data.data[index].order.length;
            /** 进度 */
            let len3 = this.DeliverGoods_Data.data[index].progress;
            if (len3 >= len2 && this.DeliverGoods_Data.data[index].state == 0) {
                return true;
            }
        }
        return false;
    }

    /** 码头 是否全部装载*/
    isLoadAll() {
        let len1 = this.DeliverGoods_Data.data.length;
        for (let index = 0; index < len1; index++) {
            /** 当前订单的物品种类 */
            let len2 = this.DeliverGoods_Data.data[index].order.length;
            for (let TT = 0; TT < len2; TT++) {
                // 已装载
                if (this.DeliverGoods_Data.data[index].order[TT].isload == false) {
                    return false;
                }
            }
        }
        return true;
    }

    /** 码头 是否 存在可装载货物 */
    isLoadable() {
        /** 所有订单 */
        let len1 = this.DeliverGoods_Data.data.length;
        for (let index = 0; index < len1; index++) {
            /** 当前订单的物品种类 */
            let len2 = this.DeliverGoods_Data.data[index].order.length;
            for (let TT = 0; TT < len2; TT++) {
                // 已装载
                if (this.DeliverGoods_Data.data[index].order[TT].isload == false) {
                    if (DMA_StorageRoom.instance.ViewItemNumber(this.DeliverGoods_Data.data[index].order[TT].id) >= this.DeliverGoods_Data.data[index].order[TT].num) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    /** 查看物品数量 */
    DeliverGoods_ViewItemNum(itmeID: string) {
        let count = 0;
        if (this.DeliverGoods_Data.endTime != -1) {
            let len = this.DeliverGoods_Data.data.length;
            for (let index = 0; index < len; index++) {
                let len2 = this.DeliverGoods_Data.data[index].order.length;
                for (let TT = 0; TT < len2; TT++) {
                    if (this.DeliverGoods_Data.data[index].order[TT].isload == false && this.DeliverGoods_Data.data[index].order[TT].id == itmeID) {
                        count += this.DeliverGoods_Data.data[index].order[TT].num;
                    }
                }
            }
        }

        return count;
    }


}
