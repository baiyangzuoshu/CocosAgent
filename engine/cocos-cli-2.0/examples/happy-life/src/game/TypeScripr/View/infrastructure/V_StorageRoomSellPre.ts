import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import GameSDK from "../../Model/network/GameSDK";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 库房出售 */
@ccclass("V_StorageRoomSellPre") export default class V_StorageRoomSellPre extends cc.Component {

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

    /**输入框 */
    EditBox: cc.Node = null;
    /** 出售价格 */
    price_: cc.Node = null;

    _Block: Function = null;

    /** 物品 id */
    _itemId: string = "";


    /** 总数 */
    sum = 0;

    /** 计数 */
    count = 0;

    /** 上次 计数 */
    LastCount = 0;

    /** 单价 */
    univalence = 0;

    init(id: string, func: Function) {
        this._itemId = id;
        this._Block = func;

        this.sum = DMA_StorageRoom.instance.ViewItemNumber(id);
        this.count = Math.ceil(this.sum / 2);
        this.LastCount = this.count;
        this.univalence = GameData.instance.foodPrice[id] * GameData.instance.basePrice_CangKu;

        this.EditBox = cc.find("Canvas/UIAddNode/StorageRoomPre/SellNode/DiBan/Di/EditBox");
        this.price_ = cc.find("Canvas/UIAddNode/StorageRoomPre/SellNode/DiBan/node/Btn_Sell/Num_");

        cc.find("Canvas/UIAddNode/StorageRoomPre/SellNode/DiBan/node/Btn_SellVideo").active = VideoSwitch.instance.StorageRoomOnekeyDouble;

        UI_Manager.instance.loadNewReleaseOld(cc.find("Canvas/UIAddNode/StorageRoomPre/SellNode/DiBan/shang/Kuang/icon"), `texture/goods/${id}`, null, false);

        cc.find("Canvas/UIAddNode/StorageRoomPre/SellNode/DiBan/Tittle/TXT").getComponent(cc.Label).string = i18nMgr._getString(`item.${id}._Name`);
        cc.find("Canvas/UIAddNode/StorageRoomPre/SellNode/DiBan/shang/Kuang/describe").getComponent(cc.Label).string = i18nMgr._getString(`item.${id}._Describe`);


        cc.find("Canvas/UIAddNode/StorageRoomPre/SellNode/DiBan/shang/Kuang/Num").getComponent(cc.Label).string = `x${this.sum}`;

        this.EditBox.getComponent(cc.EditBox).string = `${this.count}`;
        this.price_.getComponent(cc.Label).string = `${FuncCommon.Funcformat_2(this.count * this.univalence)}`;


    }


    funClose() {
        UI_PlayMS.instance.playSound("button");
        this._Block(false);
    }


    /** 增加 按钮 */
    increase_Btn() {
        if (this.count < this.sum) {
            UI_PlayMS.instance.playSound("button");
            this.count++;
            this.LastCount = this.count;
            this.EditBox.getComponent(cc.EditBox).string = `${this.count}`;
            this.price_.getComponent(cc.Label).string = `${FuncCommon.Funcformat_2(this.count * this.univalence)}`;
        }
    }

    /** 减少 按钮 */
    reduce_Btn() {
        if (this.count > 1) {
            UI_PlayMS.instance.playSound("button");
            this.count--;
            this.LastCount = this.count;
            this.EditBox.getComponent(cc.EditBox).string = `${this.count}`;
            this.price_.getComponent(cc.Label).string = `${FuncCommon.Funcformat_2(this.count * this.univalence)}`;
        }
    }

    /** 输入数据 */
    inputData() {
        let string = this.EditBox.getComponent(cc.EditBox).string;
        var regu = /^[0-9]*$/;
        if (regu.test(string)) {
            this.count = Number(string);
            if (this.count >= this.sum) {
                this.count = this.sum;
            }
            if (this.count < 1) {
                this.count = 1;
            }
            this.EditBox.getComponent(cc.EditBox).string = `${this.count}`;
            this.LastCount = this.count;
        } else {
            this.EditBox.getComponent(cc.EditBox).string = `${this.LastCount}`;
            UI_Manager.instance.AddFloatLabel(i18nMgr._getString("InputNumber"));
        }
    }

    /**出售 按钮 */
    sell_Btn() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        // 总价
        let price = this.count * this.univalence;
        //修改 钞票
        GameData.instance.setGameCash(price);
        DMA_StorageRoom.instance.ModifyNum(this._itemId, 0 - this.count);

        UI_PlayMS.instance.playSound("confirm");
        UI_Manager.instance.AddFloatSprite(1, cc.find("Canvas/UIAddNode/StorageRoomPre/SellNode/DiBan/node/Btn_Sell"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, price);
        this._Block(true);
    }


    /**视频出售 按钮 */
    Video_Btn() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        let self = this;
        GameSDK.postEvent2("ads_start_position", 16);
        GameSDK.FcunVideoTsOc((Result) => {
            switch (Result) {
                case 0: // 未请求到视频
                    {
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                    }
                    break;
                case 1: // OK
                    {
                        // 总价
                        let price = self.count * self.univalence;
                        //修改 钞票
                        GameData.instance.setGameCash(price * 2);
                        DMA_StorageRoom.instance.ModifyNum(self._itemId, 0 - self.count);

                        UI_PlayMS.instance.playSound("confirm");
                        UI_Manager.instance.AddFloatSprite(1, cc.find("Canvas/UIAddNode/StorageRoomPre/SellNode/DiBan/node/Btn_SellVideo"), cc.find("Canvas/UIBtn/top/CashKuang/icon"), `texture/Home_UI1/icon_cash`, price * 2);
                        self._Block(true);
						

                        GameSDK.postEvent2("ads_finish_position", 16);

                    }
                    break;
                case 2: // 用户主动取消
                    {
                        cc.log("用户主动取消");
                    }
                    break;
            }
        })

    }

}
