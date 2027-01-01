import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";
import { DMC_Task } from "./DMC_Task";

/** 花园  */
export class DMB_Flowers {

    /** 实例化对象 */
    private static _New: DMB_Flowers;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMB_Flowers();
        }
        return this._New;
    }

    /** 花园 数据 */
    Flowers_data: {
        /** 拥有数量 */
        count: number,
        /** 种植详情 */
        data: Array<produceData>
    } = {
            count: 0,
            data: []
        };

    /** 初始化 花园 */
    initFlowers(): void {
        this.Flowers_data = {
            count: 0,
            data: []
        }
        this.Flowers_data = FuncCommon.getStorage("Flowers_data", this.Flowers_data);
        cc.log(`%c 花园 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Flowers_data);
    }

    /**
     * 购买 花园
     * @param index 位置
     */
    buyFlowers(index: number): 0 | 2 | 1 | 3 | 4 {

        if (index < this.Flowers_data.count)
            return 1;// 无需重复购买

        if (index > this.Flowers_data.count)
            return 2;// 顺序购买

        let Max = RoomConfig.flowers_config.length
        if (index >= Max)
            return 3;// 已全部购买

        let Price = RoomConfig.flowers_config[index].Price;
        if (GameData.instance.MasterData.GameCash < Price)
            return 4;  // 钞票不足

        // 修改钞票
        GameData.instance.setGameCash(0 - Price);

        this.Flowers_data.count += 1;
        this.Flowers_data.data.push({ state: 0, endTime: 0, itemId: "", itemNum: 0, });

        FuncCommon.setStorage("Flowers_data", this.Flowers_data);

        /** 主线任务 进度 */
        DMC_Task.instance.addTaskThread("flowers");

        GameSDK.postEvent2("garden_count", this.Flowers_data.count);
        return 0;// OK
    }

    /** 花园 种植农作物
     * @param index 位置
     * @param itemId 农作物ID
     */
    plantFlowers(index: number, itemId: string): 0 | 1 {

        // /** 种子价格 */
        // let seedPrice = BasicsConfig.Item_config[itemId].seedPrice;
        // if (GameData.instance.MasterData.GameCash < seedPrice)
        //     return 1;  // 钞票不足
        // // 修改 钞票
        // GameData.instance.setGameCash(0 - seedPrice);

        /** 成熟周期 */
        let matureCycle = BasicsConfig.Item_config[itemId].Cycle * 1000;
        this.Flowers_data.data[index].itemId = itemId;
        this.Flowers_data.data[index].state = 1;
        this.Flowers_data.data[index].itemNum = 1;
        this.Flowers_data.data[index].endTime = GameData.instance.TimeServer + matureCycle;

        FuncCommon.setStorage("Flowers_data", this.Flowers_data);

        // 支线任务 进度
        DMC_Task.instance.addTaskBranchLine("flowers", 1, itemId);

        // 每日任务 进度
        DMC_Task.instance.addTaskEveryDay("flowers", 1);

        // 成就进度
        DMC_Achievement.instance.progressAddAchievement("flowers", 1);
        
        return 0;// OK
    }

    /** 加速 花园 种植
     * @param index 位置
     * @param Type 加速类型 0宝石 1视频
     */
    acelerarFlowers(index: number, Type: number): 0 | 1 {

        if (Type == 0) // 宝石
        {
            let itemId = this.Flowers_data.data[index].itemId;
            let quickenTime = BasicsConfig.Item_config[itemId].quicken * 1000;
            let endTime = this.Flowers_data.data[index].endTime;
            let gem = Math.ceil((endTime - GameData.instance.TimeServer) / quickenTime);

            if (GameData.instance.MasterData.GameGem < gem)
                return 1;  // 宝石不足

            // 修改 宝石
            GameData.instance.setGameGem(0 - gem);

        }

        this.Flowers_data.data[index].state = 2;
        this.Flowers_data.data[index].endTime = GameData.instance.TimeServer;

        FuncCommon.setStorage("Flowers_data", this.Flowers_data);
        return 0;// OK
    }

    /** 收获  花园
     * @param index 位置
     * @param StoreNow 是否立即储存
     */
    colheitaFlowers(index: number, StoreNow: boolean = true) {

        let Val = this.Flowers_data.data[index].itemNum;
        if (DMA_StorageRoom.instance.ViewResidualCapacity() < Val)
            return 1;  // 仓库容量不足

        // 修改物品数量
        DMA_StorageRoom.instance.ModifyNum(this.Flowers_data.data[index].itemId, this.Flowers_data.data[index].itemNum);

        this.Flowers_data.data[index].state = 0;
        this.Flowers_data.data[index].itemNum = 0;
        this.Flowers_data.data[index].itemId = "";

        if (StoreNow == true) {
            FuncCommon.setStorage("Flowers_data", this.Flowers_data);
        }
        return 0;// OK
    }

}


