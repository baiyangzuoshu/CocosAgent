import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { ServiceName, Items, ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import PlayerManager from '../../Manager/PlayerManager';
import { type activityItemData } from '../../Config/types';
import UIUtil from '../Util/UIUtil';

export interface UICommonResItemData {
    itemId: number;
}

type ArrivalScaleFeedbackState = {
    activeCount: number;
    baseScaleX: number;
    baseScaleY: number;
    stopRequested: boolean;
    tween?: cc.Tween;
};

interface ApplyValueOptions {
    rolling?: boolean;
    duration?: number;
    onComplete?: () => void;
}

/**
 * 单个通用资源项的表现控制器。
 *
 * itemId 由资源条组传入，数量从 PlayerManager 读取；业务行为仍由资源条组配置。
 */
export default class UICommonResItemUICtrl extends UIComponent {
    private static readonly tapIntervalMs = 300;
    private static lastItemTapTime = 0;
    private readonly arrivalScaleUpDuration = 0.1;
    private readonly arrivalScaleDownDuration = 0.06;
    private readonly arrivalScaleMultiplier = 1.12;

    private normalBgNode?: cc.Node;
    private recoveringBgNode?: cc.Node;
    private numberLabel?: cc.Label;
    private iconNode?: cc.Node;
    private diamondIconNode?: cc.Node;
    private iconSprite?: cc.Sprite;
    private defaultIconX = -55;
    private defaultIconY = 2;
    private addNode?: cc.Node;
    private countdownLabel?: cc.Label;
    private viewReady = false;
    private itemId = 0;
    private displayValue = 0;
    private recovering = false;
    private remaining = 0;
    private valueInitialized = false;
    private addVisibleOverride?: boolean;
    private interactive = true;
    private readonly arrivalScaleState: ArrivalScaleFeedbackState = {
        activeCount: 0,
        baseScaleX: 1,
        baseScaleY: 1,
        stopRequested: false,
    };

    public static getOrAdd(node: cc.Node): UICommonResItemUICtrl {
        return node.getComponent(UICommonResItemUICtrl) || node.addComponent(UICommonResItemUICtrl);
    }

    onLoad(): void {
        super.onLoad();

        this.normalBgNode = this.getChildByUrl('bg');
        this.recoveringBgNode = this.getChildByUrl('bg2');
        this.numberLabel = this.getChildByUrl('num')?.getComponent(cc.Label) || undefined;
        this.iconNode = this.getChildByUrl('icon');
        this.diamondIconNode = this.getChildByUrl('icon2');
        this.iconSprite = this.iconNode?.getComponent(cc.Sprite) || undefined;
        if (this.iconNode) {
            this.defaultIconX = this.iconNode.x;
            this.defaultIconY = this.iconNode.y;
        }
        this.addNode = this.getChildByUrl('add');
        this.countdownLabel = this.getChildByUrl('downNum')?.getComponent(cc.Label) || undefined;

        this.normalBgNode.on(cc.Node.EventType.TOUCH_END, this.onBackgroundTouchEnd, this);
        this.recoveringBgNode.on(cc.Node.EventType.TOUCH_END, this.onBackgroundTouchEnd, this);
        this.AddButtonListener('add', this.onItemClick, this);
        this.addUIEventListener(UIEventName.UIGame_powerTime, this.onPowerTime, this);
        this.addUIEventListener(UIEventName.UIGame_setPower, this.onPowerChanged, this);
        this.viewReady = true;
        this.refreshAll();
    }

    public initData(data: UICommonResItemData): void {
        this.itemId = this.normalizeItemId(data.itemId);
        this.displayValue = this.getLatestValue();
        this.recovering = false;
        this.remaining = 0;
        this.valueInitialized = false;
        this.addVisibleOverride = undefined;

        this.refreshAll();
    }

    public getItemId(): number {
        return this.itemId;
    }

    public getValue(): number {
        return this.displayValue;
    }

    public isRecovering(): boolean {
        return this.recovering;
    }

    public getDestinationNode(): cc.Node {
        return this.node;
    }

    public setItemId(itemId: number): void {
        this.itemId = this.normalizeItemId(itemId);
        this.addVisibleOverride = undefined;
        this.refreshIcon();
        this.refreshAdd();
        this.setValue(this.getLatestValue(), false);
    }

    public setValue(value: number, rolling = true, duration?: number): boolean {
        return this.applyValue(value, { rolling, duration });
    }

    public rollToValue(value: number, duration?: number): Promise<void> {
        return new Promise<void>(resolve => {
            const started = this.applyValue(value, { rolling: true, duration, onComplete: resolve });
            if (!started) {
                resolve();
            }
        });
    }

    public rollToLatestValueAsync(duration?: number): Promise<void> {
        return this.rollToValue(this.getLatestValue(), duration);
    }

    private applyValue(value: number, options?: ApplyValueOptions): boolean {
        const { rolling = true, duration, onComplete } = options || {};
        this.displayValue = this.normalizeValue(value);
        this.syncPowerRecoveringState(this.getLatestValue());
        if (!this.viewReady || !this.numberLabel) {
            return false;
        }

        if (!this.valueInitialized || !rolling || (duration !== undefined && duration <= 0)) {
            UIUtil.initRollingNumber(this.numberLabel, this.displayValue);
            this.valueInitialized = true;
            return false;
        }

        if (duration === undefined) {
            return UIUtil.rollNumber(this.numberLabel, this.displayValue, { onComplete });
        }
        return UIUtil.rollNumber(this.numberLabel, this.displayValue, { duration, onComplete });
    }

    public rollToLatestValue(duration?: number): boolean {
        return this.setValue(this.getLatestValue(), true, duration);
    }

    public setRecovering(recovering: boolean): void {
        this.recovering = recovering;
        this.refreshRecoveringState();
    }

    public setRemaining(remaining: number): void {
        this.remaining = this.normalizeRemaining(remaining);
        this.refreshCountdown();
    }

    public setAddVisible(visible: boolean): void {
        this.addVisibleOverride = visible;
        this.refreshAdd();
    }

    public setInteractive(interactive: boolean): void {
        this.interactive = interactive;
    }

    public startArrivalScaleFeedback(): void {
        if (!this.node || !cc.isValid(this.node)) {
            return;
        }

        const state = this.arrivalScaleState;
        state.activeCount++;
        state.stopRequested = false;
        if (state.tween) {
            return;
        }

        state.baseScaleX = this.node.scaleX;
        state.baseScaleY = this.node.scaleY;
        this.playArrivalScaleCycle();
    }

    public stopArrivalScaleFeedback(): void {
        const state = this.arrivalScaleState;
        if (state.activeCount <= 0) {
            return;
        }

        state.activeCount--;
        if (state.activeCount > 0) {
            return;
        }

        state.stopRequested = true;
        if (!state.tween) {
            this.resetArrivalScaleFeedback();
        }
    }

    protected onDestroy(): void {
        this.normalBgNode?.off(cc.Node.EventType.TOUCH_END, this.onBackgroundTouchEnd, this);
        this.recoveringBgNode?.off(cc.Node.EventType.TOUCH_END, this.onBackgroundTouchEnd, this);
        this.resetArrivalScaleFeedback();
        super.onDestroy();
    }

    private refreshAll(): void {
        if (!this.viewReady) {
            return;
        }

        this.refreshIcon();
        this.setValue(this.displayValue, false);
        this.refreshRecoveringState();
        this.refreshAdd();
    }

    private refreshIcon(): void {
        if (!this.viewReady) {
            return;
        }

        const isDiamond = this.itemId === Items.Diamond;
        if (this.iconNode) {
            this.iconNode.active = !isDiamond;
        }
        if (this.diamondIconNode) {
            this.diamondIconNode.active = isDiamond;
        }
        if (this.iconNode && !isDiamond) {
            if (this.itemId === Items.Power) {
                this.iconNode.setPosition(-55, 2);
            } else if (this.itemId === Items.Coin) {
                this.iconNode.setPosition(-65, 2);
            } else if (this.itemId === Items.Gem) {
                this.iconNode.setPosition(-66, 2);
            } else {
                this.iconNode.setPosition(this.defaultIconX, this.defaultIconY);
            }
        }
        if (isDiamond || !this.iconSprite) {
            return;
        }

        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas)?.getItemSpriteFrameByName(
            this.itemId.toString(),
        );
        if (spriteFrame) {
            this.iconSprite.spriteFrame = spriteFrame;
        }
    }

    private refreshRecoveringState(): void {
        if (!this.viewReady) {
            return;
        }

        if (this.normalBgNode) {
            this.normalBgNode.active = !this.recovering;
        }
        if (this.recoveringBgNode) {
            this.recoveringBgNode.active = this.recovering;
        }

        this.refreshCountdown();
    }

    private refreshCountdown(): void {
        if (!this.viewReady || !this.countdownLabel) {
            return;
        }

        this.countdownLabel.node.active = this.recovering;
        if (this.recovering) {
            this.countdownLabel.string = util.formatTime(this.remaining, false);
        }
    }

    private refreshAdd(): void {
        if (this.viewReady && this.addNode) {
            this.addNode.active = this.addVisibleOverride ?? this.isDefaultAddVisible();
        }
    }

    private onPowerTime(data: { deadline: number; remaining: number }): void {
        if (this.itemId !== Items.Power) {
            return;
        }

        const remaining = this.getPowerTimerRemaining(data);
        if (remaining === null) {
            return;
        }

        this.syncPowerRecoveringState(this.getLatestValue());
        if (!this.recovering) {
            return;
        }
        this.remaining = remaining;
        this.refreshCountdown();
    }

    private onPowerChanged(): void {
        if (this.itemId === Items.Power) {
            this.syncPowerRecoveringState(this.getLatestValue());
        }
    }

    private syncPowerRecoveringState(powerValue = this.getLatestValue()): void {
        this.recovering = this.itemId === Items.Power && powerValue < this.getMaxPowerValue();
        if (this.recovering) {
            const remaining = this.getPowerTimerRemaining();
            if (remaining !== null) {
                this.remaining = remaining;
            }
        } else {
            this.remaining = 0;
        }

        this.refreshRecoveringState();
    }

    private getPowerTimerRemaining(data?: { deadline: number; remaining: number }): number | null {
        const playerManager = PlayerManager.getInstance();
        const powerTimerId = playerManager.getItemTimerId(Items.Power);

        if (data) {
            const ids = playerManager.idTimestamp[data.deadline];
            if (!ids || ids.indexOf(powerTimerId) < 0) {
                return null;
            }
            return this.normalizeRemaining(data.remaining);
        }

        for (const deadlineKey in playerManager.idTimestamp) {
            const deadline = Number(deadlineKey);
            const ids = playerManager.idTimestamp[deadline];
            if (!ids || ids.indexOf(powerTimerId) < 0) {
                continue;
            }

            const remaining = playerManager.timeRemaining[deadline];
            if (remaining !== undefined) {
                return this.normalizeRemaining(remaining);
            }
            return this.normalizeRemaining(deadline - playerManager.getCurrentServerTime());
        }

        return null;
    }

    private getMaxPowerValue(): number {
        const globalData = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData();
        return Number(globalData?.on_hook_max_energy) || 100;
    }

    private onBackgroundTouchEnd(event: cc.Event.EventTouch): void {
        event.stopPropagation();
        this.onItemClick();
    }

    private onItemClick(button?: cc.Button): void {
        if (!this.viewReady || !this.interactive || !this.addNode?.active || (button && !button.interactable)) {
            return;
        }
        if (this.itemId !== Items.Power && this.itemId !== Items.Gem) {
            return;
        }
        const now = Date.now();
        if (now - UICommonResItemUICtrl.lastItemTapTime < UICommonResItemUICtrl.tapIntervalMs) {
            return;
        }
        UICommonResItemUICtrl.lastItemTapTime = now;

        SoundManager.Instance.PlaySound(SoundID.point);
        if (UIUtil.isTopUIView(UIName.UIMain)) {
            this.emitUI(UIEventName.MainTaskGuide_Cancel);
        }

        if (this.itemId === Items.Power) {
            this.openPowerBuy();
            return;
        }

        this.emitUI(UIControllerName.UIController_UIShop, { defaultTab: 'left' });
    }

    private openPowerBuy(): void {
        const activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
        const giftPowerData = activityModel?.getActivityDataMap(ActivityType.GiftPower) as activityItemData | undefined;
        const currentTime = PlayerManager.getInstance().getCurrentServerTime();
        const giftPowerActive =
            !!giftPowerData && giftPowerData['start_time'] <= currentTime && currentTime <= giftPowerData['end_time'];

        this.emitUI(
            giftPowerActive ? UIControllerName.UIController_UIGiftPower : UIControllerName.UIController_UIPowerBuy,
        );
    }

    private isDefaultAddVisible(): boolean {
        return this.itemId === Items.Power || this.itemId === Items.Gem;
    }

    private normalizeItemId(itemId: number): number {
        const value = Number(itemId);
        return isFinite(value) ? Math.floor(value) : 0;
    }

    private normalizeValue(value: number): number {
        const numberValue = Number(value);
        return isFinite(numberValue) ? Math.max(0, numberValue) : 0;
    }

    private getLatestValue(): number {
        if (this.itemId === Items.Diamond) {
            return this.normalizeValue(PlayerManager.getInstance().HLDDZ_user.diamondCount);
        }
        return this.normalizeValue(PlayerManager.getInstance().getItemNum(this.itemId));
    }

    private normalizeRemaining(remaining?: number): number {
        const value = Number(remaining);
        return isFinite(value) ? Math.max(0, Math.ceil(value)) : 0;
    }

    private resetArrivalScaleFeedback(): void {
        const state = this.arrivalScaleState;
        if (state.tween) {
            state.tween.stop();
            state.tween = undefined;
        }
        state.activeCount = 0;
        state.stopRequested = false;
        if (this.node && cc.isValid(this.node)) {
            this.node.setScale(state.baseScaleX, state.baseScaleY);
        }
    }

    private playArrivalScaleCycle(): void {
        const state = this.arrivalScaleState;
        if (!this.node || !cc.isValid(this.node)) {
            state.tween = undefined;
            return;
        }
        if (state.stopRequested && state.activeCount <= 0) {
            this.resetArrivalScaleFeedback();
            return;
        }

        state.tween = cc
            .tween(this.node)
            .to(this.arrivalScaleUpDuration, {
                scaleX: state.baseScaleX * this.arrivalScaleMultiplier,
                scaleY: state.baseScaleY * this.arrivalScaleMultiplier,
            })
            .to(this.arrivalScaleDownDuration, {
                scaleX: state.baseScaleX,
                scaleY: state.baseScaleY,
            })
            .call(() => {
                state.tween = undefined;
                if (state.stopRequested && state.activeCount <= 0) {
                    this.resetArrivalScaleFeedback();
                    return;
                }
                this.playArrivalScaleCycle();
            })
            .start();
    }
}
