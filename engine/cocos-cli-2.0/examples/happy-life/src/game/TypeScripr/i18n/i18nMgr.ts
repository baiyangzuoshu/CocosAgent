

import * as i18nLabel from "./i18nLabel";
import * as i18nRichtext from "./i18nRichtext";
import * as i18nSprite from "./i18nSprite";

/** 多语言 模块 */
export class i18nMgr {
    private static language = "";     // 当前语言
    private static TxTData: { [key: string]: string } = {};   // 文字配置

    private static labelArr: i18nLabel.i18nLabel[] = [];        // i18nLabel 列表
    private static RichtextArr: i18nRichtext.i18nRichtext[] = [];        // i18nLabel 列表
    private static spriteArr: i18nSprite.i18nSprite[] = [];       // i18nSprite 列表

    private static checkInit() {
        if (!this.language) {
            this.setLanguage("zhj");
        }
    }

    /**
     * 设置语言
     */
    public static setLanguage(language: string) {
        if (this.language === language) {
            return;
        }
        this.language = language;
        this.reloadTxT();
        this.reloadSprite();
    }

    /**
     * 添加或移除 i18nLabel
     */
    public static _addOrDelLabel(label: i18nLabel.i18nLabel, isAdd: boolean) {
        if (isAdd) {
            this.labelArr.push(label);
        } else {
            let index = this.labelArr.indexOf(label);
            if (index !== -1) {
                this.labelArr.splice(index, 1);
            }
        }
    }

    /**
     * 添加或移除 i18nRichtext
     */
    public static _addOrDelRichtext(Richtext: i18nRichtext.i18nRichtext, isAdd: boolean) {
        if (isAdd) {
            this.RichtextArr.push(Richtext);
        } else {
            let index = this.RichtextArr.indexOf(Richtext);
            if (index !== -1) {
                this.RichtextArr.splice(index, 1);
            }
        }
    }

    /**
     * 添加或移除 i18nSprite
     */
    public static _addOrDelSprite(sprite: i18nSprite.i18nSprite, isAdd: boolean) {
        if (isAdd) {
            this.spriteArr.push(sprite);
        } else {
            let index = this.spriteArr.indexOf(sprite);
            if (index !== -1) {
                this.spriteArr.splice(index, 1);
            }
        }
    }


    /**
     * 设置文本 字符内容
     */
    // public static _getString(opt: string, params: string[] = []): string {
    //     this.checkInit();
    //     if (params.length === 0) {
    //         return this.TxTData[opt] || opt;
    //     }

    //     let str = this.TxTData[opt] || opt;

    //     for (let i = 0; i < params.length; i++) {
    //         str = str.replace("%s", params[i]);
    //     }

    //     // for (let i = 0; i < params.length; i++) {
    //     //     let reg = new RegExp("#" + i, "g")
    //     //     str = str.replace(reg, params[i]);
    //     // }

    //     return str;
    // }
    public static _getString(opt: string, params: string[] = []): string {
        this.checkInit();
        let optArr = opt.split('.');
        let len = optArr.length;
        let str = this.TxTData[optArr[0]];
        if (str == undefined) {
            return opt;
        }
        for (let index = 1; index < len; index++) {
            if (str[optArr[index]] == undefined) {
                return opt;
            }
            str = str[optArr[index]]
        }
        if (params.length === 0) {
            return str || opt;
        } else {
            for (let i = 0; i < params.length; i++) {
                str = str.replace("%s", params[i]);
            }
            return str || opt;
        }
    }

    /**
     * 设置精灵 纹理
     */
    public static _getSprite(path: string, cb: (spriteFrame: cc.SpriteFrame) => void) {
        this.checkInit();
        cc.loader.loadRes("i18n/Sprite/" + this.language + "/" + path, cc.SpriteFrame, (err, spriteFrame) => {
            if (err) {
                return cb(null);
            }
            cb(spriteFrame);
        });
    }


    /**
     * 初始化多语言配置文本
     */
    private static reloadTxT() {
        let url = "i18n/TxTString/" + this.language;
        cc.loader.loadRes(url, (err, data) => {
            if (err) {
                cc.error(err);
                this.TxTData = {};
            } else {
                this.TxTData = data.json;
            }


            for (let one of this.labelArr) {
                one._resetValue();
            }
            for (let one of this.RichtextArr) {
                one._resetValue();
            }

            // cc.log("多语言配置文本 TxTData", this.TxTData);
            // cc.log("多语言配置文本 labelArr", this.labelArr);
            // cc.log("多语言配置文本 RichtextArr", this.RichtextArr);

        });
    }

    private static reloadSprite() {
        for (let one of this.spriteArr) {
            one._resetValue();
        }
    }

}
