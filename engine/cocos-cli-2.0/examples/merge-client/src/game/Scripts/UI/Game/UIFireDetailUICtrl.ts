import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { util } from '../../../FrameWork/Utils/util';
import { Items, SoundID, ModelName } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import DataManager from '../../Manager/DataManager';
import type GameDataModel from '../../DataModel/GameDataModel';
import GameBoardEffect from '../../Game/GameBoardEffect';
import UIUtil from '../Util/UIUtil';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ArtPath } from '../../Config/ArtPath';
import TriggerFireDetail from '../../Guide/TriggerGuide/TriggerFireDetail';
import UIGameUICtrl from '../UIGameUICtrl';
import UITapDismiss from '../Util/UITapDismiss';

type FireStageRootName = 'bg' | 'bgTip';
type FireStageIconBaseState = { y: number; angle: number; scaleX: number; scaleY: number };

interface PlayAirProgressTweenData {
    localStorageNum: number;
    num: number;
    airDataLast: number;
    name: string;
}

/** 空投详情弹窗：展示空投积分进度、倒计时，并在满足条件时领取空投奖励。 */
export default class UIFireDetailUICtrl extends UIPop {
    private static readonly StageJumpEffectPath = ArtPath['FX_dssg2_b'].path;
    private static readonly OpenBgEffectPath = ArtPath['FX_dssg2_a'].path;
    /** 倒计时/定时器管理（泡泡到期等） */
    /** 积分进度缓动状态，用于关闭上一次进度动画。 */
    private fireProgressTweenState: { ratio: number } | null = null;
    private fireStageIconBaseStates = new Map<cc.Node, FireStageIconBaseState>();
    private fireStageEffectNode?: cc.Node;
    private fireOpenEffectNode?: cc.Node;
    private fireStageEffectToken = 0;
    private isClosingFireDetail = false;
    private fireDetailCloseRequestedNotified = false;
    private deferCloseForStageEffect = false;
    private waitingForStageEffect = false;
    private forceShowBg = false;
    private guideEntryStage: 'entering' | 'ready' | 'requested' = 'entering';
    private popupEnterScale = 1;
    private popupEnterWaitingForOrder = false;
    private popupEnterStarted = false;
    /** 游戏运行数据，包含当前空投积分、空投档位等。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;

    protected onDestroy(): void {
        this.getChildByUrl('mask')?.off(cc.Node.EventType.TOUCH_END, this.onskipBtnClick, this);
        this.stopFireProgressTween();
        this.stopFireStageIconAnim();
        this.stopFireOpenEffect();
        cc.Tween.stopAllByTarget(this.node);
        this.emitUI(UIEventName.UIFireDetail_Closed, this.node);
        this.notifyFireDetailCloseRequested();
        super.onDestroy();
    }

    onLoad() {
        super.onLoad();
        this.init(UIName.UIFireDetail, false);

        this.AddButtonListener('bg/layout/useBtn', this.onuseBtnClick, this);
        this.AddButtonListener('bg/btn_close', this.onskipBtnClick, this);
        this.AddButtonListener('bgTip', this.onskipBtnClick, this);
        this.AddButtonListener('bg/bg_1', this.onChosse, this);
        this.AddButtonListener('bg/bg_2', this.onChosse, this);
        this.AddButtonListener('bg/bg_3', this.onChosse, this);
        this.AddButtonListener('bgTip/bg_1', this.onChosse, this);
        this.AddButtonListener('bgTip/bg_2', this.onChosse, this);
        this.AddButtonListener('bgTip/bg_3', this.onChosse, this);
        this.addUIEventListener(UIEventName.UIGame_fireTime, this._fireTime, this);
        this.addUIEventListener(UIEventName.UIGame_closeFire, this.onskipBtnClick, this);
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);
        this.addUIEventListener(
            UIEventName.UIGame_fireStageRewardRefreshFinished,
            this.onFireStageRewardRefreshFinished,
            this,
        );
        this.addUIEventListener(UIEventName.UIGameGuide_Closed, this.tryShowGuideTrigger, this);
        this.addUIEventListener(
            UIEventName.UIGame_orderCompletionPresentationFinished,
            this.onOrderCompletionPresentationFinished,
            this,
        );
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
        this.popupEnterScale = this.node.scale;
    }

    private isOrderCompletionPresentationActive(): boolean {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        return !!gameNode?.getComponent(UIGameUICtrl)?.isOrderCompletionPresentationActive();
    }

    private onOrderCompletionPresentationFinished(): void {
        if (!this.popupEnterWaitingForOrder) {
            return;
        }
        this.popupEnterWaitingForOrder = false;
        this.tryPlayPopupEnter();
    }

    private tryPlayPopupEnter(): void {
        if (this.popupEnterWaitingForOrder || this.popupEnterStarted || !cc.isValid(this.node)) {
            return;
        }
        this.popupEnterStarted = true;
        this.node.scale = this.popupEnterScale;
        this.playPopEnterAction(() => {
            this.guideEntryStage = 'ready';
            this.gameModel.netHeatfireConfirm();
            this.tryShowGuideTrigger();
        });
    }

    private tryShowGuideTrigger(): void {
        if (this.guideEntryStage === 'ready' && !this.isClosingFireDetail && TriggerFireDetail.tryOpen(this)) {
            this.guideEntryStage = 'requested';
        }
    }

    start() {
        this.popupEnterWaitingForOrder = this.isOrderCompletionPresentationActive();
        if (this.popupEnterWaitingForOrder) {
            this.node.scale = 0;
        }
        this.tryPlayPopupEnter();

        const num = this.gameModel.heatfireCount;
        const myLevel = this.gameModel.playerManager.level;
        const tag = this.gameModel.heatfireTag;
        const tbDelivery = this.gameModel.TbLevel.get(myLevel)?.delivery || [];
        const tagNum = tbDelivery[tag]?.id;
        const maxNum = tbDelivery[2]?.id || 0;
        const localStorageNum = Number(localStorage.getItem('fireNum') || 0);
        const reachedStage = Math.min(3, Math.max(0, tag + (tagNum && num >= tagNum ? 1 : 0)));
        let activeRootName: FireStageRootName = 'bg';
        this.refreshFireStagePicture(reachedStage);
        this.getChildByUrl('bg').active = false;
        this.getChildByUrl('bgTip').active = false;
        localStorage.setItem('fireNum', num.toString());
        if (!this.forceShowBg && tagNum && num >= tagNum) {
            this.getChildByUrl('bgTip').active = true;
            activeRootName = 'bgTip';
            this.refreshFireStageTitle(reachedStage);
            this.getChildByUrl('bgTip/d2').getComponent(cc.Label).string = tbDelivery[0].id.toString();
            this.getChildByUrl('bgTip/d3').getComponent(cc.Label).string = tbDelivery[1].id.toString();
            this.getChildByUrl('bgTip/d4').getComponent(cc.Label).string = tbDelivery[2].id.toString();
            this.playAirProgressTween({ localStorageNum, num, airDataLast: maxNum, name: 'bgTip' });
            this.getChildByUrl('mask').on(cc.Node.EventType.TOUCH_END, this.onskipBtnClick, this);
            this.AddButtonListener('bgTip/title', this.onskipBtnClick, this);
            this.gameModel.netFire();
        } else {
            this.getChildByUrl('bg').active = true;
            this.getChildByUrl('bg/d2').getComponent(cc.Label).string = tbDelivery[0].id.toString();
            this.getChildByUrl('bg/d3').getComponent(cc.Label).string = tbDelivery[1].id.toString();
            this.getChildByUrl('bg/d4').getComponent(cc.Label).string = tbDelivery[2].id.toString();
            this.getChildByUrl('bg/numV').getComponent(cc.Label).string = String(
                this.gameModel.TbGlobal?.delivery_point || 1,
            );
            this.playAirProgressTween({ localStorageNum, num, airDataLast: maxNum, name: 'bg' });
        }
        if (reachedStage > 0) {
            this.playFireStageIconAnim(activeRootName, reachedStage);
        } else {
            this.stopFireStageIconAnim();
        }
        this.playFireOpenEffect(activeRootName);
        this.initCommonTimeFx();
    }

    private refreshFireStagePicture(stage: number) {
        const pictureIndex = this.getFireStageJumpIndex(stage);
        (['bg', 'bgTip'] as FireStageRootName[]).forEach(rootName => {
            for (let index = 1; index <= 3; index++) {
                const pictureNode = this.getChildByUrl(`${rootName}/dssg_pic_zjct0${index}`);
                if (pictureNode) {
                    pictureNode.active = index === pictureIndex;
                }
            }
        });
    }

    private refreshFireStageTitle(stage: number) {
        const titleIndex = this.getFireStageJumpIndex(stage);
        for (let index = 1; index <= 3; index++) {
            const titleNode = this.getChildByUrl(`bgTip/title/title_${index}`);
            if (titleNode) {
                titleNode.active = index === titleIndex;
            }
        }
    }

    initData(data?: { skipCloseEffect?: boolean; forceShowBg?: boolean; deferCloseForStageEffect?: boolean }) {
        this.deferCloseForStageEffect = !!data?.deferCloseForStageEffect && !data?.skipCloseEffect;
        this.forceShowBg = !!data?.forceShowBg;
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/common_icon_time'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 1);
        }
    }
    /** 将空投积分和进度条从本地缓存值缓动到最新值。 */
    private playAirProgressTween(data: PlayAirProgressTweenData): void {
        const { localStorageNum, num, airDataLast, name } = data;
        const numLabel = this.getChildByUrl(`${name}/num`).getComponent(cc.Label);
        const progressSprite = this.getChildByUrl(`${name}/bj_jdt_on`).getComponent(cc.Sprite);
        const isViewValid = () => cc.isValid(this.node) && cc.isValid(numLabel.node) && cc.isValid(progressSprite.node);
        const startNum = Math.max(0, Math.floor(localStorageNum));
        const endNum = Math.max(0, Math.floor(num));
        const startProgress = this.getAirProgress(startNum, airDataLast);
        const endProgress = this.getAirProgress(endNum, airDataLast);

        this.stopFireProgressTween();

        if (startNum >= endNum) {
            numLabel.string = endNum.toString();
            progressSprite.fillRange = endProgress;
            return;
        }

        numLabel.string = startNum.toString();
        progressSprite.fillRange = startProgress;

        this.fireProgressTweenState = { ratio: 0 };
        cc.tween(this.fireProgressTweenState)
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
                        if (!isViewValid()) {
                            return nextRatio;
                        }
                        numLabel.string = Math.round(currentNum).toString();
                        progressSprite.fillRange = currentProgress;
                        return nextRatio;
                    },
                },
            )
            .call(() => {
                if (!isViewValid()) {
                    this.fireProgressTweenState = null;
                    return;
                }
                numLabel.string = endNum.toString();
                progressSprite.fillRange = endProgress;
                this.fireProgressTweenState = null;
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

    private stopFireProgressTween() {
        if (this.fireProgressTweenState) {
            cc.Tween.stopAllByTarget(this.fireProgressTweenState);
            this.fireProgressTweenState = null;
        }
    }

    private getFireStageJumpIndex(stage: number) {
        return Math.min(3, Math.max(1, Math.floor(Number(stage) || 1)));
    }

    private getFireStageIconBaseState(node: cc.Node) {
        let baseState = this.fireStageIconBaseStates.get(node);
        if (!baseState) {
            baseState = {
                y: node.y,
                angle: node.angle,
                scaleX: node.scaleX,
                scaleY: node.scaleY,
            };
            this.fireStageIconBaseStates.set(node, baseState);
        }
        return baseState;
    }

    private resetFireStageIconNode(node?: cc.Node | null) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        const baseState = this.getFireStageIconBaseState(node);
        cc.Tween.stopAllByTarget(node);
        node.y = baseState.y;
        node.angle = baseState.angle;
        node.scaleX = baseState.scaleX;
        node.scaleY = baseState.scaleY;
    }

    private stopFireStageIconAnim() {
        this.fireStageEffectToken++;
        GameBoardEffect.putPooledPrefabEffect(this.fireStageEffectNode);
        this.fireStageEffectNode = undefined;
        (['bg', 'bgTip'] as FireStageRootName[]).forEach(rootName => {
            for (let index = 1; index <= 3; index++) {
                this.resetFireStageIconNode(this.getChildByUrl(`${rootName}/bg_${index}`));
            }
        });
    }

    private stopFireOpenEffect() {
        GameBoardEffect.putPooledPrefabEffect(this.fireOpenEffectNode);
        this.fireOpenEffectNode = undefined;
    }

    private getFireOpenEffectRoot(rootName: FireStageRootName) {
        const rootNode = this.getChildByUrl(rootName);
        if (!rootNode || !cc.isValid(rootNode)) {
            return undefined;
        }
        let effectRoot = rootNode.getChildByName('effect');
        if (!effectRoot) {
            effectRoot = new cc.Node('effect');
            rootNode.addChild(effectRoot);
        }
        return effectRoot;
    }

    private playFireOpenEffect(rootName: FireStageRootName) {
        if (GameBoardEffect.isPrefabEffectDisabled()) {
            this.stopFireOpenEffect();
            return;
        }
        const effectParent = this.getFireOpenEffectRoot(rootName);
        if (!effectParent) {
            return;
        }
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectParent,
            prefabPath: UIFireDetailUICtrl.OpenBgEffectPath,
            restart: true,
            canAttach: () => cc.isValid(this.node) && cc.isValid(effectParent),
        }).then(effectNode => {
            if (!effectNode) {
                return;
            }
            if (!cc.isValid(this.node) || !cc.isValid(effectParent)) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }
            effectNode.setPosition(rootName === 'bgTip' ? cc.v2(0, 0) : cc.v2(0, -100));
            effectNode.setSiblingIndex(effectParent.children.length - 1);
            this.fireOpenEffectNode = effectNode;
        });
    }

    private playFireStageIconAnim(rootName: FireStageRootName, stage: number) {
        this.stopFireStageIconAnim();
        if (GameBoardEffect.isEffectDisabled()) {
            return;
        }
        const iconNode = this.getChildByUrl(`${rootName}/bg_${this.getFireStageJumpIndex(stage)}`);
        if (!iconNode) {
            return;
        }
        const baseState = this.getFireStageIconBaseState(iconNode);
        const effectToken = ++this.fireStageEffectToken;
        this.playFireStageIconEffect(iconNode, effectToken);
        cc.tween(iconNode)
            .to(
                0.12,
                {
                    y: baseState.y + 10,
                    angle: baseState.angle - 10,
                    scaleX: baseState.scaleX * 1.05,
                    scaleY: baseState.scaleY * 1.05,
                },
                { easing: 'sineOut' },
            )
            .to(
                0.12,
                {
                    y: baseState.y + 10,
                    angle: baseState.angle + 10,
                    scaleX: baseState.scaleX * 1.05,
                    scaleY: baseState.scaleY * 1.05,
                },
                { easing: 'sineInOut' },
            )
            .to(
                0.12,
                { y: baseState.y, angle: baseState.angle, scaleX: baseState.scaleX, scaleY: baseState.scaleY },
                { easing: 'sineIn' },
            )
            .delay(0.3)
            .union()
            .repeatForever()
            .start();
    }

    private playFireStageIconEffect(iconNode: cc.Node, token: number) {
        const effectParent = iconNode.parent;
        if (!effectParent) {
            return;
        }
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectParent,
            prefabPath: UIFireDetailUICtrl.StageJumpEffectPath,
            restart: true,
            canAttach: () => this.fireStageEffectToken === token && cc.isValid(effectParent) && cc.isValid(iconNode),
        }).then(effectNode => {
            if (!effectNode) {
                return;
            }
            if (this.fireStageEffectToken !== token || !cc.isValid(effectParent) || !cc.isValid(iconNode)) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }
            effectNode.setPosition(iconNode.getPosition());
            effectNode.zIndex = iconNode.zIndex;
            effectNode.setSiblingIndex(Math.max(0, iconNode.getSiblingIndex()));
            this.fireStageEffectNode = effectNode;
        });
    }

    private onEffectModeChanged(data?: { disabled?: boolean; prefabDisabled?: boolean }) {
        if (data?.disabled) {
            this.stopFireStageIconAnim();
            this.stopFireOpenEffect();
            return;
        }
        if (data?.prefabDisabled) {
            this.stopFireOpenEffect();
        }
        const activeRootName: FireStageRootName = this.getChildByUrl('bgTip')?.active ? 'bgTip' : 'bg';
        const delivery = this.gameModel.TbLevel.get(this.gameModel.playerManager.level)?.delivery || [];
        const tag = this.gameModel.heatfireTag;
        const target = delivery[tag]?.id;
        const reachedStage = Math.min(3, Math.max(0, tag + (target && this.gameModel.heatfireCount >= target ? 1 : 0)));
        if (reachedStage > 0) {
            this.playFireStageIconAnim(activeRootName, reachedStage);
        }
        if (!data?.prefabDisabled) {
            this.playFireOpenEffect(activeRootName);
            this.initCommonTimeFx();
        }
    }

    /** 空投倒计时回调：更新剩余时间，到期后清理定时器并关闭弹窗。 */
    _fireTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const fireTimerId = this.gameModel.playerManager.getItemTimerId(Items.Fire);
        timestampIds.slice().forEach((element: string) => {
            if (element === fireTimerId) {
                const time = Math.ceil(data.remaining);
                this.getChildByUrl('bg/time').getComponent(cc.Label).string = util.formatTimeZ(time, false);
                if (time === 0) {
                    this.gameModel.playerManager.clearIdTimestamp([fireTimerId]);
                    this.onskipBtnClick();
                }
            }
        });
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    /** 触摸气泡外部时收起当前选中的说明气泡。 */
    closeTip() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onChosse();
    }

    /** 切换三个空投说明图标的选中提示。 */
    onChosse(node?: { node: cc.Node }) {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.getChildByUrl('bg/tip1').active = false;
        this.getChildByUrl('bg/tip2').active = false;
        this.getChildByUrl('bg/tip3').active = false;
        if (node && node.node) {
            SoundManager.Instance.PlaySound(SoundID.point);
            const curNode = node.node;
            const num = curNode.name.split('_')[1];
            const tipNode = this.getChildByUrl(`bg/tip${num}`);
            tipNode.active = true;
            UITapDismiss.bind(tipNode, () => this.closeTip(), { passThrough: true, contentNode: tipNode });
            if (num === '1') {
                this.emitUI(UIEventName.UIFireDetail_FirstItemSelected, { node: this.node, target: curNode });
            }
        }
    }

    /** 关闭空投详情弹窗。 */
    onskipBtnClick() {
        this.closeFireDetail();
    }

    /** 点击使用/领取按钮，满足当前档位积分时派发领取空投奖励事件。 */
    onuseBtnClick() {
        this.closeFireDetail();
    }

    private closeFireDetail() {
        if (this.isClosingFireDetail) {
            return;
        }
        this.isClosingFireDetail = true;
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.deferCloseForStageEffect) {
            this.waitingForStageEffect = true;
            this.prepareStageEffectHost();
            this.notifyFireDetailCloseRequested(this.node);
            return;
        }
        this.closeSelf();
    }

    private prepareStageEffectHost() {
        this.stopFireProgressTween();
        this.stopFireStageIconAnim();
        this.stopFireOpenEffect();
        cc.Tween.stopAllByTarget(this.node);
        this.node.scale = this.popupEnterScale;
        this.node.children.slice().forEach(child => {
            child.active = false;
        });
    }

    private notifyFireDetailCloseRequested(detailNode?: cc.Node) {
        if (this.fireDetailCloseRequestedNotified || !this.deferCloseForStageEffect) {
            return;
        }
        this.fireDetailCloseRequestedNotified = true;
        this.emitUI(UIEventName.UIGame_fireDetailCloseRequested, { detailNode });
    }

    private onFireStageRewardRefreshFinished(data?: { detailNode?: cc.Node }) {
        if (!this.waitingForStageEffect || data?.detailNode !== this.node || !cc.isValid(this.node)) {
            return;
        }
        this.waitingForStageEffect = false;
        UIManager.Instance.DestroyUIView(UIName.UIFireDetail);
    }
}
