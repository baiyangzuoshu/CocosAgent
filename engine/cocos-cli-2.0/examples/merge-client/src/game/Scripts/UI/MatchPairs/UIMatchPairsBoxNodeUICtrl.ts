import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { ServiceName, MatchPairsBoxState, SoundID } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import MainAsset from '../../Main/MainAsset';
import type { TBLotteryReward } from '../../Config/JsonTypes';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UIUtil from '../Util/UIUtil';

export default class UIMatchPairsBoxNodeUICtrl extends UIComponent {
    private id: number = 0;
    private num: number = -1;
    private state: number = -1;
    private rewardConfig?: TBLotteryReward;

    private receivedNode!: cc.Node;
    private icon!: cc.Sprite;
    private numNode!: cc.Node;
    private clickBtn!: cc.Node;

    private boxScale: number = 1;
    private receivedNodeScale: number = 1;

    private _isViewReady: boolean = false;
    private _isDataReady: boolean = false;

    private grayColor = new cc.Color().fromHEX('#BCBCBC');
    private whiteColor = new cc.Color().fromHEX('#FFFFFF');

    private mainAsset!: MainAsset;

    onLoad() {
        super.onLoad();

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);

        this.receivedNode = this.getChildByUrl('received');
        this.icon = this.getChildByUrl('icon').getComponent(cc.Sprite);
        this.boxScale = this.icon.node.scale;
        this.receivedNodeScale = this.receivedNode.scale;
        this.numNode = this.getChildByUrl('num');

        this.clickBtn = this.getChildByUrl('clickBtn');
        this.clickBtn.on('click', this.onClickBtn, this);

        this._isViewReady = true;
        this.refreshUI();
    }

    private onClickBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIEventName.UIMatchPairs_clickBox, { id: this.id, node: this.node });
    }

    public initData(data: { config: TBLotteryReward; state: number }): void {
        this.rewardConfig = data.config;
        this.id = data.config.id;
        this.num = data.config.points;
        this.state = data.state;

        this._isDataReady = true;
        this.refreshUI();
    }

    private refreshUI(): void {
        if (!this._isViewReady || !this._isDataReady) {
            return;
        }

        this.updateState(this.state);
        this.updateIcon();
        this.updateNum(this.num);
    }

    private updateState(state: number): void {
        this.receivedNode.active = state === MatchPairsBoxState.Claimed;
    }

    private updateIcon(): void {
        const rewardConfig = this.rewardConfig;
        if (!rewardConfig) {
            return;
        }

        const isClaimed = this.state === MatchPairsBoxState.Claimed;

        const res = rewardConfig.res.toString();
        const imgName = isClaimed ? `${res}_${res}` : res;

        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            imgName,
            rewardConfig.document,
        );
        if (spriteFrame) {
            this.icon.spriteFrame = spriteFrame;
            UIUtil.setNodeColor(this.icon.node, isClaimed ? this.grayColor : this.whiteColor);
        }
    }

    private updateNum(num: number): void {
        if (!this.numNode) {
            return;
        }

        UIUtil.setLabelString(this.numNode, num.toString());
    }

    // 播放入场动画
    public playOpenAnimation(animationEnd?: () => void): Promise<void> {
        this.state = MatchPairsBoxState.Claimed;
        SoundManager.Instance.PlaySound(SoundID.openBaoxiang);
        return new Promise(resolve => {
            const finish = this.createOnce(() => {
                animationEnd?.();
                resolve();
            });

            const node = this.icon.node;

            if (!node || !cc.isValid(node)) {
                finish();
                return;
            }

            const startPosX = node.x;
            cc.Tween.stopAllByTarget(node);
            cc.tween(node)
                .to(0.05, { x: startPosX + 2 })
                .to(0.05, { x: startPosX })
                .to(0.05, { x: startPosX - 2 })
                .to(0.05, { x: startPosX })
                .to(0.05, { x: startPosX + 2 })
                .to(0.05, { x: startPosX })
                .to(0.05, { x: startPosX - 2 })
                .to(0.05, { x: startPosX })
                .to(0.05, { x: startPosX + 2 })
                .to(0.05, { x: startPosX })
                .to(0.05, { x: startPosX - 2 })
                .to(0.05, { x: startPosX })
                .to(0.05, { x: startPosX + 2 })
                .to(0.05, { x: startPosX })
                .to(0.05, { x: startPosX - 2 })
                .to(0.05, { x: startPosX })
                .to(0.05, { x: startPosX + 2 })
                .to(0.05, { x: startPosX })
                .to(0.05, { x: startPosX - 2 })
                .to(0.05, { x: startPosX })
                .call(() => {
                    this.playRewardBurstStage(this.boxScale, finish);
                })
                .start();
        });
    }

    private playRewardBurstStage(startScale: number, stageEnd: () => void): void {
        const node = this.icon.node;
        if (!node || !cc.isValid(node)) {
            stageEnd();
            return;
        }

        const onStageDone = this.createDoneCounter(2, () => {
            this.updateIcon();
            this.playRewardReceivedStage(startScale, stageEnd);
        });

        cc.Tween.stopAllByTarget(node);
        cc.tween(node)
            .to(0.12, { scale: startScale * 0.9 }, { easing: 'backOut' })
            .to(0.12, { scale: startScale }, { easing: 'backOut' })
            .call(onStageDone)
            .start();

        this.playBurstEffect(onStageDone);
    }

    private playRewardReceivedStage(startScale: number, animationEnd: () => void): void {
        const node = this.icon.node;
        if (!node || !cc.isValid(node)) {
            animationEnd();
            return;
        }

        cc.Tween.stopAllByTarget(node);
        cc.tween(node)
            .to(0.12, { scale: startScale * 1.1 }, { easing: 'backOut' })
            .call(() => {
                this.showReceivedState(animationEnd);
            })
            .start();
    }

    private async playBurstEffect(effectEnd: () => void): Promise<void> {
        if (!this.node || !cc.isValid(this.node) || !this.node.parent || !cc.isValid(this.node.parent)) {
            effectEnd();
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_hecheng1'].path);
        if (
            !effectPrefab ||
            !this.node ||
            !cc.isValid(this.node) ||
            !this.node.parent ||
            !cc.isValid(this.node.parent)
        ) {
            effectEnd();
            return;
        }

        const effectNode = cc.instantiate(effectPrefab);
        if (!effectNode) {
            effectEnd();
            return;
        }

        effectNode.parent = this.node.parent;
        effectNode.setPosition(this.node.x, this.node.y);
        effectNode.zIndex = this.node.zIndex + 1;
        effectNode.active = true;
        this.resetEffectParticles(effectNode);

        const finishEffect = this.createOnce(() => {
            if (cc.isValid(effectNode)) {
                effectNode.destroy();
            }
            effectEnd();
        });

        const anim = effectNode.getComponent(cc.Animation);
        if (!anim) {
            this.scheduleOnce(finishEffect, 0.8);
            return;
        }

        anim.stop();
        const state = anim.getAnimationState('hebing') ? anim.play('hebing') : anim.play();
        if (!state) {
            finishEffect();
            return;
        }

        anim.once('finished', finishEffect, this);
        this.scheduleOnce(finishEffect, (state.duration > 0 ? state.duration : 0.8) + 0.05);
    }

    private showReceivedState(animationEnd?: () => void): void {
        if (this.icon && cc.isValid(this.icon.node)) {
            UIUtil.setNodeColor(this.icon.node, this.grayColor);
        }

        animationEnd?.();
    }

    public playReceivedNodeAnimation(animationEnd?: () => void): void {
        const node = this.receivedNode;
        if (!node || !cc.isValid(node)) {
            animationEnd?.();
            return;
        }

        const scale = this.receivedNodeScale;
        node.active = true;
        node.scale = scale;

        cc.Tween.stopAllByTarget(node);
        cc.tween(node)
            .to(0.06, { scale: scale * 0.9 }, { easing: 'quadOut' })
            .to(0.06, { scale: scale * 1.1 }, { easing: 'quadOut' })
            .to(0.06, { scale: scale * 0.9 }, { easing: 'quadOut' })
            .to(0.06, { scale: scale * 1.1 }, { easing: 'quadOut' })
            .to(0.06, { scale }, { easing: 'quadOut' })
            .call(() => {
                animationEnd?.();
            })
            .start();
    }

    private resetEffectParticles(node: cc.Node): void {
        node.getComponentsInChildren(cc.ParticleSystem).forEach(ps => {
            ps.stopSystem();
            ps.resetSystem();
        });
    }

    private createDoneCounter(total: number, done: () => void): () => void {
        if (total <= 0) {
            done();
            return () => {};
        }

        let count = 0;
        return () => {
            count++;
            if (count >= total) {
                done();
            }
        };
    }

    private createOnce(callback: () => void): () => void {
        let called = false;
        return () => {
            if (called) {
                return;
            }
            called = true;
            callback();
        };
    }

    protected onDestroy(): void {
        super.onDestroy();
    }
}
