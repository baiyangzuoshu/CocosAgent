import { quietLog } from "../platform/log";
//import * as hlddzSdk from 'hlddz-sdk';
import { util } from '../FrameWork/Utils/util';
import { BundleName } from './Constant';
import PlayerManager from './Manager/PlayerManager';

function jumpUrl(url: string) {
    util.Log(`url = ${url}`);

    const shareUrl = `fakelink://${url}`;
    util.Log(`shareUrl = ${shareUrl}`);
    const ex = window.external as unknown as { sendGameFakeUrl: (data: string) => void };
    try {
        if (ex && ex.sendGameFakeUrl) {
            util.Log('PC');
            ex.sendGameFakeUrl(shareUrl);
        } else {
            const ua = navigator.userAgent.toLowerCase();
            util.Log(`userAgent = ${ua}`);

            // 纯血鸿蒙判断需放在 Android 之前，因为部分老鸿蒙 UA 含 android
            if (ua.includes('openharmony')) {
                util.Log('HarmonyOS');
                location.href = shareUrl;
            } else if (ua.includes('android')) {
                util.Log('Android');
                confirm(shareUrl);
            } else if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod') || ua.includes('mac')) {
                util.Log('iOS');
                location.href = shareUrl;
            } else {
                console.error('不支持的平台');

                return false;
            }
        }
    } catch (error) {
        console.error(error);
    }

    return true;
}

const Operation = {
    getPlayerProfile: '&Operation=getPlayerProfile',
    requestAuth: '&Operation=requestAuth',
    PlayerAuth: '&Operation=PlayerAuth',
    backToHLDDZ: '&Operation=backToHLDDZ',
    showRewardedVideoAd: '&Operation=showRewardedVideoAd',
    shareMessage: '&Operation=shareMessage&shareId=',
    shareMessage2: '&Operation=shareMessage&shareId=30101&extraStr=',
    buyDiamond: '&Operation=buyDiamond',
    queryViewableAdCount: '&Operation=queryViewableAdCount',
    payDiamond: '&Operation=payDiamond&payDiamondId=',
    useDiamondNum: '&Operation=recommendBuyDiamond&useDiamondNum=',
    buyDiamondByShopID: '&Operation=buyDiamondByShopID&shopID=',
};

export let awaitCB: unknown;

export function HLDDZ_useDiamondNum(num: number, cb: (data: number, shopid: number) => void) {
    util.Log('AppHLDDZSDKManager: HLDDZ_useDiamondNum called.', num);
    if (jumpUrl(Operation.useDiamondNum + num)) {
        awaitCB = cb;
    }
}

export function HLDDZ_buyDiamondByShopID(id: number, cb: (data: number) => void) {
    util.Log('AppHLDDZSDKManager: HLDDZ_buyDiamondByShopID called.', id);
    if (jumpUrl(Operation.buyDiamondByShopID + id)) {
        awaitCB = cb;
    }
}

export function HLDDZ_payDiamond(id: number, billNo: string, cb: (data: number) => void) {
    util.Log('AppHLDDZSDKManager: HLDDZ_payDiamond called.');
    //const billNo = PlayerManager.Instance.HLDDZ_user.userid + Date.now();
    //10001001&billNo=
    if (jumpUrl(`${Operation.payDiamond + id}&billNo=${billNo}`)) {
        awaitCB = cb;
    }
}

export function HLDDZ_getSafeArea(): cc.Vec2 {
    return new cc.Vec2(PlayerManager.Instance.cutWidth, 40);
}

export function HLDDZ_queryViewableAdCount(cb: (data: number) => void) {
    util.Log('AppHLDDZSDKManager: HLDDZ_queryViewableAdCount called.');

    if (jumpUrl(Operation.queryViewableAdCount)) {
        awaitCB = cb;
    }
}

export function HLDDZ_PlayMusic(assetPath: string, isLoop = true): void {
    hlddzSdk.playMusic(`${BundleName}://${assetPath}`, isLoop);
}

export function HLDDZ_requestAuth(cb: (data: number) => void): void {
    util.Log('AppHLDDZSDKManager: HLDDZ_requestAuth called.');

    if (jumpUrl(Operation.requestAuth)) {
        awaitCB = cb;
    }
}

export function HLDDZ_getPlayerProfile(cb: (data: number) => void): void {
    util.Log('AppHLDDZSDKManager: HLDDZ_getPlayerProfile called.');

    if (jumpUrl(Operation.getPlayerProfile)) {
        awaitCB = cb;
    }
}

export function HLDDZ_backTo(): void {
    util.Log('AppHLDDZSDKManager: HLDDZ_backTo called.');

    jumpUrl(Operation.backToHLDDZ);
}

export function HLDDZ_showRewardedVideoAd(cb: (data: number) => void) {
    util.Log('AppHLDDZSDKManager: HLDDZ_showRewardedVideoAd called.');

    if (jumpUrl(Operation.showRewardedVideoAd)) {
        awaitCB = cb;
    }
}

export function HLDDZ_shareMessage(id: number, realShare: boolean, cb: (data: number) => void) {
    util.Log('AppHLDDZSDKManager: HLDDZ_shareMessage called.', realShare);
    let index = Math.ceil(Math.random() * 2);
    index = util.clamp(index, 1, 2);

    if (7 === id) {
        index = Math.ceil(Math.random() * 4);
        index = util.clamp(index, 1, 4);
    }

    quietLog('share', id, index);

    if (jumpUrl(`${Operation.shareMessage + (30101 - 1 + 2 * id - 2 + index)}&extraStr=`)) {
        awaitCB = cb;
    }
}

export function HLDDZ_buyDiamond(cb: (data: number) => void) {
    util.Log('AppHLDDZSDKManager: HLDDZ_buyDiamond called.');

    if (jumpUrl(Operation.buyDiamond)) {
        awaitCB = cb;
    }
}

export function HLDDZ_vibrateShort() {
    util.Log('HLDDZ_vibrateShort');
}
