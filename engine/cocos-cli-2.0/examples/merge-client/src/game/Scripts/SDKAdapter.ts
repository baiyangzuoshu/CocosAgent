import { EventManager } from '../FrameWork/manager/EventManager';
import LoadRemoteManager from '../FrameWork/manager/LoadRemoteManager';
import { SoundManager } from '../FrameWork/manager/SoundManager';
import { ResManager } from '../FrameWork/manager/ResManager';
import { UIManager } from '../FrameWork/manager/UIManager';
import { UIControllerName, UIEventName } from './Config/UIEventName';
import { NetManager } from './Net/NetManager';
import { ServiceName, HapticStyle, MusicID, AccountType } from './Config/Constant';
import * as AppHLDDZSDKManager from './AppHLDDZSDKManager';
import * as HLDDZSDKManager from './HLDDZSDKManager';
import { ServiceLocator } from '../FrameWork/ServiceLocator';
import type { IJsonService } from './Service/JsonService';
import PlayerManager from './Manager/PlayerManager';
import type { CPBuyResult } from './Config/types';
import type { DeviceBaseInfo } from '../sdk/hlddz-sdk';
import * as WebHLDDZSDKManager from './WebHLDDZSDKManager';
import GameRuntimeResourceCleaner from './Game/GameRuntimeResourceCleaner';
import { __HLDDZ_MINA__, platform, __HLDDZ_CP_DEV__, __HLDDZ_APP__ } from '../sdk/hlddz-sdk';

export interface HLDDZMenuButtonRect {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
}

export interface HLDDZScreenInfo {
    screenWidth: number;
    screenHeight: number;
    pixelRatio: number;
}

declare const wx: {
    getMenuButtonBoundingClientRect?: () => HLDDZMenuButtonRect | null | undefined;
    getSystemInfoSync?: () => {
        platform?: string;
        screenWidth?: number;
        screenHeight?: number;
        pixelRatio?: number;
    };
};

export default class SDKAdapter {
    private static _instance: SDKAdapter;
    private currentMusicPath = MusicID['main'];
    private currentMusicLoop = true;
    private exitStarted = false;
    private resumeMusicTimer: ReturnType<typeof setTimeout> | null = null;

    private constructor() {
        //
    }

    public static getInstance(): SDKAdapter {
        if (!SDKAdapter._instance) {
            SDKAdapter._instance = new SDKAdapter();
        }
        return SDKAdapter._instance;
    }

    public beginGameEntry(): void {
        this.exitStarted = false;
        LoadRemoteManager.getInstance().beginGameEntry();
    }

    isMiniPCGame() {
        if (!__HLDDZ_MINA__ || typeof wx === 'undefined') return false;
        const platformName = wx.getSystemInfoSync?.()?.platform?.toLowerCase();
        return platformName === 'windows' || platformName === 'mac';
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

    HLDDZ_PlayMusic(assetPath: string, isLoop = true): void {
        if (this.exitStarted) return;
        this.currentMusicPath = assetPath;
        this.currentMusicLoop = isLoop;
        const soundManager = SoundManager.Instance;
        if (soundManager && !soundManager.GetMusicMute()) {
            return;
        }

        if (__HLDDZ_APP__) {
            HLDDZSDKManager.HLDDZ_PlayMusic(assetPath, isLoop);
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_PlayMusic(assetPath, isLoop);
        } else {
            WebHLDDZSDKManager.HLDDZ_PlayMusic(assetPath, isLoop);
        }
    }

    HLDDZ_StopMusic(): void {
        if (__HLDDZ_APP__) {
            HLDDZSDKManager.HLDDZ_StopMusic();
        } else if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_StopMusic();
        } else {
            WebHLDDZSDKManager.HLDDZ_StopMusic();
        }
    }

    HLDDZ_ResumeMusic(): void {
        if (this.exitStarted) return;
        if (this.resumeMusicTimer !== null) clearTimeout(this.resumeMusicTimer);
        this.resumeMusicTimer = setTimeout(() => {
            this.resumeMusicTimer = null;
            if (this.exitStarted) return;
            cc.audioEngine.setMusicVolume(1);
            cc.audioEngine.setEffectsVolume(1);
            cc.audioEngine.resumeMusic();
            console.warn('从后台回来，恢复音乐', this.currentMusicPath, this.currentMusicLoop);
            this.HLDDZ_PlayMusic(this.currentMusicPath, this.currentMusicLoop);
        }, 2000);
    }

    HLDDZ_SetMusicMute(isMute: boolean): void {
        const soundManager = SoundManager.Instance;
        if (soundManager) {
            soundManager.SetMusicMute(isMute);
        }
        if (isMute) {
            this.HLDDZ_PlayMusic(this.currentMusicPath, this.currentMusicLoop);
        } else {
            this.HLDDZ_StopMusic();
        }
    }

    HLDDZ_getExtraStr(cb: (data: string) => void) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_getExtraStr(cb);
    }

    HLDDZ_requestAuth(cb: (data: number) => void) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_requestAuth(cb);
    }

    HLDDZ_getCPGameFPSById(cpId: number): Promise<number> {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_getCPGameFPSById(cpId);
    }

    HLDDZ_getDeviceBaseInfo(): Promise<DeviceBaseInfo | null> {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_getDeviceBaseInfo();
    }

    HLDDZ_getPlayerProfile(cb: (data: number) => void) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_getPlayerProfile(cb);
    }

    HLDDZ_showRewardedVideoAd(cb: (data: number) => void) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_showRewardedVideoAd(cb);
    }

    HLDDZ_shareMessage(id: number, data: { realShare: boolean; rankName: string }, cb: (data: number) => void) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_shareMessage(id, data, cb);
    }

    HLDDZ_shareMessage2(data: {
        id: number;
        realShare: boolean;
        extraStr: string;
        shareParams?: string;
        cb: (data: number) => void;
    }) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_shareMessage2(data);
    }

    HLDDZ_buyDiamond(cb: (data: number) => void) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_buyDiamond(cb);
    }

    HLDDZ_backTo() {
        const isWebDevelopment = __HLDDZ_CP_DEV__ && !__HLDDZ_MINA__ && !__HLDDZ_APP__;
        if (!__HLDDZ_MINA__ && !__HLDDZ_APP__ && !isWebDevelopment) {
            return WebHLDDZSDKManager.HLDDZ_backTo();
        }
        if (this.exitStarted) {
            return;
        }

        this.exitStarted = true;
        if (this.resumeMusicTimer !== null) {
            clearTimeout(this.resumeMusicTimer);
            this.resumeMusicTimer = null;
        }
        ResManager.Instance?.beginExit();
        try {
            PlayerManager.getInstance().clearAllIdTimestamp();
        } catch (error) {
            console.error('[SDKAdapter] timer cleanup failed before returning to host', error);
        }
        EventManager.getInstance().emitSafely(UIControllerName.UIController_prepareSDKExit);
        try {
            LoadRemoteManager.getInstance().prepareSDKExit();
        } catch (error) {
            console.error('[SDKAdapter] remote resource cleanup failed before returning to host', error);
        }
        try {
            if (ServiceLocator.has(ServiceName.Json)) {
                ServiceLocator.get<IJsonService>(ServiceName.Json).prepareSDKExit();
            }
        } catch (error) {
            console.error('[SDKAdapter] JSON loading cleanup failed before returning to host', error);
        }
        try {
            GameRuntimeResourceCleaner.releaseNow();
        } catch (error) {
            console.error('[SDKAdapter] game resource cleanup failed before returning to host', error);
        }
        try {
            UIManager.Instance?.removeAllUI();
        } catch (error) {
            console.error('[SDKAdapter] UI cleanup failed before returning to host', error);
        }
        EventManager.getInstance().clear();
        try {
            NetManager.getInstance().closeBinarySocket();
        } catch (error) {
            console.error('[SDKAdapter] socket cleanup failed before returning to host', error);
        }
        try {
            this.HLDDZ_StopMusic();
        } catch (error) {
            console.error('[SDKAdapter] music cleanup failed before returning to host', error);
        }
        try {
            cc.audioEngine.stopAllEffects();
        } catch (error) {
            console.error('[SDKAdapter] sound effect cleanup failed before returning to host', error);
        }
        if (isWebDevelopment) {
            try {
                cc.assetManager.releaseAll();
            } catch (error) {
                console.error('[SDKAdapter] Web resource reclaim simulation failed', error);
            }
        }

        return (__HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager).HLDDZ_backTo();
    }

    HLDDZ_onKeyCodeBack(fn: (() => void) | null): void {
        (__HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager).HLDDZ_onKeyCodeBack(
            fn,
        );
    }

    HLDDZ_queryViewableAdCount(cb: (data: number) => void) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_queryViewableAdCount(cb);
    }

    HLDDZ_payDiamond(id: number, billNo: string, cb: (data: number) => void) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_payDiamond(id, billNo, cb);
    }

    HLDDZ_vibrateShort(style: HapticStyle = HapticStyle.Medium) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_vibrateShort(style);
    }

    HLDDZ_getSafeArea(): cc.Vec2 {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_getSafeArea();
    }

    HLDDZ_getMenuButtonBoundingClientRect(): HLDDZMenuButtonRect | null {
        if (this.isMiniPCGame()) {
            return null;
        }
        if (typeof wx === 'undefined' || typeof wx.getMenuButtonBoundingClientRect !== 'function') {
            return null;
        }

        try {
            const rect = wx.getMenuButtonBoundingClientRect();
            if (!rect) {
                return null;
            }

            const values = [rect.left, rect.top, rect.right, rect.bottom, rect.width, rect.height];
            if (values.some(value => typeof value !== 'number' || !isFinite(value))) {
                return null;
            }
            if (rect.left < 0 || rect.top < 0 || rect.right <= rect.left || rect.bottom <= rect.top) {
                return null;
            }

            return {
                left: rect.left,
                top: rect.top,
                right: rect.right,
                bottom: rect.bottom,
                width: rect.width,
                height: rect.height,
            };
        } catch {
            return null;
        }
    }

    HLDDZ_getScreenInfo(): HLDDZScreenInfo | null {
        if (typeof wx === 'undefined' || typeof wx.getSystemInfoSync !== 'function') {
            return null;
        }

        try {
            const screenInfo = wx.getSystemInfoSync();
            const screenWidth = screenInfo?.screenWidth;
            const screenHeight = screenInfo?.screenHeight;
            const pixelRatio = screenInfo?.pixelRatio;
            if (
                typeof screenWidth !== 'number' ||
                !isFinite(screenWidth) ||
                screenWidth <= 0 ||
                typeof screenHeight !== 'number' ||
                !isFinite(screenHeight) ||
                screenHeight <= 0 ||
                typeof pixelRatio !== 'number' ||
                !isFinite(pixelRatio) ||
                pixelRatio <= 0
            ) {
                return null;
            }

            return {
                screenWidth,
                screenHeight,
                pixelRatio,
            };
        } catch {
            return null;
        }
    }

    HLDDZ_requestStaminaRestoredSubscribe(cb: (result: HLDDZSDKManager.HLDDZSubscribeMessageResult) => void): void {
        if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_requestStaminaRestoredSubscribe(cb);
            return;
        }
        if (__HLDDZ_APP__) {
            cb('unsupported');
            return;
        }
        if (__HLDDZ_CP_DEV__) {
            WebHLDDZSDKManager.HLDDZ_requestStaminaRestoredSubscribe(cb);
            return;
        }
        cb('unsupported');
    }

    HLDDZ_getStaminaRestoredSubscribeSetting(
        cb: (settings: HLDDZSDKManager.HLDDZSubscribeMessageSettings) => void,
    ): void {
        if (__HLDDZ_MINA__) {
            HLDDZSDKManager.HLDDZ_getStaminaRestoredSubscribeSetting(cb);
            return;
        }
        if (__HLDDZ_APP__) {
            cb({ mainSwitch: null, templateStatus: 'unsupported' });
            return;
        }
        if (__HLDDZ_CP_DEV__) {
            WebHLDDZSDKManager.HLDDZ_getStaminaRestoredSubscribeSetting(cb);
            return;
        }
        cb({ mainSwitch: null, templateStatus: 'unsupported' });
    }

    HLDDZ_OnKeyCodeBackResult(ret: number): void {
        (__HLDDZ_MINA__
            ? HLDDZSDKManager
            : __HLDDZ_APP__
              ? HLDDZSDKManager
              : WebHLDDZSDKManager
        ).HLDDZ_OnKeyCodeBackResult(ret);
    }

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

    HLDDZ_useDiamondNum(num: number, cb: (data: number, ret: CPBuyResult) => void) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_useDiamondNum(num, cb);
    }

    HLDDZ_buyDiamondByShopID(id: number, cb: (data: number) => void) {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_buyDiamondByShopID(id, cb);
    }

    HLDDZ_skipGame() {
        return (
            __HLDDZ_MINA__ ? HLDDZSDKManager : __HLDDZ_APP__ ? HLDDZSDKManager : WebHLDDZSDKManager
        ).HLDDZ_skipGame();
    }
}

if (__HLDDZ_APP__) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspShowRewardedVideoAd = (isSuccess: number) => {
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === isSuccess) {
            cb(1);
        } else {
            cb(-isSuccess);
        }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspqueryViewableAdCount = (canCPMiniGameAd: number) => {
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === canCPMiniGameAd) {
            cb(1);
        } else {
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
        extraStr: string,
        expKeyIdsStr: string,
    ) => {
        EventManager.getInstance().emit(
            UIEventName.UIRoot_Log,
            `rspRequestAuth sessionKey = ${sessionKey}, userId = ${userId}, netType = ${netType}, canBuyDiamond = ${canBuyDiamond}, musicOn = ${musicOn}, soundEffectOn = ${soundEffectOn}, result = ${result}, extraStr = ${extraStr}`,
        );

        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        PlayerManager.getInstance().HLDDZ_user.sessionKey = sessionKey;
        PlayerManager.getInstance().HLDDZ_user.userid = userId;
        PlayerManager.getInstance().netType = netType;
        PlayerManager.getInstance().canBuyDiamond = canBuyDiamond;
        PlayerManager.getInstance().musicOn = musicOn;
        PlayerManager.getInstance().soundEffectOn = soundEffectOn;
        PlayerManager.getInstance().extraStr = extraStr;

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
        PlayerManager.getInstance().expStrategies = expStrategies;
        if (0 === result) {
            cb(1);
        } else {
            cb(0);
        }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/max-params
    (window as any).rspGetPlayerProfile = (
        _accessToken: string,
        accessType: number,
        avatarUrl: string,
        clientType: number,
        diamondCount: number,
        nickName: string,
        _openId: number,
        _refreshToken: number,
        _uin: number,
        cutWidth: number,
    ) => {
        if (1 === accessType) {
            PlayerManager.getInstance().HLDDZ_user.accountType = AccountType.WeChat;
        } else {
            PlayerManager.getInstance().HLDDZ_user.accountType = AccountType.QQ;
        }

        if (13 === clientType) {
            PlayerManager.getInstance().HLDDZ_user.clientType = 1;
        } else {
            PlayerManager.getInstance().HLDDZ_user.clientType = 2;
        }

        PlayerManager.getInstance().HLDDZ_user.avatarUrl = avatarUrl;
        PlayerManager.getInstance().HLDDZ_user.clientType = clientType;
        PlayerManager.getInstance().HLDDZ_user.diamondCount = diamondCount;
        PlayerManager.getInstance().HLDDZ_user.nickName = nickName;

        PlayerManager.getInstance().cutWidth = cutWidth;
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        cb(1);
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspBuyDiamond = (isSuccess: number, curDiamond: number) => {
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === isSuccess) {
            PlayerManager.getInstance().HLDDZ_user.diamondCount = curDiamond;
            cb(1);
        } else {
            cb(0);
        }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspShareMessage = (_shareID: number, isSuccess: number) => {
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === isSuccess) {
            cb(1);
        } else {
            cb(0);
        }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspCpMiniGameByShare = (extraStr: string) => {
        PlayerManager.getInstance().extraStr = extraStr;
        EventManager.getInstance().emit(
            UIEventName.UIRoot_Log,
            `rspCpMiniGameByShare extraStr =${PlayerManager.getInstance().extraStr}`,
        );
        if (PlayerManager.getInstance().extraStr && PlayerManager.getInstance().extraStr.length > 0) {
            if (PlayerManager.getInstance().HLDDZ_user.userid === '') return;
        }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/max-params
    (window as any).rspPayDiamond = (
        result: number,
        _payDiamondCount: number,
        leftDiamond: number,
        _billno: number,
    ) => {
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === result) {
            PlayerManager.getInstance().HLDDZ_user.diamondCount = leftDiamond;
            cb(1);
        } else {
            cb(-result);
        }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspbuyDiamondByShopID = (result: number, curDiamondNum: number) => {
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number) => void;
        if (0 === result) {
            PlayerManager.getInstance().HLDDZ_user.diamondCount = curDiamondNum;
            cb(1);
        } else {
            cb(-result);
        }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/max-params
    (window as any).rspRecommendBuyDiamond = (
        result: number,
        shopid: number,
        lacknum: number,
        chargePrice: number,
        getDiamondNum: number,
    ) => {
        const cb = AppHLDDZSDKManager.awaitCB as unknown as (data: number, ret: CPBuyResult) => void;
        const ret = { shopid, lacknum, chargePrice, getDiamondNum };
        if (0 === result) {
            cb(1, ret);
        } else {
            cb(-result, ret);
        }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).rspKeyCodeBack = () => {
        EventManager.getInstance().emit(UIControllerName.UIController_UIKeyExit);
        SDKAdapter.getInstance().HLDDZ_OnKeyCodeBackResult(0);
    };
}
