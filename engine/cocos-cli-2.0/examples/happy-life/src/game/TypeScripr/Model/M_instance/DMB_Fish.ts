import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";
import { DMC_Task } from "./DMC_Task";

/** 水产  */
export class DMB_Fish {

    /** 实例化对象 */
    private static _New: DMB_Fish;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMB_Fish();
        }
        return this._New;
    }

    /** 水产 数据 */
    Fish_Data: {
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


    /** 初始化 水产 */
    initFish(): void {

        this.Fish_Data = FuncCommon.getStorage("Fish_Data", this.Fish_Data);

        if (this.Fish_Data.own.length == 0 && this.Fish_Data.data.length == 0) {
            this.Fish_Data.own = [0, 0, 0, 0];
            this.Fish_Data.count = 0;
            let len = RoomConfig.fish_config.length;
            for (let index = 0; index < len; index++) {
                this.Fish_Data.data[index] = {
                    state: 0,
                    endTime: GameData.instance.TimeServer,
                    itemId: "",
                    itemNum: 0,
                    Poslevel: 0,
                }
            }
            FuncCommon.setStorage("Fish_Data", this.Fish_Data);
        }
        cc.log(`%c 水产 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Fish_Data);
    }

    /**
     * 购买 水产
     * @param index 类型ID
     */
    buyFish(index: number) {

        if (this.Fish_Data.own[index] == 1)
            return 1;// 无需重复购买

        let Max = RoomConfig.fish_config.length
        if (index >= Max)
            return 2;// 已全部购买

        let Price = RoomConfig.fish_config[index].UpPrice[0];
        if (GameData.instance.MasterData.GameCash < Price)
            return 3;  // 钞票不足

        // 修改钞票
        GameData.instance.setGameCash(0 - Price);
        this.Fish_Data.own[index] = 1;
        this.Fish_Data.data[index].itemNum = 1;
        this.Fish_Data.data[index].Poslevel = 1;
        this.Fish_Data.count += 1;
        FuncCommon.setStorage("Fish_Data", this.Fish_Data);

        /** 主线任务 进度 */
        DMC_Task.instance.addTaskThread("fish");


        GameSDK.postEvent2("pond_count", this.Fish_Data.count);

        return 0;// OK

    }

    /**
     * 升级 水产
     * @param index 类型ID
     */
    upFish(index: number) {

        if (this.Fish_Data.data[index].state != 0)
            return 1;   // 水产结束后在升级

        /** 等级 */
        let level = this.Fish_Data.data[index].Poslevel;
        if (level >= RoomConfig.fish_config[index].UpPrice.length)
            return 2;   // 等级已满

        let gem = RoomConfig.fish_config[index].UpPrice[level];
        if (GameData.instance.MasterData.GameGem < gem)
            return 3;   // 宝石不足

        //修改宝石
        GameData.instance.setGameGem(0 - gem);
        this.Fish_Data.data[index].Poslevel += 1;

        FuncCommon.setStorage("Fish_Data", this.Fish_Data);
        return 0;// OK
    }

    /**
     * 开始 水产
     * @param index 类型ID
     * @param itemId 物品ID
     * 
     */
    startFish(index: number, itemId: string) {

        /** 等级 */
        let level = this.Fish_Data.data[index].Poslevel;
        /** 成本 */
        let cash = BasicsConfig.Item_config[itemId].seedPrice * level;

        if (GameData.instance.MasterData.GameCash < cash)
            return 1;  // 钞票不足

        // 修改钞票
        GameData.instance.setGameCash(0 - cash);

        this.Fish_Data.data[index].state = 1;
        this.Fish_Data.data[index].itemId = itemId;
        this.Fish_Data.data[index].endTime = GameData.instance.TimeServer + (BasicsConfig.Item_config[itemId].Cycle * 1000);
        this.Fish_Data.data[index].itemNum = level;

        FuncCommon.setStorage("Fish_Data", this.Fish_Data);

        // 支线任务 进度
        DMC_Task.instance.addTaskBranchLine("fish", 1, itemId);

        // 每日任务 进度
        DMC_Task.instance.addTaskEveryDay("fish", 1);

        // 成就进度
        DMC_Achievement.instance.progressAddAchievement("fish", 1);

        return 0;// OK
    }

    /**
     * 快速 完成 水产
     * @param index 类型ID
     * @param type 0默认视频加速 1宝石加速
     */
    FastFish(index: number, type: number = 0) {
        if (type == 1) {
            /** 物品ID */
            let itemId = this.Fish_Data.data[index].itemId;
            let quickenTime = BasicsConfig.Item_config[itemId].quicken * 1000;
            let endTime = this.Fish_Data.data[index].endTime;
            let gem = Math.ceil((endTime - GameData.instance.TimeServer) / quickenTime);
            if (GameData.instance.MasterData.GameGem < gem)
                return 1;   // 宝石不足

            //修改宝石
            GameData.instance.setGameGem(0 - gem);
        }

        this.Fish_Data.data[index].state = 2;
        this.Fish_Data.data[index].endTime = GameData.instance.TimeServer;

        FuncCommon.setStorage("Fish_Data", this.Fish_Data);
        return 0;// OK
    }

    /**
     * 收获 水产
     * @param index 类型ID
     * @param multiple 倍率
     */
    collectFish(index: number, multiple: number) {
        /** 产出 数量 */
        let Val = this.Fish_Data.data[index].itemNum * multiple;
        if ((DMA_StorageRoom.instance.ViewResidualCapacity()) < Val)
            return 1;  // 仓库容量不足

        let itemId = this.Fish_Data.data[index].itemId;
        DMA_StorageRoom.instance.ModifyNum(itemId, Val);

        this.Fish_Data.data[index].state = 0;
        this.Fish_Data.data[index].endTime = GameData.instance.TimeServer;
        FuncCommon.setStorage("Fish_Data", this.Fish_Data);

        return 0;// OK
    }

    /**
     * 视频收获需要先判断仓库容量
     * @param index 类型ID
     * @returns 
     */
    VideoCollectCapacity(index: number) {
        let Val = this.Fish_Data.data[index].itemNum * 2;
        if ((DMA_StorageRoom.instance.ViewResidualCapacity()) < Val)
            return false;  // 仓库容量不足
        return true;  // 仓库容量充足
    }


}
