
import { UI_Events } from "../../View/currency/UI_Events";
import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { AuxiliaryConfig } from "../M_config/AuxiliaryConfig";
import { DMA_StorageRoom } from "./DMA_StorageRoom";

/** 7天签到  */
export class DMD_7DaySignIn {

    /** 实例化对象 */
    private static _New: DMD_7DaySignIn;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMD_7DaySignIn();
        }
        return this._New;
    }


    /** 默认 */
    SignIn7Data = {

        /** 自动弹出 */
        eject: true,

        /** 上次登录时间 */
        LastloginTime: 0,

        /** 连续天数 */
        day: 1,

        /** 奖励领取状态 0未领取 1已领取 */
        getAward: [0, 0, 0, 0, 0, 0, 0]
    }

    /** 7天签到 初始化数据 */
    init7DaySignIn() {

        let func = function () {
            DMD_7DaySignIn.instance.SignIn7Data = {
                /** 自动弹出 */
                eject: true,

                /** 上次登录时间 */
                LastloginTime: GameData.instance.TimeServer,

                /** 连续天数 */
                day: 1,

                /** 奖励领取状态 0未领取 1已领取 */
                getAward: [0, 0, 0, 0, 0, 0, 0]

            }
        };

        this.SignIn7Data = FuncCommon.getStorage("SignIn7Data", this.SignIn7Data);

        if (FuncCommon.isSameDay(this.SignIn7Data.LastloginTime, GameData.instance.TimeServer) == false)  // 新的一天
        {
            this.SignIn7Data.eject = true;

            if (FuncCommon.isContinueDay(this.SignIn7Data.LastloginTime, GameData.instance.TimeServer) == true) // 连续的两天
            {
                this.SignIn7Data.day += 1;
                if (this.SignIn7Data.day > 7) {
                    func();
                }
            }
            else // 不是连续的两天
            {
                func();
            }
        }
        else // 是同一天
        {
            this.SignIn7Data.eject = false;
        }

        this.SignIn7Data.LastloginTime = GameData.instance.TimeServer;

        FuncCommon.setStorage("SignIn7Data", this.SignIn7Data);
        cc.log(`%c 7天连续签到 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.SignIn7Data);

    }

    /** 领取奖励 */
    ReceiveRewards(index: number, multiple: number = 1) {

        if (index == 6) {
            let object = AuxiliaryConfig.config7DaySignIn[index].material;
            for (const key in object) {
                DMA_StorageRoom.instance.ModifyNum(key, object[key] * multiple);
            }
        }

        //增加 宝石
        GameData.instance.setGameGem(AuxiliaryConfig.config7DaySignIn[index].gem * multiple);
        this.SignIn7Data.getAward[index] = 1;

        FuncCommon.setStorage("SignIn7Data", this.SignIn7Data);
        UI_Events.instance.emitEvents("SignIn7_HongDianTips");
    }

    /** 签到 是否存在未领取的奖励 */
    SatisfySignIn7() {
        let len = this.SignIn7Data.day;
        for (let index = 0; index < len; index++) {
            if (this.SignIn7Data.getAward[index] == 0) // 未领取
            {
                return true;
            }
        }

        return false;
    }

}
