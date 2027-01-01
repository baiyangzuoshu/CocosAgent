
/************************************
**********   游戏配置  **********
************************************/

/** 游戏配置*/
export class BasicsConfig {

    /** 小卖部物品分类 */
    static CanteenItem_config: { [propertys: string]: Array<string> } = {
        /** 生鲜 */
        fresh: [
            "farming_HuLuoBo", "orchard_PingGuo", "farming_LuoBo", "farming_DaBaiCai", "farming_TuDou",
            "farming_XiaHongShi", "farming_HuangGua", "farming_LaJiao", "farming_DaSuan", "orchard_ChengZi",
            "farming_HongShu", "farming_NanGua", "farm_JiDan", "farm_ZhuRou", "fish_LiYu",
            "farming_YangCong", "farming_DaCong", "orchard_Li", "orchard_YingTao", "orchard_ShiZi",
        ],
        /** 文具 */
        stationery: [
            "WJ_QianBi", "WJ_XiangPi", "WJ_ZhongXingBi", "WJ_ZuoYeBen", "WJ_GangBi", "WJ_QianBiDao",
            "WJ_JiaoShui", "WJ_RiJiBen", "WJ_WenJuHe", "WJ_YuanZhuBi", "WJ_JianDao", "WJ_DingShuJi",
        ],
        /** 食品 */
        food: [
            "SP_LeShiShuPian", "SP_MianCuiQiao", "SP_KuangQuanShui", "SP_XiaTiao", "SP_KouXiangTang", "SP_LaTiao",
            "SP_FangBianMian", "SP_WaHaHaADGaiNai", "SP_KangShiFuHongCha", "SP_XianChengDuo", "SP_KeLe", "SP_XueBi",
        ],
        /** 生活 */
        life: [
            "SH_YaGao", "SH_YaShua", "SH_WeiShengZhi", "SH_TuoXie", "SH_TiXuDao", "SH_XiYiFen",
            "SH_KuaiZi", "SH_Wan", "SH_BeiZi", "SH_MaoJin", "SH_WeiShengJin", "SH_XiFaShui",
        ],
    }

    /** 物品 配置 */
    static Item_config: { [propertys: string]: GoodsConfigInterface } = {

        /****************************
        ****************************    1 农作物 
        *****************************/
        /** 小麦 */       "farming_XiaoMai": { Type: "farming", seedPrice: 0, unlock: 0, Price: 4, Cycle: 30, quicken: 300 },
        /** 玉米 */       "farming_YuMi": { Type: "farming", seedPrice: 1, unlock: 0, Price: 6, Cycle: 30, quicken: 300 },
        /** 胡萝卜 */    "farming_HuLuoBo": { Type: "farming", seedPrice: 1, unlock: 0, Price: 6, Cycle: 30, quicken: 300 },
        /** 稻子 */       "farming_DaoZi": { Type: "farming", seedPrice: 2, unlock: 0, Price: 12, Cycle: 30, quicken: 300 },
        /** 大豆 */       "farming_DaDou": { Type: "farming", seedPrice: 2, unlock: 0, Price: 12, Cycle: 30, quicken: 300 },

        /** 萝卜 */       "farming_LuoBo": { Type: "farming", seedPrice: 3, unlock: 0, Price: 18, Cycle: 30, quicken: 300 },
        /** 大白菜 */    "farming_DaBaiCai": { Type: "farming", seedPrice: 2, unlock: 0, Price: 12, Cycle: 30, quicken: 300 },
        /** 土豆 */       "farming_TuDou": { Type: "farming", seedPrice: 2, unlock: 0, Price: 12, Cycle: 45, quicken: 300 },
        /** 西红柿 */    "farming_XiaHongShi": { Type: "farming", seedPrice: 3, unlock: 0, Price: 18, Cycle: 45, quicken: 300 },
        /** 黄瓜 */       "farming_HuangGua": { Type: "farming", seedPrice: 4, unlock: 0, Price: 14, Cycle: 45, quicken: 300 },

        /** 辣椒 */       "farming_LaJiao": { Type: "farming", seedPrice: 6, unlock: 0, Price: 18, Cycle: 45, quicken: 300 },
        /** 大蒜 */       "farming_DaSuan": { Type: "farming", seedPrice: 4, unlock: 0, Price: 15, Cycle: 45, quicken: 300 },
        /** 芝麻 */       "farming_ZhiMa": { Type: "farming", seedPrice: 3, unlock: 0, Price: 24, Cycle: 45, quicken: 300 },
        /** 红薯 */       "farming_HongShu": { Type: "farming", seedPrice: 3, unlock: 0, Price: 12, Cycle: 45, quicken: 300 },
        /** 南瓜 */       "farming_NanGua": { Type: "farming", seedPrice: 3, unlock: 0, Price: 16, Cycle: 60, quicken: 300 },

        /** 甘蔗 */       "farming_GanZhe": { Type: "farming", seedPrice: 3, unlock: 0, Price: 14, Cycle: 60, quicken: 300 },
        /** 花生 */       "farming_HuaSheng": { Type: "farming", seedPrice: 3, unlock: 0, Price: 20, Cycle: 60, quicken: 300 },
        /** 西瓜 */       "farming_XiGua": { Type: "farming", seedPrice: 3, unlock: 0, Price: 12, Cycle: 60, quicken: 300 },
        /** 洋葱 */       "farming_YangCong": { Type: "farming", seedPrice: 3, unlock: 0, Price: 13, Cycle: 60, quicken: 300 },
        /** 茶叶 */       "farming_ChaYe": { Type: "farming", seedPrice: 3, unlock: 0, Price: 25, Cycle: 60, quicken: 300 },

        /** 草莓 */       "farming_CaoMei": { Type: "farming", seedPrice: 3, unlock: 0, Price: 20, Cycle: 60, quicken: 300 },
        /** 大葱 */       "farming_DaCong": { Type: "farming", seedPrice: 3, unlock: 0, Price: 12, Cycle: 60, quicken: 300 },


        /****************************
        ****************************    2 果园 
        *****************************/
        /** 苹果 */       "orchard_PingGuo": { Type: "orchard", seedPrice: 3, unlock: 8, Price: 18, Cycle: 90, quicken: 300 },
        /** 梨 */         "orchard_Li": { Type: "orchard", seedPrice: 4, unlock: 8, Price: 24, Cycle: 90, quicken: 300 },
        /** 橙子 */       "orchard_ChengZi": { Type: "orchard", seedPrice: 4, unlock: 8, Price: 24, Cycle: 90, quicken: 300 },
        /** 葡萄 */       "orchard_PuTao": { Type: "orchard", seedPrice: 5, unlock: 8, Price: 30, Cycle: 90, quicken: 300 },
        /** 樱桃 */       "orchard_YingTao": { Type: "orchard", seedPrice: 4, unlock: 8, Price: 24, Cycle: 120, quicken: 300 },

        /** 红枣 */       "orchard_HongZao": { Type: "orchard", seedPrice: 3, unlock: 8, Price: 18, Cycle: 120, quicken: 300 },
        /** 杏子 */       "orchard_XingZi": { Type: "orchard", seedPrice: 4, unlock: 8, Price: 24, Cycle: 120, quicken: 300 },
        /** 柿子 */       "orchard_ShiZi": { Type: "orchard", seedPrice: 4, unlock: 8, Price: 24, Cycle: 120, quicken: 300 },
        /** 桃子 */       "orchard_TaoZi": { Type: "orchard", seedPrice: 6, unlock: 8, Price: 36, Cycle: 180, quicken: 300 },
        /** 李子 */       "orchard_LiZi": { Type: "orchard", seedPrice: 5, unlock: 8, Price: 30, Cycle: 180, quicken: 300 },

        /** 核桃 */       "orchard_HeTao": { Type: "orchard", seedPrice: 8, unlock: 8, Price: 48, Cycle: 180, quicken: 300 },
        /** 板栗 */       "orchard_BanLi": { Type: "orchard", seedPrice: 8, unlock: 8, Price: 48, Cycle: 180, quicken: 300 },


        /****************************
        ****************************    3 花卉 
        *****************************/
        /** 玫瑰 */         "flowers_MeiGui": { Type: "flowers", seedPrice: 8, unlock: 16, Price: 36, Cycle: 120, quicken: 300 },
        /** 郁金香 */      "flowers_YuJinXiang": { Type: "flowers", seedPrice: 9, unlock: 16, Price: 48, Cycle: 120, quicken: 300 },
        /** 茉莉 */         "flowers_MoLi": { Type: "flowers", seedPrice: 7, unlock: 16, Price: 32, Cycle: 180, quicken: 300 },
        /** 百合 */         "flowers_BaiHe": { Type: "flowers", seedPrice: 10, unlock: 16, Price: 56, Cycle: 180, quicken: 300 },
        /** 薰衣草 */      "flowers_XunYiCao": { Type: "flowers", seedPrice: 12, unlock: 16, Price: 68, Cycle: 240, quicken: 300 },

        /** 菊花 */         "flowers_JuHua": { Type: "flowers", seedPrice: 9, unlock: 16, Price: 46, Cycle: 240, quicken: 300 },


        /****************************
        ****************************    4 养殖 
        *****************************/
        /** 鸡蛋 */         "farm_JiDan": { Type: "farm", seedPrice: 9, unlock: 2, Price: 36, Cycle: 180, quicken: 300 },
        /** 牛奶  */        "farm_NiuNai": { Type: "farm", seedPrice: 10, unlock: 4, Price: 48, Cycle: 180, quicken: 300 },
        /** 猪肉 */         "farm_ZhuRou": { Type: "farm", seedPrice: 14, unlock: 6, Price: 56, Cycle: 180, quicken: 300 },
        /** 鸡肉 */         "farm_JiRou": { Type: "farm", seedPrice: 16, unlock: 8, Price: 64, Cycle: 240, quicken: 300 },
        /** 羊肉 */         "farm_YangRou": { Type: "farm", seedPrice: 14, unlock: 10, Price: 52, Cycle: 240, quicken: 300 },
        /** 蜂蜜 */         "farm_FengMi": { Type: "farm", seedPrice: 15, unlock: 12, Price: 66, Cycle: 240, quicken: 300 },


        /****************************
        ****************************    5 水产 
        *****************************/
        /** 鲫jì鱼  */      "fish_JiYu": { Type: "fish", seedPrice: 16, unlock: 12, Price: 52, Cycle: 180, quicken: 300 },
        /** 鲤鱼 */         "fish_LiYu": { Type: "fish", seedPrice: 17, unlock: 13, Price: 56, Cycle: 180, quicken: 300 },
        /** 小龙虾 */      "fish_XiaoLongXia": { Type: "fish", seedPrice: 21, unlock: 14, Price: 64, Cycle: 180, quicken: 300 },
        /** 大闸蟹 */      "fish_DaZhaXie": { Type: "fish", seedPrice: 22, unlock: 15, Price: 72, Cycle: 240, quicken: 300 },
        /** 对虾 */          "fish_DuiXia": { Type: "fish", seedPrice: 24, unlock: 16, Price: 80, Cycle: 240, quicken: 300 },

        /** 扇贝 */         "fish_ShanBei": { Type: "fish", seedPrice: 26, unlock: 16, Price: 88, Cycle: 240, quicken: 300 },
        /** 甲鱼 */         "fish_JiaYu": { Type: "fish", seedPrice: 28, unlock: 16, Price: 90, Cycle: 300, quicken: 300 },


        /****************************
        ****************************    6 小卖部 
        *****************************/
        //  ****************************   1.文具
        /** 铅  笔 */    "WJ_QianBi": { Type: "stall", TypeSub: "stationery", seedPrice: 10, Price: 20, unlock: 8, quicken: 300 },
        /** 橡  皮 */    "WJ_XiangPi": { Type: "stall", TypeSub: "stationery", seedPrice: 11, Price: 22, unlock: 8, quicken: 300 },
        /** 中性笔 */    "WJ_ZhongXingBi": { Type: "stall", TypeSub: "stationery", seedPrice: 12, Price: 24, unlock: 8, quicken: 300 },
        /** 作业本 */    "WJ_ZuoYeBen": { Type: "stall", TypeSub: "stationery", seedPrice: 13, Price: 26, unlock: 8, quicken: 300 },
        /** 钢  笔 */    "WJ_GangBi": { Type: "stall", TypeSub: "stationery", seedPrice: 14, Price: 28, unlock: 8, quicken: 300 },

        /** 铅笔刀 */    "WJ_QianBiDao": { Type: "stall", TypeSub: "stationery", seedPrice: 15, Price: 30, unlock: 8, quicken: 300 },
        /** 胶  水 */    "WJ_JiaoShui": { Type: "stall", TypeSub: "stationery", seedPrice: 16, Price: 32, unlock: 8, quicken: 300 },
        /** 日记本 */    "WJ_RiJiBen": { Type: "stall", TypeSub: "stationery", seedPrice: 17, Price: 34, unlock: 8, quicken: 300 },
        /** 文具盒 */    "WJ_WenJuHe": { Type: "stall", TypeSub: "stationery", seedPrice: 18, Price: 36, unlock: 8, quicken: 300 },
        /** 圆珠笔 */    "WJ_YuanZhuBi": { Type: "stall", TypeSub: "stationery", seedPrice: 19, Price: 38, unlock: 8, quicken: 300 },

        /** 剪  刀 */    "WJ_JianDao": { Type: "stall", TypeSub: "stationery", seedPrice: 20, Price: 40, unlock: 8, quicken: 300 },
        /** 订书机 */    "WJ_DingShuJi": { Type: "stall", TypeSub: "stationery", seedPrice: 21, Price: 42, unlock: 8, quicken: 300 },


        //  ****************************   2.食品
        /** 乐视薯片 */    "SP_LeShiShuPian": { Type: "stall", TypeSub: "food", seedPrice: 20, Price: 40, unlock: 14, quicken: 300 },
        /** 妙脆角 */    "SP_MianCuiQiao": { Type: "stall", TypeSub: "food", seedPrice: 22, Price: 44, unlock: 14, quicken: 300 },
        /** 矿泉水 */    "SP_KuangQuanShui": { Type: "stall", TypeSub: "food", seedPrice: 24, Price: 48, unlock: 14, quicken: 300 },
        /** 虾条 */    "SP_XiaTiao": { Type: "stall", TypeSub: "food", seedPrice: 26, Price: 52, unlock: 14, quicken: 300 },
        /** 口香糖 */    "SP_KouXiangTang": { Type: "stall", TypeSub: "food", seedPrice: 28, Price: 56, unlock: 14, quicken: 300 },

        /** 辣条 */    "SP_LaTiao": { Type: "stall", TypeSub: "food", seedPrice: 30, Price: 60, unlock: 14, quicken: 300 },
        /** 方便面 */    "SP_FangBianMian": { Type: "stall", TypeSub: "food", seedPrice: 32, Price: 64, unlock: 14, quicken: 300 },
        /** 哇哈哈AD钙奶 */    "SP_WaHaHaADGaiNai": { Type: "stall", TypeSub: "food", seedPrice: 34, Price: 68, unlock: 14, quicken: 300 },
        /** 康师傅冰红茶 */    "SP_KangShiFuHongCha": { Type: "stall", TypeSub: "food", seedPrice: 36, Price: 72, unlock: 14, quicken: 300 },
        /** 鲜橙多 */    "SP_XianChengDuo": { Type: "stall", TypeSub: "food", seedPrice: 38, Price: 76, unlock: 14, quicken: 300 },

        /** 可乐 */    "SP_KeLe": { Type: "stall", TypeSub: "food", seedPrice: 40, Price: 80, unlock: 14, quicken: 300 },
        /** 雪碧 */    "SP_XueBi": { Type: "stall", TypeSub: "food", seedPrice: 42, Price: 84, unlock: 14, quicken: 300 },


        //  ****************************   3.生活
        /** 牙膏   */    "SH_YaGao": { Type: "stall", TypeSub: "life", seedPrice: 30, Price: 60, unlock: 20, quicken: 300 },
        /** 牙刷   */    "SH_YaShua": { Type: "stall", TypeSub: "life", seedPrice: 33, Price: 66, unlock: 20, quicken: 300 },
        /** 卫生纸 */    "SH_WeiShengZhi": { Type: "stall", TypeSub: "life", seedPrice: 36, Price: 72, unlock: 20, quicken: 300 },
        /** 拖鞋   */    "SH_TuoXie": { Type: "stall", TypeSub: "life", seedPrice: 39, Price: 78, unlock: 20, quicken: 300 },
        /** 剃须刀 */    "SH_TiXuDao": { Type: "stall", TypeSub: "life", seedPrice: 42, Price: 84, unlock: 20, quicken: 300 },

        /** 洗衣粉 */    "SH_XiYiFen": { Type: "stall", TypeSub: "life", seedPrice: 45, Price: 90, unlock: 20, quicken: 300 },
        /** 筷子   */    "SH_KuaiZi": { Type: "stall", TypeSub: "life", seedPrice: 48, Price: 96, unlock: 20, quicken: 300 },
        /** 碗     */    "SH_Wan": { Type: "stall", TypeSub: "life", seedPrice: 51, Price: 102, unlock: 20, quicken: 300 },
        /** 杯子   */    "SH_BeiZi": { Type: "stall", TypeSub: "life", seedPrice: 54, Price: 108, unlock: 20, quicken: 300 },
        /** 毛巾   */    "SH_MaoJin": { Type: "stall", TypeSub: "life", seedPrice: 57, Price: 114, unlock: 20, quicken: 300 },

        /** 卫生巾 */    "SH_WeiShengJin": { Type: "stall", TypeSub: "life", seedPrice: 60, Price: 120, unlock: 20, quicken: 300 },
        /** 洗发水 */    "SH_XiFaShui": { Type: "stall", TypeSub: "life", seedPrice: 63, Price: 126, unlock: 20, quicken: 300 },


        /****************************
        **************************** 7.稀有物品     
        *****************************/
        /** 人参 */          "XY_RenShen": { Type: "rare", seedPrice: 24, Price: 96, unlock: 8, quicken: 300 },
        /** 鹿茸 */         "XY_LuRong": { Type: "rare", seedPrice: 27, Price: 108, unlock: 8, quicken: 300 },
        /** 灵芝 */          "XY_LingZhi": { Type: "rare", seedPrice: 28, Price: 114, unlock: 8, quicken: 300 },
        /** 燕窝 */          "XY_YanWu": { Type: "rare", seedPrice: 32, Price: 128, unlock: 8, quicken: 300 },
        /** 鱼翅 */          "XY_YuChi": { Type: "rare", seedPrice: 36, Price: 144, unlock: 8, quicken: 300 },

        /** 海参 */          "XY_HaiShen": { Type: "rare", seedPrice: 28, Price: 116, unlock: 8, quicken: 300 },
        /** 银耳 */          "XY_YinEr": { Type: "rare", seedPrice: 24, Price: 96, unlock: 8, quicken: 300 },
        /** 松茸 */          "XY_SongRong": { Type: "rare", seedPrice: 30, Price: 120, unlock: 8, quicken: 300 },
        /** 雪蛤 */          "XY_XueLi": { Type: "rare", seedPrice: 34, Price: 136, unlock: 8, quicken: 300 },
        /**中药材*/          "XY_ZhongCaoYao": { Type: "rare", seedPrice: 25, Price: 100, unlock: 8, quicken: 300 },

        /** 鲍鱼 */          "XY_BaoYu": { Type: "rare", seedPrice: 30, Price: 120, unlock: 8, quicken: 300 },
        /** 虫草 */          "XY_ChongCao": { Type: "rare", seedPrice: 33, Price: 132, unlock: 8, quicken: 300 },
        /** 枸杞 */          "XY_GouQi": { Type: "rare", seedPrice: 21, Price: 84, unlock: 8, quicken: 300 },


        /****************************
        **************************** 8 加工     
        *****************************/
        // ****************************   1.面食
        /** 馒头 */         "noodle_ManTou": { Type: "kitchen", TypeSub: "noodle", material: { farming_XiaoMai: 1 }, unlock: 0, machining: 0, Cycle: 30, quicken: 300 },
        /** 花卷 */         "noodle_HuaJuan": { Type: "kitchen", TypeSub: "noodle", material: { farming_XiaoMai: 2 }, unlock: 0, machining: 0, Cycle: 30, quicken: 300 },
        /** 油条 */         "noodle_YouTiao": { Type: "kitchen", TypeSub: "noodle", material: { farming_XiaoMai: 1, oil_DaDouYou: 1 }, unlock: 0, machining: 0, Cycle: 30, quicken: 300 },
        /** 麻花 */         "noodle_MaHua": { Type: "kitchen", TypeSub: "noodle", material: { farming_XiaoMai: 2, oil_DaDouYou: 1 }, unlock: 0, machining: 1, Cycle: 30, quicken: 300 },
        /** 葱油饼 */       "noodle_YouCongBing": { Type: "kitchen", TypeSub: "noodle", material: { farming_XiaoMai: 2, farming_DaCong: 1, oil_DaDouYou: 1 }, unlock: 0, machining: 1, Cycle: 30, quicken: 300 },
        /** 面条 */         "noodle_MianTiao": { Type: "kitchen", TypeSub: "noodle", material: { farming_XiaoMai: 3 }, unlock: 0, machining: 2, Cycle: 30, quicken: 300 },
        /** 包子 */         "noodle_BaoZi": { Type: "kitchen", TypeSub: "noodle", material: { farming_XiaoMai: 2, farm_ZhuRou: 1, oil_DaDouYou: 1 }, unlock: 6, machining: 3, Cycle: 30, quicken: 300 },

        //  ****************************   2.榨油
        /** 大豆油 */       "oil_DaDouYou": { Type: "kitchen", TypeSub: "oil", material: { farming_DaDou: 2 }, unlock: 2, machining: 1, Cycle: 30, quicken: 300 },
        /** 香油 */         "oil_XiangYou": { Type: "kitchen", TypeSub: "oil", material: { farming_ZhiMa: 3 }, unlock: 2, machining: 1, Cycle: 30, quicken: 300 },
        /** 芝麻酱 */       "oil_ZhiMaJiang": { Type: "kitchen", TypeSub: "oil", material: { farming_ZhiMa: 3 }, unlock: 2, machining: 1, Cycle: 30, quicken: 300 },
        /** 辣椒油 */       "oil_LaJiaoYou": { Type: "kitchen", TypeSub: "oil", material: { farming_DaDou: 3, farming_LaJiao: 1 }, unlock: 2, machining: 1, Cycle: 30, quicken: 300 },

        //  ****************************   3.酱醋
        /** 陈醋 */     "sauce_ChengCu": { Type: "kitchen", TypeSub: "sauceVinegar", material: { farming_DaoZi: 2, farming_XiaoMai: 2 }, unlock: 4, machining: 2, Cycle: 30, quicken: 300 },
        /** 白醋 */     "sauce_BaiCu": { Type: "kitchen", TypeSub: "sauceVinegar", material: { farming_DaoZi: 2, farming_XiaoMai: 2 }, unlock: 4, machining: 2, Cycle: 30, quicken: 300 },
        /** 生抽 */     "sauce_ShengChou": { Type: "kitchen", TypeSub: "sauceVinegar", material: { farming_DaDou: 2, farming_XiaoMai: 2 }, unlock: 4, machining: 2, Cycle: 30, quicken: 300 },
        /** 老抽 */     "sauce_LaoChou": { Type: "kitchen", TypeSub: "sauceVinegar", material: { farming_DaDou: 2, farming_XiaoMai: 2 }, unlock: 4, machining: 2, Cycle: 30, quicken: 300 },

        //  ****************************   4.鸡蛋加工
        /** 咸蛋 */         "egg_XianDan": { Type: "kitchen", TypeSub: "egg", material: { farm_JiDan: 1 }, unlock: 6, machining: 3, Cycle: 30, quicken: 300 },
        /** 松花蛋 */       "egg_SongHuaDan": { Type: "kitchen", TypeSub: "egg", material: { farm_JiDan: 2 }, unlock: 6, machining: 3, Cycle: 30, quicken: 300 },
        /** 咸蛋黄 */       "egg_XianDanHuang": { Type: "kitchen", TypeSub: "egg", material: { farm_JiDan: 3 }, unlock: 6, machining: 3, Cycle: 30, quicken: 300 },
        /** 卤蛋 */         "egg_LuDan": { Type: "kitchen", TypeSub: "egg", material: { farm_JiDan: 2, sauce_ShengChou: 1 }, unlock: 6, machining: 3, Cycle: 30, quicken: 300 },
        /** 茶叶蛋 */       "egg_ChaYeDan": { Type: "kitchen", TypeSub: "egg", material: { farm_JiDan: 2, sauce_ShengChou: 1, farming_ChaYe: 1 }, unlock: 6, machining: 3, Cycle: 30, quicken: 300 },

        //  ****************************   5.奶制品
        /** 奶油 */       "milk_NaiYou": { Type: "kitchen", TypeSub: "milk", material: { farm_NiuNai: 1 }, unlock: 8, machining: 4, Cycle: 30, quicken: 300 },
        /** 黄油 */       "milk_HuangYou": { Type: "kitchen", TypeSub: "milk", material: { farm_NiuNai: 2 }, unlock: 8, machining: 4, Cycle: 30, quicken: 300 },
        /** 芝士 */       "milk_ZhiShi": { Type: "kitchen", TypeSub: "milk", material: { farm_NiuNai: 3 }, unlock: 8, machining: 4, Cycle: 30, quicken: 300 },
        /** 酸奶 */       "milk_SuanNai": { Type: "kitchen", TypeSub: "milk", material: { farm_NiuNai: 4 }, unlock: 8, machining: 4, Cycle: 30, quicken: 300 },

        // ****************************   6.豆制品
        /** 豆腐 */         "bean_DouFu": { Type: "kitchen", TypeSub: "bean", material: { farming_DaDou: 2 }, unlock: 10, machining: 5, Cycle: 30, quicken: 300 },
        /** 腐竹 */         "bean_FuZhu": { Type: "kitchen", TypeSub: "bean", material: { farming_DaDou: 2 }, unlock: 10, machining: 5, Cycle: 30, quicken: 300 },
        /** 豆腐干 */       "bean_DouFuGan": { Type: "kitchen", TypeSub: "bean", material: { farming_DaDou: 3 }, unlock: 10, machining: 5, Cycle: 30, quicken: 300 },
        /** 豆腐乳 */       "bean_DouFuRu": { Type: "kitchen", TypeSub: "bean", material: { farming_DaDou: 3 }, unlock: 10, machining: 5, Cycle: 30, quicken: 300 },
        /** 豆芽 */          "bean_DouYa": { Type: "kitchen", TypeSub: "bean", material: { farming_DaDou: 3 }, unlock: 10, machining: 5, Cycle: 30, quicken: 300 },
        /** 臭豆腐 */       "bean_ChuDouFu": { Type: "kitchen", TypeSub: "bean", material: { farming_DaDou: 3 }, unlock: 10, machining: 1, Cycle: 30, quicken: 300 },

        //  ****************************   7.肉制品
        /** 火腿 */         "meat_HuoTui": { Type: "kitchen", TypeSub: "meat", material: { farm_ZhuRou: 1 }, unlock: 12, machining: 6, Cycle: 30, quicken: 300 },
        /** 香肠 */         "meat_XiangChang": { Type: "kitchen", TypeSub: "meat", material: { farm_ZhuRou: 1, farming_DaSuan: 1, farming_LaJiao: 1 }, unlock: 12, machining: 6, Cycle: 30, quicken: 300 },
        /** 熏肉 */         "meat_XunRou": { Type: "kitchen", TypeSub: "meat", material: { farm_ZhuRou: 2 }, unlock: 12, machining: 6, Cycle: 30, quicken: 300 },
        /** 腊肉 */         "meat_LaRou": { Type: "kitchen", TypeSub: "meat", material: { farm_ZhuRou: 3 }, unlock: 12, machining: 6, Cycle: 30, quicken: 300 },

        //  ****************************   8.制糖
        /** 白糖 */       "sugar_BaiTang": { Type: "kitchen", TypeSub: "sugar", material: { farming_GanZhe: 1 }, unlock: 14, machining: 7, Cycle: 30, quicken: 300 },
        /** 冰糖 */       "sugar_BingTang": { Type: "kitchen", TypeSub: "sugar", material: { farming_GanZhe: 2 }, unlock: 14, machining: 7, Cycle: 30, quicken: 300 },
        /** 红糖 */       "sugar_HongTang": { Type: "kitchen", TypeSub: "sugar", material: { farming_GanZhe: 3 }, unlock: 14, machining: 7, Cycle: 30, quicken: 300 },
        /** 麦芽糖 */    "sugar_MaiYaTang": { Type: "kitchen", TypeSub: "sugar", material: { farming_XiaoMai: 2, farming_DaoZi: 2 }, unlock: 14, machining: 7, Cycle: 30, quicken: 300 },

        //  ****************************   9.腌菜
        /** 泡菜 */     "pickle_PaoCai": { Type: "kitchen", TypeSub: "pickle", material: { farming_HuLuoBo: 1, farming_LuoBo: 1, farming_DaBaiCai: 1, farming_HuangGua: 1 }, unlock: 16, machining: 8, Cycle: 30, quicken: 300 },
        /** 酸菜 */     "pickle_SuanCai": { Type: "kitchen", TypeSub: "pickle", material: { farming_HuLuoBo: 1, farming_LuoBo: 1, farming_DaBaiCai: 1, farming_HuangGua: 1 }, unlock: 16, machining: 8, Cycle: 30, quicken: 300 },
        /** 黄豆酱 */   "pickle_HuangDouJiang": { Type: "kitchen", TypeSub: "pickle", material: { farming_DaDou: 3, sauce_ShengChou: 1 }, unlock: 16, machining: 8, Cycle: 30, quicken: 300 },
        /** 豆瓣酱 */   "pickle_DouBanJiang": { Type: "kitchen", TypeSub: "pickle", material: { farming_DaDou: 3, sauce_ShengChou: 1, farming_LaJiao: 1 }, unlock: 16, machining: 8, Cycle: 30, quicken: 300 },
        /** 糖蒜 */     "pickle_TangSuan": { Type: "kitchen", TypeSub: "pickle", material: { farming_DaSuan: 3, sugar_BaiTang: 1, sauce_BaiCu: 1 }, unlock: 16, machining: 8, Cycle: 30, quicken: 300 },

        //  ****************************   10.零食
        /** 锅巴 */         "snacks_GuoBa": { Type: "kitchen", TypeSub: "snacks", material: { farming_YuMi: 2, farming_XiaoMai: 1, oil_DaDouYou: 1 }, unlock: 18, machining: 9, Cycle: 30, quicken: 300 },
        /** 爆米花  */     "snacks_BaoMiHua": { Type: "kitchen", TypeSub: "snacks", material: { farming_YuMi: 3, milk_NaiYou: 1, sugar_BaiTang: 1 }, unlock: 18, machining: 9, Cycle: 30, quicken: 300 },
        /** 薯片 */         "snacks_ShouPian": { Type: "kitchen", TypeSub: "snacks", material: { farming_TuDou: 3, oil_DaDouYou: 1 }, unlock: 18, machining: 9, Cycle: 30, quicken: 300 },
        /** 辣条 */         "snacks_LaTiao": { Type: "kitchen", TypeSub: "snacks", material: { farming_XiaoMai: 2, farming_YuMi: 1, farming_LaJiao: 1, oil_LaJiaoYou: 1 }, unlock: 18, machining: 9, Cycle: 30, quicken: 300 },
        /** 红薯片 */      "snacks_HongShouPian": { Type: "kitchen", TypeSub: "snacks", material: { farming_HongShu: 3 }, unlock: 18, machining: 9, Cycle: 30, quicken: 300 },
        /** 糖炒板栗 */   "snacks_TaoChaoBanLi": { Type: "kitchen", TypeSub: "snacks", material: { orchard_BanLi: 2, sugar_BaiTang: 1 }, unlock: 18, machining: 9, Cycle: 30, quicken: 300 },
        /** 椒盐核桃 */    "snacks_JiaoYanHeTao": { Type: "kitchen", TypeSub: "snacks", material: { orchard_HeTao: 2, farming_LaJiao: 1, oil_DaDouYou: 1 }, unlock: 18, machining: 9, Cycle: 30, quicken: 300 },


        // ****************************    11.糕点
        /** 蛋黄酥 */    "cake_DanHuangSu": { Type: "kitchen", TypeSub: "cake", material: { egg_XianDanHuang: 2, farming_XiaoMai: 1, sugar_BaiTang: 1, }, unlock: 20, machining: 10, Cycle: 30, quicken: 300 },
        /** 核桃酥 */    "cake_HeTaoSu": { Type: "kitchen", TypeSub: "cake", material: { orchard_HeTao: 2, farming_XiaoMai: 1, sugar_BaiTang: 1, }, unlock: 20, machining: 10, Cycle: 30, quicken: 300 },
        /** 老婆饼 */    "cake_LaoPoBing": { Type: "kitchen", TypeSub: "cake", material: { farming_XiaoMai: 2, sugar_BaiTang: 1, oil_DaDouYou: 1 }, unlock: 20, machining: 10, Cycle: 30, quicken: 300 },
        /** 花生酥 */    "cake_HuaShengSu": { Type: "kitchen", TypeSub: "cake", material: { farming_HuaSheng: 2, farming_XiaoMai: 1, sugar_BaiTang: 1, }, unlock: 20, machining: 10, Cycle: 30, quicken: 300 },
        /** 龙须酥 */    "cake_LongXuSu": { Type: "kitchen", TypeSub: "cake", material: { sugar_MaiYaTang: 2, farming_XiaoMai: 2 }, unlock: 20, machining: 10, Cycle: 30, quicken: 300 },

        //  ****************************   12.水果
        /** 杏仁  */    "fruit_XingRen": { Type: "kitchen", TypeSub: "fruit", material: { orchard_XingZi: 3 }, unlock: 22, machining: 11, Cycle: 30, quicken: 300 },
        /** 杏干  */    "fruit_XingGan": { Type: "kitchen", TypeSub: "fruit", material: { orchard_XingZi: 2 }, unlock: 22, machining: 11, Cycle: 30, quicken: 300 },
        /** 蜜枣  */    "fruit_MiZao": { Type: "kitchen", TypeSub: "fruit", material: { orchard_HongZao: 2, farm_FengMi: 1 }, unlock: 22, machining: 11, Cycle: 30, quicken: 300 },
        /** 柿子饼  */    "fruit_ShiZiBing": { Type: "kitchen", TypeSub: "fruit", material: { orchard_ShiZi: 3 }, unlock: 22, machining: 11, Cycle: 30, quicken: 300 },
        /** 草莓酱  */    "fruit_CaoMeiJiang": { Type: "kitchen", TypeSub: "fruit", material: { farming_CaoMei: 3 }, unlock: 22, machining: 11, Cycle: 30, quicken: 300 },
        /** 花生酱  */    "fruit_HuaShengJiang": { Type: "kitchen", TypeSub: "fruit", material: { farming_HuaSheng: 3 }, unlock: 22, machining: 11, Cycle: 30, quicken: 300 },
        /** 葡萄干  */    "fruit_PuTaoGan": { Type: "kitchen", TypeSub: "fruit", material: { orchard_PuTao: 3 }, unlock: 22, machining: 11, Cycle: 30, quicken: 300 },
        /** 樱桃酱  */    "fruit_YingTaoJiang": { Type: "kitchen", TypeSub: "fruit", material: { orchard_YingTao: 3 }, unlock: 22, machining: 11, Cycle: 30, quicken: 300 },

        //  ****************************   13.烘焙
        /** 面包  */          "baking_MianBao": { Type: "kitchen", TypeSub: "baking", material: { farming_XiaoMai: 2, farm_JiDan: 1, sugar_BaiTang: 1 }, unlock: 24, machining: 12, Cycle: 30, quicken: 300 },
        /** 饼干  */          "baking_BingGan": { Type: "kitchen", TypeSub: "baking", material: { farming_XiaoMai: 2, farm_JiDan: 1, sugar_BaiTang: 1 }, unlock: 24, machining: 12, Cycle: 30, quicken: 300 },
        /** 蛋糕  */          "baking_DanGao": { Type: "kitchen", TypeSub: "baking", material: { farming_XiaoMai: 2, farm_JiDan: 1, sugar_BaiTang: 1 }, unlock: 24, machining: 12, Cycle: 30, quicken: 300 },
        /** 奶油蛋糕  */    "baking_NaiYouDanGao": { Type: "kitchen", TypeSub: "baking", material: { farming_XiaoMai: 2, farm_JiDan: 1, sugar_BaiTang: 1, milk_NaiYou: 1 }, unlock: 24, machining: 12, Cycle: 30, quicken: 300 },
        /** 果酱蛋糕  */    "baking_GuoJiangDanGao": { Type: "kitchen", TypeSub: "baking", material: { farming_XiaoMai: 2, farm_JiDan: 1, fruit_CaoMeiJiang: 1, milk_NaiYou: 1 }, unlock: 24, machining: 12, Cycle: 30, quicken: 300 },

        //  ****************************   14.海鲜
        /** 咸鱼  */    "seafood_XianYu": { Type: "kitchen", TypeSub: "seafood", material: { fish_LiYu: 3 }, unlock: 26, machining: 13, Cycle: 30, quicken: 300 },
        /** 虾肉干  */    "seafood_XiaRouGan": { Type: "kitchen", TypeSub: "seafood", material: { fish_DuiXia: 3 }, unlock: 26, machining: 13, Cycle: 30, quicken: 300 },
        /** 鱼丸  */    "seafood_YuWan": { Type: "kitchen", TypeSub: "seafood", material: { fish_LiYu: 3 }, unlock: 26, machining: 13, Cycle: 30, quicken: 300 },
        /** 蟹肉棒  */    "seafood_XieRouBang": { Type: "kitchen", TypeSub: "seafood", material: { fish_DaZhaXie: 3 }, unlock: 26, machining: 13, Cycle: 30, quicken: 300 },
        /** 虾丸  */    "seafood_XiaWan": { Type: "kitchen", TypeSub: "seafood", material: { fish_DuiXia: 3 }, unlock: 26, machining: 13, Cycle: 30, quicken: 300 },

        //  ****************************   15.饮料
        /** 西瓜汁  */    "beverage_XiGuaZhi": { Type: "kitchen", TypeSub: "beverage", material: { farming_XiGua: 2 }, unlock: 28, machining: 14, Cycle: 30, quicken: 300 },
        /** 橙汁  */    "beverage_ChengZhi": { Type: "kitchen", TypeSub: "beverage", material: { orchard_ChengZi: 2 }, unlock: 28, machining: 14, Cycle: 30, quicken: 300 },
        /** 黄桃汁  */    "beverage_HuoTaoZhi": { Type: "kitchen", TypeSub: "beverage", material: { orchard_TaoZi: 2 }, unlock: 28, machining: 14, Cycle: 30, quicken: 300 },
        /** 苹果醋  */    "beverage_PingGuoCu": { Type: "kitchen", TypeSub: "beverage", material: { orchard_PingGuo: 2 }, unlock: 28, machining: 14, Cycle: 30, quicken: 300 },
        /** 什锦果汁 */    "beverage_ShiJinGuoZhi": { Type: "kitchen", TypeSub: "beverage", material: { orchard_PuTao: 1, orchard_PingGuo: 1, orchard_Li: 1 }, unlock: 28, machining: 14, Cycle: 30, quicken: 300 },

        //  ****************************   16.酿酒
        /** 白酒 */    "makeWine_BaiJiu": { Type: "kitchen", TypeSub: "makeWine", material: { farming_XiaoMai: 3 }, unlock: 30, machining: 15, Cycle: 30, quicken: 300 },
        /** 黄酒 */    "makeWine_HuangJiu": { Type: "kitchen", TypeSub: "makeWine", material: { farming_YuMi: 3 }, unlock: 30, machining: 15, Cycle: 30, quicken: 300 },
        /** 醪糟 */    "makeWine_LaoZao": { Type: "kitchen", TypeSub: "makeWine", material: { farming_DaoZi: 3 }, unlock: 30, machining: 15, Cycle: 30, quicken: 300 },
        /** 葡萄酒 */    "makeWine_PuTaoJiu": { Type: "kitchen", TypeSub: "makeWine", material: { orchard_PuTao: 3 }, unlock: 30, machining: 15, Cycle: 30, quicken: 300 },
        /** 啤酒 */    "makeWine_PiJiu": { Type: "kitchen", TypeSub: "makeWine", material: { farming_XiaoMai: 3 }, unlock: 30, machining: 15, Cycle: 30, quicken: 300 },
        /** 药酒 */    "makeWine_YaoJiu": { Type: "kitchen", TypeSub: "makeWine", material: { makeWine_BaiJiu: 1, XY_ZhongCaoYao: 1, XY_RenShen: 1, XY_LingZhi: 1, }, unlock: 30, machining: 15, Cycle: 30, quicken: 300 },

        //  ****************************   17.茶叶
        /** 红茶 */    "Tea_HongCha": { Type: "kitchen", TypeSub: "Tea", material: { farming_ChaYe: 3 }, unlock: 32, machining: 16, Cycle: 30, quicken: 300 },
        /** 绿茶 */    "Tea_LvCha": { Type: "kitchen", TypeSub: "Tea", material: { farming_ChaYe: 3 }, unlock: 32, machining: 16, Cycle: 30, quicken: 300 },
        /** 乌龙茶 */    "Tea_WuLongCha": { Type: "kitchen", TypeSub: "Tea", material: { farming_ChaYe: 3 }, unlock: 32, machining: 16, Cycle: 30, quicken: 300 },
        /** 茉莉花茶 */    "Tea_MoLiHuaCha": { Type: "kitchen", TypeSub: "Tea", material: { farming_ChaYe: 3, flowers_MoLi: 1 }, unlock: 32, machining: 16, Cycle: 30, quicken: 300 },
        /** 玫瑰茶 */    "Tea_MeiGuiCha": { Type: "kitchen", TypeSub: "Tea", material: { farming_ChaYe: 3, flowers_MeiGui: 1 }, unlock: 32, machining: 16, Cycle: 30, quicken: 300 },
        /** 菊花茶 */    "Tea_JuHuaCha": { Type: "kitchen", TypeSub: "Tea", material: { flowers_JuHua: 3 }, unlock: 32, machining: 16, Cycle: 30, quicken: 300 },

        //  ****************************   18.鲜花
        /** 花束 */    "fresh_HuaShu": { Type: "kitchen", TypeSub: "fresh", material: { flowers_MeiGui: 2, flowers_BaiHe: 2, flowers_MoLi: 2 }, unlock: 34, machining: 17, Cycle: 30, quicken: 300 },
        /** 花篮 */    "fresh_HuaLan": { Type: "kitchen", TypeSub: "fresh", material: { flowers_MeiGui: 3, flowers_YuJinXiang: 3, flowers_MoLi: 3 }, unlock: 34, machining: 17, Cycle: 30, quicken: 300 },
        /** 手捧花 */    "fresh_ShouPengGua": { Type: "kitchen", TypeSub: "fresh", material: { flowers_MeiGui: 1, flowers_XunYiCao: 1, flowers_MoLi: 1 }, unlock: 34, machining: 17, Cycle: 30, quicken: 300 },


        /****************************
        ****************************    9 材料 
        *****************************/
        /** 木材 */     "material_MuCai": { Type: "material", Price: 10, unlock: 0 },
        /** 楼板 */     "material_DaoCao": { Type: "material", Price: 10, unlock: 0 },
        /** 砖头 */     "material_ShaZi": { Type: "material", Price: 10, unlock: 0 },

    }


    /** 食堂菜品 配置 */
    static dishes_config: { [propertys: string]: DishesConfigInterface } = {
        //  ****************************   0.主食
        /** 油泼面 */               "eat_YouPoMian": { Type: 0, unlock: 0, material: { noodle_MianTiao: 1, oil_DaDouYou: 1, bean_DouYa: 1, }, Cycle: 20, quicken: 300, },
        /** 热干面 */                "eat_ReGanMian": { Type: 0, unlock: 1, material: { noodle_MianTiao: 1, oil_ZhiMaJiang: 1, }, Cycle: 20, quicken: 300, },
        /** 炒面 */                    "eat_ChaoMian": { Type: 0, unlock: 2, material: { noodle_MianTiao: 1, oil_DaDouYou: 1, farm_JiDan: 1, }, Cycle: 20, quicken: 300, },
        /** 酸汤面 */               "eat_SuanTangMian": { Type: 0, unlock: 3, material: { noodle_MianTiao: 1, farming_DaCong: 1, sauce_ChengCu: 1, }, Cycle: 20, quicken: 300, },
        /** 炒河粉 */               "eat_ChaoHeFen": { Type: 0, unlock: 4, material: { farming_DaoZi: 2, bean_DouYa: 1, oil_DaDouYou: 1, }, Cycle: 20, quicken: 300, },

        /** 重庆小面 */             "eat_ChongQingXiaoMian": { Type: 0, unlock: 5, material: { noodle_MianTiao: 1, oil_LaJiaoYou: 1, farming_DaBaiCai: 1, }, Cycle: 20, quicken: 300, },
        /** 扬州炒饭 */            "eat_YangZhouChaoFan": { Type: 0, unlock: 6, material: { farming_DaoZi: 2, farm_JiDan: 1, meat_HuoTui: 1, fish_DuiXia: 1, }, Cycle: 20, quicken: 300, },
        /** 水饺 */                  "eat_ShuiJiao": { Type: 0, unlock: 7, material: { farming_XiaoMai: 2, farm_ZhuRou: 1, farming_LuoBo: 1, }, Cycle: 20, quicken: 300, },
        /** 小笼包 */               "eat_XiaoLongBao": { Type: 0, unlock: 8, material: { farming_XiaoMai: 2, farm_ZhuRou: 1, farming_DaCong: 1, }, Cycle: 20, quicken: 300, },
        /** 馄饨 */                 "eat_HunDun": { Type: 0, unlock: 9, material: { farming_XiaoMai: 1, farm_ZhuRou: 1, farming_DaCong: 1, }, Cycle: 20, quicken: 300, },

        /** 炸酱面 */               "eat_ZhaJiangMian": { Type: 0, unlock: 10, material: { noodle_MianTiao: 1, farm_ZhuRou: 1, bean_DouYa: 1, }, Cycle: 20, quicken: 300, },
        /** 八宝甜饭 */             "eat_BaBaoTianFan": { Type: 0, unlock: 11, material: { farming_DaoZi: 2, fruit_MiZao: 1, fruit_PuTaoGan: 1, orchard_HeTao: 1, }, Cycle: 20, quicken: 300, },
        /** 春卷 */                     "eat_ChunJuan": { Type: 0, unlock: 12, material: { farming_XiaoMai: 1, bean_DouFuGan: 1, farming_DaBaiCai: 1, }, Cycle: 20, quicken: 300, },
        /** 海鲜炒饭 */             "eat_HaiXianChaoFan": { Type: 0, unlock: 13, material: { farming_DaoZi: 2, seafood_XiaRouGan: 1, farming_YangCong: 1, }, Cycle: 20, quicken: 300, },
        /** 蟹黄包 */                "eat_XieHuangBao": { Type: 0, unlock: 14, material: { farming_XiaoMai: 2, fish_DaZhaXie: 1, farm_ZhuRou: 1, }, Cycle: 20, quicken: 300, },


        //  ****************************   1.凉菜
        /**   蒜泥黄瓜 */           "eat_SuanNiHuangGua": { Type: 1, unlock: 0, material: { farming_HuangGua: 1, sauce_BaiCu: 1, farming_DaSuan: 1, }, Cycle: 20, quicken: 300, },
        /**   尖椒皮蛋 */           "eat_JianJiaoPiDan": { Type: 1, unlock: 1, material: { egg_SongHuaDan: 1, farming_LaJiao: 1, }, Cycle: 25, quicken: 300, },
        /**   凉拌豆腐丝 */       "eat_LiangBanDouFuSi": { Type: 1, unlock: 2, material: { bean_DouFuGan: 1, farming_LaJiao: 1, oil_XiangYou: 1, }, Cycle: 20, quicken: 300, },
        /**   凉拌泡菜 */           "eat_LianBanPaoCai": { Type: 1, unlock: 3, material: { pickle_SuanCai: 1, pickle_PaoCai: 1, oil_XiangYou: 1, }, Cycle: 20, quicken: 300, },
        /**   凉拌腐竹 */           "eat_LiangBanFuZhu": { Type: 1, unlock: 4, material: { bean_FuZhu: 1, oil_LaJiaoYou: 1, farming_DaCong: 1, }, Cycle: 20, quicken: 300, },

        /**   火山飘雪 */           "eat_HuoShanPiaoXue": { Type: 1, unlock: 5, material: { farming_XiaHongShi: 2, sugar_BaiTang: 1, }, Cycle: 20, quicken: 300, },
        /**   水果沙拉 */           "eat_ShuiGuoShaLa": { Type: 1, unlock: 6, material: { milk_SuanNai: 1, orchard_PingGuo: 1, orchard_TaoZi: 1, orchard_ChengZi: 1, }, Cycle: 20, quicken: 300, },
        /**   老虎菜 */             "eat_LaoHuCai": { Type: 1, unlock: 7, material: { farming_LaJiao: 2, farming_HuangGua: 1, farming_DaCong: 1, }, Cycle: 20, quicken: 300, },
        /**   老醋花生 */           "eat_LaoCouHuaSheng": { Type: 1, unlock: 8, material: { farming_HuaSheng: 2, sauce_ChengCu: 1, sugar_BaiTang: 1, }, Cycle: 20, quicken: 300, },
        /**   椒麻鸡 */             "eat_JiaoMaJi": { Type: 1, unlock: 9, material: { farm_JiRou: 1, farming_YangCong: 1, oil_LaJiaoYou: 1, }, Cycle: 20, quicken: 300, },

        /**   凉拌猪头肉 */        "eat_LiangBanZhuTouRou": { Type: 1, unlock: 10, material: { farm_ZhuRou: 1, farming_DaSuan: 1, oil_LaJiaoYou: 1, }, Cycle: 20, quicken: 300, },
        /**   醉虾 */                   "eat_ZuiXia": { Type: 1, unlock: 11, material: { fish_DuiXia: 2, makeWine_HuangJiu: 1, farming_LaJiao: 1, }, Cycle: 20, quicken: 300, },
        /**   卤味拼盘 */           "eat_LuWeiPingPan": { Type: 1, unlock: 12, material: { sauce_ShengChou: 1, bean_DouFuGan: 1, meat_XiangChang: 1, egg_LuDan: 1, }, Cycle: 25, quicken: 300, },
        /**   白切羊肉 */           "eat_BaiTieYangRou": { Type: 1, unlock: 13, material: { farm_YangRou: 1, farming_DaSuan: 1, farming_DaCong: 1, }, Cycle: 20, quicken: 300, },
        /**   麻辣羊肉 */           "eat_MaLaYangRou": { Type: 1, unlock: 14, material: { oil_LaJiaoYou: 1, farm_YangRou: 1, }, Cycle: 20, quicken: 300, },


        //  ****************************   2.热菜
        /**   土豆丝 */              "eat_TuDouSi": { Type: 2, unlock: 0, material: { farming_TuDou: 2, farming_LaJiao: 1, sauce_BaiCu: 1, }, Cycle: 20, quicken: 300, },
        /**   麻婆豆腐 */           "eat_MaPoDuFu": { Type: 2, unlock: 1, material: { bean_DouFu: 2, pickle_DouBanJiang: 1, farming_LaJiao: 1, }, Cycle: 20, quicken: 300, },
        /**   西红柿炒鸡蛋 */   "eat_XiHongShiChaoJiDan": { Type: 2, unlock: 2, material: { farming_XiaHongShi: 1, farm_JiDan: 1, }, Cycle: 20, quicken: 300, },
        /**   拔丝红薯 */           "eat_BaSiHongShou": { Type: 2, unlock: 3, material: { farming_HongShu: 2, sugar_BaiTang: 1, }, Cycle: 20, quicken: 300, },
        /**   宫保鸡丁 */           "eat_GongBaoJiDing": { Type: 2, unlock: 4, material: { farm_JiRou: 1, farming_LaJiao: 1, farming_HuaSheng: 1, }, Cycle: 20, quicken: 300, },

        /**   香干炒腊肉 */       "eat_XiangGanChaoLaRou": { Type: 2, unlock: 5, material: { bean_DouFuGan: 2, meat_LaRou: 1, }, Cycle: 20, quicken: 300, },
        /**   清蒸鲤鱼 */           "eat_QingZhengLiYu": { Type: 2, unlock: 6, material: { fish_LiYu: 1, farming_DaCong: 1, sauce_ShengChou: 1, }, Cycle: 20, quicken: 300, },
        /**   红烧鲤鱼 */           "eat_HongShaoLiYu": { Type: 2, unlock: 7, material: { fish_LiYu: 1, sauce_LaoChou: 1, }, Cycle: 20, quicken: 300, },
        /**   葱烧海参 */           "eat_CongShaoHaiShen": { Type: 2, unlock: 8, material: { XY_HaiShen: 2, farming_DaCong: 1, }, Cycle: 20, quicken: 300, },
        /**   香辣蟹 */              "eat_XiangLaXie": { Type: 2, unlock: 9, material: { fish_DaZhaXie: 2, farming_LaJiao: 1, farming_DaCong: 1, }, Cycle: 20, quicken: 300, },

        /**   麻辣小龙虾 */       "eat_MaLaXiaoLongXia": { Type: 2, unlock: 10, material: { fish_XiaoLongXia: 3, oil_LaJiaoYou: 1, }, Cycle: 20, quicken: 300, },
        /**   蒜蓉蒸扇贝 */       "eat_SuanRongZhengShanBei": { Type: 2, unlock: 11, material: { fish_ShanBei: 2, farming_DaSuan: 2, }, Cycle: 20, quicken: 300, },
        /**   狮子头 */               "eat_ShiZiTou": { Type: 2, unlock: 12, material: { farming_XiaoMai: 1, farm_ZhuRou: 1, }, Cycle: 20, quicken: 300, },
        /**   红烧肉 */              "eat_HongShaoRou": { Type: 2, unlock: 13, material: { farm_ZhuRou: 2, sauce_LaoChou: 1, sugar_BingTang: 1, }, Cycle: 20, quicken: 300, },
        /**   土豆烧排骨 */        "eat_TuDouShaoPaiGu": { Type: 2, unlock: 14, material: { farm_ZhuRou: 1, farming_TuDou: 1, sauce_LaoChou: 1, }, Cycle: 20, quicken: 300, },



        //  ****************************   3.汤
        /** 西红柿鸡蛋汤 */   "eat_XiHongShiJiDanTang": { Type: 3, unlock: 0, material: { farming_XiaHongShi: 1, farm_JiDan: 1, }, Cycle: 20, quicken: 300, },
        /** 醪糟鸡蛋汤 */       "eat_LaoZaoJiDanTang": { Type: 3, unlock: 1, material: { makeWine_LaoZao: 1, farm_JiDan: 1, }, Cycle: 20, quicken: 300, },
        /** 八宝粥 */               "eat_BaoBaoZhou": { Type: 3, unlock: 2, material: { farming_DaoZi: 2, orchard_HongZao: 1, fruit_PuTaoGan: 1, orchard_HeTao: 1, }, Cycle: 20, quicken: 300, },
        /** 酸辣汤 */               "eat_SuanLaTang": { Type: 3, unlock: 3, material: { bean_DouFu: 1, farming_DaCong: 1, sauce_ChengCu: 1, }, Cycle: 20, quicken: 300, },
        /** 三鲜汤 */               "eat_SanXianTang": { Type: 3, unlock: 4, material: { seafood_XiaRouGan: 2, farming_HuLuoBo: 2, farm_JiDan: 1, }, Cycle: 20, quicken: 300, },

        /** 罗宋汤 */               "eat_LuoSongTang": { Type: 3, unlock: 5, material: { farm_ZhuRou: 1, farming_HuLuoBo: 1, farming_YangCong: 1, farming_XiaHongShi: 1, }, Cycle: 20, quicken: 300, },
        /** 西湖瘦肉羹 */       "eat_XiHuShuRouGeng": { Type: 3, unlock: 6, material: { farm_ZhuRou: 1, bean_DouFu: 1, farm_JiDan: 1, }, Cycle: 20, quicken: 300, },
        /** 鱼丸汤 */               "eat_YuWanTang": { Type: 3, unlock: 7, material: { seafood_YuWan: 1, fish_DuiXia: 1, farming_DaBaiCai: 1, }, Cycle: 20, quicken: 300, },
        /** 甲鱼汤 */               "eat_JiaYuTang": { Type: 3, unlock: 8, material: { fish_JiaYu: 1, meat_HuoTui: 1, farming_DaCong: 1, XY_ChongCao: 1 }, Cycle: 20, quicken: 300, },
        /** 鲫鱼豆腐汤 */       "eat_LiYuDouFuTang": { Type: 3, unlock: 9, material: { fish_JiYu: 1, bean_DouFu: 1, }, Cycle: 20, quicken: 300, },

        /** 萝卜排骨汤 */       "eat_HuLuoBoPaiGuTang": { Type: 3, unlock: 10, material: { farming_LuoBo: 1, farm_ZhuRou: 1, }, Cycle: 20, quicken: 300, },
        /** 牛奶炖雪蛤 */       "eat_NiuNaiDunXueHa": { Type: 3, unlock: 11, material: { farm_NiuNai: 2, XY_XueLi: 1, orchard_HongZao: 1, XY_GouQi: 1, sugar_BingTang: 1, }, Cycle: 20, quicken: 300, },
        /** 人参炖鸡汤 */       "eat_RenShenDunJiTang": { Type: 3, unlock: 12, material: { XY_RenShen: 1, farm_JiRou: 1, orchard_HongZao: 1, XY_SongRong: 1, }, Cycle: 20, quicken: 300, },
        /** 鱼翅银耳燕窝羹 */  "eat_YuChiYinErYanWoGeng": { Type: 3, unlock: 13, material: { XY_YinEr: 1, XY_YanWu: 2, XY_YuChi: 1, sugar_BingTang: 1, }, Cycle: 20, quicken: 300, },
        /** 佛跳墙 */               "eat_FuoTiaoQiang": { Type: 3, unlock: 14, material: { XY_BaoYu: 1, XY_HaiShen: 1, meat_HuoTui: 1, }, Cycle: 20, quicken: 300, },
    }



    /** 垃圾 配置 */
    static rubbish_config: { [propertys: string]: RubbishConfigInterface } = {

        //  ****************************  1.厨余 垃圾
         /** 鱼骨 */                 "Waste_YuGu": { Type: 0, unlock: 0, Price: 5 },
         /** 冰激凌甜筒 */      "Waste_BingQiLinQianTong": { Type: 0, unlock: 0, Price: 6 },
         /** 香蕉皮 */              "Waste_XiangJiaoPi": { Type: 0, unlock: 0, Price: 7 },
         /** 橘子皮 */              "Waste_JuZiPi": { Type: 0, unlock: 0, Price: 8 },
         /** 苹果核 */              "Waste_PingGuoHe": { Type: 0, unlock: 0, Price: 9 },
         /** 骨头 */                "Waste_GuTou": { Type: 0, unlock: 0, Price: 10 },


        //  ****************************  2.其他 垃圾
        /** 卫生纸 */               "Waste_WeiShangZhi": { Type: 1, unlock: 2, Price: 10 },
        /** 烟蒂 */                   "Waste_YanDi": { Type: 1, unlock: 2, Price: 12 },
        /** 一次性筷子 */        "Waste_YiCiXingKuaiZi": { Type: 1, unlock: 2, Price: 14 },
        /** 用过的餐巾纸 */     "Waste_YongGuoCanJinZhi": { Type: 1, unlock: 2, Price: 16 },
        /** 一次性纸杯 */        "Waste_YiCiXingZhiBei": { Type: 1, unlock: 2, Price: 18 },
        /** 废弃口罩 */            "Waste_FeiQiKouZhao": { Type: 1, unlock: 2, Price: 20 },

        //  ****************************  3.回收 垃圾
         /** 易拉罐 */        "Waste_YiLaGuan": { Type: 2, unlock: 5, Price: 15 },
         /** 矿泉水瓶 */        "Waste_KuangQuanShuiPing": { Type: 2, unlock: 5, Price: 18 },
         /** 旧手机 */        "Waste_JiuShouJi": { Type: 2, unlock: 5, Price: 21 },
         /** 废纸 */        "Waste_FeiZhi": { Type: 2, unlock: 5, Price: 24 },
         /** 玩具 */        "Waste_WanJu": { Type: 2, unlock: 5, Price: 27 },
         /** 啤酒瓶 */        "Waste_PiJiuPing": { Type: 2, unlock: 5, Price: 30 },

        //  ****************************  4.有害 垃圾
         /** 电池 */        "Waste_DianChi": { Type: 3, unlock: 8, Price: 20 },
         /** 铅笔 */        "Waste_QianBi": { Type: 3, unlock: 8, Price: 24 },
         /** 打火机 */        "Waste_DaHuoJi": { Type: 3, unlock: 8, Price: 28 },
         /** 胶囊 */        "Waste_JiaoNang": { Type: 3, unlock: 8, Price: 32 },
         /** 废油漆桶 */        "Waste_FeiQiYouTong": { Type: 3, unlock: 8, Price: 36 },
         /** 电灯泡 */        "Waste_DianDengPao": { Type: 3, unlock: 8, Price: 40 },
    }



}