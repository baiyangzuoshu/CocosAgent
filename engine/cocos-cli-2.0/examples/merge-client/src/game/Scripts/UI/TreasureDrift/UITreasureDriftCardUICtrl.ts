import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import type { TreasureDriftLevel } from '../../DataModel/TreasureDriftTypes';
import UITreasureDriftRewardListUICtrl from './UITreasureDriftRewardListUICtrl';
import type { TreasureDriftRewardResources } from './UITreasureDriftRewardUICtrl';

/** 单个漂流奖励卡模板；进度动画期间同一档位不重复创建或刷新道具。 */
export default class UITreasureDriftCardUICtrl extends UIComponent {
    private static readonly collectDuration = 0.175;
    private config?: TreasureDriftLevel;
    private glowStyle: 'blue' | 'gold' = 'blue';
    private rewards!: cc.Node;
    private background!: cc.Node;
    private rewardY = 0;
    private backgroundOpacity = 255;
    private collectionToken = 0;
    private collectionTweens: cc.Tween[] = [];

    public onLoad(): void {
        super.onLoad();
        this.rewards = this.getChildByUrl('rewards');
        this.background = this.getChildByUrl('bg');
        this.rewardY = this.rewards.y;
        this.backgroundOpacity = this.background.opacity;
    }

    public setLevel(
        config: TreasureDriftLevel,
        resources: TreasureDriftRewardResources,
        glowStyle: 'blue' | 'gold' = 'blue',
    ): void {
        if (this.config === config && this.glowStyle === glowStyle) return;
        this.resetPresentation();
        this.config = config;
        this.glowStyle = glowStyle;
        const rewards = this.getChildByUrl('rewards');
        const list =
            rewards.getComponent(UITreasureDriftRewardListUICtrl) ||
            rewards.addComponent(UITreasureDriftRewardListUICtrl);
        list.setRewards(config.rewards, resources, glowStyle);
    }

    public playCollect(onComplete: () => void): void {
        this.resetPresentation();
        const token = this.collectionToken;
        let remaining = 2;
        const complete = (): void => {
            if (token !== this.collectionToken || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
            if (--remaining !== 0) return;
            this.collectionToken++;
            this.collectionTweens = [];
            onComplete();
        };
        this.collectionTweens = [
            cc.tween(this.background).to(UITreasureDriftCardUICtrl.collectDuration, { opacity: 0 }).call(complete),
        ];
        this.collectionTweens.forEach((tween: cc.Tween): void => {
            tween.start();
        });
        const list = this.rewards.getComponent(UITreasureDriftRewardListUICtrl);
        if (list) list.playCollect(complete);
        else complete();
    }

    public resetPresentation(): void {
        if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
        this.stopCollection();
        if (cc.isValid(this.rewards, true)) {
            this.rewards.y = this.rewardY;
            this.rewards.getComponent(UITreasureDriftRewardListUICtrl)?.resetPresentation();
        }
        if (cc.isValid(this.background, true)) this.background.opacity = this.backgroundOpacity;
    }

    public stopCollection(): void {
        this.collectionToken++;
        this.collectionTweens.forEach((tween: cc.Tween): void => {
            tween.stop();
        });
        this.collectionTweens = [];
        if (cc.isValid(this.rewards, true))
            this.rewards.getComponent(UITreasureDriftRewardListUICtrl)?.stopCollection();
    }

    protected onEnable(): void {
        this.resetPresentation();
    }

    protected onDisable(): void {
        this.stopCollection();
    }

    protected onDestroy(): void {
        this.stopCollection();
        super.onDestroy();
    }
}
