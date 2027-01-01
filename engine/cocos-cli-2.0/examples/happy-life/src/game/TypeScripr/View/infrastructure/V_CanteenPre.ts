import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_Canteen } from "../../Model/M_instance/DMA_Canteen";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import GameSDK from "../../Model/network/GameSDK";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 小卖部 */
@ccclass("V_CanteenPre") export default class V_CanteenPre extends UI_ctrl {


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

	/** 分类按钮 */
	sortBtn: cc.Node = null;

	/** 货架容器 */
	goodsContent: cc.Node = null;

	/** 库存容器 */
	stockContent: cc.Node = null;

	/** 小卖部等级 */
	Canteenlevel: cc.Node = null;

	/** 分类ID */
	sortID: number = 0;
	/** 选中物品ID */
	itemId: string = "";

	/** 货架包围盒  世界坐标系 */
	goodsboxArr: Array<cc.Rect> = [];

	/** 库存包围盒  世界坐标系 */
	stockboxArr: Array<cc.Rect> = [];

	/** 小卖部物品分类 */
	sortIName: Array<string> = []

	/** 种子图 */
	moveImg: cc.Node = null;

	/** 关闭事件 */
	CloseFunc() {
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("CloseGamePrefab", "CanteenPre");
	}

	/** 打开 初始化 */
	init(Data) {
		this.node.width = cc.winSize.width;
		this.node.height = cc.winSize.height;

		this.sortID = 0;
		this.goodsboxArr = [];
		this.stockboxArr = [];



		this.sortIName = Object.keys(BasicsConfig.CanteenItem_config);

		this.sortBtn = cc.find("Canvas/UIAddNode/CanteenPre/DiBan/Shang/btnnode");
		this.goodsContent = cc.find("Canvas/UIAddNode/CanteenPre/DiBan/Shang/content");
		this.stockContent = cc.find("Canvas/UIAddNode/CanteenPre/DiBan/zhong/content");

		this.Canteenlevel = cc.find("Canvas/UIAddNode/CanteenPre/DiBan/ShuoMing");

		this.RefreshUI_sort();
		this.RefreshUI_goods();
		this.RefreshUI_stock();
		this.RefreshUI_Level();

		// 添加分类按钮点击事件
		for (let index = 0; index < 4; index++) {
			this.add_button_Listen(this.sortBtn.children[index], this, function () {
				if (GameData.instance.MasterData.CanteenLevel >= RoomConfig.CanteenSort_config[index]) // 已解锁
				{
					if (this.sortID == index) return;
					UI_PlayMS.instance.playSound("button");
					this.sortID = index;
					this.RefreshUI_sort();
					this.RefreshUI_goods();
					this.RefreshUI_stock();
				}

			}, 0);
		}


		this.add_button_Listen(this.goodsContent, this, this.Unlock_Fungoods, 0);

		this.add_button_Listen(this.stockContent, this, this.START_FunStock, 0);
		this.add_button_Listen(this.stockContent, this, this.MOVE_FunStock, 1);
		this.add_button_Listen(this.stockContent, this, this.END_FunStock, 2);
		this.add_button_Listen(this.stockContent, this, this.END_FunStock, 3);

		this.add_button_Listen(this.Canteenlevel.getChildByName("node").getChildByName("UpBtn"), this, this.Func_UP, 0);
		this.add_button_Listen(this.Canteenlevel.getChildByName("node").getChildByName("Receive"), this, this.Func_Receive, 0);
		this.add_button_Listen(this.Canteenlevel.getChildByName("node").getChildByName("ReceiveVideo"), this, this.Func_ReceiveVideo, 0);

		// 添加事件 关闭界面
		this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("closeBtn"), this, this.CloseFunc, 0);
		this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);

		UI_Events.instance.onEvents("V_CanteenPre_RefreshUI_sort", this.RefreshUI_sort, this);
		UI_Events.instance.onEvents("V_CanteenPre_RefreshUI_goods", this.RefreshUI_goods, this);
		UI_Events.instance.onEvents("V_CanteenPre_RefreshUI_Level", this.RefreshUI_Level, this);
		UI_Events.instance.emitEvents("CloseMask");


	}


	onDisable() {
		this.remove_button_Listen();
		this.IsItSmall = true;
		UI_Events.instance.offEvents("V_CanteenPre_RefreshUI_sort", this.RefreshUI_sort, this);
		UI_Events.instance.offEvents("V_CanteenPre_RefreshUI_goods", this.RefreshUI_goods, this);
		UI_Events.instance.offEvents("V_CanteenPre_RefreshUI_Level", this.RefreshUI_Level, this);
	}

	/** 刷新 小卖部分类按钮 */
	RefreshUI_sort() {
		cc.log("小卖部分类按钮");

		for (let index = 0; index < 4; index++) {
			// 
			if (GameData.instance.MasterData.CanteenLevel >= RoomConfig.CanteenSort_config[index]) // 已解锁
			{

				this.sortBtn.children[index].getChildByName("suo").active = false;
				if (this.sortID == index) {

					this.sortBtn.children[index].getChildByName("icon").active = true;
					this.sortBtn.children[index].getChildByName("TXT").color = new cc.Color(244, 236, 215);
				} else {
					this.sortBtn.children[index].getChildByName("icon").active = false;
					this.sortBtn.children[index].getChildByName("TXT").color = new cc.Color(199, 193, 162);
				}
			}
			else // 未解锁
			{
				this.sortBtn.children[index].getChildByName("suo").active = true;
				this.sortBtn.children[index].getChildByName("suo").getChildByName("Unlock").getComponent(cc.Label).string = i18nMgr._getString("Canteen.unlockLevel", [`${RoomConfig.CanteenSort_config[index] + 1}`]);

			}
		}
	}


	/** 刷新货架 */
	RefreshUI_goods() {
		let len1 = DMA_Canteen.instance.Canteen_Data.data[this.sortID].lattices;
		let len2 = DMA_Canteen.instance.Canteen_Data.data[this.sortID].details.length;
		for (let index = 0; index < len1; index++) {
			if (this.goodsContent.children[index] == undefined || this.goodsContent.children[index] == null)// 不存在
			{
				this.goodsContent.addChild(cc.instantiate(this.goodsContent.children[0]));
			}


			if (index < len2) // 已解锁
			{
				if (JSON.stringify(DMA_Canteen.instance.Canteen_Data.data[this.sortID].details[index]) != "{}")  // 非空位
				{
					for (const key in DMA_Canteen.instance.Canteen_Data.data[this.sortID].details[index]) {
						UI_Manager.instance.loadNewReleaseOld(this.goodsContent.children[index].getChildByName("icon"), `texture/goods/${key}`, null, false);
						this.goodsContent.children[index].getChildByName("Num_").getComponent(cc.Label).string = `x${DMA_Canteen.instance.Canteen_Data.data[this.sortID].details[index][key]}`;
						this.goodsContent.children[index].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${key}._Name`);
					}
				}
				else // 空位
				{
					this.goodsContent.children[index].getChildByName("icon").getComponent(cc.Sprite).spriteFrame = null;
					this.goodsContent.children[index].getChildByName("icon")["tagid"] = null;
					this.goodsContent.children[index].getChildByName("Num_").getComponent(cc.Label).string = "";
					this.goodsContent.children[index].getChildByName("Name_").getComponent(cc.Label).string = "";
				}


				this.goodsContent.children[index].getChildByName("Suo").active = false;
			}
			else // 未解锁
			{
				this.goodsContent.children[index].getChildByName("Suo").active = true;
				this.goodsContent.children[index].getChildByName("icon").getComponent(cc.Sprite).spriteFrame = null;
				this.goodsContent.children[index].getChildByName("Num_").getComponent(cc.Label).string = "";
				this.goodsContent.children[index].getChildByName("Name_").getComponent(cc.Label).string = "";
				this.goodsContent.children[index].getChildByName("Suo").getChildByName("Num").getComponent(cc.Label).string = `x${DMA_Canteen.instance.Canteen_Data.price}`;
			}
		}
	}

	/** 刷新库存 */
	RefreshUI_stock() {
		let nameArr = BasicsConfig.CanteenItem_config[this.sortIName[this.sortID]];
		// let nameArr = [];
		// if (this.sortID == 0) // 生鲜
		// {
		// 	nameArr = BasicsConfig.CanteenItem_config["fresh"];
		// }
		// else if (this.sortID == 1) // 文具
		// {
		// 	nameArr = BasicsConfig.CanteenItem_config["stationery"];
		// }
		// else if (this.sortID == 2) // 食品
		// {
		// 	nameArr = BasicsConfig.CanteenItem_config["food"];
		// }
		// else if (this.sortID == 3) // 生活
		// {
		// 	nameArr = BasicsConfig.CanteenItem_config["life"];
		// }

		let len1 = nameArr.length;
		let len2 = this.stockContent.children.length;
		let len = Math.max(len1, len2);
		for (let index = 0; index < len; index++) {
			if (index < len1) {
				if (this.stockContent.children[index] == undefined || this.stockContent.children[index] == null)// 不存在
				{
					this.stockContent.addChild(cc.instantiate(this.stockContent.children[0]));
				}

				let num = DMA_StorageRoom.instance.ViewItemNumber(nameArr[index]);


				this.stockContent.children[index].active = true;

				this.stockContent.children[index].getChildByName("Num_").getComponent(cc.Label).string = `x${num}`;

				UI_Manager.instance.loadNewReleaseOld(this.stockContent.children[index].getChildByName("icon"), `texture/goods/${nameArr[index]}`, null, false);
				if (num <= 0) {
					this.stockContent.children[index].getChildByName("icon").color = new cc.Color(145, 145, 145);
					this.stockContent.children[index].getChildByName("Btn").active = false;
				} else {
					this.stockContent.children[index].getChildByName("icon").color = new cc.Color(255, 255, 255);
					this.stockContent.children[index].getChildByName("Btn").active = true;

				}

				this.stockContent.children[index].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${nameArr[index]}._Name`);

			} else {
				if (this.stockContent.children[index] == undefined || this.stockContent.children[index] == null)// 不存在
				{
					// 不做处理
				}
				else  // 存在
				{
					this.stockContent.children[index].active = false;
				}
			}

		}
	}


	/** 刷新等级 */
	RefreshUI_Level() {
		let level = GameData.instance.MasterData.CanteenLevel + 1;

		this.Canteenlevel.getChildByName("node").getChildByName("ReceiveVideo").active = VideoSwitch.instance.canteenDouble;
		this.Canteenlevel.getChildByName("node").getChildByName("Receive").getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(DMA_Canteen.instance.Canteen_Data.profit)}`;

		this.Canteenlevel.getChildByName("Level_").getComponent(cc.Label).string = i18nMgr._getString(`Canteen.Level`, [`${level}`]);
	}

	/** 解锁格子 */
	Unlock_Fungoods(event) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}

		let len1 = DMA_Canteen.instance.Canteen_Data.data[this.sortID].lattices;
		let len2 = DMA_Canteen.instance.Canteen_Data.data[this.sortID].details.length;

		if (this.goodsboxArr.length == 0) {
			//  获取包围盒
			for (let index = 0; index < len1; index++) {
				this.goodsboxArr[index] = this.goodsContent.children[index].getBoundingBoxToWorld(); // 返回节点在世界坐标系下的对齐轴向的包围盒
			}
		}

		let pos = cc.find("Canvas").parent.convertToWorldSpaceAR(event.getLocation());
		for (let index = 0; index < len1; index++) {
			if (index >= len2 && this.goodsboxArr[index].contains(pos)) {
				UI_PlayMS.instance.playSound("button");
				switch (DMA_Canteen.instance.Buylattices(this.sortID)) {
					case 0: // OK
						{
							this.RefreshUI_goods();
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
		}
	}


	/** 触摸到屏幕时 */
	START_FunStock(event) {
		if (this.goodsboxArr.length == 0) {
			let len1 = DMA_Canteen.instance.Canteen_Data.data[this.sortID].lattices;
			//  获取包围盒
			for (let index = 0; index < len1; index++) {
				this.goodsboxArr[index] = this.goodsContent.children[index].getBoundingBoxToWorld(); // 返回节点在世界坐标系下的对齐轴向的包围盒
			}
		}


		let len = this.stockContent.children.length;
		//  获取包围盒
		for (let index = 0; index < len; index++) {
			this.stockboxArr[index] = this.stockContent.children[index].getBoundingBoxToWorld(); // 返回节点在世界坐标系下的对齐轴向的包围盒
		}

		let nameArr = BasicsConfig.CanteenItem_config[this.sortIName[this.sortID]];
		// let nameArr = [];
		// if (this.sortID == 0) // 生鲜
		// {
		// 	nameArr = BasicsConfig.CanteenItem_config["fresh"];
		// }
		// else if (this.sortID == 1) // 文具
		// {
		// 	nameArr = BasicsConfig.CanteenItem_config["stationery"];
		// }
		// else if (this.sortID == 2) // 食品
		// {
		// 	nameArr = BasicsConfig.CanteenItem_config["food"];
		// }
		// else if (this.sortID == 3) // 生活
		// {
		// 	nameArr = BasicsConfig.CanteenItem_config["life"];
		// }

		/** 触摸点世界空间坐标系 */
		let pos = cc.find("Canvas").parent.convertToWorldSpaceAR(event.getLocation());
		for (let index = 0; index < len; index++) {
			if (this.stockContent.children[index].active == true && this.stockContent.children[index].getChildByName("Btn").active == true) {
				if (this.stockboxArr[index].contains(pos)) {

					this.itemId = nameArr[index];
					this.moveImg = new cc.Node();
					this.moveImg.addComponent(cc.Sprite);
					UI_Manager.instance.loadNewReleaseOld(this.moveImg, `texture/goods/${nameArr[index]}`, null, false);
					this.moveImg.anchorX = 0.5;
					this.moveImg.anchorY = 0.5;
					this.moveImg.scale = 0.75;
					let WorldPos = this.stockContent.children[index].parent.convertToWorldSpaceAR(this.stockContent.children[index].getPosition());
					this.moveImg.setPosition(WorldPos);
					cc.director.getScene().addChild(this.moveImg);
				}
			}
		}
	}

	/** 屏幕上移动  */
	MOVE_FunStock(event) {
		/** 触摸点世界空间坐标系 */
		let pos = cc.find("Canvas").parent.convertToWorldSpaceAR(event.getLocation());

		// 修改种子位置
		if (this.moveImg) {
			this.moveImg.setPosition(pos);
		}
	}

	/** 离开屏幕*/
	END_FunStock(event) {
		if (this.moveImg) {
			this.moveImg.destroy();
			this.moveImg = null;
		}

		/** 触摸点世界空间坐标系 */
		let pos = cc.find("Canvas").parent.convertToWorldSpaceAR(event.getLocation());
		let len2 = DMA_Canteen.instance.Canteen_Data.data[this.sortID].details.length;
		for (let index = 0; index < len2; index++) {
			if (this.goodsboxArr[index].contains(pos)) {
				switch (DMA_Canteen.instance.GoodsShelves(this.sortID, index, this.itemId)) {
					case 0: // OK
						{
							this.RefreshUI_goods();
							this.RefreshUI_stock();
						}
						break;
					case 1: // 已有别的物品
						{
							UI_Manager.instance.AddFloatLabel("已有别的物品");
						}
						break;
				}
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
		UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 2, Subtype: -1 });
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
		let profit = DMA_Canteen.instance.Canteen_Data.profit;
		if (DMA_Canteen.instance.GainCanteenIncome(2) == 0) {
			this.RefreshUI_Level();
			UI_PlayMS.instance.playSound("confirm");
			UI_Manager.instance.AddFloatSprite(1, this.Canteenlevel.getChildByName("node").getChildByName("Receive"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, profit);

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
        GameSDK.postEvent2("ads_start_position", 15);
		GameSDK.FcunVideoTsOc((Result) => {
			switch (Result) {
				case 0: // 未请求到视频
					{
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
					}
					break;
				case 1: // OK
					{
						let profit = DMA_Canteen.instance.Canteen_Data.profit;
						if (DMA_Canteen.instance.GainCanteenIncome(2) == 0) {
							self.RefreshUI_Level();
							UI_PlayMS.instance.playSound("confirm");
							UI_Manager.instance.AddFloatSprite(1, this.Canteenlevel.getChildByName("node").getChildByName("ReceiveVideo"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, profit * 2);

						}
						
						GameSDK.postEvent2("ads_finish_position", 15);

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
