import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";
import { DMC_Task } from "./DMC_Task";


/** 厨房 */
export class DMA_KitchenRoom {

    /** 实例化对象 */
    private static _New: DMA_KitchenRoom;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMA_KitchenRoom();
        }
        return this._New;
    }

    /** 位购买数量 */
    BuyData: Array<number> = [];

    /** 加工数据 */
    MachiningData: Array<Array<{

        /**  状态  0-等待中 1-加工中  2-成熟未收获 */
        state: number,

        /** 开始时间 */
        start: number,

        /** 结束时间  */
        endTime: number,

        /** 成熟周期 单位秒 */
        cycle: number,

        /** 产出 物品 id  */
        id: string,

        /** 产出 物品  数量 */
        num: number,

    }>> = [];


    /** 初始化 厨房 */
    initKitchenRoom(): void {

        let nameArr = Object.keys(GameData.instance.kitchen_sortItem);
        let len1 = nameArr.length;
        for (let index = 0; index < len1; index++) {
            this.BuyData[index] = 3;
            this.MachiningData[index] = [];
        }

        this.BuyData = FuncCommon.getStorage("KitchenRoomBuyData", this.BuyData);
        this.MachiningData = FuncCommon.getStorage("KitchenRoomMachiningData", this.MachiningData);

        cc.log(`%c 厨房 加工数据`, 'font-size : 12px ; color : #FF0F00 ;', this.BuyData);
        cc.log(`%c 厨房 位置数据`, 'font-size : 12px ; color : #FF0F00 ;', this.MachiningData);

    }

    /** 升级厨房 */
    UpKitchenRoom() {
        /** 升级价格 */
        let UpCash = RoomConfig.KitchenRoom_config[GameData.instance.MasterData.KitchenRoomLevel + 1].Price;
        if (GameData.instance.MasterData.GameCash < UpCash)
            return 1;  // 钞票 不足

        /** 升级材料 */
        let UpMaterial = RoomConfig.KitchenRoom_config[GameData.instance.MasterData.KitchenRoomLevel + 1].material;
        for (const key in UpMaterial) {
            if (UpMaterial[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
                return 2;  // 材料 不足
            }
        }

        if (RoomConfig.KitchenRoom_config[GameData.instance.MasterData.KitchenRoomLevel + 1].UnlockLevel > GameData.instance.MasterData.MainRoomLevel)
            return 3;  // 主房等级不足

        /** 扣除材料 */
        for (const key in UpMaterial) {
            DMA_StorageRoom.instance.ModifyNum(key, 0 - UpMaterial[key]);
        }

        //扣除 钞票
        GameData.instance.setGameCash(0 - UpCash);

        GameData.instance.MasterData.KitchenRoomLevel += 1;
        FuncCommon.setStorage("MasterData", GameData.instance.MasterData);

        /** 主线任务 进度 */
        DMC_Task.instance.addTaskThread("kitchen");

        GameSDK.postEvent2("kitchen_level", GameData.instance.MasterData.KitchenRoomLevel + 1);

        return 0;  // ok
    }

    /** 厨房 是否满级 */
    isMaxKitchenRoom(): boolean {

        /** 最大等级 */
        let MaxLevel = RoomConfig.KitchenRoom_config.length;
        if (GameData.instance.MasterData.KitchenRoomLevel >= MaxLevel - 1)
            return true;

        return false;
    }



    /**
     * 购买加工位
     * @param IndexID 类型
     * @param PosID 位置ID
     */
    BuyKitchenRoom(IndexID: number, PosID: number): 0 | 1 | 2 | 3 | 4 | 5 {
        let len1 = this.BuyData.length;
        if (IndexID >= len1)
            return 1; // 无此类别

        if (PosID >= 10)
            return 2; // 位置超出

        if (PosID == (this.BuyData[IndexID] - 1))
            return 3; // 无需重复购买

        if (PosID != this.BuyData[IndexID])
            return 4; // 请按顺序购买

        let gem = RoomConfig.KitchenRoomPosUnlock_config[PosID];
        if (GameData.instance.MasterData.GameGem < gem)
            return 5; // 宝石不足

        // 修改 宝石
        GameData.instance.setGameGem(0 - gem);

        this.BuyData[IndexID] += 1;
        FuncCommon.setStorage("KitchenRoomBuyData", this.BuyData);
        FuncCommon.setStorage("KitchenRoomMachiningData", this.MachiningData);
        return 0; // 宝石不足
    }

    /**
     * 开始加工
     * @param IndexID 类别ID
     * @param Id 食物ID
     */
    StartMaking(IndexID: number, Id: string) {
        let len1 = this.BuyData[IndexID];
        let len2 = this.MachiningData[IndexID].length;
        if (len2 == len1 || len2 == 10)
            return 1;// 无位置
        let material = BasicsConfig.Item_config[Id].material;
        for (const key in material) {
            if (material[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
                return 2;  // 材料 不足
            }
        }
        /** 扣除材料 */
        for (const key in material) {
            DMA_StorageRoom.instance.ModifyNum(key, 0 - material[key]);
        }
        /** 加工周期 */
        let matureCycle = BasicsConfig.Item_config[Id].Cycle * 1000;
        if (GameData.instance.IsGuidePattern == true) //   引导模式 
        {
            matureCycle = 1000;
        }

        /**  产出数量*/
        let OutputNum = 1;
        if (len2 == 0) // 空队列
        {
            this.MachiningData[IndexID].push({
                state: 1,
                start: GameData.instance.TimeServer,
                endTime: GameData.instance.TimeServer + matureCycle,
                cycle: matureCycle,
                id: Id,
                num: OutputNum,
            });
        }
        else // 需要排队
        {
            let start_Time = this.MachiningData[IndexID][len2 - 1].endTime > GameData.instance.TimeServer ? this.MachiningData[IndexID][len2 - 1].endTime : GameData.instance.TimeServer;
            this.MachiningData[IndexID].push({
                state: start_Time <= GameData.instance.TimeServer ? 1 : 0,
                start: start_Time,
                endTime: start_Time + matureCycle,
                cycle: matureCycle,
                id: Id,
                num: OutputNum,
            });
        }
        FuncCommon.setStorage("KitchenRoomMachiningData", this.MachiningData);


        // 支线任务 进度
        DMC_Task.instance.addTaskBranchLine("kitchen", 1, Id);

        // 每日任务 进度
        DMC_Task.instance.addTaskEveryDay("kitchen", 1);

        // 成就进度
        DMC_Achievement.instance.progressAddAchievement("kitchen", 1);


        return 0;  // OK
    }

    /**
     * 加速
     * @param IndexID 类型
     * @param PosID 位置ID
     */
    FastMaking(IndexID: number, PosID: number) {

        cc.log("加速", IndexID, PosID);
        let gem = 0;
        if (this.MachiningData[IndexID][PosID].endTime > GameData.instance.TimeServer) {
            let time = this.MachiningData[IndexID][PosID].endTime - GameData.instance.TimeServer;
            let quickenTime = BasicsConfig.Item_config[this.MachiningData[IndexID][PosID].id].quicken * 1000;
            gem = Math.ceil(time / quickenTime);

            if (GameData.instance.MasterData.GameGem < gem)
                return 1; // 宝石不足
        }

        if (gem > 0)  // 修改 宝石
        {
            GameData.instance.setGameGem(0 - gem);
        }


        this.MachiningData[IndexID][PosID].state = 2;
        this.MachiningData[IndexID][PosID].start = GameData.instance.TimeServer;
        this.MachiningData[IndexID][PosID].endTime = GameData.instance.TimeServer;
        this.MachiningData[IndexID][PosID].cycle = 0;

        // 重新计算队列
        let len = this.MachiningData[IndexID].length;
        for (let TT = PosID + 1; TT < len; TT++) {
            if (TT == PosID + 1)  // 下一个主动开始
            {
                this.MachiningData[IndexID][TT].state = 1;

            }

            if (this.MachiningData[IndexID][TT].start > GameData.instance.TimeServer) // 还未开始
            {
                this.MachiningData[IndexID][TT].start = this.MachiningData[IndexID][TT - 1].endTime;
                this.MachiningData[IndexID][TT].endTime = this.MachiningData[IndexID][TT - 1].endTime + this.MachiningData[IndexID][TT].cycle;
            }
            else if (this.MachiningData[IndexID][TT].start <= GameData.instance.TimeServer && GameData.instance.TimeServer < this.MachiningData[IndexID][TT].endTime) // 已开始 未结束
            {
                this.MachiningData[IndexID][TT].state = 1;
            }
            else if (GameData.instance.TimeServer >= this.MachiningData[IndexID][TT].endTime) // 已结束
            {
                this.MachiningData[IndexID][TT].state = 2;
            }
        }
        FuncCommon.setStorage("KitchenRoomMachiningData", this.MachiningData);
        cc.log("加速", this.MachiningData[IndexID]);
        return 0;  // OK
    }

    /** 收获
     * @param IndexID 类型
     * @param PosID 位置ID
     * @param StoreNow 是否立即储存
     */
    colheitaMaking(IndexID: number, PosID: number, StoreNow: boolean = true) {
        let num = this.MachiningData[IndexID][PosID].num;
        if (DMA_StorageRoom.instance.ViewResidualCapacity() < num)
            return 1;  // 仓库容量不足
        DMA_StorageRoom.instance.ModifyNum(this.MachiningData[IndexID][PosID].id, num);
        this.MachiningData[IndexID].splice(PosID, 1);
        if (StoreNow == true) {
            FuncCommon.setStorage("KitchenRoomMachiningData", this.MachiningData);
        }
        return 0; // ok
    }

    /**
     * 一键收获
     * @param IndexID 类型
     * @param isVideo true视频 false普通
     * @param multiples 倍率
     */
    OneClickColheitaMaking(IndexID: number, isVideo: boolean, multiples: number) {

        let len = this.MachiningData[IndexID].length;
        if (isVideo == false) {
            let len = this.MachiningData[IndexID].length;
            let count = 0;
            for (let index = len - 1; index >= 0; index--) {
                if (this.MachiningData[IndexID][index].state == 2 || GameData.instance.TimeServer >= this.MachiningData[IndexID][index].endTime) {
                    count += this.MachiningData[IndexID][index].num * multiples;
                }
            }

            if (count == 0)
                return 2;// 加工未完成

            if (DMA_StorageRoom.instance.ViewResidualCapacity() < count)
                return 1;  // 仓库容量不足
        }

        for (let index = len - 1; index >= 0; index--) {
            if (this.MachiningData[IndexID][index].state == 2 || GameData.instance.TimeServer >= this.MachiningData[IndexID][index].endTime) {
                DMA_StorageRoom.instance.ModifyNum(this.MachiningData[IndexID][index].id, this.MachiningData[IndexID][index].num * multiples);
                this.MachiningData[IndexID].splice(index, 1);
            }
        }
        FuncCommon.setStorage("KitchenRoomMachiningData", this.MachiningData);
        return 0; // ok

    }

    /**
     * 视频收获需要先判断仓库容量
     * @param index 类型ID
     * @returns 
     */
    VideoCollectCapacity(IndexID: number) {
        let len = this.MachiningData[IndexID].length;
        let count = 0;
        for (let index = len - 1; index >= 0; index--) {
            if (this.MachiningData[IndexID][index].state == 2 || GameData.instance.TimeServer >= this.MachiningData[IndexID][index].endTime) {
                count += this.MachiningData[IndexID][index].num * 2;
            }
        }
        if (count == 0)
            return 1;// 加工未完成

        if (DMA_StorageRoom.instance.ViewResidualCapacity() < count)
            return 2;  // 仓库容量不足

        return 0;  // OK
    }




}
