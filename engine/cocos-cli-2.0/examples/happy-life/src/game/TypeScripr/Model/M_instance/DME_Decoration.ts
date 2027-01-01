import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";

/** 装饰  */
export class DME_Decoration {

    /** 实例化对象 */
    private static _New: DME_Decoration;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DME_Decoration();
        }
        return this._New;
    }


    /** 装饰 -1未购买 0已购买 1使用中 */
    Decoration_Data: Array<Array<number>> = [];

    /** 初始化装饰 */
    initDecoration() {
        let len1 = RoomConfig.Decoration_config.length;
        for (let index = 0; index < len1; index++) {
            let len2 = RoomConfig.Decoration_config[index].length;
            this.Decoration_Data[index] = [];
            for (let TT = 0; TT < len2; TT++) {
                this.Decoration_Data[index][TT] = -1;
            }

        }
        this.Decoration_Data = FuncCommon.getStorage("Decoration_Data", this.Decoration_Data);
        cc.log(`%c 装饰 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Decoration_Data);
    }

    /**
     * 购买
     * @param type  类型ID
     * @param index 位置ID
     */
    BuyDecoration(type: number, index: number) {
        let unlockLevel = RoomConfig.Decoration_config[type][index].unlock;
        if (unlockLevel > GameData.instance.MasterData.MainRoomLevel)
            return 1;  // 主房等级不足

        let UpPrice = RoomConfig.Decoration_config[type][index].Price;
        if (GameData.instance.MasterData.GameCash < UpPrice)
            return 2;  // 钞票 不足

        //扣除 钞票
        GameData.instance.setGameCash(0 - UpPrice);

        let ID: number = this.Decoration_Data[type].indexOf(1);
        if (ID != -1) {
            this.Decoration_Data[type][ID] = 0;
        }

        this.Decoration_Data[type][index] = 1;

        FuncCommon.setStorage("Decoration_Data", this.Decoration_Data);

        let count = 0;
        let len = this.Decoration_Data[type].length
        for (let TT = 0; TT < len; TT++) {
            if (this.Decoration_Data[type][TT] != -1) {
                count += 1;
            }
        }
        GameSDK.postEvent3("decration_count", type, count);


        return 0;  // OK
    }

    /**
     * 使用
     * @param type  类型ID
     * @param index 位置ID
     */
    useDecoration(type: number, index: number) {

        let ID: number = this.Decoration_Data[type].indexOf(1);
        if (ID != -1) {
            this.Decoration_Data[type][ID] = 0;
        }

        this.Decoration_Data[type][index] = 1;

        FuncCommon.setStorage("Decoration_Data", this.Decoration_Data);
        return 0;  // OK



    }



}