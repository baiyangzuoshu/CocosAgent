import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";
import { DMC_Task } from "./DMC_Task";

/** 养殖  */
export class DMB_Farm {

    /** 实例化对象 */
    private static _New: DMB_Farm;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMB_Farm();
        }
        return this._New;
    }

    /** 养殖 数据 */
    Farm_Data: {
        /** 拥有 */
        own: Array<number>,
        /** 拥有数量 */
        count: number,
        /** 种植详情 */
        data: Array<produceData>
    } = {
            own: [],
            count: 0,
            data: []
        };


    /** 初始化 养殖 */
    initFarm(): void {

        this.Farm_Data = FuncCommon.getStorage("Farm_Data", this.Farm_Data);

        if (this.Farm_Data.own.length == 0 && this.Farm_Data.data.length == 0) {
            this.Farm_Data.own = [0, 0, 0, 0, 0, 0];
            this.Farm_Data.count = 0;
            let len = RoomConfig.farm_config.length;
            for (let index = 0; index < len; index++) {
                this.Farm_Data.data[index] = {
                    state: 0,
                    endTime: GameData.instance.TimeServer,
                    itemId: RoomConfig.farm_config[index].itemId,
                    itemNum: 0,
                    Poslevel: 0,
                }
            }
            FuncCommon.setStorage("Farm_Data", this.Farm_Data);
        }
        cc.log(`%c 养殖 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Farm_Data);
    }

    /**
     * 购买 养殖
     * @param index 类型ID
     */
    buyFarm(index: number) {

        if (this.Farm_Data.own[index] == 1)
            return 1;// 无需重复购买

        let Max = RoomConfig.farm_config.length
        if (index >= Max)
            return 2;// 已全部购买

        let Price = RoomConfig.farm_config[index].UpPrice[0];
        if (GameData.instance.MasterData.GameCash < Price)
            return 3;  // 钞票不足

        // 修改钞票
        GameData.instance.setGameCash(0 - Price);
        this.Farm_Data.own[index] = 1;
        this.Farm_Data.data[index].itemNum = 1;
        this.Farm_Data.data[index].Poslevel = 1;
        this.Farm_Data.count += 1;
        FuncCommon.setStorage("Farm_Data", this.Farm_Data);


        /** 主线任务 进度 */
        DMC_Task.instance.addTaskThread("farm");

        GameSDK.postEvent2("farm_count", this.Farm_Data.count);
        return 0;// OK

    }

    /**
     * 升级 养殖
     * @param index 类型ID
     * @param Pos 位置
     */
    upFarm(index: number, Pos: number) {

        if (Pos != this.Farm_Data.data[index].Poslevel)
            return 1;   // 顺序解锁

        if (this.Farm_Data.data[index].state != 0)
            return 2;   // 养殖结束后在升级

        /** 等级 */
        let level = this.Farm_Data.data[index].Poslevel;
        if (level >= RoomConfig.farm_config[index].UpPrice.length)
            return 3;   // 等级已满

        let gem = RoomConfig.farm_config[index].UpPrice[level];
        if (GameData.instance.MasterData.GameGem < gem)
            return 4;   // 宝石不足

        //修改宝石
        GameData.instance.setGameGem(0 - gem);
        this.Farm_Data.data[index].Poslevel += 1;

        FuncCommon.setStorage("Farm_Data", this.Farm_Data);
        return 0;// OK
    }

    /**
     * 开始 养殖
     * @param index 类型ID
     */
    startFarm(index: number) {

        /** 等级 */
        let level = this.Farm_Data.data[index].Poslevel;
        /** 物品ID */
        let itemId = this.Farm_Data.data[index].itemId;
        /** 成本 */
        let cash = BasicsConfig.Item_config[itemId].seedPrice * level;

        if (GameData.instance.MasterData.GameCash < cash)
            return 1;  // 钞票不足

        // 修改钞票
        GameData.instance.setGameCash(0 - cash);

        this.Farm_Data.data[index].state = 1;
        this.Farm_Data.data[index].endTime = GameData.instance.TimeServer + (BasicsConfig.Item_config[itemId].Cycle * 1000);
        this.Farm_Data.data[index].itemNum = level;

        FuncCommon.setStorage("Farm_Data", this.Farm_Data);


        // 支线任务 进度
        DMC_Task.instance.addTaskBranchLine("farm", 1, itemId);

        // 每日任务 进度
        DMC_Task.instance.addTaskEveryDay("farm", 1);

        // 成就进度
        DMC_Achievement.instance.progressAddAchievement("farm", 1);

        return 0;// OK
    }

    /**
     * 快速 完成 养殖
     * @param index 类型ID
     * @param type 0默认视频加速 1宝石加速
     */
    FastFarm(index: number, type: number = 0) {
        if (type == 1) {
            /** 物品ID */
            let itemId = this.Farm_Data.data[index].itemId;
            let quickenTime = BasicsConfig.Item_config[itemId].quicken * 1000;
            let endTime = this.Farm_Data.data[index].endTime;
            let gem = Math.ceil((endTime - GameData.instance.TimeServer) / quickenTime);
            if (GameData.instance.MasterData.GameGem < gem)
                return 1;   // 宝石不足

            //修改宝石
            GameData.instance.setGameGem(0 - gem);
        }

        this.Farm_Data.data[index].state = 2;
        this.Farm_Data.data[index].endTime = GameData.instance.TimeServer;

        FuncCommon.setStorage("Farm_Data", this.Farm_Data);
        return 0;// OK
    }

    /**
     * 收获 养殖
     * @param index 类型ID
     * @param multiple 倍率
     */
    collectFarm(index: number, multiple: number) {
        /** 产出 数量 */
        let Val = this.Farm_Data.data[index].itemNum * multiple;
        if ((DMA_StorageRoom.instance.ViewResidualCapacity()) < Val)
            return 1;  // 仓库容量不足

        let itemId = this.Farm_Data.data[index].itemId;
        DMA_StorageRoom.instance.ModifyNum(itemId, Val);

        this.Farm_Data.data[index].state = 0;
        this.Farm_Data.data[index].endTime = GameData.instance.TimeServer;
        FuncCommon.setStorage("Farm_Data", this.Farm_Data);

        return 0;// OK
    }

    /**
     * 视频收获需要先判断仓库容量
     * @param index 类型ID
     * @returns 
     */
    VideoCollectCapacity(index: number) {
        let Val = this.Farm_Data.data[index].itemNum * 2;
        if ((DMA_StorageRoom.instance.ViewResidualCapacity()) < Val)
            return false;  // 仓库容量不足
        return true;  // 仓库容量充足
    }



}
