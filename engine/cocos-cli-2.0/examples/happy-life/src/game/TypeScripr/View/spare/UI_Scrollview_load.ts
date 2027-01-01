
const { ccclass, property } = cc._decorator;
/** 滚动列表高级使用 动态加载数据 */
@ccclass("UI_Scrollview_load") export default class UI_Scrollview_load extends cc.Component {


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


    /** 预制件 */
    @property({ type: cc.Prefab, displayName: "item_prefab", tooltip: "预制件" })
    item_prefab: cc.Prefab = null;

    /** 添加节点 */
    @property({ type: cc.ScrollView, displayName: "scroll_view", tooltip: "添加节点" })
    scroll_view: cc.ScrollView = null;

    /** 每页个数 */
    @property({ displayName: "PAGE_NUM", tooltip: "每页个数" })
    PAGE_NUM: number = 5;

    /** 每一项的高度 */
    OPT_HEIGHT: number = 0;

    /** 选择项目集 */
    opt_item_set: Array<any> = [];

    /** 开始索引 */
    start_index: number = 0;

    /** 开始y坐标 */
    start_y: number = 0;

    value_set: Array<any> = [];

    onLoad(): void {

        for (var i = 1; i <= 100; i++) {
            this.value_set.push(i);
        }


        this.opt_item_set = [];
        for (var i = 0; i < this.PAGE_NUM * 3; i++) {
            var item = cc.instantiate(this.item_prefab);
            this.scroll_view.content.addChild(item);
            this.opt_item_set.push(item);
        }


        this.OPT_HEIGHT = this.scroll_view.content.children[0].height;

        //监听
        this.scroll_view.node.on("scroll-end", this.on_scroll_ended.bind(this), this);


    }


    start() {

        //记录开始位置
        this.start_y = this.scroll_view.content.y;

        //当前24个item加载的 100项数据里面的起始数据记录的索引
        this.start_index = 0;

        this.load_record(this.start_index);
    }

    /** 从这个索引开始，加载数据记录到滚动列表里面的选项  */
    load_record(start_index) {

        this.start_index = start_index;

        for (var i = 0; i < this.PAGE_NUM * 3; i++) {
            this.opt_item_set[i].getChildByName("src").getComponent(cc.Label).string = this.value_set[start_index + i];
        }

    }

    //滚动结束监听回调
    on_scroll_ended() {
        this.scrollview_load_record();
        this.scroll_view.elastic = true;   //回弹效果
    }

    scrollview_load_record() {
        //向下加载
        if (this.start_index + this.PAGE_NUM * 3 < this.value_set.length && this.scroll_view.content.y >= this.start_y + this.PAGE_NUM * 2 * this.OPT_HEIGHT) {

            //等待这个自动滚动结束以后再做自动加载
            if (this.scroll_view.isAutoScrolling()) {
                this.scroll_view.elastic = false;   //关闭回弹效果
                return;
            }

            var down_loaded = this.PAGE_NUM;
            this.start_index += down_loaded;

            if (this.start_index + this.PAGE_NUM * 3 > this.value_set.length) {
                var out_len = this.start_index + this.PAGE_NUM * 3 - this.value_set.length;
                down_loaded -= (out_len);
                this.start_index -= (out_len);
            }

            this.load_record(this.start_index);

            this.scroll_view.content.y -= (down_loaded * this.OPT_HEIGHT);
            return;
        }

        //向上加载
        if (this.start_index > 0 && this.scroll_view.content.y <= this.start_y) {

            //等待这个自动滚动结束以后再做自动加载
            if (this.scroll_view.isAutoScrolling()) {
                this.scroll_view.elastic = false;   //关闭回弹效果
                return;
            }


            var up_loaded = this.PAGE_NUM;
            this.start_index -= up_loaded;

            if (this.start_index < 0) {
                up_loaded += (this.start_index);
                this.start_index = 0;
            }

            this.load_record(this.start_index);

            this.scroll_view.content.y += (up_loaded * this.OPT_HEIGHT);
            return;
        }
    }

    update(dt) {
        //动态加载,
        this.scrollview_load_record();
    }
}
