import { i18nMgr } from "../../i18n/i18nMgr";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { DMC_Achievement } from "../../Model/M_instance/DMC_Achievement";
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
/** 成就 */
@ccclass("V_ChengJiuPre_65bccZeLcRBpIRLe/tTB7qv") export default class V_ChengJiuPre extends UI_ctrl {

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


	/** 添加节点 */
	ItemList: cc.Node = null;

	/** 此分类数量 */
	keyArr: Array<{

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


	}> = [];

	/** 关闭事件 */
	CloseFunc() {
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("CloseGamePrefab", "ChengJiuPre");
	}

	/** 打开 初始化 */
	init(Data) {
		this.node.width = cc.winSize.width;
		this.node.height = cc.winSize.height;


		this.ItemList = cc.find("Canvas/UIAddNode/ChengJiuPre/DiBan/ScrollView/view/content");

		this.initUI();

		// 添加事件 关闭界面
		this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);

	}

	/** 初始化UI */
	initUI() {

		UI_Events.instance.emitEvents("OpenMask");



		this.keyArr = DMC_Achievement.instance.SortAchievement();

		/** 已存在数量 */
		let len0 = this.ItemList.children.length;
		/** 成就 数据 数量 */
		let len1 = this.keyArr.length;
		/** 最大数 */
		let len = Math.max(len0, len1);


		let TT = 0;

		let Fun = function () {
			if (TT < len) {

				if (this.ItemList.children[TT] == undefined) // 不存在
				{
					let Prefab: any = cc.instantiate(this.templateType == TemplateType.PREFAB ? this.tmpPrefab : this.tmpNode);
					this.ItemList.addChild(Prefab);
				}
				this.ItemList.children[TT].active = true;


				this.ItemList.children[TT].getChildByName("state1").getChildByName("receive").off(cc.Node.EventType.TOUCH_START, this.ReceiveAchievement, this);
				this.ItemList.children[TT].getChildByName("state1").getChildByName("receiveVideo").off(cc.Node.EventType.TOUCH_START, this.ReceiveAchievement, this);


				UI_Manager.instance.loadNewReleaseOld(this.ItemList.children[TT].getChildByName("icon"), `texture/icon/icon_ChengJiu`, null, false);
				this.ItemList.children[TT].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`attainment.${this.keyArr[TT].key}`, [`${this.keyArr[TT].need}`]);
				this.ItemList.children[TT].getChildByName("progress_").getComponent(cc.Label).string = i18nMgr._getString("attainment.progress", [`${this.keyArr[TT].progress}`, `${this.keyArr[TT].need}`]);


				if (this.keyArr[TT].reward == -1) // 当前成就全部完成
				{
					this.ItemList.children[TT].getChildByName("state0").active = false;
					this.ItemList.children[TT].getChildByName("state1").active = false;
					this.ItemList.children[TT].getChildByName("state2").active = true;
				}
				else // 当前成就未全部完成
				{
					if (this.keyArr[TT].progress < this.keyArr[TT].need) // 进行中
					{
						this.ItemList.children[TT].getChildByName("state0").active = true;
						this.ItemList.children[TT].getChildByName("state1").active = false;
						this.ItemList.children[TT].getChildByName("state2").active = false;
						this.ItemList.children[TT].getChildByName("state0").getChildByName("Num").getComponent(cc.Label).string = `x${this.keyArr[TT].reward}`;

					}
					else // 待领取
					{
						this.ItemList.children[TT].getChildByName("state0").active = false;
						this.ItemList.children[TT].getChildByName("state1").active = true;
						this.ItemList.children[TT].getChildByName("state2").active = false;
						this.ItemList.children[TT].getChildByName("state1").getChildByName("receive").getChildByName("Num").getComponent(cc.Label).string = `x${this.keyArr[TT].reward}`;

						this.ItemList.children[TT].getChildByName("state1").getChildByName("receive")["key"] = this.keyArr[TT].key;
						this.ItemList.children[TT].getChildByName("state1").getChildByName("receive")["index"] = TT;
						this.ItemList.children[TT].getChildByName("state1").getChildByName("receive")["multiple"] = 1;

						this.ItemList.children[TT].getChildByName("state1").getChildByName("receiveVideo")["key"] = this.keyArr[TT].key;
						this.ItemList.children[TT].getChildByName("state1").getChildByName("receiveVideo")["index"] = TT;
						this.ItemList.children[TT].getChildByName("state1").getChildByName("receiveVideo")["multiple"] = 2;


						this.ItemList.children[TT].getChildByName("state1").getChildByName("receive").on(cc.Node.EventType.TOUCH_START, this.ReceiveAchievement, this);
						this.ItemList.children[TT].getChildByName("state1").getChildByName("receiveVideo").on(cc.Node.EventType.TOUCH_START, this.ReceiveAchievement, this);

						this.ItemList.children[TT].getChildByName("state1").getChildByName("receiveVideo").active = VideoSwitch.instance.AchievementDouble;

					}
				}

				// 下一帧
				this.scheduleOnce((dt) => {
					// cc.log("分帧创建对象", dt)
					TT++;
					Fun();
				})
			} else {
				UI_Events.instance.emitEvents("CloseMask");
			}
		}.bind(this)
		Fun();


		// for (let TT = 0; TT < len; TT++) { }

	}


	/** 奖励领取 */
	ReceiveAchievement(e) {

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

		let Gem = this.keyArr[index].reward;

		if (multiple == 1) //1普通领取
		{
			DMC_Achievement.instance.receiveRewardsAchievement(key, 1);
			this.initUI();

			UI_PlayMS.instance.playSound("confirm");
			UI_Manager.instance.AddFloatSprite(1, this.ItemList.children[index].getChildByName("state1").getChildByName("receive"), cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, Gem);

		}
		else if (multiple == 2) //2视频双倍领取
		{
			let self = this;
			GameSDK.postEvent2("ads_start_position", 19);
			GameSDK.FcunVideoTsOc((Result) => {
				switch (Result) {
					case 0: // 未请求到视频
						{
							UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
						}
						break;
					case 1: // OK
						{

							DMC_Achievement.instance.receiveRewardsAchievement(key, 2);
							self.initUI();
							UI_PlayMS.instance.playSound("confirm");
							UI_Manager.instance.AddFloatSprite(1, self.ItemList.children[index].getChildByName("state1").getChildByName("receiveVideo"), cc.find("Canvas/UIBtn/top/GemKuang/icon"), `texture/Home_UI1/icon_gem`, Gem * 2);


							GameSDK.postEvent2("ads_finish_position", 19);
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
