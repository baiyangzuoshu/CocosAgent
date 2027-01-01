import { i18nMgr } from "../../i18n/i18nMgr";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { DMB_Flowers } from "../../Model/M_instance/DMB_Flowers";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_ObjectPool } from "../currency/UI_ObjectPool";
import { UI_PlayMS } from "../currency/UI_PlayMS";
import V_flowers_seed from "./V_flowers_seed";
const { ccclass, property } = cc._decorator;
/** 花园  */
@ccclass("V_flowers") export default class V_flowers extends UI_ctrl {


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

    @property({ type: V_flowers_seed, displayName: "seedList", tooltip: "种子列表" })
    seedList: V_flowers_seed = null;

    /** 包围盒 */
    BoundingBox: Array<cc.Rect> = [];

    /** 上次触摸位置 */
    LastPos: number = -1;

    /** 下落动画精灵 */
    dropSprite: cc.Node[] = [];

    /** 收获对象 */
    cropsArr: {
        [propertys: string]: number,
    } = {};

    /** 是存在道具 */
    isProp: boolean = false;


    start() {
        this.seedList.node.active = false;
        this.initFirst();
    }

    /** 首次 */
    initFirst() {
        this.InitUI();

        this.add_button_Listen(this.node, this, this.FuncSTART, 0);
        this.add_button_Listen(this.node, this, this.FuncMOVE, 1);
        this.add_button_Listen(this.node, this, this.FuncEND, 2);
        this.add_button_Listen(this.node, this, this.FuncEND, 3);

        UI_Events.instance.onEvents("V_flowers_InitUI", this.InitUI, this);
        UI_Events.instance.onEvents("V_flowers_playAnimation", this.playAnimation, this);
        UI_Events.instance.onEvents("V_flowers_cropsPlanting", this.cropsPlanting, this);
    }

    onDisable() {
        this.remove_button_Listen();
        this.IsItSmall = true;

        UI_Events.instance.offEvents("V_flowers_InitUI", this.InitUI, this);
        UI_Events.instance.offEvents("V_flowers_playAnimation", this.playAnimation, this);
        UI_Events.instance.offEvents("V_flowers_cropsPlanting", this.cropsPlanting, this);
    }

    /** 刷新状态 */
    RefreshStatus() {
        let len = DMB_Flowers.instance.Flowers_data.data.length;
        for (let i = 0; i < len; i++) {
            if (DMB_Flowers.instance.Flowers_data.data[i].state == 1)  // 生长中
            {
                if (DMB_Flowers.instance.Flowers_data.data[i].endTime > GameData.instance.TimeServer) {
                    // cc.log(`花园${i + 1} 将在 ${Math.ceil((DMB_Flowers.instance.Flowers_data.data[i].endTime - GameData.instance.TimeServer)) / 1000} 秒后成熟`);
                } else {
                    cc.log(`花园${i + 1} 成熟了`);
                    DMB_Flowers.instance.acelerarFlowers(i, 1);
                    this.playAnimation(i);
                }
            }
        }
    }

    /** 初始化 */
    InitUI() {

        let len0 = DMB_Flowers.instance.Flowers_data.data.length;
        let len1 = this.node.children.length;
        for (let i = 0; i < len1; i++) {
            if (i < len0)   // 已购买
            {
                // if (DMB_Flowers.instance.Flowers_data.data[i].state != 1)  // 生长中
                // {
                this.playAnimation(i);
                // }
                this.node.children[i].getChildByName("Suo").active = false;
            }
            else if (i == len0) // 即将购买
            {
                this.node.children[i].getChildByName("Suo").active = true;
                this.node.children[i].getChildByName("Suo").getChildByName("GouMai").active = true;
            }
            else if (i > len0)  // 未购买
            {
                this.node.children[i].getChildByName("Suo").active = true;
                this.node.children[i].getChildByName("Suo").getChildByName("GouMai").active = false;
            }
        }
    }

    /** 播放动画
     * @param index 位置ID
     */
    playAnimation(index) {
        let itemId: string = DMB_Flowers.instance.Flowers_data.data[index].itemId;
        let state: number = DMB_Flowers.instance.Flowers_data.data[index].state;
        let _this = this;
        if (state == 0)  // 未种植
        {
            if (this.node.children[index].getChildByName("SpineFlowers"))  // 存在
            {
                UI_ObjectPool.instance.Killed_CS_Enemy("SpineFlowers", this.node.children[index].getChildByName("SpineFlowers"));
            }

        }
        else  // 已种植
        {
            if (this.node.children[index].getChildByName("SpineFlowers") == undefined || this.node.children[index].getChildByName("SpineFlowers") == null)  // 不存在
            {
                UI_ObjectPool.instance.create_CS_Enemy("SpineFlowers", (enemy) => {

                    if (_this.node.children[index].getChildByName("SpineFlowers") == undefined || _this.node.children[index].getChildByName("SpineFlowers") == null)  // 不存在
                    {
                        _this.node.children[index].addChild(enemy);
                    }

                    if (state == 1) // 生长中
                    {
                        _this.node.children[index].getChildByName("SpineFlowers").getChildByName("Spine").y = -20;
                        _this.node.children[index].getChildByName("SpineFlowers").getChildByName("Spine").getComponent('sp.Skeleton').setAnimation(0, `${itemId}_C`, true);
                    }
                    else if (state == 2) // 成熟未收获
                    {
                        _this.node.children[index].getChildByName("SpineFlowers").getChildByName("Spine").y = -35;
                        _this.node.children[index].getChildByName("SpineFlowers").getChildByName("Spine").getComponent('sp.Skeleton').setAnimation(0, `${itemId}`, true);
                    }
                })
            }
            else  // 存在
            {
                if (state == 1) // 生长中
                {
                    this.node.children[index].getChildByName("SpineFlowers").getChildByName("Spine").y = -20;
                    this.node.children[index].getChildByName("SpineFlowers").getChildByName("Spine").getComponent('sp.Skeleton').setAnimation(0, `${itemId}_C`, true);
                }
                else if (state == 2) // 成熟未收获
                {
                    this.node.children[index].getChildByName("SpineFlowers").getChildByName("Spine").y = -35;
                    this.node.children[index].getChildByName("SpineFlowers").getChildByName("Spine").getComponent('sp.Skeleton').setAnimation(0, `${itemId}`, true);
                }

            }
        }
    }


    /** 触摸到屏幕时 */
    FuncSTART(e) {

        this.cropsArr = {};
        this.isProp = false;
        this.LastPos = -1;

        /** 已购买数量 */
        let len0 = DMB_Flowers.instance.Flowers_data.data.length;
        /** 所有预制数量 */
        let len1 = this.node.children.length;

        for (let index = 0; index < len1; index++) {
            this.BoundingBox[index] = this.node.children[index].getChildByName("Btn").getBoundingBoxToWorld(); // 返回节点在世界坐标系下的对齐轴向的包围盒
        }

        /** 获取当前点的世界坐标 */
        let pos = cc.find("Canvas").parent.convertToWorldSpaceAR(e.getLocation());

        for (let index = 0; index < len1; index++) {
            // 判断当前点所在的包围盒内
            if (this.BoundingBox[index].contains(pos) && this.LastPos !== index) {
                this.LastPos = index;
                if (index < len0)   // 已购买
                {
                    switch (DMB_Flowers.instance.Flowers_data.data[index].state) {
                        case 0: // 打开种植界面
                            {
                                UI_PlayMS.instance.playSound("button");
                                this.seedList.node.setPosition(0, 0);
                                this.seedList.node.active = true;
                                this.seedList.getComponent("V_flowers_seed").init();
                            }
                            break;
                        case 1: // 打开加速
                            {
                                UI_PlayMS.instance.playSound("button");

                                let WorldPos = this.node.children[index].parent.convertToWorldSpaceAR(this.node.children[index].getPosition());
                                // 坐标装换    世界 转 局部 坐标
                                let Pos = cc.find("Canvas/UIAddNode").parent.convertToNodeSpaceAR(WorldPos);
                                let JiaSouNode = cc.find("Canvas/UIAddNode/FeedFastMature");
                                JiaSouNode.setPosition(Pos);
                                JiaSouNode.active = true;
                                JiaSouNode.getComponent("V_FeedFastMature").init(DMB_Flowers.instance.Flowers_data.data[index], function () {
                                    switch (DMB_Flowers.instance.acelerarFlowers(index, 0)) {
                                        case 0: // OK
                                            {
                                                UI_Events.instance.emitEvents("V_flowers_playAnimation", index);
                                            }
                                            break;
                                        case 1: // 宝石不足
                                            {
                                                UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Gem_isUp"), function (JG) {
                                                    if (JG == true) {
                                                        UI_Events.instance.emitEvents("openRecharge_Gem");
                                                    }
                                                })
                                            }
                                            break;
                                    }
                                })
                            }
                            break;
                        case 2: // 直接收获
                            {
                                this.cropsColheita(index);
                            }
                            break;
                    }
                }
                else if (index == len0) // 即将购买
                {
                    UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "BuildPurchasePre", MainType: 2, Subtype: index });
                }
                else if (index > len0)  // 未购买
                {
                    cc.log(index, "未购买");
                }

            }
        }
    }

    /** 屏幕上移动 */
    FuncMOVE(e) {
        /** 获取当前点的世界坐标 */
        let pos = cc.find("Canvas").parent.convertToWorldSpaceAR(e.getLocation());
        let len = DMB_Flowers.instance.Flowers_data.data.length;
        for (let index = 0; index < len; index++) {
            // 判断当前点所在的包围盒内
            if (this.BoundingBox[index].contains(pos) && this.LastPos !== index) {
                this.LastPos = index;
                if (DMB_Flowers.instance.Flowers_data.data[index].state == 2) {
                    this.cropsColheita(index);
                }
            }
        }
    }

    /** 离开屏幕 */
    FuncEND(e) {
        if (!this.isProp && VideoSwitch.instance.flowersDouble && JSON.stringify(this.cropsArr) != "{}") {
            // 打开双倍界面
            UI_Events.instance.emitEvents("OpenDoubleHarvest", { Type: 2, data: this.cropsArr });
        }
    }

    /** 种植农作物 */
    cropsPlanting(data: { index: number, itemId: string }) {

        if (this.dropSprite[data.index] != null) {
            return;
        }
        let _this = this;
        this.dropSprite[data.index] = new cc.Node;
        this.dropSprite[data.index].addComponent(cc.Sprite);
        UI_Manager.instance.loadNewReleaseOld(this.dropSprite[data.index], "texture/goods/AZhongZi_Hua", null, false);
        this.dropSprite[data.index].anchorX = 0.5;
        this.dropSprite[data.index].anchorY = 0.5;
        this.dropSprite[data.index].scale = 0.5;
        this.dropSprite[data.index].opacity = 255;
        this.dropSprite[data.index].setPosition(0, 60);
        this.node.children[data.index].addChild(this.dropSprite[data.index]);
        cc.tween(_this.dropSprite[data.index])
            .delay(0.1)
            .to(0.5, { position: cc.v3(0, 0), scale: 0.3 }, { easing: "sineInOut" })  //  circOut  elasticOut sineInOut
            .call(() => {
                _this.dropSprite[data.index].destroy();
                _this.dropSprite[data.index] = null;
                DMB_Flowers.instance.plantFlowers(data.index, data.itemId);
                _this.playAnimation(data.index);
            })
            .start();
    }

    /** 收获 */
    cropsColheita(index: number) {

        let itemId: string = DMB_Flowers.instance.Flowers_data.data[index].itemId;
        let itemNum: number = DMB_Flowers.instance.Flowers_data.data[index].itemNum;

        if (itemNum > 1)  // 道具有效
        {
            this.isProp = true;
        }

        switch (DMB_Flowers.instance.colheitaFlowers(index)) {
            case 0: // OK
                {
                    if (this.cropsArr.hasOwnProperty(itemId) == true) {
                        this.cropsArr[itemId] += itemNum;
                    } else {
                        this.cropsArr[itemId] = itemNum;
                    }
                    this.playAnimation(index);

                    UI_PlayMS.instance.playSound("confirm");
                    UI_Manager.instance.AddFloatSprite(0.5, this.node.children[index], cc.find("Canvas/UIMap/CangKu/Btn"), `texture/goods/${itemId}`, itemNum,);
                }
                break;
            case 1: // 仓库容量不足
                {
                    UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Public_CKRLBU1"));

                    // UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Public_CKRLBU2"), (result: boolean) => {
                    //     if (result) {
                    //         UI_Events.instance.emitEvents("OpenStorageRoom");
                    //     }
                    // });
                }
                break;
        }

    }
}
