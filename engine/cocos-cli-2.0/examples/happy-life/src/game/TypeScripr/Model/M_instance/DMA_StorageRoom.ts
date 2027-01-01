
import { UI_Events } from "../../View/currency/UI_Events";
import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { BasicsConfig } from "../M_config/BasicsConfig";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";

/** 库房 */
export class DMA_StorageRoom {

    /** 实例化对象 */
    private static _New: DMA_StorageRoom;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMA_StorageRoom();
        }
        return this._New;
    }

    /** 库房数据 */
    StorageRoomList: {
        /** 物品标识ID */
        [propertys: string]: number
    } = {};


    /** 初始化 库房 */
    initStorageRoom(): void {
        this.StorageRoomList = FuncCommon.getStorage("StorageRoomList", this.StorageRoomList);

        if (JSON.stringify(this.StorageRoomList) == "{}")  // 首次 需要初始化数据
        {
            if (this.StorageRoomList.hasOwnProperty("material_MuCai") == false) {
                this.StorageRoomList["material_MuCai"] = 30000;
            }
            if (this.StorageRoomList.hasOwnProperty("material_DaoCao") == false) {
                this.StorageRoomList["material_DaoCao"] = 30000;
            }
            if (this.StorageRoomList.hasOwnProperty("material_ShaZi") == false) {
                this.StorageRoomList["material_ShaZi"] = 30000;
            }
            if (this.StorageRoomList.hasOwnProperty("farming_XiaoMai") == false) {
                this.StorageRoomList["farming_XiaoMai"] = 5;
            }
            if (this.StorageRoomList.hasOwnProperty("noodle_ManTou") == false) {
                this.StorageRoomList["noodle_ManTou"] = 3;
            }
            if (this.StorageRoomList.hasOwnProperty("noodle_HuaJuan") == false) {
                this.StorageRoomList["noodle_HuaJuan"] = 2;
            }
            FuncCommon.setStorage("StorageRoomList", this.StorageRoomList);
        }


        // for (const key in BasicsConfig.Item_config) {
        //     if (this.StorageRoomList.hasOwnProperty(key) == false) {
        //         if (key == "material_MuCai" || key == "material_DaoCao" || key == "material_ShaZi") {
        //             this.StorageRoomList[key] = 3210;
        //         } else {
        //             this.StorageRoomList[key] = 0;
        //         }
        //     }
        // }

        cc.log(`%c 库房 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.StorageRoomList);
    }

    /**  查看库房剩余容量  */
    ViewResidualCapacity() {

        /** 物品总数量 */
        let temTotal = this.ViewItemTotal();

        /** 库房等级 */
        let level = GameData.instance.MasterData.StorageRoomLevel;

        /** 库房容量 */
        let Capacity = RoomConfig.StorageRoom_config[level].capacity;

        return (Capacity - temTotal);
    }

    /**
     * 查看物品数量
     * @param key 物品标识ID
     */
    ViewItemNumber(key: string): number {
        if (this.StorageRoomList.hasOwnProperty(key) == false) // 不存在
        {
            return 0;
        }
        else // 存在
        {
            return this.StorageRoomList[key];
        }
    }


    /** 查看库房物品总量 */
    ViewItemTotal() {
        /** 计数 */
        let count = 0;
        for (const key in this.StorageRoomList) {
            if (this.StorageRoomList.hasOwnProperty(key) == true) // 存在
            {
                if (BasicsConfig.Item_config[key].Type != "material" && BasicsConfig.Item_config[key].Type != "stall") // 不包含材料 且 小卖部
                {
                    count += this.StorageRoomList[key];
                }
            }
        }
        return count;
    }

    /**
     * 修改物品数量
     * @param key 物品标识ID
     * @param val  数量
     * @param StoreNow  是否立即存储 默认true
     */
    ModifyNum(key: string, val: number, StoreNow: boolean = true): void {

        if (val > 0)  // 增加
        {
            if (this.StorageRoomList.hasOwnProperty(key) == true) // 存在
            {
                this.StorageRoomList[key] += val;
            }
            else  // 不存在
            {
                this.StorageRoomList[key] = val;
            }
        }
        else if (val < 0) // 减少
        {
            if (this.StorageRoomList.hasOwnProperty(key) == true)  // 存在
            {
                this.StorageRoomList[key] += val;
                if (this.StorageRoomList[key] <= 0) {
                    // 数量为零时 移除此项
                    delete this.StorageRoomList[key];
                }
            }
        }

        if (StoreNow == true) {
            FuncCommon.setStorage("StorageRoomList", this.StorageRoomList);
        }

        if (GameData.instance.unlockItem.indexOf(key) != -1)  // 存在
        {
            UI_Events.instance.emitEvents("FreightStation_HongDianTips");
            UI_Events.instance.emitEvents("DeliverGoods_HongDianTips");
        }
    }


    /** 升级库房 */
    UpgradeStorageRoom() {

        let level = GameData.instance.MasterData.StorageRoomLevel + 1;

        if (level >= RoomConfig.StorageRoom_config.length)
            return 1;  // 等级 已满

        let UpCash = RoomConfig.StorageRoom_config[level].Price

        if (GameData.instance.MasterData.GameCash < UpCash)
            return 2;  // 钞票 不足

        let material = RoomConfig.StorageRoom_config[level].material;
        for (const key in material) {
            if (material[key] > this.ViewItemNumber(key)) {
                return 3;  // 材料 不足
            }
        }

        //扣除 钞票
        GameData.instance.setGameCash(0 - UpCash);

        //扣除 材料
        for (const key in material) {
            this.ModifyNum(key, 0 - material[key]);
        }

        GameData.instance.MasterData.StorageRoomLevel += 1;
        FuncCommon.setStorage("MasterData", GameData.instance.MasterData);

        GameSDK.postEvent2("warehouse_level", GameData.instance.MasterData.StorageRoomLevel + 1);

        return 0;  // ok

    }

}
