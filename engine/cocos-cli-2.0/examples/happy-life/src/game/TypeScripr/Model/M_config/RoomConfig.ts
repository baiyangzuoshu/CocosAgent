/** 建筑房子 配置*/
export class RoomConfig {


    /** 层级设定 */
    static zIndexObj: {
        [propertys: string]: {
            url: string,
            zIndex?: number,
        }
    } = {
        // ↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓ 建筑 ↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓
        /** 厨房 */         KitchenRoomPre: { url: "Prefab/infrastructure/KitchenRoomPre" },
        /** 主房 */         MainRoomPre: { url: "Prefab/infrastructure/MainRoomPre" },
        /** 库房 */         StorageRoomPre: { url: "Prefab/infrastructure/StorageRoomPre" },
        /** 食堂 */         MessHallStationPre: { url: "Prefab/infrastructure/MessHallStationPre", },
        /** 小卖部 */       CanteenPre: { url: "Prefab/infrastructure/CanteenPre" },
        /** 垃圾站 */       RarbageStationPre: { url: "Prefab/infrastructure/RarbageStationPre" },
        /** 货运站 */       FreightStationPre: { url: "Prefab/infrastructure/FreightStationPre" },
        /** 送货 */         DeliverGoodsPre: { url: "Prefab/infrastructure/DeliverGoodsPre" },
        /** 公交站 */       TransitStationPre: { url: "Prefab/infrastructure/TransitStationPre" },
        /** 建筑升级 */     UpgradeBuildingPre: { url: "Prefab/infrastructure/UpgradeBuildingPre" },

        // ↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓ 种养殖 ↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓
        /**购买建造  */     BuildPurchasePre: { url: "Prefab/Planting_Breeding/BuildPurchasePre" },
        /**开始 养殖 */     FarmPre: { url: "Prefab/Planting_Breeding/FarmPre" },
        /**开始 水产  */    FishPre: { url: "Prefab/Planting_Breeding/FishPre" },
        // ↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓ 菜单 ↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓
        /** 成就 */         ChengJiuPre: { url: "Prefab/menu/ChengJiuPre" },
        /** 设置*/          SheZhiPre: { url: "Prefab/menu/SheZhiPre" },
        /** 建造 */         JianZaoPre: { url: "Prefab/menu/JianZaoPre" },
        /** 外出 */         goOut1Pre: { url: "Prefab/goOut/goOut1Pre" },
        /** 外出 */         goOut2Pre: { url: "Prefab/goOut/goOut2Pre" },
        /** 外出 */         goOutStockPre: { url: "Prefab/goOut/goOutStockPre" },
        /** 签到  */         QianDaoPre: { url: "Prefab/menu/QianDaoPre" },
        /** 任务 */         RenWuPre: { url: "Prefab/menu/RenWuPre" },
        /** 视频奖励(气球) */         BalloonRewardsPre: { url: "Prefab/BalloonRewardsPre" },
        /** 视频奖励 0宝石 1钞票  2材料 3体力 */         VideoRewardsPre: { url: "Prefab/VideoRewardsPre" },
        }

    /** 主房 配置 */
    static MainRoom_config: Array<MainRoomConfigInterface> = [

        { level: 0, Price: 0, material: { material_MuCai: 0, material_DaoCao: 0, material_ShaZi: 0, }, facility: { farming: 3, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 1, Price: 1600, material: { material_MuCai: 1, material_DaoCao: 1, material_ShaZi: 1, }, facility: { farming: 4, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 2, Price: 3600, material: { material_MuCai: 2, material_DaoCao: 2, material_ShaZi: 2, }, facility: { farming: 5, farm: 1, orchard: -1, fish: -1, flowers: -1, freightStation: 1, transitStation: -1, kitchen: 1, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 3, Price: 6400, material: { material_MuCai: 3, material_DaoCao: 3, material_ShaZi: 3, }, facility: { farming: 6, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 4, Price: 10000, material: { material_MuCai: 4, material_DaoCao: 4, material_ShaZi: 4, }, facility: { farming: 7, farm: 2, orchard: -1, fish: -1, flowers: -1, freightStation: 2, transitStation: 0, kitchen: 2, canteen: 0, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },

        { level: 5, Price: 14400, material: { material_MuCai: 5, material_DaoCao: 5, material_ShaZi: 5, }, facility: { farming: 8, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 6, Price: 19600, material: { material_MuCai: 6, material_DaoCao: 6, material_ShaZi: 6, }, facility: { farming: 9, farm: 3, orchard: -1, fish: -1, flowers: -1, freightStation: 3, transitStation: 1, kitchen: 3, canteen: 1, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 7, Price: 25600, material: { material_MuCai: 7, material_DaoCao: 7, material_ShaZi: 7, }, facility: { farming: 10, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 0, rarbageStation: -1, messHallStation: -1, } },
        { level: 8, Price: 32400, material: { material_MuCai: 8, material_DaoCao: 8, material_ShaZi: 8, }, facility: { farming: 11, farm: 4, orchard: 1, fish: -1, flowers: -1, freightStation: 4, transitStation: 2, kitchen: 4, canteen: 2, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 9, Price: 40000, material: { material_MuCai: 9, material_DaoCao: 9, material_ShaZi: 9, }, facility: { farming: 12, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 1, rarbageStation: 0, messHallStation: -1, } },

        { level: 10, Price: 48400, material: { material_MuCai: 10, material_DaoCao: 10, material_ShaZi: 10, }, facility: { farming: 13, farm: 5, orchard: 2, fish: -1, flowers: -1, freightStation: 5, transitStation: 3, kitchen: 5, canteen: 3, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 11, Price: 57600, material: { material_MuCai: 11, material_DaoCao: 11, material_ShaZi: 11, }, facility: { farming: 14, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 2, rarbageStation: 1, messHallStation: -1, } },
        { level: 12, Price: 67600, material: { material_MuCai: 12, material_DaoCao: 12, material_ShaZi: 12, }, facility: { farming: 15, farm: 6, orchard: 3, fish: 1, flowers: -1, freightStation: 6, transitStation: 4, kitchen: 6, canteen: 4, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 13, Price: 78400, material: { material_MuCai: 13, material_DaoCao: 13, material_ShaZi: 13, }, facility: { farming: 16, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 3, rarbageStation: 2, messHallStation: -1, } },
        { level: 14, Price: 90000, material: { material_MuCai: 14, material_DaoCao: 14, material_ShaZi: 14, }, facility: { farming: 17, farm: -1, orchard: 4, fish: 2, flowers: -1, freightStation: 7, transitStation: 5, kitchen: 7, canteen: 5, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },

        { level: 15, Price: 102000, material: { material_MuCai: 15, material_DaoCao: 15, material_ShaZi: 15, }, facility: { farming: 18, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 4, rarbageStation: 3, messHallStation: -1, } },
        { level: 16, Price: 115600, material: { material_MuCai: 16, material_DaoCao: 16, material_ShaZi: 16, }, facility: { farming: 19, farm: -1, orchard: 5, fish: 3, flowers: 1, freightStation: 8, transitStation: 6, kitchen: 8, canteen: 6, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 17, Price: 129600, material: { material_MuCai: 17, material_DaoCao: 17, material_ShaZi: 17, }, facility: { farming: 20, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 5, rarbageStation: 4, messHallStation: -1, } },
        { level: 18, Price: 144400, material: { material_MuCai: 18, material_DaoCao: 18, material_ShaZi: 18, }, facility: { farming: 21, farm: -1, orchard: 6, fish: 4, flowers: 2, freightStation: 9, transitStation: 7, kitchen: 9, canteen: 7, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 19, Price: 160000, material: { material_MuCai: 19, material_DaoCao: 19, material_ShaZi: 19, }, facility: { farming: 22, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 6, rarbageStation: 5, messHallStation: -1, } },

        { level: 20, Price: 174600, material: { material_MuCai: 20, material_DaoCao: 20, material_ShaZi: 20, }, facility: { farming: 23, farm: -1, orchard: 7, fish: -1, flowers: 3, freightStation: -1, transitStation: 8, kitchen: 10, canteen: 8, deliverGoods: -1, rarbageStation: -1, messHallStation: -1, } },
        { level: 21, Price: 193600, material: { material_MuCai: 21, material_DaoCao: 21, material_ShaZi: 21, }, facility: { farming: 24, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 7, rarbageStation: 6, messHallStation: 0, } },
        { level: 22, Price: 211600, material: { material_MuCai: 22, material_DaoCao: 22, material_ShaZi: 22, }, facility: { farming: -1, farm: -1, orchard: 8, fish: -1, flowers: 4, freightStation: -1, transitStation: 9, kitchen: 11, canteen: 9, deliverGoods: -1, rarbageStation: -1, messHallStation: 1, } },
        { level: 23, Price: 230400, material: { material_MuCai: 23, material_DaoCao: 23, material_ShaZi: 23, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 8, rarbageStation: 7, messHallStation: 2, } },
        { level: 24, Price: 250000, material: { material_MuCai: 24, material_DaoCao: 24, material_ShaZi: 24, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: 5, freightStation: -1, transitStation: 10, kitchen: 12, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: 3, } },

        { level: 25, Price: 270400, material: { material_MuCai: 25, material_DaoCao: 25, material_ShaZi: 25, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 9, rarbageStation: 8, messHallStation: 4, } },
        { level: 26, Price: 291600, material: { material_MuCai: 26, material_DaoCao: 26, material_ShaZi: 26, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: 6, freightStation: -1, transitStation: 11, kitchen: 13, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: 5 } },
        { level: 27, Price: 313600, material: { material_MuCai: 27, material_DaoCao: 27, material_ShaZi: 27, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 10, rarbageStation: 9, messHallStation: 6, } },
        { level: 28, Price: 336400, material: { material_MuCai: 28, material_DaoCao: 28, material_ShaZi: 28, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: 12, kitchen: 14, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: 7, } },
        { level: 29, Price: 360000, material: { material_MuCai: 29, material_DaoCao: 29, material_ShaZi: 29, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 11, rarbageStation: -1, messHallStation: 8, } },

        { level: 30, Price: 384400, material: { material_MuCai: 30, material_DaoCao: 30, material_ShaZi: 30, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: 13, kitchen: 15, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: 9, } },
        { level: 31, Price: 409600, material: { material_MuCai: 31, material_DaoCao: 31, material_ShaZi: 31, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 12, rarbageStation: -1, messHallStation: 10, } },
        { level: 32, Price: 435600, material: { material_MuCai: 32, material_DaoCao: 32, material_ShaZi: 32, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: 14, kitchen: 16, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: 11, } },
        { level: 33, Price: 462400, material: { material_MuCai: 33, material_DaoCao: 33, material_ShaZi: 33, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 13, rarbageStation: -1, messHallStation: 12, } },
        { level: 34, Price: 490000, material: { material_MuCai: 34, material_DaoCao: 34, material_ShaZi: 34, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: 17, canteen: -1, deliverGoods: -1, rarbageStation: -1, messHallStation: 13, } },

        { level: 35, Price: 518400, material: { material_MuCai: 35, material_DaoCao: 35, material_ShaZi: 35, }, facility: { farming: -1, farm: -1, orchard: -1, fish: -1, flowers: -1, freightStation: -1, transitStation: -1, kitchen: -1, canteen: -1, deliverGoods: 14, rarbageStation: -1, messHallStation: 14, } },

    ];

    /** 耕田 配置 */
    static farming_config: Array<{
        /** 解锁等级 */
        unlock: number,
        /** 解锁价格 */
        Price: number,
    }> = [
            { unlock: 0, Price: 0 },
            { unlock: 0, Price: 200 },
            { unlock: 0, Price: 300 },
            { unlock: 1, Price: 400 },
            { unlock: 2, Price: 500 },

            { unlock: 3, Price: 600 },
            { unlock: 4, Price: 700 },
            { unlock: 5, Price: 800 },
            { unlock: 6, Price: 900 },
            { unlock: 7, Price: 1000 },

            { unlock: 8, Price: 1100 },
            { unlock: 9, Price: 1200 },
            { unlock: 10, Price: 1300 },
            { unlock: 11, Price: 1400 },
            { unlock: 12, Price: 1500 },

            { unlock: 13, Price: 1600 },
            { unlock: 14, Price: 1700 },
            { unlock: 15, Price: 1800 },
            { unlock: 16, Price: 1900 },
            { unlock: 17, Price: 2000 },

            { unlock: 18, Price: 2100 },
            { unlock: 19, Price: 2200 },
            { unlock: 20, Price: 2300 },
            { unlock: 21, Price: 2400 },
        ];

    /** 养殖场 配置 */
    static farm_config: Array<{
        /** 养殖物品ID */
        itemId: string,
        /** 解锁等级 */
        unlock: number,
        /** 升级价格*/
        UpPrice: Array<number>,
    }> = [
            { itemId: "farm_JiDan", unlock: 2, UpPrice: [5000, 30, 60, 90,], },
            { itemId: "farm_NiuNai", unlock: 4, UpPrice: [10000, 30, 60, 90,], },
            { itemId: "farm_ZhuRou", unlock: 6, UpPrice: [15000, 30, 60, 90,], },
            { itemId: "farm_JiRou", unlock: 8, UpPrice: [20000, 30, 60, 90,], },
            { itemId: "farm_YangRou", unlock: 10, UpPrice: [25000, 30, 60, 90,], },
            { itemId: "farm_FengMi", unlock: 12, UpPrice: [30000, 30, 60, 90,], },
        ];

    /** 果园 配置 */
    static orchard_config: Array<{
        /** 解锁等级 */
        unlock: number,
        /** 解锁价格 */
        Price: number,
    }> = [
            { unlock: 8, Price: 1000 },
            { unlock: 10, Price: 2000 },
            { unlock: 12, Price: 3000 },
            { unlock: 14, Price: 4000 },

            { unlock: 16, Price: 5000 },
            { unlock: 18, Price: 6000 },
            { unlock: 20, Price: 7000 },
            { unlock: 22, Price: 8000 },
        ];

    /** 水产 配置 */
    static fish_config: Array<{
        /** 解锁等级 */
        unlock: number,
        /** 升级价格*/
        UpPrice: Array<number>,
    }> = [
            { unlock: 12, UpPrice: [20000, 40, 80, 120], },
            { unlock: 14, UpPrice: [40000, 40, 80, 120], },
            { unlock: 16, UpPrice: [60000, 40, 80, 120], },
            { unlock: 18, UpPrice: [80000, 40, 80, 120], },
        ];

    /** 花园 配置 */
    static flowers_config: Array<{
        /** 解锁等级 */
        unlock: number,
        /** 解锁价格 */
        Price: number,
    }> = [
            { unlock: 16, Price: 10000, },
            { unlock: 18, Price: 20000, },
            { unlock: 20, Price: 30000, },
            { unlock: 22, Price: 40000, },
            { unlock: 24, Price: 50000, },
            { unlock: 26, Price: 60000, },
        ];

    /** 货运站 配置 */
    static freightStation_config: Array<{
        /** 货运站 等级 */
        level: number,
        /** 升级 价格 */
        Price: number,
        /** 升级 材料 */
        material: {
            /** 木材 */
            material_MuCai: number,
            /** 砖头 */
            material_DaoCao: number,
            /** 水泥 */
            material_ShaZi: number,
        },
        /** 收益增加 % */
        Income: number,
        /** 订单个数  */
        Num: number,
        /** 订单周期 单位秒 */
        Cycle: number,
        /** 解锁等级 */
        unlock: number,
    }> = [
            { level: 0, Price: 0, unlock: 0, material: { material_MuCai: 1, material_DaoCao: 1, material_ShaZi: 1, }, Income: 0, Num: 5, Cycle: 120 },
            { level: 1, Price: 9000, unlock: 2, material: { material_MuCai: 2, material_DaoCao: 2, material_ShaZi: 2, }, Income: 10, Num: 6, Cycle: 115 },
            { level: 2, Price: 18000, unlock: 4, material: { material_MuCai: 3, material_DaoCao: 3, material_ShaZi: 3, }, Income: 20, Num: 7, Cycle: 110 },
            { level: 3, Price: 30000, unlock: 6, material: { material_MuCai: 4, material_DaoCao: 4, material_ShaZi: 4, }, Income: 30, Num: 8, Cycle: 105 },
            { level: 4, Price: 45000, unlock: 8, material: { material_MuCai: 5, material_DaoCao: 5, material_ShaZi: 5, }, Income: 40, Num: 9, Cycle: 100 },

            { level: 5, Price: 63000, unlock: 10, material: { material_MuCai: 6, material_DaoCao: 6, material_ShaZi: 6, }, Income: 50, Num: 10, Cycle: 95 },
            { level: 6, Price: 84000, unlock: 12, material: { material_MuCai: 7, material_DaoCao: 7, material_ShaZi: 7, }, Income: 60, Num: 11, Cycle: 90 },
            { level: 7, Price: 108000, unlock: 14, material: { material_MuCai: 8, material_DaoCao: 8, material_ShaZi: 8, }, Income: 70, Num: 12, Cycle: 85 },
            { level: 8, Price: 135000, unlock: 16, material: { material_MuCai: 9, material_DaoCao: 9, material_ShaZi: 9, }, Income: 80, Num: 13, Cycle: 80 },
            { level: 9, Price: 165000, unlock: 18, material: { material_MuCai: 10, material_DaoCao: 10, material_ShaZi: 10, }, Income: 90, Num: 14, Cycle: 75 },

        ];

    /** 货运站 车  配置 */
    static freightStationCar_config: Array<{
        /** 购买 价格 */
        Price: number,
        /** 容量 */
        capacity: number,
        /** 奖励材料 */
        material: {
            /** 木材 */
            material_MuCai: number,
            /** 砖头 */
            material_DaoCao: number,
            /** 水泥 */
            material_ShaZi: number,
        }
        /** 运输时间 */
        Cycle: number,
        /** 解锁等级 */
        unlock: number,
    }> = [
            { Price: 0, Cycle: 120, capacity: 20, material: { material_MuCai: 1, material_DaoCao: 1, material_ShaZi: 1, }, unlock: 0 },
            { Price: 10000, Cycle: 110, capacity: 30, material: { material_MuCai: 1, material_DaoCao: 1, material_ShaZi: 1, }, unlock: 3 },
            { Price: 30000, Cycle: 100, capacity: 40, material: { material_MuCai: 1, material_DaoCao: 1, material_ShaZi: 1, }, unlock: 6 },
            { Price: 80000, Cycle: 90, capacity: 50, material: { material_MuCai: 1, material_DaoCao: 1, material_ShaZi: 1, }, unlock: 9 },
            { Price: 180000, Cycle: 80, capacity: 60, material: { material_MuCai: 1, material_DaoCao: 1, material_ShaZi: 1, }, unlock: 12 },
            { Price: 320000, Cycle: 70, capacity: 70, material: { material_MuCai: 1, material_DaoCao: 1, material_ShaZi: 1, }, unlock: 15 },
        ];

    /** 公交站 配置 */
    static transitStation_config: Array<{
        /** 公交站 等级 */
        level: number,
        /** 升级 价格 */
        Price: number,
        /** 解锁等级 */
        unlock: number,
        /** 升级 材料 */
        material: {
            /** 木材 */
            material_MuCai: number,
            /** 砖头 */
            material_DaoCao: number,
            /** 水泥 */
            material_ShaZi: number,
        },
        /** 乘客 数量  */
        numGuest: number,
        /** 运输周期 单位秒 */
        Cycle: number,
    }> = [
            { level: 0, Price: 9000, unlock: 4, material: { material_MuCai: 1, material_DaoCao: 1, material_ShaZi: 1, }, numGuest: 6, Cycle: 120 },
            { level: 1, Price: 18000, unlock: 6, material: { material_MuCai: 2, material_DaoCao: 2, material_ShaZi: 2, }, numGuest: 7, Cycle: 115 },
            { level: 2, Price: 30000, unlock: 8, material: { material_MuCai: 3, material_DaoCao: 3, material_ShaZi: 3, }, numGuest: 8, Cycle: 110 },
            { level: 3, Price: 45000, unlock: 10, material: { material_MuCai: 4, material_DaoCao: 4, material_ShaZi: 4, }, numGuest: 9, Cycle: 105 },
            { level: 4, Price: 63000, unlock: 12, material: { material_MuCai: 5, material_DaoCao: 5, material_ShaZi: 5, }, numGuest: 10, Cycle: 100 },

            { level: 5, Price: 84000, unlock: 14, material: { material_MuCai: 6, material_DaoCao: 6, material_ShaZi: 6, }, numGuest: 11, Cycle: 95 },
            { level: 6, Price: 108000, unlock: 16, material: { material_MuCai: 7, material_DaoCao: 7, material_ShaZi: 7, }, numGuest: 12, Cycle: 90 },
            { level: 7, Price: 135000, unlock: 18, material: { material_MuCai: 8, material_DaoCao: 8, material_ShaZi: 8, }, numGuest: 13, Cycle: 85 },
            { level: 8, Price: 165000, unlock: 20, material: { material_MuCai: 9, material_DaoCao: 9, material_ShaZi: 9, }, numGuest: 14, Cycle: 80 },
            { level: 9, Price: 198000, unlock: 22, material: { material_MuCai: 10, material_DaoCao: 10, material_ShaZi: 10, }, numGuest: 15, Cycle: 75 },

            { level: 10, Price: 234000, unlock: 24, material: { material_MuCai: 11, material_DaoCao: 11, material_ShaZi: 11, }, numGuest: 16, Cycle: 70 },
            { level: 11, Price: 273000, unlock: 26, material: { material_MuCai: 12, material_DaoCao: 12, material_ShaZi: 12, }, numGuest: 17, Cycle: 65 },
            { level: 12, Price: 315000, unlock: 28, material: { material_MuCai: 13, material_DaoCao: 13, material_ShaZi: 13, }, numGuest: 18, Cycle: 60 },
            { level: 13, Price: 360000, unlock: 30, material: { material_MuCai: 14, material_DaoCao: 14, material_ShaZi: 14, }, numGuest: 19, Cycle: 55 },
            { level: 14, Price: 408000, unlock: 32, material: { material_MuCai: 15, material_DaoCao: 15, material_ShaZi: 15, }, numGuest: 20, Cycle: 50 },
        ];

    /** 厨房 配置 */
    static KitchenRoom_config: Array<KitchenRoomConfigInterface> = [

        { level: 0, Price: 0, UnlockLevel: 0, material: { material_MuCai: 0, material_DaoCao: 0, material_ShaZi: 0, } },
        { level: 1, Price: 3200, UnlockLevel: 2, material: { material_MuCai: 2, material_DaoCao: 2, material_ShaZi: 2, } },
        { level: 2, Price: 7200, UnlockLevel: 4, material: { material_MuCai: 4, material_DaoCao: 4, material_ShaZi: 4, } },
        { level: 3, Price: 12800, UnlockLevel: 6, material: { material_MuCai: 6, material_DaoCao: 6, material_ShaZi: 6, } },
        { level: 4, Price: 20000, UnlockLevel: 8, material: { material_MuCai: 8, material_DaoCao: 8, material_ShaZi: 8, } },

        { level: 5, Price: 28800, UnlockLevel: 10, material: { material_MuCai: 10, material_DaoCao: 10, material_ShaZi: 10, } },
        { level: 6, Price: 39200, UnlockLevel: 12, material: { material_MuCai: 12, material_DaoCao: 12, material_ShaZi: 12, } },
        { level: 7, Price: 51200, UnlockLevel: 14, material: { material_MuCai: 14, material_DaoCao: 14, material_ShaZi: 14, } },
        { level: 8, Price: 64800, UnlockLevel: 16, material: { material_MuCai: 16, material_DaoCao: 16, material_ShaZi: 16, } },
        { level: 9, Price: 80000, UnlockLevel: 18, material: { material_MuCai: 18, material_DaoCao: 18, material_ShaZi: 18, } },

        { level: 10, Price: 96800, UnlockLevel: 20, material: { material_MuCai: 20, material_DaoCao: 20, material_ShaZi: 20, } },
        { level: 11, Price: 115200, UnlockLevel: 22, material: { material_MuCai: 22, material_DaoCao: 22, material_ShaZi: 22, } },
        { level: 12, Price: 135200, UnlockLevel: 24, material: { material_MuCai: 24, material_DaoCao: 24, material_ShaZi: 24, } },
        { level: 13, Price: 156800, UnlockLevel: 26, material: { material_MuCai: 26, material_DaoCao: 26, material_ShaZi: 26, } },
        { level: 14, Price: 180000, UnlockLevel: 28, material: { material_MuCai: 28, material_DaoCao: 28, material_ShaZi: 28, } },

        { level: 15, Price: 204800, UnlockLevel: 30, material: { material_MuCai: 30, material_DaoCao: 30, material_ShaZi: 30, } },
        { level: 16, Price: 231200, UnlockLevel: 32, material: { material_MuCai: 32, material_DaoCao: 32, material_ShaZi: 32, } },
        { level: 17, Price: 259200, UnlockLevel: 34, material: { material_MuCai: 34, material_DaoCao: 34, material_ShaZi: 34, } },

    ];

    /** 厨房加工位 配置 */
    static KitchenRoomPosUnlock_config: Array<number> = [
        0, 0, 0, 20, 40, 60, 80, 100, 120, 140
    ]

    /** 小卖部 分类解锁 配置 */
    static CanteenSort_config: Array<number> = [0, 2, 5, 8];  // 4  8 14 20 

    /** 小卖部 配置 */
    static Canteen_config: Array<{
        /** 升级价格 */
        Price: number,
        /** 升级 材料 */
        material: {
            /** 木材 */
            material_MuCai: number,
            /** 砖头 */
            material_DaoCao: number,
            /** 水泥 */
            material_ShaZi: number,
        },
        /** 解锁类别 */
        UnlockCategory: Array<string>,
        /** 收入增加 */
        income: number,
        /** 客人购买数量 */
        num: number,
        /** 客人等待时间 */
        waiting: number,
        /** 解锁等级 */
        unlock: number,
    }> = [
            { Price: 24000, material: { material_MuCai: 2, material_DaoCao: 2, material_ShaZi: 2, }, UnlockCategory: [], income: 0, num: 1, waiting: 5, unlock: 4, },
            { Price: 40000, material: { material_MuCai: 4, material_DaoCao: 4, material_ShaZi: 4, }, UnlockCategory: [], income: 10, num: 1, waiting: 4.8, unlock: 6, },
            { Price: 60000, material: { material_MuCai: 6, material_DaoCao: 6, material_ShaZi: 6, }, UnlockCategory: [], income: 20, num: 1, waiting: 4.6, unlock: 8, },
            { Price: 84000, material: { material_MuCai: 8, material_DaoCao: 8, material_ShaZi: 8, }, UnlockCategory: [], income: 30, num: 2, waiting: 4.4, unlock: 10, },
            { Price: 112000, material: { material_MuCai: 10, material_DaoCao: 10, material_ShaZi: 10, }, UnlockCategory: [], income: 40, num: 2, waiting: 4.2, unlock: 12, },

            { Price: 144000, material: { material_MuCai: 12, material_DaoCao: 12, material_ShaZi: 12, }, UnlockCategory: [], income: 50, num: 2, waiting: 4, unlock: 14, },
            { Price: 180000, material: { material_MuCai: 14, material_DaoCao: 14, material_ShaZi: 14, }, UnlockCategory: [], income: 60, num: 3, waiting: 3.8, unlock: 16, },
            { Price: 220000, material: { material_MuCai: 16, material_DaoCao: 16, material_ShaZi: 16, }, UnlockCategory: [], income: 70, num: 3, waiting: 3.6, unlock: 18, },
            { Price: 264000, material: { material_MuCai: 18, material_DaoCao: 18, material_ShaZi: 18, }, UnlockCategory: [], income: 80, num: 3, waiting: 3.4, unlock: 20, },
            { Price: 312000, material: { material_MuCai: 20, material_DaoCao: 20, material_ShaZi: 20, }, UnlockCategory: [], income: 90, num: 4, waiting: 3.2, unlock: 22, }
        ];

    /** 物流中心 解锁配置 */
    static deliverGoodsUnlockLevel = [0, 3, 6, 9, 12];

    /** 物流中心 配置 */
    static deliverGoods_config: Array<{
        /** 货运站 等级 */
        level: number,
        /** 升级 价格 */
        Price: number,
        /** 升级 材料 */
        material: {
            /** 木材 */
            material_MuCai: number,
            /** 砖头 */
            material_DaoCao: number,
            /** 水泥 */
            material_ShaZi: number,
        },
        /** 收益增加 % */
        Income: number,
        /** 订单个数  */
        Num: number,
        /** 订单周期 单位秒 */
        Cycle: number,
        /** 解锁等级 */
        unlock: number,
        /** 加速 时间计算 =1宝石 */
        quicken: number,
    }> = [
            { level: 0, Price: 30000, unlock: 7, material: { material_MuCai: 2, material_DaoCao: 2, material_ShaZi: 2, }, Income: 0, Num: 1, Cycle: 900, quicken: 300 },
            { level: 1, Price: 45000, unlock: 9, material: { material_MuCai: 4, material_DaoCao: 4, material_ShaZi: 4, }, Income: 5, Num: 1, Cycle: 870, quicken: 300 },
            { level: 2, Price: 63000, unlock: 11, material: { material_MuCai: 6, material_DaoCao: 6, material_ShaZi: 6, }, Income: 10, Num: 1, Cycle: 840, quicken: 300 },
            { level: 3, Price: 84000, unlock: 13, material: { material_MuCai: 8, material_DaoCao: 8, material_ShaZi: 8, }, Income: 15, Num: 2, Cycle: 810, quicken: 300 },
            { level: 4, Price: 108000, unlock: 15, material: { material_MuCai: 10, material_DaoCao: 10, material_ShaZi: 10, }, Income: 20, Num: 2, Cycle: 780, quicken: 300 },

            { level: 5, Price: 135000, unlock: 17, material: { material_MuCai: 12, material_DaoCao: 12, material_ShaZi: 12, }, Income: 25, Num: 2, Cycle: 750, quicken: 300 },
            { level: 6, Price: 165000, unlock: 19, material: { material_MuCai: 14, material_DaoCao: 14, material_ShaZi: 14, }, Income: 30, Num: 3, Cycle: 720, quicken: 300 },
            { level: 7, Price: 198000, unlock: 21, material: { material_MuCai: 16, material_DaoCao: 16, material_ShaZi: 16, }, Income: 35, Num: 3, Cycle: 690, quicken: 300 },
            { level: 8, Price: 234000, unlock: 23, material: { material_MuCai: 18, material_DaoCao: 18, material_ShaZi: 18, }, Income: 40, Num: 3, Cycle: 660, quicken: 300 },
            { level: 9, Price: 273000, unlock: 25, material: { material_MuCai: 20, material_DaoCao: 20, material_ShaZi: 20, }, Income: 45, Num: 4, Cycle: 630, quicken: 300 },

            { level: 10, Price: 315000, unlock: 27, material: { material_MuCai: 22, material_DaoCao: 22, material_ShaZi: 22, }, Income: 50, Num: 4, Cycle: 600, quicken: 300 },
            { level: 11, Price: 360000, unlock: 29, material: { material_MuCai: 24, material_DaoCao: 24, material_ShaZi: 24, }, Income: 55, Num: 4, Cycle: 570, quicken: 300 },
            { level: 12, Price: 408000, unlock: 31, material: { material_MuCai: 26, material_DaoCao: 26, material_ShaZi: 26, }, Income: 60, Num: 5, Cycle: 540, quicken: 300 },
            { level: 13, Price: 459000, unlock: 33, material: { material_MuCai: 28, material_DaoCao: 28, material_ShaZi: 28, }, Income: 65, Num: 5, Cycle: 510, quicken: 300 },
            { level: 14, Price: 513000, unlock: 35, material: { material_MuCai: 30, material_DaoCao: 30, material_ShaZi: 30, }, Income: 70, Num: 5, Cycle: 480, quicken: 300 },
        ];

    /** 垃圾站 配置 */
    static rarbageStation_config: Array<{
        /** 垃圾站 等级 */
        level: number,
        /** 升级 价格 */
        Price: number,
        /** 升级 材料 */
        material: {
            /** 木材 */
            material_MuCai: number,
            /** 砖头 */
            material_DaoCao: number,
            /** 水泥 */
            material_ShaZi: number,
        },
        /** 容量 */
        capacity: number,
        /** 收益增加 % */
        Income: number,
        /** 解锁等级 */
        unlock: number,
    }> = [
            { level: 0, Price: 16000, material: { material_MuCai: 2, material_DaoCao: 2, material_ShaZi: 2, }, capacity: 16, Income: 0, unlock: 9, },
            { level: 1, Price: 25000, material: { material_MuCai: 4, material_DaoCao: 4, material_ShaZi: 4, }, capacity: 24, Income: 10, unlock: 11, },
            { level: 2, Price: 36000, material: { material_MuCai: 6, material_DaoCao: 6, material_ShaZi: 6, }, capacity: 32, Income: 20, unlock: 13, },
            { level: 3, Price: 49000, material: { material_MuCai: 8, material_DaoCao: 8, material_ShaZi: 8, }, capacity: 40, Income: 30, unlock: 15, },
            { level: 4, Price: 64000, material: { material_MuCai: 10, material_DaoCao: 10, material_ShaZi: 10, }, capacity: 48, Income: 40, unlock: 17, },

            { level: 5, Price: 81000, material: { material_MuCai: 12, material_DaoCao: 12, material_ShaZi: 12, }, capacity: 56, Income: 50, unlock: 19, },
            { level: 6, Price: 100000, material: { material_MuCai: 14, material_DaoCao: 14, material_ShaZi: 14, }, capacity: 64, Income: 60, unlock: 21, },
            { level: 7, Price: 121000, material: { material_MuCai: 16, material_DaoCao: 16, material_ShaZi: 16, }, capacity: 72, Income: 70, unlock: 23, },
            { level: 8, Price: 144000, material: { material_MuCai: 18, material_DaoCao: 18, material_ShaZi: 18, }, capacity: 80, Income: 80, unlock: 25, },
            { level: 9, Price: 169000, material: { material_MuCai: 20, material_DaoCao: 20, material_ShaZi: 20, }, capacity: 88, Income: 90, unlock: 27, },
        ];

    /** 食堂 配置 */
    static messHallStation_config: Array<{
        /** 食堂 等级 */
        level: number,
        /** 升级 价格 */
        Price: number,
        /** 升级 材料 */
        material: {
            /** 木材 */
            material_MuCai: number,
            /** 砖头 */
            material_DaoCao: number,
            /** 水泥 */
            material_ShaZi: number,
        },
        /** 加工时长*/
        Cycle: number,
        /** 收益增加 % */
        Income: number,
        /** 解锁等级 */
        unlock: number,
    }> = [
            { level: 0, Price: 30000, material: { material_MuCai: 2, material_DaoCao: 2, material_ShaZi: 2, }, Cycle: 30, Income: 0, unlock: 21, },
            { level: 1, Price: 45000, material: { material_MuCai: 4, material_DaoCao: 4, material_ShaZi: 4, }, Cycle: 29, Income: 5, unlock: 22, },
            { level: 2, Price: 63000, material: { material_MuCai: 6, material_DaoCao: 6, material_ShaZi: 6, }, Cycle: 28, Income: 10, unlock: 23, },
            { level: 3, Price: 84000, material: { material_MuCai: 8, material_DaoCao: 8, material_ShaZi: 8, }, Cycle: 27, Income: 15, unlock: 24, },
            { level: 4, Price: 108000, material: { material_MuCai: 10, material_DaoCao: 10, material_ShaZi: 10, }, Cycle: 26, Income: 20, unlock: 25, },

            { level: 5, Price: 135000, material: { material_MuCai: 12, material_DaoCao: 12, material_ShaZi: 12, }, Cycle: 25, Income: 25, unlock: 26, },
            { level: 6, Price: 165000, material: { material_MuCai: 14, material_DaoCao: 14, material_ShaZi: 14, }, Cycle: 24, Income: 30, unlock: 27, },
            { level: 7, Price: 198000, material: { material_MuCai: 16, material_DaoCao: 16, material_ShaZi: 16, }, Cycle: 23, Income: 35, unlock: 28, },
            { level: 8, Price: 234000, material: { material_MuCai: 18, material_DaoCao: 18, material_ShaZi: 18, }, Cycle: 22, Income: 40, unlock: 29, },
            { level: 9, Price: 273000, material: { material_MuCai: 20, material_DaoCao: 20, material_ShaZi: 20, }, Cycle: 21, Income: 45, unlock: 30, },

            { level: 10, Price: 315000, material: { material_MuCai: 22, material_DaoCao: 22, material_ShaZi: 22, }, Cycle: 20, Income: 50, unlock: 31, },
            { level: 11, Price: 360000, material: { material_MuCai: 24, material_DaoCao: 24, material_ShaZi: 24, }, Cycle: 19, Income: 55, unlock: 32, },
            { level: 12, Price: 408000, material: { material_MuCai: 26, material_DaoCao: 26, material_ShaZi: 26, }, Cycle: 18, Income: 60, unlock: 33, },
            { level: 13, Price: 459000, material: { material_MuCai: 28, material_DaoCao: 28, material_ShaZi: 28, }, Cycle: 17, Income: 65, unlock: 34, },
            { level: 14, Price: 513000, material: { material_MuCai: 30, material_DaoCao: 30, material_ShaZi: 30, }, Cycle: 16, Income: 70, unlock: 35, },
        ];

    /** 食堂加工位 配置 */
    static messHallStation_PosUnlock_config: Array<number> = [0, 0, 0, 20, 40, 60, 80, 100, 120, 140];

    /** 食堂 桌椅 配置 */
    static messHallStationTable_config: Array<{
        /** 编号 */
        serial: number,
        /** 价格 类型 0钞票 1宝石*/
        PriceType: number,
        /** 价格 */
        Price: number,
        /** 餐位费 */
        MealFee: number,
        /** 吃饭时间 */
        eatTime: number,
        /** 等待时间 */
        etcTime: number,
        /** 点菜数量 */
        num: number,
        /** 解锁等级(食堂等级) */
        unlock: number,
    }> = [
            { serial: 0, PriceType: 0, Price: 0, MealFee: 0, eatTime: 10, etcTime: 10, num: 1, unlock: 0 },
            { serial: 1, PriceType: 0, Price: 4000, MealFee: 0, eatTime: 9.5, etcTime: 9.5, num: 1, unlock: 1 },
            { serial: 2, PriceType: 0, Price: 9000, MealFee: 0, eatTime: 9, etcTime: 9, num: 1, unlock: 2 },
            { serial: 3, PriceType: 0, Price: 16000, MealFee: 0, eatTime: 8.5, etcTime: 8.5, num: 1, unlock: 3 },
            { serial: 4, PriceType: 0, Price: 25000, MealFee: 0, eatTime: 8, etcTime: 8, num: 1, unlock: 4 },

            { serial: 5, PriceType: 0, Price: 36000, MealFee: 0, eatTime: 7.5, etcTime: 7.5, num: 1, unlock: 5 },
            { serial: 6, PriceType: 0, Price: 49000, MealFee: 0, eatTime: 7, etcTime: 7, num: 2, unlock: 6 },
            { serial: 7, PriceType: 0, Price: 64000, MealFee: 0, eatTime: 6.5, etcTime: 6.5, num: 2, unlock: 7 },
            { serial: 8, PriceType: 0, Price: 81000, MealFee: 0, eatTime: 6, etcTime: 6, num: 2, unlock: 8 },
            { serial: 9, PriceType: 1, Price: 200, MealFee: 100, eatTime: 4, etcTime: 3, num: 3, unlock: 0 },
        ];

    /** 库房 配置 */
    static StorageRoom_config: Array<StorageRoomConfigInterface> = [
        { level: 0, Price: 0, capacity: 100 - 30, material: { material_MuCai: 0, material_DaoCao: 0, material_ShaZi: 0, } },
        { level: 1, Price: 400, capacity: 120 - 30, material: { material_MuCai: 1, material_DaoCao: 1, material_ShaZi: 1, } },
        { level: 2, Price: 900, capacity: 140 - 30, material: { material_MuCai: 2, material_DaoCao: 2, material_ShaZi: 2, } },
        { level: 3, Price: 1600, capacity: 160 - 30, material: { material_MuCai: 3, material_DaoCao: 3, material_ShaZi: 3, } },
        { level: 4, Price: 2500, capacity: 180 - 30, material: { material_MuCai: 4, material_DaoCao: 4, material_ShaZi: 4, } },

        { level: 5, Price: 3600, capacity: 200 - 30, material: { material_MuCai: 5, material_DaoCao: 5, material_ShaZi: 5, } },
        { level: 6, Price: 4900, capacity: 220 - 30, material: { material_MuCai: 6, material_DaoCao: 6, material_ShaZi: 6, } },
        { level: 7, Price: 6400, capacity: 240 - 30, material: { material_MuCai: 7, material_DaoCao: 7, material_ShaZi: 7, } },
        { level: 8, Price: 8100, capacity: 260 - 30, material: { material_MuCai: 8, material_DaoCao: 8, material_ShaZi: 8, } },
        { level: 9, Price: 10000, capacity: 280 - 30, material: { material_MuCai: 9, material_DaoCao: 9, material_ShaZi: 9, } },

        { level: 10, Price: 12100, capacity: 300 - 30, material: { material_MuCai: 10, material_DaoCao: 10, material_ShaZi: 10, } },
        { level: 11, Price: 14400, capacity: 320 - 30, material: { material_MuCai: 11, material_DaoCao: 11, material_ShaZi: 11, } },
        { level: 12, Price: 16900, capacity: 340 - 30, material: { material_MuCai: 12, material_DaoCao: 12, material_ShaZi: 12, } },
        { level: 13, Price: 19600, capacity: 360 - 30, material: { material_MuCai: 13, material_DaoCao: 13, material_ShaZi: 13, } },
        { level: 14, Price: 22500, capacity: 380 - 30, material: { material_MuCai: 14, material_DaoCao: 14, material_ShaZi: 14, } },

        { level: 15, Price: 25600, capacity: 400 - 30, material: { material_MuCai: 15, material_DaoCao: 15, material_ShaZi: 15, } },
        { level: 16, Price: 28900, capacity: 420 - 30, material: { material_MuCai: 16, material_DaoCao: 16, material_ShaZi: 16, } },
        { level: 17, Price: 32400, capacity: 440 - 30, material: { material_MuCai: 17, material_DaoCao: 17, material_ShaZi: 17, } },
        { level: 18, Price: 36100, capacity: 460 - 30, material: { material_MuCai: 18, material_DaoCao: 18, material_ShaZi: 18, } },
        { level: 19, Price: 40000, capacity: 480 - 30, material: { material_MuCai: 19, material_DaoCao: 19, material_ShaZi: 19, } },

        { level: 20, Price: 44100, capacity: 520 - 30, material: { material_MuCai: 20, material_DaoCao: 20, material_ShaZi: 20, } },
        { level: 21, Price: 48400, capacity: 560 - 30, material: { material_MuCai: 21, material_DaoCao: 21, material_ShaZi: 21, } },
        { level: 22, Price: 53900, capacity: 600 - 30, material: { material_MuCai: 22, material_DaoCao: 22, material_ShaZi: 22, } },
        { level: 23, Price: 57600, capacity: 640 - 30, material: { material_MuCai: 23, material_DaoCao: 23, material_ShaZi: 23, } },
        { level: 24, Price: 62500, capacity: 680 - 30, material: { material_MuCai: 24, material_DaoCao: 24, material_ShaZi: 24, } },

        { level: 25, Price: 67600, capacity: 720 - 30, material: { material_MuCai: 25, material_DaoCao: 25, material_ShaZi: 25, } },
        { level: 26, Price: 72900, capacity: 760 - 30, material: { material_MuCai: 26, material_DaoCao: 26, material_ShaZi: 26, } },
        { level: 27, Price: 78400, capacity: 800 - 30, material: { material_MuCai: 27, material_DaoCao: 27, material_ShaZi: 27, } },
        { level: 28, Price: 84100, capacity: 840 - 30, material: { material_MuCai: 28, material_DaoCao: 28, material_ShaZi: 28, } },
        { level: 29, Price: 90000, capacity: 880 - 30, material: { material_MuCai: 29, material_DaoCao: 29, material_ShaZi: 29, } },

        { level: 30, Price: 96100, capacity: 920 - 30, material: { material_MuCai: 30, material_DaoCao: 30, material_ShaZi: 30, } },
        { level: 31, Price: 102400, capacity: 960 - 30, material: { material_MuCai: 31, material_DaoCao: 31, material_ShaZi: 31, } },
        { level: 32, Price: 108900, capacity: 1000 - 30, material: { material_MuCai: 32, material_DaoCao: 32, material_ShaZi: 32, } },
        { level: 33, Price: 115600, capacity: 1040 - 30, material: { material_MuCai: 33, material_DaoCao: 33, material_ShaZi: 33, } },
        { level: 34, Price: 122500, capacity: 1080 - 30, material: { material_MuCai: 34, material_DaoCao: 34, material_ShaZi: 34, } },

        { level: 35, Price: 129600, capacity: 1120 - 30, material: { material_MuCai: 35, material_DaoCao: 35, material_ShaZi: 35, } },
        { level: 36, Price: 136900, capacity: 1160 - 30, material: { material_MuCai: 36, material_DaoCao: 36, material_ShaZi: 36, } },
        { level: 37, Price: 144400, capacity: 1200 - 30, material: { material_MuCai: 37, material_DaoCao: 37, material_ShaZi: 37, } },
        { level: 38, Price: 152100, capacity: 1240 - 30, material: { material_MuCai: 38, material_DaoCao: 38, material_ShaZi: 38, } },
        { level: 39, Price: 160000, capacity: 1280 - 30, material: { material_MuCai: 39, material_DaoCao: 39, material_ShaZi: 39, } },

        { level: 40, Price: 168100, capacity: 1340 - 30, material: { material_MuCai: 40, material_DaoCao: 40, material_ShaZi: 40, } },
        { level: 41, Price: 176400, capacity: 1400 - 30, material: { material_MuCai: 41, material_DaoCao: 41, material_ShaZi: 41, } },
        { level: 42, Price: 184900, capacity: 1460 - 30, material: { material_MuCai: 42, material_DaoCao: 42, material_ShaZi: 42, } },
        { level: 43, Price: 193600, capacity: 1520 - 30, material: { material_MuCai: 43, material_DaoCao: 43, material_ShaZi: 43, } },
        { level: 44, Price: 202500, capacity: 1580 - 30, material: { material_MuCai: 44, material_DaoCao: 44, material_ShaZi: 44, } },

        { level: 45, Price: 211600, capacity: 1640 - 30, material: { material_MuCai: 45, material_DaoCao: 45, material_ShaZi: 45, } },
        { level: 46, Price: 220900, capacity: 1700 - 30, material: { material_MuCai: 46, material_DaoCao: 46, material_ShaZi: 46, } },
        { level: 47, Price: 230400, capacity: 1760 - 30, material: { material_MuCai: 47, material_DaoCao: 47, material_ShaZi: 47, } },
        { level: 48, Price: 240100, capacity: 1820 - 30, material: { material_MuCai: 48, material_DaoCao: 48, material_ShaZi: 48, } },
        { level: 49, Price: 250000, capacity: 1880 - 30, material: { material_MuCai: 49, material_DaoCao: 49, material_ShaZi: 49, } },

        { level: 50, Price: 260100, capacity: 1940 - 30, material: { material_MuCai: 50, material_DaoCao: 50, material_ShaZi: 50, } },
        { level: 51, Price: 270400, capacity: 2000 - 30, material: { material_MuCai: 51, material_DaoCao: 51, material_ShaZi: 51, } },
        { level: 52, Price: 280900, capacity: 2060 - 30, material: { material_MuCai: 52, material_DaoCao: 52, material_ShaZi: 52, } },
        { level: 53, Price: 291600, capacity: 2120 - 30, material: { material_MuCai: 53, material_DaoCao: 53, material_ShaZi: 53, } },
        { level: 54, Price: 302500, capacity: 2180 - 30, material: { material_MuCai: 54, material_DaoCao: 54, material_ShaZi: 54, } },

        { level: 55, Price: 313600, capacity: 2240 - 30, material: { material_MuCai: 55, material_DaoCao: 55, material_ShaZi: 55, } },
        { level: 56, Price: 324900, capacity: 2300 - 30, material: { material_MuCai: 56, material_DaoCao: 56, material_ShaZi: 56, } },
        { level: 57, Price: 336400, capacity: 2360 - 30, material: { material_MuCai: 57, material_DaoCao: 57, material_ShaZi: 57, } },
        { level: 58, Price: 348100, capacity: 2420 - 30, material: { material_MuCai: 58, material_DaoCao: 58, material_ShaZi: 58, } },
        { level: 59, Price: 360000, capacity: 2480 - 30, material: { material_MuCai: 59, material_DaoCao: 59, material_ShaZi: 59, } },

    ];

    /** 外出车辆配置 */
    static goOutCar_config: Array<{

        /** 购买价格 */
        Price: number,

        /** 解锁等级 */
        unlock: number,

        /** 容量 */
        capacity: number,

        /** 收益增加 % */
        Income: number,
    }> = [

            { Price: 0, unlock: 0, capacity: 60, Income: 0, },
            { Price: 6000, unlock: 6, capacity: 80, Income: 0.2, },
            { Price: 15000, unlock: 8, capacity: 100, Income: 0.4, },
            { Price: 40000, unlock: 10, capacity: 120, Income: 0.6, },
            { Price: 90000, unlock: 12, capacity: 150, Income: 0.8, },
            { Price: 180000, unlock: 14, capacity: 200, Income: 1, },
        ]

    /** 外出解锁配置 */
    static goOutunlockLevel: number = 8;

    /** 主题  配置  0地面 1院子围栏 2耕地围栏  3公路 */
    static Theme_config: Array<Array<{
        /** 价格 类型 */
        PriceType: number,
        /** 升级 价格 */
        Price: number,
        /** 解锁等级 */
        unlock: number,
    }>> = [
            // 0地面
            [
                { PriceType: 0, Price: 0, unlock: 0 },
                { PriceType: 0, Price: 40000, unlock: 2 },
                { PriceType: 0, Price: 60000, unlock: 4 },
                { PriceType: 0, Price: 80000, unlock: 6 },
                { PriceType: 0, Price: 100000, unlock: 8 },

                { PriceType: 0, Price: 120000, unlock: 10 },
                { PriceType: 0, Price: 140000, unlock: 12 },
                { PriceType: 0, Price: 160000, unlock: 14 },
                { PriceType: 0, Price: 180000, unlock: 16 },
                { PriceType: 0, Price: 200000, unlock: 18 },

                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },

                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
            ],

            // 1院子围栏
            [
                { PriceType: 0, Price: 0, unlock: 0 },
                { PriceType: 0, Price: 40000, unlock: 2 },
                { PriceType: 0, Price: 60000, unlock: 4 },
                { PriceType: 0, Price: 80000, unlock: 6 },
                { PriceType: 0, Price: 100000, unlock: 8 },

                { PriceType: 0, Price: 120000, unlock: 10 },
                { PriceType: 0, Price: 140000, unlock: 12 },
                { PriceType: 0, Price: 160000, unlock: 14 },
                { PriceType: 0, Price: 180000, unlock: 16 },
                { PriceType: 0, Price: 200000, unlock: 18 },

                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },

                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
            ],

            // 2耕地围栏
            [
                { PriceType: 0, Price: 0, unlock: 0 },
                { PriceType: 0, Price: 20000, unlock: 2 },
                { PriceType: 0, Price: 30000, unlock: 4 },
                { PriceType: 0, Price: 40000, unlock: 6 },
                { PriceType: 0, Price: 50000, unlock: 8 },

                { PriceType: 0, Price: 60000, unlock: 10 },
                { PriceType: 0, Price: 70000, unlock: 12 },
                { PriceType: 0, Price: 80000, unlock: 14 },
                { PriceType: 0, Price: 90000, unlock: 16 },
                { PriceType: 0, Price: 100000, unlock: 18 },

            ],

            // 3公路
            [
                { PriceType: 0, Price: 0, unlock: 0 },
                { PriceType: 0, Price: 40000, unlock: 2 },
                { PriceType: 0, Price: 60000, unlock: 4 },
                { PriceType: 0, Price: 80000, unlock: 6 },
                { PriceType: 0, Price: 100000, unlock: 8 },

                { PriceType: 0, Price: 120000, unlock: 10 },
                { PriceType: 0, Price: 140000, unlock: 12 },
                { PriceType: 0, Price: 160000, unlock: 14 },
                { PriceType: 0, Price: 180000, unlock: 16 },
                { PriceType: 0, Price: 200000, unlock: 18 },

                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },

                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
                { PriceType: 1, Price: 100, unlock: 0 },
            ],
        ]

    /** 装饰配置 */
    static Decoration_config: Array<Array<{
        /** 升级 价格 */
        Price: number,
        /** 解锁等级 */
        unlock: number,
    }>> = [

            // 装饰1
            [
                { Price: 5000, unlock: 4 },
                { Price: 10000, unlock: 5 },
                { Price: 15000, unlock: 6 },
                { Price: 20000, unlock: 7 },
                { Price: 25000, unlock: 8 },

                { Price: 30000, unlock: 9 },
                { Price: 35000, unlock: 10 },
                { Price: 40000, unlock: 11 },
                { Price: 45000, unlock: 12 },
                { Price: 50000, unlock: 13 },

                { Price: 55000, unlock: 14 },
                { Price: 60000, unlock: 15 },
                { Price: 65000, unlock: 16 },
                { Price: 70000, unlock: 17 },
                { Price: 75000, unlock: 18 },

                { Price: 80000, unlock: 19 },
                { Price: 85000, unlock: 20 },
                { Price: 90000, unlock: 21 },
                { Price: 95000, unlock: 22 },
                { Price: 100000, unlock: 23 },
            ],

            // 装饰2
            [
                { Price: 5000, unlock: 9 },
                { Price: 10000, unlock: 10 },
                { Price: 15000, unlock: 11 },
                { Price: 20000, unlock: 12 },
                { Price: 25000, unlock: 13 },

                { Price: 30000, unlock: 14 },
                { Price: 35000, unlock: 15 },
                { Price: 40000, unlock: 16 },
                { Price: 45000, unlock: 17 },
                { Price: 50000, unlock: 18 },

                { Price: 55000, unlock: 19 },
                { Price: 60000, unlock: 20 },
                { Price: 65000, unlock: 21 },
                { Price: 70000, unlock: 22 },
                { Price: 75000, unlock: 23 },

                { Price: 80000, unlock: 24 },
                { Price: 85000, unlock: 25 },
                { Price: 90000, unlock: 26 },
                { Price: 95000, unlock: 27 },
                { Price: 100000, unlock: 28 },
            ],

            // 装饰3
            [
                { Price: 5000, unlock: 14 },
                { Price: 10000, unlock: 15 },
                { Price: 15000, unlock: 16 },
                { Price: 20000, unlock: 17 },
                { Price: 25000, unlock: 18 },

                { Price: 30000, unlock: 19 },
                { Price: 35000, unlock: 20 },
                { Price: 40000, unlock: 21 },
                { Price: 45000, unlock: 22 },
                { Price: 50000, unlock: 23 },

                { Price: 55000, unlock: 24 },
                { Price: 60000, unlock: 25 },
                { Price: 65000, unlock: 26 },
                { Price: 70000, unlock: 27 },
                { Price: 75000, unlock: 28 },

                { Price: 80000, unlock: 29 },
                { Price: 85000, unlock: 30 },
                { Price: 90000, unlock: 31 },
                { Price: 95000, unlock: 32 },
                { Price: 100000, unlock: 33 },
            ],

            // 装饰4
            [
                { Price: 5000, unlock: 4 },
                { Price: 10000, unlock: 5 },
                { Price: 15000, unlock: 6 },
                { Price: 20000, unlock: 7 },
                { Price: 25000, unlock: 8 },

                { Price: 30000, unlock: 9 },
                { Price: 35000, unlock: 10 },
                { Price: 40000, unlock: 11 },
                { Price: 45000, unlock: 12 },
                { Price: 50000, unlock: 13 },

                { Price: 55000, unlock: 14 },
                { Price: 60000, unlock: 15 },
                { Price: 65000, unlock: 16 },
                { Price: 70000, unlock: 17 },
                { Price: 75000, unlock: 18 },

                { Price: 80000, unlock: 19 },
                { Price: 85000, unlock: 20 },
                { Price: 90000, unlock: 21 },
                { Price: 95000, unlock: 22 },
                { Price: 100000, unlock: 23 },
            ],

            // 装饰5
            [
                { Price: 10000, unlock: 9 },
                { Price: 20000, unlock: 10 },
                { Price: 30000, unlock: 11 },
                { Price: 40000, unlock: 12 },
                { Price: 50000, unlock: 13 },

                { Price: 60000, unlock: 14 },
                { Price: 70000, unlock: 15 },
                { Price: 80000, unlock: 16 },
                { Price: 90000, unlock: 17 },
                { Price: 100000, unlock: 18 },

                { Price: 110000, unlock: 19 },
                { Price: 120000, unlock: 20 },
                { Price: 130000, unlock: 21 },
                { Price: 140000, unlock: 22 },
                { Price: 150000, unlock: 23 },

                { Price: 160000, unlock: 24 },
                { Price: 170000, unlock: 25 },
                { Price: 180000, unlock: 26 },
                { Price: 190000, unlock: 27 },
                { Price: 200000, unlock: 28 },
            ],

            // 装饰6
            [
                { Price: 10000, unlock: 14 },
                { Price: 20000, unlock: 15 },
                { Price: 30000, unlock: 16 },
                { Price: 40000, unlock: 17 },
                { Price: 50000, unlock: 18 },

                { Price: 60000, unlock: 19 },
                { Price: 70000, unlock: 20 },
                { Price: 80000, unlock: 21 },
                { Price: 90000, unlock: 22 },
                { Price: 100000, unlock: 23 },

                { Price: 110000, unlock: 24 },
                { Price: 120000, unlock: 25 },
                { Price: 130000, unlock: 26 },
                { Price: 140000, unlock: 27 },
                { Price: 150000, unlock: 28 },

                { Price: 160000, unlock: 29 },
                { Price: 170000, unlock: 30 },
                { Price: 180000, unlock: 31 },
                { Price: 190000, unlock: 32 },
                { Price: 200000, unlock: 33 },
            ],

        ]

    /** 宠物 配置 */
    static Pet_config: Array<{
        name: string,
        gem: number,
    }> = [
            { name: "dog", gem: 200 },
            { name: "cat", gem: 200 },
            { name: "parrot", gem: 200 },
        ]

}
