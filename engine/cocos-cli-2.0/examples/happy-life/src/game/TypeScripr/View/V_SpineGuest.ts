import { i18nMgr } from "../i18n/i18nMgr";
import { FuncCommon } from "../Model/M_Basics/CommonFun";
import { RoomConfig } from "../Model/M_config/RoomConfig";
import { DMA_Canteen } from "../Model/M_instance/DMA_Canteen";
import { DMA_MessHallStation } from "../Model/M_instance/DMA_MessHallStation";
import { UI_Events } from "./currency/UI_Events";
import { UI_Manager } from "./currency/UI_Manager";
import { UI_ObjectPool } from "./currency/UI_ObjectPool";

const { ccclass, property } = cc._decorator;
/** 客人动画 */
@ccclass("V_SpineGuest") export default class V_SpineGuest extends cc.Component {


    /** Spine动画 */
    @property({ type: sp.Skeleton, displayName: "Spine_", tooltip: "spine动画" })
    Spine_: sp.Skeleton = null;


    @property({ type: cc.Node, displayName: "Jiao_", tooltip: "" })
    Jiao_: cc.Node = null;

    @property({ type: cc.Node, displayName: "TXT_", tooltip: "" })
    TXT_: cc.Node = null;


    @property({ type: cc.Node, displayName: "food_", tooltip: "" })
    food_: cc.Node = null;


    @property({ type: cc.Node, displayName: "icon_", tooltip: "" })
    icon_: cc.Node[] = [];


    // LIFE-CYCLE CALLBACKS:

    // onLoad () {}

    // start() { }


    /** 小卖部位置坐标 */
    XiaoMaiBuPos = [
        // cc.v3(-500, -890), cc.v3(-450, -890), cc.v3(-400, -890), cc.v3(-350, -890), cc.v3(-300, -890), cc.v3(-250, -890),
        // cc.v3(-475, -910), cc.v3(-425, -910), cc.v3(-375, -910), cc.v3(-325, -910), cc.v3(-275, -910),
        // cc.v3(-500, -930), cc.v3(-450, -930), cc.v3(-400, -930), cc.v3(-350, -930), cc.v3(-300, -930), cc.v3(-250, -930),

        cc.v3(-500, -870), cc.v3(-300, -870),
        cc.v3(-450, -910), cc.v3(-250, -910),
        cc.v3(-500, -950), cc.v3(-300, -950),
    ]


    /** 食堂位置坐标 */
    ShiTanBuPos: Array<Array<any>> = [

        [cc.v3(0, -890), cc.v3(0, -430), cc.v3(105, -430), "Canvas/UIMap/CanZhuo/children0/Yi_Left", cc.v3(15, 55), -1],
        [cc.v3(0, -890), cc.v3(0, -430), cc.v3(105, -430), "Canvas/UIMap/CanZhuo/children0/Yi_Left", cc.v3(15, 5), -1],
        [cc.v3(0, -890), cc.v3(0, -430), cc.v3(105, -430), "Canvas/UIMap/CanZhuo/children0/Yi_Left", cc.v3(15, -45), -1],
        [cc.v3(0, -890), cc.v3(0, -430), cc.v3(300, -430), "Canvas/UIMap/CanZhuo/children0/Yi_Right", cc.v3(-15, 55), 1],
        [cc.v3(0, -890), cc.v3(0, -430), cc.v3(300, -430), "Canvas/UIMap/CanZhuo/children0/Yi_Right", cc.v3(-15, -5), 1],
        [cc.v3(0, -890), cc.v3(0, -430), cc.v3(300, -430), "Canvas/UIMap/CanZhuo/children0/Yi_Right", cc.v3(-15, -45), 1],


        [cc.v3(0, -890), cc.v3(0, -675), cc.v3(105, -675), "Canvas/UIMap/CanZhuo/children1/Yi_Left", cc.v3(15, 55), -1],
        [cc.v3(0, -890), cc.v3(0, -675), cc.v3(105, -675), "Canvas/UIMap/CanZhuo/children1/Yi_Left", cc.v3(15, 5), -1],
        [cc.v3(0, -890), cc.v3(0, -675), cc.v3(105, -675), "Canvas/UIMap/CanZhuo/children1/Yi_Left", cc.v3(15, -45), -1],
        [cc.v3(0, -890), cc.v3(0, -675), cc.v3(300, -675), "Canvas/UIMap/CanZhuo/children1/Yi_Right", cc.v3(-15, 55), 1],
        [cc.v3(0, -890), cc.v3(0, -675), cc.v3(300, -675), "Canvas/UIMap/CanZhuo/children1/Yi_Right", cc.v3(-15, 5), 1],
        [cc.v3(0, -890), cc.v3(0, -675), cc.v3(300, -675), "Canvas/UIMap/CanZhuo/children1/Yi_Right", cc.v3(-15, -45), 1],

    ]

    /** 其他位置 */
    otherPos: Array<Array<any>> = [
        [cc.v3(0, -890), cc.v3(0, 580), cc.v3(-100, 580), 1],
        [cc.v3(0, -890), cc.v3(0, 580), cc.v3(-300, 580), 1],
        [cc.v3(0, -890), cc.v3(0, 580), cc.v3(-200, 580), 1],

        [cc.v3(0, -890), cc.v3(0, 580), cc.v3(100, 580), -1],
        [cc.v3(0, -890), cc.v3(0, 580), cc.v3(300, 580), -1],
        [cc.v3(0, -890), cc.v3(0, 580), cc.v3(200, 580), -1],

        [cc.v3(0, -890), cc.v3(0, 310), cc.v3(240, 310), -1],
        // [cc.v3(0, -890), cc.v3(0, -130), cc.v3(-150, -130), 1],
    ]


    /** 类型 -1其他  0小卖部 1食堂  2混合(小卖部->食堂)*/
    type: number = 0;

    /** 预制速度 */
    seepArr = [50, 60, 70, 80, 90,];
    /** 实际移动速度 */
    speed: number = 0;


    startPos = cc.v3(230, -980);

    endPos = cc.v3(1500, -890);

    update(dt) {
        this.node.zIndex = (800 - this.node.y);
    }


    init(main_Id: number, son_Id: number, Block_: Function) {

        this.Jiao_.active = false;
        this.food_.active = false;

        this.speed = this.seepArr[FuncCommon.random(0, 4)];
        let self = this;
        let SkeletonId = FuncCommon.GetRandNum(0, 19);

        this.node.setPosition(150, -955);
        UI_Manager.instance.loading(`spine/KeRen/kr_${SkeletonId}`, sp.SkeletonData, function (skeletonData) {
            self.Spine_.skeletonData = skeletonData;
            if (main_Id == -1 || son_Id == -1) // 直接离开
            {
                self.Spine_.setAnimation(0, `c_walk`, true);
                self.node.getChildByName("Spine").scaleX = -1;

                let end0 = cc.v3(240, -890);
                let time1 = self.startPos.sub(end0).mag() / self.speed;
                let time2 = end0.sub(self.endPos).mag() / self.speed;
                cc.tween(self.node)
                    .to(time1, { position: end0 })
                    .to(time2, { position: self.endPos })
                    .call(() => {
                        UI_ObjectPool.instance.Killed_CS_Enemy("SpineGuest", self.node);
                    })
                    .start();
            }
            else if (main_Id == 0) // 去购物
            {
                /** 小卖部 订单 */
                let Data = null;

                self.Spine_.setAnimation(0, `c_walk`, true);
                self.node.getChildByName("Spine").scaleX = 1;

                let time1 = self.XiaoMaiBuPos[son_Id].sub(self.startPos).mag() / self.speed;
                let time2 = self.XiaoMaiBuPos[son_Id].sub(self.endPos).mag() / self.speed;


                /** 进来*/
                let Func_enter = function () {
                    cc.Tween.stopAllByTarget(self.node);
                    cc.tween(self.node)
                        .to(time1, { position: self.XiaoMaiBuPos[son_Id] })
                        .call(() => {
                            self.Spine_.setAnimation(0, `b_wait`, true);

                            self.Jiao_.active = true;
                            self.Jiao_.y = 120;
                            self.TXT_.getComponent(cc.Label).string = i18nMgr._getString(`secretary.lookAround`);
                        })
                        .delay(5)   // 开始回
                        .call(() => {

                            Data = DMA_Canteen.instance.OrderEstablish(SkeletonId);
                            UI_Events.instance.emitEvents("V_CanteenPre_RefreshUI_goods");
                            UI_Events.instance.emitEvents("V_CanteenPre_RefreshUI_Level");

                            if (Data.code == 1)  //买到物品 稍后离开
                            {
                                self.Jiao_.active = false;
                                self.food_.active = true;
                                for (let index = 0; index < 4; index++) {
                                    if (index < Data.id.length) {
                                        self.icon_[index].active = true;
                                        UI_Manager.instance.loadNewReleaseOld(self.icon_[index], `texture/goods/${Data.id[index]}`, null, false);
                                    } else {
                                        self.icon_[index].active = false;
                                    }
                                }

                                // 离开
                                self.scheduleOnce(function () {
                                    self.food_.active = false;
                                    self.Jiao_.active = true;
                                    self.TXT_.getComponent(cc.Label).string = i18nMgr._getString(`secretary.guest_2.${FuncCommon.random(1, 10)}`);
                                    Func_leave();
                                }, 3);
                            }
                            else   // 未买到物品 直接离开
                            {

                                self.TXT_.getComponent(cc.Label).string = i18nMgr._getString(`secretary.guest_1.${FuncCommon.random(1, 10)}`);
                                Func_leave();
                            }
                        })
                        .start();
                }

                /** 离开  */
                let Func_leave = function () {
                    cc.Tween.stopAllByTarget(self.node);
                    cc.tween(self.node)
                        .call(() => {
                            self.scheduleOnce(function () {
                                self.TXT_.getComponent(cc.Label).string = "";
                                self.Jiao_.active = false;
                            }, 3);

                            Block_(main_Id, son_Id);
                            self.Spine_.setAnimation(0, `c_walk`, true);
                            self.node.getChildByName("Spine").scaleX = -1;
                            UI_Events.instance.emitEvents("NPC_dropLitter");
                        })
                        .to(time2, { position: self.endPos })
                        .call(() => {
                            UI_ObjectPool.instance.Killed_CS_Enemy("SpineGuest", self.node);
                        })
                        .start();
                }

                Func_enter();
            }
            else if (main_Id == 1) // 去吃饭
            {
                self.Spine_.setAnimation(0, `c_walk`, true);
                self.node.getChildByName("Spine").scaleX = 1;

                let time1 = self.ShiTanBuPos[son_Id][0].sub(self.startPos).mag() / self.speed;
                let time2 = self.ShiTanBuPos[son_Id][0].sub(self.ShiTanBuPos[son_Id][1]).mag() / self.speed;
                let time3 = self.ShiTanBuPos[son_Id][1].sub(self.ShiTanBuPos[son_Id][2]).mag() / self.speed;
                let time4 = self.ShiTanBuPos[son_Id][0].sub(self.endPos).mag() / self.speed;

                let ID: number = DMA_MessHallStation.instance.TablesChairs_Data.indexOf(1);
                /** 等待时间 */
                let etcTime = RoomConfig.messHallStationTable_config[ID].etcTime;
                /** 吃饭时间 */
                let eatTime = RoomConfig.messHallStationTable_config[ID].eatTime;
                /** 食堂 订单 */
                let Data = null;

                /** 进来*/
                let Func_enter = function () {
                    cc.Tween.stopAllByTarget(self.node);
                    cc.tween(self.node)
                        .to(time1, { position: self.ShiTanBuPos[son_Id][0] })
                        .call(() => {
                            self.Spine_.setAnimation(0, `b_walk`, true);
                        })
                        .to(time2, { position: self.ShiTanBuPos[son_Id][1] })
                        .call(() => {
                            self.Spine_.setAnimation(0, `c_walk`, true);
                            self.node.getChildByName("Spine").scaleX = -1;
                        })
                        .to(time3, { position: self.ShiTanBuPos[son_Id][2] })
                        .call(() => {
                            self.Spine_.setAnimation(0, `c_sit_wait`, true);
                            self.node.getChildByName("Spine").scaleX = self.ShiTanBuPos[son_Id][5];

                            self.node.parent = cc.find(self.ShiTanBuPos[son_Id][3]);
                            self.node.setPosition(self.ShiTanBuPos[son_Id][4]);

                            self.Jiao_.active = true;
                            self.Jiao_.y = 80;
                            self.TXT_.getComponent(cc.Label).string = i18nMgr._getString(`secretary.lookAround2`);

                        })
                        .delay(5)   // 开始点菜
                        .call(() => {
                            Data = DMA_MessHallStation.instance.OrderEstablish();
                            UI_Events.instance.emitEvents("V_MessHallStationPre_RefreshUI_lower");
                            UI_Events.instance.emitEvents("V_MessHallStationPre_RefreshUI_upLevel");

                            if (Data.code == 1)  //买到物品 先吃饭 稍后离开
                            {
                                self.Jiao_.active = false;
                                self.food_.active = true;
                                for (let index = 0; index < 4; index++) {
                                    if (index < Data.id.length) {
                                        self.icon_[index].active = true;
                                        UI_Manager.instance.loadNewReleaseOld(self.icon_[index], `texture/goods/${Data.id[index]}`, null, false);
                                    } else {
                                        self.icon_[index].active = false;
                                    }
                                }

                                let cai: cc.Node = null; if (son_Id <= 5) {
                                    cai = cc.find("Canvas/UIMap/CanZhuo/children0/Zhuo").children[son_Id];
                                } else {
                                    cai = cc.find("Canvas/UIMap/CanZhuo/children1/Zhuo").children[son_Id - 6];
                                }

                                // 开始吃饭
                                self.scheduleOnce(function () {
                                    self.Spine_.setAnimation(0, `c_eat`, true);
                                    UI_Manager.instance.loadNewReleaseOld(cai, `texture/goods/${Data.id[0]}`, null, false);
                                    self.food_.active = false;

                                    //  离开
                                    self.scheduleOnce(function () {
                                        UI_Manager.instance.loadNewReleaseOld(cai, "", null, false);
                                        self.Jiao_.active = true;
                                        self.Jiao_.y = 120;
                                        self.TXT_.getComponent(cc.Label).string = i18nMgr._getString(`secretary.guest_4.${FuncCommon.random(1, 10)}`);
                                        Func_leave();
                                    }, eatTime);
                                }, etcTime);


                            }
                            else  // 未买到物品 直接离开
                            {
                                self.Jiao_.y = 120;
                                self.TXT_.getComponent(cc.Label).string = i18nMgr._getString(`secretary.guest_3.${FuncCommon.random(1, 10)}`);
                                Func_leave();
                            }

                        })
                        .start();
                }

                /** 离开  */
                let Func_leave = function () {
                    cc.Tween.stopAllByTarget(self.node);
                    cc.tween(self.node)
                        .call(() => {

                            self.scheduleOnce(function () {
                                self.TXT_.getComponent(cc.Label).string = "";
                                self.Jiao_.active = false;
                            }, 3);

                            Block_(main_Id, son_Id);
                            self.Spine_.setAnimation(0, `c_walk`, true);
                            self.node.getChildByName("Spine").scaleX = 1;

                            self.node.parent = cc.find("Canvas/UIMap/NpcAnimationNode");
                            self.node.setPosition(self.ShiTanBuPos[son_Id][2]);

                            UI_Events.instance.emitEvents("NPC_dropLitter");
                        })
                        .to(time3, { position: self.ShiTanBuPos[son_Id][1] })
                        .call(() => {
                            self.Spine_.setAnimation(0, `z_walk`, true);
                            self.node.getChildByName("Spine").scaleX = 1;
                        })
                        .to(time2, { position: self.ShiTanBuPos[son_Id][0] })
                        .call(() => {
                            self.Spine_.setAnimation(0, `c_walk`, true);
                            self.node.getChildByName("Spine").scaleX = -1;
                        })
                        .to(time4, { position: self.endPos })
                        .call(() => {
                            UI_ObjectPool.instance.Killed_CS_Enemy("SpineGuest", self.node);
                        })
                        .start();
                }

                Func_enter();


            }
            else if (main_Id == 2) // 去院子
            {
                self.Spine_.setAnimation(0, `c_walk`, true);
                self.node.getChildByName("Spine").scaleX = 1;

                let time1 = self.otherPos[son_Id][0].sub(self.startPos).mag() / self.speed;
                let time2 = self.otherPos[son_Id][0].sub(self.otherPos[son_Id][1]).mag() / self.speed;
                let time3 = self.otherPos[son_Id][1].sub(self.otherPos[son_Id][2]).mag() / self.speed;
                let time4 = self.otherPos[son_Id][0].sub(self.endPos).mag() / self.speed;

                cc.tween(self.node)
                    .to(time1, { position: self.otherPos[son_Id][0] })
                    .call(() => {
                        self.Spine_.setAnimation(0, `b_walk`, true);
                    })
                    .to(time2, { position: self.otherPos[son_Id][1] })
                    .call(() => {
                        self.Spine_.setAnimation(0, `c_walk`, true);
                        self.node.getChildByName("Spine").scaleX = self.otherPos[son_Id][3];
                    })
                    .to(time3, { position: self.otherPos[son_Id][2] })
                    .call(() => {
                        Block_(main_Id, son_Id);
                        self.Spine_.setAnimation(0, `c_walk`, true);
                        self.node.getChildByName("Spine").scaleX = -self.otherPos[son_Id][3];

                        UI_Events.instance.emitEvents("NPC_dropLitter");
                    })
                    .to(time3, { position: self.otherPos[son_Id][1] })
                    .call(() => {
                        self.Spine_.setAnimation(0, `z_walk`, true);
                        self.node.getChildByName("Spine").scaleX = 1
                    })
                    .to(time2, { position: self.otherPos[son_Id][0] })
                    .call(() => {
                        self.Spine_.setAnimation(0, `c_walk`, true);
                        self.node.getChildByName("Spine").scaleX = -1;
                    })
                    .to(time4, { position: self.endPos })
                    .call(() => {
                        UI_ObjectPool.instance.Killed_CS_Enemy("SpineGuest", self.node);
                    })
                    .start();
            }
        })

    }
}
