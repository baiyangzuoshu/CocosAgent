import { i18nMgr } from "./i18nMgr";
const { ccclass, property, executeInEditMode, disallowMultiple, requireComponent, menu } = cc._decorator;
/** 多语言/i18nRichtext*/
@ccclass("i18nRichtext")
@executeInEditMode
@requireComponent(cc.RichText)
@disallowMultiple
@menu("多语言/i18nRichtext")
export class i18nRichtext extends cc.Component {

    @property({ visible: false })
    private i18n_string: string = "";


    @property({ visible: false })
    private i18n_params: string[] = [];


    start() {
        i18nMgr._addOrDelRichtext(this, true);
        this._resetValue();
    }

    @property({ type: cc.String })
    get string() {
        return this.i18n_string;
    }

    set string(value: string) {
        this.i18n_string = value;

        let RichText = this.getComponent(cc.RichText);
        if (cc.isValid(RichText)) {
            RichText.string = i18nMgr._getString(this.i18n_string, this.i18n_params);
        }
    }

    @property({ type: [cc.String] })
    get params() {
        return this.i18n_params;
    }

    set params(value: string[]) {
        this.i18n_params = value;
        
        let RichText = this.getComponent(cc.RichText);
        if (cc.isValid(RichText)) {
            RichText.string = i18nMgr._getString(this.i18n_string, this.i18n_params);
        }
    }

    init(string: string, params: string[]) {
        this.i18n_string = string;
        this.i18n_params = params;

        let RichText = this.getComponent(cc.RichText);
        if (cc.isValid(RichText)) {
            RichText.string = i18nMgr._getString(this.i18n_string, this.i18n_params);
        }
    }
    
    _resetValue() {
        this.string = this.i18n_string;
    }

    onDestroy() {
        i18nMgr._addOrDelRichtext(this, false);
    }

}