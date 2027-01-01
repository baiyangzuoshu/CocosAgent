
/****************************************************************************************************************************************************************************************************************************
********************************************************** 通用类型 接口  *********************************************************************************************************************************************************
****************************************************************************************************************************************************************************************************************************/


/** 耕田 花圃 果园 养殖 水产  配置格式  */
interface GoodsConfigInterface {

    /** 类型  
     * @param  耕田-Farming 
     * @param  花园-Garden 
     * @param  果园-Orchard 
     * @param  家禽养殖场-PoultryYard
     * @param  水产养殖场-FishYard
     * @param  食品加工厂-FoodWorkshop
     * */
    Type: string,

    /**子类型 厨房需要*/
    TypeSub?: string,

    /** 解锁等级(指的主房等级) */
    unlock: number,

    /** 加工等级(指的厨房等级)  */
    machining?: number,

    /** 种子或者买入 价格 */
    seedPrice?: number,

    /** 卖出 价格 */
    Price?: number,

    /** 成熟周期 单位秒 */
    Cycle?: number,

    /** 加速 时间计算 =1宝石 */
    quicken?: number,

    /** 加工所需原材料  */
    material?: { [propertys: string]: number },

}

/** 食堂菜品  配置格式*/
interface DishesConfigInterface {

    /** 类型 0主食 1凉菜 2热菜 3汤 */
    Type: number,

    /** 解锁等级(指的食堂等级) */
    unlock: number,

    /** 加工所需原材料  */
    material: { [propertys: string]: number },

    /** 成熟周期 单位秒(无用) */
    Cycle?: number,

    /** 加速 时间计算 =1宝石 */
    quicken: number,
}


/** 垃圾  配置格式*/
interface RubbishConfigInterface {

    /** 类型 0厨余 1其他 2回收 3有害*/
    Type: number,

    /** 解锁等级(指的垃圾站等级) */
    unlock: number,

    /** 出售价格  */
    Price: number,

}


/** 耕田 花圃 果园 养殖 水产  数据格式  */
interface produceData {

    /** 状态 0-未种植 1-生长中 2-成熟未收获 */
    state: number,

    /** 结束时间  */
    endTime: number,

    /** 产出 物品 id  */
    itemId: string,

    /** 产出 物品  数量 */
    itemNum: number,

    /** 位置等级默认-1 （可选属性  养殖 水产） */
    Poslevel?: number,

}


/** 厨房 配置接口 */
interface KitchenRoomConfigInterface {

    /** 主房 等级 */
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

    /** 解锁等级 */
    UnlockLevel: number,
}

/** 主房 配置接口 */
interface MainRoomConfigInterface {

    /** 主房 等级 */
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

    /** 解锁 设施 */
    facility: {

        /** 耕田 个数 1*/
        farming: number,

        /** 养殖 个数 2*/
        farm: number,

        /** 果园 个数 3*/
        orchard: number,

        /** 水产 个数 4*/
        fish: number,

        /** 花园 个数 5*/
        flowers: number,

        /** 货运站 等级 6 */
        freightStation: number,

        /** 公交站 等级 7 */
        transitStation: number,

        /** 厨房 等级 8*/
        kitchen: number,

        /** 小卖部 等级 9 */
        canteen: number,

        /** 物流中心 等级 10 */
        deliverGoods: number,

        /** 垃圾站 等级 11 */
        rarbageStation: number,

        /** 食堂 等级 12 */
        messHallStation: number,

    }

}

/** 库房 配置接口 */
interface StorageRoomConfigInterface {

    /** 主房 等级 */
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
}


/** 成就UI数据 */
interface ChengJiuDataInterface {

	/** 标识 */
	key: string,

	/** 奖励 */
	reward: number,

	/** 当前 需求值 */
	need: number,

	/** 当前 进度 */
	progress: number,

	/** 总 进度 */
	index: number,

}

