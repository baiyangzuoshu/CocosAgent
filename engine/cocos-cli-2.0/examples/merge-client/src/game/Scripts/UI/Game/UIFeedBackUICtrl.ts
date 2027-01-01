import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { ServiceName, SoundID, ModelName } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import type GameDataModel from '../../DataModel/GameDataModel';
import DataManager from '../../Manager/DataManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import UITapDismiss from '../Util/UITapDismiss';

export interface UIFeedBackData {
    guideTriggering?: boolean;
    guideTriggerID?: number;
    isCurrent?: () => boolean;
    onOpenFailed?: () => void;
}

/** 好评奖励弹窗：展示当前好评进度，达成后允许领取奖励。 */
export default class UIFeedBackUICtrl extends UIPop {
    public _TbLevel = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLevel(); //等级表
    /** 玩家等级、货币等基础运行数据。 */
    public _playerManager = PlayerManager.getInstance();
    /** 游戏运行数据，包含当前好评次数。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    private tipIconFloatNode: cc.Node | null = null;
    private tipIconBaseY = 0;
    private isGuideTriggering = false;
    private guideTriggerID = 0;
    private isEnterActionFinished = false;
    private popupEnterScale = 1;
    private popupEnterWaitingForOrder = false;
    private popupEnterStarted = false;

    private isGameOrderCompletionActive(gameNode?: cc.Node): boolean {
        const gameCtrl = gameNode?.getComponent('UIGameUICtrl') as {
            isOrderCompletionPresentationActive?: () => boolean;
        } | null;
        return gameCtrl?.isOrderCompletionPresentationActive?.() === true;
    }

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.init(UIName.UIFeedBack, false);
        this.addUIEventListener(
            UIEventName.UIGame_orderCompletionPresentationFinished,
            this.onOrderCompletionPresentationFinished,
            this,
        );
        this.popupEnterScale = this.node.scale;
        this.node.scale = 0;
    }

    private isOrderCompletionPresentationActive(): boolean {
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        return this.isGameOrderCompletionActive(gameNode);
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
            this.isEnterActionFinished = true;
        });
    }
    protected adaptPC() {
        this.node.scale = 1.0;
    }

    protected start(): void {
        this.popupEnterWaitingForOrder = this.isOrderCompletionPresentationActive();
        this.tryPlayPopupEnter();

        this.AddButtonListener('bg/layout/skinBtn', this.onSkinBtnClick, this);
        this.AddButtonListener('bg/layout/useBtn', this.onuseBtnClick, this);
        this.AddButtonListener('bg/main/jn_icon_xllh', this.onTipClick, this);
        this.AddButtonListener('bg/btn_close', this.onskipBtnClick.bind(this, false), this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick.bind(this, false), this);
        this.refreshCloseButton();
        this.playTipIconFloat();
        const maxNum = this.gameModel.maxfeedback || 12;
        const curNum = Math.min(this.gameModel.good_feedback, maxNum);
        this.getChildByUrl('bg/main/jn_jdt_on').getComponent(cc.Sprite).fillRange = curNum / maxNum;
        this.getChildByUrl('bg/num').getComponent(cc.Label).string = `${curNum} / ${maxNum}`;
        this.refreshActionButtons();
    }

    private refreshActionButtons(): void {
        const canClaim = this.gameModel.good_feedback >= (this.gameModel.maxfeedback || 12);
        if (canClaim && !(this.isGuideTriggering && this.guideTriggerID === 1)) {
            this.getChildByUrl('bg/layout/useBtn').active = true;
            this.getChildByUrl('bg/layout/skinBtn').active = false;
        } else {
            this.getChildByUrl('bg/layout/skinBtn').active = true;
            this.getChildByUrl('bg/layout/useBtn').active = false;
        }
    }

    public initData(data?: UIFeedBackData) {
        this.guideTriggerID = Number(data?.guideTriggerID || 0);
        this.setGuideTriggering(data?.guideTriggering === true);
    }

    public setGuideTriggering(isGuideTriggering: boolean) {
        this.isGuideTriggering = isGuideTriggering;
        this.refreshCloseButton();
        this.refreshActionButtons();
    }

    private refreshCloseButton() {
        const btnClose = this.getChildByUrl('bg/btn_close')?.getComponent(cc.Button);
        if (btnClose) {
            btnClose.enabled = !this.isGuideTriggering;
        }
    }

    public isGuideTargetReady() {
        return this.isEnterActionFinished;
    }

    public isGuideTargetWaitingForOrderCompletion(): boolean {
        return this.popupEnterWaitingForOrder;
    }

    protected onDestroy(): void {
        this.stopTipIconFloat();
        super.onDestroy();
    }

    private playTipIconFloat() {
        const iconNode = this.getChildByUrl('bg/main/tip/jn_icon_xllh');
        if (!iconNode || !cc.isValid(iconNode)) {
            return;
        }

        this.tipIconFloatNode = iconNode;
        this.tipIconBaseY = iconNode.y;
        cc.Tween.stopAllByTarget(iconNode);
        iconNode.y = this.tipIconBaseY;
        cc.tween(iconNode)
            .repeatForever(
                cc
                    .tween()
                    .to(1.2, { y: this.tipIconBaseY + 10 }, { easing: 'sineInOut' })
                    .to(1.2, { y: this.tipIconBaseY }, { easing: 'sineInOut' }),
            )
            .start();
    }

    private stopTipIconFloat() {
        if (!this.tipIconFloatNode || !cc.isValid(this.tipIconFloatNode)) {
            return;
        }

        cc.Tween.stopAllByTarget(this.tipIconFloatNode);
        this.tipIconFloatNode.y = this.tipIconBaseY;
    }

    /** 点击说明图标展示提示气泡，触摸气泡外部时立即收起。 */
    private onTipClick() {
        if (this.isGuideTriggering) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        const tipNode = this.getChildByUrl('bg/main/tip');
        tipNode.active = true;
        UITapDismiss.bind(
            tipNode,
            () => {
                tipNode.active = false;
            },
            { passThrough: true, contentNode: tipNode },
        );
    }

    /** 关闭好评奖励弹窗。 */
    onskipBtnClick(isClose: boolean = false) {
        if (this.isGuideTriggering && !isClose) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    private onSkinBtnClick() {
        if (this.isClosing) return;
        if (this.isGuideTriggering && this.guideTriggerID === 1) {
            SoundManager.Instance.PlaySound(SoundID.point);
            this.closeSelf(UIEventName.UIGameGuide_GuideTriggerNext, {
                id: 1,
                expectedStep: 1,
                sourceNode: this.node,
            });
            return;
        }
        if (this.isGuideTriggering) {
            this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext);
        }

        this.onskipBtnClick(true);
    }

    /** 领取好评奖励，并通知游戏层发放奖励。 */
    onuseBtnClick() {
        if (this.isGuideTriggering) {
            this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext);
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIEventName.UIGame_feedbackRewardClaimStarted);
        this.closeSelf(UIEventName.UIGame_UIFeedBackReward);
    }
}
