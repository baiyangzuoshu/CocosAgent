import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_DeliverGoods } from "../../Model/M_instance/DMA_DeliverGoods";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import { DMB_Farm } from "../../Model/M_instance/DMB_Farm";
import { DMB_Fish } from "../../Model/M_instance/DMB_Fish";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 物流中心 */
@ccclass("V_DeliverGoodsPre") export default class V_DeliverGoodsPre extends UI_ctrl {


	// LIFE-CYCLE CALLBACKS:

	// 函数调用顺序为： onLoad -> onEnable -> start -> update -> lateUpdate -> onDisable -> onDestroy

	// onLoad () {}

	// start () { }

	// update (dt) {}

	// /**节点的 active 属性从 false 变为 true 时，会激活 onEnable 回调 */
	// onEnable() { }

	// /**所在节点的 active 属性从 true 变为 false 时，会激活 onDisable 回调 */
	// onDisable() {}

	// /**当组件或者所在节点调用了 destroy()，则会调用 onDestroy 回调 */
	// onDestroy() {}


	/** 订单列表 */
	OrderList: cc.Node = null;

	/** 装载界面 */
	loadKuang: cc.Node = null;

	/** 计数 */
	_count: number = 0;

	_index: number = 0;
	_posId: number = 0;


	/** 物品ID */
	ItemId_ = "";

	/** 关闭事件 */
	CloseFunc() {
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("CloseGamePrefab", "DeliverGoodsPre");
	}


	/** 打开 初始化 */
	init(Data) {
		this.node.width = cc.winSize.width;
		this.node.height = cc.winSize.height;

		this._count = 0;

		this.OrderList = cc.find("Canvas/UIAddNode/DeliverGoodsPre/DiBan/state0/ScrollView/view/content");

		this.loadKuang = cc.find("Canvas/UIAddNode/DeliverGoodsPre/DiBan/state0/loadKuang");

		this.loadKuang.active = false;

		this.RefreshOrderList();
		this.RefreshDeliverLevel();

		this.add_button_Listen(cc.find("Canvas/UIAddNode/DeliverGoodsPre/DiBan/ShuoMing/UpBtn"), this, this.Func_UP, 0);
		this.add_button_Listen(cc.find("Canvas/UIAddNode/DeliverGoodsPre/DiBan/state0/butSetOut"), this, this.Func_SetOut, 0);

		this.add_button_Listen(this.loadKuang.getChildByName("node").getChildByName("butLoad"), this, this.Func_load, 0);
		this.add_button_Listen(this.loadKuang.getChildByName("node").getChildByName("Refresh"), this, this.Func_Refresh, 0);
		this.add_button_Listen(this.loadKuang.getChildByName("node").getChildByName("RefreshVideo"), this, this.Func_RefreshVideo, 0);
		this.add_button_Listen(this.loadKuang.getChildByName("node").getChildByName("obtainBtn"), this, this.Func_HuoQu, 0);

		this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("state1").getChildByName("node").getChildByName("Immediately"), this, this.ImmediatelyGem, 0);
		this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("state1").getChildByName("node").getChildByName("ImmediatelyVideo"), this, this.ImmediatelyVideo, 0);


		// 添加事件 关闭界面
		this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);

		UI_Events.instance.onEvents("V_DeliverGoodsPre_RefreshOrderList", this.RefreshOrderList, this);
		UI_Events.instance.onEvents("V_DeliverGoodsPre_RefreshDeliverLevel", this.RefreshDeliverLevel, this);
		UI_Events.instance.onEvents("V_DeliverGoodsPre_updateComeBack", this.updateComeBack, this);

		UI_Events.instance.emitEvents("CloseMask");


	}

	onDisable() {
		this.remove_button_Listen();
		this.IsItSmall = true;
		UI_Events.instance.offEvents("V_DeliverGoodsPre_RefreshOrderList", this.RefreshOrderList, this);
		UI_Events.instance.offEvents("V_DeliverGoodsPre_RefreshDeliverLevel", this.RefreshDeliverLevel, this);
		UI_Events.instance.offEvents("V_DeliverGoodsPre_updateComeBack", this.updateComeBack, this);
	}



	/** 刷新状态 */
	RefreshStatus() {
		this._count++;
		if (this._count >= 3) {
			this._count = 0;
			if (this.loadKuang.active == true) {
				this.loadKuang.active = false;
			}
		}
	}



	/** ui- 刷新订单列表 */
	RefreshOrderList() {

		/** 出发额外奖励 */
		let reward: number = 0;

		if (DMA_DeliverGoods.instance.DeliverGoods_Data.endTime == -1)  // 为出发点
		{

			this.node.getChildByName("DiBan").height = 1950;
			this.node.getChildByName("DiBan").getChildByName("state0").active = true;
			this.node.getChildByName("DiBan").getChildByName("state1").active = false;

			let len1 = RoomConfig.deliverGoods_config.length;
			let MaxNum = RoomConfig.deliverGoods_config[len1 - 1].Num;
			let currentNum = RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel].Num;

			for (let index = 0; index < MaxNum; index++) {
				if (this.OrderList.children[index] == undefined || this.OrderList.children[index] == null) // 不存在
				{
					this.OrderList.addChild(cc.instantiate(this.OrderList.children[0]));
				}

				this.OrderList.children[index].getChildByName("ShangPin").getChildByName("ID").getComponent(cc.Label).string = `${index + 1}`;

				if (index < currentNum) // 已解锁
				{
					this.OrderList.children[index].color = new cc.Color(255, 255, 255);
					this.OrderList.children[index].getChildByName("state0").active = true;
					this.OrderList.children[index].getChildByName("state1").active = false;

					reward += DMA_DeliverGoods.instance.DeliverGoods_Data.data[index].reward;

					this.OrderDetails(index);
				}
				else // 未解锁
				{
					this.OrderList.children[index].color = new cc.Color(145, 145, 145);
					this.OrderList.children[index].getChildByName("state0").active = false;
					this.OrderList.children[index].getChildByName("state1").active = true;
					this.OrderList.children[index].getChildByName("state1").getChildByName("Tips").getComponent(cc.Label).string = i18nMgr._getString(`logistics.unlockLevel`, [`${RoomConfig.deliverGoodsUnlockLevel[index] + 1}`]);
				}
			}

			this.node.getChildByName("DiBan").getChildByName("state0").getChildByName("icon_cash").getChildByName("cashNum").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(reward)}`;

		}
		else // 已出发
		{
			this.node.getChildByName("DiBan").height = 650;
			this.node.getChildByName("DiBan").getChildByName("state0").active = false;
			this.node.getChildByName("DiBan").getChildByName("state1").active = true;
			this.updateComeBack(false);


			this.node.getChildByName("DiBan").getChildByName("state1").getChildByName("node").getChildByName("ImmediatelyVideo").active = VideoSwitch.instance.DeliverGoodsImmediately;
		}
	}


	/** 刷新回来时间 */
	updateComeBack(Type: boolean) {
		if (Type == false) {
			cc.find("Canvas/UIAddNode/DeliverGoodsPre/DiBan/state1/Tips").getComponent(cc.Label).string = i18nMgr._getString("logistics.TipsTime", [`${FuncCommon.formatTime2(DMA_DeliverGoods.instance.DeliverGoods_Data.endTime - GameData.instance.TimeServer)}`]);
		} else {
			this.RefreshOrderList();
		}
	}

	/**
	 * ui- 订单详情
	 * @param index 索引
	 */
	OrderDetails(index: number) {

		/** 装载数量 */
		let progress = DMA_DeliverGoods.instance.DeliverGoods_Data.data[index].progress;
		/** 数量 */
		let orderNum = DMA_DeliverGoods.instance.DeliverGoods_Data.data[index].order.length;

		this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").getChildByName("nodeBtn").getChildByName("receive").off(cc.Node.EventType.TOUCH_START, this.Func_Receive, this);
		this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").getChildByName("nodeBtn").getChildByName("receiveVideo").off(cc.Node.EventType.TOUCH_START, this.Func_ReceiveVideo, this);

		if (progress >= orderNum) // 已全部装载
		{
			if (DMA_DeliverGoods.instance.DeliverGoods_Data.data[index].state == 0) // 未领取奖励
			{
				this.OrderList.children[index].getChildByName("state0").getChildByName("reward").active = false;
				this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").active = true;
				this.OrderList.children[index].getChildByName("state0").getChildByName("Received").active = false;

				this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").getChildByName("nodeBtn").getChildByName("receive")["index"] = index;
				this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").getChildByName("nodeBtn").getChildByName("receiveVideo")["index"] = index;
				this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").getChildByName("nodeBtn").getChildByName("receive").on(cc.Node.EventType.TOUCH_START, this.Func_Receive, this);
				this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").getChildByName("nodeBtn").getChildByName("receiveVideo").on(cc.Node.EventType.TOUCH_START, this.Func_ReceiveVideo, this);


				this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").getChildByName("nodeBtn").getChildByName("receiveVideo").active = VideoSwitch.instance.DeliverGoodsDouble;
				this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(DMA_DeliverGoods.instance.DeliverGoods_Data.data[index].reward)}`;
			}
			else // 已领取奖励
			{
				this.OrderList.children[index].getChildByName("state0").getChildByName("reward").active = false;
				this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").active = false;
				this.OrderList.children[index].getChildByName("state0").getChildByName("Received").active = true;
			}
		}
		else // 未全部装载
		{
			this.OrderList.children[index].getChildByName("state0").getChildByName("reward").active = true;
			this.OrderList.children[index].getChildByName("state0").getChildByName("unclaimed").active = false;
			this.OrderList.children[index].getChildByName("state0").getChildByName("Received").active = false;


			this.OrderList.children[index].getChildByName("state0").getChildByName("reward").getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(DMA_DeliverGoods.instance.DeliverGoods_Data.data[index].reward)}`;
		}

		for (let TT = 0; TT < 3; TT++) {
			this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("Btn").off(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);


			let itemID = DMA_DeliverGoods.instance.DeliverGoods_Data.data[index].order[TT].id;
			let stock = DMA_StorageRoom.instance.ViewItemNumber(itemID);
			let NUm = DMA_DeliverGoods.instance.DeliverGoods_Data.data[index].order[TT].num;


			this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${itemID}._Name`);
			this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("Num_").getComponent(cc.Label).string = `x${NUm}`;
			UI_Manager.instance.loadNewReleaseOld(this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("Icon"), `texture/goods/${itemID}`, null, false);

			if (DMA_DeliverGoods.instance.DeliverGoods_Data.data[index].order[TT].isload == true) // 已装载    
			{
				this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("DuiHao").active = true;
				this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("Num_").color = new cc.Color(255, 255, 255);
			}
			else // 未装载
			{
				if (stock >= NUm) // 满足可装载
				{
					this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("Num_").color = new cc.Color(143, 220, 103);
				}
				else // 不满足无法装载
				{
					this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("Num_").color = new cc.Color(255, 117, 0);
				}

				this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("DuiHao").active = false;

				this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);

				this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("Btn")["index"] = index;
				this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("Btn")["posId"] = TT;
			}

		}

	}


	/** ui- 刷新 物流中心等级 */
	RefreshDeliverLevel() {
		let Level = GameData.instance.MasterData.deliverGoodsLevel + 1;
		cc.find("Canvas/UIAddNode/DeliverGoodsPre/DiBan/ShuoMing/Level_").getComponent(cc.Label).string = i18nMgr._getString("logistics.Level", [`${Level}`]);
	}


	/** 选中 事件 */
	SelectedEvent(e) {
		UI_PlayMS.instance.playSound("button");
		this._count = 0;
		this.loadKuang.active = true;
		this._index = e.target["index"];
		this._posId = e.target["posId"];

		let clickObj = this.OrderList.children[this._index].getChildByName("state0").getChildByName("node").children[this._posId];

		// 坐标装换 局部 转 世界 坐标
		let WorldPos = clickObj.parent.convertToWorldSpaceAR(clickObj.getPosition());
		// 坐标装换    世界 转 局部 坐标
		let Pos = cc.find("Canvas/UIAddNode/DeliverGoodsPre/DiBan/state0").parent.convertToNodeSpaceAR(WorldPos);
		this.loadKuang.setPosition(Pos);

		/** 物品Id */
		let itemID = DMA_DeliverGoods.instance.DeliverGoods_Data.data[this._index].order[this._posId].id;
		/** 库存量 */
		let stock = DMA_StorageRoom.instance.ViewItemNumber(itemID);
		/** 物品总价值 */
		let Price = DMA_DeliverGoods.instance.DeliverGoods_Data.data[this._index].order[this._posId].TotalPrice;

		UI_Manager.instance.loadNewReleaseOld(this.loadKuang.getChildByName("icon"), `texture/goods/${itemID}`, null, false);
		this.loadKuang.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(Price)}`;
		this.loadKuang.getChildByName("stock").getComponent(cc.Label).string = i18nMgr._getString(`logistics.stock`) + `:${stock}`;

		this.ItemId_ = itemID

		this.loadKuang.getChildByName("node").getChildByName("RefreshVideo").active = VideoSwitch.instance.DeliverGoodsRefresh;

	}


	/** 获取物品 */
	Func_HuoQu() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}

		UI_PlayMS.instance.playSound("button");

		UI_Events.instance.emitEvents("CloseGamePrefab", "DeliverGoodsPre");

		let ItemType = BasicsConfig.Item_config[this.ItemId_].Type;
		if (ItemType == "farming") // 跳转 农作物
		{
			let obj_ = cc.find("Canvas/UIAddNode/SeedSelection_farming")
			obj_.setPosition(0, 0);
			obj_.active = true;
			obj_.getComponent("V_farming_seed").init();
			// let len = DMB_Farming.instance.Farming_data.data.length;
			// for (let i = 0; i < len; i++) {
			//     if (DMB_Farming.instance.Farming_data.data[i].state == 0)  // 空位置
			//     {
			//         break;
			//     }
			// }
		}
		else if (ItemType == "orchard") // 跳转 果园
		{
			let obj_ = cc.find("Canvas/UIAddNode/SeedSelection_orchard");
			obj_.setPosition(0, 0);
			obj_.active = true;
			obj_.getComponent("V_orchard_seed").init();
			// let len = DMB_Orchard.instance.Orchard_data.data.length;
			// for (let i = 0; i < len; i++) {
			//     if (DMB_Orchard.instance.Orchard_data.data[i].state == 0)  // 空位置
			//     {
			//         break;
			//     }
			// }
		}
		else if (ItemType == "flowers") // 跳转 花卉
		{
			let obj_ = cc.find("Canvas/UIAddNode/SeedSelection_flowers");
			obj_.setPosition(0, 0);
			obj_.active = true;
			obj_.getComponent("V_flowers_seed").init();
			// let len = DMB_Flowers.instance.Flowers_data.data.length;
			// for (let i = 0; i < len; i++) {
			//     if (DMB_Flowers.instance.Flowers_data.data[i].state == 0)  // 空位置
			//     {
			//         break;
			//     }
			// }
		}
		else if (ItemType == "farm") // 跳转 养殖
		{
			let ItrmArr = GameData.instance.sortItem["farm"];
			let len = ItrmArr.length
			for (let TT = 0; TT < len; TT++) {
				if (ItrmArr[TT] == this.ItemId_) {
					if (DMB_Farm.instance.Farm_Data.own[TT] == 1) // 已购买
					{
						UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FarmPre", MainType: -1, Subtype: TT });
					}
					// else  // 未购买
					// {
					//     UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "BuildPurchasePre", MainType: 3, Subtype: TT });
					// }
					break;
				}
			}
		}
		else if (ItemType == "fish") // 跳转 水产
		{

			// 判断是否正在养殖
			for (let index = 0; index < 4; index++) {
				if (DMB_Fish.instance.Fish_Data.own[index] == 1) // 已购买
				{
					if (DMB_Fish.instance.Fish_Data.data[index].itemId == this.ItemId_) {
						UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FishPre", MainType: index, Subtype: -1 });
						return;
					}
				}
			}

			// 判断是否存在空位
			for (let index = 0; index < 4; index++) {
				if (DMB_Fish.instance.Fish_Data.own[index] == 1) // 已购买
				{
					if (DMB_Fish.instance.Fish_Data.data[index].state == 0) {
						let ItrmArr = GameData.instance.sortItem["fish"];
						let len = ItrmArr.length
						for (let TT = 0; TT < len; TT++) {
							if (ItrmArr[TT] == this.ItemId_) {
								UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FishPre", MainType: index, Subtype: TT });
								return;
							}
						}
					}
				}
			}
		}
		else if (ItemType == "rare") // 跳转 稀有物品
		{

		}
		else if (ItemType == "kitchen") // 跳转 厨房加工
		{
			if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[this.ItemId_].unlock && GameData.instance.MasterData.KitchenRoomLevel >= BasicsConfig.Item_config[this.ItemId_].machining) //  此物品已解锁
			{
				// if (this.TypeName != "Kitchen") {
				// } else {
				// }

				/** 分类Id */
				let sortArr = Object.keys(GameData.instance.kitchen_sortItem);
				let TypeSub = BasicsConfig.Item_config[this.ItemId_].TypeSub;
				let Index: number = sortArr.indexOf(TypeSub);

				let PosId: number = 0;
				let ItrmArr = GameData.instance.kitchen_sortItem[TypeSub];
				let len = ItrmArr.length
				for (let TT = 0; TT < len; TT++) {
					if (ItrmArr[TT] == this.ItemId_) {
						PosId = TT;
						break;
					}
				}

				UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "KitchenRoomPre", MainType: Index, Subtype: PosId });
			}
			else // 此物品还未解锁
			{
				UI_Manager.instance.AddFloatLabel("此物品还未解锁,尽快升级厨房解锁此物品");
			}
		}
	}



	/** 装载 */
	Func_load() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		switch (DMA_DeliverGoods.instance.LoadDeliverGoodsOrder(this._index, this._posId)) {
			case 0: // OK
				{
					this.RefreshOrderList();
					this.loadKuang.active = false;
				}
				break;
			case 1: // 装载失败  物品不足
				{
					UI_Manager.instance.AddFloatLabel(i18nMgr._getString("logistics.MountFailed"));
				}
				break;
		}
	}

	/** 刷新 */
	Func_Refresh() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		switch (DMA_DeliverGoods.instance.RefreshDeliverGoodsOrder(1, this._index, this._posId)) {
			case 0: // OK
				{
					this.RefreshOrderList();
					this.loadKuang.active = false;
				}
				break;
			case 1: // 宝石不足
				{
					UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Gem_isUp"), function (JG) {
						if (JG == true) {
							UI_Events.instance.emitEvents("openRecharge_Gem");
						}
					})
				}
				break;
		}

	}

	/** 视频刷新 */
	Func_RefreshVideo() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		let self = this;
        GameSDK.postEvent2("ads_start_position", 6);
		GameSDK.FcunVideoTsOc((Result) => {
			switch (Result) {
				case 0: // 未请求到视频
					{
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
					}
					break;
				case 1: // OK
					{
						DMA_DeliverGoods.instance.RefreshDeliverGoodsOrder(0, self._index, self._posId);
						self.RefreshOrderList();
						self.loadKuang.active = false;
						
						GameSDK.postEvent2("ads_finish_position", 6);
					}
					break;
				case 2: // 用户主动取消
					{
						cc.log("用户主动取消");
					}
					break;
			}
		})

	}


	/** 领取 */
	Func_Receive(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");

		let reward = DMA_DeliverGoods.instance.DeliverGoods_Data.data[e.target["index"]].reward;
		switch (DMA_DeliverGoods.instance.orderOneRevenue(e.target["index"], 1)) {
			case 0: // OK
				{
					this.RefreshOrderList();
					UI_PlayMS.instance.playSound("confirm");
					UI_Manager.instance.AddFloatSprite(1, this.OrderList.children[e.target["index"]].getChildByName("state0").getChildByName("unclaimed").getChildByName("nodeBtn").getChildByName("receive"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, reward);
				}
				break;
		}

	}
	/** 双倍领取 */
	Func_ReceiveVideo(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		let self = this;
        GameSDK.postEvent2("ads_start_position", 18);
		GameSDK.FcunVideoTsOc((Result) => {
			switch (Result) {
				case 0: // 未请求到视频
					{
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
					}
					break;
				case 1: // OK
					{
						let reward = DMA_DeliverGoods.instance.DeliverGoods_Data.data[e.target["index"]].reward;
						DMA_DeliverGoods.instance.orderOneRevenue(e.target["index"], 2);
						self.RefreshOrderList();
						UI_PlayMS.instance.playSound("confirm");
						UI_Manager.instance.AddFloatSprite(1, self.OrderList.children[e.target["index"]].getChildByName("state0").getChildByName("unclaimed").getChildByName("nodeBtn").getChildByName("receiveVideo"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, reward * 2);

						GameSDK.postEvent2("ads_finish_position", 18);
						
					}
					break;
				case 2: // 用户主动取消
					{
						cc.log("用户主动取消");
					}
					break;
			}
		})
	}

	/** 出发按钮 */
	Func_SetOut() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		let self = this;
		if (DMA_DeliverGoods.instance.isAvailable() == true) // 存在 奖励未领取
		{
			UI_Manager.instance.AddFloatLabel(i18nMgr._getString("logistics.NotClaimed"));
		}
		else // 不存在 奖励未领取
		{
			if (DMA_DeliverGoods.instance.isLoadAll() == false)  // 没有
			{
				UI_Manager.instance.OpenPopup(1, i18nMgr._getString("logistics.giveupReward"), function (JG) {
					if (JG == true) {
						DMA_DeliverGoods.instance.transportStart(false);
						self.RefreshOrderList();
						UI_Events.instance.emitEvents("DeliverGoodsAnimation", 0);
					}
				})
			}
			else  // 已全部加载 (发放总奖励)
			{
				let Num = RoomConfig.deliverGoods_config[GameData.instance.MasterData.deliverGoodsLevel].Num;
				let TotalReward = 0;
				for (let index = 0; index < Num; index++) {
					TotalReward += DMA_DeliverGoods.instance.DeliverGoods_Data.data[index].reward;
				}

				DMA_DeliverGoods.instance.transportStart(true);
				self.RefreshOrderList();

				UI_Events.instance.emitEvents("DeliverGoodsAnimation", 0);


				UI_PlayMS.instance.playSound("confirm");
				UI_Manager.instance.AddFloatSprite(1, cc.find("Canvas/UIAddNode/DeliverGoodsPre/DiBan/state0/butSetOut"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, TotalReward);
			}
		}

	}

	/** 升级按钮 */
	Func_UP() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 6, Subtype: -1 });
	}

	/** 立即到站 宝石 */
	ImmediatelyGem() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		switch (DMA_DeliverGoods.instance.transportFast(1)) {
			case 0: //OK
				{
					this.RefreshOrderList();

					UI_Events.instance.emitEvents("DeliverGoodsAnimation", 1);

				}
				break;
			case 1: //宝石不足
				{
					UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Gem_isUp"), function (JG) {
						if (JG == true) {
							UI_Events.instance.emitEvents("openRecharge_Gem");
						}
					})
				}
				break;
		}
	}

	/** 立即到站 视频 */
	ImmediatelyVideo() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		let self = this;
        GameSDK.postEvent2("ads_start_position", 3);
		GameSDK.FcunVideoTsOc((Result) => {
			switch (Result) {
				case 0: // 未请求到视频
					{
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
					}
					break;
				case 1: // OK
					{
						DMA_DeliverGoods.instance.transportFast(0);
						self.RefreshOrderList();

						UI_Events.instance.emitEvents("DeliverGoodsAnimation", 1);
						
						GameSDK.postEvent2("ads_finish_position", 3);

					}
					break;
				case 2: // 用户主动取消
					{
						cc.log("用户主动取消");
					}
					break;
			}
		})
	}


}
