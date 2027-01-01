import { UI_PlayMS } from "./View/currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 提示框 */
@ccclass("Popup") export default class Popup extends cc.Component {

    @property({ type: cc.Node, displayName: "state_", tooltip: "多种状态" })
    state_: cc.Node[] = [];

    @property({ type: cc.Node, displayName: "strTips", tooltip: "提示内容" })
    strTips: cc.Node = null;

    /** 回调函数 */
    _block: Function = null;


    /**
     * 提示框
     * @param type 0提示 1选择-无视频 2选择-视频
     * @param str  内容
     * @param block  回调函数
     */
    init(type: number, str: string, block: Function) {

        this.strTips.getComponent(cc.RichText).string = str;
        this._block = block;

        for (let i = 0; i < 3; i++) {
            if (i === type) {
                this.state_[i].active = true;
            } else {
                this.state_[i].active = false;
            }
        }
    }

    Btn_No() {
        UI_PlayMS.instance.playSound("button");
        cc.log(false);
        this._block(false, this.node)
    }

    Btn_Yes() {
        UI_PlayMS.instance.playSound("button");
        cc.log(true);
        this._block(true, this.node)
    }



    // LIFE-CYCLE CALLBACKS:
    // onLoad() { }

    // start() { }

    // update(dt) { }

    // /**节点的 active 属性从 false 变为 true 时，会激活 onEnable 回调 */
    // onEnable() { }

    // /**所在节点的 active 属性从 true 变为 false 时，会激活 onDisable 回调 */
    // onDisable() { }

    // /** 节点调用了 destroy()，则会调用 onDestroy 回调*/
    // onDestroy() { }



}