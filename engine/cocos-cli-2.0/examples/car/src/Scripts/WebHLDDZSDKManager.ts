import { gameTimeout } from '@cocos/runtime/web';
import * as hlddzSdk from '../platform/music';
import { util } from '../FrameWork/Utils/util';
import { BundleName } from './Constant';
import PlayerManager from './Manager/PlayerManager';

export function HLDDZ_payDiamond(id: number, billNo: string, cb: (data: number) => void) {
    util.Log('WebHLDDZSDKManager: HLDDZ_payDiamond called.', id, billNo);
    PlayerManager.Instance.HLDDZ_user.diamondCount -= 10;
    cb(1);
}

export function HLDDZ_getSafeArea(): cc.Vec2 {
    return new cc.Vec2(90, 40);
}

export function HLDDZ_queryViewableAdCount(cb: (data: number) => void) {
    util.Log('WebHLDDZSDKManager: HLDDZ_queryViewableAdCount called.');
    cb(1);
}

export function HLDDZ_PlayMusic(assetPath: string, isLoop = true): void {
    hlddzSdk.playMusic(`${BundleName}://${assetPath}`, isLoop);
}

export function HLDDZ_requestAuth(cb: (data: number) => void): void {
    util.Log('WebHLDDZSDKManager: HLDDZ_requestAuth called.');
    cb(1);
}

export function HLDDZ_getPlayerProfile(cb: (data: number) => void): void {
    util.Log('WebHLDDZSDKManager: HLDDZ_getPlayerProfile called.');
    PlayerManager.Instance.HLDDZ_user.nickName = 'test';
    PlayerManager.Instance.HLDDZ_user.userid = 'test';
    PlayerManager.Instance.HLDDZ_user.sessionKey = 'test';
    cb(1);
}

export function HLDDZ_backTo(): void {
    util.Log('WebHLDDZSDKManager: HLDDZ_backTo called.');
}

export function HLDDZ_showRewardedVideoAd(cb: (data: number) => void) {
    util.Log('WebHLDDZSDKManager: HLDDZ_showRewardedVideoAd called.');
    cb(1);
}

export function HLDDZ_shareMessage(id: number, realShare: boolean, cb: (data: number) => void) {
    util.Log('WebHLDDZSDKManager: HLDDZ_shareMessage called.', id, realShare);
    let index = Math.ceil(Math.random() * 2);
    index = util.clamp(index, 1, 2);

    util.Log('shareId', index);
    cb(1);
}

export function HLDDZ_buyDiamond(cb: (data: number) => void) {
    util.Log('WebHLDDZSDKManager: HLDDZ_buyDiamond called.');
    cb(1);
}

export function HLDDZ_vibrateShort() {
    util.Log('HLDDZ_vibrateShort');
}

export function HLDDZ_onEnterFromShareLink(fn: () => void) {
    gameTimeout(() => {
        fn();
    }, 1000);
}

export function HLDDZ_showShareRewardsGuide() {
    util.Log('HLDDZ_showShareRewardsGuide');
}

export function HLDDZ_useDiamondNum(num: number, cb: (data: number, shopid: number) => void) {
    util.Log('WebHLDDZSDKManager: HLDDZ_useDiamondNum called.', num);
    const result = 1;
    const shopID = 1;
    cb(result, shopID);
}

export function HLDDZ_buyDiamondByShopID(id: number, cb: (data: number) => void) {
    util.Log('WebHLDDZSDKManager: HLDDZ_buyDiamondByShopID called.', id);
    PlayerManager.Instance.HLDDZ_user.diamondCount += 300;
    const result = 1;

    cb(result);
}
