import { LayerZIndex } from '../../Config/Constant';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { EventManager } from '../../../FrameWork/manager/EventManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import UIUtil from '../Util/UIUtil';
import { ArtPath } from '../../Config/ArtPath';
import GameBoardEffect from '../../Game/GameBoardEffect';

type VipPointBonusOptions = {
    vipIcon: cc.Node;
    pointNode: cc.Node;
    pointIcon: cc.Node;
    eventButton: cc.Button;
    startPoint: number;
    point: number;
    fxPrefab: cc.Prefab | null;
    onComplete?: () => void;
};
type SeasonFxOptions = {
    target: cc.Node;
    prefab: cc.Prefab | null;
    clip: string;
    scale?: number;
};
type StarBurstFxOptions = {
    target: cc.Node;
    prefab: cc.Prefab | null;
    scale?: number;
    rewardNodes?: cc.Node[];
};
type FlyJfToMainOptions = {
    sourceNode: cc.Node | null;
    destNode: cc.Node | null;
    queueHost: cc.Node | null;
    point: number;
    previousPoint: number;
    copyNode?: cc.Node | null;
    beforeStart?: () => void;
};

export default class SeasonActionHelp extends UIComponent {
    playCommonTimeFx(node: cc.Node, scale: number): void {
        if (!node || !cc.isValid(node)) return;

        void UIUtil.add_FX_zhizhendonghua(node, scale);
    }

    playPersistentFx(options: SeasonFxOptions): void {
        const { target, prefab, clip, scale = 1 } = options;
        if (!target || !cc.isValid(target) || !prefab) return;

        const fxNode = cc.instantiate(prefab);
        fxNode.parent = target;
        fxNode.setPosition(0, 0);
        fxNode.scale = scale;
        fxNode.getComponent(cc.Animation)?.play(clip);
    }

    playBoxAction(node: cc.Node): void {
        if (!node || !cc.isValid(node)) return;

        node.active = true;
        cc.Tween.stopAllByTarget(node);
        cc.tween(node)
            .by(1.0, { position: cc.v3(385, 0) })
            .delay(1.0)
            .by(1.0, { position: cc.v3(-385, 0) })
            .call(() => {
                if (cc.isValid(node)) node.active = false;
            })
            .start();
    }

    playRewardFlyAndFx(root: cc.Node, btnNode: cc.Node, fxPrefab: cc.Prefab | null): void {
        const rewardIcons = this.getRewardIconNodes(btnNode);
        if (rewardIcons.length <= 0) return;

        for (let i = 0; i < rewardIcons.length; i++) {
            const sp = rewardIcons[i];
            if (!cc.isValid(sp)) continue;

            const clone = cc.instantiate(sp);
            clone.parent = root;
            clone.zIndex = LayerZIndex.Max;
            const worldPos = sp.convertToWorldSpaceAR(cc.v2(0, 0));
            clone.setPosition(root.convertToNodeSpaceAR(worldPos));
            clone.scale = sp.scale;
            clone.opacity = 255;
            clone.color = cc.Color.WHITE;

            cc.tween(clone)
                .delay(i * 0.08)
                .to(1, { y: clone.y + 100 }, { easing: 'sineOut' })
                .call(() => {
                    if (cc.isValid(clone)) clone.destroy();
                })
                .start();

            if (!fxPrefab) continue;
            const fx = cc.instantiate(fxPrefab);
            fx.parent = clone;
            fx.zIndex = LayerZIndex.Max;
            fx.setPosition(clone.convertToNodeSpaceAR(worldPos));
            const anim = fx.getComponent(cc.Animation);
            if (anim) anim.play(ArtPath['FX_txz5'].clip);
            cc.tween(fx)
                .delay(1 + i * 0.08)
                .call(() => {
                    if (cc.isValid(fx)) fx.destroy();
                })
                .start();
        }
    }

    private getRewardIconNodes(btnNode: cc.Node): cc.Node[] {
        const itemsRoot = btnNode.getChildByName('items') || btnNode.parent?.getChildByName('items') || btnNode;
        const rewardCopies = btnNode.children.filter(
            child => child.name === 'copy' || child.name.indexOf('copy_') === 0,
        );
        const itemsRewardCopies = itemsRoot.children.filter(
            child => child.name === 'copy' || child.name.indexOf('copy_') === 0,
        );
        const copies = itemsRewardCopies.length > 0 ? itemsRewardCopies : rewardCopies;
        if (copies.length > 0) {
            const rewardIcons = copies
                .map(copy => copy.getChildByName('ing')?.getChildByName('sp'))
                .filter((icon): icon is cc.Node => !!icon && cc.isValid(icon));
            if (rewardIcons.length > 0) return rewardIcons;
        }

        let sp = btnNode.getChildByName('sp');
        if (!sp) {
            const parent = btnNode.parent;
            const ing = parent?.getChildByName('ing');
            if (ing) sp = ing.getChildByName('sp');
        }
        return sp && cc.isValid(sp) ? [sp] : [];
    }

    playOneShotFx(options: SeasonFxOptions): void {
        const { target, prefab, clip, scale = 1 } = options;
        if (!target || !cc.isValid(target) || !prefab) return;

        const fx = cc.instantiate(prefab);
        fx.parent = target;
        fx.setPosition(0, 0);
        fx.scale = scale;
        const anim = fx.getComponent(cc.Animation);
        if (!anim) {
            fx.destroy();
            return;
        }

        anim.once('finished', () => {
            if (cc.isValid(fx)) fx.destroy();
        });
        anim.play(clip);
    }

    playStarBurstFx(options: StarBurstFxOptions): void {
        const { target, prefab, scale = 1, rewardNodes = [] } = options;
        if (!target || !cc.isValid(target) || !prefab) return;

        const fx = cc.instantiate(prefab);
        fx.parent = target;
        fx.setPosition(-10, 10);
        fx.scale = scale;
        const anim = fx.getComponent(cc.Animation);
        const onFinish = () => {
            if (cc.isValid(fx)) fx.destroy();
            for (const rewardNode of rewardNodes) {
                if (cc.isValid(rewardNode) && rewardNode.active && rewardNode.scale < 0.5) {
                    this.playSeasonRewardAnim(rewardNode);
                }
            }
        };
        if (anim) {
            anim.once('finished', onFinish);
            anim.play();
        } else {
            cc.tween(fx).delay(1).call(onFinish).start();
        }
    }

    playSeasonRewardAnim(node: cc.Node): void {
        if (!node || !cc.isValid(node) || !node.active) return;

        const introDuration = 0.2;
        const cycleDuration = 2;
        const syncDelay = (cycleDuration - ((Date.now() / 1000 + introDuration) % cycleDuration)) % cycleDuration;
        cc.Tween.stopAllByTarget(node);
        node.scale = 0.1;
        cc.tween(node)
            .to(0.12, { scale: 1.2 }, { easing: 'sineOut' })
            .to(0.08, { scale: 1 }, { easing: 'sineIn' })
            .delay(syncDelay)
            .repeatForever(
                cc
                    .tween()
                    .to(0.25, { scale: 1.2 }, { easing: 'sineOut' })
                    .to(0.25, { scale: 1 }, { easing: 'sineIn' })
                    .to(0.25, { scale: 1.2 }, { easing: 'sineOut' })
                    .to(0.25, { scale: 1 }, { easing: 'sineIn' })
                    .delay(1.0),
            )
            .start();
    }

    resetSeasonRewardAnim(node: cc.Node): void {
        if (!node || !cc.isValid(node)) return;

        cc.Tween.stopAllByTarget(node);
        node.scale = 1;
    }

    refreshSeasonRewardClaimableFx(target: cc.Node, prefab: cc.Prefab | null, claimable: boolean): void {
        if (!target || !cc.isValid(target)) return;

        const oldFx = target.getChildByName('fx_tongyongxzg');
        if (!claimable || !prefab) {
            if (oldFx) oldFx.destroy();
            return;
        }
        if (oldFx && cc.isValid(oldFx)) return;

        const fxNode = cc.instantiate(prefab);
        fxNode.name = 'fx_tongyongxzg';
        fxNode.parent = target;
        fxNode.setPosition(0, 0);
        fxNode.zIndex = -1;
        const animation = fxNode.getComponent(cc.Animation);
        const clipName = ArtPath['FX_tongyongxzg'].clip;
        if (animation && clipName && animation.getAnimationState(clipName)) {
            animation.play(clipName);
        }
    }

    playFlyJfToMain(options: FlyJfToMainOptions): void {
        const { sourceNode, destNode, queueHost, point, copyNode, beforeStart } = options;
        const eventManager = EventManager.getInstance();
        const completeData = { point, previousPoint: options.previousPoint, destNode, arrivalFeedback: false };
        const onArrived = () => {
            if (completeData.arrivalFeedback) return;
            completeData.arrivalFeedback = true;
            eventManager.emit(UIEventName.UISeasonMain_PointFlyArrived, completeData);
        };
        const complete = () => {
            if (copyNode && cc.isValid(copyNode)) copyNode.destroy();
            eventManager.emit(UIEventName.UISeasonMain_FlyRewardComplete, completeData);
            beforeStart?.();
        };
        if (
            !sourceNode ||
            !cc.isValid(sourceNode) ||
            !destNode ||
            !cc.isValid(destNode) ||
            !queueHost ||
            !cc.isValid(queueHost)
        ) {
            complete();
            return;
        }

        const sourceWorldPos = sourceNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const sourceAnchor = new cc.Node('season_point_fly_source');
        queueHost.addChild(sourceAnchor);
        sourceAnchor.setPosition(queueHost.convertToNodeSpaceAR(sourceWorldPos));
        const effects = Array.from({ length: 7 }, (_, index) => ({
            destNode,
            sourceNode: sourceAnchor,
            EffectPath: GameBoardEffect.RewardExpEffectPath,
            copyNode: copyNode && cc.isValid(copyNode) ? copyNode : undefined,
            num: 1,
            startDelay: 0,
            scatterDelay: 0.14,
            holdDuration: index * 0.1,
            scatterDuration: 0.06,
            scatterExpandDuration: 0.2,
            scatterInitialRatio: 0.7,
            flightDuration: 0.2,
            exactFlightDuration: true,
            skipPopScale: true,
            // 每组只有一个图标；共用批次标记，真实首个到达时只通知一次。
            onArrived,
        }));
        // Dispatch while this popup is still alive; the UI controller starts loading the fly view asynchronously.
        eventManager.emit(UIControllerName.UIController_uiCommonGameMoreIcon, {
            node: sourceAnchor,
            effects,
            onFinished: () => {
                if (cc.isValid(sourceAnchor)) sourceAnchor.destroy();
                if (copyNode && cc.isValid(copyNode)) copyNode.destroy();
                eventManager.emit(UIEventName.UISeasonMain_FlyRewardComplete, completeData);
            },
        });
        beforeStart?.();
    }

    playVipPointBonus(options: VipPointBonusOptions): void {
        const { vipIcon, pointNode, pointIcon, eventButton, startPoint, point, fxPrefab, onComplete } = options;
        if (
            !vipIcon ||
            !pointNode ||
            !pointIcon ||
            !eventButton ||
            !cc.isValid(vipIcon) ||
            !cc.isValid(pointNode) ||
            !cc.isValid(pointIcon)
        ) {
            onComplete?.();
            return;
        }

        eventButton.interactable = false;
        vipIcon.active = false;
        vipIcon.scale = 1;
        pointIcon.scale = 0.1;
        cc.tween(pointIcon).to(0.2, { scale: 1 }, { easing: 'backOut' }).start();
        cc.tween(vipIcon)
            .delay(0.2)
            .call(() => (vipIcon.active = true))
            .to(0.2, { scale: 2.5 }, { easing: 'sineOut' })
            .to(0.35, { x: pointNode.x, y: pointNode.y, scale: 0.1 }, { easing: 'quadIn' })
            .call(() => {
                vipIcon.active = false;
                this.playOneShotFx({ target: pointNode, prefab: fxPrefab, clip: ArtPath['FX_hecheng2'].clip });

                const counter = { value: startPoint };
                pointNode.scale = 1;
                cc.tween(pointNode)
                    .to(0.5, { scale: 1.5 }, { easing: 'sineOut' })
                    .to(0.5, { scale: 1 }, { easing: 'sineIn' })
                    .start();
                cc.tween(counter)
                    .to(1, {
                        value: point,
                        progress: (...data: [number, number, number, number]) => {
                            const [start, end, _current, ratio] = data;
                            const value = start + (end - start) * ratio;
                            pointNode.getComponent(cc.Label).string = `${Math.floor(value)}`;
                            return value;
                        },
                    } as unknown as { value: number })
                    .call(() => {
                        pointNode.getComponent(cc.Label).string = `${point}`;
                        eventButton.interactable = true;
                        onComplete?.();
                    })
                    .start();
            })
            .start();
    }

    playItemVipFx(item: cc.Node, prefab: cc.Prefab | null, vip: number): void {
        if (!item || !cc.isValid(item) || !prefab || vip !== 0) return;

        const vipRoot = item.getChildByName('vip');
        if (!vipRoot) return;

        const lockNodes = vipRoot.children
            .filter(child => child.name === 'copy' || child.name.indexOf('copy_') === 0)
            .map(copy => copy.getChildByName('lock'))
            .filter((lock): lock is cc.Node => !!lock && cc.isValid(lock));
        for (const lockNode of lockNodes) {
            const oldFx = lockNode.getChildByName('fx_vip');
            if (oldFx) oldFx.destroy();

            const fxNode = cc.instantiate(prefab);
            fxNode.parent = lockNode;
            fxNode.name = 'fx_vip';
            fxNode.setPosition(0, 0);
            fxNode.getComponent(cc.Animation)?.play(ArtPath['FX_VIP2'].clip);
        }
    }

    playTopVipFx(targets: cc.Node[], prefab: cc.Prefab | null): void {
        if (!prefab) return;

        for (const target of targets) {
            if (!target || !cc.isValid(target)) continue;
            const oldFx = target.getChildByName('fx_top_vip');
            if (oldFx) oldFx.destroy();

            const fxNode = cc.instantiate(prefab);
            fxNode.parent = target;
            fxNode.name = 'fx_top_vip';
            fxNode.setPosition(0, 0);
            fxNode.getComponent(cc.Animation)?.play(ArtPath['FX_VIP1'].clip);
        }
    }

    playBoxUnlock(lock: cc.Node, bar: cc.Node, onComplete: () => void): () => void {
        const { y, angle, opacity } = lock;
        const resetLock = (): void => {
            lock.active = false;
            lock.y = y;
            lock.angle = angle;
            lock.opacity = opacity;
        };
        let stopped = false;
        let tween = cc.tween(lock);
        tween
            .to(0.1, { y: y + 14, angle: angle + 6 }, { easing: 'quadOut' })
            .to(0.26, { y: y - lock.height, angle: angle - 20, opacity: 0 }, { easing: 'quadIn' })
            .call(() => {
                if (stopped) return;
                resetLock();
                bar.scale = 0;
                bar.active = true;
                tween = cc.tween(bar)
                    .to(0.24, { scale: 1 }, { easing: 'sineOut' })
                    .call(() => {
                        if (stopped) return;
                        stopped = true;
                        bar.scale = 1;
                        onComplete();
                    })
                    .start();
            })
            .start();
        return () => {
            if (stopped) return;
            stopped = true;
            tween.stop();
            if (cc.isValid(lock, true)) resetLock();
            if (cc.isValid(bar, true)) {
                bar.scale = 1;
                bar.active = true;
            }
        };
    }

    playBoxShake(icon: cc.Node, onComplete: () => void): () => void {
        const angle = icon.angle;
        const shake = cc.tween(icon)
            .to(0.05, { angle: angle - 4 }, { easing: 'sineOut' })
            .to(0.1, { angle: angle + 4 }, { easing: 'sineInOut' })
            .to(0.05, { angle }, { easing: 'sineIn' })
            .union()
            .repeat(2)
            .call(onComplete)
            .start();
        return () => {
            shake.stop();
            if (cc.isValid(icon, true)) icon.angle = angle;
        };
    }

    playBoxFx(target: cc.Node, prefab: cc.Prefab | null): void {
        if (!target || !cc.isValid(target) || !prefab) return;

        const oldFx = target.getChildByName('fx_huiminxingdong2');
        if (oldFx) oldFx.destroy();

        const fxNode = cc.instantiate(prefab);
        fxNode.parent = target;
        fxNode.name = 'fx_huiminxingdong2';
        fxNode.setPosition(0, 0);
        fxNode.scale = 1.5;
        fxNode.getComponent(cc.Animation)?.play(ArtPath['FX_huiminxingdong2'].clip);
    }
}
