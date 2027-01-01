import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";
import { DMC_Task } from "./DMC_Task";

/** 果园  */
export class DMB_Orchard {

    /** 实例化对象 */
    private static _New: DMB_Orchard;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMB_Orchard();
        }
        return this._New;
    }

    /** 果园 数据 */
    Orchard_data: {
        /** 拥有数量 */
        count: number,
        /** 种植详情 */
        data: Array<produceData>
    } = {
            count: 0,
            data: []
        };

    /** 初始化 果园 */
    initOrchard(): void {
        this.Orchard_data = {
            count: 0,
            data: []
        }

        this.Orchard_data = FuncCommon.getStorage("Orchard_data", this.Orchard_data);
        cc.log(`%c 果园 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Orchard_data);
    }

    /**
     * 购买 果园
     * @param index 位置
     */
    buyOrchard(index: number): 0 | 2 | 1 | 3 | 4 {

        if (index < this.Orchard_data.count)
            return 1;// 无需重复购买

        if (index > this.Orchard_data.count)
            return 2;// 顺序购买

        let Max = RoomConfig.orchard_config.length
        if (index >= Max)
            return 3;// 已全部购买

        let Price = RoomConfig.orchard_config[index].Price;
        if (GameData.instance.MasterData.GameCash < Price)
            return 4;  // 钞票不足

        // 修改钞票
        GameData.instance.setGameCash(0 - Price);

        this.Orchard_data.count += 1;
        this.Orchard_data.data.push({ state: 0, endTime: 0, itemId: "", itemNum: 0, });

        FuncCommon.setStorage("Orchard_data", this.Orchard_data);

        /** 主线任务 进度 */
        DMC_Task.instance.addTaskThread("orchard");


        GameSDK.postEvent2("tree_count", this.Orchard_data.count);

        return 0;// OK
    }

    /** 果园 种植农作物
     * @param index 位置
     * @param itemId 农作物ID
     */
    plantOrchard(index: number, itemId: string): 0 | 1 {

        // /** 种子价格 */
        // let seedPrice = BasicsConfig.Item_config[itemId].seedPrice;
        // if (GameData.instance.MasterData.GameCash < seedPrice)
        //     return 1;  // 钞票不足
        // // 修改 钞票
        // GameData.instance.setGameCash(0 - seedPrice);

        /** 成熟周期 */
        let matureCycle = BasicsConfig.Item_config[itemId].Cycle * 1000;
        this.Orchard_data.data[index].itemId = itemId;
        this.Orchard_data.data[index].state = 1;
        this.Orchard_data.data[index].itemNum = 1;
        this.Orchard_data.data[index].endTime = GameData.instance.TimeServer + matureCycle;

        FuncCommon.setStorage("Orchard_data", this.Orchard_data);

        // 支线任务 进度
        DMC_Task.instance.addTaskBranchLine("orchard", 1, itemId);

        // 每日任务 进度
        DMC_Task.instance.addTaskEveryDay("orchard", 1);

        // 成就进度
        DMC_Achievement.instance.progressAddAchievement("orchard", 1);

        return 0;// OK
    }

    /** 加速 果园 种植
     * @param index 位置
     * @param Type 加速类型 0宝石 1视频
     */
    acelerarOrchard(index: number, Type: number): 0 | 1 {

        if (Type == 0) // 宝石
        {
            let itemId = this.Orchard_data.data[index].itemId;
            let quickenTime = BasicsConfig.Item_config[itemId].quicken * 1000;
            let endTime = this.Orchard_data.data[index].endTime;
            let gem = Math.ceil((endTime - GameData.instance.TimeServer) / quickenTime);

            if (GameData.instance.MasterData.GameGem < gem)
                return 1;  // 宝石不足

            // 修改 宝石
            GameData.instance.setGameGem(0 - gem);

        }

        this.Orchard_data.data[index].state = 2;
        this.Orchard_data.data[index].endTime = GameData.instance.TimeServer;

        FuncCommon.setStorage("Orchard_data", this.Orchard_data);
        return 0;// OK
    }

    /** 收获  果园
     * @param index 位置
     * @param StoreNow 是否立即储存
     */
    colheitaOrchard(index: number, StoreNow: boolean = true) {

        let Val = this.Orchard_data.data[index].itemNum;
        if (DMA_StorageRoom.instance.ViewResidualCapacity() < Val)
            return 1;  // 仓库容量不足


        // 修改物品数量
        DMA_StorageRoom.instance.ModifyNum(this.Orchard_data.data[index].itemId, this.Orchard_data.data[index].itemNum);

        this.Orchard_data.data[index].state = 0;
        this.Orchard_data.data[index].itemNum = 0;
        this.Orchard_data.data[index].itemId = "";

        if (StoreNow == true) {
            FuncCommon.setStorage("Orchard_data", this.Orchard_data);
        }
        return 0;// OK
    }

}


