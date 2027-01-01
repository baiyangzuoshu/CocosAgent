import { gameContext } from '@cocos/runtime/web'
import { i18nMgr } from "../i18n/i18nMgr";
import { GameData } from "../Model/M_Basics/GameData";
import GameSDK from "../Model/network/GameSDK";


const { ccclass, property } = cc._decorator;
/** 0中文简体  1中文繁体  2英文*/
enum E_language {
    /** 中文 简体 */
    "zhj" = 0,
    /** 中文 繁体 */
    "zhf" = 1,
    /** 英文  */
    "en" = 2,
}

// // 当禁用 CLEANUP_IMAGE_CACHE 时，动态合图就会默认开启
// cc.macro.CLEANUP_IMAGE_CACHE = false;
// cc.dynamicAtlasManager.enabled = true;
// // 若希望强制禁用动态合图，可以直接通过代码控制 cc.dynamicAtlasManager.enabled = false;
// // 动态合图系统限制了能够进行合图的贴图大小，默认只有贴图宽高都小于 512 的贴图才可以进入到动态合图系统。开发者可以根据需求修改这个限制
// cc.dynamicAtlasManager.maxFrameSize = 2048;

/** 常驻节点 */
@ccclass("scene_Start") export default class scene_Start extends cc.Component {

    // @property({ visible: false })
    // private nowLanguage: E_language = E_language.zhj;

    // @property({ type: cc.Enum(E_language), displayName: "language", tooltip: "选择默认语言zhj中文简体 zhf中文繁体 en英文" })
    // get language() {
    //     return this.nowLanguage;
    // }
    // set language(value: E_language) {
    //     this.nowLanguage = value;
    //     i18nMgr.setLanguage(E_language[value]);
    // }

    /**  游戏字体 0-中文 1-繁体 2-英文 */
    @property({ type: cc.Font, displayName: "GameFont", tooltip: "游戏字体 0-中文 1-繁体 2-英文" })
    GameFont: cc.Font[] = [];


    /**  开场漫画 */
    @property({ type: cc.Node, displayName: "Spine_", tooltip: "开场漫画" })
    Spine_: cc.Node = null;

    ClickCount: number = 0;

    onLoad() {

        this.ClickCount = 0;

        /** 删除所有数据 */
        // cc.sys.localStorage.clear();

        /** 关闭游戏多触点 */
        cc.macro.ENABLE_MULTI_TOUCH = false;

        /**设置游戏帧率 */
        cc.game.setFrameRate(60);

        /**创建 常驻节点cc.game.addPersistRootNode(this.node)     销毁常驻节点 cc.game.removePersistRootNode(this.node)*/
        cc.game.addPersistRootNode(this.node);
        if (gameContext) {
            const owner = this.node
            gameContext.signal.addEventListener('abort', () => cc.game.removePersistRootNode(owner), {once:true})
        }


        // /** 更改统计面板的文本颜色 */
        // this.scheduleOnce(() => {
        //     /**设置是否在左下角显示 FPS。 */
        //     cc.debug.setDisplayStats(true)

        //     /**是否显示 FPS 信息 */
        //     cc.log("是否显示 FPS 信息 " + cc.debug.isDisplayStats())

        //     let previewFPS = cc.find("PROFILER-NODE");
        //     if (previewFPS && previewFPS.childrenCount > 0) {

        //         // previewFPS.children[0].color = new cc.Color(0, 0, 255);
        //         // previewFPS.children[1].color = new cc.Color(0, 0, 255);

        //         // 文字
        //         previewFPS.children.forEach((child: cc.Node) => {
        //             child.color = cc.Color.MAGENTA; //cc.Color.BLACK;
        //         })

        //         // 背景
        //         let node = previewFPS.getChildByName('BACKGROUND');
        //         if (!node) {
        //             node = new cc.Node('BACKGROUND');
        //             previewFPS.addChild(node, cc.macro.MIN_ZINDEX);
        //             node.setContentSize(previewFPS.getBoundingBoxToWorld());
        //             node.setPosition(0, 0);
        //         }

        //         const graphics = node.getComponent(cc.Graphics) || node.addComponent(cc.Graphics);
        //         graphics.clear();
        //         graphics.rect(-5, 10, node.width + 10, node.height);
        //         // if (cc.sys.isNative) {  }
        //         graphics.fillColor = cc.Color.WHITE;  // new cc.Color(143, 220, 103);  //
        //         graphics.fill();
        //         previewFPS.scale = 1.2;
        //     }
        // }, 0.5)
    }

    start() {
        GameData.instance.init();
        this.setGameLanguage(GameData.instance.MasterData.language);







        if (GameData.instance.MasterData.FirstSignIn == 0) {
            GameData.instance.IsGuidePattern = true;
        } else {
            GameData.instance.IsGuidePattern = false;
        }
        this.Spine_.active = false;
        // 跳转场景
        GameSDK.postEvent1("enter_start");
        cc.director.loadScene('scene_Load');




        // if (GameData.instance.MasterData.FirstSignIn == 0) {
        //     GameSDK.postEvent1("enter_animation");
        //     GameData.instance.IsGuidePattern = true;
        //     this.Spine_.active = true;
        //     this.Spine_.getChildByName("Btn").active = false;
        //     this.scheduleOnce(function () {
        //         this.Spine_.getChildByName("Btn").active = true;
        //         this.scheduleOnce(function () {
        //             if (this.ClickCount == 0) {
        //                 this.ClickCount = 1;
        //                 // 跳转场景
        //                 GameSDK.postEvent1("enter_start");
        //                 cc.director.loadScene('scene_Load');
        //             }
        //         }, 4);
        //     }, 5);

        // } else {

        //     GameData.instance.IsGuidePattern = false;

        //     // 延迟执行
        //     this.scheduleOnce(function () {
        //         // 跳转场景
        //         GameSDK.postEvent1("enter_start");
        //         cc.director.loadScene('scene_Load');
        //     }, 0.1)

        //     this.Spine_.active = false;
        // }

    }

    /** 点击跳过 */
    ClickSkip() {

        if (this.ClickCount == 0) {
            this.ClickCount = 1;
            // 跳转场景
            GameSDK.postEvent1("enter_start");
            cc.director.loadScene('scene_Load');
        }

    }

    /**
     * 设置游戏语言
     * @param val  0中文简体 1中文繁体 2英文
     */
    setGameLanguage(val: number) {
        i18nMgr.setLanguage(E_language[val]);
        GameData.instance.setLanguage(val)
    }

    /** 获取 游戏 字体 */
    get_GameFont() {
        return this.GameFont[GameData.instance.MasterData.language];
    }

    update(dt) {
        /** 服务器时间 最好5分钟强制同步一次 */
        GameData.instance.TimeServer += (dt * 1000);
        if (GameData.instance.ClickTimeCount < 1) {
            GameData.instance.ClickTimeCount += dt;
        }
    }

}
