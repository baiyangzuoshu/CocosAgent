import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import UIEventQueue from '../../../FrameWork/ui/UIEventQueue';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import { util } from '../../../FrameWork/Utils/util';
import { UIName } from '../../Config/UIName';
import { UIEventName, UIControllerName } from '../../Config/UIEventName';
import DataManager from '../../Manager/DataManager';
import type GameDataModel from '../../DataModel/GameDataModel';
import type { IJsonService } from '../../Service/JsonService';
import NetConfig from '../../Config/NetConfig';
import {
    type CommonRewardFlyItemArrivedData,
    type daily_reward,
    type ErrorResponse,
    type task,
    type taskConf,
    type taskResponse,
} from '../../Config/types';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import GameBoardEffect from '../../Game/GameBoardEffect';
import type { TBDailyReward } from '../../Config/JsonTypes';
import UIUtil from '../Util/UIUtil';
import UITapDismiss from '../Util/UITapDismiss';

type TaskRewardNode = cc.Node & {
    __taskRewardItemId?: number;
    __taskDetailOriginScaleX?: number;
    __taskDetailOriginScaleY?: number;
};
type PlayTaskRewardItemFlyOptions = {
    iconCopy: cc.Node | undefined;
    itemId: number;
    itemNum: number;
    onCreated: () => void;
    onFinished: () => void;
};
type SetTaskIconAfterAtlasLoadedOptions = {
    bgNode: cc.Node;
    iconName: string;
    refreshToken: number;
    atlasReady: Promise<cc.SpriteAtlas | undefined>;
};
type EffectiveTaskEntry = {
    taskData: task;
    taskConfig: taskConf;
};
type WeekInfoRefreshOptions = {
    day: number;
    forceRefresh: boolean;
    playEnterAction: boolean;
};
type PlayTaskRewardFlyCopiesOptions = {
    copies: { pointCopy?: cc.Node; iconCopy?: cc.Node } | undefined;
    httpData: taskConf;
    onCreated: () => void;
    onFinished: () => void;
};
type PlayTaskRewardPointFlyOptions = {
    pointCopy: cc.Node | undefined;
    httpData: taskConf;
    onCreated: () => void;
    onFinished: () => void;
};
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { NetRequestCode, NetRequestEvent } from '../../ServerProxy/NetRequestCode';
import { ArtPath } from '../../Config/ArtPath';
import { PlistConfig } from '../../Config/PlistConfig';
import {
    ServiceName,
    Items,
    ModelName,
    TaskUnlockOpenDateKey,
    SoundID,
    BundleName,
    HapticStyle,
} from '../../Config/Constant';

type TaskDetailTipName = 'tipDetail1' | 'tipDetail2' | 'tipDetail3';
type TaskDetailTipNode = cc.Node & {
    __taskDetailTipClosing?: boolean;
    __taskDetailTipEnterFinished?: boolean;
};
type TaskDetailTipAnimatedNode = cc.Node & { __taskDetailTipAuthoredPosition?: cc.Vec2 };

type TaskStarPresentation = {
    starCount: number;
    finalBoxReached: boolean;
    pending?: {
        targetCount: number;
        stage: 'preparing' | 'pointReward' | 'reward' | 'finalEffect' | 'finalReward';
        pointRewards: TBDailyReward[];
        hasStarReward: boolean;
        targets: { index: number; node: cc.Node; arrived: boolean }[];
        done: () => void;
    };
};

/** 空投详情弹窗：展示空投积分进度、倒计时，并在满足条件时领取空投奖励。 */
export default class UITaskDetailUICtrl extends UIComponent {
    private static readonly TaskPointLocalStorageKey = 'taskPoint';
    private static readonly LegacyTaskUnlockOpenDateKey = 'UITaskDetailUnlockOpenDate';
    private static readonly TaskPointEffectPath = ArtPath['FX_taskPoint'].path;
    private static readonly TaskPointArriveEffectPath = ArtPath['FX_xingguangzhakai'].path;
    private static readonly TaskStarArriveEffectPath = ArtPath['FX_xxsj_maozhua'].path;
    private static readonly TaskStarArriveEffectClip = ArtPath['FX_xxsj_maozhua'].clip;
    private static readonly TaskBoxRewardEffectPath = ArtPath['FX_mrrw_bx_2'].path;
    private static readonly TaskBoxRewardEffectClip = ArtPath['FX_mrrw_bx_2'].clip;
    private static readonly TaskFinalBoxRewardEffectPath = ArtPath['FX_mrrw4_bx'].path;
    private static readonly TaskFinalBoxRewardEffectClip = ArtPath['FX_mrrw4_bx'].clip;
    private static readonly TaskFinalBoxRewardEffectFallbackDuration = 2.5;
    private static readonly TaskRewardTopPath = 'top';
    private static readonly TaskRewardTopTargetInfos = [
        { path: 'top/itemNum', name: 'itemNum', itemId: Items.Power },
        { path: 'top/itemNum2', name: 'itemNum2', itemId: Items.Coin },
        { path: 'top/itemNum3', name: 'itemNum3', itemId: Items.Gem },
    ];
    private static readonly TaskRewardTopNumberRollDuration = 0.6;
    private static readonly WeekChooseStateOffsetY = -20;
    private static readonly EnterHeaderStartOffsetY = 150;
    private static readonly EnterBottomTargetY = -688;
    private static readonly EnterBottomMinStartOffsetY = 180;
    private static readonly EnterTaskItemInterval = 0.1;
    private static readonly EnterTaskItemDuration = 0.1;
    private static readonly TipPrefabPaths: Record<TaskDetailTipName, string> = {
        'tipDetail1': 'GUI/Game/UITaskDetailTip1',
        'tipDetail2': 'GUI/Game/UITaskDetailTip2',
        'tipDetail3': 'GUI/Game/UITaskDetailTip3',
    };
    private static readonly TipSourcePaths: Record<TaskDetailTipName, string> = {
        'tipDetail1': 'bottomBg/tip',
        'tipDetail2': 'bg/Sprite/mrrw_07/tip',
        'tipDetail3': 'bottomBg/big/tip',
    };
    /** 游戏运行数据，包含当前空投积分、空投档位等。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    private weekDay: number = 1;
    private itemPrefab!: cc.Node;
    private taskListBatchItems?: BatchItems2x;
    private tipDetail3ItemPrefab?: cc.Node;

    private lastClick = 0; //上一次点击的日子
    private displayTaskPoint?: number;
    private taskStarPresentation?: TaskStarPresentation;
    private taskPointTweenState?: { ratio: number };
    private taskListRefreshToken = 0;
    private taskItemEnterBatchToken?: number;
    private pendingTaskRewardIds = new Set<number>();
    private taskRewardClickNodes = new Map<number, cc.Node>();
    private taskDetailTipNodes: Partial<Record<TaskDetailTipName, cc.Node>> = {};
    private taskDetailTipLoading: Partial<Record<TaskDetailTipName, Promise<cc.Node | null>>> = {};
    private forceLockedWeekDay = 0;
    private unlockWeekDayAnimPlaying = false;
    private unlockWeekDayAnimToken = 0;
    private isEnterActionFinished = false;
    private isEnterActionPlaying = true;
    private isPreparingInitialTaskList = false;
    private taskDetailInitialized = false;
    private pendingTaskDataRefresh = false;
    protected onDestroy(): void {
        const effectRoot = this.getChildByUrl('effect');
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.off(cc.Node.EventType.CHILD_ADDED, this.refreshTaskEffectMask, this);
            effectRoot.off(cc.Node.EventType.CHILD_REMOVED, this.refreshTaskEffectMask, this);
        }
        this.taskListRefreshToken++;
        this.taskItemEnterBatchToken = undefined;
        this.unlockWeekDayAnimToken++;
        this.unlockWeekDayAnimPlaying = false;
        if (this.itemPrefab && cc.isValid(this.itemPrefab)) {
            this.itemPrefab.destroy();
        }
        if (this.tipDetail3ItemPrefab && cc.isValid(this.tipDetail3ItemPrefab)) {
            this.tipDetail3ItemPrefab.destroy();
        }
        if (this.taskPointTweenState) {
            cc.Tween.stopAllByTarget(this.taskPointTweenState);
            this.taskPointTweenState = undefined;
        }
        this.pendingTaskRewardIds.clear();
        this.taskStarPresentation = undefined;
        this.restoreAllTaskRewardButtons();
        super.onDestroy();
    }

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.initCommonTimeFx();
        const effectRoot = this.getChildByUrl('effect');
        if (effectRoot && cc.isValid(effectRoot)) {
            effectRoot.on(cc.Node.EventType.CHILD_ADDED, this.refreshTaskEffectMask, this);
            effectRoot.on(cc.Node.EventType.CHILD_REMOVED, this.refreshTaskEffectMask, this);
        }
        this.refreshTaskEffectMask();
        this.itemPrefab = this.getChildByUrl('bg/main/ScrollView/view/content/item');
        this.itemPrefab.active = false;
        this.itemPrefab.removeFromParent(false);
        this.initTaskListBatchItems(this.getChildByUrl('bg/main/ScrollView/view/content'));
        this.AddButtonListener('bg/Sprite/btn_close', this.onskipBtnClick, this);
        this.AddButtonListener('bg/Sprite/mrrw_07', this.onOpenTip.bind(this, 'tipDetail2'), this);
        this.AddButtonListener('bg/Sprite/mrrw_07/tip', this.onOpenTip.bind(this, 'tipDetail2'), this);
        this.AddButtonListener('bottomBg/tip', this.onOpenTip.bind(this, 'tipDetail1'), this);
        this.AddButtonListener('bottomBg/big', this.onOpenTip.bind(this, 'tipDetail3'), this);
        this.AddButtonListener('bottomBg/big/tip', this.onOpenTip.bind(this, 'tipDetail3'), this);
        this.addUIEventListener(UIEventName.UIGame_taskTime, this._taskTime, this);
        this.addUIEventListener(UIEventName.UIGame_TaskrewardEnd, this._TaskrewardEnd, this);
        this.addUIEventListener(UIEventName.UICommonRewardFly_itemArrived, this.onTaskStarRewardArrived, this);
        this.addUIEventListener(UIEventName.UIGame_taskDataReady, this.onTaskDataReady, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);

        const weekText = this.getChildByUrl('weekText');
        weekText.children.forEach((v: cc.Node, i: number) => {
            v.on('click', this.onWeekDayClick.bind(this, i + 1), this);
        });
    }

    public isGuideTargetReady() {
        return this.isEnterActionFinished;
    }

    public getGuideTipRewardItemNode(itemId: number) {
        const tipNode = this.taskDetailTipNodes['tipDetail2'] as TaskDetailTipNode | undefined;
        const parentNode = tipNode && this.getTaskDetailTipContentNode('tipDetail2', tipNode)?.getChildByName('Node');
        if (
            tipNode?.__taskDetailTipEnterFinished !== true ||
            !tipNode ||
            !cc.isValid(tipNode) ||
            !tipNode.activeInHierarchy ||
            !parentNode
        ) {
            return undefined;
        }

        return parentNode.children.find(
            child => child.activeInHierarchy && Number((child as TaskRewardNode).__taskRewardItemId) === itemId,
        );
    }

    start() {
        this.clearLegacyTodayUnlockAnimDate();
        this.tryInitializeTaskDetail();
    }

    private onTaskDataReady() {
        if (!this.taskDetailInitialized) {
            this.tryInitializeTaskDetail();
            return;
        }
        this.refreshTaskDetailFromLatestResponse();
    }

    private refreshTaskDetailFromLatestResponse() {
        if (!cc.isValid(this.node, true) || !this.gameModel.taskPoint) {
            return;
        }
        if (this.isEnterActionPlaying || this.unlockWeekDayAnimPlaying) {
            this.pendingTaskDataRefresh = true;
            return;
        }

        this.pendingTaskDataRefresh = false;
        this.weekDay = this.gameModel.getTaskRewardDay();
        const unlockKey = this.gameModel.getTaskUnlockKey();
        const selectedDay = this.lastClick || this.weekDay;
        const shouldPlayUnlockAnim = selectedDay === this.weekDay && this.shouldPlayTodayUnlockAnim(unlockKey);
        this.forceLockedWeekDay = shouldPlayUnlockAnim ? this.weekDay : 0;
        this.updateWeekInfo({
            day: selectedDay,
            forceRefresh: true,
            playEnterAction: false,
        });
        this.taskPoint(false);
        if (shouldPlayUnlockAnim) {
            this.playTodayUnlockAnim(this.weekDay, unlockKey);
        }
    }

    private tryInitializeTaskDetail() {
        if (this.taskDetailInitialized || !this.gameModel.taskPoint) {
            return;
        }
        this.taskDetailInitialized = true;
        const remaining = Math.max(
            0,
            Math.ceil(this.gameModel.taskPoint['season'] - this.gameModel.playerManager.getCurrentServerTime()),
        );
        this.getChildByUrl('bg/time').getComponent(cc.Label).string = util.formatTimeZ(remaining, false);
        const weekDay = this.gameModel.getTaskRewardDay();
        const unlockKey = this.gameModel.getTaskUnlockKey();
        const shouldPlayUnlockAnim = this.shouldPlayTodayUnlockAnim(unlockKey);
        this.weekDay = weekDay;
        if (shouldPlayUnlockAnim) {
            this.forceLockedWeekDay = weekDay;
        }
        this.scheduleOnce(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            this.isPreparingInitialTaskList = true;
            try {
                this.weekInfo(weekDay);
            } finally {
                this.isPreparingInitialTaskList = false;
            }
            this.taskPoint(false);
            this.playTaskDetailEnterAction(() => {
                this.isEnterActionPlaying = false;
                this.isEnterActionFinished = true;
                const shouldRefresh = this.pendingTaskDataRefresh || unlockKey !== this.gameModel.getTaskUnlockKey();
                if (shouldRefresh) {
                    this.refreshTaskDetailFromLatestResponse();
                }
                this.playTaskPointProgress(this.gameModel.taskPoint['point']);
                if (shouldRefresh) {
                    return;
                }
                if (shouldPlayUnlockAnim) {
                    this.playTodayUnlockAnim(weekDay, unlockKey);
                    return;
                }
                this.playVisibleRewardBgAnimations();
            });
        }, 0);
    }

    private playTaskDetailEnterAction(onFinished: () => void) {
        const headerNodes = ['week', 'weekIcon', 'weekText', 'weekChooseText', 'redText']
            .map(path => this.getChildByUrl(path))
            .filter(node => !!node && cc.isValid(node));
        const bottomBg = this.getChildByUrl('bottomBg');
        const contentNode = this.getChildByUrl('bg/main/ScrollView/view/content');
        let pendingCount = 2 + headerNodes.length + (bottomBg && cc.isValid(bottomBg) ? 1 : 0);
        let finished = false;
        const finishOne = () => {
            pendingCount--;
            if (finished || pendingCount > 0) {
                return;
            }
            finished = true;
            onFinished();
        };

        this.playEnterAction(finishOne);

        headerNodes.forEach(node => {
            const targetY = node.y;
            cc.Tween.stopAllByTarget(node);
            node.y = targetY + UITaskDetailUICtrl.EnterHeaderStartOffsetY;
            cc.tween(node)
                .to(0.26, { y: targetY - 10 }, { easing: 'quadIn' })
                .to(0.09, { y: targetY + 4 }, { easing: 'sineOut' })
                .to(0.07, { y: targetY }, { easing: 'sineInOut' })
                .call(finishOne)
                .start();
        });

        if (bottomBg && cc.isValid(bottomBg)) {
            cc.Tween.stopAllByTarget(bottomBg);
            bottomBg.y = Math.min(
                bottomBg.y,
                UITaskDetailUICtrl.EnterBottomTargetY - UITaskDetailUICtrl.EnterBottomMinStartOffsetY,
            );
            cc.tween(bottomBg)
                .to(0.35, { y: UITaskDetailUICtrl.EnterBottomTargetY + 12 }, { easing: 'quadOut' })
                .to(0.08, { y: UITaskDetailUICtrl.EnterBottomTargetY - 4 }, { easing: 'sineInOut' })
                .to(0.07, { y: UITaskDetailUICtrl.EnterBottomTargetY }, { easing: 'sineOut' })
                .call(finishOne)
                .start();
        }

        this.playTaskItemEnterAction(contentNode, finishOne);
    }

    private playTaskItemEnterAction(contentNode?: cc.Node, onFinished?: () => void) {
        const refreshToken = this.taskListRefreshToken;
        const itemStates = contentNode
            ? contentNode.children
                  .filter(node => !!node && cc.isValid(node))
                  .map(node => ({
                      node,
                      x: node.x,
                      y: node.y,
                      scaleX: node.scaleX,
                      scaleY: node.scaleY,
                  }))
                  .sort((a, b) => b.y - a.y)
            : [];
        const layout = contentNode?.getComponent(cc.Layout);
        if (layout) {
            layout.enabled = false;
        }
        const batchItems = this.taskListBatchItems;
        const batchItemsValid = !!batchItems && cc.isValid(batchItems);
        const previousEnterOwnsBatch = batchItemsValid && this.taskItemEnterBatchToken !== undefined;
        const shouldControlBatchItems = batchItemsValid && (batchItems.enabled || previousEnterOwnsBatch);
        if (shouldControlBatchItems) {
            this.taskItemEnterBatchToken = refreshToken;
        }
        let enterFinished = false;
        const finishEnter = () => {
            if (enterFinished || !cc.isValid(this.node, true) || this.taskListRefreshToken !== refreshToken) {
                return;
            }
            enterFinished = true;
            if (shouldControlBatchItems && this.taskItemEnterBatchToken === refreshToken) {
                this.taskItemEnterBatchToken = undefined;
                this.setTaskListBatchEnabled(true);
            }
            onFinished?.();
        };
        if (itemStates.length === 0) {
            finishEnter();
            return;
        }

        if (GameBoardEffect.isEffectDisabled()) {
            itemStates.forEach(item => {
                cc.Tween.stopAllByTarget(item.node);
                item.node.active = true;
                item.node.opacity = 255;
            });
            finishEnter();
            return;
        }

        if (shouldControlBatchItems) {
            this.setTaskListBatchEnabled(false);
        }

        itemStates.forEach(item => {
            cc.Tween.stopAllByTarget(item.node);
            item.node.active = false;
            item.node.opacity = 0;
            item.node.setPosition(item.x, item.y);
            item.node.setScale(item.scaleX * 0.8, item.scaleY * 0.8);
        });

        let pendingCount = itemStates.length;
        const finishOne = () => {
            pendingCount--;
            if (pendingCount === 0) {
                finishEnter();
            }
        };
        itemStates.forEach((item, index) => {
            this.scheduleOnce(() => {
                if (this.taskListRefreshToken !== refreshToken) {
                    return;
                }
                if (!cc.isValid(this.node, true) || !cc.isValid(item.node, true)) {
                    finishOne();
                    return;
                }
                item.node.active = true;
                item.node.opacity = 255;
                item.node.setPosition(item.x, item.y);
                item.node.setScale(item.scaleX * 0.8, item.scaleY * 0.8);
                cc.tween(item.node)
                    .to(
                        UITaskDetailUICtrl.EnterTaskItemDuration,
                        { scaleX: item.scaleX, scaleY: item.scaleY },
                        { easing: 'sineOut' },
                    )
                    .call(finishOne)
                    .start();
            }, index * UITaskDetailUICtrl.EnterTaskItemInterval);
        });
    }

    private shouldPlayTodayUnlockAnim(unlockKey: string) {
        return localStorage.getItem(TaskUnlockOpenDateKey) !== unlockKey;
    }

    private saveTodayUnlockAnimDate(unlockKey: string) {
        localStorage.setItem(TaskUnlockOpenDateKey, unlockKey);
    }

    private clearLegacyTodayUnlockAnimDate() {
        localStorage.removeItem(UITaskDetailUICtrl.LegacyTaskUnlockOpenDateKey);
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/Sprite/common_icon_time'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 0.9);
        }
    }

    private onOpenTip(data: TaskDetailTipName) {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.showTipDetail(data);
    }

    private closeTaskDetailTips(exceptTipName?: TaskDetailTipName) {
        (Object.keys(UITaskDetailUICtrl.TipPrefabPaths) as TaskDetailTipName[]).forEach(tipName => {
            if (tipName === exceptTipName) {
                return;
            }
            const tipNode = this.taskDetailTipNodes[tipName] as TaskDetailTipNode | undefined;
            const actionNode = tipNode && this.getTaskDetailTipActionNode(tipName, tipNode);
            if (!tipNode || !cc.isValid(tipNode) || !tipNode.active || !actionNode || tipNode.__taskDetailTipClosing) {
                return;
            }
            tipNode.__taskDetailTipClosing = true;
            tipNode.__taskDetailTipEnterFinished = false;
            UIUtil.hideBubble(actionNode, () => {
                if (cc.isValid(tipNode)) {
                    tipNode.active = false;
                    tipNode.__taskDetailTipClosing = false;
                }
            });
        });
    }

    private getTaskDetailTipActionRootName(tipName: TaskDetailTipName): string {
        return `${tipName}ActionRoot`;
    }

    private getTaskDetailTipActionNode(tipName: TaskDetailTipName, tipNode: cc.Node): cc.Node | null {
        return tipNode.getChildByName(this.getTaskDetailTipActionRootName(tipName)) || tipNode.getChildByName(tipName);
    }

    private getTaskDetailTipContentNode(tipName: TaskDetailTipName, tipNode: cc.Node): cc.Node | null {
        const actionRoot = tipNode.getChildByName(this.getTaskDetailTipActionRootName(tipName));
        return actionRoot?.getChildByName(tipName) || tipNode.getChildByName(tipName);
    }

    private refreshTaskDetailTipActionRoot(tipName: TaskDetailTipName, tipNode: cc.Node): cc.Node | null {
        const sourceNode = this.getChildByUrl(UITaskDetailUICtrl.TipSourcePaths[tipName]);
        const contentNode = tipNode.getChildByName(tipName);
        const oldActionRoot = tipNode.getChildByName(this.getTaskDetailTipActionRootName(tipName));
        const visibleContentNode = oldActionRoot?.getChildByName(tipName) || contentNode;
        if (!sourceNode || !cc.isValid(sourceNode) || !visibleContentNode || !cc.isValid(visibleContentNode)) {
            return oldActionRoot || visibleContentNode || null;
        }

        const sourceWorldPosition = sourceNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const sourcePosition = tipNode.convertToNodeSpaceAR(sourceWorldPosition);
        const actionRoot = oldActionRoot || new cc.Node(this.getTaskDetailTipActionRootName(tipName));
        cc.Tween.stopAllByTarget(actionRoot);
        actionRoot.setPosition(sourcePosition);
        actionRoot.setScale(1, 1);
        if (!oldActionRoot) {
            tipNode.addChild(actionRoot);
        }

        const moveToActionRoot = (node: TaskDetailTipAnimatedNode) => {
            if (!node.__taskDetailTipAuthoredPosition) {
                node.__taskDetailTipAuthoredPosition = cc.v2(node.x, node.y);
            }
            const authoredPosition = node.__taskDetailTipAuthoredPosition;
            node.removeFromParent(false);
            actionRoot.addChild(node);
            node.setPosition(authoredPosition.x - actionRoot.x, authoredPosition.y - actionRoot.y);
        };
        moveToActionRoot(visibleContentNode);
        if (tipName === 'tipDetail3') {
            const decorationNode = oldActionRoot?.getChildByName('mrrw_30') || tipNode.getChildByName('mrrw_30');
            if (decorationNode) {
                moveToActionRoot(decorationNode);
            }
        }
        return actionRoot;
    }

    private clearNodeChildren(parentNode: cc.Node) {
        parentNode.children.slice().forEach(child => child.destroy());
        parentNode.removeAllChildren();
    }

    private initTaskListBatchItems(contentNode: cc.Node) {
        this.taskListBatchItems = contentNode.getComponent(BatchItems2x) || contentNode.addComponent(BatchItems2x);
        this.taskListBatchItems.itemDepth = 2;
        this.taskListBatchItems.viewportCulling = false;
        this.taskListBatchItems.refresh();
    }

    private setTaskListBatchEnabled(enabled: boolean) {
        const batchItems = this.taskListBatchItems;
        if (!batchItems || !cc.isValid(batchItems)) {
            return;
        }
        batchItems.enabled = enabled;
        if (enabled) {
            batchItems.refresh();
        }
    }

    private getTaskProgressMap() {
        const progressMap = new Map<number, task>();
        this.getEffectiveTaskEntries().forEach(entry => {
            progressMap.set(entry.taskData['task_id'], entry.taskData);
        });
        return progressMap;
    }

    private getDefaultTaskProgress(taskId: number): task {
        return { task_id: taskId, count: 0, status: 0 };
    }

    private getTaskConfigById(taskId: number): taskConf | undefined {
        // NetConfig 已通过 convertLongToNumber 递归转换协议数值，包括等级档位和奖励。
        const netTask = NetConfig.getInstance()
            .getConfig()
            ?.['task']?.find(item => item['id'] === taskId);
        if (!netTask) {
            return undefined;
        }

        let sneed = netTask['sneed'] ?? 0;
        let need = netTask['need'] ?? 0;
        let matchedLevel = -1;
        const taskLevel = this.gameModel.getTaskConfigLevel();
        (netTask['sneed_buff'] || []).forEach(buff => {
            const level = buff['id'];
            const num = buff['num'];
            if (level !== undefined && num !== undefined && taskLevel >= level && level > matchedLevel) {
                matchedLevel = level;
                sneed = num;
                need = num;
            }
        });

        return {
            'id': netTask['id'] ?? 0,
            'sneed': sneed,
            'need': need,
            'cate': netTask['cate'] ?? 0,
            'name': (netTask['name'] || '').replace(/x/g, String(sneed)),
            'desc': netTask['desc'] || '',
            'reward_daily': netTask['reward_daily'] ?? 0,
            'point': netTask['point'] ?? 0,
            'rewards': (netTask['rewards'] || []).map(item => ({ 'Id': item['id'] ?? 0, 'Num': item['num'] ?? 0 })),
            'res': netTask['res'] || '',
            'rank': netTask['rank'] ?? 0,
        };
    }

    private getEffectiveTaskEntries(): EffectiveTaskEntry[] {
        const taskIds = new Set<number>();
        const entries: EffectiveTaskEntry[] = [];
        (this.gameModel.taskInfo || []).forEach(taskData => {
            const taskId = Number(taskData['task_id']);
            if (!Number.isFinite(taskId) || taskId <= 0 || taskIds.has(taskId)) {
                return;
            }

            const taskConfig = this.getTaskConfigById(taskId);
            if (!taskConfig) {
                return;
            }
            taskIds.add(taskId);
            entries.push({ taskData, taskConfig });
        });
        return entries;
    }

    private getTaskConfigListByDay(day: number): taskConf[] {
        const effectiveEntries = this.getEffectiveTaskEntries();
        const taskConfigList = effectiveEntries
            .map(entry => entry.taskConfig)
            .filter(taskConfig => Number(taskConfig['reward_daily'] || 0) === day);
        return taskConfigList;
    }

    private setTaskIconAfterMrrwAtlasLoaded(options: SetTaskIconAfterAtlasLoadedOptions): void {
        const { bgNode, iconName, refreshToken, atlasReady } = options;
        const iconNode = bgNode.getChildByName('icon_mrrw03');
        if (!iconNode) {
            return;
        }
        iconNode.active = false;
        atlasReady.then(
            () => {
                if (this.taskListRefreshToken !== refreshToken || !cc.isValid(iconNode)) {
                    return;
                }
                const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                    iconName,
                    PlistConfig.mrrw.name,
                );
                if (!spriteFrame) {
                    return;
                }
                iconNode.getComponent(cc.Sprite).spriteFrame = spriteFrame;
                iconNode.active = true;
            },
            () => {},
        );
    }

    private async showTipDetail(tipName: TaskDetailTipName) {
        const tipNode = await this.getTaskDetailTipNode(tipName);
        if (!tipNode || !cc.isValid(tipNode) || !cc.isValid(this.node)) {
            return;
        }
        this.refreshTipDetailContent(tipName);
        this.closeTaskDetailTips(tipName);
        (tipNode as TaskDetailTipNode).__taskDetailTipClosing = false;
        (tipNode as TaskDetailTipNode).__taskDetailTipEnterFinished = false;
        tipNode.active = true;
        tipNode.setSiblingIndex(this.node.children.length - 1);
        const actionNode = this.refreshTaskDetailTipActionRoot(tipName, tipNode);
        UIUtil.showBubble(actionNode || tipNode, () => {
            if (
                cc.isValid(tipNode) &&
                tipNode.activeInHierarchy &&
                !(tipNode as TaskDetailTipNode).__taskDetailTipClosing
            ) {
                (tipNode as TaskDetailTipNode).__taskDetailTipEnterFinished = true;
            }
        });
        UITapDismiss.bind(tipNode, () => this.closeTaskDetailTips(), {
            contentNode: this.getTaskDetailTipContentNode(tipName, tipNode) || undefined,
        });
    }

    private async getTaskDetailTipNode(tipName: TaskDetailTipName) {
        const existingNode = this.taskDetailTipNodes[tipName];
        if (existingNode && cc.isValid(existingNode)) {
            return existingNode;
        }

        if (!this.taskDetailTipLoading[tipName]) {
            const bundleName = BundleName.BundleMain;
            const pathName = UITaskDetailUICtrl.TipPrefabPaths[tipName];
            const prefab = await ResManager.Instance.IE_GetAsset(bundleName, pathName, cc.Prefab);
            if (!prefab) {
                console.error('cannot find prefab:', pathName);
                return null;
            }
            const tipNode = cc.instantiate(prefab as cc.Prefab);
            this.taskDetailTipLoading[tipName] = undefined;
            if (!tipNode || !cc.isValid(this.node)) {
                tipNode?.destroy();
                return null;
            }
            tipNode.name = tipName;
            tipNode.active = false;
            this.node.addChild(tipNode);
            this.taskDetailTipNodes[tipName] = tipNode;
            this.initTaskDetailTipNode(tipName, tipNode);
            return tipNode;
        }

        return this.taskDetailTipLoading[tipName];
    }

    private initTaskDetailTipNode(tipName: TaskDetailTipName, tipNode: cc.Node) {
        if (tipName === 'tipDetail3') {
            const itemPrefab = tipNode.getChildByName('tipDetail3')?.getChildByName('Node')?.getChildByName('item');
            if (itemPrefab) {
                itemPrefab.active = false;
                itemPrefab.removeFromParent(false);
                this.tipDetail3ItemPrefab = itemPrefab;
            }
        }
    }

    private refreshTipDetailContent(tipName?: TaskDetailTipName) {
        if (!tipName || tipName === 'tipDetail2') {
            this.refreshTipDetail2Content();
        }
        if (!tipName || tipName === 'tipDetail3') {
            this.refreshTipDetail3Content();
        }
    }

    private refreshTipDetail2Content() {
        const tipNode = this.taskDetailTipNodes['tipDetail2'];
        const rewardData = NetConfig.getInstance().getDailyRewardById(5);
        const parentNode = tipNode && this.getTaskDetailTipContentNode('tipDetail2', tipNode)?.getChildByName('Node');
        if (!tipNode || !cc.isValid(tipNode) || !rewardData || !parentNode) {
            return;
        }
        parentNode.children.forEach(child => {
            child.active = false;
            (child as TaskRewardNode).__taskRewardItemId = undefined;
        });
        rewardData['reward'].forEach((vv, ii) => {
            const childNode = parentNode.children[ii];
            if (!childNode) {
                return;
            }
            childNode.active = true;
            (childNode as TaskRewardNode).__taskRewardItemId = Number(vv['Id']);
            const doc = this.gameModel.TbItem.get(vv['Id'])?.document;
            const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                vv['Id'].toString(),
                doc,
            );
            if (spriteFrame) {
                childNode.getChildByName('icon').getComponent(cc.Sprite).spriteFrame = spriteFrame;
            }
            childNode.getChildByName('num').active = vv['Num'] !== 1;
            childNode.getChildByName('num').getComponent(cc.Label).string = vv['Num'].toString();
        });
    }

    private refreshTipDetail3Content() {
        const tipNode = this.taskDetailTipNodes['tipDetail3'];
        const rewardData = NetConfig.getInstance().getDailyRewardById(6);
        const parentNode = tipNode && this.getTaskDetailTipContentNode('tipDetail3', tipNode)?.getChildByName('Node');
        if (!tipNode || !cc.isValid(tipNode) || !rewardData || !parentNode || !this.tipDetail3ItemPrefab) {
            return;
        }
        this.clearNodeChildren(parentNode);
        rewardData['reward'].forEach(vv => {
            const newNode = cc.instantiate(this.tipDetail3ItemPrefab);
            if (!newNode) {
                return;
            }
            newNode.active = true;
            const doc = this.gameModel.TbItem.get(vv['Id'])?.document;
            const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                vv['Id'].toString(),
                doc,
            );
            if (spriteFrame) {
                newNode.getChildByName('icon').getComponent(cc.Sprite).spriteFrame = spriteFrame;
            }
            newNode.getChildByName('num').active = vv['Num'] !== 1;
            newNode.getChildByName('num').getComponent(cc.Label).string = `x${vv['Num'].toString()}`;
            parentNode.addChild(newNode);
        });
    }

    private onWeekDayClick(day: number) {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.weekInfo(day);
    }

    weekInfo(data: number) {
        this.updateWeekInfo({ day: data, forceRefresh: false, playEnterAction: true });
    }

    private updateWeekInfo(options: WeekInfoRefreshOptions) {
        const { day: data, forceRefresh, playEnterAction } = options;
        if (this.isEnterActionPlaying && !this.isPreparingInitialTaskList) {
            return;
        }
        if (this.unlockWeekDayAnimPlaying) {
            return;
        }
        const parentNode = this.getChildByUrl('bg/main/ScrollView/view/content');
        this.refreshTaskListLayout(parentNode);
        if (this.lastClick === data && !forceRefresh) {
            this.refreshWeekTaskState();
            return;
        }
        const refreshToken = ++this.taskListRefreshToken;
        const taskProgressMap = this.getTaskProgressMap();
        const taskConfigList = this.getTaskConfigListByDay(data);
        this.clearNodeChildren(parentNode);
        const mrrwAtlasReady = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadMrrwSpriteAtlas();
        taskConfigList.sort((a, b) => {
            const aProgress = taskProgressMap.get(a['id']) || this.getDefaultTaskProgress(a['id']);
            const bProgress = taskProgressMap.get(b['id']) || this.getDefaultTaskProgress(b['id']);
            const aDone = aProgress['status'] === 2;
            const bDone = bProgress['status'] === 2;

            if (aDone !== bDone) {
                return aDone ? 1 : -1;
            }

            if (aDone && bDone) {
                return 0;
            }

            return (a['rank'] ?? 999999) - (b['rank'] ?? 999999);
        });
        taskConfigList.forEach((httpData: taskConf) => {
            const v = taskProgressMap.get(httpData['id']) || this.getDefaultTaskProgress(httpData['id']);
            if (httpData && httpData['reward_daily'] === data) {
                //锁定
                const newNode = cc.instantiate(this.itemPrefab);
                newNode.active = true;
                newNode.name = `task_${httpData['id']}`;
                let bgNode;
                if (v['status'] === 2) {
                    bgNode = newNode.getChildByName('bgFinish');
                    bgNode.active = true;
                    const finishStampNode = bgNode.getChildByName('mrrw_13');
                    if (finishStampNode) {
                        finishStampNode.active = false;
                    }
                    const finishMaskNode = bgNode.getChildByName('mask');
                    if (finishMaskNode) {
                        finishMaskNode.active = true;
                    }
                } else if (v['status'] === 1) {
                    newNode.getChildByName('bgReward').active = true;
                    bgNode = newNode.getChildByName('bgReward');
                    bgNode.on('click', this.taskReward.bind(this, httpData['id']), this);
                    if (this.pendingTaskRewardIds.has(httpData['id'])) {
                        this.taskRewardClickNodes.set(httpData['id'], bgNode);
                        const rewardButton = bgNode.getComponent(cc.Button);
                        if (rewardButton) {
                            rewardButton.interactable = false;
                        }
                    }
                } else {
                    newNode.getChildByName('bg').active = true;
                    bgNode = newNode.getChildByName('bg');
                    bgNode.getChildByName('mrrw_08').getComponent(cc.Sprite).fillRange = v['count'] / httpData['sneed'];
                    bgNode.getChildByName('count').getComponent(cc.Label).string = `${v['count']}/${httpData['sneed']}`;
                }
                const isLocked = this.weekDay < data || (this.forceLockedWeekDay === data && v['status'] !== 2);
                const lockMaskNode = bgNode.getChildByName('LockMask');
                if (lockMaskNode) {
                    lockMaskNode.active = this.weekDay < data;
                }
                const lockNode = bgNode.getChildByName('lock');
                if (lockNode) {
                    lockNode.active = isLocked;
                }
                this.setDailyTaskRewardBgUnlocked(bgNode, !isLocked);
                if (isLocked) {
                    const maskNode = bgNode.getChildByName('mask');
                    if (maskNode) {
                        maskNode.active = true;
                    }
                    if (this.forceLockedWeekDay === data && v['status'] !== 2) {
                        this.setTaskItemRewardInfo(bgNode, httpData, false);
                    }
                } else {
                    if (v['status'] !== 2) {
                        this.setTaskItemRewardInfo(bgNode, httpData, true);
                        if (v['status'] === 1 && this.isEnterActionFinished) {
                            this.playRewardBgAnim(bgNode);
                        }
                    }
                }
                bgNode.getChildByName('text').getComponent(cc.Label).string =
                    httpData['name'] || httpData['desc'] || httpData['id'].toString();

                parentNode.addChild(newNode);
                this.setTaskIconAfterMrrwAtlasLoaded({
                    bgNode,
                    iconName: httpData['res'],
                    refreshToken,
                    atlasReady: mrrwAtlasReady,
                });
            }
        });
        this.refreshTaskListLayout(parentNode);

        //下方星期按钮
        const week = this.getChildByUrl('week');
        const weekText = this.getChildByUrl('weekText');
        const weekChooseText = this.getChildByUrl('weekChooseText');
        week.getChildByName(`bg${data}`).getChildByName('choose').active = true;
        weekText.getChildByName(`nameNode${data}`).active = false;
        weekChooseText.getChildByName(`nameNode${data}`).active = true;
        if (this.lastClick && this.lastClick !== data) {
            week.getChildByName(`bg${this.lastClick}`).getChildByName('choose').active = false;
            weekText.getChildByName(`nameNode${this.lastClick}`).active = true;
            weekChooseText.getChildByName(`nameNode${this.lastClick}`).active = false;
        }

        this.getChildByUrl('weekIcon').children.forEach((v, i) => {
            const day = i + 1;
            const lockNode = v.getChildByName('lock');
            if (lockNode) {
                lockNode.active = !(this.weekDay >= day && this.forceLockedWeekDay !== day);
            }
        });
        this.refreshWeekTaskState();
        this.lastClick = data;
        if (!this.isPreparingInitialTaskList && playEnterAction) {
            this.playTaskItemEnterAction(parentNode);
        } else if (!playEnterAction) {
            this.taskItemEnterBatchToken = undefined;
            this.setTaskListBatchEnabled(true);
        }
    }

    private getTaskStateByDay() {
        const stateByDay: { total: number; complete: number; reward: number }[] = [];
        const taskProgressMap = this.getTaskProgressMap();
        for (let day = 1; day <= 7; day++) {
            this.getTaskConfigListByDay(day).forEach((httpData: taskConf) => {
                const v = taskProgressMap.get(httpData['id']) || this.getDefaultTaskProgress(httpData['id']);
                if (!stateByDay[day]) {
                    stateByDay[day] = { total: 0, complete: 0, reward: 0 };
                }
                stateByDay[day].total++;
                if (v['status'] === 2) {
                    stateByDay[day].complete++;
                }
                if (v['status'] === 1) {
                    stateByDay[day].reward++;
                }
            });
        }
        return stateByDay;
    }

    private refreshWeekTaskState() {
        const week = this.getChildByUrl('week');
        const weekIcon = this.getChildByUrl('weekIcon');
        const redText = this.getChildByUrl('redText');
        if (!week || !weekIcon || !redText) {
            return;
        }

        const stateByDay = this.getTaskStateByDay();
        for (let day = 1; day <= 7; day++) {
            const isLocked = this.weekDay < day || this.forceLockedWeekDay === day;
            const dayState = stateByDay[day];
            const count = isLocked ? 0 : dayState?.reward || 0;
            const showRed = count > 0;
            const showOk = !isLocked && !!dayState && dayState.total > 0 && dayState.complete >= dayState.total;
            const bgNode = week.getChildByName(`bg${day}`);
            const iconNode = weekIcon.getChildByName(`bg${day}`);
            const redNode = iconNode?.getChildByName('red');
            if (redNode) {
                redNode.active = showRed;
            }
            const okNode = iconNode?.getChildByName('ok');
            if (okNode) {
                okNode.active = showOk;
            }
            this.refreshWeekStateNodePosition(bgNode, iconNode);

            const redTextNode = redText.getChildByName(`nameNode${day}`);
            if (redTextNode) {
                redTextNode.active = showRed;
                const numLabel = redTextNode.getChildByName('num')?.getComponent(cc.Label);
                if (numLabel) {
                    numLabel.string = count.toString();
                }
                this.setWeekStateNodeChooseOffset(
                    redTextNode.getChildByName('num'),
                    !!bgNode?.getChildByName('choose')?.active,
                );
            }
        }
    }

    private refreshWeekStateNodePosition(bgNode?: cc.Node, iconNode?: cc.Node) {
        if (!bgNode || !iconNode) {
            return;
        }

        const chooseActive = !!bgNode.getChildByName('choose')?.active;
        this.setWeekStateNodeChooseOffset(iconNode.getChildByName('red'), chooseActive);
        this.setWeekStateNodeChooseOffset(iconNode.getChildByName('ok'), chooseActive);
        this.setWeekStateNodeChooseOffset(iconNode.getChildByName('lock'), chooseActive);
    }

    private setWeekStateNodeChooseOffset(node: cc.Node | undefined | null, chooseActive: boolean) {
        if (!node) {
            return;
        }

        const stateNode = node as cc.Node & { __taskDetailWeekBaseY?: number };
        if (stateNode.__taskDetailWeekBaseY === undefined) {
            stateNode.__taskDetailWeekBaseY = node.y;
        }
        node.y = stateNode.__taskDetailWeekBaseY + (chooseActive ? UITaskDetailUICtrl.WeekChooseStateOffsetY : 0);
    }

    private taskReward(task_id: number, event?: cc.Event.EventTouch) {
        const taskInfo = this.gameModel.taskInfo.find(v => Number(v['task_id']) === Number(task_id));
        if (
            !taskInfo ||
            taskInfo['status'] !== 1 ||
            this.pendingTaskRewardIds.has(task_id) ||
            this.unlockWeekDayAnimPlaying
        ) {
            return;
        }
        this.pendingTaskRewardIds.add(task_id);
        const rewardNode = event?.currentTarget as cc.Node;
        if (rewardNode && cc.isValid(rewardNode)) {
            this.taskRewardClickNodes.set(task_id, rewardNode);
            const button = rewardNode.getComponent(cc.Button);
            if (button) {
                button.interactable = false;
            }
        }
        HttpManager.Instance.request<taskResponse, { id: number }>(
            {
                msgId: NetRequestCode.taskReward,
                param: { 'id': task_id },
            },
            data => this.taskRewardSuccess(task_id, data),
            response => this.taskRewardFailed(task_id, response),
        );
    }

    private taskRewardSuccess(taskId: number, data: taskResponse) {
        this.getTaskStarPresentation();
        const hasStarReward = data['show']?.some(item => Number(item['id']) === Items.Star) === true;
        // TaskWork updates the model synchronously in the success event below.
        const pointRewards = this.getCrossedTaskPointRewards(
            this.gameModel.taskPoint?.['point'],
            data['task_point']?.['point'],
        );
        this.taskRewardClickNodes.delete(taskId);
        this.emitUI(UIEventName.UIGame_taskRewardSuccess, { 'task_id': taskId });
        this.gameModel.setTaskPoint(data['task_point'], 'reward');
        if (!cc.isValid(this.node)) {
            return;
        }
        this.scheduleOnce(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            this.refreshWeekTaskState();
        }, 0);
        const targetStarCount = Math.max(0, Math.min(3, Math.floor(Number(data['task_point']?.['star_count']) || 0)));
        const playRewardPresentation = (done?: () => void) => {
            if (!cc.isValid(this.node)) {
                done?.();
                return;
            }
            if (done) {
                this.getTaskStarPresentation().pending = {
                    targetCount: targetStarCount,
                    stage: 'preparing',
                    pointRewards,
                    hasStarReward,
                    targets: [],
                    done,
                };
            }
            const showRewardPopup = () => {
                if (!cc.isValid(this.node)) {
                    return;
                }
                this.taskPoint();
                if (done) {
                    this.showNextTaskPointReward();
                }
            };
            if (!this.playTaskRewardCompleteAnim(taskId, showRewardPopup)) {
                showRewardPopup();
            }
        };

        if (hasStarReward || pointRewards.length > 0) {
            const queue = this.node.getComponent(UIEventQueue) || this.node.addComponent(UIEventQueue);
            queue.enqueue(done => playRewardPresentation(done));
        } else {
            playRewardPresentation();
        }
    }

    private taskRewardFailed(taskId: number, response: ErrorResponse) {
        this.pendingTaskRewardIds.delete(taskId);
        this.restoreTaskRewardButton(taskId);
        this._httpFailed(response);
    }

    private getCrossedTaskPointRewards(previousPoint: number, currentPoint: number): TBDailyReward[] {
        if (!Number.isFinite(previousPoint) || !Number.isFinite(currentPoint) || currentPoint <= previousPoint) {
            return [];
        }
        const tiers = ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbDailyReward()
            .filter(row => row.type === 1)
            .sort((a, b) => a.point - b.point);
        return tiers
            .slice(0, 4)
            .filter(row => previousPoint < row.point && row.point <= currentPoint && row.reward?.length > 0);
    }

    private showNextTaskPointReward() {
        const pending = this.taskStarPresentation?.pending;
        if (!pending || !cc.isValid(this.node, true)) {
            return;
        }
        const tier = pending.pointRewards.shift();
        if (tier) {
            pending.stage = 'pointReward';
            this.emitUI(UIControllerName.UIController_UICommonReward, {
                rewards: tier.reward,
                callback: UIEventName.UIGame_TaskrewardEnd,
            });
        } else if (pending.hasStarReward) {
            pending.stage = 'preparing';
            this.playTaskBoxRewardEffect(() => {
                if (this.taskStarPresentation?.pending === pending) {
                    this.showTaskBoxRewardPopup();
                }
            });
        } else {
            this.finishTaskStarPresentation();
        }
    }

    private _TaskrewardEnd() {
        const state = this.taskStarPresentation;
        const pending = state?.pending;
        if (!pending) {
            return;
        }
        if (pending.stage === 'pointReward') {
            this.showNextTaskPointReward();
            return;
        }
        if (pending.stage === 'finalReward') {
            this.finishTaskStarPresentation();
            return;
        }
        if (pending.stage !== 'reward') {
            return;
        }
        state.starCount = pending.targetCount;
        this.refreshTaskStarBoxes(state.starCount);
        if (state.starCount === 3 && !state.finalBoxReached) {
            pending.stage = 'finalEffect';
            this.playTaskFinalBoxRewardEffect(() => {
                if (!cc.isValid(this.node) || this.taskStarPresentation?.pending !== pending) {
                    return;
                }
                state.finalBoxReached = true;
                this.setTaskRewardReachedState(this.getChildByUrl('bottomBg/big'), true);
                pending.stage = 'finalReward';
                this.showTaskFinalBoxRewardPopup();
            });
        } else {
            this.finishTaskStarPresentation();
        }
    }

    private getTaskStarPresentation(): TaskStarPresentation {
        if (!this.taskStarPresentation) {
            const starCount = Math.max(
                0,
                Math.min(3, Math.floor(Number(this.gameModel.taskPoint?.['star_count']) || 0)),
            );
            this.taskStarPresentation = { starCount, finalBoxReached: starCount === 3 };
        }
        return this.taskStarPresentation;
    }

    private onTaskStarRewardArrived(data: CommonRewardFlyItemArrivedData) {
        const pending = this.taskStarPresentation?.pending;
        if (data?.itemId !== Items.Star || pending?.stage !== 'reward') {
            return;
        }
        const target = pending.targets.find(entry => entry.node === data.destNode);
        if (!target || target.arrived || !cc.isValid(target.node)) {
            return;
        }
        target.arrived = true;
        const chooseNode = target.node.getChildByName('choose');
        if (chooseNode) {
            chooseNode.active = true;
        }
        const effectRoot = target.node.getChildByName('effect');
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        effectRoot.active = true;
        GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: effectRoot,
            prefabPath: UITaskDetailUICtrl.TaskStarArriveEffectPath,
            clipName: UITaskDetailUICtrl.TaskStarArriveEffectClip,
            fallbackDuration: 1,
            speed: 1,
            canPlay: () => cc.isValid(this.node) && cc.isValid(target.node),
            retainInAllModes: true,
        });
    }

    private finishTaskStarPresentation() {
        const state = this.taskStarPresentation;
        const pending = state?.pending;
        if (!state || !pending) {
            return;
        }
        state.pending = undefined;
        pending.done();
    }

    private showTaskFinalBoxRewardPopup() {
        if (!cc.isValid(this.node)) {
            return;
        }

        const reward = NetConfig.getInstance().getDailyRewardById(6)?.['reward'];
        if (!reward) {
            this.finishTaskStarPresentation();
            return;
        }

        this.emitUI(UIControllerName.UIController_UICommonReward, {
            rewards: reward,
            callback: UIEventName.UIGame_TaskrewardEnd,
        });
    }

    private showTaskBoxRewardPopup() {
        if (!cc.isValid(this.node)) {
            return;
        }
        const state = this.taskStarPresentation;
        const pending = state?.pending;
        if (!pending || pending.stage !== 'preparing') {
            return;
        }
        pending.stage = 'reward';

        const reward = NetConfig.getInstance().getDailyRewardById(5)?.['reward'];
        if (!reward) {
            this._TaskrewardEnd();
            return;
        }

        const starRewardCount = reward.reduce((count, item) => {
            if (Number(item['Id']) !== Items.Star) {
                return count;
            }
            return count + Math.max(0, Math.floor(Number(item['Num']) || 0));
        }, 0);
        if (starRewardCount > 0) {
            const firstStarIndex = Math.max(1, pending.targetCount - starRewardCount + 1);
            state.starCount = Math.min(state.starCount, firstStarIndex - 1);
            state.finalBoxReached = state.finalBoxReached && state.starCount === 3;
            for (let index = firstStarIndex; index <= pending.targetCount; index++) {
                const node = this.getChildByUrl(`bottomBg/bg${index}`);
                if (node && cc.isValid(node)) {
                    pending.targets.push({ index, node, arrived: false });
                }
            }
            this.refreshTaskStarBoxes(state.starCount);
            this.setTaskRewardReachedState(this.getChildByUrl('bottomBg/big'), state.finalBoxReached);
        }
        this.emitUI(UIControllerName.UIController_UICommonReward, {
            rewards: reward,
            callback: UIEventName.UIGame_TaskrewardEnd,
            flyTargets: [{ itemId: Items.Star, destNodes: pending.targets.map(target => target.node) }],
        });
    }

    private refreshTaskEffectMask() {
        const effectRoot = this.getChildByUrl('effect');
        const maskNode = effectRoot?.getChildByName('mask');
        if (!effectRoot || !cc.isValid(effectRoot) || !maskNode || !cc.isValid(maskNode)) {
            return;
        }
        maskNode.setSiblingIndex(0);
        maskNode.active = effectRoot.children.some(child => child !== maskNode && cc.isValid(child));
    }

    private playTaskBoxRewardEffect(onFinished: () => void) {
        const effectRoot = this.getChildByUrl('effect');
        if (!effectRoot || !cc.isValid(effectRoot)) {
            onFinished();
            return;
        }

        DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
        SoundManager.Instance.PlaySound(SoundID.openBaoxiang);
        effectRoot.active = true;
        effectRoot.setPosition(0, 0);
        GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: effectRoot,
            prefabPath: UITaskDetailUICtrl.TaskBoxRewardEffectPath,
            clipName: UITaskDetailUICtrl.TaskBoxRewardEffectClip,
            onFinished,
            fallbackDuration: 0.85,
            onNodeReady: effectNode => {
                effectNode.setPosition(0, 0);
                effectNode.setScale(1, 1);
            },
            speed: 1,
            canPlay: () => cc.isValid(this.node),
            retainInAllModes: true,
        });
    }

    private playTaskFinalBoxRewardEffect(onFinished: () => void) {
        const effectRoot = this.getChildByUrl('effect');
        if (!effectRoot || !cc.isValid(effectRoot)) {
            onFinished();
            return;
        }

        DataManager.getInstance().playVibrateShort(HapticStyle.Heavy);
        SoundManager.Instance.PlaySound(SoundID.openBaoxiang);
        effectRoot.active = true;
        effectRoot.setPosition(0, 0);
        const canAttach = () => cc.isValid(this.node) && cc.isValid(effectRoot);
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: UITaskDetailUICtrl.TaskFinalBoxRewardEffectPath,
            clipName: UITaskDetailUICtrl.TaskFinalBoxRewardEffectClip,
            restart: true,
            canAttach,
            retainInAllModes: true,
        }).then(effectNode => {
            if (!effectNode || !cc.isValid(effectNode)) {
                onFinished();
                return;
            }
            if (!canAttach()) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }

            effectNode.setPosition(0, 0);
            effectNode.setScale(1, 1);
            const animation = effectNode.getComponent(cc.Animation);
            let finished = false;
            const finish = () => {
                if (finished) {
                    return;
                }
                finished = true;
                this.unschedule(finish);
                if (animation && cc.isValid(animation)) {
                    animation.off(cc.Animation.EventType.FINISHED, finish);
                }
                GameBoardEffect.setPooledPrefabForceStopCallback(effectNode);
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                onFinished();
            };
            GameBoardEffect.setPooledPrefabForceStopCallback(effectNode, finish);
            if (animation) {
                animation.once(cc.Animation.EventType.FINISHED, finish);
            }
            const animationState = animation?.getAnimationState(UITaskDetailUICtrl.TaskFinalBoxRewardEffectClip);
            const duration = animationState?.duration || UITaskDetailUICtrl.TaskFinalBoxRewardEffectFallbackDuration;
            const speed = Math.abs(animationState?.speed || 1);
            this.scheduleOnce(finish, duration / speed + 0.05);
        });
    }

    /** 通用失败回调：记录错误并清理部分中间态 */
    _httpFailed(response: ErrorResponse) {
        console.error('stageOp failed=', response);
        this.gameModel.overOder = 0;
        this.gameModel.buildAutoSourcePos = undefined;
        this.gameModel.pendingSellShowRevoke = false;
        this.emitUI(NetRequestEvent._httpFailed, response);
    }

    private restoreTaskRewardButton(taskId: number) {
        const clickNode = this.taskRewardClickNodes.get(taskId);
        if (!clickNode) {
            return;
        }
        if (cc.isValid(clickNode)) {
            const button = clickNode.getComponent(cc.Button);
            if (button) {
                button.interactable = true;
            }
        }
        this.taskRewardClickNodes.delete(taskId);
    }

    private restoreAllTaskRewardButtons() {
        Array.from(this.taskRewardClickNodes.keys()).forEach(taskId => this.restoreTaskRewardButton(taskId));
    }

    private playRewardBgAnim(node: cc.Node) {
        cc.Tween.stopAllByTarget(node);
        node.scale = 1;
        if (!GameBoardEffect.isEffectDisabled()) {
            cc.tween(node).to(0.8, { scale: 1.02 }).to(0.8, { scale: 0.98 }).union().repeatForever().start();
        }

        const dailyTaskBg = node.children.find(child => child.name.trim() === 'meirirenwu');
        if (!dailyTaskBg) {
            return;
        }
        cc.Tween.stopAllByTarget(dailyTaskBg);
        dailyTaskBg.active = true;
        dailyTaskBg.opacity = 30;
        cc.tween(dailyTaskBg).to(0.8, { opacity: 30 }).to(0.8, { opacity: 0 }).union().repeatForever().start();
    }

    private setDailyTaskRewardBgUnlocked(bgNode: cc.Node, unlocked: boolean) {
        if (!bgNode || bgNode.name !== 'bgReward') {
            return;
        }
        const dailyTaskBg = bgNode.children.find(child => child.name.trim() === 'meirirenwu');
        if (!dailyTaskBg) {
            return;
        }
        cc.Tween.stopAllByTarget(dailyTaskBg);
        dailyTaskBg.active = unlocked;
    }

    private playVisibleRewardBgAnimations() {
        const contentNode = this.getChildByUrl('bg/main/ScrollView/view/content');
        if (!contentNode || !cc.isValid(contentNode)) {
            return;
        }
        contentNode.children.forEach(itemNode => {
            const rewardBgNode = itemNode.getChildByName('bgReward');
            if (rewardBgNode && cc.isValid(rewardBgNode) && rewardBgNode.active) {
                this.playRewardBgAnim(rewardBgNode);
            }
        });
    }

    private setTaskItemRewardInfo(bgNode: cc.Node, httpData: taskConf, active: boolean) {
        const rewardNode = bgNode.getChildByName('reward');
        if (!rewardNode) {
            return;
        }
        const rewardData = httpData['rewards']?.[0];
        if (!rewardData) {
            return;
        }
        const originScale = this.getNodeOriginScale(rewardNode);
        rewardNode.active = active;
        rewardNode.setScale(active ? originScale.x : 0, active ? originScale.y : 0);
        const pointText = rewardNode.getChildByName('mrrw_1')?.getChildByName('text')?.getComponent(cc.Label);
        const rewardNumNode = rewardNode.getChildByName('icon')?.getChildByName('text');
        const rewardNumText = rewardNumNode?.getComponent(cc.Label);
        if (pointText) {
            pointText.string = httpData['point'].toString();
        }
        if (rewardNumText) {
            rewardNumText.string = rewardData['Num'].toString();
        }
        if (rewardNumNode) {
            rewardNumNode.active = Number(rewardData['Num']) !== 1;
        }

        const doc = this.gameModel.TbItem.get(rewardData['Id'])?.document;
        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            rewardData['Id'].toString(),
            doc,
        );
        const rewardIcon = rewardNode.getChildByName('icon')?.getComponent(cc.Sprite);
        if (spriteFrame && rewardIcon) {
            rewardIcon.spriteFrame = spriteFrame;
        }
    }

    private playTodayUnlockAnim(weekDay: number, unlockKey: string) {
        if (this.forceLockedWeekDay !== weekDay || this.lastClick !== weekDay) {
            this.forceLockedWeekDay = 0;
            return;
        }
        const contentNode = this.getChildByUrl('bg/main/ScrollView/view/content');
        if (!contentNode || !cc.isValid(contentNode)) {
            this.finishTodayUnlockAnim(weekDay, ++this.unlockWeekDayAnimToken);
            return;
        }
        const animToken = ++this.unlockWeekDayAnimToken;
        const animItems = contentNode.children
            .map(itemNode => {
                const bgNode = this.getActiveTaskBgNode(itemNode);
                const lockNode = bgNode?.getChildByName('lock');
                const maskNode = bgNode?.getChildByName('mask');
                const rewardNode = bgNode?.getChildByName('reward');
                if (!bgNode || !lockNode || !maskNode || !cc.isValid(lockNode)) {
                    return null;
                }
                return {
                    itemNode,
                    bgNode,
                    lockNode,
                    maskNode,
                    rewardNode,
                    lockX: lockNode.x,
                    lockY: lockNode.y,
                    lockOpacity: lockNode.opacity,
                    rewardScale: rewardNode ? this.getNodeOriginScale(rewardNode) : cc.v2(1, 1),
                };
            })
            .filter(v => !!v) as {
            itemNode: cc.Node;
            bgNode: cc.Node;
            lockNode: cc.Node;
            maskNode: cc.Node;
            rewardNode?: cc.Node;
            lockX: number;
            lockY: number;
            lockOpacity: number;
            rewardScale: cc.Vec2;
        }[];

        if (animItems.length === 0) {
            this.finishTodayUnlockAnim(weekDay, animToken);
            return;
        }

        this.unlockWeekDayAnimPlaying = true;
        this.setTaskListBatchEnabled(false);
        animItems.sort((a, b) => b.itemNode.y - a.itemNode.y);
        animItems.forEach(item => {
            cc.Tween.stopAllByTarget(item.lockNode);
            item.lockNode.active = true;
            item.lockNode.opacity = item.lockOpacity || 255;
            item.lockNode.setPosition(item.lockX, item.lockY);
            cc.tween(item.lockNode)
                .to(0.04, { x: item.lockX - 6 })
                .to(0.08, { x: item.lockX + 6 })
                .to(0.04, { x: item.lockX })
                .to(0.04, { x: item.lockX - 6 })
                .to(0.08, { x: item.lockX + 6 })
                .to(0.04, { x: item.lockX })
                .to(0.04, { x: item.lockX - 6 })
                .to(0.08, { x: item.lockX + 6 })
                .to(0.04, { x: item.lockX })
                .start();
        });
        this.saveTodayUnlockAnimDate(unlockKey);

        const shakeTime = 0.48;
        const dropGap = 0.12;
        const dropTime = 0.24;
        animItems.forEach((item, index) => {
            const delay = shakeTime + index * dropGap;
            if (item.rewardNode) {
                cc.Tween.stopAllByTarget(item.rewardNode);
                item.rewardNode.active = false;
                item.rewardNode.setScale(0, 0);
            }
            cc.tween(item.lockNode)
                .delay(delay)
                .call(() => {
                    if (this.unlockWeekDayAnimToken !== animToken || !cc.isValid(item.lockNode)) {
                        return;
                    }
                    item.maskNode.active = false;
                    if (item.rewardNode && cc.isValid(item.rewardNode)) {
                        item.rewardNode.active = true;
                        item.rewardNode.setScale(0, 0);
                        cc.tween(item.rewardNode)
                            .to(
                                0.16,
                                { scaleX: item.rewardScale.x * 1.08, scaleY: item.rewardScale.y * 1.08 },
                                { easing: 'backOut' },
                            )
                            .to(0.08, { scaleX: item.rewardScale.x, scaleY: item.rewardScale.y }, { easing: 'sineOut' })
                            .start();
                    }
                })
                .to(dropTime, { y: item.lockY - 90, opacity: 0 }, { easing: 'sineIn' })
                .call(() => {
                    if (!cc.isValid(item.lockNode)) {
                        return;
                    }
                    item.lockNode.active = false;
                    item.lockNode.opacity = item.lockOpacity || 255;
                    item.lockNode.setPosition(item.lockX, item.lockY);
                    if (item.bgNode.name === 'bgReward' && cc.isValid(item.bgNode)) {
                        this.playRewardBgAnim(item.bgNode);
                    }
                })
                .start();
        });

        const finishDelay = shakeTime + Math.max(0, animItems.length - 1) * dropGap + dropTime + 0.12;
        cc.tween(this.node)
            .delay(finishDelay)
            .call(() => {
                this.finishTodayUnlockAnim(weekDay, animToken);
            })
            .start();
    }

    private finishTodayUnlockAnim(weekDay: number, animToken: number) {
        if (this.unlockWeekDayAnimToken !== animToken || !cc.isValid(this.node)) {
            return;
        }
        this.forceLockedWeekDay = 0;
        this.unlockWeekDayAnimPlaying = false;
        this.setTaskListBatchEnabled(true);
        const weekLock = this.getChildByUrl(`weekIcon/bg${weekDay}/lock`);
        if (weekLock) {
            weekLock.active = false;
        }
        this.refreshWeekTaskState();
        this.playVisibleRewardBgAnimations();
        if (this.pendingTaskDataRefresh) {
            this.refreshTaskDetailFromLatestResponse();
        }
    }

    private getActiveTaskBgNode(itemNode: cc.Node) {
        const bgNames = ['bgReward', 'bg'];
        return bgNames.map(name => itemNode.getChildByName(name)).find(node => !!node && node.active);
    }

    private getNodeOriginScale(node: cc.Node) {
        const nodeState = node as TaskRewardNode;
        if (nodeState.__taskDetailOriginScaleX === undefined) {
            nodeState.__taskDetailOriginScaleX = node.scaleX || 1;
            nodeState.__taskDetailOriginScaleY = node.scaleY || 1;
        }
        return cc.v2(nodeState.__taskDetailOriginScaleX, nodeState.__taskDetailOriginScaleY);
    }

    private playTaskRewardCompleteAnim(taskId: number, onFinished: () => void) {
        const contentNode = this.getChildByUrl('bg/main/ScrollView/view/content');
        const itemNode = contentNode?.getChildByName(`task_${taskId}`);
        const rewardNode = itemNode?.getChildByName('bgReward');
        const finishNode = itemNode?.getChildByName('bgFinish');
        const finishStampNode = finishNode?.getChildByName('mrrw_13');
        if (
            !contentNode ||
            !itemNode ||
            !rewardNode ||
            !finishNode ||
            !cc.isValid(contentNode) ||
            !cc.isValid(itemNode)
        ) {
            return false;
        }

        const layout = contentNode.getComponent(cc.Layout);
        if (layout) {
            layout.enabled = true;
            layout.updateLayout();
        }

        cc.Tween.stopAllByTarget(rewardNode);
        cc.Tween.stopAllByTarget(finishNode);
        if (finishStampNode) {
            cc.Tween.stopAllByTarget(finishStampNode);
        }
        rewardNode.active = true;
        rewardNode.scale = 1;
        finishNode.active = false;
        finishNode.scale = 0;
        const finishMaskNode = finishNode.getChildByName('mask');
        if (finishMaskNode) {
            finishMaskNode.active = true;
        }
        if (finishStampNode) {
            finishStampNode.active = false;
        }
        this.copyTaskRewardNodeToFinishNode(rewardNode, finishNode);
        // Claim presentation starts here; resource arrival keeps its shared sound.
        SoundManager.Instance.PlaySound(SoundID.getReward);
        if (GameBoardEffect.isEffectDisabled()) {
            rewardNode.active = false;
            finishNode.active = true;
            finishNode.scale = 1;
            if (finishStampNode) {
                finishStampNode.active = false;
            }
            itemNode.setSiblingIndex(contentNode.childrenCount - 1);
            layout?.updateLayout();
            this.taskListBatchItems?.refresh();
            onFinished();
            return true;
        }
        const httpData = this.getTaskConfigById(taskId);
        const rewardRoot = rewardNode.getChildByName('reward');
        const pointTextNode = rewardRoot?.getChildByName('mrrw_1')?.getChildByName('text');
        const itemTextNode = rewardRoot?.getChildByName('icon')?.getChildByName('text');
        if (pointTextNode) {
            pointTextNode.active = false;
        }
        if (itemTextNode) {
            itemTextNode.active = false;
        }
        const claimTextNode = rewardNode.getChildByName('mrrw_ttf_djlq');
        if (claimTextNode) {
            claimTextNode.active = false;
        }
        const taskTextNode = rewardNode.getChildByName('text') as
            | (cc.Node & { __taskRewardCompleteOriginY?: number })
            | undefined;
        if (taskTextNode) {
            if (taskTextNode.__taskRewardCompleteOriginY === undefined) {
                taskTextNode.__taskRewardCompleteOriginY = taskTextNode.y;
            }
            taskTextNode.y = taskTextNode.__taskRewardCompleteOriginY + 20;
        }
        let rowFinished = false;
        let flightsFinished = !httpData;
        let hasFinished = false;
        const complete = () => {
            if (hasFinished || !rowFinished || !flightsFinished) {
                return;
            }
            hasFinished = true;
            if (cc.isValid(this.node, true)) {
                onFinished();
            }
        };
        const finish = () => {
            if (rowFinished) {
                return;
            }
            rowFinished = true;
            this.unschedule(finish);
            complete();
        };

        const rewardShrinkTween = cc
            .tween(rewardNode)
            .to(0.58, { scale: 0 }, { easing: 'backIn' })
            .call(() => {
                if (
                    !cc.isValid(contentNode) ||
                    !cc.isValid(itemNode) ||
                    !cc.isValid(rewardNode) ||
                    !cc.isValid(finishNode)
                ) {
                    finish();
                    return;
                }
                rewardNode.active = false;
                itemNode.setSiblingIndex(contentNode.childrenCount - 1);
                if (layout && cc.isValid(layout.node)) {
                    layout.updateLayout();
                }
                this.taskListBatchItems?.refresh();
                finishNode.active = true;
                finishNode.scale = 0;
                cc.tween(finishNode)
                    .to(0.18, { scale: 1.08 }, { easing: 'backOut' })
                    .to(0.08, { scale: 1 }, { easing: 'sineOut' })
                    .call(finish)
                    .start();
            });
        let rewardShrinkStarted = false;
        const startRewardShrink = () => {
            if (rewardShrinkStarted) {
                return;
            }
            rewardShrinkStarted = true;
            if (!cc.isValid(this.node) || !cc.isValid(rewardNode)) {
                finish();
                return;
            }
            this.scheduleOnce(finish, 2);
            rewardShrinkTween.start();
        };
        if (httpData) {
            const rewardIcons = [rewardRoot?.getChildByName('mrrw_1'), rewardRoot?.getChildByName('icon')].filter(
                node => node && cc.isValid(node) && node.activeInHierarchy,
            );
            let remaining = rewardIcons.length;
            const startRewardFly = () => {
                if (!cc.isValid(this.node, true) || !cc.isValid(rewardNode, true)) {
                    return;
                }
                const rewardFlyCopies = this.createTaskRewardFlyCopies(rewardNode, httpData);
                this.playTaskRewardFlyCopies({
                    copies: rewardFlyCopies,
                    httpData,
                    onCreated: startRewardShrink,
                    onFinished: () => {
                        flightsFinished = true;
                        complete();
                    },
                });
            };
            if (remaining === 0) {
                startRewardFly();
            } else {
                rewardIcons.forEach(node => {
                    cc.Tween.stopAllByTarget(node);
                    cc.tween(node)
                        .to(0.2, { scale: 1.5 }, { easing: 'sineOut' })
                        .call(() => {
                            node.opacity = 0;
                            if (--remaining === 0) {
                                startRewardFly();
                            }
                        })
                        .start();
                });
            }
        } else {
            startRewardShrink();
        }
        return true;
    }

    private refreshTaskListLayout(contentNode: cc.Node) {
        this.taskListBatchItems?.refresh();
        const layout = contentNode?.getComponent(cc.Layout);
        if (!layout) {
            return;
        }
        layout.enabled = true;
        layout.updateLayout();
    }

    private createTaskRewardFlyCopies(rewardBgNode: cc.Node, httpData: taskConf) {
        const rewardRoot = rewardBgNode.getChildByName('reward');
        if (!rewardRoot || !cc.isValid(rewardRoot)) {
            return undefined;
        }

        const pointNode = rewardRoot.getChildByName('mrrw_1');
        const iconNode = rewardRoot.getChildByName('icon');
        const pointCopy = pointNode ? this.cloneTaskRewardFlyNode(pointNode) : undefined;
        const iconCopy = iconNode ? this.cloneTaskRewardFlyNode(iconNode) : undefined;
        if (pointCopy) {
            pointCopy.opacity = 0;
        }
        if (iconCopy) {
            iconCopy.opacity = 0;
        }
        const pointText = pointCopy?.getChildByName('text')?.getComponent(cc.Label);
        if (pointText) {
            pointText.string = httpData['point'].toString();
        }

        return { pointCopy, iconCopy };
    }

    private cloneTaskRewardFlyNode(sourceNode: cc.Node) {
        if (!sourceNode || !cc.isValid(sourceNode) || !cc.isValid(this.node)) {
            return undefined;
        }

        const sourceWorldPos = sourceNode.parent
            ? sourceNode.parent.convertToWorldSpaceAR(sourceNode.getPosition())
            : sourceNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const cloneNode = cc.instantiate(sourceNode);
        cloneNode.active = true;
        cloneNode.opacity = 255;
        this.node.addChild(cloneNode);
        cloneNode.setSiblingIndex(this.node.childrenCount - 1);
        cloneNode.setPosition(this.node.convertToNodeSpaceAR(sourceWorldPos));
        const sourceWorldScale = this.getNodeWorldScale(sourceNode);
        const parentWorldScale = this.getNodeWorldScale(this.node);
        cloneNode.setScale(
            parentWorldScale.x === 0 ? sourceNode.scaleX : sourceWorldScale.x / parentWorldScale.x,
            parentWorldScale.y === 0 ? sourceNode.scaleY : sourceWorldScale.y / parentWorldScale.y,
        );
        return cloneNode;
    }

    private playTaskRewardFlyCopies(options: PlayTaskRewardFlyCopiesOptions): void {
        const { copies, httpData, onCreated, onFinished } = options;
        // Register both branches before dispatch: effect fallbacks can finish synchronously.
        const finished = [false, false];
        const finish = (index: number) => {
            if (finished[index]) {
                return;
            }
            finished[index] = true;
            if (finished.every(value => value)) {
                onFinished();
            }
        };
        const rewardData = httpData['rewards']?.[0];
        const pointQueued = this.playTaskRewardPointFly({
            pointCopy: copies?.pointCopy,
            httpData,
            onCreated,
            onFinished: () => finish(0),
        });
        if (!pointQueued) {
            finish(0);
        }
        let itemQueued = false;
        if (rewardData?.['Id']) {
            itemQueued = this.playTaskRewardItemFly({
                iconCopy: copies?.iconCopy,
                itemId: rewardData['Id'],
                itemNum: rewardData['Num'],
                onCreated,
                onFinished: () => finish(1),
            });
        } else {
            this.fadeDestroyTaskRewardFlyNode(copies?.iconCopy, 0);
        }
        if (!itemQueued) {
            finish(1);
        }
        if (!pointQueued && !itemQueued) {
            onCreated();
        }
    }

    private playTaskRewardPointFly(options: PlayTaskRewardPointFlyOptions): boolean {
        const { pointCopy, httpData, onCreated, onFinished } = options;
        if (!pointCopy || !cc.isValid(pointCopy)) {
            return false;
        }

        const targetNode = this.getChildByUrl('bg/Sprite/mrrw_04');
        if (!targetNode || !cc.isValid(targetNode)) {
            this.fadeDestroyTaskRewardFlyNode(pointCopy, 0);
            return false;
        }

        const pointNum = Math.max(1, Math.floor(Number(httpData['point']) || 1));
        this.emitUI(UIControllerName.UIController_uiCommonGameMoreIcon, {
            node: pointCopy,
            effects: [
                {
                    destNode: targetNode,
                    EffectPath: UITaskDetailUICtrl.TaskPointEffectPath,
                    num: Math.min(pointNum, this.gameModel.gameMoreIconMaxNum),
                    onArrived: () => this.playTaskPointArriveEffect(targetNode),
                },
            ],
            onCreated,
            callback: () => {
                onCreated();
                if (cc.isValid(pointCopy)) {
                    pointCopy.destroy();
                }
                onFinished();
            },
        });
        return true;
    }

    private getTaskPointArriveEffectRoot(targetNode: cc.Node) {
        let effectRoot = targetNode.getChildByName('effect');
        if (!effectRoot) {
            effectRoot = new cc.Node('effect');
            targetNode.addChild(effectRoot);
        }
        effectRoot.active = true;
        effectRoot.setPosition(0, 0);
        return effectRoot;
    }

    private playTaskPointArriveEffect(targetNode: cc.Node) {
        if (!targetNode || !cc.isValid(targetNode)) {
            return;
        }

        const effectRoot = this.getTaskPointArriveEffectRoot(targetNode);
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }

        GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: effectRoot,
            prefabPath: UITaskDetailUICtrl.TaskPointArriveEffectPath,
            fallbackDuration: 1,
            speed: 1,
            canPlay: () => cc.isValid(this.node),
            retainInAllModes: true,
        });
    }

    private playTaskRewardItemFly(data: PlayTaskRewardItemFlyOptions) {
        const { iconCopy, itemId, itemNum, onCreated, onFinished } = data;
        if (!iconCopy || !cc.isValid(iconCopy)) {
            return false;
        }

        const config = this.getTaskRewardItemEffectConfig(itemId);
        const targetCopies = config ? this.createTaskRewardTopTargetCopies(config.destPath) : undefined;
        const destNode = targetCopies?.destNode || (config ? this.getGameNodeByPath(config.destPath) : undefined);
        if (!config || !destNode || !cc.isValid(destNode)) {
            this.destroyTaskRewardTopTargetCopies(targetCopies?.nodes);
            this.fadeDestroyTaskRewardFlyNode(iconCopy, 0);
            return false;
        }

        let hasRolledTargetNumbers = false;
        const rollTargetNumbers = (): void => {
            if (hasRolledTargetNumbers || !cc.isValid(this.node, true)) {
                return;
            }
            hasRolledTargetNumbers = true;
            targetCopies?.nodes.forEach(topNode => {
                if (!cc.isValid(topNode, true)) {
                    return;
                }
                UITaskDetailUICtrl.TaskRewardTopTargetInfos.forEach(info => {
                    const targetNode = topNode.getChildByName(info.name);
                    if (targetNode && cc.isValid(targetNode, true)) {
                        this.rollTaskRewardTopTargetNum(targetNode, info.itemId);
                    }
                });
            });
        };
        this.emitUI(UIControllerName.UIController_uiCommonGameMoreIcon, {
            node: iconCopy,
            effects: [
                {
                    destNode,
                    EffectPath: config.path,
                    num: Math.min(Math.max(1, Math.floor(Number(itemNum) || 1)), this.gameModel.gameMoreIconMaxNum),
                    onArrived: rollTargetNumbers,
                },
            ],
            onCreated,
            callback: () => {
                rollTargetNumbers();
                onCreated();
                if (cc.isValid(iconCopy)) {
                    iconCopy.destroy();
                }
                this.destroyTaskRewardTopTargetCopies(targetCopies?.nodes, 1);
                onFinished();
            },
        });
        return true;
    }

    private createTaskRewardTopTargetCopies(destPath: string) {
        const nodes: cc.Node[] = [];
        let destNode: cc.Node | undefined;
        const sourceTopNode = this.getGameNodeByPath(UITaskDetailUICtrl.TaskRewardTopPath);
        if (!sourceTopNode || !cc.isValid(sourceTopNode)) {
            return { destNode, nodes };
        }

        const topCloneNode = this.cloneTaskRewardFlyNode(sourceTopNode);
        if (!topCloneNode || !cc.isValid(topCloneNode)) {
            return { destNode, nodes };
        }

        this.disableTaskRewardTargetCloneComponents(topCloneNode);
        nodes.push(topCloneNode);
        UITaskDetailUICtrl.TaskRewardTopTargetInfos.forEach(info => {
            const cloneNode = topCloneNode.getChildByName(info.name);
            if (!cloneNode || !cc.isValid(cloneNode)) {
                return;
            }

            if (info.path === destPath) {
                destNode = cloneNode;
            }
        });
        return { destNode, nodes };
    }

    private destroyTaskRewardTopTargetCopies(nodes: cc.Node[] | undefined, delay = 0) {
        nodes?.forEach(node => {
            if (!cc.isValid(node)) {
                return;
            }

            if (delay <= 0) {
                node.destroy();
                return;
            }

            cc.Tween.stopAllByTarget(node);
            cc.tween(node)
                .delay(delay)
                .call(() => {
                    if (cc.isValid(node)) {
                        node.destroy();
                    }
                })
                .start();
        });
    }

    private disableTaskRewardTargetCloneComponents(node: cc.Node) {
        const widget = node.getComponent(cc.Widget);
        if (widget) {
            widget.enabled = false;
        }
        const button = node.getComponent(cc.Button);
        if (button) {
            button.interactable = false;
            button.enabled = false;
        }
        node.children.forEach(child => this.disableTaskRewardTargetCloneComponents(child));
    }

    private rollTaskRewardTopTargetNum(node: cc.Node, itemId: number) {
        const label = node.getChildByName('Bg')?.getChildByName('num')?.getComponent(cc.Label);
        if (!label || !cc.isValid(label.node)) {
            return;
        }

        const formatter =
            itemId === Items.Coin ? this.formatTaskRewardCoinNum.bind(this) : this.formatTaskRewardInteger.bind(this);
        const start = this.parseTaskRewardTopNum(label.string);
        const target = this.getPlayerManagerItemNum(itemId);
        if (Math.round(start) === Math.round(target)) {
            label.string = formatter(target);
            return;
        }

        let elapsed = 0;
        const updateLabel = (dt: number) => {
            if (!cc.isValid(this.node) || !cc.isValid(label.node)) {
                this.unschedule(updateLabel);
                return;
            }

            elapsed += dt;
            const ratio = Math.min(elapsed / UITaskDetailUICtrl.TaskRewardTopNumberRollDuration, 1);
            const currValue = start + (target - start) * ratio;
            label.string = formatter(currValue);
            if (ratio >= 1) {
                label.string = formatter(target);
                this.unschedule(updateLabel);
            }
        };
        this.schedule(updateLabel, 0);
    }

    private getPlayerManagerItemNum(itemId: number) {
        const item = this.gameModel.playerManager.items.find(v => Number(v['id']) === itemId);
        return Math.max(0, Math.floor(Number(item?.['num']) || 0));
    }

    private parseTaskRewardTopNum(text: string) {
        const rawText = text || '';
        const value = Number(rawText.replace(/[^\d.-]/g, ''));
        if (isNaN(value)) {
            return 0;
        }
        if (rawText.indexOf('亿') >= 0) {
            return value * 100000000;
        }
        if (rawText.indexOf('万') >= 0) {
            return value * 10000;
        }
        return value;
    }

    private formatTaskRewardInteger(value: number) {
        return Math.round(value).toString();
    }

    private formatTaskRewardCoinNum(value: number) {
        return util.formatToWan(Math.round(value));
    }

    private getTaskRewardItemEffectConfig(itemId: number) {
        if (itemId === Items.Power) {
            return { path: GameBoardEffect.RewardPowerEffectPath, destPath: 'top/itemNum' };
        }
        if (itemId === Items.Coin) {
            return { path: GameBoardEffect.RewardCoinEffectPath, destPath: 'top/itemNum2' };
        }
        if (itemId === Items.Gem) {
            return { path: GameBoardEffect.RewardGemEffectPath, destPath: 'top/itemNum3' };
        }
        return undefined;
    }

    private getGameNodeByPath(path: string) {
        let node = UIManager.Instance.GetUIView(UIName.UIGame);
        const names = path.split('/');
        for (const name of names) {
            if (!node || !cc.isValid(node)) {
                return undefined;
            }
            node = node.getChildByName(name);
        }
        return node || undefined;
    }

    private fadeDestroyTaskRewardFlyNode(node: cc.Node | undefined, delay: number) {
        if (!node || !cc.isValid(node)) {
            return;
        }

        cc.Tween.stopAllByTarget(node);
        cc.tween(node)
            .delay(delay)
            .to(0.12, { opacity: 0 })
            .call(() => {
                if (cc.isValid(node)) {
                    node.destroy();
                }
            })
            .start();
    }

    private getNodeWorldScale(node: cc.Node) {
        let scaleX = 1;
        let scaleY = 1;
        let curNode: cc.Node | null = node;
        while (curNode && cc.isValid(curNode)) {
            scaleX *= curNode.scaleX;
            scaleY *= curNode.scaleY;
            curNode = curNode.parent;
        }
        return cc.v2(scaleX, scaleY);
    }

    private copyTaskRewardNodeToFinishNode(rewardNode: cc.Node, finishNode: cc.Node) {
        const rewardText = rewardNode.getChildByName('text')?.getComponent(cc.Label);
        const finishText = finishNode.getChildByName('text')?.getComponent(cc.Label);
        if (rewardText && finishText) {
            finishText.string = rewardText.string;
        }

        const rewardIcon = rewardNode.getChildByName('icon_mrrw03')?.getComponent(cc.Sprite);
        const finishIcon = finishNode.getChildByName('icon_mrrw03')?.getComponent(cc.Sprite);
        if (rewardIcon?.spriteFrame && finishIcon) {
            finishIcon.spriteFrame = rewardIcon.spriteFrame;
            finishIcon.node.active = true;
        }
    }

    taskPoint(animateProgress: boolean = true) {
        const taskData = this.gameModel.taskPoint;
        const HttpDailyReward = NetConfig.getInstance().dailyRewardData;
        const pointRewards = HttpDailyReward.filter(v => v['type'] === 1).sort((a, b) => a['point'] - b['point']);
        const currPoint = taskData['point'];
        this.playTaskPointProgress(taskData['point'], animateProgress);

        pointRewards.slice(0, 5).forEach((v: daily_reward, i: number) => {
            this.getChildByUrl(`bg/lineT${i + 1}`).getComponent(cc.Label).string = v['point'].toString();
            if (i < 4) {
                const iconNode = this.getChildByUrl(`bg/icon${i + 1}`);
                const doc = this.gameModel.TbItem.get(v['show_reward'])?.document;
                const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                    v['show_reward'].toString(),
                    doc,
                );
                if (spriteFrame) {
                    iconNode.getComponent(cc.Sprite).spriteFrame = spriteFrame;
                }
                iconNode.getChildByName('num').active = v['show_number'] === 1;
                iconNode.getChildByName('num').getComponent(cc.Label).string = v?.['reward']?.[0]?.['Num'].toString();
                const tipNode = iconNode.getChildByName('tip');
                const showTip = v['show_number'] !== 1;
                tipNode.active = showTip;
                iconNode.targetOff(this);
                if (showTip) {
                    iconNode.on('click', this.onClickTip.bind(this, v['show_reward']), this);
                }
                tipNode.targetOff(this);
                tipNode.on('click', this.onClickTip.bind(this, v['show_reward']), this);

                this.setTaskPointRewardReachedState(iconNode, currPoint >= v['point']);
                this.setTaskRewardReachedState(tipNode, currPoint >= v['point']);
            }
        });
        this.refreshTipDetailContent();

        const starPresentation = this.getTaskStarPresentation();
        this.refreshTaskStarBoxes(starPresentation.starCount);
        this.setTaskRewardReachedState(this.getChildByUrl('bottomBg/big'), starPresentation.finalBoxReached);

        const maxPoint = pointRewards[pointRewards.length - 1]?.['point'] || 0;
        this.setTaskPointRewardReachedState(
            this.getChildByUrl('bg/Sprite/mrrw_07'),
            maxPoint > 0 && currPoint >= maxPoint,
        );
        this.setTaskRewardReachedState(
            this.getChildByUrl('bg/Sprite/mrrw_07/tip'),
            maxPoint > 0 && currPoint >= maxPoint,
        );
    }

    private refreshTaskStarBoxes(starCount: number) {
        const reachedCount = Math.max(0, Math.min(3, Math.floor(Number(starCount) || 0)));
        for (let index = 1; index <= 3; index++) {
            const chooseNode = this.getChildByUrl(`bottomBg/bg${index}/choose`);
            if (chooseNode) {
                chooseNode.active =
                    index <= reachedCount ||
                    this.taskStarPresentation?.pending?.targets.some(
                        target => target.index === index && target.arrived,
                    ) === true;
            }
        }
    }

    private setTaskRewardReachedState(node: cc.Node, reached: boolean) {
        node.opacity = reached ? 128 : 255;
        const trueNode = node.getChildByName('true');
        if (trueNode) {
            trueNode.active = reached;
        }
    }

    private setTaskPointRewardReachedState(node: cc.Node, reached: boolean) {
        node.opacity = 255;
        node.color = reached ? cc.color(150, 150, 150) : cc.color(255, 255, 255);
        const trueNode = node.getChildByName('true');
        if (trueNode) {
            trueNode.active = reached;
        }
    }

    private playTaskPointProgress(targetPoint: number, animate: boolean = true) {
        const pointLabel = this.getChildByUrl('bg/myLine').getComponent(cc.Label);
        const progressSprite = this.getChildByUrl('bg/Sprite/mrrw_02').getComponent(cc.Sprite);
        const endPoint = Math.max(0, Math.floor(targetPoint));
        if (this.displayTaskPoint === undefined) {
            this.displayTaskPoint = this.getLocalTaskPoint(endPoint);
        }
        const startPoint = this.displayTaskPoint;
        const startProgress = this.getTaskPointProgress(startPoint);
        const endProgress = this.getTaskPointProgress(endPoint);

        if (this.taskPointTweenState) {
            cc.Tween.stopAllByTarget(this.taskPointTweenState);
            this.taskPointTweenState = undefined;
        }

        if (!animate) {
            pointLabel.string = Math.floor(startPoint).toString();
            progressSprite.fillRange = startProgress;
            return;
        }

        if (startPoint >= endPoint) {
            this.displayTaskPoint = endPoint;
            pointLabel.string = endPoint.toString();
            progressSprite.fillRange = endProgress;
            this.saveLocalTaskPoint(endPoint);
            return;
        }

        pointLabel.string = Math.floor(startPoint).toString();
        progressSprite.fillRange = startProgress;
        this.saveLocalTaskPoint(startPoint);
        this.taskPointTweenState = { ratio: 0 };
        cc.tween(this.taskPointTweenState)
            .to(
                0.8,
                { ratio: 1 },
                {
                    easing: 'linear',
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const nextRatio = start + (end - start) * ratio;
                        const currPoint = startPoint + (endPoint - startPoint) * nextRatio;
                        const currProgress = startProgress + (endProgress - startProgress) * nextRatio;
                        this.displayTaskPoint = currPoint;
                        pointLabel.string = Math.floor(currPoint).toString();
                        progressSprite.fillRange = currProgress;
                        return nextRatio;
                    },
                },
            )
            .call(() => {
                this.displayTaskPoint = endPoint;
                pointLabel.string = endPoint.toString();
                progressSprite.fillRange = endProgress;
                this.saveLocalTaskPoint(endPoint);
                this.taskPointTweenState = undefined;
            })
            .start();
    }

    private getLocalTaskPoint(defaultPoint: number) {
        const value = Number(localStorage.getItem(UITaskDetailUICtrl.TaskPointLocalStorageKey));
        if (isNaN(value)) {
            return defaultPoint;
        }

        return Math.max(0, Math.floor(value));
    }

    private saveLocalTaskPoint(point: number) {
        localStorage.setItem(UITaskDetailUICtrl.TaskPointLocalStorageKey, Math.max(0, Math.floor(point)).toString());
    }

    private clearLocalTaskPoint() {
        localStorage.removeItem(UITaskDetailUICtrl.TaskPointLocalStorageKey);
    }

    private getTaskPointProgress(point: number) {
        const dailyReward = NetConfig.getInstance()
            .dailyRewardData.filter(v => v['type'] === 1)
            .sort((a, b) => a['point'] - b['point']);
        if (dailyReward.length === 0) {
            return 0;
        }

        const pre = 1 / dailyReward.length;
        const pointNum = Math.max(0, point);
        const completedCount = dailyReward.filter(v => v['point'] <= pointNum).length;
        const prevPoint = dailyReward.filter(v => v['point'] <= pointNum).pop()?.['point'] || 0;
        const nextPoint = dailyReward.find(v => v['point'] > pointNum)?.['point'] || prevPoint;
        if (nextPoint <= prevPoint) {
            return Math.min(1, pre * completedCount);
        }

        return Math.min(1, pre * completedCount + ((pointNum - prevPoint) / (nextPoint - prevPoint)) * pre);
    }

    private onClickTip(itemid: number) {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.gameModel.netStage(itemid);
    }

    /** 空投倒计时回调：更新剩余时间，到期后清理定时器并关闭弹窗。 */
    _taskTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const taskTimerId = this.gameModel.playerManager.getItemTimerId(Items.Task);
        timestampIds.forEach((element: string) => {
            if (element === taskTimerId) {
                const time = Math.ceil(data.remaining);
                this.getChildByUrl('bg/time').getComponent(cc.Label).string = util.formatTimeZ(time, false);
                if (time === 0) {
                    this.clearLocalTaskPoint();
                    this.gameModel.playerManager.clearIdTimestamp([taskTimerId]);
                    this.onskipBtnClick();
                }
            }
        });
    }

    /** 关闭详情弹窗。 */
    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UITaskDetail);
        });
    }
}
