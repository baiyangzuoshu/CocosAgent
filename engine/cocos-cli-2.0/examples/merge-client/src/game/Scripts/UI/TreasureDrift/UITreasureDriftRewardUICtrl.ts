import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { ArtPath } from '../../Config/ArtPath';
import { ServiceName } from '../../Config/Constant';
import type { TreasureDriftReward } from '../../DataModel/TreasureDriftTypes';
import type { IJsonService } from '../../Service/JsonService';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UILabelText from '../Util/UILabelText';
import UIUtil from '../Util/UIUtil';
import UITreasureDriftGlowUICtrl from './UITreasureDriftGlowUICtrl';

export interface TreasureDriftRewardResources {
    readonly rewardPrefab: cc.Prefab;
    readonly glowPrefab: cc.Prefab;
    readonly collectPrefab: cc.Prefab;
}

/** 单项奖励：直接更新预制体的图标和数量，每项独立控制背景光。 */
export default class UITreasureDriftRewardUICtrl extends UIComponent {
    private static readonly pulseScale = 1.2;
    private static readonly pulseDuration = 0.075;
    private static readonly squashDuration = 0.05;
    private static readonly squashRatio = 0.8;
    private static readonly moveDuration = 0.175;
    private static readonly moveDistance = 40;
    private static readonly moveScale = 1.2;
    private static readonly shrinkDelay = 0.15;
    private static readonly shrinkDuration = 0.1;
    private glow!: UITreasureDriftGlowUICtrl;
    private glowStyle?: 'blue' | 'gold';
    private content!: cc.Node;
    private icon!: cc.Node;
    private num!: cc.Node;
    private contentY = 0;
    private iconScale!: cc.Vec2;
    private numScale!: cc.Vec2;
    private effect?: cc.Node;
    private effectFinished?: () => void;
    private collectionToken = 0;
    private collectionTweens: cc.Tween[] = [];
    private contentOriginalScale?: cc.Vec2;

    public onLoad(): void {
        super.onLoad();
        this.content = this.getChildByUrl('content');
        this.icon = this.getChildByUrl('content/icon');
        this.num = this.getChildByUrl('content/num');
        this.contentY = this.content.y;
        this.iconScale = cc.v2(this.icon.scaleX, this.icon.scaleY);
        this.numScale = cc.v2(this.num.scaleX, this.num.scaleY);
    }

    public initialize(resources: TreasureDriftRewardResources): void {
        if (this.glow) return;
        const glow = cc.instantiate(resources.glowPrefab);
        glow.parent = this.getChildByUrl('content/glowSlot');
        glow.setPosition(0, 0);
        this.glow = glow.getComponent(UITreasureDriftGlowUICtrl) || glow.addComponent(UITreasureDriftGlowUICtrl);
        this.effect = cc.instantiate(resources.collectPrefab);
        this.effect.active = false;
        this.effect.parent = this.getChildByUrl('content/effectSlot');
        this.effect.setPosition(0, 0);
    }

    public setReward(reward: TreasureDriftReward, glowStyle?: 'blue' | 'gold'): void {
        this.resetPresentation();
        const item = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(reward.itemId);
        // 引擎 Sprite setter 支持 null 清图；Creator 声明只标注了 SpriteFrame。
        const icon: { spriteFrame: cc.SpriteFrame | null } = this.icon.getComponent(cc.Sprite);
        icon.spriteFrame = item
            ? (ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                  item.res.toString(),
                  item.document,
              ) ?? null)
            : null;
        const num = this.num;
        num.active = reward.count > 1;
        if (num.active) UIUtil.setLabelString(num, UILabelText.formatNumber(reward.count));
        this.glowStyle = glowStyle;
        if (glowStyle) this.glow.setStyle(glowStyle);
        this.setGlowVisible(true);
    }

    public setGlowVisible(visible: boolean): void {
        this.getChildByUrl('content/glowSlot').active = visible && this.glowStyle !== undefined;
    }

    /** 独立设置放射光缩放，保留槽位、图标和收取特效的预制体设置。 */
    public setGlowScale(scale: number): void {
        this.glow.node.setScale(scale);
    }

    /** 单项内容放大再还原，保留外层列表槽位；打断不会触发完成。 */
    public playPulse(onComplete: () => void): void {
        this.resetPresentation();
        if (!cc.isValid(this.node, true) || !cc.isValid(this.content, true)) return;
        const token = this.collectionToken;
        const scale = cc.v2(this.content.scaleX, this.content.scaleY);
        this.contentOriginalScale = scale;
        const factor = UITreasureDriftRewardUICtrl.pulseScale;
        const duration = UITreasureDriftRewardUICtrl.pulseDuration;
        const pulse = cc
            .tween(this.content)
            .to(duration, { scaleX: scale.x * factor, scaleY: scale.y * factor })
            .to(duration, { scaleX: scale.x, scaleY: scale.y })
            .call((): void => {
                if (!this.isCollectionCurrent(token)) return;
                this.collectionToken++;
                this.collectionTweens = [];
                this.contentOriginalScale = undefined;
                onComplete();
            });
        this.collectionTweens.push(pulse);
        pulse.start();
    }

    /** 全部缩放和特效真实结束后回调；打断/关闭不会触发完成。 */
    public playCollect(onComplete: () => void, onEffectStarted?: () => void): void {
        this.resetPresentation();
        if (!cc.isValid(this.node, true) || !cc.isValid(this.content, true)) return;
        const token = this.collectionToken;
        const scale = cc.v2(this.content.scaleX, this.content.scaleY);
        this.contentOriginalScale = scale;
        this.setGlowVisible(false);
        let remaining = 2;
        const complete = (): void => {
            if (!this.isCollectionCurrent(token) || --remaining !== 0) return;
            this.collectionToken++;
            this.collectionTweens = [];
            onComplete();
        };
        const squash = cc
            .tween(this.icon)
            .to(UITreasureDriftRewardUICtrl.squashDuration, {
                scaleY: this.iconScale.y * UITreasureDriftRewardUICtrl.squashRatio,
            })
            .to(UITreasureDriftRewardUICtrl.squashDuration, { scaleY: this.iconScale.y })
            .call((): void => {
                if (!this.isCollectionCurrent(token)) return;
                const move = cc
                    .tween(this.content)
                    .to(UITreasureDriftRewardUICtrl.moveDuration, {
                        y: this.contentY + UITreasureDriftRewardUICtrl.moveDistance,
                        scaleX: scale.x * UITreasureDriftRewardUICtrl.moveScale,
                        scaleY: scale.y * UITreasureDriftRewardUICtrl.moveScale,
                    })
                    .call((): void => {
                        if (this.isCollectionCurrent(token)) this.playCollectEffect(token, complete, onEffectStarted);
                    })
                    .delay(UITreasureDriftRewardUICtrl.shrinkDelay)
                    .call((): void => {
                        if (!this.isCollectionCurrent(token)) return;
                        let shrinking = 2;
                        for (const node of [this.icon, this.num]) {
                            const shrink = cc
                                .tween(node)
                                .to(UITreasureDriftRewardUICtrl.shrinkDuration, { scaleX: 0, scaleY: 0 })
                                .call((): void => {
                                    if (this.isCollectionCurrent(token) && --shrinking === 0) complete();
                                });
                            this.collectionTweens.push(shrink);
                            shrink.start();
                        }
                    });
                this.collectionTweens.push(move);
                move.start();
            });
        this.collectionTweens.push(squash);
        squash.start();
    }

    private playCollectEffect(token: number, onComplete: () => void, onEffectStarted?: () => void): void {
        const effect = this.effect;
        if (!effect || !cc.isValid(effect, true)) {
            onComplete();
            return;
        }
        const animation = effect.getComponent(cc.Animation);
        if (!animation) {
            onComplete();
            return;
        }
        const finished = (): void => {
            if (!this.isCollectionCurrent(token) || this.effectFinished !== finished) return;
            this.effectFinished = undefined;
            animation.off('finished', finished, this);
            effect.active = false;
            onComplete();
        };
        this.effectFinished = finished;
        animation.once('finished', finished, this);
        effect.active = true;
        if (!animation.play(ArtPath['FX_qiehuati'].clip)) finished();
        else if (this.isCollectionCurrent(token) && effect.activeInHierarchy) onEffectStarted?.();
    }

    private isCollectionCurrent(token: number): boolean {
        return this.collectionToken === token && cc.isValid(this, true) && cc.isValid(this.node, true);
    }

    public stopCollection(): void {
        this.collectionToken++;
        this.collectionTweens.forEach((tween: cc.Tween): void => {
            tween.stop();
        });
        this.collectionTweens = [];
        const scale = this.contentOriginalScale;
        this.contentOriginalScale = undefined;
        if (scale && cc.isValid(this.content, true)) this.content.setScale(scale.x, scale.y);
        const effect = this.effect;
        if (effect && cc.isValid(effect, true)) {
            const animation = effect.getComponent(cc.Animation);
            if (animation) {
                if (this.effectFinished) animation.off('finished', this.effectFinished, this);
                animation.stop();
            }
            effect.active = false;
        }
        this.effectFinished = undefined;
    }

    public resetPresentation(): void {
        if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
        this.stopCollection();
        if (cc.isValid(this.content, true)) this.content.y = this.contentY;
        if (cc.isValid(this.icon, true)) this.icon.setScale(this.iconScale.x, this.iconScale.y);
        if (cc.isValid(this.num, true)) this.num.setScale(this.numScale.x, this.numScale.y);
        this.setGlowVisible(true);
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
