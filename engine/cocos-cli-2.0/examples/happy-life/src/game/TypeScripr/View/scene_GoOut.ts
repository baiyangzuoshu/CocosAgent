import { i18nMgr } from "../i18n/i18nMgr";
import { FuncCommon } from "../Model/M_Basics/CommonFun";
import { GameData } from "../Model/M_Basics/GameData";
import { VideoSwitch } from "../Model/M_Basics/VideoSwitch";
import { DMA_GoOut } from "../Model/M_instance/DMA_GoOut";
import { DMC_Achievement } from "../Model/M_instance/DMC_Achievement";
import { DMC_Task } from "../Model/M_instance/DMC_Task";
import GameSDK from "../Model/network/GameSDK";
import { UI_Events } from "./currency/UI_Events";
import { UI_Manager } from "./currency/UI_Manager";
import { UI_PlayMS } from "./currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/**  外出场景 */
@ccclass("scene_GoOut") export default class scene_GoOut extends cc.Component {

    // update (dt) {}

    /** 地图 远景 */
    @property({ type: cc.Node, displayName: "Map1", tooltip: "地图 远景" })
    Map1: cc.Node = null;

    /** 地图 近景 */
    @property({ type: cc.Node, displayName: "Map2", tooltip: "地图 近景" })
    Map2: cc.Node = null;

    /** 地图 事件 */
    @property({ type: cc.Node, displayName: "Mapevent", tooltip: "地图 事件" })
    Mapevent: cc.Node = null;

    /** 装饰 */
    @property({ type: cc.Node, displayName: "DianXianGFan", tooltip: "装饰" })
    DianXianGFan: cc.Node = null;

    /** 按钮 */
    @property({ type: cc.Node, displayName: "BottomNode", tooltip: "按钮" })
    BottomNode: cc.Node = null;

    /** 事件处理 */
    @property({ type: cc.Node, displayName: "EventFunc", tooltip: "事件处理" })
    EventFunc: cc.Node = null;

    /** Spine动画 */
    @property({ type: cc.Node, displayName: "Spine_", tooltip: "spine动画" })
    Spine_: cc.Node = null;

    /** 步数*/
    _Steps: number = 0;

    /** 速度 */
    _speed: number = 270;

    /** 事件 */
    EventType: Array<number> = [];

    /** 数据 */
    orderData: any = {};


    /** 车ID */
    CarID: number = 0;

    /** 钞票 节点 */
    _CashNode: cc.Node = null;
    /** 钻石 节点  */
    _GemNode: cc.Node = null;
    /** 库存 节点  */
    _KuNode: cc.Node = null;

    start() {
        UI_PlayMS.instance.playMusic2("background0");
        GameSDK.postEvent1("out");

        this._Steps = 0;
        this.EventType = DMA_GoOut.instance.BuildEventType();
        this.BottomNode.active = true;
        this.EventFunc.active = false;
        this.loadMap();

        GameData.instance.BackFromShopping = true;

        this._CashNode = cc.find("Canvas/top/CashKuang");
        this._GemNode = cc.find("Canvas/top/GemKuang");
        this._KuNode = cc.find("Canvas/top/KuKuang/Num");


        this.RefreshCashGem();
        this.RefreshKu();

        UI_Events.instance.onEvents("GoOutRefreshCashGem", this.RefreshCashGem, this);

        // 支线任务 进度
        DMC_Task.instance.addTaskBranchLine("goOut", 1);

        // 每日任务 进度
        DMC_Task.instance.addTaskEveryDay("goOut", 1);

        // 成就进度
        DMC_Achievement.instance.progressAddAchievement("goOut", 1);


        this.CarID = DMA_GoOut.instance.GoOut_DSata.car.indexOf(1) + 1;
        this.Spine_.getChildByName("out").getComponent(sp.Skeleton).setAnimation(0, `car_${this.CarID}_wait`, true);

    }

    /**当组件或者所在节点调用了 destroy()，则会调用 onDestroy 回调 */
    onDestroy() {
        UI_Events.instance.offEvents("GoOutRefreshCashGem", this.RefreshCashGem, this);
    }

    /** 刷新 钞票 钻石 */
    RefreshCashGem() {
        cc.log("外场景 刷新 钞票 钻石")
        this._CashNode.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(GameData.instance.MasterData.GameCash)}`;
        this._GemNode.getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(GameData.instance.MasterData.GameGem)}`;
    }

    /** 刷新 车的库存 */
    RefreshKu() {
        this._KuNode.getComponent(cc.Label).string = DMA_GoOut.instance.GoOut_DSata.get.Mounted + "/" + DMA_GoOut.instance.GoOut_DSata.get.capacity;
    }


    /** 加载地图 */
    loadMap() {
        let len = this.EventType.length;
        for (let index = 0; index < len; index++) {
            if (this.EventType[index] == 0) // 文具
            {
                UI_Manager.instance.loadNewReleaseOld(this.Mapevent.children[index].getChildByName("eventSprite"), `texture/goOut/BG/Event_icon${this.EventType[index]}`, null, false);
            }
            else if (this.EventType[index] == 1)  // 食品
            {
                UI_Manager.instance.loadNewReleaseOld(this.Mapevent.children[index].getChildByName("eventSprite"), `texture/goOut/BG/Event_icon${this.EventType[index]}`, null, false);
            }
            else if (this.EventType[index] == 2)  // 生活
            {
                UI_Manager.instance.loadNewReleaseOld(this.Mapevent.children[index].getChildByName("eventSprite"), `texture/goOut/BG/Event_icon${this.EventType[index]}`, null, false);
            }
            else if (this.EventType[index] == 3)  // 稀有
            {
                UI_Manager.instance.loadNewReleaseOld(this.Mapevent.children[index].getChildByName("eventSprite"), `texture/goOut/BG/Event_icon${FuncCommon.GetRandNum(5, 8)}`, null, false);
                let Item = new cc.Node();
                Item.addComponent(cc.Sprite);
                UI_Manager.instance.loadNewReleaseOld(Item, `texture/goOut/BG/npc_3`, null, false);
                this.Mapevent.children[index].addChild(Item);
                Item.anchorY = 0;
                Item.setPosition(FuncCommon.GetRandNum(-300, 300), -90);
            }
            else if (this.EventType[index] == 4)  // 卖出
            {
                UI_Manager.instance.loadNewReleaseOld(this.Mapevent.children[index].getChildByName("eventSprite"), `texture/goOut/BG/Event_icon${FuncCommon.GetRandNum(5, 8)}`, null, false);
                let Id = FuncCommon.GetRandNum(0, 3);
                let Item = new cc.Node();
                Item.addComponent(cc.Sprite);
                UI_Manager.instance.loadNewReleaseOld(Item, `texture/goOut/BG/npc_4_%s`, Id, false);
                this.Mapevent.children[index].addChild(Item);
                Item.anchorY = 0;
                Item.setPosition(FuncCommon.GetRandNum(-300, 300), -90);
                this.Mapevent.children[index]["Id"] = Id;
            }
            else // 无
            {
                UI_Manager.instance.loadNewReleaseOld(this.Mapevent.children[index].getChildByName("eventSprite"), `texture/goOut/BG/Event_icon${FuncCommon.GetRandNum(5, 8)}`, null, false);
            }
        }
    }

    /** 库存事件 */
    FuncStock() {
        UI_PlayMS.instance.playSound("button");
        let Pre = cc.find("Canvas/addNode/goOutStockPre");
        if (Pre == undefined || Pre == null) // 不存在
        {
            UI_Manager.instance.loading("Prefab/goOut/goOutStockPre", cc.Prefab, function (Pre) {
                let item: any = cc.instantiate(Pre);
                // 添加到父节点
                cc.find("Canvas/addNode").addChild(item);  /**item.parent = parent; */
                item.setPosition(0, 0);
                item.active = true;
                item.getComponent("V_goOutStockPre").init();
            })
        } else {
            Pre.setPosition(0, 0);
            Pre.active = true;
            Pre.getComponent("V_goOutStockPre").init();
        }


    }

    /** 回家事件 */
    FuncGoHome() {
        UI_PlayMS.instance.playSound("button");
        DMA_GoOut.instance.RefreshSellGoods(0);
        cc.director.loadScene('scene_Game');
    }

    /** 逛街事件 */
    FuncShopping() {
        UI_PlayMS.instance.playSound("button");
        this.BottomNode.active = false;
        this.QianJin_FUN();
    }


    /** 前进事件 */
    QianJin_FUN() {
        this._Steps++;
        let time = 1080 / this._speed;


        this.Spine_.getChildByName("out").getComponent(sp.Skeleton).setAnimation(0, `car_${this.CarID}_walk`, true);

        /** 远景 */
        cc.tween(this.Map1)
            .to(time, { position: cc.v3(this.Map1.x - 540, 0) })
            .start();

        /** 近景 */
        cc.tween(this.Map2)
            .to(time, { position: cc.v3(this.Map2.x - 1080, 0) })
            .call(() => {

                if (this._Steps == 13) // 结束
                {
                    cc.log("结束", this._Steps);
                    DMA_GoOut.instance.RefreshSellGoods(0);
                    cc.director.loadScene('scene_Game');
                }
                else // 未结束
                {
                    if (this.EventType[this._Steps] == -1) // 无事件
                    {
                        cc.log("无事件 位置 =>" + this._Steps + "   事件类型 =>" + this.EventType[this._Steps]);
                        this.QianJin_FUN();
                    }
                    else // 有事件处理
                    {
                        cc.log("有事件处理 位置 =>" + this._Steps + "   事件类型 =>" + this.EventType[this._Steps]);

                        this.Spine_.getChildByName("out").getComponent(sp.Skeleton).setAnimation(0, `car_${this.CarID}_wait`, true);
                        this.EventHandling();
                    }
                }

            })
            .start();
    }

    /** 处理事件 */
    EventHandling() {
        this.EventFunc.active = true;
        let Type = this.EventType[this._Steps];
        this.orderData = DMA_GoOut.instance.createGoOutBuyGoods(Type);



        if (Type == 4)  // 4出售
        {
            let Id = this.Mapevent.children[this._Steps]["Id"];

            UI_Manager.instance.loadNewReleaseOld(this.EventFunc.getChildByName("icon"), `texture/goOut/BG/icon_npc_4_%s`, Id, false);
            this.EventFunc.getChildByName("BtnNode").getChildByName("BtnDouble").active = VideoSwitch.instance.goOutDoubleSell;
            this.EventFunc.getChildByName("refreshBtn").active = false;

            this.EventFunc.getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`goOut.NpcName4_${Id}`);
        }
        else if (Type == 3) // 3稀有
        {
            UI_Manager.instance.loadNewReleaseOld(this.EventFunc.getChildByName("icon"), `texture/goOut/BG/icon_npc_%s`, Type, false);
            this.EventFunc.getChildByName("BtnNode").getChildByName("BtnDouble").active = false;
            this.EventFunc.getChildByName("refreshBtn").active = false;

            this.EventFunc.getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`goOut.NpcName3`);

        }
        else  //  0文具 1食品 2生活 
        {
            UI_Manager.instance.loadNewReleaseOld(this.EventFunc.getChildByName("icon"), `texture/goOut/BG/icon_npc_%s`, Type, false);
            this.EventFunc.getChildByName("BtnNode").getChildByName("BtnDouble").active = false;
            this.EventFunc.getChildByName("refreshBtn").active = VideoSwitch.instance.goOutRefreshOrder;

            this.EventFunc.getChildByName("Name_").getComponent(cc.Label).string = i18nMgr._getString(`goOut.NpcName${Type}`);
        }

        let len = this.orderData.data.length;
        for (let index = 0; index < 4; index++) {
            if (index < len) {
                this.EventFunc.getChildByName("GoodNode").children[index].active = true;
                for (const key in this.orderData.data[index]) {
                    UI_Manager.instance.loadNewReleaseOld(this.EventFunc.getChildByName("GoodNode").children[index].getChildByName("icon"), `texture/goods/%s`, key, false);
                    this.EventFunc.getChildByName("GoodNode").children[index].getChildByName("Num").getComponent(cc.Label).string = `x${this.orderData.data[index][key]}`;
                    this.EventFunc.getChildByName("GoodNode").children[index].getChildByName("Name").getComponent(cc.Label).string = i18nMgr._getString(`item.${key}._Name`);
                }
            } else {
                this.EventFunc.getChildByName("GoodNode").children[index].active = false;
            }
        }

        this.EventFunc.getChildByName("describe").getComponent(cc.Label).string = i18nMgr._getString(`goOut.WenAn${Type}`);

        this.EventFunc.getChildByName("BtnNode").getChildByName("BtnGouMai").getChildByName("cash").getComponent(cc.Label).string = FuncCommon.Funcformat_0(this.orderData.profit);

        // cc.log(this.orderData);

        GameSDK.postEvent2("out_event", Type);

    }


    /** 交易 */
    Func_transaction() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        let Type = this.EventType[this._Steps];

        switch (DMA_GoOut.instance.SaleOrPurchase(this.orderData, Type, 1)) {
            case 0: // OK
                {
                    this.BottomNode.active = true;
                    this.EventFunc.active = false;
                    this.RefreshKu();
                }
                break;
            case 1: // 容量不足
                {
                    UI_Manager.instance.AddFloatLabel("容量不足");
                }
                break;
            case 2: //  物品数量不足 交易失败
                {
                    UI_Manager.instance.AddFloatLabel("物品数量不足 交易失败");
                }
                break;
            case 3: // 钞票不足
                {
                    UI_Manager.instance.AddFloatLabel("钞票不足,交易失败");
                }
                break;
        }
    }

    /** 双倍交易 */
    Func_DoubleTransaction() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        let self = this;
        GameSDK.postEvent2("ads_start_position", 29);
        GameSDK.FcunVideoTsOc((Result) => {
            switch (Result) {
                case 0: // 未请求到视频
                    {
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                    }
                    break;
                case 1: // OK
                    {
                        let Type = self.EventType[self._Steps];
                        switch (DMA_GoOut.instance.SaleOrPurchase(self.orderData, Type, 2)) {
                            case 0: // OK
                                {
                                    self.BottomNode.active = true;
                                    self.EventFunc.active = false;
                                    this.RefreshKu();
                                    GameSDK.postEvent2("ads_finish_position", 29);
                                }
                                break;
                            case 1: // 容量不足
                                {
                                    UI_Manager.instance.AddFloatLabel("容量不足");
                                }
                                break;
                            case 2: //  物品数量不足 交易失败
                                {
                                    UI_Manager.instance.AddFloatLabel("物品数量不足 交易失败");
                                }
                                break;
                            case 3: // 钞票不足
                                {
                                    UI_Manager.instance.AddFloatLabel("钞票不足,交易失败");
                                }
                                break;
                        }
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

    /** 离开 */
    Func_Leave() {

        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        this.BottomNode.active = true;
        this.EventFunc.active = false;
    }

    /** 刷新 */
    Func_refresh() {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");

        let self = this;
        GameSDK.postEvent2("ads_start_position", 28);
        GameSDK.FcunVideoTsOc((Result) => {
            switch (Result) {
                case 0: // 未请求到视频
                    {
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));

                    }
                    break;
                case 1: // OK
                    {
                        self.EventHandling();
                        GameSDK.postEvent2("ads_finish_position", 28);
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
