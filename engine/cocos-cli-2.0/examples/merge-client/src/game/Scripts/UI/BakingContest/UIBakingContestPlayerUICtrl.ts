import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { UIEventName } from '../../Config/UIEventName';
import type { BakingContestPlayer } from '../../DataModel/BakingContestTypes';
import SDKAdapter from '../../SDKAdapter';
import UIUtil from '../Util/UIUtil';
import { bakingContestPlayerAppearance } from './BakingContestPlayerAppearance';

interface BakingContestPlayerViewData {
    readonly player?: BakingContestPlayer;
    readonly isSelf: boolean;
    readonly isOpponent: boolean;
    readonly matching?: boolean;
    readonly startWithSecondStrip?: boolean;
    readonly canChangeTeammate?: boolean;
    readonly mvpRoleId?: number;
    readonly onRollStep?: () => void;
    readonly onAvatarSettled?: () => void;
}

const AvatarAnimation = {
    rollCycleSeconds: 0.48,
    portraitsPerCycle: 3,
    playSeconds: 1,
    settleHalfSeconds: 0.1,
    overshootOffsetRatio: 0.04,
    buttonScales: [1.2, 1, 1.1, 1],
    buttonStepSeconds: 0.08,
} as const;

/** 头像向上连续滚动，结果接在最后一张长图下方，回弹后显示换队友按钮。 */
export default class UIBakingContestPlayerUICtrl extends UIComponent {
    public get isAvatarAnimating(): boolean {
        return this.rolling || this.revealing || this.playPending;
    }
    private data?: BakingContestPlayerViewData;
    private displayedScore?: number;
    private ready = false;
    private visible = false;
    private disposed = false;
    private avatarVersion = 0;
    private animationVersion = 0;
    private roleId?: number;
    private avatarUrl = '';
    private loading = false;
    private standalonePlayback = false;
    private playPending = false;
    private avatarFrame?: cc.SpriteFrame;
    private image!: cc.Sprite;
    private defaultFrame!: cc.SpriteFrame;
    private defaultWidth = 0;
    private defaultHeight = 0;
    private avatarParent!: cc.Node;
    private avatarX = 0;
    private avatarY = 0;
    private rollRoot!: cc.Node;
    private resultSlot!: cc.Node;
    private list1!: cc.Node;
    private list2!: cc.Node;
    private rolling = false;
    private minimumRollFinished = false;
    private revealing = false;
    private rollTween?: cc.Tween<cc.Node>;
    private settleTween?: cc.Tween<cc.Node>;
    private durationTween?: cc.Tween<cc.Node>;
    private activeStrip?: cc.Node;
    private lastStrip?: cc.Node;
    private matchButton!: cc.Node;
    private matchButtonScaleX = 1;
    private matchButtonScaleY = 1;
    private matchButtonTween?: cc.Tween<cc.Node>;

    public onLoad(): void {
        super.onLoad();
        this.AddButtonListener('matchBtn', this.onChangeTeammate, this);
        this.matchButton = this.getChildByUrl('matchBtn');
        this.matchButtonScaleX = this.matchButton.scaleX;
        this.matchButtonScaleY = this.matchButton.scaleY;
        this.matchButton.active = false;
        this.image = this.getChildByUrl('mask/avatar').getComponent(cc.Sprite);
        this.defaultFrame = this.image.spriteFrame;
        this.defaultWidth = this.image.node.width;
        this.defaultHeight = this.image.node.height;
        this.avatarParent = this.image.node.parent;
        this.avatarX = this.image.node.x;
        this.avatarY = this.image.node.y;
        this.rollRoot = this.getChildByUrl('mask/rolling');
        this.list1 = this.getChildByUrl('mask/rolling/avatarList1');
        this.list2 = this.getChildByUrl('mask/rolling/avatarList2');
        // 仅动画外层，图片覆盖尺寸仍按原 mask 计算，迟到下载不影响轻弹缩放。
        this.resultSlot = new cc.Node('avatarResult');
        this.resultSlot.active = false;
        this.resultSlot.parent = this.avatarParent;
        this.resultSlot.setContentSize(this.avatarParent.width, this.avatarParent.height);
        this.resultSlot.addComponent(cc.Mask).type = cc.Mask.Type.RECT;
        this.ready = true;
        this.refresh();
    }

    protected onEnable(): void {
        this.visible = true;
        if (this.ready) this.refresh();
    }

    protected onDisable(): void {
        this.visible = false;
        if (this.ready) {
            this.stopAnimation();
            this.hideMatchButton();
        }
    }

    public setData(data: BakingContestPlayerViewData): void {
        if (this.disposed) return;
        if (
            this.data?.player?.roleId !== data.player?.roleId ||
            this.data?.player?.avatar !== data.player?.avatar ||
            this.data?.player?.playerKind !== data.player?.playerKind
        ) {
            this.standalonePlayback = false;
            this.playPending = false;
        }
        this.data = data;
        this.displayedScore = data.player?.score;
        if (this.ready) this.refresh();
    }

    /** 仅更新积分，避免每一帧重走头像下载和匹配流程。 */
    public setDisplayedScore(score: number): void {
        if (this.disposed) return;
        this.displayedScore = score;
        if (this.ready) this.refreshScore();
    }

    /** 飞行起点由玩家预制体自己提供，主页不依赖其内部布局坐标。 */
    public getScoreNode(): cc.Node {
        return this.getChildByUrl('score');
    }

    private refreshScore(): void {
        const score = this.displayedScore?.toString() ?? '—';
        this.getChildByUrl('score').getComponent(cc.Label).string = score;
    }

    /** 至少滚动一秒，再滚完最后一张长图并带出结果；图片异步更新不改变时序。 */
    public playAvatar(url: string): void {
        if (this.disposed) return;
        this.standalonePlayback = true;
        this.playPending = !!url;
        this.avatarVersion++;
        this.avatarUrl = url;
        this.loading = false;
        if (!this.ready) return;
        this.stopAnimation();
        this.releaseAvatar();
        this.refresh();
    }

    private refresh(): void {
        const data = this.data;
        const isOpponent = data?.isOpponent === true;
        const showAvatar =
            this.standalonePlayback || data?.isSelf === true || !!data?.player || data?.matching === true;
        this.getChildByUrl('teammatePlaceholder').active = !showAvatar && !isOpponent;
        this.getChildByUrl('opponentPlaceholder').active = !showAvatar && isOpponent;
        this.getChildByUrl('mask').active = showAvatar;
        this.getChildByUrl('frame1').active = showAvatar && !isOpponent;
        this.getChildByUrl('frame2').active = showAvatar && isOpponent;
        this.getChildByUrl('my').active = data?.isSelf === true;
        this.getChildByUrl('bg1').active = !isOpponent;
        this.getChildByUrl('bg2').active = isOpponent;
        this.refreshScore();
        if (!data && !this.standalonePlayback) {
            this.refreshMatchButton();
            return;
        }
        if (!this.standalonePlayback) this.refreshPlayerAvatar();
        if (this.avatarUrl && !this.avatarFrame && !this.loading) void this.loadAvatar(this.avatarUrl);
        this.refreshPresentation();
        this.refreshMatchButton();
    }

    private refreshMatchButton(): void {
        const data = this.data;
        const show =
            this.visible &&
            data?.canChangeTeammate === true &&
            !!data.player &&
            !data.isSelf &&
            !data.isOpponent &&
            !data.matching &&
            !this.isAvatarAnimating;
        if (!show) {
            this.hideMatchButton();
            return;
        }
        if (this.matchButton.active) return;
        this.matchButton.active = true;
        this.matchButton.setScale(0);
        const tween = cc.tween(this.matchButton);
        AvatarAnimation.buttonScales.forEach((scale): void => {
            tween.to(AvatarAnimation.buttonStepSeconds, {
                scaleX: this.matchButtonScaleX * scale,
                scaleY: this.matchButtonScaleY * scale,
            });
        });
        this.matchButtonTween = tween
            .call((): void => {
                if (this.matchButtonTween === tween) this.matchButtonTween = undefined;
            })
            .start();
    }

    private hideMatchButton(): void {
        this.matchButtonTween?.stop();
        this.matchButtonTween = undefined;
        if (!cc.isValid(this.matchButton, true)) return;
        this.matchButton.active = false;
        this.matchButton.setScale(this.matchButtonScaleX, this.matchButtonScaleY);
    }

    private onChangeTeammate(): void {
        if (
            this.disposed ||
            !this.visible ||
            this.isAvatarAnimating ||
            this.matchButtonTween ||
            !this.matchButton.active
        )
            return;
        this.emitUI(UIEventName.BakingContest_changeTeammateRequested, this);
    }

    private refreshPlayerAvatar(): void {
        const data = this.data;
        if (!data) return;
        const url = data.player ? bakingContestPlayerAppearance(data.player).avatar : '';
        if (this.roleId !== data.player?.roleId || this.avatarUrl !== url) {
            this.avatarVersion++;
            this.roleId = data.player?.roleId;
            this.avatarUrl = url;
            this.loading = false;
            // 回包只更新结果图片，保留本次滚动已经播放的时长。
            if (!this.rolling || data.isSelf) this.stopAnimation();
            this.releaseAvatar();
        }
    }

    private refreshPresentation(): void {
        if (!this.visible || this.revealing) return;
        if (this.standalonePlayback) {
            if (this.playPending) {
                this.playPending = false;
                this.startRolling();
            } else if (this.rolling && this.minimumRollFinished) {
                this.revealAvatar(this.animationVersion);
            } else if (!this.rolling) {
                this.showStaticAvatar();
            }
            return;
        }
        const shouldRoll = !this.data?.isSelf && this.data?.matching === true;
        if (shouldRoll) {
            if (!this.rolling) this.startRolling();
        } else if (this.rolling) {
            if (this.minimumRollFinished) this.revealAvatar(this.animationVersion);
        } else {
            this.showStaticAvatar();
        }
    }

    private startRolling(): void {
        this.rolling = true;
        this.minimumRollFinished = false;
        this.refreshMatchButton();
        this.image.node.active = false;
        this.rollRoot.active = true;
        this.rollRoot.y = 0;
        const first = this.data?.startWithSecondStrip ? this.list2 : this.list1;
        const second = first === this.list1 ? this.list2 : this.list1;
        first.y = 0;
        this.list1.active = true;
        this.list2.active = true;
        this.positionStripBelow(second, first);
        this.rollStep(first, this.animationVersion);
        const version = this.animationVersion;
        this.durationTween = cc
            .tween(this.node)
            .delay(AvatarAnimation.playSeconds)
            .call((): void => {
                if (!this.isAnimationCurrent(version)) return;
                this.durationTween = undefined;
                this.minimumRollFinished = true;
                this.refreshPresentation();
            })
            .start();
    }

    private stripBottom(strip: cc.Node): number {
        return (
            strip.y +
            Math.min(-strip.anchorY * strip.height * strip.scaleY, (1 - strip.anchorY) * strip.height * strip.scaleY)
        );
    }

    private positionStripBelow(strip: cc.Node, previous: cc.Node): void {
        strip.y =
            this.stripBottom(previous) -
            Math.max(-strip.anchorY * strip.height * strip.scaleY, (1 - strip.anchorY) * strip.height * strip.scaleY);
    }

    /** 网页三张头像 0.48 秒，按当前窗口和长图的实际尺寸换算，避免资源改尺寸后变速。 */
    private get rollSpeed(): number {
        return (
            (Math.max(1, this.avatarParent.height) * AvatarAnimation.portraitsPerCycle) /
            AvatarAnimation.rollCycleSeconds
        );
    }

    private rollStep(strip: cc.Node, version: number): void {
        if (!this.isAnimationCurrent(version)) return;
        if (!this.revealing) this.data?.onRollStep?.();
        this.activeStrip = strip;
        const next = strip === this.list1 ? this.list2 : this.list1;
        const target =
            this.avatarParent.height * (1 - this.avatarParent.anchorY) - this.stripBottom(strip) * this.rollRoot.scaleY;
        this.rollTween = cc
            .tween(this.rollRoot)
            .to(Math.max(0.001, (target - this.rollRoot.y) / this.rollSpeed), { y: target })
            .call((): void => {
                if (!this.isAnimationCurrent(version)) return;
                if (this.revealing) {
                    if (strip === this.lastStrip) this.finishAvatarRoll(version);
                    else this.rollStep(next, version);
                    return;
                }
                this.positionStripBelow(strip, next);
                this.rollStep(next, version);
            })
            .start();
    }

    private revealAvatar(version: number): void {
        const strip = this.activeStrip;
        if (!strip || !this.isAnimationCurrent(version)) return;
        const next = strip === this.list1 ? this.list2 : this.list1;
        const bottom = this.rollRoot.y + this.stripBottom(strip) * this.rollRoot.scaleY;
        // 下一张已经进入窗口时也要完整滚完，避免把已露出的随机头像突然换成结果。
        this.lastStrip = bottom <= -this.avatarParent.anchorY * this.avatarParent.height ? strip : next;
        if (this.lastStrip === strip) next.active = false;
        this.revealing = true;
        this.resultSlot.parent = this.rollRoot;
        this.resultSlot.setContentSize(this.avatarParent.width, this.avatarParent.height);
        this.resultSlot.setScale(1 / this.rollRoot.scaleX, 1 / this.rollRoot.scaleY);
        this.resultSlot.setPosition(
            (this.avatarX - this.rollRoot.x) / this.rollRoot.scaleX,
            this.stripBottom(this.lastStrip) -
                (this.resultSlot.height * (1 - this.resultSlot.anchorY)) / this.rollRoot.scaleY,
        );
        this.resultSlot.active = true;
        this.image.node.parent = this.resultSlot;
        this.image.node.setPosition(0, 0);
        this.image.node.active = true;
    }

    private finishAvatarRoll(version: number): void {
        this.rolling = false;
        this.rollTween = undefined;
        const target = this.avatarY - this.resultSlot.y * this.rollRoot.scaleY;
        const overshoot = target + this.avatarParent.height * AvatarAnimation.overshootOffsetRatio;
        this.settleTween = cc
            .tween(this.rollRoot)
            .to(Math.max(0.001, (overshoot - this.rollRoot.y) / this.rollSpeed), { y: overshoot })
            .to(AvatarAnimation.settleHalfSeconds, { y: target }, { easing: 'sineOut' })
            .call((): void => {
                if (!this.isAnimationCurrent(version)) return;
                this.stopAnimation();
                this.showStaticAvatar();
                if (this.data?.player && !this.data.matching) this.data.onAvatarSettled?.();
            })
            .start();
    }

    private showStaticAvatar(): void {
        this.rollRoot.active = false;
        this.image.node.setPosition(this.avatarX, this.avatarY);
        this.image.node.active = true;
        this.refreshMatchButton();
    }

    private stopAnimation(): void {
        this.cancelAnimation();
        const imageNode = cc.isValid(this.image, true) ? this.image.node : undefined;
        if (imageNode && cc.isValid(imageNode, true)) {
            if (imageNode.parent === this.resultSlot && cc.isValid(this.avatarParent, true)) {
                imageNode.parent = this.avatarParent;
            }
            imageNode.setPosition(this.avatarX, this.avatarY);
        }
        if (cc.isValid(this.resultSlot, true)) {
            this.resultSlot.active = false;
            if (cc.isValid(this.avatarParent, true)) this.resultSlot.parent = this.avatarParent;
            this.resultSlot.setScale(1);
        }
        if (cc.isValid(this.rollRoot, true)) this.rollRoot.active = false;
    }

    /** 销毁时子节点可能已释放，只停止持有的动画，不再写入显示对象。 */
    private cancelAnimation(): void {
        this.animationVersion++;
        this.rollTween?.stop();
        this.settleTween?.stop();
        this.durationTween?.stop();
        this.rollTween = undefined;
        this.settleTween = undefined;
        this.durationTween = undefined;
        this.rolling = false;
        this.revealing = false;
        this.minimumRollFinished = false;
        this.activeStrip = undefined;
        this.lastStrip = undefined;
    }

    private async loadAvatar(url: string): Promise<void> {
        if (SDKAdapter.getInstance().isWebGame()) {
            return;
        }

        const version = this.avatarVersion;
        this.loading = true;
        this.refreshPresentation();
        try {
            const url1 = util.processUrl(url);
            const texture = await LoadRemoteManager.getInstance().loadImageAsync(url1);
            if (!texture || !this.isCurrent(version)) return;
            this.avatarFrame = new cc.SpriteFrame(texture);
            // 只替换图片和覆盖尺寸，下载完成不改变节点位置或重播动画。
            this.image.spriteFrame = this.avatarFrame;
            UIUtil.fitSpriteFrameCover(this.image, this.avatarParent);
        } catch (error: unknown) {
            if (this.isCurrent(version)) console.error('[BakingContestPlayer] 头像加载失败', error);
        } finally {
            if (this.isCurrent(version)) {
                this.loading = false;
                this.refreshPresentation();
            }
        }
    }

    private isCurrent(version: number): boolean {
        return (
            !this.disposed && version === this.avatarVersion && cc.isValid(this, true) && cc.isValid(this.node, true)
        );
    }

    private isAnimationCurrent(version: number): boolean {
        return this.visible && version === this.animationVersion && this.isCurrent(this.avatarVersion);
    }

    private releaseAvatar(): void {
        this.image.spriteFrame = this.defaultFrame;
        this.image.node.setContentSize(this.defaultWidth, this.defaultHeight);
        this.avatarFrame?.destroy();
        this.avatarFrame = undefined;
    }

    protected onDestroy(): void {
        this.matchButtonTween?.stop();
        this.matchButtonTween = undefined;
        this.disposed = true;
        this.visible = false;
        this.avatarVersion++;
        this.cancelAnimation();
        this.avatarFrame?.destroy();
        this.avatarFrame = undefined;
        super.onDestroy();
    }
}
