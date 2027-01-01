import { UI_Events } from "../../View/currency/UI_Events";
import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";
import { DMC_Task } from "./DMC_Task";

/** 小卖部  */
export class DMA_Canteen {

	/** 实例化对象 */
	private static _New: DMA_Canteen;
	/** 实例化方法 */
	public static get instance() {
		if (null == this._New) {
			this._New = new DMA_Canteen();
		}
		return this._New;
	}

	/** 小卖部数据 0生鲜 1文具 2食品 3生活 */
	Canteen_Data: {

		/** 格子价格 */
		price: number,

		/** 累计收益 */
		profit: number,

		/** 货架数据 */
		data: Array<{

			/** 格子数 Max20个 */
			lattices: number,

			/** 容量 Max20个 */
			capacity: number,

			/** 详细数据 生鲜 文具 食品 生活*/
			details: Array<{

				/** 物品标识ID */
				[propertys: string]: number,

			}>
		}>
	} = {
			price: 0,
			profit: 0,
			data: []
		}



	/** 初始化 小卖部 */
	initCanteen() {

		this.Canteen_Data = FuncCommon.getStorage("Canteen_Data", {
			profit: 0,
			price: 50,
			data: [
				{
					lattices: 20,
					capacity: 20,
					details: [{}, {}, {}],
				},
				{
					lattices: 20,
					capacity: 20,
					details: [{}, {}, {}],
				},
				{
					lattices: 20,
					capacity: 20,
					details: [{}, {}, {}],
				},
				{
					lattices: 20,
					capacity: 20,
					details: [{}, {}, {}],
				},
			]

		});
		cc.log(`%c 小卖部 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Canteen_Data);

	}


	/** 升级小卖部 */
	upCanteen() {

		if (GameData.instance.MasterData.transitStationLevel == -1)
			return 5; // 需先建造公交站

		let level = GameData.instance.MasterData.CanteenLevel + 1;
		let Maxlevel = RoomConfig.Canteen_config.length;
		if (level >= Maxlevel)
			return 1;  // 等级 已满

		if (GameData.instance.MasterData.MainRoomLevel < RoomConfig.Canteen_config[level].unlock)
			return 2;  // 主房等级不足

		/** 升级价格 */
		let cash = RoomConfig.Canteen_config[level].Price;
		if (GameData.instance.MasterData.GameCash < cash)
			return 3; // 钞票不足


		let material = RoomConfig.Canteen_config[level].material;
		for (const key in material) {
			if (material[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
				return 4;  // 材料 不足
			}
		}

		//扣除 材料
		for (const key in material) {
			DMA_StorageRoom.instance.ModifyNum(key, 0 - material[key]);
		}

		//扣除 钞票
		GameData.instance.setGameCash(0 - cash);

		GameData.instance.MasterData.CanteenLevel += 1;
		FuncCommon.setStorage("MasterData", GameData.instance.MasterData);

		/** 主线任务 进度 */
		DMC_Task.instance.addTaskThread("canteen");

        GameSDK.postEvent2("stall_level", GameData.instance.MasterData.CanteenLevel + 1);

		return 0; // OK
	}


	/** 购买格子 */
	Buylattices(index: number) {
		if (this.Canteen_Data.data[index].details.length < 20) {
			let upGem = this.Canteen_Data.price;
			if (GameData.instance.MasterData.GameGem < upGem)
				return 1; // 宝石不足

			// 修改 宝石
			GameData.instance.setGameGem(0 - upGem);
			this.Canteen_Data.data[index].details.push({});
			FuncCommon.setStorage("Canteen_Data", this.Canteen_Data);
			return 0; // OK
		}

	}

	/**
	 * 货物上架
	 * @param index 类型ID
	 * @param posId  位置
	 * @param itemId 物品
	 */
	GoodsShelves(index: number, posId: number, itemId: string): 0 | 1 | 2 {

		/** 物品库存量 */
		let KuCunLiang = DMA_StorageRoom.instance.ViewItemNumber(itemId);

		if (KuCunLiang <= 0) {
			return 2;
		}

		let len = this.Canteen_Data.data[index].details.length;
		if (posId >= len)
			return 2; // 未解锁

		if (JSON.stringify(this.Canteen_Data.data[index].details[posId]) == "{}")  // 空位
		{
			if (KuCunLiang >= 20) // 大于等于容量上限
			{
				this.Canteen_Data.data[index].details[posId][itemId] = 20;
				DMA_StorageRoom.instance.ModifyNum(itemId, 0 - 20);
			}
			else // 小于容量上限
			{
				this.Canteen_Data.data[index].details[posId][itemId] = KuCunLiang;
				DMA_StorageRoom.instance.ModifyNum(itemId, 0 - KuCunLiang);
			}

			FuncCommon.setStorage("Canteen_Data", this.Canteen_Data);
			return 0; // ok
		}
		else // 非空位 
		{
			if (this.Canteen_Data.data[index].details[posId].hasOwnProperty(itemId) == true) // 是当前物品
			{

				/** 剩余容量 */
				let surplus = 20 - this.Canteen_Data.data[index].details[posId][itemId];

				if (KuCunLiang >= surplus) // 大于等于容量上限
				{
					this.Canteen_Data.data[index].details[posId][itemId] += surplus;
					DMA_StorageRoom.instance.ModifyNum(itemId, 0 - surplus);
				}
				else // 小于容量上限
				{
					this.Canteen_Data.data[index].details[posId][itemId] += KuCunLiang;
					DMA_StorageRoom.instance.ModifyNum(itemId, 0 - KuCunLiang);
				}

				FuncCommon.setStorage("Canteen_Data", this.Canteen_Data);
				return 0; // ok
			}
			else // 不是当前物品
			{
				return 1; // 已有别的物品
			}
		}
	}

	/**
	 * 生成订单
	 * @param type 
	 */
	OrderEstablish(type: number) {

		let Arr = [0, 1, 2, 3];

		// if (type >= 0 && type <= 4) // 成人男性
		// {
		// 	Arr = [1, 2, 3];
		// }
		// else if (type >= 5 && type <= 9) // 成人女性 
		// {
		// 	Arr = [0, 1, 2, 3];
		// }
		// else if (type >= 10 && type <= 14) // 老人
		// {
		// 	Arr = [0, 3];
		// }
		// else if (type >= 15) // 小学生 
		// {
		// 	Arr = [1, 2];
		// }

		let ArrObject = [];

		let len = Arr.length;
		for (let index = 0; index < len; index++) {
			let len2 = this.Canteen_Data.data[Arr[index]].details.length
			for (let TT = 0; TT < len2; TT++) {
				if (JSON.stringify(this.Canteen_Data.data[Arr[index]].details[TT]) != "{}")  // 非空位
				{
					ArrObject.push(this.Canteen_Data.data[Arr[index]].details[TT]);
				}
			}
		}

		let len2 = ArrObject.length
		if (len2 == 0) {
			return { code: 0, id: [], };
		} else {

			ArrObject = FuncCommon.Func_Array_shuffle(ArrObject);

			/** 小卖部 等级 */
			let level = GameData.instance.MasterData.CanteenLevel;
			/** 客人 购买数量 */
			let num = RoomConfig.Canteen_config[level].num;

			let Arrid = [];
			let len3 = Math.min(len2, num);
			for (let index = 0; index < len3; index++) {
				for (const key in ArrObject[index]) {
					Arrid[index] = key;
					if (GameData.instance.foodPrice.hasOwnProperty(key) == true) {
						this.Canteen_Data.profit += GameData.instance.foodPrice[key] * GameData.instance.basePrice_Canteen;
					} else {
						cc.log(key, "价格不存在");
					}

					ArrObject[index][key] -= 1;
					if (ArrObject[index][key] <= 0) {
						ArrObject[index][key] = 0;
						delete ArrObject[index][key];
					}

				}
			}

			FuncCommon.setStorage("Canteen_Data", this.Canteen_Data);

			// 支线任务 进度
			DMC_Task.instance.addTaskBranchLine("canteen", 1);

			// 每日任务 进度
			DMC_Task.instance.addTaskEveryDay("canteen", 1);

			// 成就进度
			DMC_Achievement.instance.progressAddAchievement("canteen", 1);

			UI_Events.instance.emitEvents("CanteenPre_Tips");

			return { code: 1, id: Arrid, };
		}
	}

	/**
	 * 领取收益
	 * @param multiples 倍数 1默认 2视频
	 * @returns 
	 */
	GainCanteenIncome(multiples: number = 1): 0 | 1 {
		if (this.Canteen_Data.profit <= 0) {
			return 1; // 暂无收益
		}

		//修改 钞票
		GameData.instance.setGameCash(this.Canteen_Data.profit * multiples);
		this.Canteen_Data.profit = 0;
		FuncCommon.setStorage("Canteen_Data", this.Canteen_Data);
		return 0; // OK
	}

}



// export class DMA_Canteen {

// 	/** 实例化对象 */
// 	private static _New: DMA_Canteen;
// 	/** 实例化方法 */
// 	public static get instance() {
// 		if (null == this._New) {
// 			this._New = new DMA_Canteen();
// 		}
// 		return this._New;
// 	}

// 	/** 小卖部数据 */
// 	Canteen_Data: {
// 		/** 格子数 默认5个*/
// 		lattices: number,
// 		/** 格子价格 */
// 		price: number,
// 		/** 容量 默认20*/
// 		capacity: number,
// 		/** 累计收益 */
// 		profit: number,
// 		/** 详细数据 */
// 		details: Array<{
// 			/** 物品标识ID */
// 			[propertys: string]: number,
// 		}>
// 	}

// 	/** 初始化 小卖部 */
// 	initCanteen() {
// 		this.Canteen_Data = FuncCommon.getStorage("Canteen_Data", {
// 			lattices: 5,
// 			price: 50,
// 			capacity: 20,
// 			profit: 0,
// 			details: [{}, {}, {}, {}, {},],
// 		});
// 		cc.log(`%c 小卖部 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.Canteen_Data);

// 	}

// 	/** 购买格子 */
// 	Buylattices() {
// 		let upGem = this.Canteen_Data.price;
// 		if (GameData.instance.MasterData.GameGem < upGem)
// 			return 1; // 宝石不足

// 		// 修改 宝石
// 		GameData.instance.setGameGem(0 - upGem);
// 		this.Canteen_Data.lattices += 1;
// 		this.Canteen_Data.details.push({});
// 		FuncCommon.setStorage("Canteen_Data", this.Canteen_Data);
// 		return 0; // OK
// 	}

// 	/** 升级小卖部 */
// 	upCanteen() {
// 		let level = GameData.instance.MasterData.CanteenLevel + 1;
// 		let Maxlevel = RoomConfig.Canteen_config.length;
// 		if (level >= Maxlevel)
// 			return 1;  // 等级 已满


// 		if (RoomConfig.Canteen_config[level].unlock > GameData.instance.MasterData.MainRoomLevel)
// 			return 2;  // 主房等级不足

// 		/** 升级价格 */
// 		let cash = RoomConfig.Canteen_config[level].Price;
// 		if (GameData.instance.MasterData.GameCash < cash)
// 			return 3; // 钞票不足


// 		let material = RoomConfig.Canteen_config[level].material;
// 		for (const key in material) {
// 			if (material[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
// 				return 4;  // 材料 不足
// 			}
// 		}

// 		//扣除 材料
// 		for (const key in material) {
// 			DMA_StorageRoom.instance.ModifyNum(key, 0 - material[key]);
// 		}

// 		//扣除 钞票
// 		GameData.instance.setGameCash(0 - cash);

// 		GameData.instance.MasterData.CanteenLevel += 1;
// 		FuncCommon.setStorage("MasterData", GameData.instance.MasterData);
// 		return 0; // OK
// 	}

// 	/**货物上架
// 	 * @param id 物品id
// 	 * @param num 数量
// 	 */
// 	GoodsShelves(id: string, num: number) {

// 		if (DMA_StorageRoom.instance.ViewItemNumber(id) < num)
// 			return 1;  // 物品数量不足

// 		/** 格子数 */
// 		let len = this.Canteen_Data.lattices;
// 		/** 容量 */
// 		let capacity = this.Canteen_Data.capacity;

// 		/** 剩余数量 */
// 		let surplusNum = num;

// 		// 先判断物品是否存在
// 		for (let i = 0; i < len; i++) {
// 			if (JSON.stringify(this.Canteen_Data.details[i]) != "{}") {
// 				if (this.Canteen_Data.details[i].hasOwnProperty(id) == true) // 存在当前物品
// 				{
// 					/** 剩余容量 */
// 					let val = capacity - this.Canteen_Data.details[i][id];
// 					if (val >= 1) // 容量未满
// 					{
// 						if (val >= surplusNum)  // 全部放入
// 						{
// 							this.Canteen_Data.details[i][id] += surplusNum;
// 							DMA_StorageRoom.instance.ModifyNum(id, 0 - surplusNum);
// 							surplusNum = 0;
// 							FuncCommon.setStorage("Canteen_Data", this.Canteen_Data);
// 							return 0; //ok
// 						}
// 						else // 放入部分 
// 						{
// 							this.Canteen_Data.details[i][id] += val;
// 							surplusNum -= val;
// 							DMA_StorageRoom.instance.ModifyNum(id, 0 - val);
// 						}
// 					}
// 				}
// 			}
// 		}

// 		// 在判断是否存在空位
// 		for (let i = 0; i < len; i++) {
// 			if (JSON.stringify(this.Canteen_Data.details[i]) == "{}") {
// 				if (this.Canteen_Data.details[i].hasOwnProperty(id) == false) // 不存在当前物品
// 				{
// 					this.Canteen_Data.details[i][id] = surplusNum;
// 					DMA_StorageRoom.instance.ModifyNum(id, 0 - surplusNum);
// 					surplusNum = 0;
// 					FuncCommon.setStorage("Canteen_Data", this.Canteen_Data);
// 					return 0; //ok
// 				}
// 			}
// 		}

// 		return 1; // 货架已满
// 	}

// 	/** 生成订单 */
// 	OrderEstablish() {

// 		/** 订单信息 */
// 		let _Order: {
// 			/** 默认0 空的 */
// 			code: number,
// 			id: Array<string>,
// 		} = {
// 			code: 0,
// 			id: []
// 		};

// 		/** 货架数据 */
// 		let len = this.Canteen_Data.details.length;
// 		/** 小卖部 等级 */
// 		let level = GameData.instance.MasterData.CanteenLevel;
// 		/** 客人 购买数量 */
// 		let num = RoomConfig.Canteen_config[level].num;

// 		let arr1 = [];
// 		for (let i = 0; i < len; i++) {
// 			if (JSON.stringify(this.Canteen_Data.details[i]) != "{}") {
// 				arr1.push(i)
// 			}
// 		}

// 		/** 打乱数组 */
// 		let arr2 = FuncCommon.Func_Array_shuffle(arr1);
// 		/** 求2个数的最小数 */
// 		let len2 = Math.min(num, arr2.length);

// 		for (let i = 0; i < len2; i++) {
// 			for (const key in this.Canteen_Data.details[arr2[i]]) {
// 				_Order.id.push(key);
// 				_Order.code = 1;
// 				this.Canteen_Data.price += GameData.instance.foodPrice[key];
// 				this.Canteen_Data.details[arr2[i]][key]--;
// 				if (this.Canteen_Data.details[arr2[i]][key] < 1) {
// 					this.Canteen_Data.details[arr2[i]] = {};
// 				}
// 			}
// 		}

// 		FuncCommon.setStorage("Canteen_Data", this.Canteen_Data);
// 		return _Order;
// 	}

// 	/**
// 	 * 领取收益
// 	 * @param multiples 倍数 1默认 2视频
// 	 * @returns 
// 	 */
// 	GainCanteenIncome(multiples: number = 1): 0 | 1 {
// 		if (this.Canteen_Data.price <= 0) {
// 			return 1; // 暂无收益
// 		}

// 		//修改 钞票
// 		GameData.instance.setGameCash(this.Canteen_Data.price * multiples);
// 		this.Canteen_Data.price = 0;
// 		FuncCommon.setStorage("Canteen_Data", this.Canteen_Data);
// 		return 0; // OK
// 	}
// }

