import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { util } from '../../../FrameWork/Utils/util';
import {
    ServiceName,
    GuideTriggerAirDetailID,
    Items,
    ModelName,
    SoundID,
    UIGameGuideTable,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import type GameDataModel from '../../DataModel/GameDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import GameBoardEffect from '../../Game/GameBoardEffect';
import UIUtil from '../Util/UIUtil';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ArtPath } from '../../Config/ArtPath';
import UITapDismiss from '../Util/UITapDismiss';

type AirAnimationState = cc.AnimationState & {
    duration?: number;
    speed?: number;
};

type AirEffectNode = cc.Node & {
    __airDetailEffectToken?: number;
    __airDetailInitialFinished?: boolean;
    targetNode?: cc.Node;
};
type PlayAirIconEffectOptions = {
    nodePath: string;
    effectPath: string;
    clipName: string;
    loopClipName?: string;
    token: number;
    onInitialFinished?: () => void;
};

/** 空投详情弹窗：展示空投积分进度、倒计时，并在满足条件时领取空投奖励。 */
export default class UIAirDetailUICtrl extends UIPop {
    private static readonly AirIconEffectConfigs = [
        {
            stage: 3,
            nodePath: 'bg/bj_icon_b1',
            effectPath: ArtPath['FX_dayanhong'].path,
            clip: ArtPath['FX_dayanhong'].clip,
            loopClip: ArtPath['FX_dayanhong'].loopClip,
        },
        {
            stage: 2,
            nodePath: 'bg/bj_icon_b2',
            effectPath: ArtPath['FX_dayanhuang'].path,
            clip: ArtPath['FX_dayanhuang'].clip,
            loopClip: ArtPath['FX_dayanhuang'].loopClip,
        },
        {
            stage: 1,
            nodePath: 'bg/bj_icon_b3',
            effectPath: ArtPath['FX_dayanlan'].path,
            clip: ArtPath['FX_dayanlan'].clip,
            loopClip: ArtPath['FX_dayanlan'].loopClip,
        },
    ];
    private static readonly AirRewardEffectConfigs = [
        {
            stage: 3,
            nodePath: 'bg2/bg3',
            effectPath: ArtPath['FX_dayanhong'].path,
            clip: ArtPath['FX_dayanhong'].clip,
            loopClip: ArtPath['FX_dayanhong'].loopClip,
            leaveClip: ArtPath['FX_dayanhong'].leaveClip,
        },
        {
            stage: 2,
            nodePath: 'bg2/bg2',
            effectPath: ArtPath['FX_dayanhuang'].path,
            clip: ArtPath['FX_dayanhuang'].clip,
            loopClip: ArtPath['FX_dayanhuang'].loopClip,
            leaveClip: ArtPath['FX_dayanhuang'].leaveClip,
        },
        {
            stage: 1,
            nodePath: 'bg2/bg1',
            effectPath: ArtPath['FX_dayanlan'].path,
            clip: ArtPath['FX_dayanlan'].clip,
            loopClip: ArtPath['FX_dayanlan'].loopClip,
            leaveClip: ArtPath['FX_dayanlan'].leaveClip,
        },
    ];
    private static readonly AirRewardBgEffectConfig = {
        nodePath: 'bg2/ddp_tx_jhg01',
        effectPath: ArtPath['FX_tongyongguang'].path,
        clip: ArtPath['FX_tongyongguang'].clip,
    };
    private TbAir = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbAirplane(); //空投表
    private TbAirList = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbAirplaneList(); //空投表
    /** 倒计时/定时器管理（泡泡到期等） */
    /** 积分进度缓动状态，用于关闭上一次进度动画。 */
    private airProgressTweenState: { ratio: number } | null = null;
    /** 游戏运行数据，包含当前空投积分、空投档位等。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    private guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
    private airIconEffectToken = 0;
    private pendingBgRewardStage = 0;
    private isRewardBgClosing = false;
    public hasRequestedAirdropReward = false;
    private hasRequestedGuideTrigger = false;
    private isEnterActionComplete = false;

    protected onDestroy(): void {
        this.getChildByUrl('bg')?.off(cc.Node.EventType.TOUCH_END, this.onBlankTouchEnd, this);
        this.getChildByUrl('bg2')?.off(cc.Node.EventType.TOUCH_END, this.closeBg2, this);
        this.getChildByUrl('mask')?.off(cc.Node.EventType.TOUCH_END, this.onBlankTouchEnd, this);
        this.airIconEffectToken++;
        this.releaseAirRewardBgEffect();
        this.stopAirProgressTween();
        cc.Tween.stopAllByTarget(this.node);
        super.onDestroy();
    }

    onLoad() {
        super.onLoad();

        // this.node.scale = 0.1;
        this.init(UIName.UIAirDetail, false);

        this.AddButtonListener('bg/layout/useBtn', this.onuseBtnClick, this);
        this.AddButtonListener('bg/btn_close', this.onuseBtnClick, this);
        this.AddButtonListener('bg/bj_icon_b3/common_icon_gth_red', this.onChosse, this);
        this.AddButtonListener('bg/bj_icon_b2/common_icon_gth_red', this.onChosse, this);
        this.AddButtonListener('bg/bj_icon_b1/common_icon_gth_red', this.onChosse, this);
        this.AddButtonListener('bg/bj_icon_maisui_l', this.onWheatIconClick, this);
        this.getChildByUrl('bg').on(cc.Node.EventType.TOUCH_END, this.onBlankTouchEnd, this);
        this.getChildByUrl('bg2').on(cc.Node.EventType.TOUCH_END, this.closeBg2, this);
        this.getChildByUrl('mask').on(cc.Node.EventType.TOUCH_END, this.onBlankTouchEnd, this);
        this.addUIEventListener(UIEventName.UIGame_airTime, this._airTime, this);
        this.addUIEventListener(UIEventName.UIGame_closeAir, this.onskipBtnClick, this);
        this.addUIEventListener(UIEventName.UIGame_setAir, this.refreshAirIconRedTips, this);
        this.addUIEventListener(UIEventName.UIGameGuide_Closed, this.tryShowAirDetailGuideTrigger, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
        this.hideWheatTip();
        this.playPopEnterAction(() => {
            this.isEnterActionComplete = true;
            this.tryShowAirDetailGuideTrigger();
        });
    }

    start() {
        // 进入界面时用本地缓存的旧积分作为起点，让进度变化有过渡动画。
        const num = this.gameModel.airNum;

        const localStorageNum = Number(localStorage.getItem('airNum') || 0);
        localStorage.setItem('airNum', num.toString());
        const TBAirDataLast = this.TbAir.get(this.TbAirList.length)?.point || 0;
        this.playAirProgressTween(localStorageNum, num, TBAirDataLast);
        const tag = this.gameModel.airTag;
        const rewardBg = this.getChildByUrl('bg2');
        this.setRewardBgVisible(false);

        if (tag <= this.TbAirList.length) {
            const tagNum = this.TbAir.get(tag)?.point;
            const num = this.gameModel.airNum;
            if (tagNum && num >= tagNum) {
                this.setRewardBgVisible(true);
                this.getChildByUrl(`bg2/bg${tag}`).active = true;
            }
        }
        this.initCommonTimeFx();
        this.refreshAirIconRedTips();
        const effectToken = ++this.airIconEffectToken;
        this.pendingBgRewardStage = 0;
        this.isRewardBgClosing = false;
        this.initAirIconEffects(effectToken);
        if (rewardBg.active) {
            this.setRewardBgEffectVisible(false);
            let hasShownRewardBgEffect = false;
            const showRewardBgEffect = () => {
                if (
                    hasShownRewardBgEffect ||
                    !cc.isValid(this.node, true) ||
                    this.airIconEffectToken !== effectToken ||
                    !rewardBg.active ||
                    this.isRewardBgClosing
                ) {
                    return;
                }
                hasShownRewardBgEffect = true;
                this.setRewardBgEffectVisible(true);
                this.initAirRewardBgEffect(effectToken);
            };
            this.initAirRewardEffects(effectToken, showRewardBgEffect);
            this.scheduleOnce(showRewardBgEffect, 1.05);
        }
    }

    private tryShowAirDetailGuideTrigger() {
        if (
            !cc.isValid(this.node) ||
            !this.node.activeInHierarchy ||
            !this.isEnterActionComplete ||
            this.hasRequestedGuideTrigger ||
            !this.guideModel.hasGuideTrigger(GuideTriggerAirDetailID)
        ) {
            return;
        }
        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        if (guideView && cc.isValid(guideView)) {
            return;
        }
        this.hasRequestedGuideTrigger = true;
        this.emitUI(UIControllerName.UIGameGuide, {
            id: GuideTriggerAirDetailID,
            guideTable: UIGameGuideTable.TBGuideTrigger,
        });
    }

    private setRewardBgVisible(visible: boolean) {
        this.getChildByUrl('bg').active = !visible;
        this.getChildByUrl('bg2').active = visible;
    }

    private setRewardBgEffectVisible(visible: boolean) {
        const node = this.getChildByUrl(UIAirDetailUICtrl.AirRewardBgEffectConfig.nodePath);
        if (node && cc.isValid(node)) {
            node.active = visible;
        }
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/common_icon_time'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 1);
        }
    }

    private initAirIconEffects(token: number) {
        const rewardBg = this.getChildByUrl('bg2');
        const currentRewardStage = rewardBg && rewardBg.active ? this.getCurrentRewardAirStage() : 0;
        UIAirDetailUICtrl.AirIconEffectConfigs.forEach(config => {
            if (this.hasPassedAirStage(config.stage)) {
                if (currentRewardStage === config.stage) {
                    this.pendingBgRewardStage = config.stage;
                    return;
                }
                this.playAirIconEffect({
                    nodePath: config.nodePath,
                    effectPath: ArtPath['FX_hnbj_yumao'].path,
                    clipName: ArtPath['FX_hnbj_yumao'].clip,
                    loopClipName: ArtPath['FX_hnbj_yumao'].loopClip,
                    token,
                });
                return;
            }
            this.playAirIconEffect({
                nodePath: config.nodePath,
                effectPath: config.effectPath,
                clipName: config.clip,
                loopClipName: config.loopClip,
                token,
            });
        });
    }

    private refreshAirIconRedTips() {
        UIAirDetailUICtrl.AirIconEffectConfigs.forEach(config => {
            const redTipNode = this.getChildByUrl(`${config.nodePath}/common_icon_gth_red`);
            if (redTipNode && cc.isValid(redTipNode)) {
                redTipNode.active = !this.hasPassedAirStage(config.stage);
            }
        });
    }

    private initAirRewardEffects(token: number, onCurrentRewardInitialFinished?: () => void) {
        const currentConfig = this.getCurrentRewardEffectConfig();
        UIAirDetailUICtrl.AirRewardEffectConfigs.forEach(config => {
            this.playAirIconEffect({
                nodePath: config.nodePath,
                effectPath: config.effectPath,
                clipName: config.clip,
                loopClipName: config.loopClip,
                token,
                onInitialFinished: currentConfig === config ? onCurrentRewardInitialFinished : undefined,
            });
        });
    }

    private initAirRewardBgEffect(token: number) {
        const config = UIAirDetailUICtrl.AirRewardBgEffectConfig;
        this.playAirIconEffect({
            nodePath: config.nodePath,
            effectPath: config.effectPath,
            clipName: config.clip,
            loopClipName: '',
            token,
        });
    }

    private releaseAirRewardBgEffect() {
        const config = UIAirDetailUICtrl.AirRewardBgEffectConfig;
        const parent = this.getChildByUrl(config.nodePath);
        if (!parent || !cc.isValid(parent)) {
            return;
        }
        this.refreshAirEffectParentToken(parent);
        GameBoardEffect.stopPooledPrefabEffect(parent, config.effectPath);
    }

    private getCurrentRewardAirStage() {
        const tag = this.gameModel.airTag || 0;
        if (tag <= 0 || tag > this.TbAirList.length) {
            return 0;
        }
        const tagNum = this.TbAir.get(tag)?.point || 0;
        const num = this.gameModel.airNum || 0;
        if (tagNum > 0 && num >= tagNum) {
            return tag;
        }
        return 0;
    }

    private getCurrentRewardEffectConfig() {
        const currentStage = this.getCurrentRewardAirStage();
        const stageConfig = UIAirDetailUICtrl.AirRewardEffectConfigs.find(config => config.stage === currentStage);
        if (stageConfig) {
            return stageConfig;
        }
        return UIAirDetailUICtrl.AirRewardEffectConfigs.find(config => {
            const node = this.getChildByUrl(config.nodePath);
            return node && cc.isValid(node) && node.active;
        });
    }

    private hasPassedAirStage(stage: number) {
        const point = this.TbAir.get(stage)?.point || 0;
        const airNum = this.gameModel.airNum || 0;
        const nextAirTag = this.gameModel.airTag || 0;
        return (point > 0 && airNum >= point) || nextAirTag > stage;
    }

    private playAirIconEffect(options: PlayAirIconEffectOptions) {
        const { nodePath, effectPath, clipName, loopClipName, token, onInitialFinished } = options;
        const parent = this.getChildByUrl(nodePath);
        if (!parent || !cc.isValid(parent)) {
            return;
        }
        const parentToken = this.refreshAirEffectParentToken(parent);
        const canAttach = () =>
            cc.isValid(this.node, true) &&
            cc.isValid(parent, true) &&
            this.airIconEffectToken === token &&
            (parent as AirEffectNode).__airDetailEffectToken === parentToken;
        GameBoardEffect.showPooledPrefabEffect({
            parent,
            prefabPath: effectPath,
            clipName,
            restart: true,
            canAttach,
            retainInAllModes: true,
        }).then(effectNode => {
            if (!effectNode || !cc.isValid(effectNode) || !canAttach()) {
                return;
            }
            effectNode.setSiblingIndex(0);
            const anim = effectNode.getComponent(cc.Animation);
            if (!anim) {
                return;
            }
            if (!loopClipName) {
                return;
            }
            let switchedToLoop = false;
            let switchToLoop = () => {};
            const finishInitialEffect = (playLoop: boolean) => {
                if (switchedToLoop) {
                    return;
                }
                switchedToLoop = true;
                this.unschedule(switchToLoop);
                anim.off('finished', switchToLoop, this);
                GameBoardEffect.setPooledPrefabForceStopCallback(effectNode);
                if (!cc.isValid(effectNode) || !canAttach()) {
                    return;
                }
                if (playLoop && anim.getAnimationState(loopClipName)) {
                    this.resetAirEffectLoopPose(effectNode);
                    anim.play(loopClipName);
                    (parent as AirEffectNode).__airDetailInitialFinished = true;
                    if (nodePath === 'bg/bj_icon_b3' && !this.isClosing) {
                        this.emitUI(UIEventName.UIGameGuide_AirDetailTargetReady, this.node);
                    }
                }
                if (onInitialFinished) {
                    onInitialFinished();
                }
            };
            switchToLoop = () => finishInitialEffect(true);
            GameBoardEffect.setPooledPrefabForceStopCallback(effectNode, () => finishInitialEffect(false));

            anim.once('finished', switchToLoop, this);
            const flyState = anim.getAnimationState(clipName);
            const animationState = flyState as AirAnimationState | null;
            const stateDuration = Number(animationState?.duration || 0);
            const stateSpeed = Math.abs(Number(animationState?.speed || 1)) || 1;
            const duration = stateDuration > 0 ? stateDuration / stateSpeed : 1;
            this.scheduleOnce(switchToLoop, duration + 0.05);
        });
    }

    /** 入场动画可能跨过最后一帧，循环动画又不写这些属性，切换前恢复最终姿态。 */
    private resetAirEffectLoopPose(effectNode: cc.Node) {
        const birdBody = effectNode.getChildByName('shenti');
        if (birdBody && cc.isValid(birdBody)) {
            birdBody.setPosition(0, 0);
            birdBody.setScale(1, 1);
            birdBody.angle = 0;
            ['h1', 'h2', 'h3'].forEach(name => {
                const wingNode = birdBody.getChildByName(name);
                if (wingNode && cc.isValid(wingNode)) {
                    wingNode.setScale(1, 1);
                    wingNode.angle = 0;
                }
            });
        }

        const featherNode = effectNode.getChildByName('yumao');
        if (featherNode && cc.isValid(featherNode)) {
            featherNode.setPosition(0, 0);
            featherNode.setScale(1, 1);
            featherNode.angle = 0;
        }
        const checkNode = effectNode.getChildByName('gou');
        if (checkNode && cc.isValid(checkNode)) {
            checkNode.setScale(1, 1);
        }
    }

    private refreshAirEffectParentToken(parent: cc.Node) {
        const effectParent = parent as AirEffectNode;
        const token = Number(effectParent.__airDetailEffectToken || 0) + 1;
        effectParent.__airDetailEffectToken = token;
        effectParent.__airDetailInitialFinished = false;
        return token;
    }
    /** 将空投积分和进度条从本地缓存值缓动到最新值。 */
    private playAirProgressTween(localStorageNum: number, num: number, TBAirDataLast: number) {
        const numLabel = this.getChildByUrl('bg/num').getComponent(cc.Label);
        const progressSprite = this.getChildByUrl('bg/bj_jdt_on').getComponent(cc.Sprite);
        const startNum = Math.max(0, Math.floor(localStorageNum));
        const endNum = Math.max(0, Math.floor(num));
        const startProgress = this.getAirProgress(startNum, TBAirDataLast);
        const endProgress = this.getAirProgress(endNum, TBAirDataLast);

        this.stopAirProgressTween();

        if (startNum >= endNum) {
            numLabel.string = endNum.toString();
            progressSprite.fillRange = endProgress;
            return;
        }

        numLabel.string = startNum.toString();
        progressSprite.fillRange = startProgress;

        this.airProgressTweenState = { ratio: 0 };
        cc.tween(this.airProgressTweenState)
            .to(
                1,
                { ratio: 1 },
                {
                    easing: 'linear',
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const nextRatio = start + (end - start) * ratio;
                        const currentNum = startNum + (endNum - startNum) * nextRatio;
                        const currentProgress = startProgress + (endProgress - startProgress) * nextRatio;
                        numLabel.string = Math.round(currentNum).toString();
                        progressSprite.fillRange = currentProgress;
                        return nextRatio;
                    },
                },
            )
            .call(() => {
                if (!cc.isValid(this.node) || !cc.isValid(numLabel.node) || !cc.isValid(progressSprite.node)) {
                    this.airProgressTweenState = null;
                    return;
                }
                numLabel.string = endNum.toString();
                progressSprite.fillRange = endProgress;
                this.airProgressTweenState = null;
                SoundManager.Instance.PlaySound(SoundID.shouqian);
            })
            .start();
    }

    /** 按最大积分换算进度条 fillRange，避免越界。 */
    private getAirProgress(num: number, maxNum: number) {
        if (maxNum <= 0) {
            return 0;
        }
        return Math.max(0, Math.min(num / maxNum, 1));
    }

    private stopAirProgressTween() {
        if (this.airProgressTweenState) {
            cc.Tween.stopAllByTarget(this.airProgressTweenState);
            this.airProgressTweenState = null;
        }
    }

    /** 空投倒计时回调：更新剩余时间，到期后清理定时器并关闭弹窗。 */
    _airTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const airTimerId = this.gameModel.playerManager.getItemTimerId(Items.Air);
        timestampIds.slice().forEach((element: string) => {
            if (element === airTimerId) {
                const time = Math.ceil(data.remaining);
                this.getChildByUrl('bg/time').getComponent(cc.Label).string = util.formatTimeZ(time, false);
                if (time === 0) {
                    this.gameModel.playerManager.clearIdTimestamp([airTimerId]);
                    this.onskipBtnClick();
                }
            }
        });
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    private onBlankTouchEnd(event: cc.Event.EventTouch): void {
        if (event.target === event.currentTarget) {
            this.closeTip();
        }
    }

    /** 点击背景或遮罩时收起当前选中的说明气泡。 */
    closeTip(): void {
        const hasVisibleTip = ['bg/bj_pic_qp01', 'bg/tip/tip1', 'bg/tip/tip2', 'bg/tip/tip3'].some(path => {
            const tipNode = this.getChildByUrl(path);
            return !!tipNode && cc.isValid(tipNode) && tipNode.activeInHierarchy;
        });
        if (!hasVisibleTip) {
            return;
        }
        this.onChosse();
    }

    private onWheatIconClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const tipNode = this.getChildByUrl('bg/bj_pic_qp01');
        if (!tipNode || !cc.isValid(tipNode)) {
            return;
        }
        if (tipNode.active) {
            this.hideWheatTip();
            return;
        }

        tipNode.active = true;
        UITapDismiss.bind(tipNode, () => this.closeTip());
    }

    private hideWheatTip() {
        const tipNode = this.getChildByUrl('bg/bj_pic_qp01');
        if (tipNode && cc.isValid(tipNode)) {
            tipNode.active = false;
        }
    }

    /** 切换三个空投说明图标的选中提示。 */
    onChosse(node?: { node: cc.Node }) {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.hideWheatTip();
        this.getChildByUrl('bg/tip/tip1').active = false;
        this.getChildByUrl('bg/tip/tip2').active = false;
        this.getChildByUrl('bg/tip/tip3').active = false;
        if (node && node.node) {
            const curNode = (node.node as AirEffectNode).targetNode || node.node;
            const iconNode = curNode.name.indexOf('bj_icon_b') === 0 ? curNode : curNode.parent;
            const tipIndex = iconNode?.name.replace('bj_icon_b', '');
            const tipNode = tipIndex ? this.getChildByUrl(`bg/tip/tip${tipIndex}`) : undefined;
            if (tipNode) {
                tipNode.active = true;
            }
        }
    }

    /** 关闭空投达成提示层。 */
    closeBg2() {
        const rewardBg = this.getChildByUrl('bg2');
        if (this.isRewardBgClosing || this.isClosing || !rewardBg.activeInHierarchy) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        this.isRewardBgClosing = true;
        this.setRewardBgEffectVisible(false);
        this.playRewardBgCloseEffect(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            this.isRewardBgClosing = false;
            this.setRewardBgVisible(false);
            this.showPendingBgReward();
        });
    }

    private playRewardBgCloseEffect(onFinished: () => void) {
        const config = this.getCurrentRewardEffectConfig();
        if (!config || !config.leaveClip) {
            onFinished();
            return;
        }
        const parent = this.getChildByUrl(config.nodePath);
        if (!parent || !cc.isValid(parent)) {
            onFinished();
            return;
        }
        const token = this.airIconEffectToken;
        this.refreshAirEffectParentToken(parent);
        GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent,
            prefabPath: config.effectPath,
            clipName: config.leaveClip,
            onFinished: () => {
                if (!cc.isValid(this.node) || this.airIconEffectToken !== token) {
                    return;
                }
                onFinished();
            },
            fallbackDuration: 0.8,
        });
    }

    /** 达标提示层关闭后，待领取档位保留鸟动画，领取成功后再展示羽毛。 */
    private showPendingBgReward(): void {
        const stage = this.pendingBgRewardStage;
        if (!stage) {
            return;
        }
        this.pendingBgRewardStage = 0;
        const config = UIAirDetailUICtrl.AirIconEffectConfigs.find(item => item.stage === stage);
        if (!config) {
            return;
        }
        this.playAirIconEffect({
            nodePath: config.nodePath,
            effectPath: config.effectPath,
            clipName: config.clip,
            loopClipName: config.loopClip,
            token: this.airIconEffectToken,
        });
        this.getChildByUrl('bg/layout/useBtn/New Node').getComponent(cc.Label).string = '领取';
    }

    /** 关闭空投详情弹窗。 */
    onskipBtnClick() {
        if (this.isClosing) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    /** 点击使用/领取按钮，满足当前档位积分时派发领取空投奖励事件。 */
    onuseBtnClick() {
        if (this.isClosing) {
            return;
        }

        this.hasRequestedAirdropReward = true;
        const useBtn = this.getChildByUrl('bg/layout/useBtn');
        const button = useBtn?.getComponent(cc.Button);
        if (button) {
            button.enabled = false;
        }

        const tag = this.gameModel.airTag;
        if (tag <= this.TbAirList.length) {
            const tagNum = this.TbAir.get(tag)?.point;
            const num = this.gameModel.airNum;
            if (tagNum && num >= tagNum) {
                this.emitUI(UIEventName.UIGame_rewardAirDrop);
            }
        }
        this.onskipBtnClick();
    }
}
