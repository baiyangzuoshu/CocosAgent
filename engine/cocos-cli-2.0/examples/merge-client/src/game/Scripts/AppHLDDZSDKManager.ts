import { ResManager } from '../FrameWork/manager/ResManager';
import { ShareID } from './Config/Constant';
import PlayerManager from './Manager/PlayerManager';
import type { CPBuyResult } from './Config/types';

function jumpUrl(url: string) {
    console.log(`url = ${url}`);

    const shareUrl = `fakelink://${url}`;
    console.log(`shareUrl = ${shareUrl}`);
    const ex = window.external as unknown as { sendGameFakeUrl: (data: string) => void };
    try {
        if (ex && ex.sendGameFakeUrl) {
            console.log('PC');
            ex.sendGameFakeUrl(shareUrl);
        } else {
            const ua = navigator.userAgent.toLowerCase();
            console.log(`userAgent = ${ua}`);
            if (ua.includes('openharmony')) {
                console.log('HarmonyOS');
                location.href = shareUrl;
            } else if (ua.includes('android')) {
                console.log('Android');
                confirm(shareUrl);
            } else if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod') || ua.includes('mac')) {
                console.log('iOS');
                location.href = shareUrl;
            } else {
                console.error('没有找到平台');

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
    skipGame: '&Operation=FromCPGameJumpDDZFakeLink&fakeLinkUrlId=25122101',
    OnKeyCodeBackResult: '&Operation=OnKeyCodeBackResult&action=',
};

function getAppShareID(id: number): number {
    return ShareID['App'][id - 1] ?? ShareID['App'][0];
}

export let awaitCB: unknown;

export function HLDDZ_OnKeyCodeBackResult(ret: number) {
    if (jumpUrl(Operation.OnKeyCodeBackResult + ret)) {
        console.log('AppHLDDZSDKManager: HLDDZ_OnKeyCodeBackResult called.', ret);
    }
}

export async function HLDDZ_PlayMusic(assetPath: string, isLoop = true): Promise<void> {
    const audioClip = (await ResManager.Instance.IE_GetAsset('BundleDWCSZ', assetPath, cc.AudioClip)) as cc.AudioClip;
    if (!audioClip) {
        console.error('PlayMusic clip === null', assetPath);
        return;
    }

    const audioEngine = cc.audioEngine as typeof cc.audioEngine & {
        playMusic(clip: cc.AudioClip, loop: boolean): number;
    };
    audioEngine.playMusic(audioClip, isLoop);
}

export function HLDDZ_StopMusic(): void {
    cc.audioEngine.stopMusic();
}

export function HLDDZ_rankUpdate(
    data: { scoreKey: string; score: number; subScoreKey: number },
    cb: (data: string) => void,
) {
    console.log('AppHLDDZSDKManager: HLDDZ_rankUpdate called.', data);
    cb('1');
}

export function HLDDZ_rankGetScore(data: { scoreKey: string; subScoreKey: number }, cb: (data: string) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_rankGetScore called.', data);
    cb('1');
}

export function HLDDZ_rankCreateChallenge(data: { scoreKey: string; subScoreKey: number }, cb: (data: string) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_rankCreateChallenge called.', data);
    cb('1');
}

export function HLDDZ_rankonChallengeStart(cb: (res: unknown) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_rankonChallengeStart called.', cb);
}

export function HLDDZ_offChallengeStart(cb: (res: unknown) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_offChallengeStart called.');
    cb('1');
}

export function HLDDZ_rankmiddleUpdate(
    data: { scoreKey: string; score: number; subScoreKey: number },
    cb: (data: string) => void,
) {
    console.log('AppHLDDZSDKManager: HLDDZ_rankmiddleUpdate called.', data);
    cb('1');
}

export function HLDDZ_rankAbort(cb: (data: string) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_rankAbort called.');
    cb('1');
}

export function HLDDZ_skipGame(): void {
    console.log('AppHLDDZSDKManager: HLDDZ_skipGame called.');
    if (jumpUrl(Operation.skipGame)) {
        console.log('AppHLDDZSDKManager: HLDDZ_skipGame success.');
    }
}

export function HLDDZ_getExtraStr(cb: (data: string) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_getExtraStr called.');
    cb('');
}

export function HLDDZ_useDiamondNum(num: number, cb: (data: number, ret: CPBuyResult) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_useDiamondNum called.', num);
    if (jumpUrl(Operation.useDiamondNum + num)) {
        awaitCB = cb;
    }
}

export function HLDDZ_buyDiamondByShopID(id: number, cb: (data: number) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_buyDiamondByShopID called.', id);
    if (jumpUrl(Operation.buyDiamondByShopID + id)) {
        awaitCB = cb;
    }
}

export function HLDDZ_payDiamond(id: number, billNo: string, cb: (data: number) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_payDiamond called.');
    if (jumpUrl(`${Operation.payDiamond + id}&billNo=${billNo}`)) {
        awaitCB = cb;
    }
}

export function HLDDZ_getSafeArea(): cc.Vec2 {
    return new cc.Vec2(PlayerManager.getInstance().cutWidth, 40);
}

export function HLDDZ_queryViewableAdCount(cb: (data: number) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_queryViewableAdCount called.');

    if (jumpUrl(Operation.queryViewableAdCount)) {
        awaitCB = cb;
    }
}

export function HLDDZ_requestAuth(cb: (data: number) => void): void {
    console.log('AppHLDDZSDKManager: HLDDZ_requestAuth called.');

    if (jumpUrl(Operation.requestAuth)) {
        awaitCB = cb;
    }
}

export function HLDDZ_getCPGameFPSById(_cpId: number): Promise<number> {
    return Promise.resolve(0); //hlddzSdk.getCPGameFPSById(_cpId);
}

export function HLDDZ_getPlayerProfile(cb: (data: number) => void): void {
    console.log('AppHLDDZSDKManager: HLDDZ_getPlayerProfile called.');

    if (jumpUrl(Operation.getPlayerProfile)) {
        awaitCB = cb;
    }
}

export function HLDDZ_backTo(): void {
    console.log('AppHLDDZSDKManager: HLDDZ_backTo called.');

    jumpUrl(Operation.backToHLDDZ);
}

export function HLDDZ_onKeyCodeBack(_fn: (() => void) | null): void {
    //hlddzSdk.onKeyCodeBack(_fn);
}

export function HLDDZ_showRewardedVideoAd(cb: (data: number) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_showRewardedVideoAd called.');

    if (jumpUrl(Operation.showRewardedVideoAd)) {
        awaitCB = cb;
    }
}

export function HLDDZ_shareMessage(
    id: number,
    data: { realShare: boolean; rankName: string },
    cb: (data: number) => void,
) {
    console.log('AppHLDDZSDKManager: HLDDZ_shareMessage called.', data.realShare, data.rankName);
    const index = getAppShareID(id);

    console.warn('share', id, index);

    if (jumpUrl(`${Operation.shareMessage + index}&extraStr=`)) {
        awaitCB = cb;
    }
}

export function HLDDZ_shareMessage2(data: {
    id: number;
    realShare: boolean;
    extraStr: string;
    shareParams?: string;
    cb: (data: number) => void;
}) {
    const { id, realShare, extraStr, shareParams = '', cb } = data;
    console.log('AppHLDDZSDKManager: HLDDZ_shareMessage called.', realShare);
    const index = getAppShareID(id);

    console.warn('share', id, index);
    if (jumpUrl(`${Operation.shareMessage + index}&extraStr=${extraStr}&shareParams=${shareParams}`)) {
        awaitCB = cb;
    }
}

export function HLDDZ_buyDiamond(cb: (data: number) => void) {
    console.log('AppHLDDZSDKManager: HLDDZ_buyDiamond called.');

    if (jumpUrl(Operation.buyDiamond)) {
        awaitCB = cb;
    }
}

export function HLDDZ_vibrateShort() {
    //   0=Selection, 1=Success, 2=Warning, 3=Failure,
    //   4=LightImpact, 5=MediumImpact, 6=HeavyImpact
    //hlddzSdk.gameHaptic('medium');
}
