import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import {
    ServiceName,
    Items,
    LayerZIndex,
    MatchPairsPlayState,
    MatchPairsRoundStep,
    ModelName,
    RoleLotteryCostType,
    RoleLotteryDoCate,
    RoleLotteryEliminateType,
    SoundID,
    TipText,
    GuideType,
    HapticStyle,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type MatchPairsDataModel from '../../DataModel/MatchPairsDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { TouchNodeWithListener, roleLotteryRemoveData } from '../../Config/types';
import PlayerManager from '../../Manager/PlayerManager';
import { type MatchPairsPlaybackStep } from './MatchPairsReplayLogic';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import UICommonTimerUICtrl from '../Common/UICommonTimerUICtrl';
import UIMatchPairsElementNodeUICtrl from './UIMatchPairsElementNodeUICtrl';
import UIUtil, { type HiddenUIViewHandle } from '../Util/UIUtil';
import UIMatchPairsRuleNodeUICtrl from './UIMatchPairsRuleNodeUICtrl';
import UIMatchPairsBoxNodeUICtrl from './UIMatchPairsBoxNodeUICtrl';
import UIAnimationUtil from '../Util/UIAnimationUtil';
import MainAsset from '../../Main/MainAsset';
import GuideCommonHost from '../Guide/GuideCommonHost';
import UILabelText from '../Util/UILabelText';
import { ArtPath } from '../../Config/ArtPath';
import GameBoardEffect from '../../Game/GameBoardEffect';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import type { TBLotteryReward } from '../../Config/JsonTypes';
import TimeoutManager from '../../../FrameWork/manager/TimeoutManager';
import { PlistConfig } from '../../Config/PlistConfig';

const PLAYBACK_KIND_TO_ROUND_STEP: Record<MatchPairsPlaybackStep['kind'], string> = {
    'buyBall': MatchPairsRoundStep.BuyBall,
    'putBall': MatchPairsRoundStep.PutBall,
    'luckyColor': MatchPairsRoundStep.LuckyColor,
    'eliminate': MatchPairsRoundStep.Eliminate,
    'clear': MatchPairsRoundStep.Clear,
};

/** 补球飞入：相邻球开播间隔、位移时长（秒） */
const MATCH_PAIRS_PUT_BALL_STAGGER = 0.25;
const MATCH_PAIRS_PUT_BALL_MOVE_DURATION = 0.2;
const MATCH_PAIRS_BALL_OPEN_SHOW_ELEMENT_DELAY = 0.45;

// 水平错开距离(像素)
const ELIM_PAIR_HORIZONTAL_OFFSET = 30;

const MATCH_PAIRS_GAME_OVER_FLY_STAGGER = 0.04;
const MATCH_PAIRS_GAME_OVER_FLY_SCALE_DURATION = 0.1;
const MATCH_PAIRS_GAME_OVER_FLY_MOVE_DURATION = 0.35;

/** 规则动画Y偏移值 */
const MATCH_PAIRS_RULE_ANIMATION_Y_OFFSET = 260;
const LUCKY_COLOR_RULE_DURATION = 0.75;
const LUCKY_COLOR_SCALE_DOWN_DURATION = 0.15;
const LUCKY_COLOR_SCALE_DOWN_DELAY = LUCKY_COLOR_RULE_DURATION - LUCKY_COLOR_SCALE_DOWN_DURATION;

const LUCKY_COLOR_BOTTOM_SCALE_DOWN_DURATION = 0.15;
const LUCKY_COLOR_BOTTOM_SCALE_DOWN_DELAY =
    LUCKY_COLOR_RULE_DURATION + MATCH_PAIRS_PUT_BALL_MOVE_DURATION - LUCKY_COLOR_BOTTOM_SCALE_DOWN_DURATION;

const MATCH_PAIRS_ELIM_PAIR_NEXT_DELAY = 0.75;
const MATCH_PAIRS_ELIM_THREE_MATCH_NEXT_DELAY = 0.75;
const MATCH_PAIRS_ELIM_FAMILY_NEXT_DELAY = 0.3;
const MATCH_PAIRS_ELIM_DEFAULT_NEXT_DELAY = 0.3;

const MATCH_PAIRS_TOUCH_BLOCK_Z_INDEX = LayerZIndex.MatchPairsTouchBlock;

export interface MatchPairsResultData {
    owner: cc.Node;
    token: number;
    eliminateElements: number[];
    flyWorldPos: cc.Vec2;
    flyScale: number;
}

type PlayTakeBallAnimationOptions = {
    newPut: number[];
    map: Map<number, number>;
    token: number;
    animationEnd: () => void;
};

type PlayPutBallAnimationOptions = {
    worldPos: cc.Vec2;
    num: number;
    token: number;
    animationEnd: () => void;
};

type PlayBuyBallAnimationOptions = PlayPutBallAnimationOptions;

type PlayEliminateGroupAnimationOptions = {
    positions: number[];
    map: Map<number, number>;
    getNum: number;
    token: number;
    animationEnd: () => void;
};

type PlayEliminateAnimationOptions = {
    data: roleLotteryRemoveData[];
    map: Map<number, number>;
    token: number;
    animationEnd: () => void;
};

type PlayEliminateRuleAnimationOptions = {
    id: number;
    getNum: number;
    worldPos: cc.Vec2;
    token: number;
    animationEnd: () => void;
    onPutBallStart?: () => void;
};

export default class UIMatchPairsMainUICtrl extends UIComponent {
    private static readonly ResourceNumMaxWidth = 150;
    private static readonly LuckyArriveEffectPath = ArtPath['FX_xingguangzhakai'].path;
    private static readonly LuckyArriveEffectClip = (ArtPath['FX_xingguangzhakai'] as { clip?: string }).clip ?? '';
    private static readonly BallOpenEffectPath = ArtPath['FX_yangtuo2_dkgx'].path;
    private static readonly BallOpenEffectClip = (ArtPath['FX_yangtuo2_dkgx'] as { clip?: string }).clip ?? '';
    private static readonly BallOpenEffectNodeName = 'FX_yangtuo2_dkgx';
    private static readonly BallPutFinishEffectPath = ArtPath['FX_yangtuo2_shanguan'].path;
    private static readonly BallPutFinishEffectClip = (ArtPath['FX_yangtuo2_shanguan'] as { clip?: string }).clip ?? '';
    private matchPairsData!: MatchPairsDataModel;
    private callBack: string = '';
    private mapNode!: cc.Node;
    private startBtn!: cc.Node;
    private sweepToggle!: cc.Toggle;
    private startBtnNormal!: cc.Node;
    private startBtnGray!: cc.Node;
    private startBtnTitle!: cc.Node;
    private startBtnGrayTitle!: cc.Node;
    private continueBtn!: cc.Node;
    private ruleBtn!: cc.Node;
    private ruleBg!: cc.Node;

    // 幸运色相关
    private luckyNode!: cc.Node;
    private luckyArriveEffectNode?: cc.Node;

    // 卡包相关
    private ballRootNode!: cc.Node;
    private ballNode!: cc.Node;
    private ball!: cc.Node;
    private ballNum!: cc.Label;
    private ballOpenEffectNode?: cc.Node;
    private ballPosMap: cc.Vec2[] = [];

    public _ballOffset: cc.Vec2 = new cc.Vec2(60, 40);
    private ballNodes: cc.Node[] = [];
    private ballNodeScale: number = 0.6;
    private ballNodeAngle: number = -11;

    private elementCtrlMap = new Map<number, UIMatchPairsElementNodeUICtrl>();
    private playState: string = MatchPairsPlayState.Idle;
    public roundStep: string = MatchPairsRoundStep.None;
    private playToken = 0;
    private roundEndTipToken: number | null = null;
    private sweepRoundToken: number | null = null;
    private isDestroyed = false;
    private isClosing = false;
    private hiddenHostView?: HiddenUIViewHandle;
    private isStartRequesting = false;
    private isContinueRequesting = false;
    private isSettlementRewardPlaying = false;
    private settlementScoreAnimationFinished = true;
    private settlementBoxAnimationFinished = true;
    private settlementRewardPopupOpened = false;
    private resultRequest?: MatchPairsResultData;

    private removeNodes: cc.Node[] = [];
    private removeRootNode!: cc.Node;
    private removeNode!: cc.Node;
    private removeEffectNode!: cc.Node;
    private removePosMap: cc.Vec2[] = [];
    private removeNodeScale: number = 0.72;
    private removeNum!: cc.Label;

    // 规则节点相关
    private ruleRootNode!: cc.Node;

    private costNum!: cc.Label;
    private resourceNumNode!: cc.Node;
    private resourceNumLayout!: cc.Layout;
    private resourceNumDefaultFontSize = 0;

    private activityDeadline = 0;

    // 进度相关
    private boxDataList: TBLotteryReward[] = [];
    private boxNodeCtrls: Map<number, UIMatchPairsBoxNodeUICtrl> = new Map();
    private boxRootNode!: cc.Node;

    private scoreLabel!: cc.Label;
    private progressBar!: cc.ProgressBar;

    // 资源相关
    private resNum!: cc.Label;
    private resNode!: cc.Node;

    // 棋盘中心世界坐标
    private boardCenterWorldPos!: cc.Vec2;

    // 位置数据
    private posMap = new Map<number, cc.Vec2>();

    private rewardBubbleNode!: cc.Node;
    private rewardBubbleCtrl!: UIRewardBubbleUICtrl;
    private showingRewardId: number = 0;
    private touchNode!: cc.Node;

    private boxSprite!: cc.Node;

    private elementPrefab!: cc.Prefab;
    private luckyElementCtrl!: UIMatchPairsElementNodeUICtrl;

    private sanlianPrefab!: cc.Prefab;
    private ruleNodePrefab!: cc.Prefab;
    private boxNodePrefab!: cc.Prefab;

    private flyNode!: cc.Node;

    private mainAsset!: MainAsset;
    private guideHost!: GuideCommonHost;

    private isEnterActionFinished = false;
    private isRoleLotteryInfoReady = false;
    private isViewReady = false;
    private isMainShown = false;
    private isOpeningLoading = false;
    private releaseOpeningBackView?: () => void;
    private openingDeadlineTimer?: ReturnType<typeof setTimeout>;
    private isReconnectState = false;
    private hasTriedStartGuide = false;
    private startGuidePreparePromise?: Promise<boolean>;

    async onLoad(): Promise<void> {
        super.onLoad();
        this.adaptUI();

        this.node.active = false;
        this.isDestroyed = false;
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.setOpeningLoading(true);
        try {
            await ServiceLocator.get<IJsonService>(ServiceName.Json).loadMatchPairsJson();
        } catch (error) {
            console.error('[UIMatchPairsMain] failed to load config:', error);
            this.closeUI();
            return;
        }
        if (this.isDestroyed || this.isClosing || !this.node || !cc.isValid(this.node, true)) {
            return;
        }

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.guideHost = this.node.getComponent(GuideCommonHost) || this.node.addComponent(GuideCommonHost);

        this.startGuidePreparePromise = this.guideHost.tryPrepareGuide({
            id: GuideType.MatchPairs,
            subId: 1,
            showImmediately: false,
        });

        const model = DataManager.getInstance().getModel<MatchPairsDataModel>(ModelName.MatchPairsData);
        if (!model) {
            this.closeUI();
            return;
        }
        this.matchPairsData = model;
        this.addUIEventListener(
            UIEventName.UIMatchPairs_getRoleLotteryInfoSuccess,
            this.onGetRoleLotteryInfoSuccess,
            this,
        );
        this.addUIEventListener(
            UIEventName.UIMatchPairs_getRoleLotteryInfoFailed,
            this.onGetRoleLotteryInfoFailed,
            this,
        );
        this.addUIEventListener(UIEventName.UIMatchPairs_activityEnd, this.onActivityEnd, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.matchPairsData.activityId.toString(),
            this.onOpeningActivityEnd,
            this,
        );
        this.checkOpeningActivityTime();
        if (this.isClosing || this.isDestroyed) {
            return;
        }
        this.matchPairsData.requestRoleLotteryInfo();
        if (this.isClosing || this.isDestroyed) {
            return;
        }

        // 加载精灵图集
        const atlasPromise = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasByDocument(
            PlistConfig.matchPairs.name,
        );

        this.mapNode = this.getChildByUrl('root/mapNode');
        this.startBtn = this.getChildByUrl('root/startBtn');
        this.sweepToggle = this.getChildByUrl('root/sweepToggle').getComponent(cc.Toggle);
        this.initSweepToggle();
        this.startBtnNormal = this.getChildByUrl('root/startBtn/normal');
        this.startBtnGray = this.getChildByUrl('root/startBtn/gray');
        this.startBtnTitle = this.getChildByUrl('root/startBtn/title');
        this.startBtnGrayTitle = this.getChildByUrl('root/startBtn/title2');
        this.continueBtn = this.getChildByUrl('root/continueBtn');
        this.ruleBtn = this.getChildByUrl('root/ruleBtn');
        this.ruleBg = this.getChildByUrl('root/ruleBg');

        this.luckyNode = this.getChildByUrl('root/luckyNode');

        this.ballRootNode = this.getChildByUrl('root/ballRootNode');
        this.ballNode = this.getChildByUrl('root/ballRootNode/ballNode');
        this.ball = this.getChildByUrl('root/ballRootNode/ball');
        this.ballNum = this.getChildByUrl('root/ballRootNode/numNode/ballNum').getComponent(cc.Label);

        this.removeRootNode = this.getChildByUrl('root/removeRootNode');
        this.removeNode = this.getChildByUrl('root/removeRootNode/removeNode');
        this.removeEffectNode = this.getChildByUrl('root/removeRootNode/effectNode');
        this.removeNum = this.getChildByUrl('root/removeRootNode/removeNum').getComponent(cc.Label);

        this.ruleRootNode = this.getChildByUrl('root/ruleRootNode');

        this.resourceNumNode = this.getChildByUrl('root/resNode/numNode');
        this.resourceNumLayout = this.resourceNumNode.getComponent(cc.Layout);
        this.costNum = this.getChildByUrl('root/resNode/numNode/costNum').getComponent(cc.Label) as cc.Label;

        // 资源相关
        this.resNode = this.getChildByUrl('root/resNode');
        this.resNum = this.getChildByUrl('root/resNode/numNode/resNum').getComponent(cc.Label) as cc.Label;
        this.resourceNumDefaultFontSize = Math.min(this.costNum.fontSize, this.resNum.fontSize);

        this.boxRootNode = this.getChildByUrl('root/boxRootNode');

        this.scoreLabel = this.getChildByUrl('root/textNode/score').getComponent(cc.Label) as cc.Label;
        this.progressBar = this.getChildByUrl('root/progressBar').getComponent(cc.ProgressBar);
        this.flyNode = this.getChildByUrl('root/progressBar/icon');

        this.rewardBubbleNode = this.getChildByUrl('root/rewardBubbleNode');

        this.boardCenterWorldPos = this.getChildByUrl('root/mapNode').convertToWorldSpaceAR(new cc.Vec2(0, 0));

        this.touchNode = this.getChildByUrl('root/touchNode');

        this.boxSprite = this.getChildByUrl('root/boxSprite');
        this.applyTouchLayerOrder();

        this.touchNode.on(cc.Node.EventType.TOUCH_END, this.onClickTouch, this);
        const touchListener = (this.touchNode as TouchNodeWithListener)._touchListener;
        touchListener?.setSwallowTouches(false);

        this.addUIEventListener(UIEventName.UIMatchPairs_manualEndGame, this.onManualEndGame, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_buyCardPackSuccess, this.onBuyCardPackSuccess, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_sweepBuyClosed, this.onSweepBuyClosed, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_getLotteryCostFailed, this.onLotteryCostFailed, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_continueGameSuccess, this.onContinueGameSuccess, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_continueGameFailed, this.onContinueGameFailed, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_playGameOverAnimation, this.onPlayGameOverAnimation, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_resultOpenFailed, this.onResultOpenFailed, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_updateRemoveNum, this.onUpdateRemoveNum, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_updateBallNum, this.onUpdateBallNum, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_confirmLuckyElement, this.onConfirmLuckyElement, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_roleLotterySuccess, this.onRoleLotterySuccess, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_roleLotteryFailed, this.onRoleLotteryFailed, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_goCompleteOrder, this.onGoCompleteOrder, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_descClosed, this.onMatchPairsDescClosed, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_roundEndTipClosed, this.onRoundEndTipClosed, this);
        this.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.refreshSweepToggleVisibility, this);

        this.addUIEventListener(
            UIEventName.UIGame_setItems + Items.LotteryTicket.toString(),
            this.onSetLotteryTicket,
            this,
        );
        this.addUIEventListener(UIEventName.UIMatchPairs_refreshScore, this.onRefreshLotteryScore, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_showReceived, this.onShowReceived, this);
        this.addUIEventListener(
            UIEventName.UIMatchPairs_rewardPresentationFinished,
            this.onRewardPresentationFinished,
            this,
        );
        this.addUIEventListener(UIEventName.UIMatchPairs_clickBox, this.onClickBox, this);

        this.AddButtonListener('root/closeBtn', this.onClickCloseBtn, this);
        this.AddButtonListener('root/startBtn', this.onClickStartBtn, this);
        this.AddButtonListener('root/continueBtn', this.onClickContinueBtn, this);
        this.AddButtonListener('root/ruleBg', this.onClickRuleBtn, this);
        this.AddButtonListener('root/ruleBtn', this.onClickRuleBtn, this);
        this.AddButtonListener('root/descBtn', this.onClickDescBtn, this);

        // 添加活动倒计时
        this.schedule(this.onTick, 1, cc.macro.REPEAT_FOREVER, 1);

        let isUIReady: boolean;
        try {
            [isUIReady] = await Promise.all([this.initUI(atlasPromise), this.startGuidePreparePromise]);
        } catch (error) {
            console.error('[UIMatchPairsMain] failed to prepare view:', error);
            this.closeUI();
            return;
        }
        if (this.isDestroyed || !cc.isValid(this.node, true) || this.isClosing) {
            return;
        }
        if (!isUIReady) {
            console.error('[UIMatchPairsMain] failed to load required atlas or prefabs');
            this.closeUI();
            return;
        }

        this.initElement();
        this.initRemovePos();
        this.initBallPos();

        // 隐藏开始按钮
        this.showNode(this.startBtn, false);
        this.sweepToggle.node.active = false;
        // 隐藏继续按钮
        this.showNode(this.continueBtn, false);
        // 隐藏移除节点
        this.showNode(this.removeRootNode, false);
        // 隐藏补球节点
        this.showNode(this.ballRootNode, false);
        // 隐藏幸运色节点
        this.showNode(this.luckyNode, false);
        // 隐藏资源节点
        this.showNode(this.resNode, false);
        // 隐藏底部背景
        this.showNode(this.boxSprite, true);

        this.updateProgress();
        this.updateRuleDesc();
        this.updateStartBtn();
        this.updateResourceNum();
        this.updateCostNum();
        this.updateActivityTime();
        if (this.isDestroyed || this.isClosing) {
            return;
        }
        this.updateCostIcon();

        this.isViewReady = true;
        this.isRoleLotteryInfoReady = false;
        this.matchPairsData.requestRoleLotteryInfo();
    }

    private setOpeningLoading(loading: boolean): void {
        if (!loading) {
            this.releaseOpeningBackView?.();
            this.releaseOpeningBackView = undefined;
        }
        if (!loading && this.openingDeadlineTimer !== undefined) {
            clearTimeout(this.openingDeadlineTimer);
            this.openingDeadlineTimer = undefined;
        }
        if (this.isOpeningLoading === loading) {
            return;
        }
        this.isOpeningLoading = loading;
        if (loading) {
            this.releaseOpeningBackView = UIUtil.registerPendingBackView(this.node, () => this.canCancelOpening());
        }
        this.emitUI(UIEventName.UICommonLoading_ResourceChanged, { owner: this, loading });
    }

    private canCancelOpening(): boolean {
        return (
            this.isOpeningLoading &&
            !this.isMainShown &&
            !this.isClosing &&
            !this.isDestroyed &&
            cc.isValid(this.node, true) &&
            UIManager.Instance.GetUIView(UIName.UIMatchPairsMain) === this.node
        );
    }

    private checkOpeningActivityTime(): void {
        if (this.isDestroyed || this.isClosing || this.isMainShown) {
            return;
        }
        const remaining = this.matchPairsData.getEndRemainSeconds();
        if (remaining <= 0) {
            this.onActivityEnd();
            return;
        }
        this.openingDeadlineTimer = setTimeout(() => {
            this.openingDeadlineTimer = undefined;
            this.checkOpeningActivityTime();
        }, remaining * 1000);
    }

    private onOpeningActivityEnd(): void {
        if (!this.isMainShown && !this.isDestroyed && !this.isClosing) {
            this.onActivityEnd();
        }
    }

    private tryShowMain(): void {
        if (
            this.isDestroyed ||
            this.isClosing ||
            !cc.isValid(this.node, true) ||
            this.isMainShown ||
            !this.isViewReady ||
            !this.isRoleLotteryInfoReady
        ) {
            return;
        }
        if (this.matchPairsData.getEndRemainSeconds() <= 0) {
            this.onActivityEnd();
            return;
        }
        this.isMainShown = true;
        this.node.active = true;
        this.initOptionalResources();
        this.setOpeningLoading(false);
        this.playEnterAction(() => {
            if (this.isDestroyed || this.isClosing || !cc.isValid(this.node, true)) {
                return;
            }
            this.isEnterActionFinished = true;
            this.hideHostView();
            void this.preloadFollowupResources();
            if (this.isReconnectState && !this.matchPairsData.isSweep) {
                void this.tryShowFirstRoundContinueGuide();
            } else {
                void this.tryShowStartGuide();
            }
        });
    }

    private async preloadFollowupResources(): Promise<void> {
        const immediatePaths = [UIName.UIMatchPairsSelectLucky, ArtPath['FX_tongyongxzg'].path];

        await Promise.all(immediatePaths.map(path => this.mainAsset.registerPrefab(path)));
        if (this.isDestroyed || !this.node || !cc.isValid(this.node)) {
            return;
        }

        const gameplayPaths = [
            UIName.UIMatchPairsResult,
            UIMatchPairsMainUICtrl.BallPutFinishEffectPath,
            ArtPath['FX_hecheng1'].path,
        ];
        if (!GameBoardEffect.isEffectDisabled()) {
            gameplayPaths.push(ArtPath['FX_kazujiqi'].path);
        }
        await Promise.all(gameplayPaths.map(path => this.mainAsset.registerPrefab(path)));
    }

    private applyTouchLayerOrder(): void {
        if (this.touchNode) {
            const blockInput =
                this.touchNode.getComponent(cc.BlockInputEvents) || this.touchNode.addComponent(cc.BlockInputEvents);
            blockInput.enabled = this.isSettlementRewardPlaying;
            this.touchNode.zIndex = MATCH_PAIRS_TOUCH_BLOCK_Z_INDEX;
        }

        const interactiveNodes = [
            this.startBtn,
            this.continueBtn,
            this.ruleBg,
            this.ruleBtn,
            this.boxRootNode,
            this.getChildByUrl('root/closeBtn'),
            this.getChildByUrl('root/descBtn'),
        ];

        for (const node of interactiveNodes) {
            if (node) {
                node.zIndex = LayerZIndex.MatchPairsRoleInteractive;
            }
        }

        if (this.ruleRootNode) {
            this.ruleRootNode.zIndex = LayerZIndex.MatchPairsRule;
        }

        if (this.rewardBubbleNode) {
            this.rewardBubbleNode.zIndex = LayerZIndex.MatchPairsRewardBubble;
        }
    }

    private setSettlementInputLocked(locked: boolean): void {
        this.isSettlementRewardPlaying = locked;
        if (!this.touchNode || !cc.isValid(this.touchNode)) {
            return;
        }

        const blockInput =
            this.touchNode.getComponent(cc.BlockInputEvents) || this.touchNode.addComponent(cc.BlockInputEvents);
        blockInput.enabled = locked;
    }

    private isMainInteractionLocked(): boolean {
        return (
            this.isSettlementRewardPlaying ||
            this.isStartRequesting ||
            this.isClosing ||
            this.roundEndTipToken !== null ||
            this.sweepRoundToken !== null ||
            (this.matchPairsData?.isSweep === true && this.isContinueRequesting)
        );
    }

    private beginSettlementRewardFlow(): void {
        this.guideHost?.closeGuide();
        this.isContinueRequesting = false;
        this.hideRewardBubble();
        this.settlementScoreAnimationFinished = true;
        this.settlementBoxAnimationFinished = false;
        this.settlementRewardPopupOpened = false;
        this.setSettlementInputLocked(true);
    }

    private tryFinishSettlementRewardAnimations(): void {
        if (
            !this.isSettlementRewardPlaying ||
            !this.settlementScoreAnimationFinished ||
            !this.settlementBoxAnimationFinished ||
            this.settlementRewardPopupOpened
        ) {
            return;
        }

        if (this.matchPairsData.hasReward()) {
            this.settlementRewardPopupOpened = true;
            this.emitUI(UIControllerName.UIController_UICommonReward, {
                rewards: this.matchPairsData.rewardData,
                closeCallback: UIEventName.UIMatchPairs_showReceived,
                callback: UIEventName.UIMatchPairs_rewardPresentationFinished,
            });
            return;
        }

        this.finishSettlementRewardFlow();
    }

    private finishSettlementRewardFlow(): void {
        if (!this.isSettlementRewardPlaying) {
            return;
        }

        this.settlementScoreAnimationFinished = true;
        this.settlementBoxAnimationFinished = true;
        this.settlementRewardPopupOpened = false;
        this.playState = MatchPairsPlayState.Idle;
        this.resultRequest = undefined;
        this.setSettlementInputLocked(false);
    }

    public initData(data?: { callBack?: string }): void {
        this.callBack = data?.callBack ?? '';
    }

    private async initUI(atlasPromise: Promise<cc.SpriteAtlas | undefined>): Promise<boolean> {
        const [atlas] = await Promise.all([
            atlasPromise,
            this.initPrefab(),
            this.initTimerNode(),
            // 球模板没有静态 SpriteFrame，重连创建球前必须先挂载可见节点。
            this.initBallOpenEffect(),
        ]);
        if (
            this.isDestroyed ||
            !cc.isValid(this.node, true) ||
            this.isClosing ||
            !atlas ||
            !cc.isValid(atlas) ||
            !this.elementPrefab ||
            !this.ruleNodePrefab ||
            !this.boxNodePrefab
        ) {
            return false;
        }

        this.initLuckElement();
        return true;
    }

    // 初始化元素模版
    private async initPrefab() {
        const [elementPrefab, ruleNodePrefab, boxNodePrefab] = await Promise.all([
            this.mainAsset.getPrefab(UIName.UIMatchPairsElementNode),
            this.mainAsset.getPrefab(UIName.UIMatchPairsRuleNode),
            this.mainAsset.getPrefab(UIName.UIMatchPairsBoxNode),
        ]);
        if (this.isDestroyed || !this.node || !cc.isValid(this.node)) {
            return;
        }

        if (elementPrefab) {
            this.elementPrefab = elementPrefab;
        }
        if (ruleNodePrefab) {
            this.ruleNodePrefab = ruleNodePrefab;
        }
        if (boxNodePrefab) {
            this.boxNodePrefab = boxNodePrefab;
        }
    }

    private initOptionalResources(): void {
        if (!GameBoardEffect.isEffectDisabled()) {
            void this.initSanlianPrefab();
        }
        void this.initRewardBubbleNode();
        void this.initLuckyArriveEffect();
    }

    private async initSanlianPrefab(): Promise<void> {
        const prefab = await this.mainAsset.getPrefab(ArtPath['FX_yangtuo3_3lian'].path);
        if (!prefab || this.isDestroyed || !this.node || !cc.isValid(this.node)) {
            return;
        }

        this.sanlianPrefab = prefab;
    }

    private initLuckElement() {
        if (!this.elementPrefab) {
            return;
        }

        const luckElementRoot = this.getChildByUrl('root/luckyNode/luckElementRoot');
        if (!luckElementRoot) {
            return;
        }

        const node = cc.instantiate(this.elementPrefab);
        if (node) {
            this.luckyElementCtrl = node.addComponent(UIMatchPairsElementNodeUICtrl);
            node.parent = luckElementRoot;
        }
    }

    private async initBallOpenEffect() {
        if (!this.ball || !cc.isValid(this.ball)) {
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(UIMatchPairsMainUICtrl.BallOpenEffectPath);
        if (!effectPrefab || !this.ball || !cc.isValid(this.ball)) {
            return;
        }

        const effectNode = cc.instantiate(effectPrefab);
        if (!effectNode) {
            return;
        }

        effectNode.name = UIMatchPairsMainUICtrl.BallOpenEffectNodeName;
        effectNode.parent = this.ball;
        effectNode.setPosition(0, 0);
        this.ballOpenEffectNode = effectNode;
    }

    private async initLuckyArriveEffect() {
        if (!this.luckyNode || !cc.isValid(this.luckyNode)) {
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(UIMatchPairsMainUICtrl.LuckyArriveEffectPath);
        if (!effectPrefab || !this.luckyNode || !cc.isValid(this.luckyNode)) {
            return;
        }

        const luckElementRoot = this.getLuckElementRoot();
        if (!luckElementRoot || !cc.isValid(luckElementRoot)) {
            return;
        }

        const effectNode = cc.instantiate(effectPrefab);
        if (!effectNode) {
            return;
        }

        effectNode.parent = this.luckyNode;
        const worldPos = luckElementRoot.convertToWorldSpaceAR(cc.v2(0, 0));
        const localPos = this.luckyNode.convertToNodeSpaceAR(worldPos);
        effectNode.setPosition(localPos.x, localPos.y);
        effectNode.active = false;
        this.luckyArriveEffectNode = effectNode;
    }

    private async initTimerNode() {
        const timerNode = this.getChildByUrl('root/timerNode');
        if (!timerNode) {
            return;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UICommonTimer);
        if (!prefab || this.isDestroyed || !cc.isValid(timerNode)) {
            return;
        }

        const node = cc.instantiate(prefab);
        if (!node) {
            return;
        }

        node.parent = timerNode;

        const timerCtrl = node.addComponent(UICommonTimerUICtrl);
        if (timerCtrl) {
            timerCtrl.initData({ deadline: this.matchPairsData.getEndTime() });
        }
    }

    private async initRewardBubbleNode() {
        if (!this.rewardBubbleNode) {
            return;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UIRewardBubble);
        if (!prefab || this.isDestroyed || !this.rewardBubbleNode || !cc.isValid(this.rewardBubbleNode)) {
            return;
        }

        const node = cc.instantiate(prefab);
        if (node) {
            node.parent = this.rewardBubbleNode;
            const ctrl = node.addComponent(UIRewardBubbleUICtrl);
            if (ctrl) {
                ctrl.showRewards(false);
                this.rewardBubbleCtrl = ctrl;
            }
        }
    }

    private hideRewardBubble(): void {
        this.showingRewardId = 0;
        this.rewardBubbleCtrl?.showRewards(false);
    }

    private onTick() {
        this.updateActivityTime();
    }

    private updateActivityTime() {
        const remainTime = this.matchPairsData.getEndRemainSeconds();
        if (remainTime <= 0) {
            this.cancelRoundEndTip();
            // 停止倒计时
            this.unschedule(this.onTick);
            if (this.matchPairsData.isSweep && this.matchPairsData.costType !== RoleLotteryCostType.None) {
                // 已有补货或结束请求在途，避免到期时再次发起结算。
                this.emitUI(UIEventName.UIMatchPairs_activityEnd, null);
                return;
            }
            // 弹出活动结束界面
            // 如果游戏未结束，发送结束协议
            if (this.playState === MatchPairsPlayState.PlayingRound) {
                this.matchPairsData.requestRoleLotteryDo(this.matchPairsData.round, RoleLotteryDoCate.Exit, true);
            } else {
                // 退出界面
                this.emitUI(UIEventName.UIMatchPairs_activityEnd, null);
            }
            return;
        }
    }

    // 断线重连初始化
    private async onReconnectInit(): Promise<void> {
        if (this.matchPairsData.isSweep) {
            this.showSweepRound();
            return;
        }
        if (!this.restoreCurrentRoundView()) {
            return;
        }

        const round = this.matchPairsData.round;
        // 如果还有下一轮数据
        const nextRoundData = this.matchPairsData.getRoundData(round + 1);
        if (nextRoundData) {
            this.showNode(this.continueBtn, true);
            this.setContinueBtnEnabled(true);
            if (this.isEnterActionFinished) {
                await this.tryShowFirstRoundContinueGuide();
            }
            return;
        }

        if (this.matchPairsData.isCanBuy()) {
            this.emitUI(UIControllerName.UIController_UIMatchPairsBuy);
            return;
        }

        this.matchPairsData.requestRoleLotteryCost(RoleLotteryCostType.End);
    }

    private restoreCurrentRoundView(): boolean {
        if (!this.matchPairsData.restoreCurrentRoundState()) {
            return false;
        }
        this.clearMap();
        this.clearRemoveElements();
        this.initBattleUI();

        // 初始化地图
        const round = this.matchPairsData.round;
        const removeData = this.matchPairsData.getRoundRemoveData(round);

        const removePositions = new Set<number>();
        for (let i = 0; i < removeData.length; i++) {
            const data = removeData[i];
            for (let j = 0; j < data?.remove?.length; j++) {
                removePositions.add(data?.remove[j]);
            }
        }

        // 按照地图初始化元素
        this.matchPairsData.getRoundMapData(round)?.forEach((color_item, position) => {
            if (removePositions.has(position)) {
                this.showElement(position, 0);
            } else {
                this.showElement(position, color_item);
            }
        });

        // 显示幸运色图片
        this.showLuckyColor(this.matchPairsData.main);

        return true;
    }

    private showSweepRound(): void {
        if (this.isDestroyed || this.isMainInteractionLocked() || this.matchPairsData.getEndRemainSeconds() <= 0) {
            return;
        }
        if (!this.restoreCurrentRoundView()) {
            return;
        }

        this.playState = MatchPairsPlayState.PlayingRound;
        this.sweepRoundToken = this.startNewPlayFlow();
        // 跳过模式在末轮实际绘制后直接衔接购买或结算。
        cc.director.once(cc.Director.EVENT_AFTER_DRAW, this.onSweepRoundDrawn, this);
    }

    private onSweepRoundDrawn(): void {
        const token = this.sweepRoundToken;
        this.sweepRoundToken = null;
        if (
            token === null ||
            !this.canContinuePlay(token) ||
            this.isClosing ||
            this.matchPairsData.getEndRemainSeconds() <= 0
        ) {
            return;
        }

        this.hideRewardBubble();
        if (this.matchPairsData.isCanBuy()) {
            this.emitUI(UIControllerName.UIController_UIMatchPairsBuy);
            return;
        }

        this.isContinueRequesting = true;
        this.matchPairsData.requestRoleLotteryCost(RoleLotteryCostType.End);
    }

    // 初始化战斗UI
    private initBattleUI() {
        this.applyMainBattleVisibility({
            continueBtn: false,
            startBtn: false,
            resNode: false,
            removeRootNode: true,
            ballRootNode: true,
            luckyNode: true,
            boxSprite: false,
        });

        // 创建移除的元素
        this.initRemoveElements(this.matchPairsData.eliminateElements);

        // 初始化补球数量
        this.initBallNum();
    }

    private onClickTouch(_event: cc.Event.EventTouch) {
        if (this.isMainInteractionLocked()) {
            return;
        }

        this.hideRewardBubble();
    }

    private onGetRoleLotteryInfoSuccess(): void {
        if (this.isDestroyed || this.isClosing || !cc.isValid(this.node, true)) {
            return;
        }

        this.isRoleLotteryInfoReady = true;
        if (!this.isViewReady) {
            return;
        }
        if (this.matchPairsData.getEndRemainSeconds() <= 0) {
            this.onActivityEnd();
            return;
        }

        this.hideRewardBubble();
        this.initBoxData();
        this.initBoxNodes();
        this.updateProgress();
        const isNeedReconnect = this.matchPairsData.isNeedReconnect();

        this.isReconnectState = isNeedReconnect;

        this.applyMainBattleVisibility({
            continueBtn: false,
            startBtn: !isNeedReconnect,
            resNode: !isNeedReconnect,
            removeRootNode: isNeedReconnect,
            ballRootNode: isNeedReconnect,
            luckyNode: isNeedReconnect,
            boxSprite: !isNeedReconnect,
        });

        // 如果有断线重连数据，则显示断线重连界面
        if (isNeedReconnect) {
            this.discardPreparedStartGuide();
            this.onReconnectInit();
        }

        this.tryShowMain();
        void this.tryShowStartGuide();
    }

    private onGetRoleLotteryInfoFailed(): void {
        if (!this.isMainShown) {
            this.discardPreparedStartGuide();
            this.closeUI();
            return;
        }
        if (this.hasTriedStartGuide) {
            return;
        }

        this.discardPreparedStartGuide();
    }

    private async tryShowStartGuide(): Promise<void> {
        if (this.hasTriedStartGuide) {
            return;
        }

        if (!this.isEnterActionFinished || !this.isRoleLotteryInfoReady) {
            return;
        }

        if (this.isReconnectState || !this.startBtn?.activeInHierarchy) {
            return;
        }

        const preparePromise = this.startGuidePreparePromise;
        if (!preparePromise) {
            return;
        }

        this.hasTriedStartGuide = true;

        const prepared = await preparePromise;

        if (!prepared || !cc.isValid(this.node)) {
            return;
        }

        // 异步加载期间再次确认界面状态
        if (!this.canShowStartGuide()) {
            this.guideHost.closeGuide();
            return;
        }

        this.emitUI(UIControllerName.UIController_UIMatchPairsDesc);
    }

    private onMatchPairsDescClosed(): void {
        if (!this.guideHost?.hasGuide(GuideType.MatchPairs)) {
            return;
        }

        if (!this.canShowStartGuide()) {
            this.guideHost.closeGuide();
            return;
        }

        this.guideHost.showGuide();
    }

    private discardPreparedStartGuide(): void {
        this.hasTriedStartGuide = true;
        this.startGuidePreparePromise = undefined;
        this.guideHost?.closeGuide();
    }

    private canShowStartGuide(): boolean {
        return (
            cc.isValid(this.node) &&
            !this.isClosing &&
            this.isEnterActionFinished &&
            this.isRoleLotteryInfoReady &&
            !this.isReconnectState &&
            this.matchPairsData.getEndRemainSeconds() > 0 &&
            !!this.startBtn?.activeInHierarchy
        );
    }

    // 显示节点
    private showNode(node: cc.Node, isShow: boolean) {
        if (!node) {
            return;
        }

        node.active = isShow;
    }

    // 初始化宝箱数据
    private initBoxData(): void {
        this.boxDataList = Array.from(this.matchPairsData.rewardConfig.values()).sort((a, b) => a.points - b.points);
    }

    // 初始化宝箱节点
    private initBoxNodes(): void {
        if (!this.boxNodePrefab || !this.boxRootNode) {
            return;
        }

        const size = this.boxRootNode.getContentSize();
        const dataCount = this.boxDataList.length;
        const boxNodes: cc.Node[] = [];
        const boxIds = new Set(this.boxDataList.map(data => data.id));
        this.boxNodeCtrls.forEach((ctrl, id) => {
            if (!boxIds.has(id)) {
                ctrl.node.active = false;
                ctrl.node.destroy();
                this.boxNodeCtrls.delete(id);
            }
        });

        for (let i = 0; i < dataCount; i++) {
            const data = this.boxDataList[i];
            let ctrl = this.boxNodeCtrls.get(data.id);
            if (!ctrl) {
                const boxNode = cc.instantiate(this.boxNodePrefab);
                boxNode.parent = this.boxRootNode;
                ctrl = boxNode.addComponent(UIMatchPairsBoxNodeUICtrl);
                this.boxNodeCtrls.set(data.id, ctrl);
            }

            boxNodes.push(ctrl.node);
            ctrl.node.position = new cc.Vec3((size.width / dataCount) * (i + 1), 0, 0);
            const state = this.matchPairsData.getBoxState(data.id);
            ctrl.initData({ config: data, state });
        }

        const batchItems = this.boxRootNode.getComponent(BatchItems2x) || this.boxRootNode.addComponent(BatchItems2x);
        batchItems.batchRoots = boxNodes;
        batchItems.itemDepth = 1;
        batchItems.viewportCulling = false;
        batchItems.refresh();
    }

    private calcSegmentProgress(score: number, rewards: Array<{ points: number }>): number {
        const n = rewards.length;
        if (n <= 0) return 0;
        const safeScore = Math.max(0, score);
        const first = rewards[0].points;
        if (safeScore <= first) {
            const t = first > 0 ? safeScore / first : 0;
            return Math.max(0, Math.min(1, t / n));
        }
        const last = rewards[n - 1].points;
        if (safeScore >= last) {
            return 1;
        }
        for (let i = 1; i < n; i++) {
            const prev = rewards[i - 1].points;
            const next = rewards[i].points;
            if (safeScore <= next) {
                const span = Math.max(1, next - prev);
                const t = (safeScore - prev) / span;
                return (i + t) / n;
            }
        }
        return 1; // 兜底
    }

    // 更新进度
    private updateProgress() {
        // 分段更新进度条
        const lotteryScore = this.matchPairsData?.lotteryScore ?? 0;
        this.scoreLabel.string = lotteryScore.toString() ?? '0';

        const progress = this.calcSegmentProgress(lotteryScore, this.boxDataList);
        this.progressBar.progress = progress;
    }

    // 播放进度动画
    private playScoreAnimation(fromScore?: number, toScore?: number, animationEnd?: () => void) {
        if (!this.progressBar || !this.scoreLabel) {
            animationEnd?.();
            return;
        }

        const currentScore = parseInt(this.scoreLabel.string, 10);
        const startScore = Math.max(0, Math.floor(fromScore ?? (isNaN(currentScore) ? 0 : currentScore)));
        const endScore = Math.max(0, Math.floor(toScore ?? this.matchPairsData?.lotteryScore ?? 0));
        const startProgress = Math.max(
            0,
            Math.min(1, this.progressBar.progress ?? this.calcSegmentProgress(startScore, this.boxDataList)),
        );
        const endProgress = Math.max(0, Math.min(1, this.calcSegmentProgress(endScore, this.boxDataList)));

        if (startScore === endScore && Math.abs(startProgress - endProgress) <= 0.0001) {
            this.scoreLabel.string = endScore.toString();
            this.progressBar.progress = endProgress;
            animationEnd?.();
            return;
        }

        const progressDiff = Math.abs(endProgress - startProgress);
        const duration = Math.max(0.35, Math.min(1.2, progressDiff * 1.5));

        cc.Tween.stopAllByTarget(this.progressBar);
        this.progressBar.progress = startProgress;
        this.scoreLabel.string = startScore.toString();

        cc.tween(this.progressBar)
            .to(
                duration,
                { progress: endProgress },
                {
                    easing: 'quadOut',
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const score = Math.round(startScore + (endScore - startScore) * ratio);
                        this.scoreLabel.string = score.toString();
                        return start + (end - start) * ratio;
                    },
                },
            )
            .call(() => {
                this.progressBar.progress = endProgress;
                this.scoreLabel.string = endScore.toString();
                if (endScore > startScore && cc.isValid(this.node)) {
                    SoundManager.Instance.PlaySound(SoundID.shouqian);
                }
                animationEnd?.();
            })
            .start();
    }

    private onSetLotteryTicket() {
        this.updateResourceNum();
        this.updateStartBtn();
    }

    private onRefreshLotteryScore() {
        if (this.isSettlementRewardPlaying) {
            this.settlementScoreAnimationFinished = false;
        }

        this.playScoreAnimation(undefined, undefined, () => {
            if (!this.isSettlementRewardPlaying) {
                return;
            }

            this.settlementScoreAnimationFinished = true;
            this.tryFinishSettlementRewardAnimations();
        });

        // 清理界面
        this.gameOverClear();

        this.playBoxSpriteShowAnimation();

        // 资源节点播放渐显动画
        UIAnimationUtil.playFadeScaleAnimation({
            node: this.resNode,
            initialScale: 0,
            steps: [
                {
                    scale: 1.2,
                    duration: 0.1,
                },
                {
                    scale: 1,
                    duration: 0.1,
                },
            ],
            delay: 0.5,
        });
    }

    private onShowReceived() {
        const rewardBoxIds = this.matchPairsData.rewardBoxIds;
        if (rewardBoxIds && rewardBoxIds.length > 0) {
            for (let i = 0; i < rewardBoxIds.length; i++) {
                const id = rewardBoxIds[i];
                const ctrl = this.boxNodeCtrls.get(id);
                if (ctrl) {
                    ctrl.playReceivedNodeAnimation();
                }
            }
        }
    }

    private onRewardPresentationFinished() {
        this.finishSettlementRewardFlow();
    }

    private onClickBox(data: { id: number; node: cc.Node }) {
        if (this.isMainInteractionLocked()) {
            return;
        }

        if (this.showingRewardId === data.id) {
            return;
        }

        const rewards = this.matchPairsData.rewardConfig.get(data.id)?.reward;
        if (!rewards || rewards.length === 0) {
            return;
        }

        const worldPos = data.node.convertToWorldSpaceAR(new cc.Vec2(0, -40));
        if (this.rewardBubbleCtrl) {
            this.showingRewardId = data.id;
            this.rewardBubbleCtrl.showRewards(true, rewards, worldPos);
        }
    }

    // 更新开始按钮
    private updateStartBtn() {
        const isEnough = this.matchPairsData?.isEnoughStartResource() ?? false;
        this.startBtnNormal.active = isEnough;
        this.startBtnGray.active = !isEnough;
        this.startBtnTitle.active = isEnough;
        this.startBtnGrayTitle.active = !isEnough;
    }

    // 更新资源数量
    private updateResourceNum() {
        const lotteryTicket = PlayerManager.getInstance().getItemNum(Items.LotteryTicket);
        this.resNum.string = UILabelText.formatNumber(lotteryTicket);
        this.refreshResourceNumFontSize();
    }

    private updateCostNum() {
        const lotteryBuyNum = this.matchPairsData?.getLotteryBuyNum();
        this.costNum.string = `/${UILabelText.formatNumber(lotteryBuyNum)}`;
        this.refreshResourceNumFontSize();
    }

    private refreshResourceNumFontSize() {
        this.applyResourceNumFontSize(this.resourceNumDefaultFontSize);
        this.unschedule(this.updateResourceNumFontSize);
        this.scheduleOnce(this.updateResourceNumFontSize, 0);
    }

    private updateResourceNumFontSize() {
        if (!this.resourceNumNode || !this.resourceNumLayout) {
            return;
        }

        this.resourceNumLayout.updateLayout();
        if (this.resourceNumNode.width <= UIMatchPairsMainUICtrl.ResourceNumMaxWidth) {
            return;
        }

        const fontSize = Math.max(
            1,
            Math.floor(
                (this.resourceNumDefaultFontSize * UIMatchPairsMainUICtrl.ResourceNumMaxWidth) /
                    this.resourceNumNode.width,
            ),
        );
        this.applyResourceNumFontSize(fontSize);
    }

    private applyResourceNumFontSize(fontSize: number) {
        [this.costNum, this.resNum].forEach(label => {
            label.fontSize = fontSize;
            const renderLabel = label as cc.Label & {
                _forceUpdateRenderData?: (force?: boolean) => void;
                _updateRenderData?: (force?: boolean) => void;
                updateRenderData?: (force?: boolean) => void;
            };
            if (renderLabel._forceUpdateRenderData) {
                renderLabel._forceUpdateRenderData(true);
            } else if (renderLabel._updateRenderData) {
                renderLabel._updateRenderData(true);
            } else if (renderLabel.updateRenderData) {
                renderLabel.updateRenderData(true);
            }
        });
        this.resourceNumLayout.updateLayout();
    }

    // 更新规则说明
    private updateRuleDesc() {
        const tbLotteryRule = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLotteryRule();
        if (!tbLotteryRule) {
            return;
        }

        tbLotteryRule.forEach(rule => {
            const ruleDesc = this.getChildByUrl(`root/ruleBg/ruleDesc${rule.id}`);
            if (!ruleDesc) {
                return;
            }

            ruleDesc.getComponent(cc.Label).string = `${rule.name}+${rule.rule}`;
        });
    }

    private updateCostIcon() {
        const lotteryBuy = this.matchPairsData?.getLotteryBuy();
        if (!lotteryBuy) {
            return;
        }

        const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(lotteryBuy['Id']);
        if (!itemData) {
            return;
        }

        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            itemData.res.toString(),
            itemData.document,
        );
        if (!spriteFrame) {
            return;
        }

        const descIcon = this.getChildByUrl('root/descNode/line1/descIcon');
        if (descIcon) {
            const sprite = descIcon.getComponent(cc.Sprite);
            if (sprite) {
                sprite.spriteFrame = spriteFrame;
            }
        }

        const resIcon = this.getChildByUrl('root/resNode/resIcon');
        if (resIcon) {
            const sprite = resIcon.getComponent(cc.Sprite);
            if (sprite) {
                sprite.spriteFrame = spriteFrame;
            }
        }
    }

    private initRemovePos() {
        const posNodes = this.getChildByUrl('root/removeRootNode/posNodes');
        for (let i = 0; i < posNodes.children.length; i++) {
            const child = posNodes.children[i];
            const worldPos = child.convertToWorldSpaceAR(cc.v2(0, 0));
            const localPos = posNodes.parent.convertToNodeSpaceAR(worldPos);
            this.removePosMap.push(new cc.Vec2(localPos.x, localPos.y));
        }
    }

    private getRemovePos(index: number): cc.Vec2 | null {
        const posCount = this.removePosMap.length;
        if (posCount <= 0) {
            return null;
        }
        // i=0 时取最后一个槽位，随后按顺序循环。
        const posIndex = (index - 1 + posCount) % posCount;
        return this.removePosMap[posIndex];
    }

    private initBallPos() {
        const posNodes = this.getChildByUrl('root/ballRootNode/posNodes');
        for (let i = 0; i < posNodes.children.length; i++) {
            const child = posNodes.children[i];
            const worldPos = child.convertToWorldSpaceAR(cc.v2(0, 0));
            const localPos = posNodes.parent.convertToNodeSpaceAR(worldPos);
            this.ballPosMap.push(new cc.Vec2(localPos.x, localPos.y));
        }
    }

    private getBallPos(index: number): cc.Vec2 {
        const posCount = this.ballPosMap.length;
        if (posCount <= 0) {
            return cc.v2(0, 0);
        }
        // i=0 时取最后一个槽位，随后按顺序循环。
        const posIndex = (index - 1 + posCount) % posCount;
        return this.ballPosMap[posIndex];
    }

    // 放入一个球节点
    private spawnBallNode() {
        const ballNode = this.createBallNode();

        ballNode.parent = this.ballNode;
        this.ballNodes.push(ballNode);

        const pos = this.getBallPos(this.ballNodes.length);
        if (!pos) {
            return null;
        }
        ballNode.position = new cc.Vec3(pos.x, pos.y, 0);
        ballNode.zIndex = this.ballNodes.length + LayerZIndex.MatchPairsElementBase;

        return ballNode;
    }

    // 取出最后一个
    private popLastBallNode(): cc.Node | undefined {
        if (this.ballNodes.length <= 0) {
            return;
        }
        return this.ballNodes.pop();
    }

    // 初始化补球数量
    private initBallNum() {
        this.clearBallNodes();
        for (let i = 0; i < this.matchPairsData.cardPackCount; i++) {
            this.spawnBallNode();
        }

        this.onUpdateBallNum();
    }

    // 初始化元素
    private initElement() {
        for (let i = 0; i < this.mapNode.children.length; i++) {
            const child = this.mapNode.children[i];
            let worldPosition = child.convertToWorldSpaceAR(cc.v2(0, 0));
            this.posMap.set(i, new cc.Vec2(worldPosition.x, worldPosition.y));

            const node = cc.instantiate(this.elementPrefab);
            if (node) {
                node.parent = child;
                const ctrl = node.addComponent(UIMatchPairsElementNodeUICtrl);
                if (ctrl) {
                    this.elementCtrlMap.set(i, ctrl);
                }
            }
        }
    }

    private onKeyCodeBack(): void {
        if (this.canCancelOpening()) {
            if (
                this.guideHost?.hasGuide() ||
                UIUtil.hasActiveGuideUIView() ||
                UIUtil.getTopUIViewInfo([UIName.UICommonLoading])?.node !== this.node
            ) {
                return;
            }
        } else if (!UIUtil.canHandleKeyCodeBack(UIName.UIMatchPairsMain, this.guideHost?.hasGuide())) {
            return;
        }
        this.onClickCloseBtn();
    }

    private onClickCloseBtn(_btn?: cc.Button) {
        if (this.isMainInteractionLocked()) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.stopCurrentPlayFlow(true);
        this.playState = MatchPairsPlayState.Ended;
        this.closeUI(() => {
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
        });
    }

    private onGoCompleteOrder(): void {
        if (this.isMainInteractionLocked()) {
            return;
        }

        this.stopCurrentPlayFlow(true);
        this.playState = MatchPairsPlayState.Ended;
        this.closeUI(() => {
            this.emitUI(UIControllerName.UIController_uiGame, {
                openCallback: this.callBack,
                autoPlayOpenAnimation: false,
            });
        });
    }

    private closeUI(onClosed?: () => void): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.setOpeningLoading(false);
        this.guideHost?.closeGuide();
        this.restoreHostView();
        if (!this.isMainShown) {
            if (UIManager.Instance.GetUIView(UIName.UIMatchPairsMain) === this.node) {
                UIManager.Instance.DestroyUIView(UIName.UIMatchPairsMain);
            }
            onClosed?.();
            return;
        }
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIMatchPairsMain);
            onClosed?.();
        });
    }

    private hideHostView(): void {
        if (this.isClosing || this.hiddenHostView) {
            return;
        }

        this.hiddenHostView = UIUtil.HideUIView(UIName.UIGame) || UIUtil.HideUIView(UIName.UIMain);
    }

    private restoreHostView(): void {
        const hiddenHostView = this.hiddenHostView;
        this.hiddenHostView = undefined;
        UIUtil.RestoreUIView(hiddenHostView);
    }

    private getLuckElementRoot(): cc.Node | undefined {
        return this.getChildByUrl('root/luckyNode/luckElementRoot');
    }

    private initSweepToggle(): void {
        this.sweepToggle.isChecked = localStorage.getItem(this.getSweepStorageKey()) === '1';
        this.sweepToggle.checkMark.node.active = this.sweepToggle.isChecked;
        this.sweepToggle.node.on('toggle', this.onSweepToggleChanged, this);
    }

    private onSweepToggleChanged(): void {
        if (!this.isSweepUnlocked() || this.isMainInteractionLocked() || this.matchPairsData.isNeedReconnect()) {
            return;
        }
        localStorage.setItem(this.getSweepStorageKey(), this.sweepToggle.isChecked ? '1' : '0');
    }

    private isSweepUnlocked(): boolean {
        const guideData = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        return (
            this.matchPairsData.canSweep() &&
            !!guideData &&
            guideData.isLinearGuideCompleted() &&
            !guideData.isGuideTriggerUnfinished(GuideType.MatchPairs) &&
            !guideData.isGuideTriggerUnfinished(GuideType.MatchPairs1) &&
            !guideData.isGuideTriggerUnfinished(GuideType.MatchPairs2)
        );
    }

    private refreshSweepToggleVisibility(): void {
        this.sweepToggle.node.active =
            !this.isDestroyed && !this.isClosing && this.startBtn.active && this.isSweepUnlocked();
    }

    private getSweepStorageKey(): string {
        return `MatchPairsSweep_${PlayerManager.getInstance().role_id}`;
    }

    private async onClickStartBtn(_btn: cc.Button) {
        if (this.isMainInteractionLocked()) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        // 检测开始资源是否足够
        if (!this.matchPairsData.isEnoughStartResource()) {
            this.emitUI(UIControllerName.UIController_UICommonActionTip, {
                text: TipText.matchPairsPointGetByOrder,
                confirmText: '去完成',
                confirmCallBack: UIEventName.UIMatchPairs_goCompleteOrder,
                cancelText: '取消',
                dismissEvent: UIEventName.UIMatchPairs_activityEnd,
            });
            return;
        }

        if (this.isSweepUnlocked() && this.sweepToggle.isChecked) {
            this.isStartRequesting = true;
            this.matchPairsData.requestRoleLottery(undefined, true);
            return;
        }

        // 普通模式显示选择幸运色界面。
        const luckElementRoot = this.getLuckElementRoot();
        if (!luckElementRoot) {
            return;
        }

        const targetWorldPos = luckElementRoot.convertToWorldSpaceAR(cc.v2(0, 0));
        const targetScale = luckElementRoot.scale;
        const targetAngle = luckElementRoot.angle;
        this.emitUI(UIControllerName.UIController_UIMatchPairsSelectLucky, {
            sweep: false,
            targetWorldPos,
            targetScale,
            targetAngle,
        });
    }

    private onContinueGame() {
        if (this.isContinueRequesting) {
            return;
        }

        this.isContinueRequesting = true;
        this.setContinueBtnEnabled(false);
        const nextRound = this.matchPairsData.getNextRound();
        // 如果已经购买且播放到最后了
        let cate = RoleLotteryDoCate.Continue;
        if (!this.matchPairsData.isCanBuy() && !this.matchPairsData.hasRoundData(nextRound + 1)) {
            cate = RoleLotteryDoCate.Exit;
        }

        this.matchPairsData.requestRoleLotteryDo(nextRound, cate);
    }

    private onClickContinueBtn(_btn: cc.Button) {
        if (this.isMainInteractionLocked() || this.isContinueRequesting) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.matchPairsData.isSweep) {
            this.showSweepRound();
            return;
        }
        this.onContinueGame();
    }

    private onClickRuleBtn(_btn: cc.Button) {
        if (this.isMainInteractionLocked()) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UIMatchPairsRule);
    }

    private onClickDescBtn(_btn: cc.Button) {
        if (this.isMainInteractionLocked()) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UIMatchPairsDesc);
    }

    private showLuckyColor(main: number) {
        if (this.luckyElementCtrl) {
            this.luckyElementCtrl.initData({ id: main });
        }
    }

    // 初始化移除元素
    private initRemoveElements(eliminateElements: number[]) {
        for (let i = 0; i < eliminateElements.length; i++) {
            const removePos = this.getRemovePos(i + 1);
            if (!removePos) {
                continue;
            }

            const node = this.createRemoveNode(eliminateElements[i]);
            if (node) {
                node.position = new cc.Vec3(removePos.x, removePos.y, 0);
                node.scale = this.removeNodeScale;
            }
        }

        this.onUpdateRemoveNum();
    }

    // 移除消除元素
    public _removeRemoveElements(eliminateElements: number[]) {
        for (let i = 0; i < eliminateElements.length; i++) {
            const node = this.removeNodes[i];
            if (node) {
                node.destroy();
            }
        }
        this.removeNodes = [];
    }

    // 清除移除元素
    private clearRemoveElements() {
        for (let i = 0; i < this.removeNodes.length; i++) {
            const node = this.removeNodes[i];
            if (node) {
                node.destroy();
            }
        }
        this.removeNodes = [];
    }

    private onRoleLotterySuccess(): void {
        if (!this.isStartRequesting) {
            return;
        }
        this.isStartRequesting = false;
        if (this.isDestroyed || this.isClosing || this.matchPairsData.getEndRemainSeconds() <= 0) {
            return;
        }
        this.onConfirmLuckyElement();
    }

    private onRoleLotteryFailed(): void {
        this.isStartRequesting = false;
    }

    private onConfirmLuckyElement() {
        if (this.matchPairsData.isSweep) {
            this.showSweepRound();
            return;
        }
        this.playRoleLotterySuccessFlow();
    }

    private onActivityEnd() {
        this.stopCurrentPlayFlow(true);
        this.playState = MatchPairsPlayState.Ended;
        this.closeUI(() => {
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
        });
    }

    private playRoleLotterySuccessFlow() {
        if (this.playState === MatchPairsPlayState.PlayingRound || this.playState === MatchPairsPlayState.Ended) {
            return;
        }

        this.initBattleUI();

        this.playState = MatchPairsPlayState.PlayingRound;
        const token = this.startNewPlayFlow();
        const round = this.matchPairsData.round;

        this.playLuckyColorEnterAnimation(this.matchPairsData.main, () => {
            this.playRoundAnimation(round, token, () => this.playRoundAnimationEnd(token));
        });
    }

    private onManualEndGame() {
        if (this.isDestroyed || this.isClosing) {
            return;
        }
        this.gameOver();
    }

    private getGameOverEliminateElements(): number[] {
        // 已消除和棋盘上剩余的
        let eliminateElements: number[] = [];
        this.matchPairsData.eliminateElements.forEach(item => {
            eliminateElements.push(item);
        });

        const maxRound = this.matchPairsData.getMaxRound();
        const maxRoundData = this.matchPairsData.getRoundData(maxRound);
        if (maxRoundData) {
            maxRoundData.map.forEach(item => {
                if (item.color_item !== 0) {
                    eliminateElements.push(item.color_item);
                }
            });
        }

        return eliminateElements;
    }

    public isResultRequestCurrent(data: MatchPairsResultData): boolean {
        return (
            this.resultRequest === data &&
            data.owner === this.node &&
            data.token === this.playToken &&
            !this.isDestroyed &&
            !this.isClosing &&
            cc.isValid(this.node, true) &&
            UIManager.Instance.GetUIView(UIName.UIMatchPairsMain) === this.node &&
            this.isSettlementRewardPlaying &&
            this.matchPairsData.getEndRemainSeconds() > 0
        );
    }

    private onResultOpenFailed(data: MatchPairsResultData): void {
        if (!this.isResultRequestCurrent(data)) {
            return;
        }

        this.resultRequest = undefined;
        this.onRefreshLotteryScore();
        this.onPlayGameOverAnimation();
    }

    private showResultUI(eliminateElements?: number[]): void {
        if (this.resultRequest || this.isDestroyed || this.isClosing || !cc.isValid(this.node, true)) {
            return;
        }
        if (!eliminateElements) {
            eliminateElements = this.getGameOverEliminateElements();
        }

        const hasFlyNode = !!this.flyNode && cc.isValid(this.flyNode, true);
        const data: MatchPairsResultData = {
            owner: this.node,
            token: this.playToken,
            eliminateElements,
            flyWorldPos: (hasFlyNode ? this.flyNode : this.node).convertToWorldSpaceAR(cc.v2(0, 0)),
            flyScale: hasFlyNode ? this.flyNode.scale : 1,
        };
        this.resultRequest = data;
        if (!hasFlyNode) {
            this.onResultOpenFailed(data);
            return;
        }
        this.emitUI(UIControllerName.UIController_UIMatchPairsResult, data);
    }

    private onBuyCardPackSuccess() {
        if (this.matchPairsData.isSweep) {
            return;
        }
        this.onContinueGame();
    }

    private onSweepBuyClosed(): void {
        if (this.matchPairsData.isSweep) {
            this.showSweepRound();
        }
    }

    private onLotteryCostFailed(): void {
        this.isContinueRequesting = false;
        if (
            !this.matchPairsData.isSweep ||
            this.isDestroyed ||
            this.isMainInteractionLocked() ||
            this.matchPairsData.getEndRemainSeconds() <= 0
        ) {
            return;
        }
        if (this.matchPairsData.isCanBuy()) {
            if (!UIManager.Instance.GetUIView(UIName.UIMatchPairsBuy)) {
                this.emitUI(UIControllerName.UIController_UIMatchPairsBuy);
            }
            return;
        }

        this.showNode(this.continueBtn, true);
        this.setContinueBtnEnabled(true);
    }

    private onContinueGameSuccess() {
        this.isContinueRequesting = false;
        this.playState = MatchPairsPlayState.PlayingRound;
        const token = this.startNewPlayFlow();
        const round = this.matchPairsData.round;
        this.playRoundAnimation(round, token, () => this.playRoundAnimationEnd(token));
        // this.showNode(this.continueBtn, false);
        this.playContinueBtnHideAnimation();
    }

    private onContinueGameFailed(data?: { isEndGame?: boolean }) {
        this.isContinueRequesting = false;
        if (data?.isEndGame) {
            return;
        }

        if (!this.isMainInteractionLocked() && this.continueBtn?.activeInHierarchy) {
            this.setContinueBtnEnabled(true);
        }
    }

    private onUpdateBallNum() {
        this.ballNum.string = this.matchPairsData.cardPackCount.toString();
    }

    private onUpdateRemoveNum() {
        this.removeNum.string = this.matchPairsData.eliminateElements.length.toString();
    }

    private startNewPlayFlow(): number {
        this.playToken += 1;
        this.roundStep = MatchPairsRoundStep.None;
        return this.playToken;
    }

    private stopCurrentPlayFlow(restoreRoundState: boolean = false) {
        this.isStartRequesting = false;
        this.resultRequest = undefined;
        this.playToken += 1;
        this.sweepRoundToken = null;
        cc.director.off(cc.Director.EVENT_AFTER_DRAW, this.onSweepRoundDrawn, this);
        this.cancelRoundEndTip();
        this.roundStep = MatchPairsRoundStep.None;
        if (restoreRoundState) {
            this.matchPairsData?.restoreCurrentRoundState();
        }
    }

    private canContinuePlay(token: number): boolean {
        return !this.isDestroyed && this.playState === MatchPairsPlayState.PlayingRound && token === this.playToken;
    }

    /** token 仍有效时才执行回调 */
    private runIfCanContinuePlay(token: number, fn: () => void): boolean {
        if (!this.canContinuePlay(token)) {
            return false;
        }
        fn?.();
        return true;
    }

    /** 并发任务完成计数器 */
    private createDoneCounter(total: number, onAllDone: () => void): () => void {
        if (total <= 0) {
            return () => onAllDone?.();
        }
        let done = 0;
        return () => {
            done++;
            if (done >= total) {
                onAllDone?.();
            }
        };
    }

    /** 两段动画都完成后再回调（如主体动画 + 规则动画） */
    private createDualStageDone(token: number, animationEnd: () => void) {
        let mainDone = false;
        let ruleDone = false;
        const tryDone = () => {
            this.runIfCanContinuePlay(token, () => {
                if (mainDone && ruleDone) {
                    animationEnd?.();
                }
            });
        };
        return {
            markMainDone: () => {
                mainDone = true;
                tryDone();
            },
            markRuleDone: () => {
                ruleDone = true;
                tryDone();
            },
        };
    }

    /** token 有效时执行；否则直接返回 */
    private guardOrReturn(token: number): boolean {
        return this.canContinuePlay(token);
    }

    private applyMainBattleVisibility(config: {
        continueBtn: boolean;
        startBtn: boolean;
        resNode: boolean;
        removeRootNode: boolean;
        ballRootNode: boolean;
        luckyNode: boolean;
        boxSprite: boolean;
    }) {
        this.showNode(this.continueBtn, config.continueBtn);
        this.showNode(this.startBtn, config.startBtn);
        this.refreshSweepToggleVisibility();
        this.showNode(this.resNode, config.resNode);
        this.showNode(this.removeRootNode, config.removeRootNode);
        this.showNode(this.ballRootNode, config.ballRootNode);
        this.showNode(this.luckyNode, config.luckyNode);
        this.showNode(this.boxSprite, config.boxSprite);
    }

    // 播放取球动画
    private playTakeBallAnimation(options: PlayTakeBallAnimationOptions) {
        const { newPut: new_put, map, token, animationEnd } = options;
        if (!new_put?.length) {
            animationEnd?.();
            return;
        }

        const pending = new Set(new_put);
        // 补球位先清空，其余格按 map 显示
        for (let i = 0; i < 9; i++) {
            if (pending.has(i)) {
                this.showElement(i, 0);
            } else {
                this.showElement(i, map.get(i) ?? 0);
            }
        }

        const total = new_put.length;
        const onOneDone = this.createDoneCounter(total, () => {
            this.runIfCanContinuePlay(token, () => animationEnd?.());
        });

        for (let idx = 0; idx < total; idx++) {
            const posIndex = new_put[idx];
            const worldPos = this.posMap.get(posIndex);
            if (!worldPos) {
                this.runIfCanContinuePlay(token, onOneDone);
                continue;
            }

            const ball = this.popLastBallNode();
            if (!ball) {
                this.runIfCanContinuePlay(token, onOneDone);
                continue;
            }

            const localPos = this.ballRootNode.convertToNodeSpaceAR(worldPos);
            cc.tween(ball)
                .delay(idx * MATCH_PAIRS_PUT_BALL_STAGGER)
                .call(() => {
                    if (!this.canContinuePlay(token)) {
                        this.disposeBallNode(ball);
                        return;
                    }

                    this.matchPairsData.addCardPackCount(-1);
                })
                .to(MATCH_PAIRS_PUT_BALL_MOVE_DURATION, {
                    position: new cc.Vec3(localPos.x, localPos.y),
                    scale: 1,
                    angle: 0,
                })
                .call(() => {
                    if (!this.canContinuePlay(token)) {
                        this.disposeBallNode(ball);
                        return;
                    }

                    this.playBallOpenEffect(
                        ball,
                        () => {
                            this.runIfCanContinuePlay(token, () => {
                                SoundManager.Instance.PlaySound(SoundID.tearB);
                                this.playShowElementScaleAnimation(posIndex, map.get(posIndex) ?? 0);
                            });
                        },
                        () => {
                            this.disposeBallNode(ball);
                            this.runIfCanContinuePlay(token, () => {
                                onOneDone();
                            });
                        },
                    );
                })
                .start();
        }
    }

    // 播放取球动画
    private playBallOpenEffect(ball: cc.Node, onShowElement: () => void, animationEnd: () => void) {
        const effectNode = ball.getChildByName(UIMatchPairsMainUICtrl.BallOpenEffectNodeName);
        let hasShownElement = false;
        const showElement = () => {
            if (hasShownElement) {
                return;
            }

            hasShownElement = true;
            onShowElement?.();
        };

        if (!effectNode || !cc.isValid(effectNode)) {
            showElement();
            animationEnd?.();
            return;
        }

        effectNode.setPosition(0, 0);
        this.scheduleOnce(showElement, MATCH_PAIRS_BALL_OPEN_SHOW_ELEMENT_DELAY);
        this.playReusableEffectNode(effectNode, UIMatchPairsMainUICtrl.BallOpenEffectClip, () => {
            showElement();
            animationEnd?.();
        });
    }

    private playPutBallAnimation(options: PlayPutBallAnimationOptions) {
        const { worldPos, num, token, animationEnd } = options;
        if (!this.guardOrReturn(token)) {
            return;
        }

        const onOneDone = this.createDoneCounter(num, () => {
            this.runIfCanContinuePlay(token, () => animationEnd?.());
        });

        for (let i = 0; i < num; i++) {
            const node = this.spawnBallNode();
            if (!node) {
                onOneDone();
                continue;
            }

            const finalPos = this.getBallPos(this.ballNodes.length);
            const localPos = this.ballRootNode.convertToNodeSpaceAR(worldPos);
            node.setPosition(localPos.x, localPos.y);
            node.scale = 1;

            SoundManager.Instance.PlaySound(SoundID.goHouse);
            cc.tween(node)
                .to(MATCH_PAIRS_PUT_BALL_MOVE_DURATION, {
                    position: new cc.Vec3(finalPos.x, finalPos.y),
                    scale: this.ballNodeScale,
                    angle: this.ballNodeAngle,
                })
                .call(() => {
                    if (!this.canContinuePlay(token)) {
                        this.disposeBallNode(node);
                        return;
                    }

                    this.playBallPutFinishEffect(node, () => {
                        if (!this.canContinuePlay(token)) {
                            this.disposeBallNode(node);
                            return;
                        }

                        this.matchPairsData.addCardPackCount(1);
                        onOneDone();
                    });
                })
                .start();
        }
    }

    private async playBallPutFinishEffect(parent: cc.Node, animationEnd: () => void) {
        if (!parent || !cc.isValid(parent)) {
            animationEnd?.();
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(UIMatchPairsMainUICtrl.BallPutFinishEffectPath);
        if (!effectPrefab || !parent || !cc.isValid(parent)) {
            animationEnd?.();
            return;
        }

        const effectNode = cc.instantiate(effectPrefab);
        if (!effectNode) {
            animationEnd?.();
            return;
        }

        effectNode.parent = parent;
        effectNode.setPosition(0, 0);
        let isFinished = false;
        const finish = () => {
            if (isFinished) {
                return;
            }

            isFinished = true;
            if (cc.isValid(effectNode)) {
                effectNode.destroy();
            }
            animationEnd?.();
        };

        const playedState = this.playEffectNodeAnimation(effectNode, UIMatchPairsMainUICtrl.BallPutFinishEffectClip);
        this.resetEffectParticles(effectNode);

        const anim = effectNode.getComponent(cc.Animation);
        if (!anim || !playedState) {
            finish();
            return;
        }

        anim.once('finished', finish, this);
    }

    // 播放幸运色动画
    private getLuckyColorElementCtrls(data: number[]): UIMatchPairsElementNodeUICtrl[] {
        const ctrls: UIMatchPairsElementNodeUICtrl[] = [];
        for (let i = 0; i < data.length; i++) {
            const elementCtrl = this.elementCtrlMap.get(data[i]);
            if (elementCtrl && cc.isValid(elementCtrl.node)) {
                ctrls.push(elementCtrl);
            }
        }
        return ctrls;
    }

    private playLuckyColorScaleUpAnimations(
        ctrls: UIMatchPairsElementNodeUICtrl[],
        token: number,
        animationEnd: () => void,
    ) {
        const total = ctrls.length + (this.luckyElementCtrl && cc.isValid(this.luckyElementCtrl.node) ? 1 : 0);
        if (total <= 0) {
            animationEnd?.();
            return;
        }

        const onOneDone = this.createDoneCounter(total, () => {
            this.runIfCanContinuePlay(token, () => animationEnd?.());
        });

        for (let i = 0; i < ctrls.length; i++) {
            ctrls[i].playLuckyColorScaleUpAnimation(() => {
                this.runIfCanContinuePlay(token, onOneDone);
            });
        }

        if (this.luckyElementCtrl && cc.isValid(this.luckyElementCtrl.node)) {
            this.luckyElementCtrl.playScaleUpAnimation(() => {
                this.runIfCanContinuePlay(token, onOneDone);
            });
        }
    }

    private playLuckyColorRuleAnimations(
        ctrls: UIMatchPairsElementNodeUICtrl[],
        token: number,
        animationEnd: () => void,
    ) {
        if (ctrls.length <= 0) {
            animationEnd?.();
            return;
        }

        const onOneDone = this.createDoneCounter(ctrls.length, () => {
            this.runIfCanContinuePlay(token, () => animationEnd?.());
        });

        for (let i = 0; i < ctrls.length; i++) {
            const elementCtrl = ctrls[i];
            if (!elementCtrl || !cc.isValid(elementCtrl.node)) {
                this.runIfCanContinuePlay(token, onOneDone);
                continue;
            }

            const elementWorldPos = elementCtrl.node.convertToWorldSpaceAR(cc.v2(0, 0));
            const worldPos = cc.v2(elementWorldPos.x, elementWorldPos.y + MATCH_PAIRS_RULE_ANIMATION_Y_OFFSET);
            this.playEliminateRuleAnimation({
                id: RoleLotteryEliminateType.LuckyColor,
                getNum: 1,
                worldPos,
                token,
                animationEnd: () => {
                    this.runIfCanContinuePlay(token, onOneDone);
                },
            });
        }
    }

    private playLuckyColorScaleDownAnimations(
        ctrls: UIMatchPairsElementNodeUICtrl[],
        token: number,
        animationEnd: () => void,
    ) {
        const validCtrls = ctrls.filter(ctrl => ctrl && cc.isValid(ctrl.node));
        if (validCtrls.length <= 0) {
            animationEnd?.();
            return;
        }

        const onOneDone = this.createDoneCounter(validCtrls.length, () => {
            this.runIfCanContinuePlay(token, () => animationEnd?.());
        });

        for (let i = 0; i < validCtrls.length; i++) {
            validCtrls[i].playLuckyColorScaleDownAnimation(() => {
                this.runIfCanContinuePlay(token, onOneDone);
            }, LUCKY_COLOR_SCALE_DOWN_DURATION);
        }
    }

    private playLuckyColorBottomScaleDownAnimation(token: number, animationEnd?: () => void) {
        if (!this.luckyElementCtrl || !cc.isValid(this.luckyElementCtrl.node)) {
            animationEnd?.();
            return;
        }

        this.luckyElementCtrl.playScaleDownAnimation(LUCKY_COLOR_BOTTOM_SCALE_DOWN_DURATION, () => {
            this.runIfCanContinuePlay(token, () => animationEnd?.());
        });
    }

    private playLuckyColorScaleUpStage(
        ctrls: UIMatchPairsElementNodeUICtrl[],
        token: number,
        animationEnd: () => void,
    ) {
        this.playLuckyColorScaleUpAnimations(ctrls, token, () => {
            this.playLuckyColorRuleStage(ctrls, token, animationEnd);
        });
    }

    private playLuckyColorRuleStage(ctrls: UIMatchPairsElementNodeUICtrl[], token: number, animationEnd: () => void) {
        const validCtrls = ctrls.filter(ctrl => ctrl && cc.isValid(ctrl.node));
        if (validCtrls.length <= 0) {
            animationEnd?.();
            return;
        }

        const done = this.createDualStageDone(token, animationEnd);
        this.playLuckyColorRuleAnimations(validCtrls, token, () => {
            done.markRuleDone();
        });

        this.scheduleOnce(() => {
            if (!this.guardOrReturn(token)) {
                return;
            }
            this.playLuckyColorScaleDownStage(validCtrls, token, () => {
                done.markMainDone();
            });
        }, LUCKY_COLOR_SCALE_DOWN_DELAY);

        this.scheduleOnce(() => {
            if (!this.guardOrReturn(token)) {
                return;
            }
            this.playLuckyColorBottomScaleDownAnimation(token);
        }, LUCKY_COLOR_BOTTOM_SCALE_DOWN_DELAY);
    }

    private playLuckyColorScaleDownStage(
        ctrls: UIMatchPairsElementNodeUICtrl[],
        token: number,
        animationEnd: () => void,
    ) {
        this.playLuckyColorScaleDownAnimations(ctrls, token, () => {
            animationEnd?.();
        });
    }

    private playLuckyColorAnimation(data: number[], token: number, animationEnd: () => void) {
        if (!data?.length) {
            animationEnd?.();
            return;
        }

        if (!this.guardOrReturn(token)) {
            return;
        }

        const ctrls = this.getLuckyColorElementCtrls(data);
        this.playLuckyColorScaleUpStage(ctrls, token, animationEnd);
    }

    // 创建一个移除节点
    private createRemoveNode(id: number): cc.Node | null {
        const tbLotteryData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLotteryData(id);
        if (!tbLotteryData) {
            return null;
        }

        const node = cc.instantiate(this.elementPrefab);
        if (node) {
            node.scale = 1;
            node.parent = this.removeNode;
            // 后添加的层级在最上面
            node.zIndex = this.removeNodes.length + LayerZIndex.MatchPairsRemoveBase;
            this.removeNodes.push(node);

            const elementCtrl = node.addComponent(UIMatchPairsElementNodeUICtrl);
            if (elementCtrl) {
                elementCtrl.initData({ id });
            }
        }

        return node;
    }

    private buildRemoveAnimationData(
        positions: number[],
        map: Map<number, number>,
        removeNodeCount: number,
    ): Array<{ pos: number; startPos: cc.Vec2; finishPos: cc.Vec2; removeId: number }> | null {
        const data: Array<{ pos: number; startPos: cc.Vec2; finishPos: cc.Vec2; removeId: number }> = [];
        for (let i = 0; i < positions.length; i++) {
            const pos = positions[i];
            const worldPos = this.posMap.get(pos);
            if (!worldPos) {
                return null;
            }
            const localPos = this.removeRootNode.convertToNodeSpaceAR(worldPos);
            if (!localPos) {
                return null;
            }
            const finishPos = this.getRemovePos(removeNodeCount + i + 1);
            if (!finishPos) {
                return null;
            }
            const removeId = map.get(pos);
            if (removeId === null) {
                return null;
            }
            data.push({
                pos,
                startPos: new cc.Vec2(localPos.x, localPos.y),
                finishPos,
                removeId: removeId as number,
            });
        }
        return data;
    }

    /**
     *
     * @param remove 消除位置
     * @param map 消除位置对应的地图位置
     * @param getNum 获取数量
     * @param token 播放token
     * @param animationEnd 动画结束回调
     * @returns
     */
    private async playEliminatePairAnimation(options: PlayEliminateGroupAnimationOptions) {
        const { positions: remove, map, getNum, token, animationEnd } = options;
        if (remove.length !== 2) {
            animationEnd?.();
            return;
        }
        if (!this.guardOrReturn(token)) {
            return;
        }

        const removeData = this.buildRemoveAnimationData(remove, map, this.removeNodes.length);
        if (!removeData) {
            animationEnd?.();
            return;
        }

        // 中点
        const localPosA = removeData[0].startPos;
        const localPosB = removeData[1].startPos;
        const midPos = new cc.Vec2((localPosA.x + localPosB.x) * 0.5, (localPosA.y + localPosB.y) * 0.5);
        const midWorldPos = this.removeRootNode.convertToWorldSpaceAR(midPos);

        const dualDone = this.createDualStageDone(token, animationEnd);
        const pairItems: Array<{ elementCtrl: UIMatchPairsElementNodeUICtrl; finishPos: cc.Vec2; removeId: number }> =
            [];
        const playFinalAnimations = () => {
            const onOneDone = this.createDoneCounter(pairItems.length, () => {
                this.runIfCanContinuePlay(token, () => {
                    dualDone.markMainDone();
                });
            });

            for (const item of pairItems) {
                item.elementCtrl.playPairMoveToFinal(item.finishPos, this.removeNodeScale, () => {
                    this.runIfCanContinuePlay(token, () => {
                        this.matchPairsData.addEliminateElement(item.removeId);
                        onOneDone();
                    });
                });
            }
        };
        const finalStartDone = this.createDualStageDone(token, playFinalAnimations);

        const onMidDone = this.createDoneCounter(remove.length, () => {
            this.runIfCanContinuePlay(token, () => {
                this.playSanlianEffect(midWorldPos, () => {
                    this.runIfCanContinuePlay(token, finalStartDone.markMainDone);
                });
            });
        });

        const isSameColumn = removeData[0].pos % 3 === removeData[1].pos % 3;
        const minPos = Math.min(removeData[0].pos, removeData[1].pos);
        for (let i = 0; i < removeData.length; i++) {
            const { pos, startPos, finishPos, removeId } = removeData[i];
            const node = this.createRemoveNode(removeId);
            if (!node) {
                animationEnd?.();
                return;
            }
            node.position = new cc.Vec3(startPos.x, startPos.y, 0);

            this.showElement(pos, 0);

            const elementCtrl = node.getComponent(UIMatchPairsElementNodeUICtrl);
            if (!elementCtrl) {
                animationEnd?.();
                return;
            }

            pairItems.push({ elementCtrl, finishPos, removeId });

            let side: number;
            if (isSameColumn) {
                side = pos === minPos ? 1 : -1;
            } else {
                side = startPos.x > midPos.x ? -1 : 1;
            }

            const midLocalPos = new cc.Vec2(midPos.x + ELIM_PAIR_HORIZONTAL_OFFSET * side, midPos.y);
            elementCtrl.playPairMoveToMid(midLocalPos, () => {
                this.runIfCanContinuePlay(token, onMidDone);
            });
        }

        if (!this.guardOrReturn(token)) {
            return;
        }

        const worldPos = new cc.Vec2(midWorldPos.x, midWorldPos.y + MATCH_PAIRS_RULE_ANIMATION_Y_OFFSET);
        this.playEliminateRuleAnimation({
            id: RoleLotteryEliminateType.Pair,
            getNum,
            worldPos,
            token,
            animationEnd: () => {
                dualDone.markRuleDone();
            },
            onPutBallStart: () => {
                finalStartDone.markRuleDone();
            },
        });
    }

    /** 三消：多格同步同一拍缩放后消失 */
    private playEliminateThreeMatchAnimation(options: PlayEliminateGroupAnimationOptions) {
        const { positions, map, getNum, token, animationEnd } = options;
        if (positions.length !== 3) {
            animationEnd?.();
            return;
        }

        if (!this.guardOrReturn(token)) {
            return;
        }

        const dualDone = this.createDualStageDone(token, animationEnd);
        const total = positions.length;
        const threeMatchItems: Array<{
            elementCtrl: UIMatchPairsElementNodeUICtrl;
            finishPos: cc.Vec2;
            removeId: number;
        }> = [];
        const playFinalAnimations = () => {
            const onOneDone = this.createDoneCounter(threeMatchItems.length, () => {
                this.runIfCanContinuePlay(token, () => {
                    dualDone.markMainDone();
                });
            });

            for (const item of threeMatchItems) {
                item.elementCtrl.playThreeMatchMoveToFinal(item.finishPos, this.removeNodeScale, () => {
                    this.runIfCanContinuePlay(token, () => {
                        this.matchPairsData.addEliminateElement(item.removeId);
                        onOneDone();
                    });
                });
            }
        };
        const finalStartDone = this.createDualStageDone(token, playFinalAnimations);

        const removeData = this.buildRemoveAnimationData(positions, map, this.removeNodes.length);
        if (!removeData) {
            animationEnd?.();
            return;
        }

        const centerPos = this.posMap.get(4);
        if (!centerPos) {
            animationEnd?.();
            return;
        }
        const centerOffset = 50;
        const effectPos = new cc.Vec2(centerPos.x, centerPos.y);

        const onMidDone = this.createDoneCounter(total, () => {
            this.runIfCanContinuePlay(token, () => {
                this.playSanlianEffect(effectPos, () => {
                    this.runIfCanContinuePlay(token, finalStartDone.markMainDone);
                });
            });
        });

        for (let i = 0; i < total; i++) {
            const { pos, startPos, finishPos, removeId } = removeData[i];

            const node = this.createRemoveNode(removeId);
            if (!node) {
                animationEnd?.();
                return;
            }

            this.showElement(pos, 0);

            node.position = new cc.Vec3(startPos.x, startPos.y, 0);

            const elementCtrl = node.getComponent(UIMatchPairsElementNodeUICtrl);
            if (!elementCtrl) {
                animationEnd?.();
                return;
            }

            const midPos = this.removeNode.convertToNodeSpaceAR(centerPos);
            if (i === 0) {
                midPos.x -= centerOffset;
            } else if (i === 1) {
                midPos.x += centerOffset;
            }

            threeMatchItems.push({ elementCtrl, finishPos, removeId });
            elementCtrl.playThreeMatchMoveToMid(midPos, () => {
                this.runIfCanContinuePlay(token, onMidDone);
            });
        }

        if (!this.guardOrReturn(token)) {
            return;
        }

        const worldPos = new cc.Vec2(centerPos.x, centerPos.y + MATCH_PAIRS_RULE_ANIMATION_Y_OFFSET);
        this.playEliminateRuleAnimation({
            id: RoleLotteryEliminateType.ThreeMatch,
            getNum,
            worldPos,
            token,
            animationEnd: () => {
                dualDone.markRuleDone();
            },
            onPutBallStart: () => {
                finalStartDone.markRuleDone();
            },
        });
    }

    /** 全家福：多格按序错开起播，再统一收尾 */
    private playEliminateFamilyAnimation(options: PlayEliminateGroupAnimationOptions) {
        const { positions, map, getNum, token, animationEnd } = options;
        if (positions.length !== 9) {
            animationEnd?.();
            return;
        }

        if (!this.guardOrReturn(token)) {
            return;
        }

        const dualDone = this.createDualStageDone(token, animationEnd);
        const total = positions.length;
        const onOneDone = this.createDoneCounter(total, () => {
            this.runIfCanContinuePlay(token, () => {
                dualDone.markMainDone();
            });
        });

        const removeData = this.buildRemoveAnimationData(positions, map, this.removeNodes.length);
        if (!removeData) {
            dualDone.markMainDone();
            return;
        }

        for (let i = 0; i < total; i++) {
            const { pos, startPos, finishPos, removeId } = removeData[i];

            const node = this.createRemoveNode(removeId);
            if (!node) {
                onOneDone();
                continue;
            }

            this.showElement(pos, 0);

            node.position = new cc.Vec3(startPos.x, startPos.y, 0);

            const elementCtrl = node.getComponent(UIMatchPairsElementNodeUICtrl);
            if (!elementCtrl) {
                animationEnd?.();
                return;
            }

            elementCtrl.playFamilyAnimation(finishPos, this.removeNodeScale, () => {
                this.runIfCanContinuePlay(token, () => {
                    this.matchPairsData.addEliminateElement(removeId);
                    onOneDone();
                });
            });
        }

        const boardCenterWorldPos = this.boardCenterWorldPos ?? this.posMap.get(4) ?? null;
        if (!boardCenterWorldPos) {
            dualDone.markRuleDone();
            return;
        }

        this.playEliminateRuleAnimation({
            id: RoleLotteryEliminateType.Family,
            getNum,
            worldPos: boardCenterWorldPos,
            token,
            animationEnd: () => {
                dualDone.markRuleDone();
            },
        });
    }

    private playClearAnimation(getNum: number, token: number, animationEnd: () => void) {
        if (getNum <= 0) {
            animationEnd?.();
            return;
        }

        if (!this.guardOrReturn(token)) {
            return;
        }

        const dualDone = this.createDualStageDone(token, animationEnd);
        dualDone.markMainDone();

        const boardCenterWorldPos = this.boardCenterWorldPos ?? this.posMap.get(4) ?? null;
        if (!boardCenterWorldPos) {
            dualDone.markRuleDone();
            return;
        }

        this.playEliminateRuleAnimation({
            id: RoleLotteryEliminateType.Clear,
            getNum,
            worldPos: boardCenterWorldPos,
            token,
            animationEnd: () => {
                dualDone.markRuleDone();
            },
        });
    }

    /** 按服务端顺序串行播放多段消除（三消 / 对子 / 全家福动效不同） */
    private getEliminateNextDelay(removeType: number): number {
        switch (removeType) {
            case RoleLotteryEliminateType.Pair:
                return MATCH_PAIRS_ELIM_PAIR_NEXT_DELAY;
            case RoleLotteryEliminateType.ThreeMatch:
                return MATCH_PAIRS_ELIM_THREE_MATCH_NEXT_DELAY;
            case RoleLotteryEliminateType.Family:
                return MATCH_PAIRS_ELIM_FAMILY_NEXT_DELAY;
            default:
                return MATCH_PAIRS_ELIM_DEFAULT_NEXT_DELAY;
        }
    }

    private playEliminateAnimation(options: PlayEliminateAnimationOptions) {
        const { data, map, token, animationEnd } = options;
        if (!data?.length) {
            animationEnd?.();
            return;
        }

        const handlers: Partial<Record<number, (item: roleLotteryRemoveData, done: () => void) => void>> = {
            [RoleLotteryEliminateType.ThreeMatch]: (item, done) => {
                this.playEliminateThreeMatchAnimation({
                    positions: item.remove,
                    map,
                    getNum: item.number,
                    token,
                    animationEnd: done,
                });
            },
            [RoleLotteryEliminateType.Pair]: (item, done) => {
                this.playEliminatePairAnimation({
                    positions: item.remove,
                    map,
                    getNum: item.number,
                    token,
                    animationEnd: done,
                });
            },
            [RoleLotteryEliminateType.Family]: (item, done) => {
                this.playEliminateFamilyAnimation({
                    positions: item.remove,
                    map,
                    getNum: item.number,
                    token,
                    animationEnd: done,
                });
            },
        };

        const playableItems = data.filter(item => {
            return !!item?.remove?.length && !!handlers[item.remove_type];
        });
        if (playableItems.length <= 0) {
            animationEnd?.();
            return;
        }

        const onOneDone = this.createDoneCounter(playableItems.length, () => {
            this.runIfCanContinuePlay(token, () => animationEnd?.());
        });

        let delay = 0;
        for (let i = 0; i < playableItems.length; i++) {
            const item = playableItems[i];
            const handler = handlers[item.remove_type];
            const currentDelay = delay;

            this.scheduleOnce(() => {
                if (!this.guardOrReturn(token)) {
                    return;
                }
                if (!handler) {
                    onOneDone();
                    return;
                }
                handler(item, onOneDone);
            }, currentDelay);

            delay += this.getEliminateNextDelay(item.remove_type);
        }
    }

    private getRoundStepByPlaybackKind(kind: MatchPairsPlaybackStep['kind']): string {
        return PLAYBACK_KIND_TO_ROUND_STEP[kind];
    }

    private executePlaybackStep(step: MatchPairsPlaybackStep, token: number, stepDone: () => void) {
        const handlers: Record<MatchPairsPlaybackStep['kind'], () => void> = {
            'buyBall': () => {
                const s = step as Extract<MatchPairsPlaybackStep, { kind: 'buyBall' }>;
                this.playBuyBallAnimation({
                    num: s.num,
                    worldPos: this.boardCenterWorldPos,
                    token,
                    animationEnd: stepDone,
                });
            },
            'putBall': () => {
                const s = step as Extract<MatchPairsPlaybackStep, { kind: 'putBall' }>;
                this.playTakeBallAnimation({ newPut: s.newPut, map: s.mapAfter, token, animationEnd: stepDone });
            },
            'luckyColor': () => {
                const s = step as Extract<MatchPairsPlaybackStep, { kind: 'luckyColor' }>;
                this.playLuckyColorAnimation(s.positions, token, stepDone);
            },
            'eliminate': () => {
                const s = step as Extract<MatchPairsPlaybackStep, { kind: 'eliminate' }>;
                this.playEliminateAnimation({ data: s.removes, map: s.mapAfter, token, animationEnd: stepDone });
            },
            'clear': () => {
                const s = step as Extract<MatchPairsPlaybackStep, { kind: 'clear' }>;
                this.playClearAnimation(s.number, token, stepDone);
            },
        };
        handlers[step.kind]();
    }

    /** 执行一步回放（当前为即时刷新；动画在后续接入 tween/特效） */
    private applyPlaybackStep(step: MatchPairsPlaybackStep, token: number, stepDone: () => void) {
        if (!this.guardOrReturn(token)) {
            return;
        }

        this.roundStep = this.getRoundStepByPlaybackKind(step.kind);
        this.executePlaybackStep(step, token, stepDone);
    }

    private runRoundPlaybackSteps(token: number, steps: MatchPairsPlaybackStep[], onRoundDone: () => void) {
        const run = (index: number) => {
            if (!this.guardOrReturn(token)) {
                return;
            }
            if (index >= steps.length) {
                this.roundStep = MatchPairsRoundStep.None;
                onRoundDone?.();
                return;
            }
            this.applyPlaybackStep(steps[index], token, () => run(index + 1));
        };
        run(0);
    }

    // 播放买球动画
    private playBuyBallAnimation(options: PlayBuyBallAnimationOptions) {
        const { num, worldPos, token, animationEnd } = options;
        if (!this.guardOrReturn(token)) {
            return;
        }

        if (num <= 0) {
            animationEnd?.();
            return;
        }

        const onOneDone = this.createDoneCounter(num, () => {
            this.runIfCanContinuePlay(token, () => animationEnd?.());
        });

        const localPos = this.ballRootNode.convertToNodeSpaceAR(worldPos);

        for (let i = 0; i < num; i++) {
            const node = this.spawnBallNode();
            if (!node) {
                onOneDone();
                continue;
            }

            const finalPos = node.getPosition();
            node.setPosition(localPos.x, localPos.y);
            node.scale = 1;

            cc.tween(node)
                .to(0.2, { position: new cc.Vec3(finalPos.x, finalPos.y), scale: this.ballNodeScale })
                .call(() => {
                    if (!this.canContinuePlay(token)) {
                        this.disposeBallNode(node);
                        return;
                    }

                    this.matchPairsData.addCardPackCount(1);
                    onOneDone();
                })
                .start();
        }
    }

    /** 驱动一轮回放（步骤由 MatchPairsReplayLogic 生成） */
    private playRoundAnimation(round: number, token: number, animationEnd: () => void) {
        if (!this.guardOrReturn(token)) {
            return;
        }

        const steps = this.matchPairsData.getRoundPlaybackSteps(round);
        if (!steps?.length) {
            animationEnd?.();
            return;
        }

        this.runRoundPlaybackSteps(token, steps, () => {
            animationEnd?.();
        });
    }

    private handleNoNextRoundAfterPlayback(token: number): void {
        if (!this.guardOrReturn(token) || this.roundEndTipToken !== null) {
            return;
        }

        this.roundEndTipToken = token;
        this.hideRewardBubble();
        this.emitUI(UIControllerName.UIController_uiCommonTip, {
            text: TipText.matchPairsNoSettleAlpaca,
            duration: 1,
            closeCallBack: UIEventName.UIMatchPairs_roundEndTipClosed,
            closeCallBackData: { token, owner: this.node },
            dismissEvent: UIEventName.UIMatchPairs_cancelRoundEndTip,
        });
    }

    private cancelRoundEndTip(): void {
        if (this.roundEndTipToken === null) {
            return;
        }
        this.roundEndTipToken = null;
        this.emitUI(UIEventName.UIMatchPairs_cancelRoundEndTip);
    }

    private onRoundEndTipClosed(data: { token: number; owner: cc.Node }): void {
        if (
            data.owner !== this.node ||
            this.roundEndTipToken !== data.token ||
            this.isClosing ||
            !this.guardOrReturn(data.token)
        ) {
            return;
        }
        this.roundEndTipToken = null;
        if (this.matchPairsData.getEndRemainSeconds() <= 0) {
            return;
        }

        if (this.matchPairsData.isCanBuy()) {
            this.emitUI(UIControllerName.UIController_UIMatchPairsBuy);
            return;
        }
        if (this.matchPairsData.isSweep) {
            this.isContinueRequesting = true;
            this.matchPairsData.requestRoleLotteryCost(RoleLotteryCostType.End);
            return;
        }
        this.gameOver();
    }

    private async handleRoundPlaybackFinished(token: number) {
        const nextRound = this.matchPairsData.getNextRound();
        if (!this.matchPairsData.hasRoundData(nextRound)) {
            this.handleNoNextRoundAfterPlayback(token);
            return;
        }

        // this.showNode(this.continueBtn, true);
        await this.playContinueBtnShowAnimation();

        if (!this.guardOrReturn(token)) {
            return;
        }

        this.setContinueBtnEnabled(true);
        await this.tryShowFirstRoundContinueGuide();
    }

    // 播放轮次动画结束
    private playRoundAnimationEnd(token: number) {
        if (!this.guardOrReturn(token)) {
            return;
        }

        this.handleRoundPlaybackFinished(token);
    }

    // 显示一个元素
    private showElement(pos: number, id: number) {
        let elementCtrl = this.elementCtrlMap.get(pos);
        if (!elementCtrl) {
            return;
        }

        // 查找配置表
        const tbLotteryData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLotteryData(id);
        if (!tbLotteryData) {
            elementCtrl.node.active = false;
            return;
        }

        elementCtrl.node.active = true;
        elementCtrl.showIcon(id);
        elementCtrl.hideLight();
    }

    private playShowElementScaleAnimation(pos: number, id: number) {
        this.showElement(pos, id);

        const elementCtrl = this.elementCtrlMap.get(pos);
        if (!elementCtrl) {
            return;
        }

        elementCtrl.playOpenAnimation();
    }

    private gameOver() {
        if (this.isSettlementRewardPlaying) {
            return;
        }

        this.beginSettlementRewardFlow();
        this.stopCurrentPlayFlow();
        this.playState = MatchPairsPlayState.Ended;
        const eliminateElements = this.getGameOverEliminateElements();

        if (this.matchPairsData.isSweep) {
            this.showResultUI(eliminateElements);
            return;
        }

        // 显示结算界面
        this.playBoardElementsFlyToLeftBottom(() => {
            this.showResultUI(eliminateElements);
        });
    }

    private playBoardElementsFlyToLeftBottom(animationEnd: () => void) {
        const maxRound = this.matchPairsData.getMaxRound();
        const maxRoundData = this.matchPairsData.getRoundData(maxRound);
        if (!maxRoundData?.map?.length) {
            animationEnd?.();
            return;
        }

        const flyItems = maxRoundData.map.filter(item => {
            if (!item || item.color_item === 0) {
                return false;
            }
            return this.elementCtrlMap.get(item.position)?.node.active === true;
        });
        if (flyItems.length <= 0) {
            animationEnd?.();
            return;
        }

        this.showNode(this.removeRootNode, true);
        const baseRemoveNodeCount = this.removeNodes.length;
        const onOneDone = this.createDoneCounter(flyItems.length, () => {
            animationEnd?.();
        });

        for (let i = 0; i < flyItems.length; i++) {
            const item = flyItems[i];
            const worldPos = this.posMap.get(item.position);
            const finishPos = this.getRemovePos(baseRemoveNodeCount + i + 1);
            if (!worldPos || !finishPos) {
                onOneDone();
                continue;
            }

            const node = this.createRemoveNode(item.color_item);
            if (!node) {
                onOneDone();
                continue;
            }

            const startPos = this.removeRootNode.convertToNodeSpaceAR(worldPos);
            node.opacity = 255;
            node.scale = 1;
            node.position = cc.v3(startPos.x, startPos.y, 0);
            this.showElement(item.position, 0);

            cc.Tween.stopAllByTarget(node);
            cc.tween(node)
                .delay(i * MATCH_PAIRS_GAME_OVER_FLY_STAGGER)
                .to(MATCH_PAIRS_GAME_OVER_FLY_SCALE_DURATION, { scale: 1.18 }, { easing: 'quadOut' })
                .to(
                    MATCH_PAIRS_GAME_OVER_FLY_MOVE_DURATION,
                    {
                        position: cc.v3(finishPos.x, finishPos.y, 0),
                        scale: this.removeNodeScale,
                    },
                    { easing: 'sineInOut' },
                )
                .call(() => {
                    this.matchPairsData.addEliminateElement(item.color_item);
                    const elementCtrl = node.getComponent(UIMatchPairsElementNodeUICtrl);
                    if (elementCtrl) {
                        elementCtrl.hideLight();
                    }
                    onOneDone();
                })
                .start();
        }
    }

    private onPlayGameOverAnimation() {
        this.playGameOverAnimation(this.playGameOverAnimationEnd.bind(this));
    }

    // 播放游戏结束动画结束
    private playGameOverAnimationEnd() {
        this.settlementBoxAnimationFinished = true;
        this.tryFinishSettlementRewardAnimations();
    }

    private playGameOverAnimation(endAnimation: () => void) {
        // 判断是否要播放宝箱动画
        const rewardBoxIds = this.matchPairsData.rewardBoxIds;
        if (rewardBoxIds && rewardBoxIds.length > 0) {
            const animationTasks: Promise<void>[] = [];
            for (let i = 0; i < rewardBoxIds.length; i++) {
                const id = rewardBoxIds[i];
                const boxNodeCtrl = this.boxNodeCtrls.get(id);
                if (boxNodeCtrl) {
                    animationTasks.push(boxNodeCtrl.playOpenAnimation());
                }
            }

            if (animationTasks.length > 0) {
                Promise.all(animationTasks).then(() => {
                    endAnimation?.();
                });
                return;
            }

            endAnimation?.();
        } else {
            endAnimation?.();
        }
    }

    // 清理界面
    private gameOverClear() {
        this.clearBallNodes();

        // 清空棋盘
        this.clearMap();

        // 清空数据
        this.matchPairsData.clearData();

        // 清除移除元素
        this.clearRemoveElements();

        this.applyMainBattleVisibility({
            continueBtn: false,
            startBtn: true,
            resNode: false,
            removeRootNode: false,
            ballRootNode: false,
            luckyNode: false,
            boxSprite: true,
        });
    }

    private clearMap() {
        for (let i = 0; i < 9; i++) {
            this.showElement(i, 0);
        }
    }

    // 动画相关

    // 播放幸运色入场动画
    private playLuckyColorEnterAnimation(id: number, animationEnd: () => void) {
        // 显示幸运色
        this.showNode(this.luckyNode, true);

        // 显示幸运色图片
        this.showLuckyColor(id);

        this.playLuckyNodeScaleAnimation();
        this.playLuckyColorArriveEffect(animationEnd);
    }

    private playLuckyNodeScaleAnimation() {
        cc.Tween.stopAllByTarget(this.luckyNode);
        this.luckyNode.scale = 1;
        cc.tween(this.luckyNode)
            .to(0.12, { scale: 1.2 }, { easing: 'quadOut' })
            .to(0.08, { scale: 0.9 }, { easing: 'quadInOut' })
            .to(0.1, { scale: 1 }, { easing: 'backOut' })
            .start();
    }

    private playLuckyColorArriveEffect(animationEnd: () => void) {
        const effectNode = this.luckyArriveEffectNode;
        if (!effectNode || !cc.isValid(effectNode)) {
            animationEnd?.();
            return;
        }

        DataManager.getInstance().playVibrateShort(HapticStyle.Light);
        SoundManager.Instance.PlaySound(SoundID.matchLuckyShort);
        this.playReusableEffectNode(effectNode, UIMatchPairsMainUICtrl.LuckyArriveEffectClip, animationEnd);
    }

    private playReusableEffectNode(effectNode: cc.Node, clipName: string, animationEnd: () => void) {
        const finish = () => {
            if (!cc.isValid(effectNode)) {
                return;
            }

            this.hideReusableEffectNode(effectNode);
            animationEnd?.();
        };

        effectNode.active = true;
        const playedState = this.playEffectNodeAnimation(effectNode, clipName);
        this.resetEffectParticles(effectNode);

        const anim = effectNode.getComponent(cc.Animation);
        if (!anim || !playedState) {
            finish();
            return;
        }

        anim.once('finished', finish, this);
    }

    private playSanlianEffect(midWorldPos: cc.Vec2, animationEnd: () => void) {
        if (GameBoardEffect.isEffectDisabled()) {
            animationEnd?.();
            return;
        }

        if (!this.sanlianPrefab || !this.removeRootNode || !cc.isValid(this.removeRootNode)) {
            animationEnd?.();
            return;
        }

        const effectNode = cc.instantiate(this.sanlianPrefab);
        if (!effectNode) {
            animationEnd?.();
            return;
        }

        const finish = () => {
            if (cc.isValid(effectNode)) {
                effectNode.destroy();
            }
            animationEnd?.();
        };

        effectNode.parent = this.removeEffectNode;
        const localPos = this.removeEffectNode.convertToNodeSpaceAR(midWorldPos);
        effectNode.position = cc.v3(localPos.x, localPos.y, 0);

        const playedState = this.playEffectNodeAnimation(effectNode, ArtPath['FX_yangtuo3_3lian'].clip);
        if (playedState) {
            DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
            SoundManager.Instance.PlaySound(SoundID.matchPairShort);
        }
        this.resetEffectParticles(effectNode);

        const anim = effectNode.getComponent(cc.Animation);
        if (!anim || !playedState) {
            finish();
            return;
        }

        anim.once('finished', finish, this);
    }

    private playEffectNodeAnimation(node: cc.Node, clipName = '') {
        const anim = node.getComponent(cc.Animation);
        if (!anim) {
            return undefined;
        }

        anim.stop();
        if (clipName && anim.getAnimationState(clipName)) {
            return anim.play(clipName);
        }

        return undefined;
    }

    private resetEffectParticles(node: cc.Node) {
        node.getComponentsInChildren(cc.ParticleSystem).forEach(ps => {
            ps.stopSystem();
            ps.resetSystem();
        });
    }

    private hideReusableEffectNode(node: cc.Node) {
        const anim = node.getComponent(cc.Animation);
        if (anim) {
            anim.stop();
        }
        node.getComponentsInChildren(cc.ParticleSystem).forEach(ps => ps.stopSystem());
        node.active = false;
    }

    // 播放幸运色动画

    // 创建消除规则节点
    private createEliminateRuleNode(id: number, worldPos: cc.Vec2): cc.Node | null {
        const tbLotteryRuleData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLotteryRuleData(id);
        if (!tbLotteryRuleData) {
            return null;
        }

        const node = cc.instantiate(this.ruleNodePrefab);
        if (node) {
            node.parent = this.ruleRootNode;
            const ctrl = node.addComponent(UIMatchPairsRuleNodeUICtrl);
            if (ctrl) {
                ctrl.initData({ id });
            }
            const localPos = this.ruleRootNode.convertToNodeSpaceAR(worldPos);
            node.setPosition(localPos.x, localPos.y);
        }
        return node;
    }

    private disposeEliminateRuleNode(node: cc.Node) {
        if (!node) {
            return;
        }
        node.destroy();
    }

    // 创建补球节点
    private createBallNode(): cc.Node {
        const ball = cc.instantiate(this.ball);
        ball.active = true;
        ball.scale = this.ballNodeScale;
        ball.angle = this.ballNodeAngle;
        return ball;
    }

    // 回收卡包节点
    private disposeBallNode(node: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        const index = this.ballNodes.indexOf(node);
        if (index >= 0) {
            this.ballNodes.splice(index, 1);
        }
        cc.Tween.stopAllByTarget(node);
        node.active = false;
        node.destroy();
    }

    private clearBallNodes(): void {
        if (!this.ballNode || !cc.isValid(this.ballNode)) {
            this.ballNodes = [];
            return;
        }

        const nodes = this.ballNode.children.slice();
        for (const node of nodes) {
            this.disposeBallNode(node);
        }
        this.ballNodes = [];
    }

    // 播放消除规则动画
    private playEliminateRuleAnimation(options: PlayEliminateRuleAnimationOptions) {
        const { id, getNum, worldPos, token, animationEnd, onPutBallStart } = options;
        if (!this.guardOrReturn(token)) {
            return;
        }

        // 查找配置表
        const tbLotteryRuleData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLotteryRuleData(id);
        if (!tbLotteryRuleData) {
            onPutBallStart?.();
            animationEnd();
            return;
        }

        // 创建节点
        const node = this.createEliminateRuleNode(id, worldPos);
        if (!node) {
            onPutBallStart?.();
            animationEnd();
            return;
        }

        const ruleNodeCtrl = node.getComponent(UIMatchPairsRuleNodeUICtrl);
        if (!ruleNodeCtrl) {
            onPutBallStart?.();
            animationEnd();
            return;
        }

        ruleNodeCtrl.playEnterAnimation(() => {
            this.disposeEliminateRuleNode(node);
            if (!this.guardOrReturn(token)) {
                return;
            }

            onPutBallStart?.();
            this.playPutBallAnimation({
                worldPos,
                num: getNum,
                token,
                animationEnd: () => {
                    animationEnd();
                },
            });
        });
    }

    // 设置继续按钮启用
    private setContinueBtnEnabled(isEnabled: boolean) {
        const btn = this.continueBtn.getComponent(cc.Button);
        if (!btn) {
            return;
        }

        btn.enabled = isEnabled;
    }

    private async tryShowFirstRoundContinueGuide(): Promise<void> {
        // 当前轮次零基，0 表示第一轮
        // if (this.matchPairsData.round !== 0) {
        //     return;
        // }

        if (
            this.isDestroyed ||
            this.isClosing ||
            !cc.isValid(this.node, true) ||
            this.matchPairsData.isSweep ||
            this.matchPairsData.getEndRemainSeconds() <= 0 ||
            !this.continueBtn?.activeInHierarchy
        ) {
            return;
        }

        await this.guideHost.tryPrepareGuide({
            id: GuideType.MatchPairs2,
            subId: 1,
            showImmediately: true,
        });
    }

    // 播放继续按钮显示动画
    private async playContinueBtnShowAnimation() {
        this.setContinueBtnEnabled(false);
        await UIAnimationUtil.playFadeScaleAnimationAsync({
            node: this.continueBtn,
            initialScale: 0,
            steps: [
                {
                    scale: 1.2,
                    duration: 0.1,
                },
                {
                    scale: 1,
                    duration: 0.1,
                },
            ],
            delay: 0,
            startOpacity: 0,
            endOpacity: 255,
        });
    }

    // 播放继续按钮隐藏动画
    private playContinueBtnHideAnimation() {
        this.setContinueBtnEnabled(false);
        UIAnimationUtil.playFadeOutAnimation({
            node: this.continueBtn,
            duration: 0.1,
            startOpacity: 255,
            endOpacity: 0,
        });
    }

    private playBoxSpriteShowAnimation() {
        UIAnimationUtil.playFadeScaleAnimation({
            node: this.boxSprite,
            initialScale: 0,
            steps: [
                {
                    scale: 1.2,
                    duration: 0.1,
                },
                {
                    scale: 1,
                    duration: 0.1,
                },
            ],
            delay: 0.1,
            startOpacity: 0,
            endOpacity: 255,
        });
    }

    public _playBoxSpriteHideAnimation() {
        UIAnimationUtil.playFadeOutAnimation({
            node: this.boxSprite,
            duration: 0.1,
            startOpacity: 255,
            endOpacity: 0,
        });
    }

    onDestroy(): void {
        this.setOpeningLoading(false);
        this.sweepToggle?.node?.off('toggle', this.onSweepToggleChanged, this);
        this.restoreHostView();
        super.onDestroy();

        this.isDestroyed = true;
        this.stopCurrentPlayFlow(true);
        this.isContinueRequesting = false;
        this.clearBallNodes();
        this.isSettlementRewardPlaying = false;
        if (this.touchNode && cc.isValid(this.touchNode)) {
            const blockInput = this.touchNode.getComponent(cc.BlockInputEvents);
            if (blockInput) {
                blockInput.enabled = false;
            }
        }

        if (this.luckyArriveEffectNode && cc.isValid(this.luckyArriveEffectNode)) {
            this.luckyArriveEffectNode.destroy();
        }
        this.luckyArriveEffectNode = undefined;
        if (this.ballOpenEffectNode && cc.isValid(this.ballOpenEffectNode)) {
            this.ballOpenEffectNode.destroy();
        }
        this.ballOpenEffectNode = undefined;

        if (this.activityDeadline > 0) {
            TimeoutManager.getInstance().clearTimer(this.activityDeadline);
            this.activityDeadline = 0;
        }
    }

    // update (dt) {}
}
