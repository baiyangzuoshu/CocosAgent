import { DMC_Achievement } from "../../Model/M_instance/DMC_Achievement";
import SuperScrollView from "../currency/SuperScrollView";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_PlayMS } from "../currency/UI_PlayMS";



const { ccclass, property } = cc._decorator;
/** 成就 */
@ccclass("V_ChengJiuPre") export default class V_ChengJiuPre extends UI_ctrl {

	@property(SuperScrollView)
	ndSv: SuperScrollView = null;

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
	keyArr: Array<ChengJiuDataInterface> = [];

	/** 关闭事件 */
	CloseFunc() {
		UI_PlayMS.instance.playSound("button");
		UI_Events.instance.emitEvents("CloseGamePrefab", "ChengJiuPre");
	}

	onDisable() {
		this.remove_button_Listen();
		this.IsItSmall = true;
		UI_Events.instance.offEvents("V_ChengJiuPre_RefreshUI", this.initUI, this)
	}


	/** 打开 初始化 */
	init(Data) {
		this.node.width = cc.winSize.width;
		this.node.height = cc.winSize.height;


		this.ItemList = cc.find("Canvas/UIAddNode/ChengJiuPre/DiBan/ScrollView/view/content");
		this.ItemList.y = 0;

		this.initUI();

		UI_Events.instance.onEvents("V_ChengJiuPre_RefreshUI", this.initUI, this)

		// 添加事件 关闭界面
		this.add_button_Listen(this.node.getChildByName("CloseBtnMask"), this, this.CloseFunc, 0);

	}

	/** 初始化UI */
	initUI() {

		this.keyArr = DMC_Achievement.instance.SortAchievement();
		let len = this.keyArr.length;

		let self = this;
		if (self.ItemList.children.length == 0) {
			if (!self.ndSv.canInputData()) {
				cc.log("正在加载中")
				return;
			}

			self.ndSv.setData(
				len, true, false,
				(itemNode, itemInfo) => {
					itemNode.getComponent("V_ChengJiuChildrenPre").setData(self.keyArr, itemInfo);
				},
				() => {
					UI_Events.instance.emitEvents("CloseMask");
				}
			);
		} else {
			for (let index = 0; index < len; index++) {
				self.ItemList.children[index].getComponent("V_ChengJiuChildrenPre").setData(self.keyArr, index);
			}
			self.ndSv.improveDC();
		}

	}




}
