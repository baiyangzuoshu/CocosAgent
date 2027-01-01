import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { UIEventName } from '../../Config/UIEventName';
import GameBoardEffect from '../../Game/GameBoardEffect';
import UIAnimationUtil from '../Util/UIAnimationUtil';

type CommonGameIconData = {
    text: string;
    node: cc.Node;
    destNode: cc.Node;
    spriteFrame?: cc.SpriteFrame;
    iconSize?: number;
    floatDuration?: number;
    holdDuration?: number;
    flightDuration?: number;
    flightSpeed?: number;
    flightStartSpeed?: number;
    flightArcHeight?: number;
    flightPeakScaleMultiplier?: number;
    onArrived?: () => void;
    onFinished?: () => void;
    callback?: () => void;
};

/** 通用资源飞行动画：从来源节点上方显示获得数量，并飞向目标节点。 */
export default class UICommonGameIconUICtrl extends UIComponent {
    /** 起点相对来源节点上移距离。 */
    private readonly sourceOffsetY = 50;
    private readonly floatDuration = 0.12;
    /** 弹出后停留时长，单位秒。 */
    private readonly holdDuration = 0.12;
    private readonly popInDuration = 0.12;
    private readonly popSettleDuration = 0.08;
    /** 飞向目标节点的动画时长，单位秒。 */
    private readonly flightDuration = 0.45;
    /** 飘字背景节点，负责弹出缩放。 */
    private bgNode: cc.Node | null = null;
    /** 飞行动画目标节点。 */
    private destNode: cc.Node | null = null;
    /** initData 是否已经完成，避免 start 先于数据初始化导致空播。 */
    private hasInitData = false;
    /** 动画是否已播放，避免 start/initData 双入口重复触发。 */
    private hasPlayed = false;
    private exitPrepared = false;
    private playToken = 0;
    private arrivedCallback?: () => void;
    private finishCallback?: () => void;
    private releaseCallback?: () => void;
    private sourcePos = cc.v2();
    private runtimeFloatDuration = this.floatDuration;
    private runtimeHoldDuration = this.holdDuration;
    private runtimeFlightDuration = this.flightDuration;
    private runtimeFlightSpeed = 0;
    private runtimeFlightStartSpeed = 0;
    private runtimeFlightArcHeight = 0;
    private runtimeFlightPeakScaleMultiplier = 1;
    private flightVisualCenterOffset = cc.v2();

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.bgNode = this.getChildByUrl('bg');
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);
    }

    start() {
        this.tryPlayAnimation();
    }

    onDestroy() {
        this.playToken++;
        cc.Tween.stopAllByTarget(this.node);
        if (this.bgNode) {
            cc.Tween.stopAllByTarget(this.bgNode);
        }
        if (!this.exitPrepared) this.completeFinishCallback();
        this.destNode = null;
        this.arrivedCallback = undefined;
        this.releaseCallback?.();
        this.releaseCallback = undefined;
        super.onDestroy();
    }

    public prepareSDKExit(): void {
        if (this.exitPrepared) return;
        this.exitPrepared = true;
        this.playToken++;
        cc.Tween.stopAllByTarget(this.node);
        if (this.bgNode) {
            cc.Tween.stopAllByTarget(this.bgNode);
        }
        this.destNode = null;
        this.finishCallback = undefined;
        this.arrivedCallback = undefined;
        this.releaseCallback?.();
        this.releaseCallback = undefined;
    }

    private onEffectModeChanged(data?: { disabled?: boolean }) {
        if (data?.disabled && cc.isValid(this.node)) {
            this.node.destroy();
        }
    }
    /** 初始化获得数量、起点和目标点，数据到齐后尝试播放动画。 */
    initData(data: CommonGameIconData, releaseCallback?: () => void) {
        if (this.exitPrepared) {
            releaseCallback?.();
            return;
        }
        this.releaseCallback = releaseCallback;
        this.arrivedCallback = data.onArrived;
        this.finishCallback = data.onFinished || data.callback;
        this.runtimeFloatDuration =
            data.floatDuration !== undefined ? Math.max(0, Number(data.floatDuration || 0)) : this.floatDuration;
        this.runtimeHoldDuration =
            data.holdDuration !== undefined ? Math.max(0, Number(data.holdDuration || 0)) : this.holdDuration;
        this.runtimeFlightDuration =
            data.flightDuration !== undefined ? Math.max(0.1, Number(data.flightDuration || 0)) : this.flightDuration;
        this.runtimeFlightSpeed = Math.max(0, Number(data.flightSpeed || 0));
        this.runtimeFlightStartSpeed = Math.max(0, Number(data.flightStartSpeed || 0));
        this.runtimeFlightArcHeight = Math.max(0, Number(data.flightArcHeight || 0));
        this.runtimeFlightPeakScaleMultiplier = Math.max(1, Number(data.flightPeakScaleMultiplier ?? 1));
        this.playToken++;
        cc.Tween.stopAllByTarget(this.node);
        if (this.bgNode) {
            cc.Tween.stopAllByTarget(this.bgNode);
        }

        const iconNode = this.getChildByUrl('bg/bj_icon_b1');
        const iconSprite = iconNode.getComponent(cc.Sprite);
        if (data.iconSize !== undefined && Number.isFinite(data.iconSize) && data.iconSize > 0) {
            iconSprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
            iconNode.setContentSize(data.iconSize, data.iconSize);
        }
        if (data.spriteFrame) iconSprite.spriteFrame = data.spriteFrame;
        this.bgNode?.setScale(1);
        const targetParent = this.node.parent || this.node;
        this.flightVisualCenterOffset = this.getFlightVisualCenterOffset(targetParent);
        const sourceCenterPos = this.getNodeCenterPositionInTargetParent(data.node, targetParent);
        const sourcePos = cc.v2(
            sourceCenterPos.x - this.flightVisualCenterOffset.x,
            sourceCenterPos.y - this.flightVisualCenterOffset.y,
        );
        this.sourcePos = cc.v2(sourcePos.x, sourcePos.y);
        this.destNode = data.destNode;
        this.node.setPosition(sourcePos.x, sourcePos.y);
        const textLabel = this.getChildByUrl('bg/text')?.getComponent(cc.Label);
        if (textLabel) {
            textLabel.string = `+${data.text}`;
        }
        this.hasInitData = true;
        this.hasPlayed = false;
        this.tryPlayAnimation();
    }

    /** 在生命周期和 initData 都准备好后播放一次弹出/飞行动画。 */
    private tryPlayAnimation() {
        if (this.exitPrepared || this.hasPlayed || !this.hasInitData || !this.bgNode) {
            return;
        }

        this.hasPlayed = true;
        const token = this.playToken;
        if (GameBoardEffect.isEffectDisabled()) {
            this.finishAnimation(token);
            return;
        }
        this.bgNode.opacity = 255;
        this.bgNode.scale = 0.1;
        cc.tween(this.bgNode)
            .to(this.popInDuration, { scale: 1.05 })
            .to(this.popSettleDuration, { scale: 1.0 })
            .start();
        const floatPos = cc.v2(this.sourcePos.x, this.sourcePos.y + this.sourceOffsetY);

        if (!this.destNode || !cc.isValid(this.destNode)) {
            cc.tween(this.node)
                .to(this.runtimeFloatDuration, { x: floatPos.x, y: floatPos.y }, { easing: 'quadOut' })
                .delay(this.runtimeHoldDuration)
                .call(() => {
                    this.finishAnimation(token);
                })
                .start();
            return;
        }

        const targetParent = this.node.parent || this.node;
        const destCenterPos = this.getNodeCenterPositionInTargetParent(this.destNode, targetParent);
        const destPos = cc.v2(
            destCenterPos.x - this.flightVisualCenterOffset.x,
            destCenterPos.y - this.flightVisualCenterOffset.y,
        );
        const flightDeltaX = destPos.x - floatPos.x;
        const flightDeltaY = destPos.y - floatPos.y;
        const flightDistance = Math.sqrt(flightDeltaX * flightDeltaX + flightDeltaY * flightDeltaY);
        const flightDuration =
            this.runtimeFlightSpeed > 0 ? flightDistance / this.runtimeFlightSpeed : this.runtimeFlightDuration;
        const flightTween = cc
            .tween(this.node)
            .to(this.runtimeFloatDuration, { x: floatPos.x, y: floatPos.y }, { easing: 'quadOut' })
            .delay(this.runtimeHoldDuration);
        if (this.runtimeFlightPeakScaleMultiplier > 1) {
            const flightArc =
                this.runtimeFlightArcHeight > 0
                    ? UIAnimationUtil.buildTwoStageUpwardArc(floatPos, destPos, this.runtimeFlightArcHeight)
                    : undefined;
            const startFlightDistance = flightArc ? flightArc.startSegment.length : flightDistance * 0.5;
            const endFlightDistance = flightArc ? flightArc.endSegment.length : flightDistance * 0.5;
            const startFlightDuration =
                this.runtimeFlightStartSpeed > 0
                    ? startFlightDistance / this.runtimeFlightStartSpeed
                    : flightDuration * 0.5;
            const endFlightDuration =
                this.runtimeFlightSpeed > 0 ? endFlightDistance / this.runtimeFlightSpeed : flightDuration * 0.5;
            const baseScaleX = this.node.scaleX;
            const baseScaleY = this.node.scaleY;
            if (flightArc) {
                flightTween
                    .parallel(
                        cc
                            .tween()
                            .bezierTo(
                                startFlightDuration,
                                flightArc.startSegment.control1,
                                flightArc.startSegment.control2,
                                flightArc.apex,
                            ),
                        cc.tween().to(startFlightDuration, {
                            scaleX: baseScaleX * this.runtimeFlightPeakScaleMultiplier,
                            scaleY: baseScaleY * this.runtimeFlightPeakScaleMultiplier,
                        }),
                    )
                    .parallel(
                        cc
                            .tween()
                            .bezierTo(
                                endFlightDuration,
                                flightArc.endSegment.control1,
                                flightArc.endSegment.control2,
                                destPos,
                            ),
                        cc.tween().to(endFlightDuration, { scaleX: baseScaleX, scaleY: baseScaleY }),
                    );
            } else {
                const flightMidPos = cc.v2((floatPos.x + destPos.x) * 0.5, (floatPos.y + destPos.y) * 0.5);
                flightTween
                    .to(startFlightDuration, {
                        x: flightMidPos.x,
                        y: flightMidPos.y,
                        scaleX: baseScaleX * this.runtimeFlightPeakScaleMultiplier,
                        scaleY: baseScaleY * this.runtimeFlightPeakScaleMultiplier,
                    })
                    .to(endFlightDuration, { x: destPos.x, y: destPos.y, scaleX: baseScaleX, scaleY: baseScaleY });
            }
        } else {
            flightTween.to(flightDuration, { x: destPos.x, y: destPos.y }, { easing: 'sineInOut' });
        }
        flightTween
            .call(() => {
                this.completeArrivedCallback();
                this.finishAnimation(token);
            })
            .start();
    }

    private finishAnimation(token: number) {
        if (token !== this.playToken) {
            return;
        }

        this.completeFinishCallback();
        if (cc.isValid(this.node)) {
            this.node.destroy();
        }
    }

    private completeFinishCallback() {
        const callback = this.finishCallback;
        this.finishCallback = undefined;
        if (callback) {
            callback();
        }
    }

    private completeArrivedCallback() {
        const callback = this.arrivedCallback;
        this.arrivedCallback = undefined;
        if (callback) {
            callback();
        }
    }

    /** 将节点的几何中心转换到目标父节点坐标系，便于跨层级对齐。 */
    private getNodeCenterPositionInTargetParent(node: cc.Node, targetParent: cc.Node) {
        const localCenter = cc.v2((0.5 - node.anchorX) * node.width, (0.5 - node.anchorY) * node.height);
        const worldPos = node.convertToWorldSpaceAR(localCenter);
        return targetParent.convertToNodeSpaceAR(worldPos);
    }

    private getFlightVisualCenterOffset(targetParent: cc.Node) {
        const visualNode = this.getChildByUrl('bg/bj_icon_b1');
        if (!visualNode || !cc.isValid(visualNode)) {
            return cc.v2();
        }
        const rootCenter = this.getNodeCenterPositionInTargetParent(this.node, targetParent);
        const visualCenter = this.getNodeCenterPositionInTargetParent(visualNode, targetParent);
        return cc.v2(visualCenter.x - rootCenter.x, visualCenter.y - rootCenter.y);
    }
}
