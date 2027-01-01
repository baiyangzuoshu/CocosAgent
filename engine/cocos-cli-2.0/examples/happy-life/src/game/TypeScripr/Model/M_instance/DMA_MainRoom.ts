
import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_GoOut } from "./DMA_GoOut";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Task } from "./DMC_Task";

/** 主房 */
export class DMA_MainRoom {

    /** 实例化对象 */
    private static _New: DMA_MainRoom;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMA_MainRoom();
        }
        return this._New;
    }


    /** 升级 主房 */
    UpMainRoom(): 0 | 1 | 2 {

        /** 升级价格 */
        let UpCash = RoomConfig.MainRoom_config[GameData.instance.MasterData.MainRoomLevel + 1].Price;

        if (GameData.instance.MasterData.GameCash < UpCash)
            return 1;  // 钞票 不足

        /** 升级材料 */
        let UpMaterial = RoomConfig.MainRoom_config[GameData.instance.MasterData.MainRoomLevel + 1].material;
        for (const key in UpMaterial) {
            if (UpMaterial[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
                return 2;  // 材料 不足
            }
        }

        /** 扣除材料 */
        for (const key in UpMaterial) {
            DMA_StorageRoom.instance.ModifyNum(key, 0 - UpMaterial[key]);
        }

        //扣除 钞票
        GameData.instance.setGameCash(0 - UpCash);

        GameData.instance.MasterData.MainRoomLevel += 1;
        FuncCommon.setStorage("MasterData", GameData.instance.MasterData);
        GameData.instance.UnlockedItems();

        if (GameData.instance.MasterData.MainRoomLevel >= RoomConfig.goOutunlockLevel) // 解锁外出功能
        {
            DMA_GoOut.instance.UnlockedGoods();
            if (GameData.instance.MasterData.MainRoomLevel == RoomConfig.goOutunlockLevel) // 解锁外出功能
            {
                DMA_GoOut.instance.GenerateSellGoods();
            }
        }

        /** 主线任务 进度 */
        DMC_Task.instance.addTaskThread("level");

        GameSDK.postEvent2("mainhouse_level", GameData.instance.MasterData.MainRoomLevel + 1);

        return 0;  // ok
    }

    /** 主房 是否满级 */
    isMaxMainRoom(): boolean {

        /** 最大等级 */
        let MaxLevel = RoomConfig.MainRoom_config.length;

        /** 当前等级 */
        let level = GameData.instance.MasterData.MainRoomLevel + 1;

        if (level >= MaxLevel)
            return true;

        return false;
    }

}
