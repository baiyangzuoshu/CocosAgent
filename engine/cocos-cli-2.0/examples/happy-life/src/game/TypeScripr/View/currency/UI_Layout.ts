

const { ccclass, property } = cc._decorator;

@ccclass("UI_Layout") export default class UI_Layout extends cc.Layout {

    // onLoad () {}

    // start () { }

    // 

    // /**节点的 active 属性从 false 变为 true 时，会激活 onEnable 回调 */
    // onEnable() { }

    // /**所在节点的 active 属性从 true 变为 false 时，会激活 onDisable 回调 */
    // onDisable() {}

    // /**当组件或者所在节点调用了 destroy()，则会调用 onDestroy 回调 */
    // onDestroy() {}

    /** 单行最大数量 */
    @property({ displayName: "EachLineMax", tooltip: "单行最大数量" })
    EachLineMax: number = 0;

    // onLoad() {
    //     this.node.on(cc.Node.EventType.CHILD_ADDED, this.childAdded.bind(this));
    //     this.node.on(cc.Node.EventType.CHILD_REMOVED, this.childRemoved.bind(this));
    // }

    // start() {
    //     this.init_Layout();
    // }

    // onDestroy() {
    //     this.node.off(cc.Node.EventType.CHILD_ADDED, this.childAdded.bind(this));
    //     this.node.off(cc.Node.EventType.CHILD_REMOVED, this.childRemoved.bind(this));
    // }

    // /** 添加节点 */
    // childAdded(itemNode: cc.Node) {
    //     this.init_Layout();
    // }

    // /** 删除节点 */
    // childRemoved(itemNode: cc.Node) {

    // }

    init_Layout() {

        let _Layout = this.node.getComponent(cc.Layout);
        if (!_Layout) {
            this.node.addComponent(cc.Layout);
        }
        _Layout.type = 3; // 九宫格
        _Layout.resizeMode = 1; // 缩放
        _Layout.startAxis = 0; // 0水平 1垂直
        _Layout.verticalDirection = 1; // 0下到上 1上到下
        _Layout.horizontalDirection = 0; // 0左到右 1右到左

        /** 布局类型 */
        let _type: number = _Layout.type;
        /** 缩放模式 */
        let _Mode: number = _Layout.resizeMode;
        /** 每个格子的大小 */
        let _Size: cc.Size = _Layout.cellSize;
        /** 内上边距 */
        let _Top: number = _Layout.paddingTop;
        /** 内下边距 */
        let _Bottom: number = _Layout.paddingBottom;
        /** 内左边距 */
        let _Left: number = _Layout.paddingLeft;
        /** 内右边距 */
        let _Right: number = _Layout.paddingRight;
        /** 水平间距 */
        let _X: number = _Layout.spacingX;
        /** 垂直间距 */
        let _Y: number = _Layout.spacingY;

        let len = this.node.children.length;

        /** 计数 */
        let count = 0;
        for (let index = 0; index < len; index++) {
            if (this.node.children[index] && this.node.children[index].active == true) {
                count++;
            }
        }

        if (_type == 3 && _Mode == 1) {
            if (count < this.EachLineMax) {
                this.node.width = (_Size.width * count) + _Left + _Right + ((count - 1) * _X) + 10;
                this.node.height = _Size.height + _Top + _Bottom + 10;
            } else {
                this.node.width = (_Size.width * this.EachLineMax) + _Left + _Right + ((this.EachLineMax - 1) * _X) + 10;
                this.node.height = (_Size.height * Math.ceil(count / this.EachLineMax)) + _Top + _Bottom + (Math.ceil(count / this.EachLineMax) * _Y) + 10;
            }
        }

        // cc.log("Layout单行最大数量", this.EachLineMax, "宽为", this.node.width)
    }


    update (dt) {
        this.init_Layout();
    }


}
