import { GameData } from "../../Model/M_Basics/GameData";
import GameSDK from "../../Model/network/GameSDK";
import { UI_Events } from "./UI_Events";
import { UI_PlayMS } from "./UI_PlayMS";



const { ccclass, property } = cc._decorator;
/** 引导 */
@ccclass("GuideMask") export default class GuideMask extends cc.Component {

    /** 提示框 */
    @property({ type: cc.Node, displayName: "TipsBox", tooltip: "提示框" })
    TipsBox: cc.Node = null;

    /** 提示框 内容 */
    @property({ type: cc.Label, displayName: "TipsBoxTxt", tooltip: "提示框 内容" })
    TipsBoxTxt: cc.Label = null;

    /** 洞/孔 */
    @property({ type: cc.Node, displayName: "Hole", tooltip: "洞/孔" })
    Hole: cc.Node = null;

    /** 小手 */
    @property({ type: cc.Node, displayName: "Hand", tooltip: "小手" })
    Hand: cc.Node = null;

    /** 收获小手 */
    @property({ type: cc.Node, displayName: "Hand2", tooltip: "收获小手" })
    Hand2: cc.Node = null;

    /** 屏蔽层 */
    @property({ type: cc.Node, displayName: "MaskNode", tooltip: "屏蔽层" })
    MaskNode: cc.Node = null;


    YuYinCount: number = 0;

    /** 文本是否显示完成 */
    countStatus: boolean = false;

    /** 函数 */
    callback: Function = null;

    /** 提示内容 */
    TipsStr: string = "";


    /** 引导阶段 */
    stage: number = 0;

    /** 引导步数 */
    Steps: number = -1;

    /** 引导配置 元组类型 */
    guideConfig: Array<Array<{

        /**类型 0文字提示 1点击事项 */
        type: number,

        /** 手的位置角度 逆时针旋转 */
        Angle: number,

        /** 是否继续 */
        IsContinue: Boolean,

        /** 子节点位置 默认-1 */
        Children: number,

        /** 提示内容 或者 点击对象路径 */
        Txt_Url: string,

        /** 后续补充路径 */
        Url: Array<string>,

    }>> = [

            // 第1部分
            [
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "欢迎来到王大爷家，人老心不老，王大爷准备从这里开始新的事业。", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "俗话说，万事开头难，让我们先建造两块耕地吧。", Url: [] },
                { type: 1, Angle: 0, IsContinue: false, Children: 1, Txt_Url: "Canvas/UIMap/farming", Url: ["Btn"] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "点击建造耕地。", Url: [] },
                { type: 1, Angle: 0, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIAddNode/BuildPurchasePre/DiBan/purchaseBtn", Url: [] },

                { type: 1, Angle: 0, IsContinue: false, Children: 2, Txt_Url: "Canvas/UIMap/farming", Url: ["Btn"] },
                { type: 1, Angle: 0, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIAddNode/BuildPurchasePre/DiBan/purchaseBtn", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "民以食为天，让我们先种植几颗小麦。", Url: [] },
                { type: 1, Angle: 0, IsContinue: false, Children: 2, Txt_Url: "Canvas/UIMap/farming", Url: ["Btn"] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "稍等片刻，马上就成熟了。", Url: [] },

                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "接下来看看有什么任务等着我们去做。", Url: [] },
                { type: 1, Angle: 225, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIBtn/bottom/RenWu", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "我们的任务是制作两个馒头，完成后就可以领取任务奖励。", Url: [] },
                { type: 1, Angle: 180, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIAddNode/RenWuPre/CloseTXT", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "小麦成熟了，可以收获了。", Url: [] },

                { type: 1, Angle: 25, IsContinue: true, Children: 0, Txt_Url: "Canvas/UIMap/farming", Url: ["Btn"] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "收获的物品被存入仓库中了。", Url: [] },
                { type: 1, Angle: -25, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIMap/CangKu/region", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "这里存放着所有的物品，仓库有容量限制，升级仓库可以提高容量。", Url: [] },
                { type: 1, Angle: 180, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIAddNode/StorageRoomPre/CloseTXT", Url: [] },

                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "接下来去厨房加工馒头，来完成分配的任务。", Url: [] },
                { type: 1, Angle: 25, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIMap/ChuFang/region", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "加工产品需要原材料。", Url: [] },
                { type: 1, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "Canvas/UIAddNode/KitchenRoomPre/DiBan/Zhong/BtnProcessing", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "再加工一个馒头。", Url: [] },

                { type: 1, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "Canvas/UIAddNode/KitchenRoomPre/DiBan/Zhong/BtnProcessing", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "馒头还得一会儿才能加工完成，我们去看看有什么订单。", Url: [] },
                { type: 1, Angle: 180, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIAddNode/KitchenRoomPre/CloseTXT", Url: [] },
                { type: 1, Angle: 0, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIMap/HuoYunZhan/Btn", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "这里面列出了当前邻居们的需求，隔壁老李家要两个馒头和一个花卷，我们这就给他送过去。", Url: [] },

                { type: 1, Angle: 0, IsContinue: true, Children: 0, Txt_Url: "Canvas/UIAddNode/FreightStationPre/DiBan/ScrollView/view/content", Url: ["state0", "Btn_loading"] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "货物装车了，现在可以去送货了。", Url: [] },
                { type: 1, Angle: 180, IsContinue: true, Children: -1, Txt_Url: "Canvas/UIAddNode/FreightStationPre/DiBan/Zhong/state0/StartShipping", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "还得一会儿才能送货回来，我们先去厨房看看，馒头应该制作好了。", Url: [] },
                { type: 1, Angle: 180, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIAddNode/FreightStationPre/CloseTXT", Url: [] },

                { type: 1, Angle: 25, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIMap/ChuFang/region", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "馒头已经熟了，可以收取了。", Url: [] },
                { type: 1, Angle: 25, IsContinue: true, Children: 0, Txt_Url: "Canvas/UIAddNode/KitchenRoomPre/DiBan/Shang/list", Url: ["Btn"] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "收获的物品同样被存入仓库中。", Url: [] },
                { type: 1, Angle: 180, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIAddNode/KitchenRoomPre/CloseTXT", Url: [] },

                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "任务完成了，现在可以领取奖励了。", Url: [] },
                { type: 1, Angle: 225, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIBtn/bottom/RenWu", Url: [] },
                { type: 1, Angle: 180, IsContinue: true, Children: -1, Txt_Url: "Canvas/UIAddNode/RenWuPre/DiBan/task1/xia/state1/receive", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "每完成一个任务，会产生一个新的任务。", Url: [] },
                { type: 1, Angle: 180, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIAddNode/RenWuPre/CloseTXT", Url: [] },

                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "王大爷送货也回来了，可以去收钱了。", Url: [] },
                { type: 1, Angle: 0, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIMap/HuoYunZhan/Btn", Url: [] },
                { type: 1, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "Canvas/UIAddNode/FreightStationPre/DiBan/Zhong/state2/node/receive", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "太棒了，我们赚取了第一笔钱。", Url: [] },
                { type: 1, Angle: 180, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIAddNode/FreightStationPre/CloseTXT", Url: [] },

                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "主房是整个游戏的核心建筑，升级主房可以解锁更多功能。", Url: [] },
                { type: 1, Angle: 0, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIMap/ZhuFang/region", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "升级主房需要消耗掉钱和材料。", Url: [] },
                { type: 1, Angle: 0, IsContinue: false, Children: -1, Txt_Url: "Canvas/UIAddNode/MainRoomPre/DiBan/UpBtn", Url: [] },
                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "主房升级完成了，我们可以建造多一块耕地了。", Url: [] },

                { type: 0, Angle: 0, IsContinue: true, Children: -1, Txt_Url: "接下来有更多的功能等着你去探索，希望你把王大爷家建设的更加美好。", Url: [] },


            ],

            // 第2部分

            // 第3部分
        ]


    // onLoad() { }

    start() {

        if (GameData.instance.IsGuidePattern == true) //   引导模式 
        {
            cc.log("启动引导")
            this.node.active = true;
            this.TipsBox.active = false;
            this.Hole.active = false;
            this.Hand.active = false;
            this.Hand2.active = false;
            this.MaskNode.active = false;

            this.stage = 0;
            this.Steps = -1;

            UI_Events.instance.onEvents("Game_startGuide", this.startGuide, this);

            this.startGuide();
        }
        else {
            cc.log("非引导")
            this.node.active = false;
            this.node.destroy();
        }
    }

    /** 节点调用了 destroy()，则会调用 onDestroy 回调*/
    onDestroy() {
        UI_Events.instance.offEvents("Game_startGuide", this.startGuide, this);
    }


    /** 开始引导 */
    startGuide() {


        this.Steps++;

        if (this.Steps == this.guideConfig[this.stage].length) {
            this.stage++;
            this.Steps = 0;
        }

        if (this.stage == this.guideConfig.length) {
            // 引导结束
            this.node.active = false;
            this.node.destroy();
            GameData.instance.IsGuidePattern = false;
            cc.log("引导结束");
            return;
        }

        GameSDK.postEvent2("guide_step", this.Steps);

        switch (this.guideConfig[this.stage][this.Steps].type) {

            case 0: // 0文字提示
                {
                    this.YuYinCount++;
                    UI_PlayMS.instance.playSound(`Guide_${this.YuYinCount}`);
                    this.Guide_Hints(this.guideConfig[this.stage][this.Steps].Txt_Url);
                }
                break;

            case 1: // 1点击事项
                {
                    let Node_: cc.Node = null;

                    let Num = this.guideConfig[this.stage][this.Steps].Children;

                    if (Num == -1) {
                        Node_ = cc.find(this.guideConfig[this.stage][this.Steps].Txt_Url);
                    } else {

                        let Url = this.guideConfig[this.stage][this.Steps].Url;
                        Node_ = cc.find(this.guideConfig[this.stage][this.Steps].Txt_Url).children[Num];
                        if (Url.length > 0) {
                            let len = Url.length;
                            for (let index = 0; index < len; index++) {
                                Node_ = Node_.getChildByName(Url[index]);
                            }
                        }
                    }

                    this.Guide_Hole(Node_);

                }
                break;

            default: break;
        }

        cc.log("引导步数", this.Steps)

        // SDK_Mode.postEvent_finishGuide( this.Steps + 1 );
        // socketServer.serverPulData("house", "requestUpdateFristSign", { frist_sign: this.Steps + 1   });

    }

    // /**
    //  * 引导提示内容
    //  * @param TipsStr 内容
    //  */
    // Guide_Hints(TipsStr: string) {

    //     this.TipsBox.active = true;
    //     this.MaskNode.active = true;

    //     this.countStatus = false;
    //     this.TipsStr = TipsStr;
    //     let arr = this.TipsStr.split("");
    //     let count = 0;
    //     this.TipsBoxTxt.string = "        ";
    //     this.callback = function () {
    //         this.TipsBoxTxt.string += arr[count];
    //         if (count === arr.length - 1) {
    //             this.countStatus = true;
    //         }
    //         count++;
    //         if (count < arr.length && !this.countStatus) {
    //             // 下一帧
    //             this.scheduleOnce(() => {
    //                 this.callback();
    //             });
    //         }
    //     }
    //     this.callback();

    // }

    /**
     * 引导提示内容
     * @param TipsStr 内容
     */
    Guide_Hints(TipsStr: string) {

        this.TipsBox.active = true;
        this.MaskNode.active = true;

        this.countStatus = false;
        this.TipsStr = TipsStr;
        let arr = this.TipsStr.split("");
        let count = 0;
        this.TipsBoxTxt.string = "        ";

        this.callback = function () {

            if (!this.countStatus) {
                this.TipsBoxTxt.string += arr[count];
                if (count === arr.length - 1) {
                    this.countStatus = true;
                }
                count++;
                if (count < arr.length) {
                    // 下一帧
                    this.scheduleOnce(() => {
                        this.callback();
                    }, 0.15);
                }

            }

        }
        this.callback();

    }


    /** 跳过继续按钮 */
    SkipBtn() {

        // UI_PlayMS.instance.playSound("button")

        if (!this.countStatus) {
            this.countStatus = true;
            this.TipsBoxTxt.string = this.TipsStr;
            UI_PlayMS.instance.stopSound();
            return;
        }
        this.TipsBox.active = false;
        this.MaskNode.active = false;

        if (this.guideConfig[this.stage][this.Steps].IsContinue) {
            this.startGuide();
        }

    }

    /**
     * 引导 洞
     * @param HoleNode 点击对象
     */
    Guide_Hole(HoleNode: cc.Node) {

        this.Hole.active = true;
        this.MaskNode.active = true;
        this.Hand.active = false;
        this.Hand2.active = false;


        // 局部 转 世界 坐标
        let WorldPosition = HoleNode.parent.convertToWorldSpaceAR(HoleNode.getPosition());

        // 世界 转 局部 坐标
        let Position = this.Hole.parent.convertToNodeSpaceAR(WorldPosition);

        this.Hole.anchorX = HoleNode.anchorX;
        this.Hole.anchorY = HoleNode.anchorY;
        this.Hole.scaleX = HoleNode.scaleX;
        this.Hole.scaleY = HoleNode.scaleY;

        this.Hole.width = HoleNode.width * 4;
        this.Hole.height = HoleNode.height * 4;
        // this.Hole.setPosition(Position);

        // cc.log(cc.winSize)

        let self = this;
        let _Block = function () {
            if (self.stage == 0 && self.Steps == 15) {
                self.Hand2.active = true;
            } else {
                self.Hand.active = true;
                if (HoleNode.anchorY == 0) {  // 底部
                    self.Hand.setPosition(Position.x, Position.y + HoleNode.height / 2);
                } else if (HoleNode.anchorY == 1) { // 顶部
                    self.Hand.setPosition(Position.x, Position.y - HoleNode.height / 2);
                } else {
                    self.Hand.setPosition(Position);
                }
                self.Hand.angle = self.guideConfig[self.stage][self.Steps].Angle;
            }

            self.MaskNode.active = false;
            self.node.on(cc.Node.EventType.TOUCH_START, self.GuideTouch, self);
        }

        // 停止进行中的缓动
        cc.Tween.stopAllByTarget(this.Hole);
        // 缓动
        cc.tween(this.Hole)
            .to(0.5, { position: cc.v3(Position), width: HoleNode.width - 4, height: HoleNode.height - 4, }, { easing: "sineInOut" })  //  circOut elasticIn elasticOut sineInOut
            .call(() => {
                this.scheduleOnce(() => {
                    _Block();
                });
            })
            .start();

    }


    /** 判断点击区域 */
    GuideTouch(event) {

        /* cc.rect(x,y,w,h) 该方法用来快速创建一个新的矩形*/
        let rect = null;

        if (this.Hole.anchorY == 0) {  // 底部
            rect = cc.rect(0 - (this.Hole.width / 2), 0, this.Hole.width, this.Hole.height);
        } else if (this.Hole.anchorY == 1) { // 顶部
            rect = cc.rect(0 - (this.Hole.width / 2), 0 - this.Hole.height, this.Hole.width, this.Hole.height);
        } else {
            rect = cc.rect(0 - (this.Hole.width / 2), 0 - (this.Hole.height / 2), this.Hole.width, this.Hole.height);
        }


        /*将stencil转换到节点 (局部) 坐标系,并加上锚点的坐标。 getLocation()获取当前触点位置*/
        let start_vec = this.Hole.convertToNodeSpaceAR(event.getLocation());


        /* 点中空洞,返回false,触摸事件继续派发 rect.contains()当前矩形是否包含指定坐标点 吞没事件---setSwallowTouches(true/false); */
        if (rect.contains(start_vec)) {

            cc.log("空洞 区域内  向下触摸 ")
            this.node._touchListener.setSwallowTouches(false);//向下触摸

            this.Hole.active = false;
            this.Hand.active = false;
            this.Hand2.active = false;

            this.node.off(cc.Node.EventType.TOUCH_START, this.GuideTouch, this);


            if (this.guideConfig[this.stage][this.Steps].IsContinue) {
                this.startGuide();
            }


        } else {

            cc.log("空洞 区域外 不向下触摸")
            this.node._touchListener.setSwallowTouches(true);//不向下触摸
            event.stopPropagation();//停止传递当前事件

        }

    }

}
// if (GameData.FirstSignIn == 0) //  引导模式
// { 
// }
// else //  非引导模式
// {
// }
