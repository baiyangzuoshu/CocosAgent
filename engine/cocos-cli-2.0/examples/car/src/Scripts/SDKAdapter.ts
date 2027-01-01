import { quietLog } from "../platform/log";
//import { platform } from 'minigame-std';

import { __HLDDZ_APP__, __HLDDZ_CP_DEV__, __HLDDZ_MINA__ } from "../sdk/hlddz-sdk";

import { SoundManager } from '../FrameWork/manager/SoundManager';
import * as AppHLDDZSDKManager from './AppHLDDZSDKManager';
import * as HLDDZSDKManager from './HLDDZSDKManager';
import PlayerManager from './Manager/PlayerManager';
import * as WebHLDDZSDKManager from './WebHLDDZSDKManager';

export const LoginType = {
    WeChat: 'wechat',
    QQ: 'qq',
    Unknown: 'unknown',
} as const;

export type LoginType = typeof LoginType[keyof typeof LoginType];

export default class SDKAdapter {
    private static _instance: SDKAdapter;
    private isPlayerProfileReady = false;

    private constructor() {
        //
    }

    public static getInstance(): SDKAdapter {
        if (!SDKAdapter._instance) {
            SDKAdapter._instance = new SDKAdapter();
        }
        return SDKAdapter._instance;
    }

    isMiniGame() {
        if (__HLDDZ_APP__ || __HLDDZ_CP_DEV__) {
            return false;
        }

        return true;
    }

    isMiniPCGame() {
        if (__HLDDZ_APP__ || __HLDDZ_CP_DEV__) {
            return false;
        }

        if (platform.isMiniGameWin() || platform.isMiniGameMac()) {
            return true;
        }

        return false;
    }

    isAppGame() {
        return __HLDDZ_APP__;
    }

    isAppHarmonyGame() {
        if (__HLDDZ_APP__) {
            const ua = navigator.userAgent.toLowerCase();
            if (ua.includes('openharmony')) {
                return true;
            }
        }

        return false;
    }

    isAppIOS() {
        return true;
    }

    isWebGame() {
        return __HLDDZ_CP_DEV__;
    }

    /** 获取当前登录渠道；获取资料前及本地预览使用未知渠道。 */
    public getLoginType(): LoginType {
        if (!this.isPlayerProfileReady || this.isWebGame()) {
            return LoginType.Unknown;
        }

        const player = PlayerManager.Instance;
        if (!player || !player.HLDDZ_user) {
            return LoginType.Unknown;
        }

        switch (player.HLDDZ_user.accountType) {
            case 1:
                return LoginType.WeChat;
            case 2:
                return LoginType.QQ;
            default:
                return LoginType.Unknown;
        }
    }

    public isWeChatLogin(): boolean {
        return this.getLoginType() === LoginType.WeChat;
    }

    public isQQLogin(): boolean {
        return this.getLoginType() === LoginType.QQ;
    }

    isTestGame() {
        return false;
    }

    HLDDZ_PlayMusic(assetPath: string, isLoop = true) {
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_PlayMusic(assetPath, isLoop);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_PlayMusic(assetPath, isLoop);
        } else {
            WebHLDDZSDKManager.HLDDZ_PlayMusic(assetPath, isLoop);
        }
    }

    HLDDZ_requestAuth(cb: (data: number) => void) {
        this.isPlayerProfileReady = false;
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_requestAuth(cb);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_requestAuth(cb);
        } else {
            WebHLDDZSDKManager.HLDDZ_requestAuth(cb);
        }
    }

    HLDDZ_getPlayerProfile(cb: (data: number) => void) {
        this.isPlayerProfileReady = false;
        const onComplete = (data: number) => {
            this.isPlayerProfileReady = data === 1;
            cb(data);
        };
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_getPlayerProfile(onComplete);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_getPlayerProfile(onComplete);
        } else {
            WebHLDDZSDKManager.HLDDZ_getPlayerProfile(onComplete);
        }
    }

    HLDDZ_showRewardedVideoAd(cb: (data: number) => void) {
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_showRewardedVideoAd(cb);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_showRewardedVideoAd(cb);
        } else {
            WebHLDDZSDKManager.HLDDZ_showRewardedVideoAd(cb);
        }
    }

    HLDDZ_shareMessage(id: number, realShare: boolean, cb: (data: number) => void) {
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_shareMessage(id, realShare, cb);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_shareMessage(id, realShare, cb);
        } else {
            WebHLDDZSDKManager.HLDDZ_shareMessage(id, realShare, cb);
        }
    }

    HLDDZ_buyDiamond(cb: (data: number) => void) {
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_buyDiamond(cb);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_buyDiamond(cb);
        } else {
            WebHLDDZSDKManager.HLDDZ_buyDiamond(cb);
        }
    }

    HLDDZ_backTo() {
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_backTo();
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_backTo();
        } else {
            WebHLDDZSDKManager.HLDDZ_backTo();
        }
    }

    HLDDZ_queryViewableAdCount(cb: (data: number) => void) {
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_queryViewableAdCount(cb);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_queryViewableAdCount(cb);
        } else {
            WebHLDDZSDKManager.HLDDZ_queryViewableAdCount(cb);
        }
    }

    HLDDZ_payDiamond(id: number, billNo: string, cb: (data: number) => void) {
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_payDiamond(id, billNo, cb);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_payDiamond(id, billNo, cb);
        } else {
            WebHLDDZSDKManager.HLDDZ_payDiamond(id, billNo, cb);
        }
    }

    HLDDZ_vibrateShort() {
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_vibrateShort();
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_vibrateShort();
        } else {
            WebHLDDZSDKManager.HLDDZ_vibrateShort();
        }
    }

    HLDDZ_getSafeArea(): cc.Vec2 {
        if (__HLDDZ_APP__) {
            return AppHLDDZSDKManager.HLDDZ_getSafeArea();
        } else if (__HLDDZ_MINA__) {
            return HLDDZSDKManager.HLDDZ_getSafeArea();
        } else {
            return WebHLDDZSDKManager.HLDDZ_getSafeArea();
        }
    }
    //设置从分享链接进入的回调。
    HLDDZ_onEnterFromShareLink(fn: () => void) {
        if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_onEnterFromShareLink(fn);
        }
    }

    HLDDZ_showShareRewardsGuide() {
        if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_showShareRewardsGuide();
        }
    }
    //月卡充值
    HLDDZ_useDiamondNum(num: number, cb: (data: number, shopid: number) => void) {
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_useDiamondNum(num, cb);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_useDiamondNum(num, cb);
        } else {
            WebHLDDZSDKManager.HLDDZ_useDiamondNum(num, cb);
        }
    }
    HLDDZ_buyDiamondByShopID(id: number, cb: (data: number) => void) {
        if (__HLDDZ_APP__) {
            AppHLDDZSDKManager.HLDDZ_buyDiamondByShopID(id, cb);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_buyDiamondByShopID(id, cb);
        } else {
            WebHLDDZSDKManager.HLDDZ_buyDiamondByShopID(id, cb);
        }
    }
}

if (__HLDDZ_APP__) {
    // 响应显示激励广告
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspShowRewardedVideoAd = (isSuccess: number) => {
        //isSuccess为整形 0:成功，大于0：失败
        quietLog(`rspShowRewardedVideoAd isSuccess = ${isSuccess}`);
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === isSuccess) {
            cb(1);
        } else {
            /*
            isSuccess=1：点击看广告按钮后，出现轻度提示【地主哥正在准备广告，请稍后再来】
            isSuccess=2，3： 点击看广告按钮后，出现轻度提示【真抱歉，当前暂无可观看的广告】
            isSuccess=4： 返回到看广告按钮界面，不做任何提示（这个场景是 广告没看完玩家提前点了返回）
            */
            cb(-isSuccess);
        }
    };

    // 响应可用广告数目查询
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspqueryViewableAdCount = (canCPMiniGameAd: number) => {
        //canCPMiniGameAd 为整形 0:能，大于0：不能
        quietLog(`rspqueryViewableAdCount   isSuccess = ${canCPMiniGameAd}`);
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === canCPMiniGameAd) {
            cb(1);
        } else {
            //canCPMiniGameAd > 0 :  点击按钮后，出现轻度提示【地主哥正在准备广告，请稍后再来】
            cb(0);
        }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/max-params
    (window as any).rspRequestAuth = (
        result: number,
        sessionKey: string,
        userId: string,
        netType: number,
        canBuyDiamond: number,
        musicOn: number,
        soundEffectOn: number,
        _extraStr: string,
        expKeyIdsStr: string,
    ) => {
        console.warn(
            `rspRequestAuth sessionKey = ${sessionKey}, userId = ${userId}, netType = ${netType}, canBuyDiamond = ${canBuyDiamond}, musicOn = ${musicOn}, soundEffectOn = ${soundEffectOn}, result = ${result}, expKeyIdsStr = ${expKeyIdsStr}`,
        );

        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        PlayerManager.Instance.HLDDZ_user.sessionKey = sessionKey;
        PlayerManager.Instance.HLDDZ_user.userid = userId;
        PlayerManager.Instance.netType = netType;
        PlayerManager.Instance.canBuyDiamond = canBuyDiamond;
        PlayerManager.Instance.musicOn = musicOn;
        PlayerManager.Instance.soundEffectOn = soundEffectOn;

        SoundManager.Instance.SetMusicMute(musicOn === 1);
        SoundManager.Instance.SetSoundMute(soundEffectOn === 1);

        //expKeyIdsStr:ab实现效果值，如果整个abTestStr为0，说明没有效果值，如果存在$分割符号，第一个值为效果值个数，后面的值为各效果值，比如：2$101$102
        const expKeyIds = typeof expKeyIdsStr === 'string' ? expKeyIdsStr.split('$') : [];
        const expKeyCount = Number(expKeyIds[0]);
        const expStrategies =
            Number.isInteger(expKeyCount) && expKeyCount > 0
                ? expKeyIds
                      .slice(1, expKeyCount + 1)
                      .filter(expKeyId => expKeyId.trim() !== '' && Number.isInteger(Number(expKeyId)))
                      .map(Number)
                : [];
        PlayerManager.Instance.expStrategies = expStrategies;
        console.warn('expStrategies:', expStrategies);
        if (0 === result) {
            cb(1);
        } else {
            cb(0);
        }
    };

    // 响应获取玩家信息
    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/max-params
    (window as any).rspGetPlayerProfile = (
        accessToken: string,
        accessType: number,
        avatarUrl: string,
        clientType: number,
        diamondCount: number,
        nickName: string,
        openId: number,
        refreshToken: number,
        uin: number,
        cutWidth: number,
    ) => {
        quietLog(
            `rspGetPlayerProfile accessToken = ${accessToken}, accessType = ${accessType}, avatarUrl = ${avatarUrl}, cutWidth = ${cutWidth}, openId = ${openId}, refreshToken = ${refreshToken}, uin = ${uin}, diamondCount = ${diamondCount}`,
        );
        //1. accessType：1为微信；0，2，4为qq
        //2. clientType：13为iOS；64为安卓；32，33为PC；136为小游戏安卓；263小游戏ios; 152为小游戏PC
        if (1 === accessType) {
            PlayerManager.Instance.HLDDZ_user.accountType = 1;
        } else {
            PlayerManager.Instance.HLDDZ_user.accountType = 2;
        }

        if (13 === clientType) {
            PlayerManager.Instance.HLDDZ_user.clientType = 1;
        } else {
            PlayerManager.Instance.HLDDZ_user.clientType = 2;
        }

        PlayerManager.Instance.HLDDZ_user.avatarUrl = avatarUrl;
        PlayerManager.Instance.HLDDZ_user.clientType = clientType;
        PlayerManager.Instance.HLDDZ_user.diamondCount = diamondCount;
        PlayerManager.Instance.HLDDZ_user.nickName = nickName;

        PlayerManager.Instance.cutWidth = cutWidth;
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        cb(1);
    };

    // 响应购买钻石
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspBuyDiamond = (isSuccess: number, curDiamond: number) => {
        //isSuccess为整形 0:成功，大于0：失败， curDiamond:为当前钻石数
        quietLog(`rspBuyDiamond isSuccess = ${isSuccess}, curDiamond = ${curDiamond}`);
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === isSuccess) {
            PlayerManager.Instance.HLDDZ_user.diamondCount = curDiamond;
            cb(1);
        } else {
            cb(0);
        }
    };

    // 响应分享消息
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspShareMessage = (shareID: number, isSuccess: number) => {
        //isSuccess为整形 0:成功，大于0：失败
        quietLog(shareID, `rspShareMessage isSuccess = ${isSuccess}`);
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === isSuccess) {
            cb(1);
        } else {
            cb(0);
        }
    };

    // 响应通过分享进入游戏
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspCPMiniGameByShare = (extraStr: string) => {
        //extraStr 拉起游戏后，带回来的自定义内容，用作小游戏内的系统跳转
        quietLog(`rspCPMiniGameByShare extraStr = ${extraStr}`);
    };

    //CP小游戏扣钻回包：result为整形 0:成功，大于0：失败， payDiamondCount:扣掉的钻石数, leftDiamond:为当前钻石数, billno:帐单id(string)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/max-params
    (window as any).rspPayDiamond = (result: number, payDiamondCount: number, leftDiamond: number, billno: number) => {
        quietLog('rspPayDiamond ', result, payDiamondCount, leftDiamond, billno);
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === result) {
            PlayerManager.Instance.HLDDZ_user.diamondCount = leftDiamond;
            cb(1);
        } else {
            /*
            result=1，钻石为0：弹窗提示：您的钻石不足，是否要花费3元…… （钻石不足提示充值的流程）
            result=100016，弹窗提示：您的钻石不足，是否要花费3元…… （钻石不足提示充值的流程）
            result=其他：弹窗提示：“扣钻失败，请重新尝试” 【确定】按钮
            */
            cb(-result);
        }
    };

    //CP小游戏根据商品id充值回包： -->
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspbuyDiamondByShopID = (result: number, curDiamondNum: number) => {
        quietLog('rspbuyDiamondByShopID ', result, curDiamondNum);
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === result) {
            PlayerManager.Instance.HLDDZ_user.diamondCount = curDiamondNum;
            cb(1);
        } else {
            cb(-result);
        }
    };

    //CP小游戏获取推荐充值数据回包： -->
    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/max-params
    (window as any).rspRecommendBuyDiamond = (
        result: number,
        shopid: number,
        lacknum: number,
        chargePrice: number,
        getDiamondNum: number,
    ) => {
        //result: 0 成功获取推荐购钻id；1：不需要充值，本地钻石够；2：没有需要的充值档位
        //shopid: 推荐的购钻id（充值时调用接口需要）
        //lacknum: 缺少的钻石
        //chargePrice：需要的金额
        //getDiamondNum: 充值的钻石数
        quietLog('rspRecommendBuyDiamond ', result, shopid, lacknum, chargePrice, getDiamondNum);
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number, shopid: number) => void;
        if (0 === result) {
            cb(1, shopid);
        } else {
            cb(-result, 0);
        }
    };
}
