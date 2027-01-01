import { UI_Events } from "../../View/currency/UI_Events";
import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { AuxiliaryConfig } from "../M_config/AuxiliaryConfig";

/** 成就  */
export class DMC_Achievement {

    /** 实例化对象 */
    private static _New: DMC_Achievement;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new DMC_Achievement();
        }
        return this._New;
    }

    /** 成就数据 */
    Achievement_Data: {
        [propertys: string]: {
            /** 索引 */
            key: string,
            /** 总 进度 */
            index: number,
            /** 奖励 */
            reward: number,
            /** 需求 */
            need: number,
            /** 进度 */
            progress: number,
        }
    } = {}


    /** 初始化 成就 */
    initAchievement(): void {
        for (const key in AuxiliaryConfig.configAchievement) {
            if (this.Achievement_Data.hasOwnProperty(key) == false) {
                this.Achievement_Data[key] = {
                    key: key,
                    index: 0,
                    reward: AuxiliaryConfig.configAchievement[key].reward[0],
                    need: AuxiliaryConfig.configAchievement[key].need[0],
                    progress: 0
                }
            }
        }

        this.Achievement_Data = FuncCommon.getStorage("Achievement_Data", this.Achievement_Data);
        cc.log(`%c 成就 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Achievement_Data);

    }

    /** 排序 */
    SortAchievement() {

        let store = false;
        // 配置增加了长度了
        for (let key in this.Achievement_Data) {
            if (this.Achievement_Data[key].reward == -1 && this.Achievement_Data[key].index < AuxiliaryConfig.configAchievement[key].reward.length) {
                store = true;
                this.Achievement_Data[key].need = AuxiliaryConfig.configAchievement[key].need[this.Achievement_Data[key].index];
                this.Achievement_Data[key].reward = AuxiliaryConfig.configAchievement[key].reward[this.Achievement_Data[key].index];
            }
        }
        if (store) {
            FuncCommon.setStorage("Achievement_Data", this.Achievement_Data);
        }


        let type1 = [];
        let type2 = [];
        let type3 = [];
        // 分类排序
        for (let key in this.Achievement_Data) {
            if (this.Achievement_Data[key].reward == -1) // 全部完成
            {
                type3.push(this.Achievement_Data[key]);
            }
            else // 进行中
            {
                if (this.Achievement_Data[key].progress >= this.Achievement_Data[key].need) // 当前 成就 已完成 
                {
                    type1.push(this.Achievement_Data[key])
                }
                else if (this.Achievement_Data[key].progress < this.Achievement_Data[key].need) // 当前 成就  未完成 
                {
                    type2.push(this.Achievement_Data[key])
                }
            }
        }

        // 未完成通过进度再次排序
        for (let i = 0, l = type2.length; i < l - 1; i++) {
            for (let j = i + 1; j < l; j++) {
                if ((type2[i].progress / type2[i].need) < (type2[j].progress / type2[j].need)) {
                    let tem = type2[i];
                    type2[i] = type2[j];
                    type2[j] = tem;
                }
            }
        }

        /** 合并数组 */
        let keyArr = [...type1, ...type2, ...type3];
        cc.log(`%c 成就排序后的 数据`, 'font-size : 12px ; color : #FF0F00 ;', keyArr)
        return keyArr;
    }

    /**
     * 追加进度 成就
     * @param key 
     * @param value 
     * @returns 
     * @explain farming 耕地 次数  🙆🏻‍♂️
     * @explain orchard 果园 次数  🙆🏻‍♂️
     * @explain farm 养殖 次数  🙆🏻‍♂️
     * @explain fish 水产 次数  🙆🏻‍♂️
     * @explain flowers 种花 次数   🙆🏻‍♂️
     * 
     * @explain kitchen 厨房加工次数    🙆🏻‍♂️
     * @explain delivery 货运站次数    🙆🏻‍♂️
     * @explain freight 物流次数    🙆🏻‍♂️
     * @explain canteen 小卖部接待客人  🙆🏻‍♂️
     * @explain messHall 食堂加工次数  🙆🏻‍♂️
     * 
     * @explain haveDinner 食堂接待客人  🙆🏻‍♂️
     * @explain pickUp 捡拾垃圾次数   🙆🏻‍♂️
     * @explain exchange 垃圾兑换次数   🙆🏻‍♂️
     * @explain collection 垃圾回收次数   🙆🏻‍♂️
     * @explain goOut 赶集 次数 🙆🏻‍♂️
     * 
     * @explain purchase 赶集 采购商品次数    🙆🏻‍♂️
     * @explain buy 赶集 购买稀有次数    🙆🏻‍♂️
     * @explain sell 赶集 出售物品次数 🙆🏻‍♂️
     * 
     */
    progressAddAchievement(key: string, value: number): void {
        if (this.Achievement_Data.hasOwnProperty(key) == true) // 不存在
        {
            if (this.Achievement_Data[key].reward != -1 && this.Achievement_Data[key].index < AuxiliaryConfig.configAchievement[key].reward.length) // 成就未完成
            {
                this.Achievement_Data[key].progress += value;
                FuncCommon.setStorage("Achievement_Data", this.Achievement_Data);
            }
        }

        UI_Events.instance.emitEvents("Achievement_HongDianTips");
    }

    /**
     * 领取奖励 成就
     * @param key 
     * @param multiples 
     */
    receiveRewardsAchievement(key: string, multiples: number) {

        //修改宝石
        GameData.instance.setGameGem(this.Achievement_Data[key].reward * multiples);

        this.Achievement_Data[key].index += 1;
        if (this.Achievement_Data[key].index < AuxiliaryConfig.configAchievement[key].reward.length) // 下一项
        {
            this.Achievement_Data[key].need = AuxiliaryConfig.configAchievement[key].need[this.Achievement_Data[key].index];
            this.Achievement_Data[key].reward = AuxiliaryConfig.configAchievement[key].reward[this.Achievement_Data[key].index];
        }
        else  // / 最后一项
        {
            this.Achievement_Data[key].need = -1;
            this.Achievement_Data[key].reward = -1;
        }

        FuncCommon.setStorage("Achievement_Data", this.Achievement_Data);

        UI_Events.instance.emitEvents("Achievement_HongDianTips");

    }

    /** 是否存在奖励 未领取 成就 */
    isCompleteAchievement(): boolean {
        for (const key in this.Achievement_Data) {
            if (this.Achievement_Data[key].progress >= this.Achievement_Data[key].need && this.Achievement_Data[key].reward != -1) // 已完成未领取 
            {
                return true;
            }
        }
        return false;
    }


}