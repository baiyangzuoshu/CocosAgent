import { UI_Events } from "../../View/currency/UI_Events";
import { FuncCommon } from "../M_Basics/CommonFun";
import { GameData } from "../M_Basics/GameData";
import { RoomConfig } from "../M_config/RoomConfig";
import GameSDK from "../network/GameSDK";
import { DMA_StorageRoom } from "./DMA_StorageRoom";
import { DMC_Achievement } from "./DMC_Achievement";
import { DMC_Task } from "./DMC_Task";

/** 货运站  */
export class DMA_FreightStation {

	/** 实例化对象 */
	private static _New: DMA_FreightStation;
	/** 实例化方法 */
	public static get instance() {
		if (null == this._New) {
			this._New = new DMA_FreightStation();
		}
		return this._New;
	}

	/** 货运站  数据  */
	FreightStation_Data: Array<{
		/** 订单时间  -1立即显示 否则显示倒计时 */
		endTime: number,
		/** 订单价格 */
		profit: number,
		/** 订单详情 */
		Data: Array<{
			/** 物品Id */
			id: string,
			/** 物品数*/
			num: number,
		}>
	}> = [];


	/** 货运车  数据  */
	FreightCar_Data: {
		/** 是否拥有  -1未购买 0已购买未使用 1使用中  */
		own: Array<number>,
		/** 装载详情 */
		Data: {
			/** 0未装载 1已装载但未出发 2已出发 3未领取  */
			state: number,
			/** 结束时间*/
			endTime: number,
			/** 装载数 */
			count: number,
			/** 最大载量 */
			maxNum: number,
			/** 收益 */
			profit: number,
		}
	} = {
			own: [],
			Data: {
				state: 0,
				endTime: 0,
				count: 0,
				maxNum: 0,
				profit: 0
			}
		}

	/** 货运站 订单系数 */
	FreightStationOrderRatio: Array<number> = [
		2.5, 2.4, 2.3, 2.2, 2.1,
		2.0, 1.9, 1.8, 1.7, 1.6,
		1.5, 1.4, 1.3, 1.2, 1.1,
		1.0, 1.0, 1.0, 1.0, 1.0,
		1.0, 1.0, 1.0, 1.0, 1.0,
		1.0, 1.0, 1.0, 1.0, 1.0,
		1.0, 1.0, 1.0, 1.0, 1.0,
		1.0, 1.0, 1.0, 1.0, 1.0,
		1.0, 1.0, 1.0, 1.0, 1.0,
		1.0, 1.0, 1.0, 1.0, 1.0,
		1.0, 1.0, 1.0, 1.0, 1.0,
		1.0, 1.0, 1.0, 1.0, 1.0,
		1.0, 1.0, 1.0, 1.0, 1.0,
	]

	/** 初始化 货运站 */
	initFreightStation(): void {

		let Level = GameData.instance.MasterData.FreightStationLevel;
		let len = RoomConfig.freightStation_config[Level].Num;

		for (let index = 0; index < len; index++) {
			if (index == 0) {
				/**  收入增加系数 */
				let addIncome = RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel].Income / 100;
				this.FreightStation_Data[index] = {
					endTime: -1,
					profit: (GameData.instance.foodPrice["noodle_ManTou"] * 2 + GameData.instance.foodPrice["noodle_HuaJuan"]) * (1 + addIncome) * GameData.instance.basePrice_FreightStation * this.FreightStationOrderRatio[GameData.instance.MasterData.MainRoomLevel],
					Data: [
						{ id: "noodle_ManTou", num: 2 },
						{ id: "noodle_HuaJuan", num: 1 },
					],
				}
			} else {
				let data = this.generateFreightStationOrder();
				this.FreightStation_Data[index] = {
					endTime: -1,
					profit: data.profit,
					Data: data.orderArr,
				}
			}

		}
		this.FreightCar_Data = {
			own: [],
			Data: {
				state: 0,
				endTime: GameData.instance.TimeServer,
				count: 0,
				maxNum: RoomConfig.freightStationCar_config[0].capacity, // 运输车容量
				profit: 0
			}
		}

		let len2 = RoomConfig.freightStationCar_config.length;
		for (let index = 0; index < len2; index++) {
			this.FreightCar_Data.own[index] = (index == 0 ? 1 : -1);
		}

		this.FreightStation_Data = FuncCommon.getStorage("FreightStation_Data", this.FreightStation_Data);
		this.FreightCar_Data = FuncCommon.getStorage("FreightCar_Data", this.FreightCar_Data);

		cc.log(`%c 货运站 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.FreightStation_Data);
		cc.log(`%c 货运车 数据`, 'font-size : 12px ; color : #FF0F00 ;', this.FreightCar_Data);
	}

	/** 生产订单 */
	generateFreightStationOrder(): {
		profit: number;
		orderArr: {
			/** 物品名ID */
			id: string;
			/** 物品数量 */
			num: number;
		}[];
	} {
		/** 订单信息 */
		let orderArr: Array<{
			/** 物品名ID */
			id: string,
			/** 物品数量 */
			num: number,
		}> = [];
		/** 订单 价值 */
		let profit = 0;

		/**  收入增加系数 */
		let addIncome = RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel].Income / 100;

		/** 随机种类数量 */
		let lenRandNum = FuncCommon.GetRandNum(2, 4);
		/** 已解锁数量 */
		let lenMaxNum = GameData.instance.unlockItem.length;

		/** 打乱已解锁物品 */
		let itemArr = FuncCommon.Func_Array_shuffle(GameData.instance.unlockItem);

		let len = Math.min(lenRandNum, lenMaxNum);
		for (let index = 0; index < len; index++) {
			let Num = FuncCommon.GetRandNum(2, 5);
			orderArr[index] = {
				id: itemArr[index],
				num: Num
			}
			profit += GameData.instance.foodPrice[itemArr[index]] * Num * (1 + addIncome) * GameData.instance.basePrice_FreightStation * this.FreightStationOrderRatio[GameData.instance.MasterData.MainRoomLevel];
		}


		UI_Events.instance.emitEvents("FreightStation_HongDianTips");
		return { profit: profit, orderArr: orderArr }



	}


	/** 查看物品数量 */
	FreightStation_ViewItemNum(itmeID: string) {
		let count = 0;
		let Level = GameData.instance.MasterData.FreightStationLevel;
		let len = RoomConfig.freightStation_config[Level].Num;

		for (let index = 0; index < len; index++) {
			if (this.FreightStation_Data[index].endTime == -1) // 立即显示
			{
				let len2 = this.FreightStation_Data[index].Data.length;
				for (let TT = 0; TT < len2; TT++) {
					if (this.FreightStation_Data[index].Data[TT].id == itmeID) {
						count += this.FreightStation_Data[index].Data[TT].num;
					}
				}
			}
		}
		return count;
	}

	/** 查看订单是否 存在满足 */
	FreightStation_order_issatisfy() {
		let Level = GameData.instance.MasterData.FreightStationLevel;
		let len1 = RoomConfig.freightStation_config[Level].Num;

		for (let index = 0; index < len1; index++) {
			if (this.FreightStation_Data[index].endTime == -1) // 立即显示
			{
				let count = 0;
				let len2 = this.FreightStation_Data[index].Data.length;
				for (let i = 0; i < len2; i++) {

					if (DMA_StorageRoom.instance.ViewItemNumber(this.FreightStation_Data[index].Data[i].id) >= this.FreightStation_Data[index].Data[i].num)// 满足
					{
						count++;
					}
				}
				if (count >= len2) {
					return true;
				}
			}
		}
		return false;
	}


	/**
	 * 删除订单
	 * @param index 位置
	 */
	deleteFreightStationOrder(index: number): void {

		let Level = GameData.instance.MasterData.FreightStationLevel;
		/** 周期时间 */
		let CycleTime = RoomConfig.freightStation_config[Level].Cycle * 1000;

		let data = this.generateFreightStationOrder();
		this.FreightStation_Data[index] = {
			endTime: GameData.instance.TimeServer + CycleTime,
			profit: data.profit,
			Data: data.orderArr,
		}
		FuncCommon.setStorage("FreightStation_Data", this.FreightStation_Data);
	}

	/**
	 * 立即获得
	 * @param index 位置
	 * @param type  1宝石 2视频 默认
	 */
	FastFreightStationOrder(index: number, type: number,): 0 | 1 {
		if (type == 1) {
			if (GameData.instance.MasterData.GameGem < 1)
				return 1; // 宝石不足

			//修改宝石
			GameData.instance.setGameGem(0 - 1);
		}

		this.FreightStation_Data[index].endTime = -1;
		FuncCommon.setStorage("FreightStation_Data", this.FreightStation_Data);
		UI_Events.instance.emitEvents("FreightStation_HongDianTips");
		return 0; //OK
	}

	/**
	 * 装载 订单
	 * @param index 位置
	 */
	loadFreightStationOrder(index: number): 0 | 1 | 2 | 3 | 4 {

		if (this.FreightCar_Data.Data.state == 2)
			return 1;; // 送货中 无法装载

		if (this.FreightCar_Data.Data.state == 3)
			return 2; // 未领取 无法装载

		/** 已装载数量 */
		let count = this.FreightCar_Data.Data.count;
		/** 最大容量 */
		let countMax = this.FreightCar_Data.Data.maxNum;
		/** 数量 */
		let num = 0;
		let len = this.FreightStation_Data[index].Data.length;
		for (let i = 0; i < len; i++) {
			num += this.FreightStation_Data[index].Data[i].num;
			if (this.FreightStation_Data[index].Data[i].num > DMA_StorageRoom.instance.ViewItemNumber(this.FreightStation_Data[index].Data[i].id))
				return 3; // 装载失败(物品数量不足)
		}
		if (num > (countMax - count))
			return 4; // 运输车 容量不足

		for (let i = 0; i < len; i++) {
			DMA_StorageRoom.instance.ModifyNum(this.FreightStation_Data[index].Data[i].id, 0 - (this.FreightStation_Data[index].Data[i].num));
		}

		this.FreightCar_Data.Data.state = 1;
		this.FreightCar_Data.Data.count += num;
		this.FreightCar_Data.Data.profit += this.FreightStation_Data[index].profit;
		this.deleteFreightStationOrder(index);

		FuncCommon.setStorage("FreightCar_Data", this.FreightCar_Data);
		return 0; // ok
	}





	/** 开始送货 */
	startDelivery(): 0 | 1 {
		if (this.FreightCar_Data.Data.state == 0)
			return 1; // 未装载货物

		/** 当前使用的船 */
		let carId = this.FreightCar_Data.own.indexOf(1);
		this.FreightCar_Data.Data.state = 2;
		this.FreightCar_Data.Data.count = 0;

		if (GameData.instance.IsGuidePattern == true) //   引导模式 
		{
			this.FreightCar_Data.Data.endTime = GameData.instance.TimeServer + 2000;
		}
		else  //   非 引导模式 
		{
			/** 周期时间 */
			let CycleTime = RoomConfig.freightStationCar_config[carId].Cycle * 1000;
			this.FreightCar_Data.Data.endTime = GameData.instance.TimeServer + CycleTime;
		}

		FuncCommon.setStorage("FreightCar_Data", this.FreightCar_Data);

		// 支线任务 进度
		DMC_Task.instance.addTaskBranchLine("delivery", 1);

		// 每日任务 进度
		DMC_Task.instance.addTaskEveryDay("delivery", 1);

		// 成就进度
		DMC_Achievement.instance.progressAddAchievement("delivery", 1);

		return 0; // ok
	}

	/**
	 * 加速送货
	 * @param type  0视频或者默认 1宝石 
	 */
	FastDelivery(type: number = 0): 0 | 1 {
		if (type == 1) {
			if (GameData.instance.MasterData.GameGem < 2)
				return 1; // 宝石不足

			//修改宝石
			GameData.instance.setGameGem(0 - 2);
		}

		this.FreightCar_Data.Data.state = 3;
		this.FreightCar_Data.Data.endTime = GameData.instance.TimeServer;
		FuncCommon.setStorage("FreightCar_Data", this.FreightCar_Data);
		UI_Events.instance.emitEvents("FreightStation_HongDianTips");
		return 0; // ok
	}

	/** 领取订单 收益 */
	receiveDeliveryProfit(multiples: number = 1): void {
		GameData.instance.setGameCash(this.FreightCar_Data.Data.profit * multiples);

		/** 当前车 */
		let carId = DMA_FreightStation.instance.FreightCar_Data.own.indexOf(1);
		let material = RoomConfig.freightStationCar_config[carId].material;
		for (const key in material) {
			DMA_StorageRoom.instance.ModifyNum(key, material[key] * multiples);
		}

		this.FreightCar_Data.Data.state = 0;
		this.FreightCar_Data.Data.profit = 0;
		this.FreightCar_Data.Data.count = 0;
		this.FreightCar_Data.Data.endTime = -1;
		FuncCommon.setStorage("FreightCar_Data", this.FreightCar_Data);
		UI_Events.instance.emitEvents("FreightStation_HongDianTips");
	}

	/** 升级货运站 */
	UpFreightStation(): 0 | 1 | 2 | 3 | 4 {
		/** 货运站 等级 */
		let Level = GameData.instance.MasterData.FreightStationLevel;

		let LevelMax = RoomConfig.freightStation_config.length;
		if (Level >= (LevelMax - 1))
			return 1;  // 满级

		if (GameData.instance.MasterData.MainRoomLevel < RoomConfig.freightStation_config[Level].unlock)
			return 4;  // 未解锁

		/**升级 价格 */
		let cash = RoomConfig.freightStation_config[Level + 1].Price;
		if (GameData.instance.MasterData.GameCash < cash)
			return 2; // 钞票不足

		/** 升级材料 */
		let UpMaterial = RoomConfig.freightStation_config[GameData.instance.MasterData.FreightStationLevel + 1].material;
		for (const key in UpMaterial) {
			if (UpMaterial[key] > DMA_StorageRoom.instance.ViewItemNumber(key)) {
				return 3;  // 材料 不足
			}
		}

		/** 扣除材料 */
		for (const key in UpMaterial) {
			DMA_StorageRoom.instance.ModifyNum(key, 0 - UpMaterial[key]);
		}

		// 修改钞票
		GameData.instance.setGameCash(0 - cash);

		/** 升级前 订单个数 */
		let Num1 = RoomConfig.freightStation_config[Level].Num;
		/** 升级后 订单个数 */
		let Num2 = RoomConfig.freightStation_config[Level + 1].Num;

		if (Num2 > Num1)  // 增加一条新订单
		{
			/** 周期时间 */
			let CycleTime = RoomConfig.freightStation_config[Level + 1].Cycle * 1000;
			let data = this.generateFreightStationOrder();
			this.FreightStation_Data.push({
				endTime: GameData.instance.TimeServer + CycleTime,
				profit: data.profit,
				Data: data.orderArr,
			});
		}

		FuncCommon.setStorage("FreightStation_Data", this.FreightStation_Data);

		GameData.instance.MasterData.FreightStationLevel += 1;
		FuncCommon.setStorage("MasterData", GameData.instance.MasterData);


		/** 主线任务 进度 */
		DMC_Task.instance.addTaskThread("freightStation");


        GameSDK.postEvent2("trestle_level", GameData.instance.MasterData.FreightStationLevel + 1);
		
		return 0; // ok
	}

	/** 购买 送货车 */
	buyDeliveryCar(id: number): 0 | 1 {

		/** 价格 */
		let cash = RoomConfig.freightStationCar_config[id].Price;
		if (GameData.instance.MasterData.GameCash < cash)
			return 1; // 钞票不足

		// 修改钞票
		GameData.instance.setGameCash(0 - cash);

		if (this.FreightCar_Data.Data.state == 0) {
			let carId = this.FreightCar_Data.own.indexOf(1);
			this.FreightCar_Data.own[carId] = 0;
			this.FreightCar_Data.own[id] = 1;

			this.FreightCar_Data.Data.maxNum = RoomConfig.freightStationCar_config[id].capacity;// 运输车容量
		} else {
			this.FreightCar_Data.own[id] = 0;
		}


		FuncCommon.setStorage("FreightCar_Data", this.FreightCar_Data);
		return 0; // OK
	}

	/** 更换 送货车 */
	replaceDeliveryCar(id: number): 0 | 1 | 2 | 3 {
		if (this.FreightCar_Data.Data.state == 1)
			return 1; // 已装载货物 不可更换 
		if (this.FreightCar_Data.Data.state == 2)
			return 2; // 运输中  不可更换 
		if (this.FreightCar_Data.Data.state == 3)
			return 3; // 未领取奖励(材料)

		let carId = this.FreightCar_Data.own.indexOf(1);
		this.FreightCar_Data.own[carId] = 0;
		this.FreightCar_Data.own[id] = 1;

		this.FreightCar_Data.Data.maxNum = RoomConfig.freightStationCar_config[id].capacity; // 运输车容量

		FuncCommon.setStorage("FreightCar_Data", this.FreightCar_Data);
		return 0; // OK
	}
}
