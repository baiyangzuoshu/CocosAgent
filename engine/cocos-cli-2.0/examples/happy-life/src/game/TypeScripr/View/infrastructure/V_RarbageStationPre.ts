import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { DMA_RarbageStation } from "../../Model/M_instance/DMA_RarbageStation";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/**  垃圾站 */
@ccclass("V_RarbageStationPre") export default class V_RarbageStationPre extends UI_ctrl {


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


	/** 垃圾桶 列表 */
	TrashCanList: cc.Node = null;

	/** 订单 列表 */
	OrderList: cc.Node = null;

	/** 垃圾 列表 */
	RarbageList: cc.Node = null;

	/** 解锁 列表 */
	UnlockList: cc.Node = null;


	/** 垃圾站等级 */
	_Level: cc.Node = null;


	/** 升级按钮 */
	_upBtn: cc.Node = null;

	/** 选中位置 1 */
	selectPos: number = -1;

	/** 关闭事件 */
	CloseFunc() {
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("CloseGamePrefab", "RarbageStationPre");
	}

	/** 打开 初始化 */
	init(Data) {
		this.node.width = cc.winSize.width;
		this.node.height = cc.winSize.height;

		this.TrashCanList = cc.find("Canvas/UIAddNode/RarbageStationPre/DiBan/shang");
		this.OrderList = cc.find("Canvas/UIAddNode/RarbageStationPre/DiBan/zhong");

		this.RarbageList = cc.find("Canvas/UIAddNode/RarbageStationPre/DiBan/Xia/Out/xiao");
		this.UnlockList = cc.find("Canvas/UIAddNode/RarbageStationPre/DiBan/Xia/Out/Da");

		this._Level = cc.find("Canvas/UIAddNode/RarbageStationPre/DiBan/ShuoMing/Level_");
		this._upBtn = cc.find("Canvas/UIAddNode/RarbageStationPre/DiBan/ShuoMing/UpBtn");

		this.RefreshTrashCanList();
		this.RefreshOrderList();
		this.RefreshRarbageList();

		// 添加事件 关闭界面
		this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("CloseBtn"), this, this.CloseFunc, 0);
		this.add_button_Listen(this._upBtn, this, this.FuncUpRarbageStation, 0);


		UI_Events.instance.onEvents("V_RarbageStationPre_RefreshRarbageList", this.RefreshRarbageList, this);
		UI_Events.instance.onEvents("V_RarbageStationPre_updateOrder", this.updateOrder, this);

		UI_Events.instance.emitEvents("CloseMask");


	}
	onDisable() {
		this.remove_button_Listen();
		this.IsItSmall = true;
		UI_Events.instance.offEvents("V_RarbageStationPre_RefreshRarbageList", this.RefreshRarbageList, this);
		UI_Events.instance.offEvents("V_RarbageStationPre_updateOrder", this.updateOrder, this);
	}

	/** 刷新垃圾桶 列表*/
	RefreshTrashCanList() {
		for (let index = 0; index < 4; index++) {

			this.TrashCanList.children[index].off(cc.Node.EventType.TOUCH_START, this.ReceiveRewardsEvent, this);
			this.TrashCanList.children[index].getChildByName("Kuang").getChildByName("NUM").getComponent(cc.Label).string = i18nMgr._getString("rarbageStation.capacity", [`${DMA_RarbageStation.instance.rarbageStation_Data.collect.data[index].progress}`, `${DMA_RarbageStation.instance.rarbageStation_Data.collect.capacity}`]);
			if (DMA_RarbageStation.instance.rarbageStation_Data.collect.data[index].progress == DMA_RarbageStation.instance.rarbageStation_Data.collect.capacity) {
				this.TrashCanList.children[index].getChildByName("cost").getChildByName("Price").getComponent(cc.Label).string = FuncCommon.Funcformat_0(DMA_RarbageStation.instance.rarbageStation_Data.collect.data[index].reward)

				this.TrashCanList.children[index]["tagid"] = index;
				this.TrashCanList.children[index].on(cc.Node.EventType.TOUCH_START, this.ReceiveRewardsEvent, this);
			} else {
				this.TrashCanList.children[index].getChildByName("cost").getChildByName("Price").getComponent(cc.Label).string = " ??? ";
			}
		}
	}

	/** 刷新订单 列表 */
	RefreshOrderList() {
		for (let index = 0; index < 3; index++) {

			this.OrderList.children[index].getChildByName("state0").getChildByName("DuiHuan").off(cc.Node.EventType.TOUCH_START, this.exchangeEvent, this);
			this.OrderList.children[index].getChildByName("state0").getChildByName("ShanChu").off(cc.Node.EventType.TOUCH_START, this.deleteEvent, this);

			this.OrderList.children[index].getChildByName("state1").getChildByName("node").getChildByName("Obtain").off(cc.Node.EventType.TOUCH_START, this.GetNowGemEvent, this);
			this.OrderList.children[index].getChildByName("state1").getChildByName("node").getChildByName("ObtainVideo").off(cc.Node.EventType.TOUCH_START, this.GetNowVideoEvent, this);

			if (DMA_RarbageStation.instance.rarbageStation_Data.order[index].endTime == -1) // 立即显示
			{
				this.OrderList.children[index].getChildByName("state0").active = true;
				this.OrderList.children[index].getChildByName("state1").active = false;
				UI_Manager.instance.loadNewReleaseOld(this.OrderList.children[index].getChildByName("state0").getChildByName("DuiHuan").getChildByName("icon"), `texture/goods/${DMA_RarbageStation.instance.rarbageStation_Data.order[index].Material}`, null, false);

				let _Object = DMA_RarbageStation.instance.rarbageStation_Data.order[index].data;
				let TT = 0;
				for (const key in _Object) {
					UI_Manager.instance.loadNewReleaseOld(this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("icon"), `texture/goods/${key}`, null, false);
					this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("num").getComponent(cc.Label).string = `x${_Object[key]}`;

					let len = DMA_RarbageStation.instance.rarbageStation_Data.stock.length;
					let count = 0;
					for (let SS = 0; SS < len; SS++) {
						if (DMA_RarbageStation.instance.rarbageStation_Data.stock[SS] == key) {
							count++;
						}
					}

					if (count >= _Object[key]) {
						this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("num").color = new cc.Color(143, 220, 103);
					} else {
						this.OrderList.children[index].getChildByName("state0").getChildByName("node").children[TT].getChildByName("num").color = new cc.Color(255, 117, 0);
					}
					TT++;

				}

				this.OrderList.children[index].getChildByName("state0").getChildByName("DuiHuan")["tagid"] = index;
				this.OrderList.children[index].getChildByName("state0").getChildByName("ShanChu")["tagid"] = index;
				this.OrderList.children[index].getChildByName("state0").getChildByName("DuiHuan").on(cc.Node.EventType.TOUCH_START, this.exchangeEvent, this);
				this.OrderList.children[index].getChildByName("state0").getChildByName("ShanChu").on(cc.Node.EventType.TOUCH_START, this.deleteEvent, this);


			}
			else // 倒计时
			{
				this.OrderList.children[index].getChildByName("state0").active = false;
				this.OrderList.children[index].getChildByName("state1").active = true;

				this.OrderList.children[index].getChildByName("state1").getChildByName("node").getChildByName("ObtainVideo").active = VideoSwitch.instance.RarbageStationCome;

				this.OrderList.children[index].getChildByName("state1").getChildByName("node").getChildByName("Obtain")["tagid"] = index;
				this.OrderList.children[index].getChildByName("state1").getChildByName("node").getChildByName("ObtainVideo")["tagid"] = index;
				this.OrderList.children[index].getChildByName("state1").getChildByName("node").getChildByName("Obtain").on(cc.Node.EventType.TOUCH_START, this.GetNowGemEvent, this);
				this.OrderList.children[index].getChildByName("state1").getChildByName("node").getChildByName("ObtainVideo").on(cc.Node.EventType.TOUCH_START, this.GetNowVideoEvent, this);


				this.updateOrder(index);
			}
		}
	}

	/** 刷新订单 时间 */
	updateOrder(index: number = -1) {
		if (index == -1) {
			this.RefreshOrderList();
		} else {
			this.OrderList.children[index].getChildByName("state1").getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString("rarbageStation.gain", [`${FuncCommon.formatTime2(DMA_RarbageStation.instance.rarbageStation_Data.order[index].endTime - GameData.instance.TimeServer)}`]);
		}
	}


	/** 刷新垃圾列表 */
	RefreshRarbageList() {

		let len1 = this.RarbageList.children.length;
		let len2 = DMA_RarbageStation.instance.rarbageStation_Data.stock.length;
		let len = Math.max(len1, len2)
		for (let index = 0; index < len; index++) {
			if (this.RarbageList.children[index] == undefined || this.RarbageList.children[index] == null) // 不存在
			{
				this.RarbageList.addChild(cc.instantiate(this.RarbageList.children[0]));
			}
			this.RarbageListDetails(index);
		}

		for (let index = 0; index < 10; index++) {

			if (this.UnlockList.children[index] == undefined || this.UnlockList.children[index] == null) // 不存在
			{
				this.UnlockList.addChild(cc.instantiate(this.UnlockList.children[0]));
			}

			if (index <= GameData.instance.MasterData.rarbageStationLevel) // 已解锁
			{
				this.UnlockList.children[index].active = false;
			}
			else // 未解锁
			{
				this.UnlockList.children[index].active = true;
				this.UnlockList.children[index].getChildByName("Tips").getComponent(cc.Label).string = i18nMgr._getString(`rarbageStation.unlockLevel`, [`${index + 1}`]);
			}
		}

		this._Level.getComponent(cc.Label).string = i18nMgr._getString("rarbageStation.Level", [`${GameData.instance.MasterData.rarbageStationLevel + 1}`]);

	}


	/** 刷新垃圾列表 详情 */
	RarbageListDetails(index: number) {
		this.RarbageList.children[index].getChildByName("Btn").off(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);

		this.RarbageList.children[index].getChildByName("Guang").active = false;

		if (DMA_RarbageStation.instance.rarbageStation_Data.stock[index] != null) {
			UI_Manager.instance.loadNewReleaseOld(this.RarbageList.children[index].getChildByName("icon"), `texture/goods/${DMA_RarbageStation.instance.rarbageStation_Data.stock[index]}`, null, false);
			this.RarbageList.children[index].getChildByName("Btn")["tagid"] = index;
			this.RarbageList.children[index].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);
		} else {
			this.RarbageList.children[index].getChildByName("icon").getComponent(cc.Sprite).spriteFrame = null;
			this.RarbageList.children[index].getChildByName("icon")["tagid"] = null;
		}
	}

	/** 领取奖励 事件 */
	ReceiveRewardsEvent(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}

		UI_PlayMS.instance.playSound("button");
		let index = e.target["tagid"];
		cc.log("领取奖励", index);

		let profit = DMA_RarbageStation.instance.rarbageStation_Data.collect.data[index].reward;
		if (DMA_RarbageStation.instance.ReceiveRewards(index) == 0) {
			this.RefreshTrashCanList();
			UI_PlayMS.instance.playSound("confirm");
			UI_Manager.instance.AddFloatSprite(1, this.TrashCanList.children[index].getChildByName("cost"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, profit);
		}
	}

	/** 兑换 事件 */
	exchangeEvent(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}

		UI_PlayMS.instance.playSound("button");
		let index = e.target["tagid"];
		cc.log("兑换", index)

		if (DMA_RarbageStation.instance.OrderExchange(index) == 0) {
			this.RefreshOrderList();
			this.RefreshRarbageList();
		}

	}
	/** 删除 事件 */
	deleteEvent(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}

		UI_PlayMS.instance.playSound("button");
		let index = e.target["tagid"];

		DMA_RarbageStation.instance.deleteOrder(index);
		this.RefreshOrderList();
	}


	/** 立即获取 宝石 */
	GetNowGemEvent(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}

		UI_PlayMS.instance.playSound("button");
		let index = e.target["tagid"];

		switch (DMA_RarbageStation.instance.RefreshOrder(0, index)) {
			case 0: //OK
				{
					this.RefreshOrderList();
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

	/** 立即获取 视频 */
	GetNowVideoEvent(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}

		UI_PlayMS.instance.playSound("button");
		let index = e.target["tagid"];

		let self = this;
		GameSDK.postEvent2("ads_start_position", 7);
		GameSDK.FcunVideoTsOc((Result) => {
			switch (Result) {
				case 0: // 未请求到视频
					{
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
					}
					break;
				case 1: // OK
					{
						DMA_RarbageStation.instance.RefreshOrder(1, index);
						self.RefreshOrderList();

						GameSDK.postEvent2("ads_finish_position", 7);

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

	/** 选中 事件 */
	SelectedEvent(e) {

		UI_PlayMS.instance.playSound("button");
		let index = e.target["tagid"];

		if (this.selectPos == -1) {
			this.RarbageList.children[index].getChildByName("Guang").active = true;
			this.selectPos = index;
		}
		else {
			if (this.selectPos != index)  // 上次与本次位置不同
			{
				if (DMA_RarbageStation.instance.rarbageStation_Data.stock[this.selectPos] == DMA_RarbageStation.instance.rarbageStation_Data.stock[index]) // 两次物品相同 需要抵消
				{
					this.RarbageList.children[this.selectPos].getChildByName("Guang").active = false;

					let item1 = DMA_RarbageStation.instance.rarbageStation_Data.stock[this.selectPos];
					let item2 = DMA_RarbageStation.instance.rarbageStation_Data.stock[index];
					let Type = BasicsConfig.rubbish_config[item1].Type;

					if (DMA_RarbageStation.instance.loadOrder(Type, this.selectPos, index) == 0) {

						this.RefreshTrashCanList();
						this.RefreshOrderList();
						this.RefreshRarbageList();

						UI_PlayMS.instance.playSound("confirm");
						UI_Manager.instance.AddFloatSprite(0.5, this.RarbageList.children[this.selectPos], this.TrashCanList.children[Type].getChildByName("Btn"), `texture/goods/${item1}`, 1);
						UI_Manager.instance.AddFloatSprite(0.5, this.RarbageList.children[index], this.TrashCanList.children[Type].getChildByName("Btn"), `texture/goods/${item2}`, 1);
					} else {
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString(`rarbageStation.sort${Type}`) + i18nMgr._getString("rarbageStation.rewardTips"));
					}

					this.selectPos = -1;
				}
				else // 两次物品不同
				{
					this.RarbageList.children[this.selectPos].getChildByName("Guang").active = false;
					this.RarbageList.children[index].getChildByName("Guang").active = true;

					this.selectPos = index;
				}
			}
		}
	}

	/** 升级 事件 */
	FuncUpRarbageStation() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 5, Subtype: -1 });

	}


}
