import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { ArtPath } from '../../Config/ArtPath';
import { ModelName, OrderType, SoundID } from '../../Config/Constant';
import NetConfig from '../../Config/NetConfig';
import type { GiftOrderDetailOpenData, orderData } from '../../Config/types';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type GameDataModel from '../../DataModel/GameDataModel';
import DataManager from '../../Manager/DataManager';
import UIUtil from '../Util/UIUtil';
import type { GiftFinishData } from './UIGiftFinishUICtrl';

/** 礼物订单进度与动画档位；所有进度/时限来自当前订单，不在本地发奖。 */
export default class UIGiftDetailUICtrl extends UIPop {
    private static readonly StatePrefabPath = 'GUI/Game/UIGiftDetailStates';
    private readonly gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    private openData?: GiftOrderDetailOpenData;
    private completionData?: GiftFinishData;
    private animationRunning = false;
    private cancelAnimation?: () => void;
    private giftRotation?: cc.Tween<cc.Node>;
    private lockEffect?: cc.Node;

    onLoad(): void {
        super.onLoad();
        this.init(UIName.UIGiftDetail, false);
        this.AddButtonListener('bg/btn_close', this.onCloseClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(UIEventName.GameData_orderMenuUpdated, this.refresh, this);
        void UIUtil.add_FX_zhizhendonghua(this.getChildByUrl('bg/cat_icon_lock'), 1);
    }

    async initData(data: GiftOrderDetailOpenData): Promise<void> {
        this.openData = data;
        const order = this.getCurrentOrder();
        if (!order) return;
        this.refresh();
        await this.registerPrefabs([
            UIGiftDetailUICtrl.StatePrefabPath,
            ArtPath['FX_xmdd'].path,
            ArtPath['FX_xmdd_loop'].path,
        ]);
        if (this.isClosing || !cc.isValid(this.node, true) || !this.getCurrentOrder()) return;
        this.renderStage(0);
        this.giftRotation = cc
            .tween(this.getChildByUrl('bg/cat_pic_jhg'))
            .by(8, { angle: -360 })
            .repeatForever()
            .start();
        this.schedule(this.refresh, 1);
        this.playPopEnterAction(() => {
            if (this.isClosing || !cc.isValid(this.node, true) || !this.getCurrentOrder()) return;
            this.gameModel.markGiftOrderDetailShown();
            void this.syncAnimationStage();
        });
    }

    protected getPopActionNode(): cc.Node {
        return this.getChildByUrl('bg');
    }

    public async initCompletion(data: GiftFinishData): Promise<void> {
        this.completionData = data;
        this.animationRunning = true;
        await this.registerPrefabs([UIGiftDetailUICtrl.StatePrefabPath]);
        if (this.isClosing || !cc.isValid(this.node, true) || !data.isCurrent()) return;
        // 最后一单已被服务端移除，完成表现不再依赖当前订单或倒计时。
        this.renderStage(5);
        this.setLockState(5, 'done');
        this.getChildByUrl('bg/bj_icon_maisui_l').getComponent(cc.Button).enabled = false;
        UIUtil.setLabelString(this.getChildByUrl('bg/time'), util.formatTimeZ(0, false));
        this.giftRotation = cc
            .tween(this.getChildByUrl('bg/cat_pic_jhg'))
            .by(8, { angle: -360 })
            .repeatForever()
            .start();
        this.playPopEnterAction(() => void this.playCompletionAnimation());
    }

    private getCurrentOrder(): orderData | undefined {
        const data = this.openData;
        if (!data?.isCurrent()) return undefined;
        return this.gameModel.orderData.find(
            order =>
                order['guid'] === data.orderGuid &&
                order['type'] === OrderType.Gift &&
                Number(order['end_time'] || 0) === data.endTime &&
                !this.gameModel.isGiftOrderExpired(order),
        );
    }

    private refresh(): void {
        if (this.isClosing || !this.openData) return;
        const order = this.getCurrentOrder();
        if (!order) {
            this.closeSelf();
            return;
        }
        const remaining = this.gameModel.getGiftOrderRemainingSeconds(order);
        const time = this.getChildByUrl('bg/time');
        UIUtil.setLabelString(time, util.formatTimeZ(remaining, false));
        time.color = remaining < 60 ? new cc.Color(255, 213, 125) : cc.Color.WHITE;
    }

    private async syncAnimationStage(): Promise<void> {
        if (this.animationRunning) return;
        const order = this.getCurrentOrder();
        if (!order) return;
        // 页面实际入场后再读最新记录，避免早于 enterinfo 清空上期动画进度。
        this.gameModel.beginGiftOrderAnimationSession();
        let previous = await this.gameModel.getGiftOrderAnimationStage(order);
        if (this.animationRunning || this.isClosing || !cc.isValid(this.node, true) || !this.getCurrentOrder()) return;
        const stage = this.getCurrentStage(order);
        if (stage < 1 || stage > 5) return;
        if (previous !== undefined && previous > stage) {
            const reset = await this.gameModel.resetGiftOrderAnimationStage(order);
            if (this.isClosing || !cc.isValid(this.node, true) || !this.getCurrentOrder()) return;
            if (!reset) {
                this.renderStage(stage);
                return;
            }
            previous = 0;
        }
        if (previous === undefined || previous >= stage) {
            this.renderStage(stage);
            return;
        }
        // 页面已成功进入：用旧档位播放动画，同时上报本次展示的当前档位。
        this.animationRunning = true;
        const saving = this.gameModel.saveGiftOrderAnimationStage(order);
        try {
            await this.playStageAnimation(previous, stage);
        } finally {
            this.animationRunning = false;
        }
        await saving;
    }

    private getCurrentStage(order: orderData): number {
        return NetConfig.getInstance().giftStackData.findIndex(value => value['id'] === order['guid']) + 1;
    }

    private setLockState(index: number, state: 'locked' | 'current' | 'done', unlock = false): void {
        console.log(`setLockState: index=${index}, state=${state}`);
        const lock = this.getChildByUrl(`bg/lock${index}`);
        const sprite = lock.getComponent(cc.Sprite);
        // 独立资源预制体由 UIPop 持有，修改弹窗布局不会丢失三种状态图。
        const frames = this.getPrefab(UIGiftDetailUICtrl.StatePrefabPath);
        if (!frames) throw new Error('UIGiftDetailStates 资源未加载');
        const template = frames.data.getChildByName(
            state === 'current' ? 'cat_icon_now' : state === 'done' ? 'cat_icon_don' : 'cat_icon_suo',
        );
        sprite.spriteFrame = template.getComponent(cc.Sprite).spriteFrame;
        const num = lock.getChildByName('num');
        num.active = state === 'current';
        UIUtil.setLabelString(num, `${index}`);
        if (state === 'current') {
            this.showLockEffect(lock, unlock);
        } else if (this.lockEffect?.parent === lock) {
            this.clearLockEffect();
        }
    }

    private showLockEffect(lock: cc.Node, unlock: boolean): void {
        if (this.isClosing || !cc.isValid(lock, true)) return;
        if (this.lockEffect?.parent === lock && cc.isValid(this.lockEffect, true)) return;
        this.clearLockEffect();
        const config = unlock ? ArtPath['FX_xmdd'] : ArtPath['FX_xmdd_loop'];
        const prefab = this.getPrefab(config.path);
        if (!prefab) return;
        const effect = cc.instantiate(prefab);
        this.lockEffect = effect;
        effect.parent = lock;
        effect.setPosition(0, 0);
        effect.setSiblingIndex(0);
        const animation = effect.getComponent(cc.Animation);
        if (!animation) {
            this.clearLockEffect();
            return;
        }
        if (unlock) {
            animation.once(
                cc.Animation.EventType.FINISHED,
                () => {
                    if (this.lockEffect !== effect || this.isClosing || !cc.isValid(lock, true)) return;
                    this.clearLockEffect();
                    if (this.getCurrentOrder()) this.showLockEffect(lock, false);
                },
                this,
            );
        }
        if (!animation.play(config.clip)) this.clearLockEffect();
    }

    private clearLockEffect(): void {
        const effect = this.lockEffect;
        this.lockEffect = undefined;
        if (!effect || !cc.isValid(effect, true)) return;
        const animation = effect.getComponent(cc.Animation);
        if (animation) {
            animation.off(cc.Animation.EventType.FINISHED);
            animation.stop();
        }
        effect.active = false;
        effect.destroy();
    }

    private renderStage(stage: number): void {
        for (let index = 1; index <= 5; index++) {
            const lock = this.getChildByUrl(`bg/lock${index}`);
            lock.scale = 1;
            this.setLockState(index, index === stage ? 'current' : index < stage ? 'done' : 'locked');
        }
        this.getChildByUrl('bg/bj_jdt_on').getComponent(cc.Sprite).fillRange = this.getStageFillRange(stage);
    }

    private getStageFillRange(stage: number): number {
        if (stage < 1) return 0;
        if (stage > 5) return 1;
        const bar = this.getChildByUrl('bg/bj_jdt_on');
        const lock = this.getChildByUrl(`bg/lock${stage}`);
        return Math.max(0, Math.min(1, (lock.y - bar.y + bar.height * bar.anchorY) / bar.height));
    }

    private animateLocks(indices: number[], current: number): Promise<boolean> {
        return new Promise(resolve => {
            let remaining = indices.length;
            const locks = indices.map(index => this.getChildByUrl(`bg/lock${index}`));
            this.cancelAnimation = () => {
                locks.forEach(lock => cc.Tween.stopAllByTarget(lock));
                resolve(false);
            };
            locks.forEach((lock, offset) => {
                const index = indices[offset];
                cc.tween(lock)
                    .to(0.18, { scale: 0 })
                    .call(() => {
                        if (
                            this.isClosing ||
                            !cc.isValid(this.node, true) ||
                            !cc.isValid(lock, true) ||
                            !this.getCurrentOrder()
                        )
                            return;
                        this.setLockState(index, index === current ? 'current' : 'done', index === current);
                        if (index === current) {
                            SoundManager.Instance.PlaySound(
                                current === 1 ? SoundID.matchLuckyShort : SoundID.openBaoxiang,
                            );
                        } else if (offset === 0 && !indices.includes(current)) {
                            SoundManager.Instance.PlaySound(SoundID.cardReveal);
                        }
                    })
                    .to(0.18, { scale: 1 })
                    .call(() => {
                        if (--remaining !== 0) return;
                        this.cancelAnimation = undefined;
                        resolve(true);
                    })
                    .start();
            });
        });
    }

    private animateProgress(stage: number): Promise<boolean> {
        return new Promise(resolve => {
            const sprite = this.getChildByUrl('bg/bj_jdt_on').getComponent(cc.Sprite);
            this.cancelAnimation = () => {
                cc.Tween.stopAllByTarget(sprite);
                resolve(false);
            };
            cc.tween(sprite)
                .to(0.45, { fillRange: this.getStageFillRange(stage) })
                .call(() => {
                    this.cancelAnimation = undefined;
                    resolve(true);
                })
                .start();
        });
    }

    private async playStageAnimation(previous: number, current: number): Promise<void> {
        this.renderStage(previous);
        if (previous > 0 && !(await this.animateLocks([previous], current))) return;
        if (!this.getCurrentOrder()) return;
        if ((previous > 0 || current > 1) && !(await this.animateProgress(current))) return;
        const indices = Array.from({ length: current - previous }, (_, index) => previous + index + 1);
        if (!(await this.animateLocks(indices, current)) || !this.getCurrentOrder()) return;
        this.renderStage(current);
    }

    private animateCompletionReward(): Promise<boolean> {
        return new Promise(resolve => {
            const icon = this.getChildByUrl('bg/bj_icon_maisui_l');
            const scale = icon.scale;
            this.cancelAnimation = () => {
                cc.Tween.stopAllByTarget(icon);
                resolve(false);
            };
            cc.tween(icon)
                .to(0.1, { scale: scale * 0.8 })
                .to(0.1, { scale: scale * 1.2 })
                .to(0.1, { scale })
                .call(() => {
                    this.cancelAnimation = undefined;
                    resolve(true);
                })
                .start();
        });
    }

    private async playCompletionAnimation(): Promise<void> {
        const data = this.completionData;
        if (!data || this.isClosing || !cc.isValid(this.node, true)) return;
        if (!data.isCurrent()) {
            this.closeSelf();
            return;
        }
        try {
            if (!(await this.animateProgress(6)) || this.isClosing) return;
            if (!data.isCurrent()) {
                this.closeSelf();
                return;
            }
            if (!(await this.animateCompletionReward())) return;
        } catch (error) {
            console.error('[UIGiftDetail] 礼物订单完成动画失败，继续展示奖励', error);
        }
        if (this.isClosing || !cc.isValid(this.node, true)) return;
        if (!data.isCurrent()) {
            this.closeSelf();
            return;
        }
        this.animationRunning = false;
        // 关闭回调在详情页退场后进入现有弹窗队列，再继续奖励与结束页。
        this.closeSelf(UIControllerName.UIGiftFinish, { ...data, completionPresented: true });
    }

    private stopStageAnimation(): void {
        this.clearLockEffect();
        this.giftRotation?.stop();
        this.giftRotation = undefined;
        // 取消回调持有当前 Tween 目标，销毁阶段不读取已销毁的子节点/组件。
        this.cancelAnimation?.();
        this.cancelAnimation = undefined;
    }

    private onCloseClick(): void {
        if (this.animationRunning) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    private onKeyCodeBack(): void {
        if (UIUtil.canHandleKeyCodeBack(UIName.UIGiftDetail)) this.onCloseClick();
    }

    public closeSelf(cb: string = '', data?: unknown): void {
        if (this.isClosing) return;
        this.unschedule(this.refresh);
        this.stopStageAnimation();
        super.closeSelf(cb, data);
    }

    protected onDestroy(): void {
        this.unschedule(this.refresh);
        this.stopStageAnimation();
        super.onDestroy();
    }
}
