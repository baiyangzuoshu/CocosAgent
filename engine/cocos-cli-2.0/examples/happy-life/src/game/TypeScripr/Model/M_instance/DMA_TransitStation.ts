import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Task } from "./DMC_Task";

/** 公交站  */
export class DMA_TransitStation {

    /** 实例化对象 */
    private static _New: DMA_TransitStation;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMA_TransitStation();
        }
        return this._New;
    }

    /** 升级公交站 */
    UpBuyTransitStation() {
        let level = GameData.instance.MasterData.transitStationLevel + 1;

        if (level >= RoomConfig.transitStation_config.length)
            return 1;  // 等级 已满

        if (GameData.instance.MasterData.MainRoomLevel < RoomConfig.transitStation_config[level].unlock)
            return 2;  // 主房等级不足

        let UpCash = RoomConfig.transitStation_config[level].Price

        if (GameData.instance.MasterData.GameCash < UpCash)
            return 3;  // 钞票 不足

        let material = RoomConfig.transitStation_config[level].material;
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

        GameData.instance.MasterData.transitStationLevel += 1;
        FuncCommon.setStorage("MasterData", GameData.instance.MasterData);

        /** 主线任务 进度 */
        DMC_Task.instance.addTaskThread("transitStation");
        

        GameSDK.postEvent2("bus_station_level", GameData.instance.MasterData.transitStationLevel + 1);

        return 0;  // ok
    }



}
