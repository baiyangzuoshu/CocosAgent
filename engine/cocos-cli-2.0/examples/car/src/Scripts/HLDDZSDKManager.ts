import { quietLog } from "../platform/log";
//import * as hlddzSdk from 'hlddz-sdk';
//import { platform } from 'minigame-std';
import { cpConfig } from '../cp.config';
import { SoundManager } from '../FrameWork/manager/SoundManager';
import { util } from '../FrameWork/Utils/util';
import { BundleName } from './Constant';
import PlayerManager from './Manager/PlayerManager';

export async function HLDDZ_useDiamondNum(num: number, cb: (data: number, shopid: number) => void) {
    const myPromise = await hlddzSdk.recommendBuyDiamond(num);

    myPromise.inspect((x: hlddzSdk.RecommendBuyResult) => {
        util.Log('HLDDZ_buyDiamondByShopID:1');
        cb(1, x.shopid);
    });
    myPromise.inspectErr(err => {
        util.Log('HLDDZ_buyDiamondByShopID:', err);
        cb(0, 0);
    });
}

export async function HLDDZ_buyDiamondByShopID(id: number, cb: (data: number) => void) {
    const myPromise = await hlddzSdk.buyDiamondByShopID(id);

    myPromise.inspect(() => {
        util.Log('HLDDZ_buyDiamondByShopID:1');
        cb(1);
    });
    myPromise.inspectErr((err: { message: string }) => {
        util.Log('HLDDZ_buyDiamondByShopID:', err);
        cb(0);
    });
}

export async function HLDDZ_payDiamond(id: number, billNo: string, cb: (data: number) => void) {
    //const billNo = PlayerManager.Instance.HLDDZ_user.userid + Date.now();
    const options = { payDiamondId: id, billNo };

    const myPromise = await hlddzSdk.payDiamond(cpConfig.cpId, options);

    myPromise.inspect((x: number) => {
        util.Log('diamondCount=', x);
        PlayerManager.Instance.HLDDZ_user.diamondCount = x;
        cb(1);
    });
    myPromise.inspectErr((err: unknown) => {
        console.error('HLDDZ_payDiamond', err);
        cb(-2);
    });
}

export function HLDDZ_getSafeArea(): cc.Vec2 {
    const rect = cc.sys.getSafeAreaRect();
    return new cc.Vec2(Math.max(rect.x, rect.y), rect.y);
}

export function HLDDZ_backTo() {
    hlddzSdk.backToHLDDZ();
}

export async function HLDDZ_queryViewableAdCount(cb: (data: number) => void) {
    const count = await hlddzSdk.queryViewableAdCount(); //1可以看 0次数用完

    cb(count.unwrap());
}

export function HLDDZ_PlayMusic(assetPath: string, isLoop = true): void {
    hlddzSdk.playMusic(`${BundleName}://${assetPath}`, isLoop);
}

export async function HLDDZ_requestAuth(cb: (data: number) => void) {
    const myPromise = await hlddzSdk.requestAuth(cpConfig.cpId);

    myPromise.inspect((x: hlddzSdk.PlayerAuth) => {
        util.Log('HLDDZ_requestAuth', x);

        PlayerManager.Instance.HLDDZ_user.sessionKey = x.sessionKey;
        PlayerManager.Instance.HLDDZ_user.userid = x.userid;
        PlayerManager.Instance.netType = x.netType;
        PlayerManager.Instance.canBuyDiamond = x.canBuyDiamond;
        PlayerManager.Instance.musicOn = x.musicOn;
        PlayerManager.Instance.soundEffectOn = x.soundEffectOn;
        PlayerManager.Instance.expStrategies = x.expStrategies || (x.expStrategy ? [x.expStrategy] : []);
        console.error('expStrategies=', PlayerManager.Instance.expStrategies);
        quietLog('test expStrategy=', PlayerManager.Instance.expStrategy);

        SoundManager.Instance.SetMusicMute(x.musicOn === 1);
        SoundManager.Instance.SetSoundMute(x.soundEffectOn === 1);
        cb(1);
    });
    myPromise.inspectErr((err: unknown) => {
        console.error('HLDDZ_requestAuth', err);
        cb(0);
    });
}

export async function HLDDZ_getPlayerProfile(cb: (data: number) => void) {
    const data = (await hlddzSdk.getPlayerProfile()).unwrap();
    util.Log('HLDDZ_getPlayerProfile', data);
    /*clientType
    QQ小游戏
    HL_CLIENT_ANDROID_QQ_MINA = 138,
    HL_CLIENT_IOS_QQ_MINA = 265,

    腾讯斗地主，基于微信小游戏+20
    HL_CLIENT_TXDDZ_WX_ANDROID = 156,
    HL_CLIENT_TXDDZ_WX_IOS = 283,
    HL_CLIENT_TXDDZ_WX_PC =172,
    */

    PlayerManager.Instance.HLDDZ_user.accountType = data.accountType;
    PlayerManager.Instance.HLDDZ_user.clientType = data.clientType;
    PlayerManager.Instance.HLDDZ_user.avatarUrl = data.avatarUrl;
    PlayerManager.Instance.HLDDZ_user.diamondCount = data.diamondCount;
    PlayerManager.Instance.HLDDZ_user.nickName = data.nickName;

    cb(1);
}

export async function HLDDZ_showRewardedVideoAd(cb: (data: number) => void) {
    const myPromise = await hlddzSdk.showRewardedVideoAd();

    myPromise.inspect(() => {
        util.Log('HLDDZ_showRewardedVideoAd:1');
        cb(1);
    });

    myPromise.inspectErr((err: { message: string }) => {
        util.Log('HLDDZ_showRewardedVideoAd:', err);
        cb(0);
    });
}

export async function HLDDZ_shareMessage(id: number, realShare: boolean, cb: (data: number) => void) {
    let index = Math.ceil(Math.random() * 2);
    index = util.clamp(index, 1, 2);
    if (6 === id) {
        index = Math.ceil(Math.random() * 4);
        index = util.clamp(index, 3, 4);
    } else if (7 === id) {
        index = Math.ceil(Math.random() * 4) + 10;
        index = util.clamp(index, 11, 14);
    }

    quietLog('shareId', id, index);

    const texts = [
        '',
        'SscwFirstPageShare',
        'SscwUnlockShare',
        'SscwRankShare',
        'SscwTitleShare',
        'SscwWealthShare',
        'SscwUnlockShare',
        'SscwUnlockShare',
    ];
    const myPromise = await hlddzSdk.shareMessage(texts[id] + index, { realShare });

    myPromise.inspect(() => {
        util.Log('HLDDZ_shareMessage:1');
        cb(1);
    });
    myPromise.inspectErr((err: { message: string }) => {
        util.Log('HLDDZ_shareMessage:', err);
        cb(0);
    });
}

export async function HLDDZ_buyDiamond(cb: (data: number) => void) {
    const myPromise = await hlddzSdk.buyDiamond();

    myPromise.inspect(() => {
        util.Log('HLDDZ_buyDiamond:1');
        cb(1);
    });
    myPromise.inspectErr((err: { message: string }) => {
        util.Log('HLDDZ_buyDiamond:', err);
        cb(0);
    });
}

/**
 * 封装微信小程序的 wx.vibrateShort 方法，触发设备的短震动。
 */
export function HLDDZ_vibrateShort(): void {
    if (platform.isMiniGame()) {
        // 调用 wx.vibrateShort 方法
        wx.vibrateShort({
            // 可选参数 type，指定震动类型：'heavy' 或 'light'
            type: 'heavy',
            // 这里我们使用默认震动类型，如需自定义，可在调用函数时进行扩展
            success() {
                // 震动成功，调用回调函数传递成功信息
                util.Log('震动成功');
            },
            fail() {
                // 震动失败，调用回调函数传递错误信息
                util.Log('震动失败');
            },
            complete() {
                // 震动操作完成，无论成功或失败都会调用此回调
                util.Log('wx.vibrateShort 操作完成');
            },
        });
    }
}

//
export function HLDDZ_onEnterFromShareLink(fn: () => void) {
    hlddzSdk.onEnterFromShareLink(fn);
}

export function HLDDZ_showShareRewardsGuide() {
    hlddzSdk.showShareRewardsGuide();
}
