import { i18nMgr } from "../../i18n/i18nMgr";
import { DMA_GoOut } from "../../Model/M_instance/DMA_GoOut";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 外出 仓库 */
@ccclass("V_goOutStockPre") export default class V_goOutStockPre extends cc.Component {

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



    /** 小标题 */
    @property({ type: cc.Node, displayName: "Tittlearr", tooltip: "小标题" })
    Tittlearr: cc.Node[] = [];

    /** 容器节点 */
    @property({ type: cc.Node, displayName: "ContainerNode", tooltip: "容器节点" })
    ContainerNode: cc.Node[] = [];


    /** 关闭事件 */
    CloseFunc() {
        UI_PlayMS.instance.playSound("button");
        this.node.setPosition(0, -2500);
        this.node.active = false;
        // this.node.destroy();
    }

    // start() {  }

    init() {
        this.node.width = cc.winSize.width;
        this.node.height = cc.winSize.height;

        this.node.getChildByName("ShuoMing").getChildByName("Level_").getComponent(cc.Label).string = i18nMgr._getString("goOut.capacity", [`${DMA_GoOut.instance.GoOut_DSata.get.Mounted}`, `${DMA_GoOut.instance.GoOut_DSata.get.capacity}`,]);


        if (JSON.stringify(DMA_GoOut.instance.GoOut_DSata.get.rare) == "{}")  // 稀有物品为0
        {
            this.Tittlearr[0].active = false;
            this.ContainerNode[0].active = false;
        } else {
            this.Tittlearr[0].active = true;
            this.ContainerNode[0].active = true;
            let count = 0;
            for (const key in DMA_GoOut.instance.GoOut_DSata.get.rare) {
                if (this.ContainerNode[0].children[count] == undefined || this.ContainerNode[0].children[count] == null) // 不存在
                {
                    this.ContainerNode[0].addChild(cc.instantiate(this.ContainerNode[0].children[0]));
                }

                UI_Manager.instance.loadNewReleaseOld(this.ContainerNode[0].children[count].getChildByName("icon"), `texture/goods/%s`, key, false);
                this.ContainerNode[0].children[count].getChildByName("Num_").getComponent(cc.Label).string = `x${DMA_GoOut.instance.GoOut_DSata.get.rare[key]}`;
                this.ContainerNode[0].children[count].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${key}._Name`);


                count++;
            }
        }

        if (JSON.stringify(DMA_GoOut.instance.GoOut_DSata.get.other) == "{}")  // 其他物品为0
        {
            this.Tittlearr[1].active = false;
            this.ContainerNode[1].active = false;
        } else {
            this.Tittlearr[1].active = true;
            this.ContainerNode[1].active = true;
            let count = 0;
            for (const key in DMA_GoOut.instance.GoOut_DSata.get.other) {
                if (this.ContainerNode[1].children[count] == undefined || this.ContainerNode[1].children[count] == null) // 不存在
                {
                    this.ContainerNode[1].addChild(cc.instantiate(this.ContainerNode[1].children[0]));
                }

                UI_Manager.instance.loadNewReleaseOld(this.ContainerNode[1].children[count].getChildByName("icon"), `texture/goods/%s`, key, false);
                this.ContainerNode[1].children[count].getChildByName("Num_").getComponent(cc.Label).string = `x${DMA_GoOut.instance.GoOut_DSata.get.other[key]}`;
                this.ContainerNode[1].children[count].getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`item.${key}._Name`);

                count++;
            }
        }

    }


}
