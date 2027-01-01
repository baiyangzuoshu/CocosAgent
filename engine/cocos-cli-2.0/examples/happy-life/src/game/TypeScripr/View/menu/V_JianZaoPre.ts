import { GameData } from "../../Model/M_Basics/GameData";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 建造 */
@ccclass("V_JianZaoPre") export default class V_JianZaoPre extends UI_ctrl {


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

	/** 一级分类ID */
	sortOneID: number = 0;
	/** 二级分类ID */
	sortTwoID: number = 0;

	/** 分类按钮 */
	sortBtn: cc.Node = null;

	/** 装饰 分类按钮 */
	ZS_sortBtn: cc.Node = null;
	/** 主题 分类按钮 */
	ZT_sortBtn: cc.Node = null;

	/** 分类容器 */
	AddScrollView: cc.Node[] = [];

	/** 分类添加节点 */
	AddContent: cc.Node[] = [];


	/** 关闭事件 */
	CloseFunc() {
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("CloseGamePrefab", "JianZaoPre");
	}

	/** 打开 初始化 */
	init(Data) {
		this.node.width = cc.winSize.width;
		this.node.height = cc.winSize.height;

		this.sortOneID = Data.MainType;
		this.sortTwoID = Data.Subtype;



		this.sortBtn = cc.find(`Canvas/UIAddNode/JianZaoPre/Btnlist`);

		this.ZS_sortBtn = cc.find(`Canvas/UIAddNode/JianZaoPre/DiBan/ScrollView2/node`);
		this.ZT_sortBtn = cc.find(`Canvas/UIAddNode/JianZaoPre/DiBan/ScrollView3/node`);

		for (let index = 0; index < 6; index++) {
			this.AddScrollView[index] = cc.find(`Canvas/UIAddNode/JianZaoPre/DiBan/ScrollView${index}`);
			this.AddContent[index] = cc.find(`Canvas/UIAddNode/JianZaoPre/DiBan/ScrollView${index}/view/content`);
		}


		this.initUI();


		let len1 = this.sortBtn.children.length;
		let self = this;
		for (let index = 0; index < len1; index++) {
			this.add_button_Listen(this.sortBtn.children[index].getChildByName("Btn"), this, function () {
				if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
					cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
					return;
				} else {
					GameData.instance.ClickTimeCount = 0;
				}
				if (self.sortOneID != index) {
					UI_PlayMS.instance.playSound("button");
					self.sortOneID = index;
					self.sortTwoID = 0;
					self.initUI();
				}
			}, 0);
		}
		let len2 = this.ZS_sortBtn.children.length;
		for (let index = 0; index < len2; index++) {
			this.add_button_Listen(this.ZS_sortBtn.children[index], this, function () {
				if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
					cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
					return;
				} else {
					GameData.instance.ClickTimeCount = 0;
				}
				if (self.sortTwoID != index) {
					UI_PlayMS.instance.playSound("button");
					self.sortTwoID = index;
					self.initUI();
				}
			}, 0);
		}

		let len3 = this.ZT_sortBtn.children.length;
		for (let index = 0; index < len3; index++) {
			this.add_button_Listen(this.ZT_sortBtn.children[index], this, function () {
				if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
					cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
					return;
				} else {
					GameData.instance.ClickTimeCount = 0;
				}
				if (self.sortTwoID != index) {
					UI_PlayMS.instance.playSound("button");
					self.sortTwoID = index;
					self.initUI();
				}
			}, 0);
		}



		// 添加事件 关闭界面
		this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);


		UI_Events.instance.onEvents("V_JianZaoPre_goOutCarDetails", this.goOutCarDetails, this);
		UI_Events.instance.onEvents("V_JianZaoPre_FreightCarDetails", this.FreightCarDetails, this);
		UI_Events.instance.onEvents("V_JianZaoPre_decorateDetails", this.decorateDetails, this);
		UI_Events.instance.onEvents("V_JianZaoPre_ThemeeDetails", this.ThemeeDetails, this);
		UI_Events.instance.onEvents("V_JianZaoPre_TablesChairsDetails", this.TablesChairsDetails, this);

		// UI_Events.instance.emitEvents("CloseMask");

	}
	onDisable() {
		this.remove_button_Listen();
		this.IsItSmall = true;

		UI_Events.instance.offEvents("V_JianZaoPre_goOutCarDetails", this.goOutCarDetails, this);
		UI_Events.instance.offEvents("V_JianZaoPre_FreightCarDetails", this.FreightCarDetails, this);
		UI_Events.instance.offEvents("V_JianZaoPre_decorateDetails", this.decorateDetails, this);
		UI_Events.instance.offEvents("V_JianZaoPre_ThemeeDetails", this.ThemeeDetails, this);
		UI_Events.instance.offEvents("V_JianZaoPre_TablesChairsDetails", this.TablesChairsDetails, this);
	}



	/** 刷新UI */
	initUI() {

		let self = this;

		let len1 = this.sortBtn.children.length;
		for (let index = 0; index < len1; index++) {
			if (index == this.sortOneID) // 选中
			{
				this.sortBtn.children[index].getChildByName("icon").active = false;
				this.sortBtn.children[index].getChildByName("TXT").color =  new cc.Color(214, 173, 107);
				this.AddScrollView[index].active = true;
			}
			else // 未选中
			{
				this.sortBtn.children[index].getChildByName("icon").active = true;
				this.sortBtn.children[index].getChildByName("TXT").color = new cc.Color(141, 129, 109);
				this.AddScrollView[index].active = false;
			}
		}

		if (this.sortOneID == 0) // 外出车辆
		{
			if (this.AddContent[this.sortOneID].children.length == 0 || this.AddContent[this.sortOneID].children == undefined || this.AddContent[this.sortOneID].children == null) // 不存在
			{
				UI_Events.instance.emitEvents("OpenMask");
				let len = RoomConfig.goOutCar_config.length;
				this.FramingAddObject1("JianZaoChildren_0", this.AddContent[this.sortOneID], len, function (count: number, isEnd: boolean) {
					self.goOutCarDetails(count);
					if (isEnd == true) {
						UI_Events.instance.emitEvents("CloseMask");
					}
				})
			}
			else // 已存在
			{
				let len = this.AddContent[this.sortOneID].children.length;
				for (let TT = 0; TT < len; TT++) {
					this.goOutCarDetails(TT);
				}
			}
		}
		else if (this.sortOneID == 1) // 运货车辆
		{
			if (this.AddContent[this.sortOneID].children.length == 0 || this.AddContent[this.sortOneID].children == undefined || this.AddContent[this.sortOneID].children == null) // 不存在
			{
				UI_Events.instance.emitEvents("OpenMask");
				let len = RoomConfig.freightStationCar_config.length;
				this.FramingAddObject1("JianZaoChildren_1", this.AddContent[this.sortOneID], len, function (count: number, isEnd: boolean) {
					self.FreightCarDetails(count);
					if (isEnd == true) {
						UI_Events.instance.emitEvents("CloseMask");
					}
				})
			}
			else // 已存在
			{
				let len = this.AddContent[this.sortOneID].children.length;
				for (let TT = 0; TT < len; TT++) {
					this.FreightCarDetails(TT);
				}
			}
		}
		else if (this.sortOneID == 2) // 装饰
		{
			let len2 = this.ZS_sortBtn.children.length;
			for (let index = 0; index < len2; index++) {
				if (index == this.sortTwoID) // 选中
				{
					this.ZS_sortBtn.children[index].getChildByName("Guang").active = true;
				}
				else // 未选中
				{
					this.ZS_sortBtn.children[index].getChildByName("Guang").active = false;
				}
			}

			if (this.AddContent[this.sortOneID].children.length == 0 || this.AddContent[this.sortOneID].children == undefined || this.AddContent[this.sortOneID].children == null) // 不存在
			{
				UI_Events.instance.emitEvents("OpenMask");
				let len = RoomConfig.Decoration_config[this.sortTwoID].length;
				this.FramingAddObject1("JianZaoChildren_2", this.AddContent[this.sortOneID], len, function (count: number, isEnd: boolean) {
					self.decorateDetails(count);
					if (isEnd == true) {
						UI_Events.instance.emitEvents("CloseMask");
					}
				})
			}
			else // 已存在
			{
				let len = this.AddContent[this.sortOneID].children.length;
				for (let TT = 0; TT < len; TT++) {
					this.decorateDetails(TT);
				}
			}
		}
		else if (this.sortOneID == 3) // 主题
		{
			let len2 = this.ZT_sortBtn.children.length;
			for (let index = 0; index < len2; index++) {
				if (index == this.sortTwoID) // 选中
				{
					this.ZT_sortBtn.children[index].getChildByName("Guang").active = true;
				}
				else // 未选中
				{
					this.ZT_sortBtn.children[index].getChildByName("Guang").active = false;
				}
			}


			if (this.AddContent[this.sortOneID].children.length == 0 || this.AddContent[this.sortOneID].children == undefined || this.AddContent[this.sortOneID].children == null) // 不存在
			{
				UI_Events.instance.emitEvents("OpenMask");
				let len = RoomConfig.Theme_config[this.sortTwoID].length;
				this.FramingAddObject1("JianZaoChildren_3", this.AddContent[this.sortOneID], len, function (count: number, isEnd: boolean) {
					self.ThemeeDetails(count);
					if (isEnd == true) { UI_Events.instance.emitEvents("CloseMask"); }
				})
			}
			else // 已存在
			{
				let len = this.AddContent[this.sortOneID].children.length;
				let len2 = RoomConfig.Theme_config[this.sortTwoID].length;
				for (let TT = 0; TT < len; TT++) {
					if (TT < len2) {
						this.AddContent[this.sortOneID].children[TT].active = true;
						this.ThemeeDetails(TT);
					} else {
						this.AddContent[this.sortOneID].children[TT].active = false;
					}
				}
			}
		}
		else if (this.sortOneID == 4) // 餐桌
		{
			if (this.AddContent[this.sortOneID].children.length == 0 || this.AddContent[this.sortOneID].children == undefined || this.AddContent[this.sortOneID].children == null) // 不存在
			{
				UI_Events.instance.emitEvents("OpenMask");
				let len = RoomConfig.messHallStationTable_config.length;
				this.FramingAddObject1("JianZaoChildren_4", this.AddContent[this.sortOneID], len, function (count: number, isEnd: boolean) {
					self.TablesChairsDetails(count);
					if (isEnd == true) { UI_Events.instance.emitEvents("CloseMask"); }
				})
			}
			else // 已存在
			{
				let len = this.AddContent[this.sortOneID].children.length;
				for (let TT = 0; TT < len; TT++) {
					this.TablesChairsDetails(TT);
				}
			}
		}
		else if (this.sortOneID == 5) // 宠物
		{
			if (this.AddContent[this.sortOneID].children.length == 0 || this.AddContent[this.sortOneID].children == undefined || this.AddContent[this.sortOneID].children == null) // 不存在
			{
				UI_Events.instance.emitEvents("OpenMask");
				let len = 3;
				this.FramingAddObject1("JianZaoChildren_5", this.AddContent[this.sortOneID], len, function (count: number, isEnd: boolean) {
					self.PetDetails(count);
					if (isEnd == true) { UI_Events.instance.emitEvents("CloseMask"); }
				})
			}
			else // 已存在
			{
				let len = this.AddContent[this.sortOneID].children.length;
				for (let TT = 0; TT < len; TT++) {
					this.PetDetails(TT);
				}
			}
		}
	}


	/**
	 * 外出 车辆 详情
	 * @param index 索引值 -1代表全部
	 */
	goOutCarDetails(index: number) {
		if (index != -1) {
			this.AddContent[this.sortOneID].children[index].getComponent("V_JianZaoChildren_0").init(index);
		} else {
			let len = this.AddContent[this.sortOneID].children.length;
			for (let TT = 0; TT < len; TT++) {
				this.AddContent[this.sortOneID].children[TT].getComponent("V_JianZaoChildren_0").init(TT);
			}
		}
	}


	/**
	 * 运货车辆 详情
	 * @param index 索引值 -1代表全部
	 */
	FreightCarDetails(index: number) {
		if (index != -1) {
			this.AddContent[this.sortOneID].children[index].getComponent("V_JianZaoChildren_1").init(index);
		} else {
			let len = this.AddContent[this.sortOneID].children.length;
			for (let TT = 0; TT < len; TT++) {
				this.AddContent[this.sortOneID].children[TT].getComponent("V_JianZaoChildren_1").init(TT);
			}
		}
	}


	/**
	 * 装饰 详情
	 * @param index 索引值 -1代表全部
	 */
	decorateDetails(index: number) {
		if (index != -1) {
			this.AddContent[this.sortOneID].children[index].getComponent("V_JianZaoChildren_2").init(this.sortTwoID, index);
		} else {
			let len = this.AddContent[this.sortOneID].children.length;
			for (let TT = 0; TT < len; TT++) {
				this.AddContent[this.sortOneID].children[TT].getComponent("V_JianZaoChildren_2").init(this.sortTwoID, TT);
			}
		}
	}

	/**
	 * 主题 详情
	 * @param index 索引值 -1代表全部
	 */
	ThemeeDetails(index: number) {
		if (index != -1) {
			this.AddContent[this.sortOneID].children[index].getComponent("V_JianZaoChildren_3").init(this.sortTwoID, index);
		} else {
			let len = this.AddContent[this.sortOneID].children.length;
			let len2 = RoomConfig.Theme_config[this.sortTwoID].length;
			for (let TT = 0; TT < len; TT++) {
				if (TT < len2) {
					this.AddContent[this.sortOneID].children[TT].getComponent("V_JianZaoChildren_3").init(this.sortTwoID, TT);
				}
			}
		}
	}

	/**
	 * 食堂桌椅 详情
	 * @param index 索引值 -1代表全部
	 */
	TablesChairsDetails(index: number) {
		if (index != -1) {
			this.AddContent[this.sortOneID].children[index].getComponent("V_JianZaoChildren_4").init(index);
		} else {
			let len = this.AddContent[this.sortOneID].children.length;
			for (let TT = 0; TT < len; TT++) {
				this.AddContent[this.sortOneID].children[TT].getComponent("V_JianZaoChildren_4").init(TT);
			}
		}
	}

	/**
	 * 食堂桌椅 详情
	 * @param index 索引值 -1代表全部
	 */
	PetDetails(index: number) {
		if (index != -1) {
			this.AddContent[this.sortOneID].children[index].getComponent("V_JianZaoChildren_5").init(index);
		} else {
			let len = this.AddContent[this.sortOneID].children.length;
			for (let TT = 0; TT < len; TT++) {
				this.AddContent[this.sortOneID].children[TT].getComponent("V_JianZaoChildren_5").init(TT);
			}
		}
	}


}
