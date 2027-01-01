
enum FontType {
    "Label" = 0,
    "RichText" = 1,
}

const { ccclass, property } = cc._decorator;
/** 修改字体 */
@ccclass("Set_Font") export default class Set_Font extends cc.Component {

    @property({ visible: false })
    private nowFont_type: FontType = FontType.Label;

    @property({ type: cc.Enum(FontType), displayName: "语言类型", tooltip: "选择默认类型" })
    get Font_type() {
        return this.nowFont_type;
    }
    set Font_type(value: FontType) {
        this.nowFont_type = value;
    }

    onLoad() {
        // cc.log( FontType[this.Font_type]  )

        if (FontType[this.Font_type] === "Label") {
            let labels = this.node.getComponentsInChildren(cc.Label);
            for (let label of labels) {
                if (!label.font) {
                    // 沒有指定字型的話，才要設定系統字
                    label.useSystemFont = false;
                    label.fontFamily = null;
                    label.font = null;
                    label.font = cc.find("StartNode").getComponent("scene_Start").get_GameFont();
                }
            }
        } else if (FontType[this.Font_type] === "RichText") {
            let RichTexts = this.node.getComponentsInChildren(cc.RichText);
            for (let Rich_Text of RichTexts) {
                if (!Rich_Text.font) {
                    // 沒有指定字型的話，才要設定系統字
                    Rich_Text.useSystemFont = false;
                    Rich_Text.fontFamily = null;
                    Rich_Text.font = null;
                    Rich_Text.font = cc.find("StartNode").getComponent("scene_Start").get_GameFont();
                }
            }
        }
    }

    start() { }
}

// let url = ""
// if (GameData.language == 0) {
//     url = "font/FZYHJW"
// } else {
//     url = "font/FZYHJW"
// }
// cc.resources.load(url, cc.Font, function (err, font) {
//     Rich_Text.font = font;
//     // cc.log("Rich_Text字体加载成功" , font )
// });



// Learn TypeScript:
//  - https://docs.cocos.com/creator/manual/en/scripting/typescript.html
// Learn Attribute:
//  - https://docs.cocos.com/creator/manual/en/scripting/reference/attributes.html
// Learn life-cycle callbacks:
//  - https://docs.cocos.com/creator/manual/en/scripting/life-cycle-callbacks.html


// cc.Label.prototype._forceUpdateRenderData = function () {
//     this.setVertsDirty();
//     this._resetAssembler();
//     this._applyFontTexture();

//     let label = this;
//     cc.Global.assertCenter.readFont(path, function (err, font) {
//         if (err) {
//             cc.log(err);
//         }
//         label.font = font;
//     });
// };