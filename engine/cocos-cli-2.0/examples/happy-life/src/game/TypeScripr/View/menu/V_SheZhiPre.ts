import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_ObjectPool } from "../currency/UI_ObjectPool";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 设置 */
@ccclass("V_SheZhiPre") export default class V_SheZhiPre extends UI_ctrl {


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


	/** 语言节点 */
	@property({ type: cc.Node, displayName: "LanguageNode", tooltip: "语言节点" })
	LanguageNode: cc.Node[] = [];

	/** 打开 初始化 */
	init(Data) {
		this.node.width = cc.winSize.width;
		this.node.height = cc.winSize.height;

		this.InitializeUI();

		// 添加事件 关闭界面
		this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);
		this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("Kuang").getChildByName("music_ON"), this, this.MusicBtn, 0);
		this.add_button_Listen(this.node.getChildByName("DiBan").getChildByName("Kuang").getChildByName("sound_ON"), this, this.SoundBtn, 0);
		UI_Events.instance.emitEvents("CloseMask");

	}

	/** 关闭事件 */
	CloseFunc() {
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("CloseGamePrefab", "SheZhiPre");
	}

	/** 初始化 */
	InitializeUI() {

		if (GameData.instance.MasterData.MusicState) // 音乐 开
		{
			this.node.getChildByName("DiBan").getChildByName("Kuang").getChildByName("music_ON").getChildByName("Off").active = false;
			this.node.getChildByName("DiBan").getChildByName("Kuang").getChildByName("music_ON").getChildByName("Kai").getChildByName("Guan").active = false;
		}
		else // 音乐 关
		{
			this.node.getChildByName("DiBan").getChildByName("Kuang").getChildByName("music_ON").getChildByName("Off").active = true;
			this.node.getChildByName("DiBan").getChildByName("Kuang").getChildByName("music_ON").getChildByName("Kai").getChildByName("Guan").active = true;
		}

		if (GameData.instance.MasterData.SoundState) // 音效 开
		{
			this.node.getChildByName("DiBan").getChildByName("Kuang").getChildByName("sound_ON").getChildByName("Off").active = false;
			this.node.getChildByName("DiBan").getChildByName("Kuang").getChildByName("sound_ON").getChildByName("Kai").getChildByName("Guan").active = false;
		}
		else // 音效 关
		{
			this.node.getChildByName("DiBan").getChildByName("Kuang").getChildByName("sound_ON").getChildByName("Off").active = true;
			this.node.getChildByName("DiBan").getChildByName("Kuang").getChildByName("sound_ON").getChildByName("Kai").getChildByName("Guan").active = true;
		}

		this.node.getChildByName("DiBan").getChildByName("Time_TIPS").getComponent(cc.Label).string = i18nMgr._getString(`Seting.Time`, [`${FuncCommon.formatTime2(GameData.instance.TimeData.GameCumulative)}`]);

		for (let index = 0; index < 2; index++) {
			if (index == GameData.instance.MasterData.language) {
				this.LanguageNode[index].getComponent(cc.Button).interactable = false;
			} else {
				this.LanguageNode[index].getComponent(cc.Button).interactable = true;
			}
		}
	}


	/** 音乐开关 */
	MusicBtn() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}

		UI_PlayMS.instance.playSound("button");

		GameData.instance.MasterData.MusicState = !GameData.instance.MasterData.MusicState;
		FuncCommon.setStorage("MasterData", GameData.instance.MasterData);

		if (GameData.instance.MasterData.MusicState) {
			UI_PlayMS.instance.playMusic2("season");
		} else {
			UI_PlayMS.instance.stopMusic();
		}
		this.InitializeUI();
	}

	/** 音效开关 */
	SoundBtn() {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}

		UI_PlayMS.instance.playSound("button");

		GameData.instance.MasterData.SoundState = !GameData.instance.MasterData.SoundState;
		FuncCommon.setStorage("MasterData", GameData.instance.MasterData);
		this.InitializeUI();
	}

	/** 语言选择 */
	LanguageChoice(e: any, val: number) {
		if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
			cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
			return;
		} else {
			GameData.instance.ClickTimeCount = 0;
		}
		UI_PlayMS.instance.playSound("button");

		UI_Events.instance.emitEvents("OpenMask");

		let self = this;
		UI_Manager.instance.OpenPopup(1, i18nMgr._getString(`Seting.Tips`), function (JG) {
			if (JG == true) {
				UI_PlayMS.instance.stopMusic();
				cc.find("StartNode").getComponent("scene_Start").setGameLanguage(Number(val));
				UI_Events.instance.emitEvents("closeTimer");
				UI_Events.instance.offAllEvents();
				UI_ObjectPool.instance.emptyNodePool();
				self.scheduleOnce(function () {
					cc.game.restart();//重新开始游戏
				}, 0.5);
			} else {
				UI_Events.instance.emitEvents("CloseMask");
			}
		})

		// cc.director.loadScene('LoadScene');// 跳转场景
		// cc.game.end();//退出游戏
	}

}
