import { UIComponent } from '../../../FrameWork/ui/UIComponent';

const BaguetteSwing = {
    angle: 3,
    halfCycleSeconds: 1.55,
    staggerSeconds: 0.75,
    returnSeconds: 0.3,
    enterSeconds: 0.3,
} as const;
const BaguetteClip = 'kenmianbao';

/** 外层拥有准备和入场动画；FX_fagun 只按页面的展示积分采样，不自行播放。 */
export default class UIBakingContestBaguetteUICtrl extends UIComponent {
    private score = 0;
    private target = 0;
    private ready = false;
    private disposed = false;
    private preparing = false;
    private visible = false;
    private returning = false;
    private staggered = false;
    private swingInitialized = false;
    private transitioning = false;
    private animationVersion = 0;
    private baseAngle = 0;
    private baseScaleY = 1;
    private pivot?: cc.Node;
    private entranceTween?: cc.Tween<cc.Node>;
    private swingTween?: cc.Tween<cc.Node>;
    private returnTween?: cc.Tween<cc.Node>;
    private animation?: cc.Animation;
    private clipDuration = 0;
    private eating = false;
    private bread?: cc.Node;
    private crumbs?: cc.Node;
    private plate?: cc.Node;

    public get isReturning(): boolean {
        return this.returning;
    }

    /** 失败重赛以顶部支点展开完整法棍，结束展开后再恢复轻晃。 */
    public getTransitionNode(): cc.Node {
        return this.getChildByUrl('swingPivot');
    }

    public setTransitioning(transitioning: boolean): void {
        if (this.disposed || this.transitioning === transitioning) return;
        this.transitioning = transitioning;
        if (transitioning) {
            this.cancelEntrance();
            this.cancelAnimation(true);
        } else {
            // 回合淡出会恢复整棵树的旧透明度，随后重新采样才能保持准备第一帧。
            if (this.ready) this.refresh();
            if (this.visible && this.preparing) this.startSwing();
        }
    }

    public onLoad(): void {
        super.onLoad();
        this.pivot = this.getChildByUrl('swingPivot');
        this.baseAngle = this.pivot.angle;
        this.baseScaleY = this.pivot.scaleY;
        const effect = this.getChildByUrl('swingPivot/FX_fagun');
        this.animation = effect.getComponent(cc.Animation);
        this.clipDuration = this.animation.getAnimationState(BaguetteClip).duration;
        this.bread = this.getChildByUrl('swingPivot/FX_fagun/mask/fgds_icon_fg5');
        this.crumbs = this.getChildByUrl('swingPivot/FX_fagun/suipian1');
        this.plate = this.getChildByUrl('swingPivot/FX_fagun/panzi');
        this.ready = true;
        this.refresh();
    }

    protected onEnable(): void {
        this.visible = true;
        if (!this.ready) return;
        this.refresh();
        if (this.preparing && !this.transitioning) this.startSwing();
    }

    protected onDisable(): void {
        this.visible = false;
        this.eating = false;
        this.returning = false;
        this.swingInitialized = false;
        this.cancelEntrance();
        this.cancelAnimation(true);
        if (this.ready) this.refresh();
    }

    /** 未开局页面入场时，沿顶部支点展开；普通刷新不重播。 */
    public playEntrance(): void {
        const pivot = this.pivot;
        if (this.disposed || !this.visible || this.transitioning || !pivot || !cc.isValid(pivot, true)) return;
        this.cancelEntrance();
        pivot.scaleY = 0;
        this.entranceTween = cc
            .tween(pivot)
            .to(BaguetteSwing.enterSeconds, { scaleY: this.baseScaleY }, { easing: 'sineOut' })
            .start();
    }

    private cancelEntrance(): void {
        if (!this.entranceTween) return;
        this.entranceTween.stop();
        this.entranceTween = undefined;
        if (this.pivot && cc.isValid(this.pivot, true)) this.pivot.scaleY = this.baseScaleY;
    }

    /** 准备状态重复刷新不重播；退出准备时从当前角度平滑回正。 */
    public setPreparing(
        preparing: boolean,
        staggered = false,
        returnSeconds: number = BaguetteSwing.returnSeconds,
    ): void {
        if (this.disposed || this.preparing === preparing) return;
        this.preparing = preparing;
        if (!preparing) this.cancelEntrance();
        this.staggered = staggered;
        if (!this.ready) return;
        if (preparing) {
            this.returning = false;
            this.refresh();
            if (this.visible && !this.transitioning) this.startSwing();
        } else if (this.visible) {
            this.returnToRest(returnSeconds);
        } else {
            this.returning = false;
            this.cancelAnimation(true);
            this.refresh();
        }
    }

    /** 可先于 onLoad 调用；主页面传入当前播放到的积分，组件不另开计时器。 */
    public setProgress(score: number, target: number, eating = false): void {
        if (this.disposed) return;
        this.score = Number.isFinite(score) ? Math.max(0, score) : 0;
        this.target = Number.isFinite(target) ? Math.max(0, target) : 0;
        this.eating = eating;
        if (this.ready) this.refresh();
    }

    private refresh(): void {
        const animation = this.animation;
        if (!animation || !cc.isValid(animation, true) || !this.bread || !cc.isValid(this.bread, true)) return;
        const preparing = this.preparing || this.returning;
        const progress = !preparing && this.target > 0 ? Math.min(1, this.score / this.target) : 0;
        // 不注册独立播放时钟，暂停、重开和重复刷新都只投影当前展示游标。
        animation.setCurrentTime(progress * this.clipDuration, BaguetteClip);
        animation.sample(BaguetteClip);
        this.bread.active = progress < 1;
        const eating = this.visible && this.eating && !preparing && progress > 0 && progress < 1;
        if (this.crumbs && cc.isValid(this.crumbs, true)) this.crumbs.active = preparing || eating;
        if (this.plate && cc.isValid(this.plate, true)) this.plate.active = true;
    }

    private startSwing(): void {
        this.cancelAnimation();
        const pivot = this.pivot;
        if (!pivot || !cc.isValid(pivot, true)) return;
        if (!this.swingInitialized) {
            this.swingInitialized = true;
            const phase = this.staggered ? BaguetteSwing.staggerSeconds / BaguetteSwing.halfCycleSeconds : 0;
            pivot.angle = this.baseAngle - BaguetteSwing.angle * Math.cos(Math.PI * phase);
            this.swing(1, this.animationVersion, phase);
            return;
        }
        const direction = pivot.angle > this.baseAngle ? -1 : 1;
        this.swing(direction, this.animationVersion);
    }

    private swing(direction: number, version: number, phase = 0): void {
        const pivot = this.pivot;
        if (!pivot || !this.isAnimationCurrent(version) || !this.preparing) return;
        // 对应演示右侧 -0.75 秒延迟：从已走过的相位继续，不先原地等待。
        const start = (1 - Math.cos(Math.PI * phase)) / 2;
        const easing = (time: number): number =>
            ((1 - Math.cos(Math.PI * (phase + (1 - phase) * time))) / 2 - start) / (1 - start);
        this.swingTween = cc
            .tween(pivot)
            .to(
                BaguetteSwing.halfCycleSeconds * (1 - phase),
                { angle: this.baseAngle + BaguetteSwing.angle * direction },
                { easing },
            )
            .call((): void => {
                if (this.isAnimationCurrent(version) && this.preparing) this.swing(-direction, version);
            })
            .start();
    }

    private returnToRest(seconds: number): void {
        this.cancelAnimation();
        const pivot = this.pivot;
        this.returning = !!pivot && cc.isValid(pivot, true) && pivot.angle !== this.baseAngle;
        this.refresh();
        if (!pivot || !this.returning) return;
        const version = this.animationVersion;
        this.returnTween = cc
            .tween(pivot)
            .to(seconds, { angle: this.baseAngle }, { easing: 'sineInOut' })
            .call((): void => {
                if (!this.isAnimationCurrent(version) || this.preparing) return;
                this.returnTween = undefined;
                this.returning = false;
                this.refresh();
            })
            .start();
    }

    private isAnimationCurrent(version: number): boolean {
        return (
            !this.disposed &&
            this.visible &&
            version === this.animationVersion &&
            cc.isValid(this, true) &&
            cc.isValid(this.node, true) &&
            !!this.pivot &&
            cc.isValid(this.pivot, true)
        );
    }

    private cancelAnimation(resetAngle = false): void {
        this.animationVersion++;
        this.swingTween?.stop();
        this.returnTween?.stop();
        this.swingTween = undefined;
        this.returnTween = undefined;
        if (resetAngle && this.pivot && cc.isValid(this.pivot, true)) this.pivot.angle = this.baseAngle;
    }

    protected onDestroy(): void {
        this.disposed = true;
        this.ready = false;
        this.visible = false;
        this.cancelEntrance();
        this.cancelAnimation();
        this.pivot = undefined;
        this.animation = undefined;
        this.bread = undefined;
        this.crumbs = undefined;
        this.plate = undefined;
        super.onDestroy();
    }
}
