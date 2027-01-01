import { ResManager } from '../FrameWork/manager/ResManager';
import { HapticStyle } from './Config/Constant';
import PlayerManager from './Manager/PlayerManager';
import type { CPBuyResult } from './Config/types';
import type { HLDDZSubscribeMessageResult, HLDDZSubscribeMessageSettings } from './HLDDZSDKManager';
import type { DeviceBaseInfo } from '../sdk/hlddz-sdk';

export function HLDDZ_OnKeyCodeBackResult(_ret: number) {}

export function HLDDZ_rankUpdate(
    _data: { scoreKey: string; score: number; subScoreKey: number },
    cb: (data: string) => void,
) {
    cb('1');
}

export function HLDDZ_rankGetScore(_data: { scoreKey: string; subScoreKey: number }, cb: (data: string) => void) {
    cb('1');
}

export function HLDDZ_rankCreateChallenge(
    _data: { scoreKey: string; subScoreKey: number },
    cb: (data: string) => void,
) {
    cb('1');
}

export function HLDDZ_rankonChallengeStart(_cb: (res: unknown) => void) {}

export function HLDDZ_offChallengeStart(cb: (res: unknown) => void) {
    cb('1');
}

export function HLDDZ_rankmiddleUpdate(
    _data: { scoreKey: string; score: number; subScoreKey: number },
    cb: (data: string) => void,
) {
    cb('1');
}

export function HLDDZ_rankAbort(cb: (data: string) => void) {
    cb('1');
}

export function HLDDZ_skipGame(): void {}

export function HLDDZ_getExtraStr(cb: (data: string) => void) {
    cb('');
}

export function HLDDZ_payDiamond(_id: number, _billNo: string, cb: (data: number) => void) {
    PlayerManager.getInstance().HLDDZ_user.diamondCount -= 10;
    cb(1);
}

export function HLDDZ_getSafeArea(): cc.Vec2 {
    return new cc.Vec2(90, 40);
}

export function HLDDZ_queryViewableAdCount(cb: (data: number) => void) {
    cb(1);
}

export function HLDDZ_requestAuth(cb: (data: number) => void): void {
    cb(1);
}

export function HLDDZ_getCPGameFPSById(_cpId: number): Promise<number> {
    return Promise.resolve(60);
}

export async function HLDDZ_getDeviceBaseInfo(): Promise<DeviceBaseInfo | null> {
    return {
        cpu: 'unknown',
        memoryMB: 0,
        deviceGear: 'mid',
    };
}

export function HLDDZ_getPlayerProfile(cb: (data: number) => void): void {
    PlayerManager.getInstance().HLDDZ_user.nickName = 'test';
    PlayerManager.getInstance().HLDDZ_user.userid = 'test';
    cb(1);
}

export function HLDDZ_backTo(): void {}

export function HLDDZ_onKeyCodeBack(_fn: (() => void) | null): void {}

export function HLDDZ_showRewardedVideoAd(cb: (data: number) => void) {
    cb(1);
}

export function HLDDZ_shareMessage(
    _id: number,
    _data: { realShare: boolean; rankName: string },
    cb: (data: number) => void,
) {
    cb(1);
}

export function HLDDZ_shareMessage2(data: {
    id: number;
    realShare: boolean;
    extraStr: string;
    shareParams?: string;
    cb: (data: number) => void;
}) {
    const { cb } = data;
    cb(1);
}

export function HLDDZ_buyDiamond(cb: (data: number) => void) {
    cb(1);
}

export function HLDDZ_vibrateShort(_style: HapticStyle = HapticStyle.Medium) {}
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
export function HLDDZ_onEnterFromShareLink(fn: () => void) {
    setTimeout(() => {
        fn();
    }, 1000);
}

export function HLDDZ_showShareRewardsGuide() {}

export function HLDDZ_useDiamondNum(_num: number, cb: (data: number, ret: CPBuyResult) => void) {
    const result = 1;
    const shopID = { shopid: 1, lacknum: 1, chargePrice: 1, getDiamondNum: 1 };
    cb(result, shopID);
}

export function HLDDZ_buyDiamondByShopID(_id: number, cb: (data: number) => void) {
    PlayerManager.getInstance().HLDDZ_user.diamondCount += 30000;
    const result = 1;

    cb(result);
}

export function HLDDZ_requestStaminaRestoredSubscribe(cb: (result: HLDDZSubscribeMessageResult) => void): void {
    cb('accept');
}

export function HLDDZ_getStaminaRestoredSubscribeSetting(cb: (settings: HLDDZSubscribeMessageSettings) => void): void {
    cb({ mainSwitch: true, templateStatus: 'accept' });
}
