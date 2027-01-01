import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_FreightStation } from "../../Model/M_instance/DMA_FreightStation";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
enum TemplateType {
	/** 普通节点 */
	NODE = 1,
	/** 预制体 */
	PREFAB = 2,
}
/** 货运站  */
@ccclass("V_FreightStationPre") export default class V_FreightStationPre extends UI_ctrl {

	/** 模板类型 */
	@property({ type: cc.Enum(TemplateType), tooltip: CC_DEV && '模板类型:  \n1. NODE 普通节点\n2. PREFAB 预制件' })
	private templateType: TemplateType = TemplateType.NODE;

	/** 模板节点（Node） */
	@property({ type: cc.Node, tooltip: CC_DEV && '模板Item', visible() { return this.templateType == TemplateType.NODE; } })
	tmpNode: cc.Node = null;

	/** 模板预制件（Prefab）*/
	@property({ type: cc.Prefab, tooltip: CC_DEV && '模板Item', visible() { return this.templateType == TemplateType.PREFAB; } })
	tmpPrefab: cc.Prefab = null;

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
	orderList: cc.Node = null;

	/** 订单状态 */
	orderState: cc.Node[] = [];

	/** 关闭事件 */
	CloseFunc() {
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("CloseGamePrefab", "FreightStationPre");
	}


	onDisable() {
		this.remove_button_Listen();
		this.IsItSmall = true;
		UI_Events.instance.offEvents("V_FreightStationPre_RefreshUI_orderList", this.RefreshUI_orderList, this);
		UI_Events.instance.offEvents("V_FreightStationPre_updateOrderState", this.updateOrderState, this);
		UI_Events.instance.offEvents("V_FreightStationPre_RefreshUI_orderState", this.RefreshUI_orderState, this);


	}

	/** 打开 初始化 */
	init(Data) {
		this.node.width = cc.winSize.width;
		this.node.height = cc.winSize.height;

		this.orderList = cc.find("Canvas/UIAddNode/FreightStationPre/DiBan/ScrollView/view/content");
		this.orderState[0] = cc.find("Canvas/UIAddNode/FreightStationPre/DiBan/Zhong/state0");
		this.orderState[1] = cc.find("Canvas/UIAddNode/FreightStationPre/DiBan/Zhong/state1");
		this.orderState[2] = cc.find("Canvas/UIAddNode/FreightStationPre/DiBan/Zhong/state2");


		this.RefreshUI_orderList();
		this.RefreshUI_orderState();


		// 添加事件 关闭界面
		this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);

		this.add_button_Listen(this.orderState[0].getChildByName("StartShipping"), this, this.FuncStartShipping, 0);
		this.add_button_Listen(this.orderState[1].getChildByName("node").getChildByName("gemQuicken"), this, this.quickenDeliveryGem, 0);
		this.add_button_Listen(this.orderState[1].getChildByName("node").getChildByName("videoQuicken"), this, this.quickenDeliveryVideo, 0);
		this.add_button_Listen(this.orderState[2].getChildByName("node").getChildByName("receive"), this, this.FuncReceive, 0);
		this.add_button_Listen(this.orderState[2].getChildByName("node").getChildByName("videoreceive"), this, this.FuncVideoReceive, 0);

		this.add_button_Listen(cc.find("Canvas/UIAddNode/FreightStationPre/DiBan/Xia/but_change"), this, this.Funcbutchange, 0);
		this.add_button_Listen(cc.find("Canvas/UIAddNode/FreightStationPre/DiBan/Xia/but_up"), this, this.FuncbutUp, 0);

		UI_Events.instance.onEvents("V_FreightStationPre_RefreshUI_orderList", this.RefreshUI_orderList, this);
		UI_Events.instance.onEvents("V_FreightStationPre_updateOrderState", this.updateOrderState, this);
		UI_Events.instance.onEvents("V_FreightStationPre_RefreshUI_orderState", this.RefreshUI_orderState, this);

		if (GameData.instance.IsGuidePattern == true) //   引导模式 
		{
			this.scheduleOnce(function () {
				UI_Events.instance.emitEvents("Game_startGuide");
			}, 0.1)
		}
	}


	/***************************************************************************************************************************************************************************************************
	 ********************************************************************************************   列表      ******************************************************************************************
	**************************************************************************************************************************************************************************************************/
	/** 刷新订单列表 */
	RefreshUI_orderList() {

		UI_Events.instance.emitEvents("OpenMask");
		/** 已存在数量 */
		let len0 = this.orderList.children.length;
		/** 任务 数据 数量 */
		let len1 = DMA_FreightStation.instance.FreightStation_Data.length;

		let len = Math.max(len1, len0);

		let index = 0;
		let Fun = function () {
			if (index < len) {

				if (index < len1) {
					if (this.orderList.children[index] == undefined || this.orderList.children[index] == null) // 不存在
					{
						let Prefab: any = cc.instantiate(this.templateType == TemplateType.PREFAB ? this.tmpPrefab : this.tmpNode);
						this.orderList.addChild(Prefab);
					}

					this.orderList.children[index].active = true;
					this.orderList.children[index].getComponent("V_FreightStationChidrenPre").orderDetails(index);

				} else {
					if (this.orderList.children[index] == undefined || this.orderList.children[index] == null) // 不存在
					{
						// 不做处理
					}
					else // 存在
					{
						this.orderList.children[index].active = false;
					}
				}

				// 下一帧
				this.scheduleOnce((dt) => {
					// cc.log("货运站订单列表 分帧创建对象", dt)
					index++;
					Fun();
				})
			} else {
				UI_Events.instance.emitEvents("CloseMask");
			}
		}.bind(this)
		Fun();


		// for (let index = 0; index < len; index++) { }
	}


	/** 刷新状态 */
	RefreshStatus() {

		if (this.orderList != null) {
			// 订单详情
			let len1 = DMA_FreightStation.instance.FreightStation_Data.length;
			for (let index = 0; index < len1; index++) {
				if (this.orderList.children[index] == undefined || this.orderList.children[index] == null) // 不存在
				{
					// 不做处理
				}
				else // 存在
				{
					if (DMA_FreightStation.instance.FreightStation_Data[index].endTime != -1) {
						if (DMA_FreightStation.instance.FreightStation_Data[index].endTime > GameData.instance.TimeServer) {
							this.orderList.children[index].getChildByName("state1").getChildByName("TipsTime").getComponent(cc.Label).string = i18nMgr._getString("transportCar.timeTips", [`${FuncCommon.formatTime2(DMA_FreightStation.instance.FreightStation_Data[index].endTime - GameData.instance.TimeServer)}`]);
						} else {
							DMA_FreightStation.instance.FastFreightStationOrder(index, 2);
							this.orderList.children[index].getComponent("V_FreightStationChidrenPre").orderDetails(index);
						}
					}
				}
			}
		}

	}


	/***************************************************************************************************************************************************************************************************
	 ********************************************************************************************   状态      ******************************************************************************************
	 **************************************************************************************************************************************************************************************************/

	/** 刷新订单状态 */
	RefreshUI_orderState() {

		/** 当前车 */
		let carId = DMA_FreightStation.instance.FreightCar_Data.own.indexOf(1);

		if (DMA_FreightStation.instance.FreightCar_Data.Data.state == 3) // 未领取
		{
			this.orderState[0].active = false;
			this.orderState[1].active = false;
			this.orderState[2].active = true;
			this.orderState[2].getChildByName("node").getChildByName("videoreceive").active = VideoSwitch.instance.freightStationDouble;
			this.orderState[2].getChildByName("right2").getComponent(cc.Label).string = FuncCommon.Funcformat_0(DMA_FreightStation.instance.FreightCar_Data.Data.profit);

			let mat = RoomConfig.freightStationCar_config[carId].material;
			let count1 = 0;
			for (const key in mat) {
				UI_Manager.instance.loadNewReleaseOld(this.orderState[2].getChildByName("reward").children[count1].getChildByName("icon"), `texture/goods/${key}`, null, false);

				/** 仓库数量 */
				let itemNum: number = DMA_StorageRoom.instance.ViewItemNumber(key);
				/** 名称 */
				let goodsName = i18nMgr._getString(`item.${key}._Name`);
				if (itemNum >= mat[key]) // 满足
				{
					this.orderState[2].getChildByName("reward").children[count1].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#673b17>${goodsName}\n </color><color=#99e06e><outline color= #233e10 width=2 >x${mat[key]}</outline></color>`;
				}
				else // 不满足
				{
					this.orderState[2].getChildByName("reward").children[count1].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#673b17>${goodsName}\n </color><color=#EE7171><outline color= #442812 width=2 >x${mat[key]}</outline></color>`;
				}
				count1++;
			}
		}
		else if (DMA_FreightStation.instance.FreightCar_Data.Data.state == 2) // 已出发
		{
			this.orderState[0].active = false;
			this.orderState[1].active = true;
			this.orderState[2].active = false;
			this.orderState[1].getChildByName("node").getChildByName("videoQuicken").active = VideoSwitch.instance.freightStationFast;
			this.orderState[1].getChildByName("node").getChildByName("gemQuicken").getChildByName("Num").getComponent(cc.Label).string = `x${1}`;
			this.orderState[1].getChildByName("right2").getComponent(cc.Label).string = FuncCommon.Funcformat_0(DMA_FreightStation.instance.FreightCar_Data.Data.profit);
			this.updateOrderState(false);
		}
		else // 未装载 或 已装载但未出发
		{
			this.orderState[0].active = true;
			this.orderState[1].active = false;
			this.orderState[2].active = false;
			UI_Manager.instance.loadNewReleaseOld(this.orderState[0].getChildByName("IconCar"), `texture/icon/icon_HuoYuanChe_min_${carId}`, null, false);
			this.orderState[0].getChildByName("right1").getComponent(cc.Label).string = `${DMA_FreightStation.instance.FreightCar_Data.Data.count}/${RoomConfig.freightStationCar_config[carId].capacity}`
			this.orderState[0].getChildByName("right2").getComponent(cc.Label).string = FuncCommon.formatTime2(RoomConfig.freightStationCar_config[carId].Cycle * 1000);
			this.orderState[0].getChildByName("right3").getComponent(cc.Label).string = FuncCommon.Funcformat_0(DMA_FreightStation.instance.FreightCar_Data.Data.profit);


		}
	}

	/** 刷新正在送货时间 */
	updateOrderState(state: boolean) {
		if (state == false) {
			this.orderState[1].getChildByName("right1").getComponent(cc.Label).string = FuncCommon.formatTime2(DMA_FreightStation.instance.FreightCar_Data.Data.endTime - GameData.instance.TimeServer);
		} else {
			this.RefreshUI_orderState();
		}
	}

	/** 开始送货 */
	FuncStartShipping() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		switch (DMA_FreightStation.instance.startDelivery()) {
			case 0: // OK
				{
					this.RefreshUI_orderState();

					UI_Events.instance.emitEvents("FreightStationAnimation", 0);
				}
				break;
			case 1: // 未装载货物
				{
					UI_Manager.instance.AddFloatLabel(i18nMgr._getString("transportCar.Tips1"));
				}
				break;
		}
	}

	/** 加速送货 宝石 */
	quickenDeliveryGem() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		switch (DMA_FreightStation.instance.FastDelivery(1)) {
			case 0: // OK
				{
					this.RefreshUI_orderState();
					UI_Events.instance.emitEvents("FreightStationAnimation", 1);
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
	/** 加速送货 视频 */
	quickenDeliveryVideo() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		let self = this;
		GameSDK.postEvent2("ads_start_position", 2);
		GameSDK.FcunVideoTsOc((Result) => {
			switch (Result) {
				case 0: // 未请求到视频
					{
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
					}
					break;
				case 1: // OK
					{
						DMA_FreightStation.instance.FastDelivery(0);
						self.RefreshUI_orderState();
						UI_Events.instance.emitEvents("FreightStationAnimation", 1);
						GameSDK.postEvent2("ads_finish_position", 2);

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

	/** 领取奖励 */
	FuncReceive() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");

		let profit = DMA_FreightStation.instance.FreightCar_Data.Data.profit;
		DMA_FreightStation.instance.receiveDeliveryProfit(1);
		this.RefreshUI_orderState();

		UI_PlayMS.instance.playSound("confirm");
		/** 当前车 */
		let carId = DMA_FreightStation.instance.FreightCar_Data.own.indexOf(1);
		let material = RoomConfig.freightStationCar_config[carId].material;
		UI_Manager.instance.AddFloatSprite(0.5, this.orderState[2].getChildByName("reward").children[0], cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/material_MuCai`, material.material_MuCai,);
		UI_Manager.instance.AddFloatSprite(0.5, this.orderState[2].getChildByName("reward").children[1], cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/material_DaoCao`, material.material_DaoCao);
		UI_Manager.instance.AddFloatSprite(0.5, this.orderState[2].getChildByName("reward").children[2], cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/material_ShaZi`, material.material_ShaZi);
		UI_Manager.instance.AddFloatSprite(1, this.orderState[2].getChildByName("right2"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, profit);


	}

	/** 双倍领取奖励 视频 */
	FuncVideoReceive() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		let self = this;
		GameSDK.postEvent2("ads_start_position", 14);
		GameSDK.FcunVideoTsOc((Result) => {
			switch (Result) {
				case 0: // 未请求到视频
					{
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
					}
					break;
				case 1: // OK
					{
						let profit = DMA_FreightStation.instance.FreightCar_Data.Data.profit;
						DMA_FreightStation.instance.receiveDeliveryProfit(2);
						self.RefreshUI_orderState();

						UI_PlayMS.instance.playSound("confirm");
						/** 当前车 */
						let carId = DMA_FreightStation.instance.FreightCar_Data.own.indexOf(1);
						let material = RoomConfig.freightStationCar_config[carId].material;
						UI_Manager.instance.AddFloatSprite(0.5, this.orderState[2].getChildByName("reward").children[0], cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/material_MuCai`, material.material_MuCai * 2,);
						UI_Manager.instance.AddFloatSprite(0.5, this.orderState[2].getChildByName("reward").children[1], cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/material_DaoCao`, material.material_DaoCao * 2);
						UI_Manager.instance.AddFloatSprite(0.5, this.orderState[2].getChildByName("reward").children[2], cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/material_ShaZi`, material.material_ShaZi * 2);
						UI_Manager.instance.AddFloatSprite(1, this.orderState[2].getChildByName("right2"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, profit * 2);

						GameSDK.postEvent2("ads_finish_position", 14);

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


	/** 更换按钮 */
	Funcbutchange() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "JianZaoPre", MainType: 1, Subtype: 0 });
	}

	/** 升级按钮 */
	FuncbutUp() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 3, Subtype: -1 });
	}


}
