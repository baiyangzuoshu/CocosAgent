import { GameData } from "../Model/M_Basics/GameData";
import GameSDK from "../Model/network/GameSDK";
import { httpServer } from "../Model/network/httpSever";
import { UI_ObjectPool } from "./currency/UI_ObjectPool";
import { UI_PlayMS } from "./currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;
/** 加载 */
@ccclass("scene_Load") export default class scene_Load extends cc.Component {

    /** 资源加载信息 */
    @property({ type: cc.Node, displayName: "progressTxt", tooltip: "资源加载信息" })
    progressTxt: cc.Node = null;

    /** 资源加载信息 */
    @property({ type: cc.ProgressBar, displayName: "ProgressBar", tooltip: "资源加载进度" })
    ProgressBar: cc.ProgressBar = null;

    /** 状态 */
    @property({ type: cc.Node, displayName: "stateNode", tooltip: "状态" })
    stateNode: cc.Node[] = [];

    // onLoad() { }

    start() {

        GameSDK.postEvent1("enter_loading");

        // 手机浏览器也会识别为 Android 或 iOS。原生 SDK 配置仅在原生应用中请求。
        if (cc.sys.isNative && cc.sys.os === cc.sys.OS_ANDROID) {
            if (GameData.instance.IsGuidePattern == true) {
                httpServer.httpGet("http://8.142.24.253:9000/dispose/getGameDispose?field=wdy-android&key=AntiAddsat", function (data) {
                    cc.log("GroMore 实名认证返回结果", JSON.stringify(data));
                    if (data != null && data.value == "1") {
                        cc.log("GroMore data.value=", data.value);

                        GameSDK.UserAntiAddicting(GameData.instance.GameUserID);
                    }
                })
            }
        } else if (cc.sys.isNative && cc.sys.os === cc.sys.OS_IOS) {
            GameSDK.UserAntiAddicting(GameData.instance.GameUserID);
        }

        this.startLoading1();
    }

    /** 开始加载资源 */
    startLoading1() {


        this.stateNode[0].active = true;
        this.stateNode[1].active = false;
        this.stateNode[2].active = false;

        let ResArr1 = [
            // { url: "texture/BG_Feed", type: cc.SpriteFrame },
            // { url: "texture/Home_UI1", type: cc.SpriteFrame },
            // { url: "texture/Home_UI2", type: cc.SpriteFrame },
            // { url: "texture/Home_UI3", type: cc.SpriteFrame },
            // { url: "texture/goods", type: cc.SpriteFrame },
            // { url: "texture/icon", type: cc.SpriteFrame },
        ];

        let ResArr2 = [
            // 音乐音效
            { url: "audio/season", type: cc.AudioClip },
            { url: "audio/button", type: cc.AudioClip },
            { url: "audio/confirm", type: cc.AudioClip },
            { url: "audio/farm_0", type: cc.AudioClip },
            { url: "audio/farm_1", type: cc.AudioClip },
            { url: "audio/farm_2", type: cc.AudioClip },
            { url: "audio/farm_3", type: cc.AudioClip },
            { url: "audio/farm_4", type: cc.AudioClip },
            { url: "audio/farm_5", type: cc.AudioClip },
            { url: "audio/fish", type: cc.AudioClip },
            { url: "audio/pet_0", type: cc.AudioClip },
            { url: "audio/pet_1", type: cc.AudioClip },
            { url: "audio/pet_2", type: cc.AudioClip },
            { url: "audio/background0", type: cc.AudioClip },

            // 骨骼动画
            { url: "spine/farming/ZhongZhi", type: sp.SkeletonData },
            { url: "spine/flowers/HuaYuan", type: sp.SkeletonData },
            { url: "spine/orchard/GuoYuan", type: sp.SkeletonData },
            { url: "spine/farm/YanngZhi", type: sp.SkeletonData },
            { url: "spine/fish/ShuiChan", type: sp.SkeletonData },

            { url: "spine/HuoYuanZhan/truck", type: sp.SkeletonData },
            { url: "spine/WaiChu/out", type: sp.SkeletonData },
            { url: "spine/pet/pet", type: sp.SkeletonData },

            { url: "spine/ZhuJue/zj_1", type: sp.SkeletonData },
            { url: "spine/ZhuJue/zj_2", type: sp.SkeletonData },
            { url: "spine/ZhuJue/zj_3", type: sp.SkeletonData },
            { url: "spine/ZhuJue/zj_4", type: sp.SkeletonData },
            { url: "spine/ZhuJue/zj_5", type: sp.SkeletonData },

            { url: "spine/KeRen/kr_0", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_1", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_2", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_3", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_4", type: sp.SkeletonData },

            { url: "spine/KeRen/kr_5", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_6", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_7", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_8", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_9", type: sp.SkeletonData },

            { url: "spine/KeRen/kr_10", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_11", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_12", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_13", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_14", type: sp.SkeletonData },

            { url: "spine/KeRen/kr_15", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_16", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_17", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_18", type: sp.SkeletonData },
            { url: "spine/KeRen/kr_19", type: sp.SkeletonData },

            // 预制件
            { url: "Prefab/goOut/goOut1Pre", type: cc.Prefab },
            { url: "Prefab/goOut/goOut2Pre", type: cc.Prefab },
            { url: "Prefab/goOut/goOutStockPre", type: cc.Prefab },

            { url: "Prefab/infrastructure/CanteenPre", type: cc.Prefab },
            { url: "Prefab/infrastructure/DeliverGoodsPre", type: cc.Prefab },
            { url: "Prefab/infrastructure/FreightStationPre", type: cc.Prefab },
            { url: "Prefab/infrastructure/KitchenRoomPre", type: cc.Prefab },
            { url: "Prefab/infrastructure/MainRoomPre", type: cc.Prefab },
            { url: "Prefab/infrastructure/MessHallStationPre", type: cc.Prefab },
            { url: "Prefab/infrastructure/RarbageStationPre", type: cc.Prefab },
            { url: "Prefab/infrastructure/StorageRoomPre", type: cc.Prefab },
            { url: "Prefab/infrastructure/UpgradeBuildingPre", type: cc.Prefab },

            { url: "Prefab/menu/ChengJiuPre", type: cc.Prefab },
            { url: "Prefab/menu/JianZaoPre", type: cc.Prefab },
            { url: "Prefab/menu/RenWuPre", type: cc.Prefab },
            { url: "Prefab/menu/QianDaoPre", type: cc.Prefab },
            { url: "Prefab/menu/SheZhiPre", type: cc.Prefab },

            { url: "Prefab/Planting_Breeding/BuildPurchasePre", type: cc.Prefab },
            { url: "Prefab/Planting_Breeding/FarmPre", type: cc.Prefab },
            { url: "Prefab/Planting_Breeding/FishPre", type: cc.Prefab },
            { url: "Prefab/BalloonRewardsPre", type: cc.Prefab },
        ];

        let _this = this;

        this.progressTxt.active = true;
        this.ProgressBar.progress = 0;

        let len = ResArr1.length + 1;

        /** 计数 */
        let count1 = 0;
        /** 总数 */
        let total1 = ResArr1.length;

        let Block1 = function () {
            if (count1 < total1) {
                cc.resources.loadDir(
                    ResArr1[count1].url,   // 地址
                    cc.SpriteFrame, // 类型
                    (completedCount, totalCount1, item) => {
                        _this.ProgressBar.progress = completedCount / totalCount1;
                        // _this.progressTxt.getComponent(cc.RichText).string = `<color= #FFFFFF  ><size=30>${((completedCount / totalCount1) * 100).toFixed(2)}%</size></color><color=#222888   ><size=20>\n  ${item.uuid}${item.ext}(${count1 + 1}/${len}) </size></c>`;
                        // _this.progressTxt.getComponent(cc.RichText).string = `<color= #FFFFFF  ><size=30>${((completedCount / totalCount1) * 100).toFixed(2)}%</size></color><color=#222888   ><size=20>\n  ${item.uuid}(${count1 + 1}/${len}) </size></c>`;
                        _this.progressTxt.getComponent(cc.RichText).string = `<color= #FFFFFF  ><size=30>${((completedCount / totalCount1) * 100).toFixed(2)}%</size></color>`;
                    },
                    (err, resource) => {
                        count1++;
                        // cc.log(count1, resource)
                        Block1();
                    },
                );
            } else {
                Block2()
            }
        }


        /** 计数 */
        let count2 = 0;
        /** 资源总长度 */
        let total = ResArr2.length;

        let Block2 = function () {
            if (count2 < total) {
                cc.resources.load(ResArr2[count2].url, ResArr2[count2].type, function (err, resource) {
                    count2++;
                    _this.ProgressBar.progress = count2 / total;
                    // _this.progressTxt.getComponent(cc.RichText).string = `<color= #FFFFFF  ><size=30>${((count2 / total) * 100).toFixed(2)}%</size></color><color=#222888   ><size=20>\n  ${resource._uuid}${resource._native}(${len}/${len})</size></c>`;
                    // _this.progressTxt.getComponent(cc.RichText).string = `<color= #FFFFFF  ><size=30>${((count2 / total) * 100).toFixed(2)}%</size></color><color=#222888   ><size=20>\n  ${resource._uuid}(${len}/${len})</size></c>`;
                    _this.progressTxt.getComponent(cc.RichText).string = `<color= #FFFFFF  ><size=30>${((count2 / total) * 100).toFixed(2)}%</size></color>`;
                    Block2();
                })
            } else {
                _this.scheduleOnce(function () {

                    _this.stateNode[0].active = false;
                    _this.stateNode[1].active = true;
                    _this.stateNode[1].getChildByName("Button").active = true;

                    UI_ObjectPool.instance.Add_CS_Enemy();


                });
            }
        }


        // this.scheduleOnce(function () {  }, 0.1);

        Block1();

    }


    /** 开始游戏 */
    StartGame() {
        UI_PlayMS.instance.playSound("button");
        this.stateNode[1].getChildByName("Button").active = false;
        cc.director.loadScene("scene_Game", function () {
            GameData.instance.setFirstSignIn();
            GameSDK.postEvent1("enter_game");
        });
    }

    /** 打开适龄提示 */
    OpenAgeTips() {
        UI_PlayMS.instance.playSound("button");
        this.stateNode[2].active = true;
    }


    /** 关闭适龄提示 */
    CloseAgeTips() {
        UI_PlayMS.instance.playSound("button");
        this.stateNode[2].active = false;
    }


}

