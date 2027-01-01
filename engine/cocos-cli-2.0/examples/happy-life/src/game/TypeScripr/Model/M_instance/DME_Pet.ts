import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { RoomConfig } from "../M_config/RoomConfig";

/** 宠物  */
export class DME_Pet {

    /** 实例化对象 */
    private static _New: DME_Pet;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DME_Pet();
        }
        return this._New;
    }

    Pet_Data: Array<number> = [];

    /** 初始化 宠物 */
    initPet(): void {

        this.Pet_Data = FuncCommon.getStorage("Pet_Data", [0, 0, 0]);
        cc.log(`%c 宠物 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Pet_Data);
    }


    /** 购买宠物 */
    BuyPet(index: number) {
        let Price = RoomConfig.Pet_config[index].gem;
        if (GameData.instance.MasterData.GameGem < Price)
            return 1;  // 宝石


        // 修改宝石
        GameData.instance.setGameGem(0 - Price);
        this.Pet_Data[index] = 1;
        FuncCommon.setStorage("Pet_Data", this.Pet_Data );
        return 0;  // OK

    }

}