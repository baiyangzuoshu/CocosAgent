import { gameTimeout } from '@cocos/runtime/web'
import { UI_Manager } from "../../View/currency/UI_Manager";
import { UI_PlayMS } from "../../View/currency/UI_PlayMS";
import { GameData } from "../M_Basics/GameData";
import { DMC_Task } from "../M_instance/DMC_Task";


window["FcunVideo_OcTs"] = function (Result) {
    GameSDK.FcunVideoOcTs(Result)
};

window["FcunSignIn_OcTs"] = function (Result) {
    // GameSDK.FcunVideoOcTs(Result)
};



/** SDK视频ID配置 */
export default class GameSDK {

    /** 位置打点 ID */
    static readonly VideoConfig = {
        /**默认 */
        Default: -1,

    }


    /****************************************************************************************************************************************************************************************************************************
    ***     激励视频    ***********************************************************************************************************************************************************************************************************
    ****************************************************************************************************************************************************************************************************************************/

    /** 视频 回调  0未请求到视频； 1观看成功 ；2用户主动取消*/
    static FuncVideoCallback: Function = null;

    /** 打点id */
    static VideoId: number = 0;

    /** 上一次时间 */
    static videoLastTime: number = 0;

    /**
     * 激励视频请求 视频返回值（0未请求到视频； 1观看成功 ；2用户主动取消）
     * @param FuncCallback 回调函数
     * @param ID 打点id
     */
    static FcunVideoTsOc(FuncCallback: Function) {
        this.FuncVideoCallback = FuncCallback;

        this.videoLastTime = new Date().getTime();
        UI_PlayMS.instance.MusicPause();

        if (cc.sys.isNative) { // 本地 
            if (cc.sys.os === cc.sys.OS_IOS) //调用苹果的方法;
            {
                jsb.reflection.callStaticMethod("AppController", "playVideo:", "");
            }
            else if (cc.sys.os === cc.sys.OS_ANDROID) //调用安卓的方法;
            {
                jsb.reflection.callStaticMethod("org/cocos2dx/javascript/AppActivity", "showLGRewardedVideo", "(Ljava/lang/String;)V", "");
            }
        } else { // 网页
            this.videoLastTime -= 10000;
            this.FcunVideoOcTs(1);
        }

    }

    /**
     * 视频返回值（0未请求到视频； 1观看成功 ；2用户主动取消）
     * @param Result 
     */
    static FcunVideoOcTs(Result) {

        // 恢复播放背景音乐
        gameTimeout(function () {
            UI_PlayMS.instance.MusicResume();
        }, 100)


        if (Number(Result) == 1)  // 观看成功
        {
            let newTime = new Date().getTime();
            if ((newTime - this.videoLastTime) > 5000)  // 必须大于制定时间
            {
                if (GameSDK.FuncVideoCallback != null) {
                    gameTimeout(function () {
                        if (GameSDK.FuncVideoCallback == null)
                            return;
                        GameSDK.FuncVideoCallback(Number(Result));
                        GameSDK.FuncVideoCallback = null;
                    }, 100)

                    // 每日任务 进度
                    DMC_Task.instance.addTaskEveryDay("video", 1);


                }
            } else {
                cc.log("GroMore: 存在作弊嫌疑");
                UI_Manager.instance.AddFloatLabel("发生错误");
            }

        }
        else // 观看失败
        {
            this.FuncVideoCallback(Number(Result));
            this.FuncVideoCallback = null;
        }

    }


    /** 获取服务器时间 */
    static FcunServerTimeTsOc() {

        // 现分配一个默认时间，防止服务器返回失败
        GameData.instance.TimeServer = new Date().getTime();

        if (cc.sys.isNative) // 本地 
        {
            if (cc.sys.os === cc.sys.OS_IOS) //调用苹果的方法;
            {
                let server_return_time = Number(jsb.reflection.callStaticMethod("AppController", "getOCTime:", ""));
                GameData.instance.TimeServer = server_return_time;
            }
            else if (cc.sys.os === cc.sys.OS_ANDROID) //调用安卓的方法;
            {
                let server_return_time = Number(jsb.reflection.callStaticMethod("org/cocos2dx/javascript/Function", "getNetworkTime", "()Ljava/lang/String;"));
                GameData.instance.TimeServer = server_return_time;
            }
        }
        else  // 网页
        {
            GameData.instance.TimeServer = new Date().getTime();
        }

        cc.log("当前时间=" + GameData.instance.TimeServer);
    }


    /** 插屏广告 */
    static ScreenAdvertisement() {
        if (!cc.sys.isNative) return;

        cc.log("插屏广告")
        if (cc.sys.os === cc.sys.OS_IOS) //调用苹果的方法;
        {
            jsb.reflection.callStaticMethod("AppController", "insertScreenVideo:", "");

        }
        else if (cc.sys.os === cc.sys.OS_ANDROID) //调用安卓的方法;
        {
            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/Function", "insertScreenVideo", "()Ljava/lang/String;");
        }
    }




    /**
     * 埋点
     * @param event_name 事件名
     */
    static postEvent1(event_name: string) {
        if (!cc.sys.isNative) return;
        if (cc.sys.os === cc.sys.OS_IOS) //调用苹果的方法;
        {
            jsb.reflection.callStaticMethod("AppController", "postEvent1:", event_name);
        }
        else if (cc.sys.os === cc.sys.OS_ANDROID) //调用安卓的方法;
        {
            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/AppActivity", "postEvent1", "(Ljava/lang/String;)V", event_name);
        }
    }

    /**
     * 埋点
     * @param event_name 事件名
     * @param param1 步数/等级
     */
    static postEvent2(event_name: string, param1: number) {
        if (!cc.sys.isNative) return;
        if (cc.sys.os === cc.sys.OS_IOS) //调用苹果的方法;
        {
            jsb.reflection.callStaticMethod("AppController", "postEvent2:param1:", event_name, `${param1}`);
        }
        else if (cc.sys.os === cc.sys.OS_ANDROID) //调用安卓的方法;
        {
            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/AppActivity", "postEvent2", "(Ljava/lang/String;Ljava/lang/String;)V", event_name, `${param1}`);
        }

    }


    /**
     * 埋点
     * @param event_name  事件名
     * @param param1 类别
     * @param param2 数量
     */
    static postEvent3(event_name: string, param1: number, param2: number) {
        if (!cc.sys.isNative) return;
        if (cc.sys.os === cc.sys.OS_IOS) //调用苹果的方法;
        {
            jsb.reflection.callStaticMethod("AppController", "postEvent3:param1:param2", event_name, `${param1}`, `${param2}`);
        }
        else if (cc.sys.os === cc.sys.OS_ANDROID) //调用安卓的方法;
        {
            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/AppActivity", "postEvent3", "(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)V", event_name, `${param1}`, `${param2}`);
        }

    }

    /** 接入防沉迷*/
    static UserAntiAddicting(UserID: string) {
        if (!cc.sys.isNative) return;
        if (cc.sys.os === cc.sys.OS_IOS) //调用苹果的方法;
        {
            jsb.reflection.callStaticMethod("AppController", "antiAddicting:", UserID);
            cc.log("cocos 发起防沉迷2");

        }
        else if (cc.sys.os === cc.sys.OS_ANDROID) //调用安卓的方法;
        {
            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/AppActivity", "antiAddicting", "(Ljava/lang/String;)V", UserID);

            cc.log("cocos 发起防沉迷2");
        }
    }

    /*
        激励视频ID
        0		养殖加速
        1		水产加速
        2		货运站加速
        3		物流中心加速
        4		立即获取货运站订单
        5		支线任务刷新
        6		刷新物流中心订单
        7		垃圾站订单刷新
        
        8		耕地收获双倍
        9		果园收获双倍
        10		鲜花收获双倍
        11		养殖收获双倍
        12		水产收获双倍
        13		一键厨房加工双倍收获

        14	    货运站收入(含物品)
        15		小卖部收入
        16		仓库出售收入
        17		食堂收入
        18		物流中心收入单项收入

        19		成就双倍领取
        20		支线任务奖励双倍领取
        21		主线任务奖励双倍领取
        22		每日任务子任务立即完成
        23		每日任务子任务奖励双倍领取
        24		每日任务总奖励双倍领取
        25		七天登陆双倍领取

        26		外出-补充体力
        27		外出-刷新市场商品
        28		外出-- 刷新 0文具 1食品 2生活 
        29		外出-双倍成交
        30		回来后双倍入库

        31		免费宝石
        32		免费钞票
        33		免费材料

        34	凤凰	宝石x10 材料3x3
    
    */


}
