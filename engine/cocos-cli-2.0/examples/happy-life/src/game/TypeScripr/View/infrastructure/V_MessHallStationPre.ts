import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_MessHallStation } from "../../Model/M_instance/DMA_MessHallStation";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 食堂 */
@ccclass("V_MessHallStationPre") export default class V_MessHallStationPre extends UI_ctrl {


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


	/** 加工列表 */
	MachiningList: cc.Node = null;

	/** 分类列表 */
	CategoryList: cc.Node = null;
	/** 可加工列表 */
	listNode: cc.Node = null;


	/** 加工名称 */
	_Name: cc.Node = null;
	/** 加工描述 */
	_Describe: cc.Node = null;
	/** 加工图标 */
	_icon: cc.Node = null;
	/** 加工周期 */
	_cycle_: cc.Node = null;
	/** 加工 产量 */
	_Num: cc.Node = null;
	/** 加工原料 */
	_materials: cc.Node = null;
	/** 加工按钮 */
	_Processing: cc.Node = null;


	/** 食堂等级 */
	MessHalllevel: cc.Node = null;

	/** 分类ID */
	CategoryID: number = 0;
	/** 可加工选中ID */
	listSelect: number = 0;



	/** 关闭事件 */
	CloseFunc() {
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("CloseGamePrefab", "MessHallStationPre");
	}


	/** 打开 初始化 */
	init(Data) {
		this.node.width = cc.winSize.width;
		this.node.height = cc.winSize.height;

		this.CategoryID = 0;
		this.listSelect = 0;

		this.MachiningList = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/Shang/list");
		this.CategoryList = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/Xia/Btnlist");
		this.listNode = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/Xia/ScrollView/view/content");

		this._Name = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/Zhong/name_");
		this._Describe = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/Zhong/describe_");
		this._icon = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/Zhong/Kuang/icon");
		this._cycle_ = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/Zhong/cycle_");
		this._Num = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/Zhong/num_");
		this._materials = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/Zhong/node");
		this._Processing = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/Zhong/BtnProcessing");

		this.MessHalllevel = cc.find("Canvas/UIAddNode/MessHallStationPre/DiBan/ShuoMing");

		this.RefreshUI_upper();
		this.RefreshUI_Medium();
		this.RefreshUI_lower();
		this.RefreshUI_upLevel();

		let self = this;
		for (let index = 0; index < 4; index++) {
			this.add_button_Listen(this.CategoryList.children[index], this, function () {
				if (self.CategoryID != index) {
					UI_PlayMS.instance.playSound("button");
					self.CategoryID = index;
					self.listSelect = 0;
					self.RefreshUI_Medium();
					self.RefreshUI_lower();
				}
			}, 0);
		}

		/** 添加点击事件 开始加工 */
		this.add_button_Listen(this._Processing, this, this.Func_Processing, 0)

		this.add_button_Listen(this.MessHalllevel.getChildByName("node").getChildByName("UpBtn"), this, this.Func_UP, 0);
		this.add_button_Listen(this.MessHalllevel.getChildByName("node").getChildByName("harvest"), this, this.Func_Receive, 0);
		this.add_button_Listen(this.MessHalllevel.getChildByName("node").getChildByName("harvestVideo"), this, this.Func_ReceiveVideo, 0);

		// 添加事件 关闭界面
		this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("closeBtn"), this, this.CloseFunc, 0);
		this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);

		UI_Events.instance.onEvents("V_MessHallStationPre_updatetime", this.updateMachiningList, this);
		UI_Events.instance.onEvents("V_MessHallStationPre_RefreshUI_Medium", this.RefreshUI_Medium, this);
		UI_Events.instance.onEvents("V_MessHallStationPre_RefreshUI_lower", this.RefreshUI_lower, this);
		UI_Events.instance.onEvents("V_MessHallStationPre_RefreshUI_upLevel", this.RefreshUI_upLevel, this);

		UI_Events.instance.emitEvents("CloseMask");
	}

	onDisable() {
		this.remove_button_Listen();
		this.IsItSmall = true;
		UI_Events.instance.offEvents("V_MessHallStationPre_updatetime", this.updateMachiningList, this);
		UI_Events.instance.offEvents("V_MessHallStationPre_RefreshUI_Medium", this.RefreshUI_Medium, this);
		UI_Events.instance.offEvents("V_MessHallStationPre_RefreshUI_lower", this.RefreshUI_lower, this);
		UI_Events.instance.offEvents("V_MessHallStationPre_RefreshUI_upLevel", this.RefreshUI_upLevel, this);
	}


	/** 刷新UI- 上(加工列表) */
	RefreshUI_upper() {
		let len2 = DMA_MessHallStation.instance.messHall_machiningData.data.length;
		let Num = DMA_MessHallStation.instance.messHall_machiningData.ownNum;

		for (let index = 0; index < 10; index++) {
			if (this.MachiningList.children[index] == undefined || this.MachiningList.children[index] == null) // 不存在
			{
				this.MachiningList.addChild(cc.instantiate(this.MachiningList.children[0]));
			}
			this.MachiningList.children[index].getChildByName("Btn").off(cc.Node.EventType.TOUCH_START, this.ProcessingListClick, this);
			if (index < Num) // 已解锁
			{
				if (index < len2) // 加工中
				{
					UI_Manager.instance.loadNewReleaseOld(this.MachiningList.children[index].getChildByName("icon"), `texture/goods/${DMA_MessHallStation.instance.messHall_machiningData.data[index].id}`, null, false);
					this.MachiningList.children[index].getChildByName("state0").active = false;
					this.MachiningList.children[index].getChildByName("state1").active = true;
					this.MachiningList.children[index].getChildByName("state2").active = false;

					this.MachiningList.children[index].getChildByName("state1").getChildByName("TXT").getComponent(cc.Label).string = i18nMgr._getString("MessHallStatio.surplus", [`${DMA_MessHallStation.instance.messHall_machiningData.data[index].endTime.length}`]);
					this.MachiningList.children[index].getChildByName("state1").getChildByName("Btn").getChildByName("GemNum").getComponent(cc.Label).string = `${DMA_MessHallStation.instance.messHall_machiningData.data[index].endTime.length}`;


					this.MachiningList.children[index].getChildByName("Btn")["tagid"] = index;
					this.MachiningList.children[index].getChildByName("Btn")["state"] = 0;
					this.MachiningList.children[index].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.ProcessingListClick, this);

					this.updateMachiningList(index);

				}
				else // 空位
				{
					this.MachiningList.children[index].getChildByName("icon").getComponent(cc.Sprite).spriteFrame = null;
					this.MachiningList.children[index].getChildByName("icon")["tagid"] = null;
					this.MachiningList.children[index].getChildByName("state0").active = true;
					this.MachiningList.children[index].getChildByName("state1").active = false;
					this.MachiningList.children[index].getChildByName("state2").active = false;
				}
			}
			else// 未解锁
			{
				this.MachiningList.children[index].getChildByName("icon").getComponent(cc.Sprite).spriteFrame = null;
				this.MachiningList.children[index].getChildByName("icon")["tagid"] = null;

				this.MachiningList.children[index].getChildByName("state0").active = false;
				this.MachiningList.children[index].getChildByName("state1").active = false;
				this.MachiningList.children[index].getChildByName("state2").active = true;
				this.MachiningList.children[index].getChildByName("state2").getChildByName("Btn").getChildByName("GemNum").getComponent(cc.Label).string = `x${RoomConfig.messHallStation_PosUnlock_config[index]}`;

				this.MachiningList.children[index].getChildByName("Btn")["tagid"] = index;
				this.MachiningList.children[index].getChildByName("Btn")["state"] = 1;
				this.MachiningList.children[index].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.ProcessingListClick, this);
			}
		}
	}


	/** 刷新 成熟时间 */
	updateMachiningList(index: number,) {

		if (index == - 1) {
			this.RefreshUI_upper();
			this.RefreshUI_lower();
		} else {
			let endT = DMA_MessHallStation.instance.messHall_machiningData.data[index].endTime[0];
			let cycle = DMA_MessHallStation.instance.messHall_machiningData.data[index].cycle[0] * 1000;
			let ServerT = GameData.instance.TimeServer;
			if (endT > ServerT) {
				this.MachiningList.children[index].getChildByName("state1").getChildByName("nodeMask").getChildByName("ProgressBar").getComponent(cc.ProgressBar).progress = (endT - ServerT) / cycle;
			}
		}
	}

	/** 刷新UI- 中(详情) */
	RefreshUI_Medium() {


		let ItemArr = GameData.instance.dishes_sortItem[this.CategoryID];
		let itemId = ItemArr[this.listSelect];

		UI_Manager.instance.loadNewReleaseOld(this._icon, `texture/goods/${itemId}`, null, false);
		this._Name.getComponent(cc.Label).string = i18nMgr._getString(`item.${itemId}._Name`);
		this._Describe.getComponent(cc.Label).string = i18nMgr._getString(`item.${itemId}._Describe`);
		this._Num.getComponent(cc.Label).string = i18nMgr._getString("MessHallStatio.output", [`3`]);
		this._cycle_.getComponent(cc.Label).string = `${FuncCommon.formatTime2(RoomConfig.messHallStation_config[GameData.instance.MasterData.messHallStationLevel].Cycle * 1000)}`;

		let material = BasicsConfig.dishes_config[itemId].material;
		let materialarr = Object.keys(material);
		let len = materialarr.length;
		for (let index = 0; index < 5; index++) {
			this._materials.children[index].off(cc.Node.EventType.TOUCH_START, this.MaterialDetails, this);
			if (index < len) {
				this._materials.children[index].active = true;
				UI_Manager.instance.loadNewReleaseOld(this._materials.children[index].getChildByName("icon"), `texture/goods/${materialarr[index]}`, null, false);

				/** 仓库数量 */
				let itemNum: number = DMA_StorageRoom.instance.ViewItemNumber(materialarr[index]);

				/** 需求量 */
				let Num: number = material[materialarr[index]]
				/** 名称 */
				let goodsName = i18nMgr._getString(`item.${materialarr[index]}._Name`);

				if (itemNum >= Num) // 满足
				{
					this._materials.children[index].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#6D5220>${goodsName}</color><color=#99e06e><outline color= #233e10 width=2 >${itemNum}/${Num}</outline></color>`;
				}
				else // 不满足
				{
					this._materials.children[index].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#6D5220>${goodsName}</color><color=#EE7171><outline color= #442812 width=2 >${itemNum}/${Num}</outline></color>`;
				}

				this._materials.children[index]["index"] = index;
				this._materials.children[index]["ItemId"] = materialarr[index];
				this._materials.children[index].on(cc.Node.EventType.TOUCH_START, this.MaterialDetails, this);

			} else {
				this._materials.children[index].active = false;
			}
		}

	}



	/** 刷新UI- 下(物品列表) */
	RefreshUI_lower() {
		for (let index = 0; index < 4; index++) {
			if (index == this.CategoryID) {
				this.CategoryList.children[index].getChildByName("icon").active = true;
				this.CategoryList.children[index].getChildByName("TXT").color = new cc.Color(244, 236, 215); //new cc.Color(214, 173, 107);
			} else {
				this.CategoryList.children[index].getChildByName("icon").active = false;
				this.CategoryList.children[index].getChildByName("TXT").color = new cc.Color(199, 193, 162); // new cc.Color(141, 129, 109);

			}
		}

		let ItemArr = GameData.instance.dishes_sortItem[this.CategoryID];
		let len1 = this.listNode.children.length;
		let len2 = ItemArr.length;

		let len = Math.max(len1, len2);

		for (let index = 0; index < len; index++) {
			if (index < len2) {
				if (this.listNode.children[index] == undefined || this.listNode.children[index] == null) // 不存在
				{
					this.listNode.addChild(cc.instantiate(this.listNode.children[0]));
				}
				this.listNode.children[index].active = true;


				this.listNode.children[index].getChildByName("Btn").off(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);
				this.listNode.children[index].getChildByName("Btn").off(cc.Node.EventType.TOUCH_START, this.SelectedTips, this);


				this.listNode.children[index].getChildByName("Btn")["tagid"] = index;
				this.listNode.children[index].getChildByName("Guang").active = (index == this.listSelect ? true : false);
				if (GameData.instance.MasterData.messHallStationLevel >= BasicsConfig.dishes_config[ItemArr[index]].unlock) // 已解锁
				{

					this.listNode.children[index].getChildByName("num_").getComponent(cc.Label).string = `x${DMA_MessHallStation.instance.messHall_itemsNum[ItemArr[index]]}`;
					this.listNode.children[index].getChildByName("Suo").active = false;

					UI_Manager.instance.loadNewReleaseOld(this.listNode.children[index].getChildByName("icon"), `texture/goods/${ItemArr[index]}`, null, false);

					this.listNode.children[index].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.SelectedEvent, this);

				}
				else // 未解锁
				{
					this.listNode.children[index].getChildByName("Suo").active = true;
					UI_Manager.instance.loadNewReleaseOld(this.listNode.children[index].getChildByName("Suo").getChildByName("icon"), `texture/goods/${ItemArr[index]}`, null, false);

					this.listNode.children[index].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.SelectedTips, this);
				}


			} else {
				if (this.listNode.children[index] == undefined || this.listNode.children[index] == null) // 不存在
				{
					// 不做处理
				} else {
					this.listNode.children[index].active = false;
				}
			}
		}
	}

	/** 刷新UI- 下(升级) */
	RefreshUI_upLevel() {

		let level = GameData.instance.MasterData.messHallStationLevel + 1;
		let Maxlevel = RoomConfig.messHallStation_config.length;

		if (level >= Maxlevel) {
			this.MessHalllevel.getChildByName("node").getChildByName("UpBtn").active = false;
		} else {
			this.MessHalllevel.getChildByName("node").getChildByName("UpBtn").active = true;
			this.MessHalllevel.getChildByName("node").getChildByName("UpBtn").getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(RoomConfig.messHallStation_config[level].Price)}`;
		}

		this.MessHalllevel.getChildByName("node").getChildByName("harvest").getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(DMA_MessHallStation.instance.messHall_machiningData.profit)}`;
		this.MessHalllevel.getChildByName("node").getChildByName("harvestVideo").active = VideoSwitch.instance.MessHallDouble;

		this.MessHalllevel.getChildByName("Level_").getComponent(cc.Label).string = i18nMgr._getString(`MessHallStatio.Level`, [`${level}`]);

	}



	/** 材料详情并获取 */
	MaterialDetails(e) {
		let index = e.target["index"];
		let clickObj = this._materials.children[index];
		let ItemId = e.target["ItemId"];

		let Obj = cc.find("Canvas/UIAddNode/GetGoodsPre");
		Obj.active = true;

		// 坐标装换 局部 转 世界 坐标
		let WorldPos = clickObj.parent.convertToWorldSpaceAR(clickObj.getPosition());
		// 坐标装换    世界 转 局部 坐标
		let Pos = cc.find("Canvas/UIAddNode").parent.convertToNodeSpaceAR(WorldPos);
		Obj.getChildByName("DiBan").setPosition(Pos);
		let Index = cc.find("Canvas/UIAddNode").children.length + 1;
		Obj.setSiblingIndex(Index)

		Obj.getComponent("V_GetGoodsPre").init(ItemId, "FreightStation");
	}

	/** 选中 事件 */
	SelectedEvent(e) {
		if (this.listSelect == e.target["tagid"]) {
			return;
		}
		UI_PlayMS.instance.playSound("button");

		this.listSelect = e.target["tagid"];

		let ItemArr = GameData.instance.dishes_sortItem[this.CategoryID];
		let len = ItemArr.length;
		for (let index = 0; index < len; index++) {
			this.listNode.children[index].getChildByName("Guang").active = (index == this.listSelect ? true : false);
		}

		this.RefreshUI_Medium();
	}

	/** 未解锁提醒 */
	SelectedTips(e) {
		UI_PlayMS.instance.playSound("button");
		let tagid = e.target["tagid"];
		let ItemArr = GameData.instance.dishes_sortItem[this.CategoryID];
		UI_Manager.instance.AddFloatLabel(i18nMgr._getString("MessHallStatio.unlockLevel", [`${BasicsConfig.dishes_config[ItemArr[tagid]].unlock + 1}`]));

	}



	/** 开始加工 */
	Func_Processing() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");


		switch (DMA_MessHallStation.instance.StartMachining(GameData.instance.dishes_sortItem[this.CategoryID][this.listSelect])) {
			case 0: // OK
				{
					this.RefreshUI_upper();
					this.RefreshUI_Medium();
				}
				break;
			case 1: // 材料 不足
				{
					UI_Manager.instance.AddFloatLabel(i18nMgr._getString("machiningMaterial_No"));
				}
				break;
			case 2: // 无位置
				{

				}
				break;
		}
	}


	/** 加工列表点击 */
	ProcessingListClick(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}

		UI_PlayMS.instance.playSound("button");
		let tagid = e.target["tagid"];
		let state = e.target["state"];
		cc.log(tagid, state);

		if (state == 0) // 加速
		{
			switch (DMA_MessHallStation.instance.quickenMachining(tagid, 1)) {
				case 0: // OK
					{
						this.RefreshUI_upper();
						this.RefreshUI_lower();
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
		else if (state == 1) // 解锁
		{
			switch (DMA_MessHallStation.instance.BuyMachining(tagid)) {
				case 0: // OK
					{
						this.RefreshUI_upper();
					}
					break;
				case 1: // 位置超出
					{

					}
					break;
				case 2: // 请按顺序购买
					{

						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("MessHallStatio.OrderBuy"));
					}
					break;
				case 3: // 宝石不足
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
		UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 4, Subtype: -1 });
	}

	/** 领取按钮 */
	Func_Receive() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");
		let profit = DMA_MessHallStation.instance.messHall_machiningData.profit;
		if (DMA_MessHallStation.instance.receiveMessHallIncome(2) == 0) {
			this.RefreshUI_upLevel();
			UI_PlayMS.instance.playSound("confirm");
			UI_Manager.instance.AddFloatSprite(1, this.MessHalllevel.getChildByName("node").getChildByName("harvest"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, profit);

		}
	}

	/** 双倍领取按钮 */
	Func_ReceiveVideo() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");

		let self = this;
		GameSDK.postEvent2("ads_start_position", 17);
		GameSDK.FcunVideoTsOc((Result) => {
			switch (Result) {
				case 0: // 未请求到视频
					{
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
					}
					break;
				case 1: // OK
					{
						let profit = DMA_MessHallStation.instance.messHall_machiningData.profit;
						if (DMA_MessHallStation.instance.receiveMessHallIncome(2) == 0) {
							self.RefreshUI_upLevel();
							UI_PlayMS.instance.playSound("confirm");
							UI_Manager.instance.AddFloatSprite(1, self.MessHalllevel.getChildByName("node").getChildByName("harvestVideo"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, profit * 2);
						}

						GameSDK.postEvent2("ads_finish_position", 17);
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
