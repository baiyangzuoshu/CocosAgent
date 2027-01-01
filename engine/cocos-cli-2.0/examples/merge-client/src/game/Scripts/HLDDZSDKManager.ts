import * as hlddzSdk from '../../host';
import { platform } from '../../host';
declare const wx: {
    getRankManager(): Record<string, (data: unknown) => void>;
};
import { __HLDDZ_APP__, __HLDDZ_MINA__ } from '../sdk/hlddz-sdk';
import { cpConfig } from '../cp.config';
import { SoundManager } from '../FrameWork/manager/SoundManager';
import { HapticStyle, ShareID } from './Config/Constant';
import PlayerManager from './Manager/PlayerManager';
import type { CPBuyResult } from './Config/types';

const STAMINA_RESTORED_TEMPLATE_ID = 'KVK3rhJdOL2fvohLXc10hVBCw5CS1iLMC-_rdNM8TZk';

export type HLDDZSubscribeMessageResult = 'accept' | 'reject' | 'ban' | 'filter' | 'fail' | 'unsupported' | 'unknown';

export type HLDDZSubscribeMessageSettingStatus =
    | 'accept'
    | 'reject'
    | 'ban'
    | 'filter'
    | 'unset'
    | 'unknown'
    | 'unsupported';

export type HLDDZSubscribeMessageSettings = {
    mainSwitch: boolean | null;
    templateStatus: HLDDZSubscribeMessageSettingStatus;
};

type SubscribeMessageResponse = Record<string, string>;

type SubscribeMessageOptions = {
    tmplIds: string[];
    success: (res: SubscribeMessageResponse) => void;
    fail: (_err: unknown) => void;
};

type SubscribeSettingsResponse = {
    authSetting?: Record<string, boolean>;
    subscriptionsSetting?: {
        mainSwitch?: boolean;
        itemSettings?: Record<string, string>;
    };
};

type GetSettingOptions = {
    withSubscriptions: true;
    success: (res: SubscribeSettingsResponse) => void;
    fail: (_err: unknown) => void;
};

type SubscribeMessageApi = {
    requestSubscribeMessage?: (options: SubscribeMessageOptions) => void;
    getSetting?: (options: GetSettingOptions) => void;
};

function getMinaShareID(id: number): string {
    return ShareID['Mina'][id - 1] ?? ShareID['Mina'][0];
}

function getShareMessageText(id: number): string {
    if (__HLDDZ_MINA__) return getMinaShareID(id);
    if (__HLDDZ_APP__) return String(ShareID['App'][id - 1] ?? ShareID['App'][0]);
    return getMinaShareID(id);
}

export async function HLDDZ_skipGame() {
    const sdk = hlddzSdk as typeof hlddzSdk & { runFakeLink?: (url: string) => Promise<void> };
    if (!sdk.runFakeLink) {
        return;
    }

    const url = '&Operation=OpenActivityCenter&Tab=1&ContentID=1086';
    await sdk.runFakeLink(url);
}

export async function HLDDZ_getExtraStr(cb: (data: string) => void) {
    const x = hlddzSdk.getExtraStr();
    cb(x);
}
export function HLDDZ_PlayMusic(assetPath: string, isLoop = true): void {
    const url = 'BundleDWCSZ';
    hlddzSdk.playMusic(`${url}://${assetPath}`, isLoop);
}

export function HLDDZ_StopMusic(): void {
    hlddzSdk.stopMusic();
}
export async function HLDDZ_useDiamondNum(num: number, cb: (data: number, ret: CPBuyResult) => void) {
    const myPromise = await hlddzSdk.recommendBuyDiamond(num);

    myPromise.inspect((x: hlddzSdk.RecommendBuyResult) => {
        cb(1, { shopid: x.shopid, lacknum: x.lacknum, chargePrice: x.chargePrice, getDiamondNum: x.getDiamondNum });
    });
    myPromise.inspectErr(_err => {
        cb(0, { shopid: 0, lacknum: 0, chargePrice: 0, getDiamondNum: 0 });
    });
}

export async function HLDDZ_buyDiamondByShopID(id: number, cb: (data: number) => void) {
    const myPromise = await hlddzSdk.buyDiamondByShopID(id);

    myPromise.inspect(() => {
        cb(1);
    });
    myPromise.inspectErr((_err: { message: string }) => {
        cb(0);
    });
}

export async function HLDDZ_payDiamond(id: number, billNo: string, cb: (data: number) => void) {
    const options = { payDiamondId: id, billNo };

    const myPromise = await hlddzSdk.payDiamond(cpConfig.cpId, options);

    myPromise.inspect((x: number) => {
        PlayerManager.getInstance().HLDDZ_user.diamondCount = x;
        cb(1);
    });
    myPromise.inspectErr((_err: unknown) => {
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

export function HLDDZ_onKeyCodeBack(_fn: (() => void) | null): void {
    hlddzSdk.onKeyCodeBack(_fn);
}

export async function HLDDZ_queryViewableAdCount(cb: (data: number) => void) {
    const ret = await hlddzSdk.queryViewableAdCount();
    if (ret.isOk() && ret.unwrap() === 1) {
        // 能看广告，展示入口
        cb(1);
        console.warn('HLDDZ_queryViewableAdCount 1');
    }
    console.warn('HLDDZ_queryViewableAdCount 0');
}

export async function HLDDZ_requestAuth(cb: (data: number) => void) {
    try {
        const myPromise = await hlddzSdk.requestAuth(cpConfig.cpId);

        myPromise.inspect((x: hlddzSdk.PlayerAuth) => {
            PlayerManager.getInstance().HLDDZ_user.sessionKey = x.sessionKey;
            PlayerManager.getInstance().HLDDZ_user.userid = x.userid;
            PlayerManager.getInstance().netType = x.netType;
            PlayerManager.getInstance().canBuyDiamond = x.canBuyDiamond;
            PlayerManager.getInstance().musicOn = x.musicOn;
            PlayerManager.getInstance().soundEffectOn = x.soundEffectOn;
            const auth = x as hlddzSdk.PlayerAuth & { expStrategies?: number[]; expStrategy?: number };
            PlayerManager.getInstance().expStrategies =
                auth.expStrategies || (auth.expStrategy ? [auth.expStrategy] : []);
            PlayerManager.getInstance().extraStr = x.extraStr;

            SoundManager.Instance.SetMusicMute(x.musicOn === 1);
            SoundManager.Instance.SetSoundMute(x.soundEffectOn === 1);
            cb(1);
        });
        myPromise.inspectErr((_err: unknown) => {
            cb(0);
        });
    } catch {
        cb(0);
    }
}

export function HLDDZ_getCPGameFPSById(cpId: number): Promise<number> {
    return hlddzSdk.getCPGameFPSById(cpId);
}

export async function HLDDZ_getDeviceBaseInfo() {
    const ret = await hlddzSdk.getDeviceBaseInfo();
    if (ret.isOk()) {
        return ret.unwrap();
    }
    return null;
}

export async function HLDDZ_getPlayerProfile(cb: (data: number) => void) {
    const data = (await hlddzSdk.getPlayerProfile()).unwrap();

    PlayerManager.getInstance().HLDDZ_user.accountType = data.accountType;
    PlayerManager.getInstance().HLDDZ_user.clientType = data.clientType;
    PlayerManager.getInstance().HLDDZ_user.avatarUrl = data.avatarUrl;
    PlayerManager.getInstance().HLDDZ_user.diamondCount = data.diamondCount;
    PlayerManager.getInstance().HLDDZ_user.nickName = data.nickName;
    console.warn('avatarUrl:', PlayerManager.getInstance().HLDDZ_user);
    cb(1);
}

export async function HLDDZ_showRewardedVideoAd(cb: (data: number) => void) {
    const myPromise = await hlddzSdk.showRewardedVideoAd();

    myPromise.inspect(() => {
        cb(1);
    });

    myPromise.inspectErr((_err: { message: string }) => {
        cb(0);
    });
}

export async function HLDDZ_shareMessage(
    id: number,
    data: { realShare: boolean; rankName: string },
    cb: (data: number) => void,
) {
    const text = getShareMessageText(id);

    const ret =
        data.rankName !== '' ? { realShare: data.realShare, rankName: data.rankName } : { realShare: data.realShare };
    const myPromise = await hlddzSdk.shareMessage(text, ret);

    myPromise.inspect(() => {
        cb(1);
    });
    myPromise.inspectErr((_err: { message: string }) => {
        cb(0);
    });
}

export async function HLDDZ_shareMessage2(data: {
    id: number;
    realShare: boolean;
    extraStr: string;
    shareParams?: string;
    cb: (data: number) => void;
}) {
    const { id, realShare, extraStr, shareParams, cb } = data;
    const text = getShareMessageText(id);

    const params = shareParams ? { realShare, extraStr, shareParams } : { realShare, extraStr };
    const myPromise = await hlddzSdk.shareMessage(text, params);

    myPromise.inspect(() => {
        cb(1);
    });
    myPromise.inspectErr((_err: { message: string }) => {
        cb(0);
    });
}

export async function HLDDZ_buyDiamond(cb: (data: number) => void) {
    const myPromise = await hlddzSdk.buyDiamond();

    myPromise.inspect(() => {
        cb(1);
    });
    myPromise.inspectErr((_err: { message: string }) => {
        cb(0);
    });
}

export function HLDDZ_vibrateShort(style: HapticStyle = HapticStyle.Medium): void {
    hlddzSdk.gameHaptic(style);
}

export function HLDDZ_requestStaminaRestoredSubscribe(cb: (result: HLDDZSubscribeMessageResult) => void): void {
    if (!platform.isMiniGame() || typeof wx === 'undefined') {
        cb('unsupported');
        return;
    }

    const miniGameApi = wx as typeof wx & SubscribeMessageApi;
    if (!miniGameApi.requestSubscribeMessage) {
        cb('unsupported');
        return;
    }

    miniGameApi.requestSubscribeMessage({
        tmplIds: [STAMINA_RESTORED_TEMPLATE_ID],
        success: res => {
            const result = res[STAMINA_RESTORED_TEMPLATE_ID];
            if (result === 'accept' || result === 'reject' || result === 'ban' || result === 'filter') {
                cb(result);
            } else {
                cb('unknown');
            }
        },
        fail: () => cb('fail'),
    });
}

export function HLDDZ_getStaminaRestoredSubscribeSetting(cb: (settings: HLDDZSubscribeMessageSettings) => void): void {
    if (!platform.isMiniGame() || typeof wx === 'undefined') {
        cb({ mainSwitch: null, templateStatus: 'unsupported' });
        return;
    }

    const miniGameApi = wx as unknown as SubscribeMessageApi;
    if (!miniGameApi.getSetting) {
        cb({ mainSwitch: null, templateStatus: 'unsupported' });
        return;
    }

    miniGameApi.getSetting({
        withSubscriptions: true,
        success: res => {
            console.warn('miniGameApi.authSetting ', res.authSetting);
            console.warn('miniGameApi.subscriptionsSetting ', res.subscriptionsSetting);
            const subscriptionsSetting = res.subscriptionsSetting;
            if (!subscriptionsSetting) {
                cb({ mainSwitch: null, templateStatus: 'unknown' });
                return;
            }

            const templateStatus = subscriptionsSetting.itemSettings?.[STAMINA_RESTORED_TEMPLATE_ID];
            if (
                templateStatus === 'accept' ||
                templateStatus === 'reject' ||
                templateStatus === 'ban' ||
                templateStatus === 'filter'
            ) {
                cb({
                    mainSwitch:
                        typeof subscriptionsSetting.mainSwitch === 'boolean' ? subscriptionsSetting.mainSwitch : null,
                    templateStatus,
                });
                return;
            }

            cb({
                mainSwitch:
                    typeof subscriptionsSetting.mainSwitch === 'boolean' ? subscriptionsSetting.mainSwitch : null,
                templateStatus: templateStatus === undefined ? 'unset' : 'unknown',
            });
        },
        fail: () => cb({ mainSwitch: null, templateStatus: 'unknown' }),
    });
}

export async function HLDDZ_onEnterFromShareLink(fn: () => void) {
    hlddzSdk.onEnterFromShareLink(fn);
}

export async function HLDDZ_showShareRewardsGuide() {
    hlddzSdk.showShareRewardsGuide();
}

export async function HLDDZ_rankUpdate(
    data: { scoreKey: string; score: number; subScoreKey: number },
    cb: (data: string) => void,
) {
    if (platform.isMiniGame()) {
        const rankManager = wx.getRankManager();
        rankManager.update({
            scoreKey: data.scoreKey,
            score: data.score * 1000,
            subScoreKey: data.subScoreKey,
            success(_res: unknown) {
                cb('1');
            },
            fail(_err: unknown) {
                cb('0');
            },
        });
    }
}

export async function HLDDZ_rankGetScore(data: { scoreKey: string; subScoreKey: number }, cb: (data: string) => void) {
    if (platform.isMiniGame()) {
        const rankManager = wx.getRankManager();
        rankManager.getScore({
            scoreKeys: [data.scoreKey],
            periodType: 1,
            success(_res: unknown) {
                cb('1');
            },
        });
    }
}

export async function HLDDZ_rankCreateChallenge(
    data: { scoreKey: string; subScoreKey: number },
    cb: (data: string) => void,
) {
    if (platform.isMiniGame()) {
        wx.getRankManager().createChallenge({
            scoreKey: data.scoreKey,
            subScoreKey: data.subScoreKey,
            success(_res: unknown) {
                cb('1');
            },
            fail(_err: unknown) {
                cb('0');
            },
        });
    }
}

export async function HLDDZ_rankonChallengeStart(cb: (res: unknown) => void) {
    if (platform.isMiniGame()) {
        const rankManager = wx.getRankManager();
        rankManager.onChallengeStart(cb);
    }
}

export async function HLDDZ_offChallengeStart(cb: (res: unknown) => void) {
    if (platform.isMiniGame()) {
        const rankManager = wx.getRankManager();
        rankManager.offChallengeStart(cb);
    }
}

export async function HLDDZ_rankmiddleUpdate(
    data: { scoreKey: string; score: number; subScoreKey: number },
    cb: (data: string) => void,
) {
    if (platform.isMiniGame()) {
        wx.getRankManager().middleUpdate({
            scoreKey: data.scoreKey,
            score: data.score * 1000,
            success(_res: unknown) {
                cb('1');
            },
            fail(_err: unknown) {
                cb('0');
            },
        });
    }
}

export async function HLDDZ_rankAbort(cb: (data: string) => void) {
    if (platform.isMiniGame()) {
        wx.getRankManager().abort({
            success(_res: unknown) {
                cb('1');
            },
            fail(_err: unknown) {
                cb('0');
            },
        });
    }
}

export async function HLDDZ_OnKeyCodeBackResult(_ret: number) {}
