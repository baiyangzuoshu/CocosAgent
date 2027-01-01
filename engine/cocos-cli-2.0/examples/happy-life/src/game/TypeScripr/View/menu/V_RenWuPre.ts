import { i18nMgr } from "../../i18n/i18nMgr";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { AuxiliaryConfig } from "../../Model/M_config/AuxiliaryConfig";
import { BasicsConfig } from "../../Model/M_config/BasicsConfig";
import { RoomConfig } from "../../Model/M_config/RoomConfig";
import { DMA_GoOut } from "../../Model/M_instance/DMA_GoOut";
import { DMB_Farm } from "../../Model/M_instance/DMB_Farm";
import { DMB_Farming } from "../../Model/M_instance/DMB_Farming";
import { DMB_Fish } from "../../Model/M_instance/DMB_Fish";
import { DMB_Flowers } from "../../Model/M_instance/DMB_Flowers";
import { DMB_Orchard } from "../../Model/M_instance/DMB_Orchard";
import { DMC_Task } from "../../Model/M_instance/DMC_Task";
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
/** 任务  0每日任务 1支线任务 2主线任务*/
@ccclass("V_RenWuPre") export default class V_RenWuPre extends UI_ctrl {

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

	/** 分类 按钮 */
	DingBtn: cc.Node = null;

	/** 任务节点 */
	taskNode: cc.Node[] = [];
	taskcontent: cc.Node = null;

	/** 任务类型 */
	_type: number = 0;

	/** 每日任务类型名 */
	_listName: Array<string> = [];

	/** 关闭事件 */
	CloseFunc() {
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("CloseGamePrefab", "RenWuPre");
	}


	/** 打开 初始化 */
	init(Data) {
		this.node.width = cc.winSize.width;
		this.node.height = cc.winSize.height;
		this._type = Data.MainType;

		this.DingBtn = cc.find(`Canvas/UIAddNode/RenWuPre/DiBan/Tittlebtn`);
		this.taskNode[0] = cc.find(`Canvas/UIAddNode/RenWuPre/DiBan/task0`);
		this.taskcontent = cc.find(`Canvas/UIAddNode/RenWuPre/DiBan/task0/ScrollView/view/content`);
		this.taskNode[1] = cc.find(`Canvas/UIAddNode/RenWuPre/DiBan/task1`);
		this.taskNode[2] = cc.find(`Canvas/UIAddNode/RenWuPre/DiBan/task2`);
		this.taskNode[3] = cc.find(`Canvas/UIAddNode/RenWuPre/DiBan/task3`);


		this.RefreshUI();

		let self = this;
		for (let index = 0; index < 3; index++) {
			this.add_button_Listen(this.DingBtn.children[index], this, function () {
				if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
					cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
					return;
				} else {
					GameData.instance.ClickTimeCount = 0;
				}

				if (self._type != index) {
					UI_PlayMS.instance.playSound("button");
					self._type = index;
					self.RefreshUI();
				}
			}, 0);

		}


		this.add_button_Listen(this.taskNode[1].getChildByName("xia").getChildByName("state0").getChildByName("WanCheng"), this, this.ToComplete_BranchLineTask, 0);
		this.add_button_Listen(this.taskNode[2].getChildByName("xia").getChildByName("state0").getChildByName("WanCheng"), this, this.ToComplete_ThreadTask, 0);

		// 添加事件 关闭界面
		this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);

		if (GameData.instance.IsGuidePattern == true) //   引导模式 
		{
			this.scheduleOnce(function () {
				UI_Events.instance.emitEvents("Game_startGuide");
				UI_Events.instance.emitEvents("CloseMask");
			}, 0.5)
		}
		else  //   非 引导模式 
		{
			UI_Events.instance.emitEvents("CloseMask");
		}


	}

	/** 刷新UI */
	RefreshUI() {

		this.taskNode[3].active = false;

		for (let index = 0; index < 3; index++) {
			if (index == this._type) {
				this.taskNode[index].active = true;
				this.DingBtn.children[index].getChildByName("Icon").active = true;
				this.DingBtn.children[index].getChildByName("TXT").color = new cc.Color(253, 255, 223);
			} else {
				this.taskNode[index].active = false;
				this.DingBtn.children[index].getChildByName("Icon").active = false;
				this.DingBtn.children[index].getChildByName("TXT").color = new cc.Color(145, 145, 145);
			}
		}

		if (this._type == 0) // 0每日任务
		{
			this.node.getChildByName("DiBan").height = 1950;

			this._listName = Object.keys(DMC_Task.instance.EveryDay_Task_Data.list);

			/** 已存在数量 */
			let len0 = this.taskcontent.children.length;

			/** 此分类数量 */
			let len1 = DMC_Task.instance.EveryDay_Task_Data.value;
			let len = Math.max(len1, len0);


			let TT = 0;
			let Fun = function () {
				if (TT < len) {

					if (TT < len1) // 小于此分类数量
					{
						if (this.taskcontent.children[TT] == undefined) // 不存在
						{
							let Prefab: any = cc.instantiate(this.templateType == TemplateType.PREFAB ? this.tmpPrefab : this.tmpNode);
							this.taskcontent.addChild(Prefab);
						}
						this.taskcontent.children[TT].active = true;
						this.TaskEveryDayDetails(TT);
					}
					else // 大于此分类数量
					{
						if (this.taskcontent.children[TT] == undefined) // 不存在
						{
							// 不做处理
						}
						else // 存在
						{
							this.taskcontent.children[TT].active = false;
						}
					}

					// 下一帧
					this.scheduleOnce((dt) => {
						// cc.log("每日任务 分帧创建对象", dt)
						TT++;
						Fun();
					})
				} else {
					UI_Events.instance.emitEvents("CloseMask");
				}
			}.bind(this)
			Fun();

			// for (let TT = 0, len2 = Math.max(len0, len1); TT < len2; TT++) { }

			this.TaskEveryDayTotalDetails();
		}
		else if (this._type == 1) // 1支线任务
		{
			this.node.getChildByName("DiBan").height = 1350;
			this.TaskBranchLineDetails();
		}
		else if (this._type == 2) // 2主线任务
		{
			this.node.getChildByName("DiBan").height = 1350;
			this.TaskThreadDetails();
		}

		this.Task_Tips();
	}


	/** 任务提示 */
	Task_Tips() {
		this.DingBtn.children[0].getChildByName("Tips").active = DMC_Task.instance.SatisfyTaskEveryDay();
		this.DingBtn.children[1].getChildByName("Tips").active = DMC_Task.instance.taskBranchLineData.complete;
		this.DingBtn.children[2].getChildByName("Tips").active = DMC_Task.instance.IsNotClaimed_TaskThread();
	}

	/** 每日任务  详情 */
	TaskEveryDayDetails(TT: number) {

		let type = this._listName[TT];
		let target = DMC_Task.instance.EveryDay_Task_Data.list[type].target;
		let value = DMC_Task.instance.EveryDay_Task_Data.list[type].value;

		UI_Manager.instance.loadNewReleaseOld(this.taskcontent.children[TT].getChildByName("icon"), `texture/icon/icon_Task_${type}`, null, false);
		this.taskcontent.children[TT].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`task.${type}`, [`${target}`]);
		this.taskcontent.children[TT].getChildByName("progress_").getComponent(cc.Label).string = i18nMgr._getString("task.progress", [`${value}`, `${target}`]);

		this.taskcontent.children[TT].getChildByName("state0").getChildByName("WanCheng").off(cc.Node.EventType.TOUCH_START, this.complete_TaskEveryDay, this);
		this.taskcontent.children[TT].getChildByName("state1").getChildByName("receive").off(cc.Node.EventType.TOUCH_START, this.receive_TaskEveryDay, this);
		this.taskcontent.children[TT].getChildByName("state1").getChildByName("receiveVideo").off(cc.Node.EventType.TOUCH_START, this.receive_TaskEveryDay, this);

		if (value < target) // 未完成
		{
			this.taskcontent.children[TT].getChildByName("state0").active = true;
			this.taskcontent.children[TT].getChildByName("state1").active = false;
			this.taskcontent.children[TT].getChildByName("state2").active = false;
			this.taskcontent.children[TT].getChildByName("state0").getChildByName("JiangLi").getChildByName("Num").getComponent(cc.Label).string = `x${DMC_Task.instance.EveryDay_Task_Data.list[type].rewardGem}`;

			this.taskcontent.children[TT].getChildByName("state0").getChildByName("WanCheng")["key"] = type;
			this.taskcontent.children[TT].getChildByName("state0").getChildByName("WanCheng")["index"] = TT;
			this.taskcontent.children[TT].getChildByName("state0").getChildByName("WanCheng").on(cc.Node.EventType.TOUCH_START, this.complete_TaskEveryDay, this);
			this.taskcontent.children[TT].getChildByName("state0").getChildByName("WanCheng").active = (VideoSwitch.instance.EveryDayTaskComplete == true && DMC_Task.instance.EveryDay_Task_Data.list[type].videoComplete == true);

		}
		else // 已完成
		{
			if (DMC_Task.instance.EveryDay_Task_Data.list[type].rewardGem != -1) // 未领取奖励
			{

				this.taskcontent.children[TT].getChildByName("state0").active = false;
				this.taskcontent.children[TT].getChildByName("state1").active = true;
				this.taskcontent.children[TT].getChildByName("state2").active = false;

				this.taskcontent.children[TT].getChildByName("state1").getChildByName("receive").getChildByName("Num").getComponent(cc.Label).string = `x${DMC_Task.instance.EveryDay_Task_Data.list[type].rewardGem}`;


				this.taskcontent.children[TT].getChildByName("state1").getChildByName("receive")["index"] = TT;
				this.taskcontent.children[TT].getChildByName("state1").getChildByName("receiveVideo")["index"] = TT;

				this.taskcontent.children[TT].getChildByName("state1").getChildByName("receive")["multiple"] = 1;
				this.taskcontent.children[TT].getChildByName("state1").getChildByName("receiveVideo")["multiple"] = 2;

				this.taskcontent.children[TT].getChildByName("state1").getChildByName("receive")["key"] = type;
				this.taskcontent.children[TT].getChildByName("state1").getChildByName("receiveVideo")["key"] = type;

				this.taskcontent.children[TT].getChildByName("state1").getChildByName("receive").on(cc.Node.EventType.TOUCH_START, this.receive_TaskEveryDay, this);
				this.taskcontent.children[TT].getChildByName("state1").getChildByName("receiveVideo").on(cc.Node.EventType.TOUCH_START, this.receive_TaskEveryDay, this);

				this.taskcontent.children[TT].getChildByName("state1").getChildByName("receiveVideo").active = VideoSwitch.instance.EveryDayTask_RewardDouble;
			}
			else // 已领取奖励
			{
				this.taskcontent.children[TT].getChildByName("state0").active = false;
				this.taskcontent.children[TT].getChildByName("state1").active = false;
				this.taskcontent.children[TT].getChildByName("state2").active = true;
			}
		}
	}

	/** 每日任务 总奖励 详情 */
	TaskEveryDayTotalDetails() {

		let JiangLi = this.taskNode[0].getChildByName("xia").getChildByName("node");
		let progress = DMC_Task.instance.EveryDay_Task_Data.progress;
		let value = DMC_Task.instance.EveryDay_Task_Data.value;


		this.taskNode[0].getChildByName("xia").getChildByName("Btn").getChildByName("Onekey").off(cc.Node.EventType.TOUCH_START, this.receive_TaskEveryDayTotal, this);
		this.taskNode[0].getChildByName("xia").getChildByName("Btn").getChildByName("receive2").off(cc.Node.EventType.TOUCH_START, this.receive_TaskEveryDayTotal, this);

		let index = 0
		for (const key in DMC_Task.instance.EveryDay_Task_Data.rewardMaterial) {
			UI_Manager.instance.loadNewReleaseOld(JiangLi.children[index].getChildByName("icon"), `texture/goods/${key}`, null, false);
			/** 名称 */
			let goodsName = i18nMgr._getString(`item.${key}._Name`);
			JiangLi.children[index].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#FFF2CE>${goodsName}\n</color><color=#99e06e><outline color= #233e10 width=2 >x${DMC_Task.instance.EveryDay_Task_Data.rewardMaterial[key]}</outline></color>`;
			index++;
		}


		UI_Manager.instance.loadNewReleaseOld(JiangLi.children[3].getChildByName("icon"), `texture/goods/icon_ZuanShi_Da`, null, false);
		JiangLi.children[3].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#99e06e><outline color= #233e10 width=2 >x${DMC_Task.instance.EveryDay_Task_Data.rewardGem}</outline></color>`;


		if (progress < value)  // 进行中
		{
			this.taskNode[0].getChildByName("xia").getChildByName("progress").getComponent(cc.Label).string = i18nMgr._getString("task.progress", [`${progress}`, `${value}`]);
			this.taskNode[0].getChildByName("xia").getChildByName("Btn").active = false;
		}
		else // 已完成
		{
			if (DMC_Task.instance.EveryDay_Task_Data.rewardGem != -1) // 未领取
			{
				this.taskNode[0].getChildByName("xia").getChildByName("progress").getComponent(cc.Label).string = "";
				this.taskNode[0].getChildByName("xia").getChildByName("Btn").active = true;
				this.taskNode[0].getChildByName("xia").getChildByName("Btn").getChildByName("Onekey")["type"] = 1;
				this.taskNode[0].getChildByName("xia").getChildByName("Btn").getChildByName("receive2")["type"] = 2;
				this.taskNode[0].getChildByName("xia").getChildByName("Btn").getChildByName("Onekey").on(cc.Node.EventType.TOUCH_START, this.receive_TaskEveryDayTotal, this);
				this.taskNode[0].getChildByName("xia").getChildByName("Btn").getChildByName("receive2").on(cc.Node.EventType.TOUCH_START, this.receive_TaskEveryDayTotal, this);
				this.taskNode[0].getChildByName("xia").getChildByName("Btn").getChildByName("receive2").active = VideoSwitch.instance.EveryDayTaskTotal_RewardDouble;
			}
			else // 已领取
			{
				this.taskNode[0].getChildByName("xia").getChildByName("progress").getComponent(cc.Label).string = i18nMgr._getString("task.todayReceived");
				this.taskNode[0].getChildByName("xia").getChildByName("Btn").active = false;
			}

		}


	}


	/** 支线任务详情 */
	TaskBranchLineDetails() {
		let item = DMC_Task.instance.taskBranchLineData.item;
		let type = DMC_Task.instance.taskBranchLineData.type;
		let target = DMC_Task.instance.taskBranchLineData.target;
		let value = DMC_Task.instance.taskBranchLineData.value;

		if (item == "") {
			this.taskNode[1].getChildByName("Di").getChildByName("content").getComponent(cc.Label).string = i18nMgr._getString(`task.${type}`, [`${target}`]);
		} else {
			let Name = i18nMgr._getString(`item.${item}._Name`);
			this.taskNode[1].getChildByName("Di").getChildByName("content").getComponent(cc.Label).string = i18nMgr._getString(`task.${type}1`, [`${Name}`, `${target}`]);
		}
		this.taskNode[1].getChildByName("Di").getChildByName("progress").getComponent(cc.Label).string = i18nMgr._getString("task.progress", [`${value}`, `${target}`]);

		let JiangLi = this.taskNode[1].getChildByName("xia").getChildByName("node");

		let index = 0
		for (const key in DMC_Task.instance.taskBranchLineData.rewardMaterial) {
			UI_Manager.instance.loadNewReleaseOld(JiangLi.children[index].getChildByName("icon"), `texture/goods/${key}`, null, false);
			/** 名称 */
			let goodsName = i18nMgr._getString(`item.${key}._Name`);
			JiangLi.children[index].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#FFF2CE>${goodsName}\n</color><color=#99e06e><outline color= #233e10 width=2 >x${DMC_Task.instance.taskBranchLineData.rewardMaterial[key]}</outline></color>`;
			index++;
		}

		UI_Manager.instance.loadNewReleaseOld(JiangLi.children[3].getChildByName("icon"), `texture/goods/icon_ZuanShi_Da`, null, false);
		JiangLi.children[3].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#99e06e><outline color= #233e10 width=2 >x${DMC_Task.instance.taskBranchLineData.rewardGem}</outline></color>`;

		UI_Manager.instance.loadNewReleaseOld(JiangLi.children[4].getChildByName("icon"), `texture/goods/icon_JinBi_Da`, null, false);
		JiangLi.children[4].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#99e06e><outline color= #233e10 width=2 >x${DMC_Task.instance.taskBranchLineData.rewardCash}</outline></color>`;


		this.taskNode[1].getChildByName("xia").getChildByName("state0").getChildByName("node").getChildByName("Refresh").off(cc.Node.EventType.TOUCH_START, this.refresh_BranchLineTask, this);
		this.taskNode[1].getChildByName("xia").getChildByName("state0").getChildByName("node").getChildByName("RefreshVideo").off(cc.Node.EventType.TOUCH_START, this.refresh_BranchLineTask, this);

		this.taskNode[1].getChildByName("xia").getChildByName("state1").getChildByName("receive").off(cc.Node.EventType.TOUCH_START, this.receive_BranchLineTask, this);
		this.taskNode[1].getChildByName("xia").getChildByName("state1").getChildByName("receiveVideo").off(cc.Node.EventType.TOUCH_START, this.receive_BranchLineTask, this);


		if (value < target)  // 进行中
		{
			this.taskNode[1].getChildByName("xia").getChildByName("state0").active = true;
			this.taskNode[1].getChildByName("xia").getChildByName("state1").active = false;
			this.taskNode[1].getChildByName("xia").getChildByName("state0").getChildByName("node").getChildByName("Refresh").getChildByName("Num").getComponent(cc.Label).string = `x5`;

			this.taskNode[1].getChildByName("xia").getChildByName("state0").getChildByName("node").getChildByName("Refresh")["type"] = 1;
			this.taskNode[1].getChildByName("xia").getChildByName("state0").getChildByName("node").getChildByName("RefreshVideo")["type"] = 2;
			this.taskNode[1].getChildByName("xia").getChildByName("state0").getChildByName("node").getChildByName("Refresh").on(cc.Node.EventType.TOUCH_START, this.refresh_BranchLineTask, this);
			this.taskNode[1].getChildByName("xia").getChildByName("state0").getChildByName("node").getChildByName("RefreshVideo").on(cc.Node.EventType.TOUCH_START, this.refresh_BranchLineTask, this);
			this.taskNode[1].getChildByName("xia").getChildByName("state0").getChildByName("node").getChildByName("RefreshVideo").active = VideoSwitch.instance.BranchLineTaskRefresh;
		}
		else // 已完成
		{

			this.taskNode[1].getChildByName("xia").getChildByName("state0").active = false;
			this.taskNode[1].getChildByName("xia").getChildByName("state1").active = true;

			this.taskNode[1].getChildByName("xia").getChildByName("state1").getChildByName("receive")["multiple"] = 1;
			this.taskNode[1].getChildByName("xia").getChildByName("state1").getChildByName("receiveVideo")["multiple"] = 2;
			this.taskNode[1].getChildByName("xia").getChildByName("state1").getChildByName("receive").on(cc.Node.EventType.TOUCH_START, this.receive_BranchLineTask, this);
			this.taskNode[1].getChildByName("xia").getChildByName("state1").getChildByName("receiveVideo").on(cc.Node.EventType.TOUCH_START, this.receive_BranchLineTask, this);

			this.taskNode[1].getChildByName("xia").getChildByName("state1").getChildByName("receiveVideo").active = VideoSwitch.instance.BranchLineTaskDouble;

		}

		switch (type) {
			case "farming": // 耕田
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/goods/${item}`, null, false);
				}
				break;
			case "orchard": // 果树
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/goods/${item}`, null, false);
				}
				break;
			case "flowers": // 养花
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/goods/${item}`, null, false);
				}
				break;
			case "fish": // 养鱼
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/goods/${item}`, null, false);
				}
				break;
			case "farm": // 养殖
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/goods/${item}`, null, false);
				}
				break;
			case "kitchen": // 厨房
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/goods/${item}`, null, false);
				}
				break;
			case "delivery": // 货运站
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_Task_${type}`, null, false);
				}
				break;
			case "messHall": // 食堂
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_Task_${type}`, null, false);
				}
				break;
			case "freight": // 物流中心
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_Task_${type}`, null, false);
				}
				break;
			case "canteen": // 小卖部
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_Task_${type}`, null, false);
				}
				break;
			case "haveDinner": // 食堂
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_Task_${type}`, null, false);
				}
				break;
			case "collection": // 垃圾站
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_Task_${type}`, null, false);
				}
				break;
			case "goOut":   // 赶集
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[1].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_Task_${type}`, null, false);
				}
				break;
		}
	}

	/** 主线任务详情 */
	TaskThreadDetails() {

		let taskID: number = DMC_Task.instance.Thread_Task_Data.taskID;
		let MaxID: number = AuxiliaryConfig.taskThread_config.length;

		if (taskID >= MaxID) // 主线任务全部完成
		{
			this.taskNode[2].active = false;
			this.taskNode[3].active = true;
			return;
		}

		let type: string = DMC_Task.instance.Thread_Task_Data.type;
		let complete: boolean = DMC_Task.instance.Thread_Task_Data.complete;
		let target = AuxiliaryConfig.taskThread_config[taskID].target;


		this.taskNode[2].getChildByName("Di").getChildByName("content").getComponent(cc.Label).string = i18nMgr._getString(`task.Task_${type}`, [`${target}`]);

		let JiangLi = this.taskNode[2].getChildByName("xia").getChildByName("node");

		let index = 0;
		let obj_ = AuxiliaryConfig.taskThread_config[taskID]
		for (const key in obj_.rewardMaterial) {
			UI_Manager.instance.loadNewReleaseOld(JiangLi.children[index].getChildByName("icon"), `texture/goods/${key}`, null, false);
			/** 名称 */
			let goodsName = i18nMgr._getString(`item.${key}._Name`);
			JiangLi.children[index].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#FFF2CE>${goodsName}\n</color><color=#99e06e><outline color= #233e10 width=2 >x${obj_.rewardMaterial[key]}</outline></color>`;
			index++;
		}

		UI_Manager.instance.loadNewReleaseOld(JiangLi.children[3].getChildByName("icon"), `texture/goods/icon_ZuanShi_Da`, null, false);
		JiangLi.children[3].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#99e06e><outline color= #233e10 width=2 >x${obj_.rewardGem}</outline></color>`;

		UI_Manager.instance.loadNewReleaseOld(JiangLi.children[4].getChildByName("icon"), `texture/goods/icon_JinBi_Da`, null, false);
		JiangLi.children[4].getChildByName("cycle_").getComponent(cc.RichText).string = `<color=#99e06e><outline color= #233e10 width=2 >x${obj_.rewardCash}</outline></color>`;


		this.taskNode[2].getChildByName("xia").getChildByName("state1").getChildByName("reward").off(cc.Node.EventType.TOUCH_START, this.receive_ThreadTask, this);
		this.taskNode[2].getChildByName("xia").getChildByName("state1").getChildByName("rewardVideo").off(cc.Node.EventType.TOUCH_START, this.receive_ThreadTask, this);

		if (complete == true) {
			this.taskNode[2].getChildByName("xia").getChildByName("state0").active = false;
			this.taskNode[2].getChildByName("xia").getChildByName("state1").active = true;

			this.taskNode[2].getChildByName("xia").getChildByName("state1").getChildByName("reward")["multiple"] = 1;
			this.taskNode[2].getChildByName("xia").getChildByName("state1").getChildByName("rewardVideo")["multiple"] = 2;

			this.taskNode[2].getChildByName("xia").getChildByName("state1").getChildByName("reward").on(cc.Node.EventType.TOUCH_START, this.receive_ThreadTask, this);
			this.taskNode[2].getChildByName("xia").getChildByName("state1").getChildByName("rewardVideo").on(cc.Node.EventType.TOUCH_START, this.receive_ThreadTask, this);



			this.taskNode[2].getChildByName("xia").getChildByName("state1").getChildByName("rewardVideo").active = VideoSwitch.instance.ThreadaskDouble;
		} else {
			this.taskNode[2].getChildByName("xia").getChildByName("state0").active = true;
			this.taskNode[2].getChildByName("xia").getChildByName("state1").active = false;
		}

		switch (DMC_Task.instance.Thread_Task_Data.type) {
			case "level": // 主房 等级
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_ZhuFang${Math.floor(GameData.instance.MasterData.MainRoomLevel / 3)}`, null, false);
				}
				break;
			case "farming": // 耕田 数量
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_TianDi`, null, false);
				}
				break;
			case "farm": // 养殖 数量
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_YangZhi_${target - 1}_0`, null, false);
				}
				break;
			case "orchard": // 果园 数量
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_GuoYuan`, null, false);
				}
				break;
			case "fish": // 水产 数量
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_ShuiChan_0`, null, false);
				}
				break;
			case "flowers": // 花园 数量
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_HuaYuan`, null, false);
				}
				break;
			case "freightStation": // 货运站 等级
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_HuoYunZhan${Math.floor((target - 1) / 2)}`, null, false);
				}
				break;
			case "transitStation": // 公交站 等级
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_GongJiaoZhan${Math.floor((target - 1) / 2)}`, null, false);
				}
				break;
			case "kitchen": // 厨房 等级
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_ChuFang${Math.floor((target - 1) / 2)}`, null, false);
				}
				break;
			case "canteen": // 小卖部 等级
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_XiaoMaiBu${Math.floor((target - 1) / 2)}`, null, false);
				}
				break;
			case "deliverGoods": // 物流中心 等级
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_WuLiuZhongXin${Math.floor((target - 1) / 3)}`, null, false);
				}
				break;
			case "rarbageStation": // 垃圾站 等级
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_LaJiZhan${Math.floor((target - 1) / 2)}`, null, false);
				}
				break;
			case "messHallStation": // 食堂 等级
				{
					UI_Manager.instance.loadNewReleaseOld(this.taskNode[2].getChildByName("Di").getChildByName("icon"), `texture/icon/icon_CanGuan${Math.floor((target - 1) / 2)}`, null, false);
				}
				break;
		}

	}

	/** 每日任务 视频 立即完成 */
	complete_TaskEveryDay(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");

		let index = e.target["index"];
		let key = e.target["key"];
		let self = this;

		GameSDK.postEvent2("ads_start_position", 22);

		GameSDK.FcunVideoTsOc((Result) => {
			switch (Result) {
				case 0: // 未请求到视频
					{
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
					}
					break;
				case 1: // OK
					{
						DMC_Task.instance.CompleteNowTaskEveryDay(key);
						self.TaskEveryDayDetails(index);
						self.Task_Tips();
						GameSDK.postEvent2("ads_finish_position", 22);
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

	/** 每日任务 领取 奖励 */
	receive_TaskEveryDay(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");

		let index = e.target["index"];
		// 1普通领取 2视频双倍领取
		let multiple = e.target["multiple"];
		let key = e.target["key"];


		let Gem = DMC_Task.instance.EveryDay_Task_Data.list[key].rewardGem

		if (multiple == 1) //1普通领取
		{
			DMC_Task.instance.ReceiveTaskEveryDayReward(key, multiple);
			this.TaskEveryDayDetails(index);
			this.TaskEveryDayTotalDetails();
			this.Task_Tips();

			UI_PlayMS.instance.playSound("confirm");
			UI_Manager.instance.AddFloatSprite(1, this.taskcontent.children[index].getChildByName("state1").getChildByName("receive"), cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, Gem);

		}
		else if (multiple == 2) //2视频双倍领取
		{
			let self = this;
			GameSDK.postEvent2("ads_start_position", 23);
			GameSDK.FcunVideoTsOc((Result) => {
				switch (Result) {
					case 0: // 未请求到视频
						{
							UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
						}
						break;
					case 1: // OK
						{
							DMC_Task.instance.ReceiveTaskEveryDayReward(key, multiple);
							self.TaskEveryDayDetails(index);
							self.TaskEveryDayTotalDetails();
							self.Task_Tips();

							UI_PlayMS.instance.playSound("confirm");
							UI_Manager.instance.AddFloatSprite(1, self.taskcontent.children[index].getChildByName("state1").getChildByName("receiveVideo"), cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, Gem * 2);

							GameSDK.postEvent2("ads_finish_position", 23);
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


	/** 每日任务 领取 总奖励 */
	receive_TaskEveryDayTotal(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");

		// 1一键 2视频双倍
		let type = e.target["type"];

		let MaterialNum = DMC_Task.instance.EveryDay_Task_Data.rewardMaterial.material_DaoCao;
		let GemNum = DMC_Task.instance.EveryDay_Task_Data.rewardGem;

		if (type == 1) // 1一键领取
		{
			DMC_Task.instance.ReceiveTaskEveryDayReward2(1);
			this.TaskEveryDayTotalDetails();
			this.Task_Tips();

			UI_PlayMS.instance.playSound("confirm");
			UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[0].getChildByName("xia").getChildByName("node").children[0], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_MuCai`, MaterialNum);
			UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[0].getChildByName("xia").getChildByName("node").children[1], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_DaoCao`, MaterialNum);
			UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[0].getChildByName("xia").getChildByName("node").children[2], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_ShaZi`, MaterialNum);
			UI_Manager.instance.AddFloatSprite(1, this.taskNode[0].getChildByName("xia").getChildByName("node").children[3], cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, GemNum);


		}
		else // 2视频双倍
		{
			let self = this;
			GameSDK.postEvent2("ads_start_position", 24);
			GameSDK.FcunVideoTsOc((Result) => {
				switch (Result) {
					case 0: // 未请求到视频
						{
							UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
						}
						break;
					case 1: // OK
						{

							DMC_Task.instance.ReceiveTaskEveryDayReward2(2);
							self.TaskEveryDayTotalDetails();
							self.Task_Tips();

							UI_PlayMS.instance.playSound("confirm");
							UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[0].getChildByName("xia").getChildByName("node").children[0], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_MuCai`, MaterialNum * 2);
							UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[0].getChildByName("xia").getChildByName("node").children[1], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_DaoCao`, MaterialNum * 2);
							UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[0].getChildByName("xia").getChildByName("node").children[2], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_ShaZi`, MaterialNum * 2);
							UI_Manager.instance.AddFloatSprite(1, this.taskNode[0].getChildByName("xia").getChildByName("node").children[3], cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, GemNum * 2);

							GameSDK.postEvent2("ads_finish_position", 24);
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

	/** 支线任务 去完成 */
	ToComplete_BranchLineTask() {


		UI_Events.instance.emitEvents("CloseGamePrefab", "RenWuPre");

		let ItemId_ = DMC_Task.instance.taskBranchLineData.item;
		switch (DMC_Task.instance.taskBranchLineData.type) {
			case "farming": // 打开耕田
				{

					let obj_ = cc.find("Canvas/UIAddNode/SeedSelection_farming")
					obj_.setPosition(0, 0);
					obj_.active = true;
					obj_.getComponent("V_farming_seed").init();
				}
				break;
			case "orchard": // 打开果树
				{
					let obj_ = cc.find("Canvas/UIAddNode/SeedSelection_orchard");
					obj_.setPosition(0, 0);
					obj_.active = true;
					obj_.getComponent("V_orchard_seed").init();
				}
				break;
			case "flowers": // 打开养花
				{
					let obj_ = cc.find("Canvas/UIAddNode/SeedSelection_flowers");
					obj_.setPosition(0, 0);
					obj_.active = true;
					obj_.getComponent("V_flowers_seed").init();
				}
				break;
			case "fish": // 打开养鱼
				{
					// 判断是否正在养殖
					for (let index = 0; index < 4; index++) {
						if (DMB_Fish.instance.Fish_Data.own[index] == 1) // 已购买
						{
							if (DMB_Fish.instance.Fish_Data.data[index].itemId == ItemId_) {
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
								let len = ItrmArr.length;
								for (let TT = 0; TT < len; TT++) {
									if (ItrmArr[TT] == ItemId_) {
										UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FishPre", MainType: index, Subtype: TT });
										return;
									}
								}
							}
						}
					}
				}
				break;
			case "farm": // 打开养殖
				{
					let ItrmArr = GameData.instance.sortItem["farm"];
					let len = ItrmArr.length;
					for (let TT = 0; TT < len; TT++) {
						if (ItrmArr[TT] == ItemId_) {
							if (DMB_Farm.instance.Farm_Data.own[TT] == 1) // 已购买
							{
								UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FarmPre", MainType: -1, Subtype: TT });
							}
							break;
						}
					}
				}
				break;

			case "kitchen": // 打开厨房
				{
					if (GameData.instance.MasterData.MainRoomLevel >= BasicsConfig.Item_config[ItemId_].unlock && GameData.instance.MasterData.KitchenRoomLevel >= BasicsConfig.Item_config[ItemId_].machining) //  此物品已解锁
					{
						// if (this.TypeName != "Kitchen") {
						// } else {
						// }

						/** 分类Id */
						let sortArr = Object.keys(GameData.instance.kitchen_sortItem);
						let TypeSub = BasicsConfig.Item_config[ItemId_].TypeSub;
						let Index: number = sortArr.indexOf(TypeSub);

						let PosId: number = 0;
						let ItrmArr = GameData.instance.kitchen_sortItem[TypeSub];
						let len = ItrmArr.length;
						for (let TT = 0; TT < len; TT++) {
							if (ItrmArr[TT] == ItemId_) {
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
				break;
			case "delivery": // 打开货运站
				{
					UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FreightStationPre", MainType: -1, Subtype: -1 });
				}
				break;
			case "messHall": // 打开食堂
				{
					let level = RoomConfig.messHallStation_config[0].unlock;
					if (GameData.instance.MasterData.MainRoomLevel >= level) // 已解锁
					{
						if (GameData.instance.MasterData.messHallStationLevel == -1)  // 未购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 4, Subtype: -1 });
						}
						else // 已购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "MessHallStationPre", MainType: -1, Subtype: -1 });
						}
					}
					else // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}

				}
				break;
			case "freight": // 打开物流中心
				{
					let level = RoomConfig.deliverGoods_config[0].unlock;
					if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
					{
						if (GameData.instance.MasterData.deliverGoodsLevel == -1)  // 未购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 6, Subtype: -1 });
						}
						else // 已购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "DeliverGoodsPre", MainType: -1, Subtype: -1 });
						}
					}
					else // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}


				}
				break;
			case "canteen": // 打开小卖部
				{
					let level = RoomConfig.Canteen_config[0].unlock
					if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
					{
						if (GameData.instance.MasterData.CanteenLevel == -1)  // 未购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 2, Subtype: -1 });
						}
						else // 已购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "CanteenPre", MainType: -1, Subtype: -1 });
						}

					}
					else // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}
				}
				break;
			case "haveDinner": // 打开食堂
				{
					let level = RoomConfig.messHallStation_config[0].unlock;
					if (GameData.instance.MasterData.MainRoomLevel >= level) // 已解锁
					{
						if (GameData.instance.MasterData.messHallStationLevel == -1)  // 未购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 4, Subtype: -1 });
						}
						else // 已购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "MessHallStationPre", MainType: -1, Subtype: -1 });
						}
					}
					else // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}
				}
				break;
			case "collection": // 打开垃圾站
				{
					let level = RoomConfig.rarbageStation_config[0].unlock
					if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
					{
						if (GameData.instance.MasterData.rarbageStationLevel == -1)  // 未购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 5, Subtype: -1 });
						}
						else // 已购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "RarbageStationPre", MainType: -1, Subtype: -1 });
						}
					}
					else // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}
				}
				break;
			case "goOut":   // 打开赶集
				{
					let level = RoomConfig.goOutunlockLevel;
					if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
					{
						if (DMA_GoOut.instance.GoOut_DSata.get.Mounted == 0)  // 新的外出
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "goOut1Pre", MainType: -1, Subtype: -1 });
						}
						else // 上次未卸载
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "goOut2Pre", MainType: -1, Subtype: -1 });
						}
					}
					else  // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}
				}
				break;
		}

	}

	/** 支线任务 刷新 */
	refresh_BranchLineTask(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");

		// 1宝石刷新 2视频刷新
		let type = e.target["type"];

		if (type == 1)// 1宝石刷新 
		{
			if (DMC_Task.instance.changeTaskBranchLine(1) == 0) // ok
			{
				this.TaskBranchLineDetails();
			}
			else // 宝石不足
			{
				UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Gem_isUp"), function (JG) {
					if (JG == true) {
						UI_Events.instance.emitEvents("openRecharge_Gem");
					}
				})
			}

		}
		else // 2视频刷新
		{
			let self = this;
			GameSDK.postEvent2("ads_start_position", 5);
			GameSDK.FcunVideoTsOc((Result) => {
				switch (Result) {
					case 0: // 未请求到视频
						{
							UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
						}
						break;
					case 1: // OK
						{
							DMC_Task.instance.changeTaskBranchLine(2);
							self.TaskBranchLineDetails();
							GameSDK.postEvent2("ads_finish_position", 5);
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

	/** 支线任务 领取 奖励 */
	receive_BranchLineTask(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");

		// 1普通领取 2视频双倍领取
		let multiple = e.target["multiple"];

		let MaterialNum = DMC_Task.instance.taskBranchLineData.rewardMaterial.material_DaoCao;
		let GemNum = DMC_Task.instance.taskBranchLineData.rewardGem;
		let CashNum = DMC_Task.instance.taskBranchLineData.rewardCash;

		if (multiple == 1) //1普通领取
		{
			DMC_Task.instance.ReceiveTaskBranchLineReward(multiple);
			this.TaskBranchLineDetails();
			this.Task_Tips();

			UI_PlayMS.instance.playSound("confirm");
			UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[1].getChildByName("xia").getChildByName("node").children[0], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_MuCai`, MaterialNum);
			UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[1].getChildByName("xia").getChildByName("node").children[1], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_DaoCao`, MaterialNum);
			UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[1].getChildByName("xia").getChildByName("node").children[2], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_ShaZi`, MaterialNum);
			UI_Manager.instance.AddFloatSprite(1, this.taskNode[1].getChildByName("xia").getChildByName("node").children[3], cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, GemNum);
			UI_Manager.instance.AddFloatSprite(1, this.taskNode[1].getChildByName("xia").getChildByName("node").children[4], cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, CashNum);
		}
		else if (multiple == 2) //2视频双倍领取
		{
			let self = this;
			GameSDK.postEvent2("ads_start_position", 20);
			GameSDK.FcunVideoTsOc((Result) => {
				switch (Result) {
					case 0: // 未请求到视频
						{
							UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
						}
						break;
					case 1: // OK
						{
							DMC_Task.instance.ReceiveTaskBranchLineReward(multiple);
							self.TaskBranchLineDetails();
							self.Task_Tips();

							UI_PlayMS.instance.playSound("confirm");
							UI_Manager.instance.AddFloatSprite(0.5, self.taskNode[1].getChildByName("xia").getChildByName("node").children[0], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_MuCai`, MaterialNum * 2);
							UI_Manager.instance.AddFloatSprite(0.5, self.taskNode[1].getChildByName("xia").getChildByName("node").children[1], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_DaoCao`, MaterialNum * 2);
							UI_Manager.instance.AddFloatSprite(0.5, self.taskNode[1].getChildByName("xia").getChildByName("node").children[2], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_ShaZi`, MaterialNum * 2);
							UI_Manager.instance.AddFloatSprite(1, self.taskNode[1].getChildByName("xia").getChildByName("node").children[3], cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, GemNum * 2);
							UI_Manager.instance.AddFloatSprite(1, self.taskNode[1].getChildByName("xia").getChildByName("node").children[4], cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, CashNum * 2);
						
							GameSDK.postEvent2("ads_finish_position", 20);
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


	/** 主线任务去完成 */
	ToComplete_ThreadTask() {

		UI_Events.instance.emitEvents("CloseGamePrefab", "RenWuPre");

		switch (DMC_Task.instance.Thread_Task_Data.type) {
			case "level": // 主房 等级
				{
					UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "MainRoomPre", MainType: -1, Subtype: -1 });
				}
				break;
			case "farming": // 耕田 数量
				{
					UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "BuildPurchasePre", MainType: 0, Subtype: DMB_Farming.instance.Farming_data.count });
				}
				break;
			case "farm": // 养殖 数量
				{
					for (let index = 0; index < 6; index++) {
						if (DMB_Farm.instance.Farm_Data.own[index] == 0) {
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "BuildPurchasePre", MainType: 3, Subtype: index });
							break;
						}
					}
				}
				break;
			case "orchard": // 果园 数量
				{
					UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "BuildPurchasePre", MainType: 1, Subtype: DMB_Orchard.instance.Orchard_data.count });
				}
				break;
			case "fish": // 水产 数量
				{
					for (let index = 0; index < 6; index++) {
						if (DMB_Fish.instance.Fish_Data.own[index] == 0) {
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "BuildPurchasePre", MainType: 4, Subtype: index });
							break;
						}
					}
				}
				break;
			case "flowers": // 花园 数量
				{
					UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "BuildPurchasePre", MainType: 2, Subtype: DMB_Flowers.instance.Flowers_data.count });
				}
				break;
			case "freightStation": // 货运站 等级
				{
					UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FreightStationPre", MainType: -1, Subtype: -1 });
				}
				break;
			case "transitStation": // 公交站 等级
				{
					let level = RoomConfig.transitStation_config[0].unlock;
					if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
					{
						UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 7, Subtype: -1 });
					}
					else  // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}
				}
				break;
			case "kitchen": // 厨房 等级
				{
					UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "KitchenRoomPre", MainType: 0, Subtype: 0 });
				}
				break;
			case "canteen": // 小卖部 等级
				{
					let level = RoomConfig.Canteen_config[0].unlock
					if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
					{
						if (GameData.instance.MasterData.CanteenLevel == -1)  // 未购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 2, Subtype: -1 });
						}
						else // 已购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "CanteenPre", MainType: -1, Subtype: -1 });
						}

					}
					else // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}
				}
				break;
			case "deliverGoods": // 物流中心 等级
				{
					let level = RoomConfig.deliverGoods_config[0].unlock;
					if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
					{
						if (GameData.instance.MasterData.deliverGoodsLevel == -1)  // 未购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 6, Subtype: -1 });
						}
						else // 已购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "DeliverGoodsPre", MainType: -1, Subtype: -1 });
						}
					}
					else // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}
				}
				break;
			case "rarbageStation": // 垃圾站 等级
				{
					let level = RoomConfig.rarbageStation_config[0].unlock
					if (GameData.instance.MasterData.MainRoomLevel >= level)  // 已解锁
					{
						if (GameData.instance.MasterData.rarbageStationLevel == -1)  // 未购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 5, Subtype: -1 });
						}
						else // 已购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "RarbageStationPre", MainType: -1, Subtype: -1 });
						}
					}
					else // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}
				}
				break;
			case "messHallStation": // 食堂 等级
				{
					let level = RoomConfig.messHallStation_config[0].unlock;
					if (GameData.instance.MasterData.MainRoomLevel >= level) // 已解锁
					{
						if (GameData.instance.MasterData.messHallStationLevel == -1)  // 未购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "UpgradeBuildingPre", MainType: 4, Subtype: -1 });
						}
						else // 已购买
						{
							UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "MessHallStationPre", MainType: -1, Subtype: -1 });
						}
					}
					else // 未解锁
					{
						UI_PlayMS.instance.playSound("button");
						UI_Manager.instance.AddFloatLabel(i18nMgr._getString("unlockLevel", [`${level + 1}`]));
					}
				}
				break;
		}
	}

	/** 主线任务 领取 奖励 */
	receive_ThreadTask(e) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");


		// 1普通领取 2视频双倍领取
		let multiple = e.target["multiple"];

		let MaterialNum = AuxiliaryConfig.taskThread_config[DMC_Task.instance.Thread_Task_Data.taskID].rewardMaterial.material_DaoCao;
		let GemNum = AuxiliaryConfig.taskThread_config[DMC_Task.instance.Thread_Task_Data.taskID].rewardGem;
		let CashNum = AuxiliaryConfig.taskThread_config[DMC_Task.instance.Thread_Task_Data.taskID].rewardCash;

		if (multiple == 1) //1普通领取
		{
			DMC_Task.instance.ReceiveTaskThreadReward(multiple);
			this.TaskThreadDetails();
			this.Task_Tips();

			UI_PlayMS.instance.playSound("confirm");
			UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[2].getChildByName("xia").getChildByName("node").children[0], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_MuCai`, MaterialNum);
			UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[2].getChildByName("xia").getChildByName("node").children[1], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_DaoCao`, MaterialNum);
			UI_Manager.instance.AddFloatSprite(0.5, this.taskNode[2].getChildByName("xia").getChildByName("node").children[2], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_ShaZi`, MaterialNum);
			UI_Manager.instance.AddFloatSprite(1, this.taskNode[2].getChildByName("xia").getChildByName("node").children[3], cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, GemNum);
			UI_Manager.instance.AddFloatSprite(1, this.taskNode[2].getChildByName("xia").getChildByName("node").children[4], cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, CashNum);

		}
		else if (multiple == 2) //2视频双倍领取
		{
			let self = this;
			GameSDK.postEvent2("ads_start_position", 21);
			GameSDK.FcunVideoTsOc((Result) => {
				switch (Result) {
					case 0: // 未请求到视频
						{
							UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
						}
						break;
					case 1: // OK
						{
							DMC_Task.instance.ReceiveTaskThreadReward(multiple);
							self.TaskThreadDetails();
							self.Task_Tips();
							UI_PlayMS.instance.playSound("confirm");
							UI_Manager.instance.AddFloatSprite(0.5, self.taskNode[2].getChildByName("xia").getChildByName("node").children[0], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_MuCai`, MaterialNum * 2);
							UI_Manager.instance.AddFloatSprite(0.5, self.taskNode[2].getChildByName("xia").getChildByName("node").children[1], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_DaoCao`, MaterialNum * 2);
							UI_Manager.instance.AddFloatSprite(0.5, self.taskNode[2].getChildByName("xia").getChildByName("node").children[2], cc.find("Canvas/UIMap/CangKu"), `texture/goods/material_ShaZi`, MaterialNum * 2);
							UI_Manager.instance.AddFloatSprite(1, self.taskNode[2].getChildByName("xia").getChildByName("node").children[3], cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, GemNum * 2);
							UI_Manager.instance.AddFloatSprite(1, self.taskNode[2].getChildByName("xia").getChildByName("node").children[4], cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, CashNum * 2);
						
							GameSDK.postEvent2("ads_finish_position", 21);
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

}
