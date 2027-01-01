import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { HapticStyle, ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type RealPersonPkDataModel from '../../DataModel/RealPersonPkDataModel';
import GameBoardEffect from '../../Game/GameBoardEffect';
import type { Item } from '../../Config/JsonTypes';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import UIAnimationUtil from '../Util/UIAnimationUtil';
import UIUtil from '../Util/UIUtil';
import UIBlankCloseGuard from '../Util/UIBlankCloseGuard';

const RealPersonPkResultFlowState = {
    Loading: 0,
    WaitingMainClose: 1,
    Showing: 2,
    WaitingRewardEnd: 3,
    Finished: 4,
} as const;

export default class UIRealPersonPkResultUICtrl extends UIComponent {
    private static readonly ExitFadeDuration = 0.16;
    private static readonly BoxOpenClip = 'lqbxkai';

    public _model = DataManager.getInstance().getModel<RealPersonPkDataModel>(
        ModelName.RealPersonPkData,
    ) as RealPersonPkDataModel;
    private touchNode!: cc.Node;
    private rewards!: Item[];
    private rank!: number;
    private bgEffect!: cc.Node;
    private bgEffectFollowState?: {
        target: cc.Node;
        follower: cc.Node;
        initialTargetPosition: cc.Vec2;
        initialFollowerPosition: cc.Vec2;
    };
    private rootNode!: cc.Node;

    private boxNode!: cc.Node;
    private boxRootNode!: cc.Node;
    private boxIdleClip: string = '';

    private flashNode!: cc.Node;
    private flashRootNode!: cc.Node;

    private mainAsset!: MainAsset;
    private hasPlayedCelebration = false;
    private displayScale: number = 1;
    private flowState: number = RealPersonPkResultFlowState.Loading;
    private popupSleepOwned = false;
    private skipResultPresentation = false;

    onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);

        this.displayScale = this.node.scale;
        this.node.scale = 0;

        this.mainAsset = this.node.addComponent(MainAsset);

        this.rootNode = this.getChildByUrl('root');
        this.touchNode = this.getChildByUrl('root/touchNode');
        this.boxRootNode = this.getChildByUrl('root/boxRootNode');
        this.flashRootNode = this.getChildByUrl('root/flashRootNode');

        this.touchNode.on(cc.Node.EventType.TOUCH_END, this.onClickCloseBtn, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + ActivityType.RealPersonPk.toString(),
            this.onActivityEnd,
            this,
        );
        this.addUIEventListener(
            UIEventName.UIRealPersonPkMain_closedForRewardResult,
            this.onMainClosedForRewardResult,
            this,
        );
        this.addUIEventListener(UIEventName.UIRealPersonPkMain_closeAfterReward, this.onRewardFlowEnd, this);
    }

    private async initEffect() {
        if (this.bgEffect) {
            return;
        }

        const effectNode = this.getChildByUrl('root/effectNode');
        if (!effectNode) {
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_tongyongguang'].path);
        if (!effectPrefab || !cc.isValid(this.node) || !cc.isValid(effectNode)) return;
        const effect = cc.instantiate(effectPrefab);
        effect.parent = effectNode;
        this.bgEffect = effect;
    }

    private async initFlashEffect() {
        if (this.flashNode) {
            return;
        }

        if (!this.flashRootNode) {
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_lxdyj_bxguang'].path);
        if (!effectPrefab || !cc.isValid(this.node) || !cc.isValid(this.flashRootNode)) return;
        const effect = cc.instantiate(effectPrefab);
        effect.parent = this.flashRootNode;
        this.flashNode = effect;

        this.flashNode.active = false;
    }

    private async initBoxNode(rank: number) {
        type BoxEffectKey = 'FX_sdjs_lqbx1' | 'FX_sdjs_lqbx2' | 'FX_sdjs_lqbx3';

        const key = `FX_sdjs_lqbx${rank}` as BoxEffectKey;
        const config = ArtPath[key];
        if (!config) {
            return;
        }

        const boxPrefab = await this.mainAsset.getPrefab(config.path);
        if (boxPrefab && cc.isValid(this.node) && cc.isValid(this.boxRootNode)) {
            this.boxNode = cc.instantiate(boxPrefab);
            this.boxNode.parent = this.boxRootNode;
            this.boxIdleClip = config.clip;
        }
    }

    private playBoxIdleAnimationFromStart(): void {
        const anim = this.boxNode?.getComponent(cc.Animation);
        if (!anim || !this.boxIdleClip) {
            return;
        }

        anim.stop();
        anim.play(this.boxIdleClip);
    }

    private bindBgEffectPositionFollow(): void {
        const target = this.boxNode?.getChildByName('box1');
        const follower = this.bgEffect;
        const followerParent = follower?.parent;
        if (!target || !follower || !followerParent) {
            return;
        }

        this.bgEffectFollowState = {
            target,
            follower,
            initialTargetPosition: followerParent.convertToNodeSpaceAR(target.convertToWorldSpaceAR(cc.Vec2.ZERO)),
            initialFollowerPosition: follower.getPosition().clone(),
        };
    }

    lateUpdate(): void {
        const state = this.bgEffectFollowState;
        const followerParent = state?.follower.parent;
        if (!state || !followerParent || !cc.isValid(state.target) || !cc.isValid(state.follower)) {
            return;
        }

        const currentTargetPosition = followerParent.convertToNodeSpaceAR(
            state.target.convertToWorldSpaceAR(cc.Vec2.ZERO),
        );
        state.follower.setPosition(
            state.initialFollowerPosition.x + currentTargetPosition.x - state.initialTargetPosition.x,
            state.initialFollowerPosition.y + currentTargetPosition.y - state.initialTargetPosition.y,
        );
    }

    public async initData(data?: { rank?: number; rewards?: Item[] }) {
        this.rewards = data?.rewards ?? [];
        this.rank = data?.rank ?? 0;
        this.skipResultPresentation = GameBoardEffect.isEffectDisabled();

        if (!this.skipResultPresentation) {
            await Promise.all([this.initEffect(), this.initFlashEffect(), this.initBoxNode(this.rank)]);
            if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) {
                return;
            }

            this.updateUI();
        }

        this.beginRewardFlow();
    }

    private beginRewardFlow(): void {
        if (this.flowState !== RealPersonPkResultFlowState.Loading) {
            return;
        }

        this.flowState = RealPersonPkResultFlowState.WaitingMainClose;
        this.acquirePopupSleep();

        const mainView = UIManager.Instance.GetUIView(UIName.UIRealPersonPkMain);
        if (!mainView || !mainView.isValid) {
            this.onMainClosedForRewardResult();
            return;
        }

        this.emitUI(UIEventName.UIRealPersonPkMain_closeForRewardResult);
    }

    private onMainClosedForRewardResult(): void {
        if (this.flowState !== RealPersonPkResultFlowState.WaitingMainClose || !cc.isValid(this.node, true)) {
            return;
        }

        if (this.skipResultPresentation) {
            this.flowState = RealPersonPkResultFlowState.WaitingRewardEnd;
            this.node.active = false;
            this.openRewardOrFinish();
            return;
        }

        this.flowState = RealPersonPkResultFlowState.Showing;
        this.node.scale = this.displayScale;
        this.bindBgEffectPositionFollow();
        this.playBoxIdleAnimationFromStart();
        UIBlankCloseGuard.protect(this.node);
        this.playEnterAnimation();
    }

    private playEnterAnimation(): void {
        if (!this.rootNode) {
            return;
        }

        this.rootNode.y = 2000;
        cc.tween(this.rootNode)
            .to(0.25, { y: -50 }, { easing: 'quadOut' })
            .call(() => {
                if (
                    this.flowState === RealPersonPkResultFlowState.Showing &&
                    !this.hasPlayedCelebration &&
                    this.rank >= 1 &&
                    this.rank <= 3
                ) {
                    this.hasPlayedCelebration = true;
                    DataManager.getInstance().playVibrateShort(HapticStyle.Heavy);
                    SoundManager.Instance.PlaySound(SoundID.activityCelebrate);
                }
            })
            .to(0.12, { y: 0 }, { easing: 'quadInOut' })
            .start();
    }

    private updateUI() {}

    private onActivityEnd(): void {
        if (this.flowState === RealPersonPkResultFlowState.WaitingRewardEnd) {
            return;
        }

        this.finishRewardFlow();
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIRealPersonPkResult)) {
            return;
        }
        this.onClickCloseBtn();
    }

    public async onClickCloseBtn(event?: cc.Event.EventTouch): Promise<void> {
        if (event && !UIBlankCloseGuard.canDismiss(this.node, event)) return;
        if (this.flowState !== RealPersonPkResultFlowState.Showing) {
            return;
        }

        this.flowState = RealPersonPkResultFlowState.WaitingRewardEnd;
        SoundManager.Instance.PlaySound(SoundID.point);

        await this.playExitAnimation();

        if (!cc.isValid(this.node, true)) {
            return;
        }

        this.node.active = false;
        this.openRewardOrFinish();
    }

    private openRewardOrFinish(): void {
        const rewards = this.rewards || [];
        if (rewards.length > 0) {
            this.emitUI(UIControllerName.UIController_UICommonReward, {
                rewards,
                callback: UIEventName.UIRealPersonPkMain_rewardUIEnd,
            });
        } else {
            this.emitUI(UIEventName.UIRealPersonPkMain_rewardUIEnd);
        }
    }

    private onRewardFlowEnd(): void {
        if (this.flowState !== RealPersonPkResultFlowState.WaitingRewardEnd) {
            return;
        }

        this.finishRewardFlow();
    }

    private finishRewardFlow(): void {
        if (this.flowState === RealPersonPkResultFlowState.Finished) {
            return;
        }

        this.flowState = RealPersonPkResultFlowState.Finished;
        this.releasePopupSleep();

        const view = UIManager.Instance.GetUIView(UIName.UIRealPersonPkResult);
        if (view && view.isValid) {
            UIManager.Instance.DestroyUIView(UIName.UIRealPersonPkResult);
        }
    }

    private acquirePopupSleep(): void {
        if (this.popupSleepOwned) {
            return;
        }

        this.popupSleepOwned = true;
        UIManager.Instance.startPopSleep();
    }

    private releasePopupSleep(): void {
        if (!this.popupSleepOwned) {
            return;
        }

        this.popupSleepOwned = false;
        UIManager.Instance.endPopSleep();
    }

    private async playExitAnimation(): Promise<void> {
        await Promise.all([this.fadeOutResultNodes(), this.playBoxOpenAnimation()]);
    }

    private async fadeOutResultNodes(): Promise<void> {
        const fadeNodes = this.getExitFadeNodes();
        if (fadeNodes.length <= 0) {
            return Promise.resolve();
        }

        return Promise.all(
            fadeNodes.map(node =>
                UIAnimationUtil.playFadeOutAnimationAsync({
                    node,
                    duration: UIRealPersonPkResultUICtrl.ExitFadeDuration,
                }),
            ),
        ).then(() => undefined);
    }

    private getExitFadeNodes(): cc.Node[] {
        if (!this.rootNode || !cc.isValid(this.rootNode)) {
            return [];
        }

        return this.rootNode.children.filter(node => node !== this.boxRootNode && node.activeInHierarchy);
    }

    private async playBoxOpenAnimation(): Promise<void> {
        return new Promise<void>(resolve => {
            if (!this.boxNode || !cc.isValid(this.boxNode)) {
                resolve();
                return;
            }

            const anim = this.boxNode.getComponent(cc.Animation);
            if (!anim) {
                resolve();
                return;
            }

            let finished = false;
            const finish = () => {
                if (finished) {
                    return;
                }

                finished = true;
                if (cc.isValid(anim.node)) {
                    anim.off('finished', finish, this);
                }
                resolve();
            };

            cc.Tween.stopAllByTarget(this.boxNode);
            anim.once('finished', finish, this);
            const state = anim.play(UIRealPersonPkResultUICtrl.BoxOpenClip);
            if (!state) {
                finish();
            } else {
                DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
                SoundManager.Instance.PlaySound(SoundID.openBaoxiang);
            }

            this.playFlashAnimation(0.83);
        });
    }

    private playFlashAnimation(delay: number = 0): void {
        const play = () => {
            if (!this.flashNode || !cc.isValid(this.flashNode)) {
                return;
            }

            const anim = this.flashNode.getComponent(cc.Animation);
            if (!anim) {
                return;
            }

            const clipName = ArtPath['FX_lxdyj_bxguang'].clip;
            if (!clipName || !anim.getAnimationState(clipName)) {
                return;
            }

            this.flashNode.active = true;
            anim.stop();
            anim.once(
                'finished',
                () => {
                    if (this.flashNode && cc.isValid(this.flashNode)) {
                        this.flashNode.active = false;
                    }
                },
                this,
            );
            anim.play(clipName);
        };

        if (delay <= 0) {
            play();
            return;
        }

        this.scheduleOnce(play, delay);
    }

    protected onDestroy(): void {
        this.flowState = RealPersonPkResultFlowState.Finished;
        this.releasePopupSleep();

        super.onDestroy();
    }
}
