import { GameData } from "../M_Basics/GameData"
import { RoomConfig } from "./RoomConfig"

/** 周边 配置*/
export class AuxiliaryConfig {

    /** 签到奖励配置 */
    static config7DaySignIn = [
        { gem: 5 },
        { gem: 10 },
        { gem: 15 },
        { gem: 20 },
        { gem: 25 },
        { gem: 30 },
        { gem: 30, material: { material_MuCai: 10, material_DaoCao: 10, material_ShaZi: 10 } },
    ]


    /** 成就配置 */
    static configAchievement: {
        [propertys: string]: {
            /**需求 */
            need: Array<number>,
            /**奖励 */
            reward: Array<number>,
        }
    } = {


            /** 耕地 次数 */        "farming": { need: [10, 50, 100, 500, 1000, 5000, 10000], reward: [3, 6, 9, 12, 15, 18, 21] },
            /** 果园 次数 */        "orchard": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },
            /** 养殖 次数 */        "farm": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },
            /** 水产 次数 */        "fish": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },
            /** 种花 次数 */        "flowers": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },

            /**厨房加工次数*/    "kitchen": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },
            /** 货运站次数 */        "delivery": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },
            /**物流次数*/               "freight": { need: [10, 50, 100, 500, 1000], reward: [5, 10, 15, 20, 25] },
            /**小卖部接待客人*/    "canteen": { need: [10, 50, 100, 500, 1000, 5000, 10000], reward: [3, 6, 9, 12, 15, 18, 21] },
            /**食堂加工次数*/    "messHall": { need: [10, 50, 100, 500, 1000, 5000, 10000], reward: [3, 6, 9, 12, 15, 18, 21] },

            /**食堂接待客人*/    "haveDinner": { need: [10, 50, 100, 500, 1000, 5000, 10000], reward: [3, 6, 9, 12, 15, 18, 21] },
            /**捡拾垃圾次数*/    "pickUp": { need: [10, 50, 100, 500, 1000, 5000, 10000], reward: [3, 6, 9, 12, 15, 18, 21] },
            /**垃圾兑换次数*/    "exchange": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },
            /**垃圾回收次数*/    "collection": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },
            /** 赶集 次数 */        "goOut": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },

            /** 赶集 采购商品次数 */        "purchase": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },
            /** 赶集 购买稀有次数 */        "buy": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },
            /** 赶集 出售物品次数 */        "sell": { need: [10, 50, 100, 500, 1000], reward: [3, 6, 9, 12, 15] },




            // /** 耕地 次数 */        "farming": { need: [1, 2, 3, 4, 5, 6, 7], reward: [3, 6, 9, 12, 15, 18, 21] },
            // /** 果园 次数 */        "orchard": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },
            // /** 养殖 次数 */        "farm": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },
            // /** 水产 次数 */        "fish": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },
            // /** 种花 次数 */        "flowers": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },

            // /**厨房加工次数*/    "kitchen": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },
            // /** 货运站次数 */        "delivery": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },
            // /**物流次数*/               "freight": { need: [1, 2, 3, 4, 5], reward: [5, 10, 15, 20, 25] },
            // /**小卖部接待客人*/    "canteen": { need: [1, 2, 3, 4, 5, 6, 7], reward: [3, 6, 9, 12, 15, 18, 21] },
            // /**食堂加工次数*/    "messHall": { need: [1, 2, 3, 4, 5, 6, 7], reward: [3, 6, 9, 12, 15, 18, 21] },

            // /**食堂接待客人*/    "haveDinner": { need: [1, 2, 3, 4, 5, 6, 7], reward: [3, 6, 9, 12, 15, 18, 21] },
            // /**捡拾垃圾次数*/    "pickUp": { need: [1, 2, 3, 4, 5, 6, 7], reward: [3, 6, 9, 12, 15, 18, 21] },
            // /**垃圾兑换次数*/    "exchange": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },
            // /**垃圾回收次数*/    "collection": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },
            // /** 赶集 次数 */        "goOut": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },

            // /** 赶集 采购商品次数 */        "purchase": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },
            // /** 赶集 购买稀有次数 */        "buy": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },
            // /** 赶集 出售物品次数 */        "sell": { need: [1, 2, 3, 4, 5], reward: [3, 6, 9, 12, 15] },



        }

    /** 主线任务 配置 */
    static taskThread_config: Array<{

        /** 计数 */
        index: number,

        /** 任务类型 */
        type: string,

        /**数量要求  */
        target: number,

        /**奖励 钞票 */
        rewardCash: number,

        /**奖励 宝石 */
        rewardGem: number,

        /**奖励 材料 */
        rewardMaterial: {

            /** 木材 */
            material_MuCai: number,

            /** 石头 */
            material_DaoCao: number,

            /** 粘土 */
            material_ShaZi: number,
        }
    }> = []


    /** 初始化主线任务数据 */
    static initTaskThread(): void {
        let count = 0;
        let Block = function (type: string, target: number) {
            this.taskThread_config[count] = {
                index: count,
                type: type,
                target: target,
                rewardCash: (750 + (50 * Math.floor(count / 2))) * GameData.instance.basePrice_Task,
                rewardGem: 3,
                rewardMaterial: {
                    material_MuCai: 1,
                    material_DaoCao: 1,
                    material_ShaZi: 1,
                },
            }
            count++;
        }.bind(this);


        let len = RoomConfig.MainRoom_config.length;
        for (let index = 0; index < len; index++) {

            if (index > 0) {
                Block("level", index + 1);
            }

            let object: { [propertys: string]: any } = RoomConfig.MainRoom_config[index].facility;
            for (const key in object) {
                if (key == "farming" || key == "farm" || key == "orchard" || key == "fish" || key == "flowers") {
                    if (object[key] != -1) {
                        Block(key, object[key]);
                    }
                } else {
                    if (object[key] != -1) {
                        Block(key, object[key] + 1);
                    }
                }
            }
        }


        cc.log(`%c 主线任务 配置`, ' font-size : 8px ; color : #888000 ;', this.taskThread_config);

    }

    /** 支线 任务 */
    static taskBranchLine_config: {
        [propertys: string]: {
            /**数量要求  */
            target: Array<number>,

            /** 解锁等级 */
            unlockLevel: number,
        }
    } = {
            /**1 耕地种植次数 */
            "farming": { target: [5, 10], unlockLevel: 0 },

            /**2 果园种植次数 */
            "orchard": { target: [5, 10], unlockLevel: 8 },

            /**3 花园种植次数 */
            "flowers": { target: [5, 10], unlockLevel: 13 },

            /**4 水产次数 */
            "fish": { target: [5, 10], unlockLevel: 12 },

            /**5 养殖次数 */
            "farm": { target: [5, 10], unlockLevel: 2 },

            /**6 厨房加工次数 */
            "kitchen": { target: [5, 10], unlockLevel: 0 },

            /**7 货运站送货次数 */
            "delivery": { target: [1, 3], unlockLevel: 0 },

            /**8 食堂加工次数 */
            "messHall": { target: [10, 20], unlockLevel: 21 },

            /**9 物流送货次数 */
            "freight": { target: [1, 3], unlockLevel: 5 },

            /**10 小卖部接待客人 */
            "canteen": { target: [10, 20], unlockLevel: 9 },

            /**11 食堂接待客人 */
            "haveDinner": { target: [10, 20], unlockLevel: 22 },

            /**12 垃圾回收次数 */
            "collection": { target: [1, 3], unlockLevel: 9 },

            /**13 赶集次数 */
            "goOut": { target: [1, 3], unlockLevel: 8 },
        }


    /** 每日 任务 */
    static configEverydayTask: {
        [propertys: string]: {
            /**数量要求 */
            target: number,
            /**奖励  宝石*/
            reward: number,
            /** 视频立即完成 */
            Complete: boolean,
            /** 解锁等级 */
            unlock: number,

        }
    } = {
        /** 观看视频广告次数10条 */       "video": { target: 10, reward: 5, unlock: 0, Complete: false },
        /** 游戏时长达到30分钟 */           "time": { target: 30, reward: 5, unlock: 0, Complete: false },
        /** 耕地 次数 */                            "farming": { target: 50, reward: 3, unlock: 0, Complete: true },
        /** 果园 次数 */                            "orchard": { target: 20, reward: 3, unlock: 8, Complete: true },
        /** 养殖 次数 */                            "farm": { target: 20, reward: 3, unlock: 2, Complete: true },

        /** 水产 次数 */                            "fish": { target: 10, reward: 3, unlock: 12, Complete: true },
        /** 种花 次数 */                            "flowers": { target: 10, reward: 3, unlock: 13, Complete: true },
        /**厨房加工次数*/                        "kitchen": { target: 20, reward: 3, unlock: 0, Complete: true },
        /** 货运站次数 */                            "delivery": { target: 5, reward: 3, unlock: 0, Complete: true },
        /** 物流次数 */                                 "freight": { target: 2, reward: 3, unlock: 5, Complete: true },

        /** 小卖部接待客人 */                            "canteen": { target: 50, reward: 3, unlock: 9, Complete: true },
        /** 食堂接待客人 */                            "haveDinner": { target: 50, reward: 3, unlock: 22, Complete: true },
        /** 完成待办事项 */                            "branchLine": { target: 5, reward: 5, unlock: 0, Complete: false },
        /** 消费宝石数量*/                            "gem": { target: 20, reward: 5, unlock: 0, Complete: false },
        /** 垃圾兑换次数 */                            "exchange": { target: 5, reward: 5, unlock: 8, Complete: true },

         /** 赶集 次数 */                               "goOut": { target: 3, reward: 5, unlock: 9, Complete: true },
        }





}
