import HttpManager, { type ErrorResponse } from '../../FrameWork/manager/HttpManager';
import { ServiceName, NetRequestCode } from '../Config/Constant';
import { ActivityType, UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import PlayerManager from '../Manager/PlayerManager';
import * as Protocol from '../ServerProxy/Protocol';
import { convertLongToNumber } from '../ServerProxy/ProtoLongUtil';
import { SocketId } from '../ServerProxy/msgID';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import NetConfig from '../Config/NetConfig';
import ActivityBaseModel from './ActivityBaseModel';
import { IDataModel } from '../../FrameWork/IDataModel';
import {
    GiftData,
    type EmptyRequest,
    type GiftEntryData,
    type GiftResponse,
    type NewRewardClaimResponse,
    type NewRewardInfoResponse,
    type SevenRewardDayData,
    type SevenRewardTaskCompletedEvent,
} from '../Config/types';
import { UIManager } from '../../FrameWork/manager/UIManager';
import SDKAdapter from '../SDKAdapter';
import DataManager from '../Manager/DataManager';

type RealGiftBuyOptions = {
    instanceId: string;
    uniqueId?: string;
    configId?: number;
    type?: number;
};

interface GiftBuyRequestContext {
    type: number;
    instanceId: string;
    configId: number;
}

export class GiftDataModel extends IDataModel {
    gifts: GiftData[] = [];
    public tagDirty = true;
    private giftInfoRequesting = false;
    private giftInfoRefreshPending = false;
    private giftInfoRequestId = 0;

    constructor() {
        super();
        this.addUIEventListener(UIEventName.Net_DailyRefresh, this.onDailyRefresh, this);
    }

    public clear(): void {
        this.giftInfoRequestId++;
        this.giftInfoRequesting = false;
        this.giftInfoRefreshPending = false;
        this.gifts = [];
        super.clear();
    }

    private onDailyRefresh(): void {
        this.tagDirty = true;
    }

    public refreshIfDirty(): void {
        if (!this.tagDirty) return;
        this.tagDirty = false;
        this.netGiftinfo();
    }

    public getGiftDataById(id: number) {
        for (const d of this.gifts) {
            if (d.id === id) {
                return d;
            }
        }

        return null;
    }

    /**
     * 网络请求
     */
    netGiftinfo() {
        if (this.giftInfoRequesting) {
            this.giftInfoRefreshPending = true;
            return;
        }

        this.giftInfoRequesting = true;
        this.tagDirty = false;
        const requestId = ++this.giftInfoRequestId;
        HttpManager.Instance.request<GiftResponse, EmptyRequest>(
            {
                msgId: NetRequestCode.Giftinfo,
                param: {},
            },
            this._onGiftinfoSuccess.bind(this, requestId),
            this._onGiftinfoFailed.bind(this, requestId),
        );
    }

    private _onGiftinfoSuccess(requestId: number, res: GiftResponse): void {
        if (requestId !== this.giftInfoRequestId) {
            return;
        }

        this.giftInfoRequesting = false;
        if (this.giftInfoRefreshPending) {
            this.requestPendingGiftInfo();
            return;
        }

        this.gifts = [];
        for (const g of res['gift']) {
            const d = new GiftData();
            d.count = g['count'];
            d.max = g['max'];
            d.id = g['id'];
            d.refresh_time = g['refresh_time'];

            this.gifts.push(d);
        }
        this.emitUI(UIEventName.UIMain_refreshUI);
        this.emitUI(UIEventName.UIMain_refreshActivity); //广播显示
        this.requestPendingGiftInfo();
    }

    private _onGiftinfoFailed(requestId: number, err: ErrorResponse): void {
        if (requestId !== this.giftInfoRequestId) {
            return;
        }

        this.giftInfoRequesting = false;
        this.tagDirty = true;
        if (this.giftInfoRefreshPending) {
            this.requestPendingGiftInfo();
            return;
        }

        console.error('_onGiftinfoFailed', err);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
        this.requestPendingGiftInfo();
    }

    private requestPendingGiftInfo(): void {
        if (!this.giftInfoRefreshPending) {
            return;
        }

        this.giftInfoRefreshPending = false;
        this.netGiftinfo();
    }
}

export class GiftRealDataModel extends IDataModel {
    /** 新礼包系统返回的礼包实例状态，gifts 是唯一可变状态源。 */
    public gifts: Protocol.GiftPackState[] = [];
    public tagDirty = false;
    private giftInfiniteState: Protocol.GiftInfiniteState | null = null;
    private giftInfoRequesting = false;
    private giftInfiniteInfoRequesting = false;
    private giftInfoRefreshPending = false;
    private giftInfiniteInfoRefreshPending = false;
    private giftInfiniteClaimRequesting = false;
    private lastGiftInfoRefreshExpireTime = 0;
    private lastGiftInfiniteRefreshEndTime = 0;
    /** GiftTrigger 返回的待展示礼包实例 id。 */
    public popupInstanceId = '';
    /** StatePatch 对应的礼包标记，等待 GiftTrigger 返回最新礼包状态后弹窗。 */
    private statePatchGiftMarker: { configId: number; instanceId: string } | null = null;

    constructor() {
        super();
        this.addUIEventListener(SocketId.S2C_Notify, this.onStatePatchPush, this);
        this.addUIEventListener(UIEventName.Net_DailyRefresh, this.onDailyRefresh, this);
        const scheduler = cc.director.getScheduler();
        scheduler.enableForTarget(this);
        scheduler.schedule(this.onTick, this, 1, cc.macro.REPEAT_FOREVER, 0.5, false);
    }

    public clear(): void {
        const scheduler = cc.director.getScheduler();
        scheduler.unschedule(this.onTick, this);
        this.gifts.length = 0;
        this.giftInfiniteState = null;
        this.giftInfoRequesting = false;
        this.giftInfiniteInfoRequesting = false;
        this.giftInfoRefreshPending = false;
        this.giftInfiniteInfoRefreshPending = false;
        this.giftInfiniteClaimRequesting = false;
        this.lastGiftInfoRefreshExpireTime = 0;
        this.lastGiftInfiniteRefreshEndTime = 0;
        this.popupInstanceId = '';
        this.statePatchGiftMarker = null;
        super.clear();
    }

    private onDailyRefresh(): void {
        this.tagDirty = true;
    }

    public refreshIfDirty(): void {
        if (!this.tagDirty) return;
        this.tagDirty = false;
        this.netGiftInfo();
        this.netGiftInfiniteInfo();
    }

    public getGiftInfiniteState(): Protocol.GiftInfiniteState | null {
        return this.giftInfiniteState;
    }

    public getHintNumber(giftId: number): number {
        const state = this.giftInfiniteState;
        if (
            !state ||
            state['status'] !== Protocol.GiftInfiniteStatus.GIFT_INFINITE_STATUS_ACTIVE ||
            state['entry_visible'] === false ||
            !state['instance_id'] ||
            state['node_type'] !== Protocol.GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_FREE ||
            this.toNumber(state['end_time']) <= PlayerManager.getInstance().getCurrentServerTime()
        ) {
            return 0;
        }
        const gift = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(
            this.toNumber(state['config_id']),
        );
        const freeIndex = this.toNumber(state['free_index']);
        return gift && gift.gift_id === giftId && freeIndex >= 0 && freeIndex < gift.extra_reward.length ? 1 : 0;
    }

    public getVisibleGiftEntries(): GiftEntryData[] {
        const netConfig = NetConfig.getInstance();
        const now = PlayerManager.getInstance().getCurrentServerTime();
        const entries: GiftEntryData[] = [];

        for (const gift of this.gifts) {
            const configId = gift['config_id'];
            const expireTime = this.toNumber(gift['expire_time']);
            if (!configId) continue;
            if (gift['status'] === Protocol.GiftPackStatus.GIFT_PACK_STATUS_PURCHASED) continue;
            if (!expireTime || expireTime <= now) continue;

            const id = Number(configId);
            const config = netConfig.getGiftById(id);
            const infiniteConfig = config
                ? null
                : ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(id);
            const giftId = config?.['gift_id'] ?? infiniteConfig?.gift_id;
            if (!giftId) {
                continue;
            }
            if (
                giftId === ActivityType.GiftGet1 ||
                giftId === ActivityType.GiftGet2 ||
                giftId === ActivityType.GiftGet3
            ) {
                continue;
            }
            entries.push({
                'giftId': giftId,
                'endTime': expireTime,
            });
        }
        entries.sort((a, b) => a['giftId'] - b['giftId']);
        return entries;
    }

    public getGiftIconName(giftId: number): string {
        const jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
        return jsonService.getTbGiftByGiftId(giftId)?.res || jsonService.getTbGiftInfiniteByGiftId(giftId)?.res || '';
    }

    public getGiftByInstanceId(instanceId: string): Protocol.GiftPackState | null {
        return this.gifts.find(gift => gift['instance_id'] === instanceId) || null;
    }

    public getGiftByGiftId(giftId: number): Protocol.GiftPackState | null {
        const netConfig = NetConfig.getInstance();
        return (
            this.gifts.find(gift => {
                const configId = this.toNumber(gift['config_id']);
                const config = configId > 0 ? netConfig.getGiftById(configId) : null;
                const infiniteConfig =
                    !config && configId > 0
                        ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(configId)
                        : null;
                return (config?.['gift_id'] ?? infiniteConfig?.gift_id) === giftId;
            }) || null
        );
    }

    public getGiftsByConfigId(configId: number): Protocol.GiftPackState[] {
        return this.gifts.filter(gift => this.toNumber(gift['config_id']) === configId);
    }

    public netGiftInfo(): void {
        if (this.giftInfoRequesting) {
            this.giftInfoRefreshPending = true;
            return;
        }
        this.giftInfoRequesting = true;
        HttpManager.Instance.request<Protocol.S2C_GiftInfo_Res, Protocol.C2S_GiftInfo_Req>(
            {
                msgId: NetRequestCode.GiftRealInfo,
                param: {},
            },
            this.onGiftInfoSuccess.bind(this),
            this.onGiftRequestFailed.bind(this, 'GiftInfo'),
        );
    }

    public netGiftInfiniteInfo(): void {
        if (this.giftInfiniteInfoRequesting) {
            this.giftInfiniteInfoRefreshPending = true;
            return;
        }
        this.giftInfiniteInfoRequesting = true;
        HttpManager.Instance.request<Protocol.S2C_GiftInfiniteInfo_Res, Protocol.C2S_GiftInfiniteInfo_Req>(
            {
                msgId: NetRequestCode.GiftInfiniteInfo,
                param: {},
            },
            this.onGiftInfiniteInfoRequestSuccess.bind(this),
            this.onGiftInfiniteInfoRequestFailed.bind(this),
        );
    }

    public netGiftInfiniteClaim(): void {
        if (this.giftInfiniteClaimRequesting) {
            return;
        }
        const state = this.giftInfiniteState;
        if (!state?.['instance_id'] || !state['config_id']) {
            return;
        }

        this.giftInfiniteClaimRequesting = true;
        HttpManager.Instance.request<
            Protocol.S2C_GiftInfiniteClaim_Res,
            { instance_id: string; config_id: number; free_index: number }
        >(
            {
                msgId: NetRequestCode.GiftInfiniteClaim,
                param: {
                    'instance_id': state['instance_id'],
                    'config_id': this.toNumber(state['config_id']),
                    'free_index': this.toNumber(state['free_index']),
                },
            },
            this.onGiftInfiniteClaimSuccess.bind(this, {
                instanceId: state['instance_id'],
                configId: this.toNumber(state['config_id']),
            }),
            this.onGiftInfiniteClaimFailed.bind(this, {
                instanceId: state['instance_id'],
                configId: this.toNumber(state['config_id']),
            }),
        );
    }

    /** 兼容项目中已有的 netXxxinfo 命名习惯。 */
    public netGiftinfo(): void {
        this.netGiftInfo();
    }

    public netGiftTrigger(scene: Protocol.GiftTriggerScene): void {
        HttpManager.Instance.request<Protocol.S2C_GiftTrigger_Res, Protocol.C2S_GiftTrigger_Req>(
            {
                msgId: NetRequestCode.GiftRealTrigger,
                param: { 'scene': scene },
            },
            this.onGiftTriggerSuccess.bind(this, scene),
            this.onGiftRequestFailed.bind(this, 'GiftTrigger'),
        );
    }

    public netGiftBuy(options: RealGiftBuyOptions): void {
        const { instanceId, uniqueId = `${Date.now()}`, configId, type = 2 } = options;
        const giftState = this.getGiftByInstanceId(instanceId);
        const giftConfigId = this.toNumber(giftState?.['config_id'] ?? configId);
        HttpManager.Instance.request<
            Protocol.S2C_CostDiamond_Res,
            { type: number; id: number; instance_id: string; unique_id: string }
        >(
            {
                msgId: NetRequestCode.GiftRealBuy,
                param: {
                    'type': type,
                    'id': giftConfigId,
                    'instance_id': instanceId,
                    'unique_id': uniqueId,
                },
            },
            this.onGiftBuySuccess.bind(this, { type, instanceId, configId: giftConfigId }),
            this.onGiftBuyFailed.bind(this, { type, instanceId, configId: giftConfigId }),
        );
    }

    private onGiftInfoSuccess(res: Protocol.S2C_GiftInfo_Res): void {
        this.giftInfoRequesting = false;
        if (this.giftInfoRefreshPending) {
            this.requestPendingGiftInfo();
            return;
        }

        this.popupInstanceId = '';
        this.replaceGifts(res['gift'] || []);
        this.emitUI(UIEventName.UIMain_refreshActivity);
        this.requestPendingGiftInfo();
    }

    private onStatePatchPush(data: Uint8Array): void {
        const response = convertLongToNumber(
            Protocol.decodeS2C_StatePatch_Notify(data),
        ) as unknown as Protocol.S2C_StatePatch_Notify;
        const giftInfo = response['gift_info'];
        const giftInfinite = response['gift_infinite'];
        if (giftInfo) {
            this.markGiftInfoStatePatch(giftInfo);
            this.updateGifts(giftInfo['gift'] || []);
            this.emitUI(UIEventName.UIMain_refreshActivity);
            this.netGiftTrigger(Protocol.GiftTriggerScene.GIFT_TRIGGER_SCENE_UPGRADE_POPUP_CLOSED);
        }

        if (giftInfinite) {
            const state = this.updateGiftInfiniteState({ 'state': giftInfinite });
            this.handleGiftInfinitePushState(state);
            this.emitUI(UIEventName.UIMain_refreshActivity);
        }
    }

    private handleGiftInfinitePushState(state?: Protocol.GiftInfiniteState): void {
        if (
            !state ||
            state['status'] !== Protocol.GiftInfiniteStatus.GIFT_INFINITE_STATUS_ACTIVE ||
            Number(state['config_id'] || 0) <= 0 ||
            !state['instance_id']
        ) {
            return;
        }

        const configId = this.toNumber(state['config_id']);
        const giftId = this.getGiftActivityIdByConfigId(configId);
        this.emitGiftPopupByGiftId(giftId);
    }

    private markGiftInfoStatePatch(giftInfo: Protocol.S2C_GiftInfo_Res): void {
        const gifts = giftInfo['gift'] || [];
        const pendingUpgrade = giftInfo['pending_upgrade'];
        const pendingConfigId = this.toNumber(pendingUpgrade?.['config_id']);
        const isActiveGiftState = (gift: Protocol.GiftPackState): boolean => {
            if (gift['status'] !== Protocol.GiftPackStatus.GIFT_PACK_STATUS_ACTIVE) {
                return false;
            }
            if (gift['entry_visible'] === false) {
                return false;
            }
            return gift['kind'] !== Protocol.GiftPackKind.GIFT_PACK_KIND_STAMINA || gift['popup_available'] === true;
        };
        const pendingGiftState =
            pendingConfigId > 0
                ? gifts.find(gift => this.toNumber(gift['config_id']) === pendingConfigId && isActiveGiftState(gift))
                : undefined;
        const changedGiftState = gifts.find(gift => {
            if (!isActiveGiftState(gift)) {
                return false;
            }
            const instanceId = gift['instance_id'] || '';
            const previousGift = instanceId ? this.getGiftByInstanceId(instanceId) : null;
            return (
                !previousGift ||
                previousGift['config_id'] !== gift['config_id'] ||
                previousGift['status'] !== gift['status'] ||
                previousGift['entry_visible'] !== gift['entry_visible'] ||
                previousGift['popup_available'] !== gift['popup_available']
            );
        });
        const giftState = pendingConfigId > 0 ? pendingGiftState : changedGiftState;
        const configId = this.toNumber(giftState?.['config_id'] || pendingConfigId);
        this.statePatchGiftMarker = configId > 0 ? { configId, instanceId: giftState?.['instance_id'] || '' } : null;
    }

    private getGiftActivityIdByConfigId(configId: number): number {
        if (configId <= 0) {
            return 0;
        }

        const netGift = NetConfig.getInstance().getGiftById(configId);
        if (netGift?.['gift_id']) {
            return Number(netGift['gift_id']);
        }

        const jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const gift = jsonService.getTbGiftById(configId) || jsonService.getTbGiftInfiniteById(configId);
        return gift?.gift_id ? Number(gift.gift_id) : 0;
    }

    private emitGiftPopupByGiftId(giftId: number): void {
        switch (giftId) {
            case ActivityType.GiftGet1:
            case ActivityType.GiftGet2:
            case ActivityType.GiftGet3:
                this.emitUI(UIControllerName.UIController_UIGiftGet, { giftId });
                break;
            case ActivityType.GiftLevel:
                if (UIManager.Instance.GetUIView(UIName.UIGame)) {
                    return; //
                }
                this.emitUI(UIControllerName.UIController_UIGiftLevel, { giftId });
                break;
            case ActivityType.GiftLevelPro1:
            case ActivityType.GiftLevelPro2:
            case ActivityType.GiftLevelPro3:
                if (UIManager.Instance.GetUIView(UIName.UIGame)) {
                    return; //
                }
                this.emitUI(UIControllerName.UIController_UIGiftLevelPro, { giftId });
                break;
            case ActivityType.GiftPowerPro12:
            case ActivityType.GiftPowerPro13:
            case ActivityType.GiftPowerPro14:
            case ActivityType.GiftPowerPro15:
            case ActivityType.GiftPowerPro16:
            case ActivityType.GiftPowerPro17:
            case ActivityType.GiftPowerPro18:
            case ActivityType.GiftPowerPro19:
                this.emitUI(UIControllerName.UIController_UIGiftPowerPro, { giftId });
                break;
            default:
                break;
        }
    }

    private onGiftInfiniteInfoRequestSuccess(res: Protocol.S2C_GiftInfiniteInfo_Res): void {
        this.giftInfiniteInfoRequesting = false;
        if (this.giftInfiniteInfoRefreshPending) {
            this.requestPendingGiftInfiniteInfo();
            return;
        }

        this.updateGiftInfiniteState(res);
        this.emitUI(UIEventName.UIMain_refreshActivity);
        this.requestPendingGiftInfiniteInfo();
    }

    private onGiftInfiniteInfoRequestFailed(err: ErrorResponse): void {
        this.giftInfiniteInfoRequesting = false;
        this.tagDirty = true;
        console.error('GiftInfiniteInfo request failed', err);
        this.requestPendingGiftInfiniteInfo();
    }

    private onGiftInfiniteClaimSuccess(
        request: { instanceId: string; configId: number },
        res: Protocol.S2C_GiftInfiniteClaim_Res,
    ): void {
        this.giftInfiniteClaimRequesting = false;
        if (res['state']) {
            this.updateGiftInfiniteState({ 'state': res['state'] }, false);
            this.emitUI(UIEventName.UIMain_refreshActivity);
        } else {
            this.netGiftInfiniteInfo();
        }
        this.emitUI(UIEventName.UIGame_setBag);
        this.emitUI(UIEventName.UIGiftPowerPro_claimSuccess, {
            instanceId: request.instanceId,
            configId: request.configId,
            response: res,
        });
    }

    private onGiftInfiniteClaimFailed(request: { instanceId: string; configId: number }, err: ErrorResponse): void {
        this.giftInfiniteClaimRequesting = false;
        this.emitUI(UIEventName.UIGiftPowerPro_claimFailed, request);
        this.onGiftRequestFailed('GiftInfiniteClaim', err);
    }

    private onTick(): void {
        const now = PlayerManager.getInstance().getCurrentServerTime();
        const expiredGiftTime = this.getExpiredGiftTime(now);
        if (expiredGiftTime > 0 && expiredGiftTime !== this.lastGiftInfoRefreshExpireTime && !this.giftInfoRequesting) {
            this.lastGiftInfoRefreshExpireTime = expiredGiftTime;
            this.netGiftInfo();
        }

        const infiniteEndTime = this.toNumber(this.giftInfiniteState?.['end_time']);
        if (
            infiniteEndTime > 0 &&
            now >= infiniteEndTime &&
            infiniteEndTime !== this.lastGiftInfiniteRefreshEndTime &&
            !this.giftInfiniteInfoRequesting
        ) {
            this.lastGiftInfiniteRefreshEndTime = infiniteEndTime;
            this.netGiftInfiniteInfo();
            this.netGiftInfo();
        }
    }

    private getExpiredGiftTime(now: number): number {
        let expiredTime = 0;
        for (const gift of this.gifts) {
            if (
                ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(
                    this.toNumber(gift['config_id']),
                )
            ) {
                continue;
            }
            const expireTime = this.toNumber(gift['expire_time']);
            if (expireTime > 0 && now >= expireTime) {
                expiredTime = Math.max(expiredTime, expireTime);
            }
        }
        return expiredTime;
    }

    private updateGiftInfiniteState(
        res: Protocol.S2C_GiftInfiniteInfo_Res,
        emitRefresh = true,
    ): Protocol.GiftInfiniteState | undefined {
        const state = res['state']
            ? (convertLongToNumber(res['state']) as unknown as Protocol.GiftInfiniteState)
            : undefined;
        this.giftInfiniteState = state || null;
        this.syncGiftInfiniteStateToGifts(state);
        this.emitUI(UIEventName.UIActivity_updateHint);
        if (emitRefresh) {
            this.emitUI(UIEventName.UIGift_refreshUI);
            this.emitUI(UIEventName.UIMain_refreshUI);
        }
        return state;
    }

    private onGiftTriggerSuccess(scene: Protocol.GiftTriggerScene, res: Protocol.S2C_GiftTrigger_Res): void {
        this.popupInstanceId = res['popup_instance_id'] || '';
        this.updateGifts(res['gift']);
        if (scene === Protocol.GiftTriggerScene.GIFT_TRIGGER_SCENE_ENERGY_PURCHASE_POPUP_CLOSED) {
            this.showGiftTriggerPopup();
        } else if (scene === Protocol.GiftTriggerScene.GIFT_TRIGGER_SCENE_UPGRADE_POPUP_CLOSED) {
            this.showStatePatchGiftPopup();
        }
        this.emitUI(UIEventName.UIMain_refreshActivity);
    }

    private showGiftTriggerPopup(): void {
        const giftState = this.popupInstanceId ? this.getGiftByInstanceId(this.popupInstanceId) : null;
        const configId = this.toNumber(giftState?.['config_id']);
        const giftId = this.getGiftActivityIdByConfigId(configId);
        if (!giftState || configId <= 0) {
            return;
        }
        this.emitGiftPopupByGiftId(giftId);
    }

    private showStatePatchGiftPopup(): void {
        const marker = this.statePatchGiftMarker;
        if (!marker) {
            return;
        }

        const giftState =
            (this.popupInstanceId ? this.getGiftByInstanceId(this.popupInstanceId) : null) ||
            (marker.instanceId ? this.getGiftByInstanceId(marker.instanceId) : null) ||
            this.getGiftsByConfigId(marker.configId).find(
                gift => gift['status'] === Protocol.GiftPackStatus.GIFT_PACK_STATUS_ACTIVE,
            );
        const configId = this.toNumber(giftState?.['config_id']) || marker.configId;
        const giftId = this.getGiftActivityIdByConfigId(configId);

        this.statePatchGiftMarker = null;
        this.emitGiftPopupByGiftId(giftId);
    }

    private onGiftBuySuccess(request: GiftBuyRequestContext, res: Protocol.S2C_CostDiamond_Res): void {
        const leftDiamondCount = res['leftdiamondcount'];
        if (leftDiamondCount !== undefined) {
            PlayerManager.getInstance().HLDDZ_user.diamondCount = this.toNumber(leftDiamondCount);
            this.emitUI(UIEventName.diamondChange);
            this.emitUI(UIEventName.UIGame_setDepositNum);
        } else {
            SDKAdapter.getInstance().HLDDZ_getPlayerProfile(async (_data: number) => {
                DataManager.getInstance().diamondBeforePayment = PlayerManager.getInstance().HLDDZ_user.diamondCount;
            });
        }
        const hasInfiniteGift = !!res['gift_infinite'];
        this.updateGifts(res['gift'], !hasInfiniteGift);
        if (res['gift_infinite']) {
            this.updateGiftInfiniteState({ 'state': res['gift_infinite'] }, false);
        } else if (request.type === 3) {
            this.netGiftInfiniteInfo();
        }
        this.emitUI(UIEventName.UIGame_setBag);
        this.emitUI(UIEventName.UIShopUI_buySuccess, res);
        if (request.type === 3) {
            this.emitUI(UIEventName.UIGiftPowerPro_buySuccess, {
                instanceId: request.instanceId,
                configId: request.configId,
                response: res,
            });
        }
        this.emitUI(UIEventName.UIMain_refreshActivity);
    }

    private onGiftBuyFailed(request: GiftBuyRequestContext, err: ErrorResponse): void {
        if (request.type === 3) {
            this.emitUI(UIEventName.UIGiftPowerPro_buyFailed, {
                instanceId: request.instanceId,
                configId: request.configId,
            });
        }
        this.onGiftRequestFailed('GiftBuy', err);
    }

    private onGiftRequestFailed(requestName: string, err: ErrorResponse): void {
        if (requestName === 'GiftInfo') {
            this.giftInfoRequesting = false;
            this.tagDirty = true;
        }
        console.error(`${requestName} request failed`, err);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
        if (requestName === 'GiftInfo') {
            this.requestPendingGiftInfo();
        }
    }

    private requestPendingGiftInfo(): void {
        if (!this.giftInfoRefreshPending) {
            return;
        }

        this.giftInfoRefreshPending = false;
        this.netGiftInfo();
    }

    private requestPendingGiftInfiniteInfo(): void {
        if (!this.giftInfiniteInfoRefreshPending) {
            return;
        }

        this.giftInfiniteInfoRefreshPending = false;
        this.netGiftInfiniteInfo();
    }

    private replaceGifts(gifts: Protocol.GiftPackState[]): void {
        this.gifts = gifts.slice();
        this.syncGiftInfiniteStateToGifts(this.giftInfiniteState || undefined);
        this.emitUI(UIEventName.UIGift_refreshUI);
        this.emitUI(UIEventName.UIMain_refreshUI);
        this.netGiftTrigger(Protocol.GiftTriggerScene.GIFT_TRIGGER_SCENE_UPGRADE_POPUP_CLOSED);
    }

    private updateGifts(gifts?: Protocol.GiftPackState[], emitRefresh = true): void {
        if (gifts !== undefined) {
            this.gifts = gifts.slice();
            this.syncGiftInfiniteStateToGifts(this.giftInfiniteState || undefined);
            if (emitRefresh) {
                this.emitUI(UIEventName.UIGift_refreshUI);
            }
        }
        if (emitRefresh) {
            this.emitUI(UIEventName.UIMain_refreshUI);
        }
    }

    private syncGiftInfiniteStateToGifts(state?: Protocol.GiftInfiniteState): void {
        this.gifts = this.gifts.filter(gift => {
            const configId = this.toNumber(gift['config_id']);
            return !ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(configId);
        });

        if (
            !state ||
            state['status'] !== Protocol.GiftInfiniteStatus.GIFT_INFINITE_STATUS_ACTIVE ||
            state['entry_visible'] === false ||
            !state['instance_id'] ||
            !state['config_id'] ||
            !state['end_time']
        ) {
            return;
        }

        this.gifts.push({
            'instance_id': state['instance_id'],
            'config_id': state['config_id'],
            'status': Protocol.GiftPackStatus.GIFT_PACK_STATUS_ACTIVE,
            'trigger_time': state['start_time'],
            'expire_time': state['end_time'],
            'entry_visible': state['entry_visible'],
            'popup_remaining_time': state['remaining_time'],
        });
    }

    private toNumber(value?: number | string | Protocol.Long): number {
        return value === undefined || value === null ? 0 : Number(value);
    }
}

export class GiftBubbleDataModel extends ActivityBaseModel {
    constructor() {
        super();
        this.activityId = ActivityType.GiftBubble;
        this.addUIEventListener(
            UIEventName.UIActivity_showActivityStartUI + this.activityId.toString(),
            this.onShowActivityStartUI,
            this,
        );
    }

    private onShowActivityStartUI(): void {
        this.emitUI(UIControllerName.UIController_UIGiftBubble);
    }

    hasStartPopup() {
        return true;
    }
}

export class SevenDataModel extends IDataModel {
    public tagDirty = false;
    active = 0;
    startTime = 0;
    endTime = 0;
    count = 0;
    loginCount = 0;
    canReward = 0;
    rewards: SevenRewardDayData[] = [];

    private infoRequestPending = false;
    private infoRefreshPending = false;
    private claimRequestPending = false;
    private pendingAutoOpen = false;
    private requestGeneration = 0;
    private lastExpiredInfoRefreshEndTime = 0;

    constructor() {
        super();
        this.addUIEventListener(UIEventName.UISevenReward_TaskCompleted, this.onTaskCompleted, this);
        this.addUIEventListener(UIEventName.Net_DailyRefresh, this.onDailyRefresh, this);
        const scheduler = cc.director.getScheduler();
        scheduler.enableForTarget(this);
        scheduler.schedule(this.onTick, this, 1, cc.macro.REPEAT_FOREVER, 0.5, false);
    }

    private onTaskCompleted(data?: SevenRewardTaskCompletedEvent): void {
        const startTaskId = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData()?.new_reward_start ?? 0;
        if (data?.taskId === startTaskId && startTaskId > 0) {
            this.netInfo(true);
        }
    }

    private onDailyRefresh(): void {
        this.tagDirty = true;
    }

    public refreshIfDirty(): void {
        if (!this.tagDirty) return;
        this.tagDirty = false;
        this.netInfo();
    }

    private onTick(): void {
        if (this.active !== 1 || this.endTime <= 0) {
            return;
        }

        const now = PlayerManager.getInstance().getCurrentServerTime();
        if (now < this.endTime || this.lastExpiredInfoRefreshEndTime === this.endTime) {
            return;
        }

        this.lastExpiredInfoRefreshEndTime = this.endTime;
        this.emitUI(UIEventName.UISevenReward_DataChanged, { autoOpen: false });
        this.netInfo();
    }

    public netInfo(autoOpen = false): void {
        this.pendingAutoOpen = this.pendingAutoOpen || autoOpen;
        if (this.infoRequestPending) {
            this.infoRefreshPending = true;
            return;
        }

        this.infoRequestPending = true;
        const generation = this.requestGeneration;
        HttpManager.Instance.request<NewRewardInfoResponse, EmptyRequest>(
            { msgId: NetRequestCode.newRewardInfo, param: {} },
            response => {
                if (generation !== this.requestGeneration) {
                    return;
                }
                this.infoRequestPending = false;
                this.applyInfo(response);
                const refreshPending = this.infoRefreshPending;
                this.emitUI(UIEventName.UISevenReward_DataChanged, {
                    autoOpen: refreshPending ? false : this.pendingAutoOpen,
                });
                if (refreshPending) {
                    this.refreshPendingInfo();
                } else {
                    this.infoRefreshPending = false;
                    this.pendingAutoOpen = false;
                }
            },
            error => {
                if (generation !== this.requestGeneration) {
                    return;
                }
                this.infoRequestPending = false;
                this.tagDirty = true;
                this.onInfoFailed(error);
                if (this.infoRefreshPending) {
                    this.refreshPendingInfo();
                } else {
                    this.pendingAutoOpen = false;
                }
            },
        );
    }

    private refreshPendingInfo(): void {
        if (!this.infoRefreshPending || this.infoRequestPending) {
            return;
        }

        this.infoRefreshPending = false;
        this.netInfo(this.pendingAutoOpen);
    }

    public netClaimReward(): boolean {
        if (this.claimRequestPending || this.active !== 1 || this.canReward !== 1 || this.count >= 7) {
            return false;
        }

        this.claimRequestPending = true;
        const generation = this.requestGeneration;
        HttpManager.Instance.request<NewRewardClaimResponse, EmptyRequest>(
            { msgId: NetRequestCode.newReward, param: {} },
            response => {
                if (generation !== this.requestGeneration) {
                    return;
                }
                this.claimRequestPending = false;
                this.applyInfo(response);
                const rewards = this.normalizeItems(response['show']);
                this.emitUI(UIEventName.UISevenReward_DataChanged, { autoOpen: false });
                this.emitUI(UIEventName.UISevenReward_ClaimSuccess, { rewards });
            },
            error => {
                if (generation !== this.requestGeneration) {
                    return;
                }
                this.claimRequestPending = false;
                this.onClaimFailed(error);
            },
        );
        return true;
    }

    private applyInfo(response: NewRewardInfoResponse): void {
        this.active = Number(response['active']) === 1 ? 1 : 0;
        this.startTime = Number(response['start_time']) || 0;
        this.endTime = Number(response['end_time']) || 0;
        this.count = Number(response['count']) || 0;
        this.loginCount = Math.max(this.count, Number(response['login_count']) || 0);
        this.canReward = Number(response['can_reward']) === 1 ? 1 : 0;
        this.rewards = (Array.isArray(response['reward']) ? response['reward'] : []).map(entry => ({
            id: Number(entry['id']) || 0,
            day: Number(entry['days']) || 0,
            reward: this.normalizeItems(entry['reward']),
            claimed: Number(entry['tag']) === 1,
        }));
    }

    private normalizeItems(items: unknown): NewRewardClaimResponse['show'] {
        if (!Array.isArray(items)) {
            return [];
        }

        return items.map(item => {
            const rawItem = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
            return {
                id: Number(rawItem['id']) || 0,
                num: Number(rawItem['num']) || 0,
                gitemid: Number(rawItem['gitemid']) || 0,
                guid: Number(rawItem['guid']) || 0,
            };
        });
    }

    private onInfoFailed(error: ErrorResponse): void {
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: error['msg'], error });
    }

    private onClaimFailed(error: ErrorResponse): void {
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: error['msg'], error });
        this.emitUI(UIEventName.UISevenReward_ClaimFailed);
    }

    public clear(): void {
        const scheduler = cc.director.getScheduler();
        scheduler.unschedule(this.onTick, this);
        this.requestGeneration++;
        this.infoRequestPending = false;
        this.infoRefreshPending = false;
        this.claimRequestPending = false;
        this.pendingAutoOpen = false;
        this.lastExpiredInfoRefreshEndTime = 0;
        this.active = 0;
        this.startTime = 0;
        this.endTime = 0;
        this.count = 0;
        this.loginCount = 0;
        this.canReward = 0;
        this.rewards = [];
        super.clear();
    }
}
