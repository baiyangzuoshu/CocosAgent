import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";

/** 主题  */
export class DME_Theme {

    /** 实例化对象 */
    private static _New: DME_Theme;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DME_Theme();
        }
        return this._New;
    }


    /** 主题 地面 院子围栏 耕地围栏   公路 -1未购买 0已购买 1使用中 */
    Theme_Data: Array<Array<number>> = []

    /** 初始化主题 */
    initTheme() {

        let len1 = RoomConfig.Theme_config.length;
        for (let index = 0; index < len1; index++) {
            let len2 = RoomConfig.Theme_config[index].length;
            this.Theme_Data[index] = [];
            for (let TT = 0; TT < len2; TT++) {
                this.Theme_Data[index][TT] = (TT == 0 ? 1 : -1);
            }
        }

        this.Theme_Data = FuncCommon.getStorage("Theme_Data", this.Theme_Data);
        cc.log(`%c 主题 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Theme_Data);
    }

    /**
     * 购买
     * @param type  类型ID
     * @param index 位置ID
     */
    BuyTheme(type: number, index: number) {
        let UpPrice = RoomConfig.Theme_config[type][index].Price;
        let unlockLevel = RoomConfig.Theme_config[type][index].unlock;

        if (unlockLevel > GameData.instance.MasterData.MainRoomLevel)
            return 1;  // 主房等级不足

        if (RoomConfig.Theme_config[type][index].PriceType == 0) {
            if (GameData.instance.MasterData.GameCash < UpPrice)
                return 2;  // 钞票 不足

            //扣除 钞票
            GameData.instance.setGameCash(0 - UpPrice);

        } else {
            if (GameData.instance.MasterData.GameGem < UpPrice)
                return 3;  //  宝石不足

            //扣除 宝石
            GameData.instance.setGameGem(0 - UpPrice);
        }


        let ID: number = this.Theme_Data[type].indexOf(1);
        if (ID != -1) {
            this.Theme_Data[type][ID] = 0;
        }

        this.Theme_Data[type][index] = 1;


        FuncCommon.setStorage("Theme_Data", this.Theme_Data);

        let count = 0;
        let len = this.Theme_Data[type].length
        for (let TT = 0; TT < len; TT++) {
            if (this.Theme_Data[type][TT] != -1) {
                count += 1;
            }
        }
        GameSDK.postEvent3("theme_count", type, count);

        return 0;  // OK

    }

    /**
     * 使用
     * @param type  类型ID
     * @param index 位置ID
     */
    useTheme(type: number, index: number) {

        let ID: number = this.Theme_Data[type].indexOf(1);
        if (ID != -1) {
            this.Theme_Data[type][ID] = 0;
        }

        this.Theme_Data[type][index] = 1;

        FuncCommon.setStorage("Theme_Data", this.Theme_Data);
        return 0;  // OK

    }



}