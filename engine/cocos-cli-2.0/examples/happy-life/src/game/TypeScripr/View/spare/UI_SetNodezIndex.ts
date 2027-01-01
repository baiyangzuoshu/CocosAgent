

const { ccclass, property } = cc._decorator;

/** 设置节点层级 */
@ccclass("UI_SetNodezIndex") export default class UI_SetNodezIndex extends cc.Component {

    @property({ visible: false })
    private nowzIndex: number = 2;

    @property()
    get zIndex_type() {
        return this.nowzIndex;
    }
    set zIndex_type(value: number) {
        this.nowzIndex = value;
        this.node.zIndex = this.zIndex_type;
    }

    onLoad() { this.node.zIndex = this.zIndex_type; }

    // start() {   }

}

