


const { ccclass, property } = cc._decorator;

enum TemplateType {
    /** 普通节点 */
    NODE = 1,
    /** 预制体 */
    PREFAB = 2,
}

/** 自定义组件/UI_ScrollViewList */
@ccclass("UI_ScrollViewList") export default class UI_ScrollViewList extends cc.Component {

    /** 模板类型 */
    @property({ type: cc.Enum(TemplateType), tooltip: CC_DEV && '模板类型:  \n1. NODE 普通节点\n2. PREFAB 预制件' })
    private templateType: TemplateType = TemplateType.NODE;

    /** 模板Item（Node） */
    @property({ type: cc.Node, tooltip: CC_DEV && '模板Item', visible() { return this.templateType == TemplateType.NODE; } })
    tmpNode: cc.Node = null;

    /** 模板Item（Prefab）*/
    @property({ type: cc.Prefab, tooltip: CC_DEV && '模板Item', visible() { return this.templateType == TemplateType.PREFAB; } })
    tmpPrefab: cc.Prefab = null;

    /** 模板Item  */
    _itemTmp: any = null;

    private _scrollView: cc.ScrollView;
    get scrollView() {
        return this._scrollView;
    }

    public content: cc.Node;
    private _layout: cc.Layout;

    /** 初始化变量 */
    private _inited: boolean = false;


    /** 初始化 */
    _init() {

        if (this._inited) {
            cc.error("无需重复初始化");
            return;
        }


        this._itemTmp = cc.instantiate(this.templateType == TemplateType.PREFAB ? this.tmpPrefab : this.tmpNode);

        this._scrollView = this.node.getComponent(cc.ScrollView);
        this.content = this._scrollView.content;
        if (!this.content) {
            cc.error(this.node.name + "滚动视图 未设置内容!");
            return;
        }

        this._layout = this.content.getComponent(cc.Layout);

        this._inited = true

    }

}
