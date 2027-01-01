//import { platform } from 'minigame-std';
import { __HLDDZ_APP__, __HLDDZ_CP_DEV__, __HLDDZ_MINA__, __MINIGAME_STD_MINA__, platform } from "../sdk/hlddz-sdk";
import PlayerManager from './Manager/PlayerManager';
import type { CPBuyResult } from './types';
import * as WebHLDDZSDKManager from './WebHLDDZSDKManager';
export default class SDKAdapter {
    private static _instance: SDKAdapter;
    private constructor() {
        //
    }
    public static getInstance(): SDKAdapter {
        if (!SDKAdapter._instance) {
            SDKAdapter._instance = new SDKAdapter();
        }
        return SDKAdapter._instance;
    }
    isMiniPCGame() {
        return __HLDDZ_MINA__ && (platform.isMiniGameWin() || platform.isMiniGameMac());
    }
    public isWebDev() {
        return __HLDDZ_CP_DEV__;
    }
    public isApp() {
        return __HLDDZ_APP__;
    }
    public isMini() {
        return __HLDDZ_MINA__;
    }
    isMiniGame() {
        return __HLDDZ_MINA__;
    }
    isAppGame() {
        return __HLDDZ_APP__;
    }
    isAppIOS() {
        return true;
    }
    isWebGame() {
        return __HLDDZ_CP_DEV__;
    }
    isTestGame() {
        return false;
    }
    public isAppHarmonyGame() {
        if (__HLDDZ_APP__) {
            const ua = navigator.userAgent.toLowerCase();
            if (ua.includes('openharmony')) {
                return true;
            }
        }
        return false;
    }
    HLDDZ_PlayMusic(assetPath: string, isLoop = true) {
        WebHLDDZSDKManager.HLDDZ_PlayMusic(assetPath, isLoop);
    }
    HLDDZ_getExtraStr(cb: (data: string) => void) {
        return WebHLDDZSDKManager.HLDDZ_getExtraStr(cb);
    }
    HLDDZ_requestAuth(cb: (data: number) => void) {
        return WebHLDDZSDKManager.HLDDZ_requestAuth(cb);
    }
    HLDDZ_getPlayerProfile(cb: (data: number) => void) {
        return WebHLDDZSDKManager.HLDDZ_getPlayerProfile(cb);
    }
    HLDDZ_showRewardedVideoAd(cb: (data: number) => void) {
        return WebHLDDZSDKManager.HLDDZ_showRewardedVideoAd(cb);
    }
    HLDDZ_shareMessage(id: number, data: { realShare: boolean; rankName: string }, cb: (data: number) => void) {
        return WebHLDDZSDKManager.HLDDZ_shareMessage(id, data, cb);
    }
    HLDDZ_shareMessage2(data: {
        id: number;
        realShare: boolean;
        extraStr: string;
        shareParams?: string;
        cb: (data: number) => void;
    }) {
        return WebHLDDZSDKManager.HLDDZ_shareMessage2(data);
    }
    HLDDZ_buyDiamond(cb: (data: number) => void) {
        return WebHLDDZSDKManager.HLDDZ_buyDiamond(cb);
    }
    HLDDZ_backTo() {
        return WebHLDDZSDKManager.HLDDZ_backTo();
    }
    HLDDZ_queryViewableAdCount(cb: (data: number) => void) {
        return WebHLDDZSDKManager.HLDDZ_queryViewableAdCount(cb);
    }
    HLDDZ_payDiamond(id: number, billNo: string, cb: (data: number) => void) {
        return WebHLDDZSDKManager.HLDDZ_payDiamond(id, billNo, cb);
    }
    HLDDZ_vibrateShort() {
        return WebHLDDZSDKManager.HLDDZ_vibrateShort();
    }
    HLDDZ_getSafeArea(): cc.Vec2 {
        return WebHLDDZSDKManager.HLDDZ_getSafeArea();
    }
    HLDDZ_OnKeyCodeBackResult(ret: number): void {
        WebHLDDZSDKManager.HLDDZ_OnKeyCodeBackResult(ret);
    }
    HLDDZ_onEnterFromShareLink(fn: () => void) {
        // 仅小游戏宿主分派此回调。
    }
    HLDDZ_showShareRewardsGuide() {
        // 仅小游戏宿主分派此回调。
    }
    HLDDZ_useDiamondNum(num: number, cb: (data: number, ret: CPBuyResult) => void) {
        return WebHLDDZSDKManager.HLDDZ_useDiamondNum(num, cb);
    }
    HLDDZ_buyDiamondByShopID(id: number, cb: (data: number) => void) {
        return WebHLDDZSDKManager.HLDDZ_buyDiamondByShopID(id, cb);
    }
    HLDDZ_skipGame() {
        return WebHLDDZSDKManager.HLDDZ_skipGame();
    }
}
