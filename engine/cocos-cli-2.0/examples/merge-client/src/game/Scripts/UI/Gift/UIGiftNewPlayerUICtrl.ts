import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ArtPath } from '../../Config/ArtPath';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { type Item } from '../../Config/JsonTypes';
import { type CommonRewardFlyTarget, type httpItem } from '../../Config/types';
import UIUtil from '../Util/UIUtil';
import GiftSound from './GiftSound';

export interface UIGiftNewPlayerData {
    rewards: Item[] | httpItem[];
    callback?: string;
    closeCallback?: string;
    flyTargets?: CommonRewardFlyTarget[];
}

const enum NewPlayerGiftPhase {
    Loading,
    Ready,
    Shaking,
    WaitingToOpen,
    Opening,
    Closing,
    WaitingReward,
    Completed,
    Failed,
}

interface NewPlayerGiftFlowState {
    phase: NewPlayerGiftPhase;
    tapCount: number;
}

export default class UIGiftNewPlayerUICtrl extends UIPop {
    private static readonly MaxTapCount = 3;

    private readonly flowState: NewPlayerGiftFlowState = {
        phase: NewPlayerGiftPhase.Loading,
        tapCount: 0,
    };

    private touchNode: cc.Node | null = null;
    private fingerNode: cc.Node | null = null;
    private boxAnimation: cc.Animation | null = null;
    private boxAnimationFinished: (() => void) | null = null;
    private rewardData: UIGiftNewPlayerData | null = null;

    onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);

        this.init(UIName.UIGiftNewPlayer);
        GiftSound.playEnter();

        this.fingerNode = this.getChildByUrl('root/cxxb_icon_xs_sz');
        if (this.fingerNode) {
            this.fingerNode.active = false;
        }

        this.touchNode = this.getChildByUrl('mask');
        if (!this.touchNode) {
            this.failFlow('[UIGiftNewPlayer] touch node unavailable');
            return;
        }
        this.touchNode.on(cc.Node.EventType.TOUCH_END, this.onGiftTap, this);
        this.addUIEventListener(UIEventName.UIGiftNewPlayer_rewardFlowEnd, this.onRewardFlowEnd, this);

        void this.prepareEffects();
    }

    public initData(data?: UIGiftNewPlayerData): boolean {
        if (!data || !Array.isArray(data.rewards) || data.rewards.length === 0) {
            return false;
        }

        this.rewardData = {
            rewards: data.rewards,
            callback: data.callback,
            closeCallback: data.closeCallback,
            flyTargets: data.flyTargets,
        };
        this.tryEnterReadyPhase();
        return true;
    }

    private async prepareEffects(): Promise<void> {
        try {
            await this.registerPrefabs([ArtPath['FX_xslb_baoxiang'].path]);
        } catch (error: unknown) {
            this.failFlow('[UIGiftNewPlayer] effect load failed', error);
            return;
        }

        if (!cc.isValid(this.node, true)) {
            return;
        }

        if (!this.createBoxEffect()) {
            return;
        }

        this.tryEnterReadyPhase();
    }

    private tryEnterReadyPhase(): void {
        if (
            this.flowState.phase === NewPlayerGiftPhase.Loading &&
            this.rewardData &&
            this.rewardData.rewards.length > 0 &&
            this.boxAnimation
        ) {
            this.flowState.phase = NewPlayerGiftPhase.Ready;
            this.showFingerHint();
        }
    }

    private createBoxEffect(): boolean {
        const parent = this.getChildByUrl('root/boxEffectNode');
        const prefab = this.getPrefab(ArtPath['FX_xslb_baoxiang'].path);
        if (!parent || !prefab) {
            return this.failFlow('[UIGiftNewPlayer] box effect unavailable');
        }

        const effectNode = cc.instantiate(prefab);
        effectNode.parent = parent;
        effectNode.setPosition(0, 0);
        this.boxAnimation = effectNode.getComponent(cc.Animation);
        if (!this.boxAnimation) {
            return this.failFlow('[UIGiftNewPlayer] box animation unavailable');
        }

        const clickClip = ArtPath['FX_xslb_baoxiang'].clickClip;
        const openClip = ArtPath['FX_xslb_baoxiang'].openClip;
        if (!this.boxAnimation.getAnimationState(clickClip) || !this.boxAnimation.getAnimationState(openClip)) {
            return this.failFlow('[UIGiftNewPlayer] required box animation clip unavailable');
        }

        return true;
    }

    private onGiftTap(): void {
        if (!this.canAcceptTap()) {
            return;
        }

        GiftSound.playTap();
        this.flowState.tapCount++;
        const isFinalTap = this.flowState.tapCount >= UIGiftNewPlayerUICtrl.MaxTapCount;
        this.flowState.phase = isFinalTap ? NewPlayerGiftPhase.WaitingToOpen : NewPlayerGiftPhase.Shaking;
        if (isFinalTap) {
            this.hideFingerHint();
        }

        const started = this.playBoxAnimation(ArtPath['FX_xslb_baoxiang'].clickClip, () => {
            if (this.flowState.phase === NewPlayerGiftPhase.WaitingToOpen) {
                this.playOpenAnimation();
                return;
            }
            if (this.flowState.phase === NewPlayerGiftPhase.Shaking) {
                this.flowState.phase = NewPlayerGiftPhase.Ready;
            }
        });
        if (!started) {
            this.failFlow('[UIGiftNewPlayer] shake animation failed to start');
        }
    }

    private canAcceptTap(): boolean {
        return (
            (this.flowState.phase === NewPlayerGiftPhase.Ready ||
                this.flowState.phase === NewPlayerGiftPhase.Shaking) &&
            this.flowState.tapCount < UIGiftNewPlayerUICtrl.MaxTapCount &&
            !!this.boxAnimation
        );
    }

    private playOpenAnimation(): void {
        if (this.flowState.phase !== NewPlayerGiftPhase.WaitingToOpen) {
            return;
        }

        this.flowState.phase = NewPlayerGiftPhase.Opening;
        GiftSound.playOpen();
        const started = this.playBoxAnimation(
            ArtPath['FX_xslb_baoxiang'].openClip,
            this.onOpenAnimationFinished.bind(this),
        );
        if (!started) {
            this.failFlow('[UIGiftNewPlayer] open animation failed to start');
        }
    }

    private failFlow(message: string, error?: unknown): false {
        this.flowState.phase = NewPlayerGiftPhase.Failed;
        this.hideFingerHint();
        if (error === undefined) {
            console.error(message);
        } else {
            console.error(message, error);
        }
        return false;
    }

    private showFingerHint(): void {
        const fingerNode = this.fingerNode;
        if (!fingerNode || !cc.isValid(fingerNode, true)) {
            return;
        }

        fingerNode.active = true;
        UIUtil.playShouzhiScaleTween(fingerNode);
    }

    private hideFingerHint(): void {
        const fingerNode = this.fingerNode;
        if (!fingerNode || !cc.isValid(fingerNode, true)) {
            return;
        }

        UIUtil.stopShouzhiScaleTween(fingerNode);
        fingerNode.active = false;
    }

    private playBoxAnimation(clipName: string, onFinished: () => void): boolean {
        const animation = this.boxAnimation;
        if (!animation || !animation.getAnimationState(clipName)) {
            return false;
        }

        animation.off(cc.Animation.EventType.FINISHED, this.onBoxAnimationFinished, this);
        animation.stop();
        this.boxAnimationFinished = onFinished;
        animation.once(cc.Animation.EventType.FINISHED, this.onBoxAnimationFinished, this);
        const state = animation.play(clipName, 0);
        if (!state) {
            animation.off(cc.Animation.EventType.FINISHED, this.onBoxAnimationFinished, this);
            this.boxAnimationFinished = null;
            return false;
        }
        return true;
    }

    private onBoxAnimationFinished(): void {
        this.finishCurrentBoxAnimation();
    }

    private finishCurrentBoxAnimation(): void {
        const onFinished = this.boxAnimationFinished;
        this.boxAnimationFinished = null;
        if (onFinished) {
            onFinished();
        }
    }

    private onOpenAnimationFinished(): void {
        if (this.flowState.phase !== NewPlayerGiftPhase.Opening) {
            return;
        }

        this.flowState.phase = NewPlayerGiftPhase.Closing;
        const rewardData = this.rewardData;
        this.playExitAnimation(() => this.completeGiftFlow(rewardData));
    }

    private playExitAnimation(onFinished: () => void): void {
        if (!cc.isValid(this.node, true)) {
            return;
        }

        this.playCloseScaleAction(() => {
            if (cc.isValid(this.node, true) && this.flowState.phase === NewPlayerGiftPhase.Closing) {
                onFinished();
            }
        });
    }

    private completeGiftFlow(rewardData: UIGiftNewPlayerData | null): void {
        if (!rewardData || rewardData.rewards.length === 0) {
            this.flowState.phase = NewPlayerGiftPhase.Completed;
            UIManager.Instance.DestroyUIView(UIName.UIGiftNewPlayer);
            return;
        }

        this.flowState.phase = NewPlayerGiftPhase.WaitingReward;
        this.node.active = false;
        this.emitUI(UIControllerName.UIController_UICommonReward, {
            ...rewardData,
            callback: UIEventName.UIGiftNewPlayer_rewardFlowEnd,
        });
    }

    private onRewardFlowEnd(): void {
        if (this.flowState.phase !== NewPlayerGiftPhase.WaitingReward) {
            return;
        }

        this.flowState.phase = NewPlayerGiftPhase.Completed;
        const callback = this.rewardData?.callback;
        this.rewardData = null;
        if (callback) {
            this.emitUI(callback);
        }

        const view = UIManager.Instance.GetUIView(UIName.UIGiftNewPlayer);
        if (view && cc.isValid(view, true)) {
            UIManager.Instance.DestroyUIView(UIName.UIGiftNewPlayer);
        }
    }

    protected onDestroy(): void {
        cc.Tween.stopAllByTarget(this.node);
        this.hideFingerHint();
        this.fingerNode = null;

        const touchNode = this.touchNode;
        this.touchNode = null;
        if (touchNode && cc.isValid(touchNode, true)) {
            touchNode.off(cc.Node.EventType.TOUCH_END, this.onGiftTap, this);
        }

        const boxAnimation = this.boxAnimation;
        this.boxAnimation = null;
        if (boxAnimation && cc.isValid(boxAnimation, true)) {
            boxAnimation.off(cc.Animation.EventType.FINISHED, this.onBoxAnimationFinished, this);
        }
        this.boxAnimationFinished = null;
        super.onDestroy();
    }
}
