import HttpManager from '../../FrameWork/manager/HttpManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import {
    ServiceName,
    GuideActivityOrderActions,
    GuideTriggerDaySignExtraID,
    GuideTriggerDaySignID,
    GuideTriggerPowerBuyID,
    GuideTriggerMaxEnergyID,
    GuideTriggerLongOrderID,
    GuideTriggerOrderItemDetailActionID,
    GuideTriggerOrderItemDetailID,
    GuideTriggerShopID,
    GuideTriggerWarehouseID,
    GuideTriggerFreeBuildID,
    GuideTriggerAreaUnlockNoticeID,
    GuideType,
    Items,
    LevelLock,
    ModelName,
    NetRequestCode,
} from '../Config/Constant';
import { UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { GameGuideBoardCell, GameGuideInteractionRule } from '../Config/Constant';
import { GuideIDs } from '../Guide/MainLineTask';
import type { TBGlobal, TBGuideTriggerItem } from '../Config/JsonTypes';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import DataManager from '../Manager/DataManager';
import { type ErrorResponse, type GuideCommonOpenData } from '../Config/types';
import { IDataModel } from '../../FrameWork/IDataModel';
import type MapDataModel from './MapDataModel';
import type TaskDataModel from './TaskDataModel';

export type MainTriggerGuideOpenData = {
    guideTriggerID?: number;
    guideTriggerId?: number;
    guideTriggerCount?: number;
};

export type GuideTriggerRequestResult = {
    id: number;
    success: boolean;
};

export type GuideRequestFailure = {
    id: number;
    isTrigger: boolean;
};

type GuideTargetResolver = () => cc.Node[] | null | undefined;

type GuideTriggerWaiter = {
    id: number;
    isClientGuide?: boolean;
    isHostValid: () => boolean;
    resolve: (token: number) => void;
};

type GuideTriggerSession = {
    token: number;
    id: number;
    isClientGuide?: boolean;
    node?: cc.Node;
    continuationHostUI?: string;
};

type GuideTargetResolverState = {
    owner: cc.Component;
    resolver: GuideTargetResolver;
};

export default class GuideDataModel extends IDataModel {
    private guide: string = '1';
    mainLinkGuideID = [
        GuideIDs.LineTask,
        GuideIDs.BuildCompleteDialogue,
        GuideIDs.MainGameBtn,
        GuideIDs.SecondLineTask,
        GuideIDs.SecondMainGameBtn,
    ].map(id => String(id));
    isSkip = false;
    private linearGuideDisabledForCurrentSession = false;
    private guideInteractionRule?: GameGuideInteractionRule;
    private waitingForGeneratorUpgradePopup = false;
    private guideLockedBoardGitemid = 0;
    private pendingGuideIds = new Set<string>();
    private pendingGuideTriggerIds = new Set<number>();
    private guideTriggerWaiters: GuideTriggerWaiter[] = [];
    private guideTriggerSession?: GuideTriggerSession;
    private guideTriggerToken = 0;
    private disabledGuideTriggerIds = new Set<number>();
    private secondMainTaskRewardPresentationFinished = false;
    private mainTriggerGuideOpenData?: MainTriggerGuideOpenData;
    private popupSleepGuideTriggerId = 0;
    private areaUnlockAnimationActive = false;
    private areaUnlockDialogueActive = false;
    private areaUnlockDialogueAreaID = 0;
    private mainMapReady = false;
    private miniAreaSyncReady = false;
    private pendingOpenedMiniAreaGuideID = 0;
    private buildProgressActive = false;
    private mainTaskRewardPresentationActive = false;

    private guideTargetResolvers = new Map<string, GuideTargetResolverState>();

    constructor() {
        super();

        this.addUIEventListener(UIEventName.GuideActive, this.guideTransfrom, this);
        this.addUIEventListener(UIEventName.levelChanged, this.onLevelChanged, this);
        this.addUIEventListener(UIEventName.UIGame_setPower, this.onPowerChanged, this);
        this.addUIEventListener(UIEventName.UIGuideCommon_RequestGuideStep, this.requestGuideTriggerStep, this);
        this.addUIEventListener(UIEventName.UIDaySign_Loaded, this.onDaySignLoaded, this);
        this.addUIEventListener(UIEventName.UIMain_Loaded, this.onMainLoaded, this);
        this.addUIEventListener(UIEventName.UIOpen_closed, this.onUIOpenClosed, this);
        this.addUIEventListener(UIEventName.Map_BuildingsLoading, this.onMainLoading, this);
        this.addUIEventListener(
            UIEventName.MainTaskGuide_RewardPresentationFinished,
            this.onMainTaskRewardPresentationFinishedForGuide,
            this,
        );
        this.addUIEventListener(UIEventName.Map_MainTaskProgressChanged, this.onMapProgressChanged, this);
        this.addUIEventListener(UIEventName.MainTaskInfo_Updated, this.onMainTaskInfoUpdated, this);
        this.addUIEventListener(UIEventName.Map_BuildProgressStarted, this.onBuildProgressStarted, this);
        this.addUIEventListener(UIEventName.Map_BuildProgressFinished, this.onBuildProgressFinished, this);
        this.addUIEventListener(
            UIEventName.MainTaskGuide_RewardPresentationStarted,
            this.onMainTaskRewardPresentationStarted,
            this,
        );
        this.addUIEventListener(
            UIEventName.MainTaskGuide_RewardPresentationFinished,
            this.onMainTaskRewardPresentationFinished,
            this,
        );
        this.addUIEventListener(UIEventName.AreaLock_Click, this.onAreaUnlockRequested, this);
        this.addUIEventListener(UIEventName.AreaLock_BuyFailed, this.onAreaUnlockFailed, this);
        this.addUIEventListener(UIEventName.Map_AreaUnlockFxStarted, this.onAreaUnlockFxStarted, this);
        this.addUIEventListener(UIEventName.Map_AreaUnlockFxFinished, this.onAreaUnlockFxFinished, this);
        this.addUIEventListener(UIEventName.UIAreaUnlockDialogue_Completed, this.onAreaUnlockDialogueCompleted, this);
        this.addUIEventListener(UIEventName.Map_MiniAreaOpened, this.onMiniAreaOpened, this);
        this.addUIEventListener(UIEventName.Map_MiniAreaSyncFinished, this.onMiniAreaSyncFinished, this);
        this.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onGuideTriggerRequestFinished, this);
    }

    onPowerChanged(data?: { newPower: number }) {
        if (data && data.newPower <= 0) {
            this.showGuideTrigger(GuideTriggerPowerBuyID);
        }
    }

    guideTransfrom() {
        if (this.linearGuideDisabledForCurrentSession) {
            return;
        }

        if (this.mainLinkGuideID.includes(this.guide)) {
            const jsonData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(Number(this.guide));
            if (jsonData?.jump === 1) {
                if (UIManager.Instance.GetUIView(UIName.UIGame)) {
                    this.emitUI(UIControllerName.UIController_UIMainGuide);
                    return;
                }
            } else {
                this.emitUI(UIControllerName.UIController_UIMainGuide);
                return;
            }
        }

        if (PlayerManager.getInstance().getItemNum(Items.Power) <= 0) {
            this.showGuideTrigger(GuideTriggerPowerBuyID);
        }
    }

    setGuideValue(value: string) {
        if (value !== String(GuideIDs.GeneratorUpgradeDialogue)) {
            this.waitingForGeneratorUpgradePopup = false;
        } else if (this.guide === '4') {
            this.waitingForGeneratorUpgradePopup = true;
        }
        this.guide = value;
        if (this.isLinearGuideCompleted()) this.scheduleGuideTriggerCandidates();
        if (value !== '8' && value !== '9') {
            this.clearGuideBoardPieceLock();
        }
    }

    getGuideValue() {
        if (this.isSkip || this.linearGuideDisabledForCurrentSession) {
            return '0';
        }
        return this.guide;
    }

    public isLinearGuideCompleted(): boolean {
        const guideValue = Number(this.guide);
        return (
            Number.isFinite(guideValue) &&
            guideValue >= ServiceLocator.get<IJsonService>(ServiceName.Json).getLinearGuideCompletedValue()
        );
    }

    public isLinearGuideDisabled(): boolean {
        return this.linearGuideDisabledForCurrentSession;
    }

    public disableLinearGuideForCurrentSession(): void {
        this.linearGuideDisabledForCurrentSession = true;
        this.waitingForGeneratorUpgradePopup = false;
        this.clearGuideInteractionRule();
        this.clearGuideBoardPieceLock();
    }

    setGuideInteractionRule(rule?: GameGuideInteractionRule) {
        if (!rule || (rule.clickCells.length === 0 && rule.dragCells.length === 0)) {
            this.clearGuideInteractionRule();
            return;
        }

        this.guideInteractionRule = {
            clickCells: this.cloneGuideCells(rule.clickCells),
            dragCells: this.cloneGuideCells(rule.dragCells),
            dragWorldBounds: rule.dragWorldBounds ? { ...rule.dragWorldBounds } : undefined,
            mergeOnly: rule.mergeOnly,
            guideTriggerId: rule.guideTriggerId,
            warehouseEnabled: rule.warehouseEnabled,
            selectionOnly: rule.selectionOnly,
        };
    }

    getGuideInteractionRule() {
        if (
            this.waitingForGeneratorUpgradePopup &&
            Number(this.getGuideValue()) === GuideIDs.GeneratorUpgradeDialogue
        ) {
            return { clickCells: [], dragCells: [], selectionOnly: true };
        }
        return this.guideInteractionRule || this.getDefaultGuideInteractionRule();
    }

    public finishGeneratorUpgradePopupWait(guideID?: number): void {
        if (guideID === GuideIDs.GeneratorUpgradeDialogue) {
            this.waitingForGeneratorUpgradePopup = false;
        }
    }

    public hasGuideTrigger(id: number): boolean {
        const guideTriggerId = Number(id || 0);
        return (
            this.isLinearGuideCompleted() &&
            guideTriggerId > 0 &&
            !this.disabledGuideTriggerIds.has(guideTriggerId) &&
            PlayerManager.getInstance().guideTrigger.some(id => Number(id) === guideTriggerId)
        );
    }

    /** 在加载 prefab 前占位，所有宿主共用同一条队列。 */
    public acquireGuideTrigger(
        id: number,
        isHostValid: () => boolean,
        isClientGuide: boolean = false,
    ): Promise<number> {
        const eligible = isClientGuide ? this.getPendingClientGuide() === id : this.hasGuideTrigger(id);
        if (!eligible || !isHostValid()) return Promise.resolve(0);
        return new Promise(resolve => {
            this.guideTriggerWaiters.push({ id, isClientGuide, isHostValid, resolve });
            this.scheduleGuideTriggerQueue();
        });
    }

    public bindGuideTriggerNode(token: number, node: cc.Node): boolean {
        if (this.guideTriggerSession?.token !== token) return false;
        this.guideTriggerSession.node = node;
        return true;
    }

    public isGuideTriggerSession(token: number): boolean {
        return this.guideTriggerSession?.token === token;
    }

    public isGuideTriggerActive(id: number): boolean {
        return (
            this.isLinearGuideCompleted() &&
            !this.guideTriggerSession?.isClientGuide &&
            this.guideTriggerSession?.id === Number(id)
        );
    }

    public getPendingClientGuide(): number {
        if (!this.isLinearGuideCompleted()) return 0;
        return (
            PlayerManager.getInstance()
                .getGuideClient()
                .find(orderId => [35, 36, 37, 38].includes(orderId)) || 0
        );
    }

    public hasPendingGuideTrigger(): boolean {
        return (
            !!this.guideTriggerSession ||
            this.guideTriggerWaiters.length > 0 ||
            this.pendingGuideTriggerIds.size > 0 ||
            this.getPendingClientGuide() > 0 ||
            this.getPendingActionGuide() > 0
        );
    }

    public keepGuideTriggerForTransition(options: {
        id: number;
        guideNode: cc.Node;
        hostUI: string;
        owner: cc.Node;
    }): void {
        const session = this.guideTriggerSession;
        if (!session || session.id !== options.id || session.node !== options.guideNode) return;
        session.continuationHostUI = options.hostUI;
        session.node = options.owner;
    }

    public releaseGuideTrigger(token: number): void {
        if (this.guideTriggerSession?.token !== token) return;
        const session = this.guideTriggerSession;
        if (session.continuationHostUI) {
            const nextHost = UIManager.Instance.GetUIView(session.continuationHostUI);
            if (nextHost && cc.isValid(nextHost, true)) session.node = nextHost;
            if (session.node && cc.isValid(session.node, true)) return;
        }
        this.guideTriggerSession = undefined;
        if (session.id === GuideTriggerAreaUnlockNoticeID) {
            this.emitUI(UIEventName.GuideTrigger_AreaUnlockNoticeFinished);
        }
        this.scheduleGuideTriggerQueue();
        this.scheduleGuideTriggerCandidates();
    }

    private scheduleGuideTriggerQueue(): void {
        this.unschedule(this.updateGuideTriggerQueue);
        this.scheduleOnce(this.updateGuideTriggerQueue, 0);
    }

    private updateGuideTriggerQueue(): void {
        this.guideTriggerWaiters = this.guideTriggerWaiters.filter(waiter => {
            if (this.isGuideWaiterValid(waiter)) return true;
            waiter.resolve(0);
            return false;
        });
        const session = this.guideTriggerSession;
        const node = session?.node;
        if (node && !cc.isValid(node, true) && session) {
            this.releaseGuideTrigger(session.token);
        }
        // 跨业务页面的下一子步骤继续当前引导，不排到其他触发 ID 后面。
        const continuationSession = this.guideTriggerSession;
        if (continuationSession?.continuationHostUI && this.pendingGuideTriggerIds.size === 0) {
            const index = this.guideTriggerWaiters.findIndex(
                waiter => !waiter.isClientGuide && waiter.id === continuationSession.id,
            );
            if (index >= 0) {
                const waiter = this.guideTriggerWaiters.splice(index, 1)[0];
                const token = ++this.guideTriggerToken;
                this.guideTriggerSession = {
                    token,
                    id: waiter.id,
                    isClientGuide: waiter.isClientGuide,
                };
                waiter.resolve(token);
            }
        }
        // 上报成功但仍显示，或已关闭但上报未返回，都不能启动下一个。
        if (!this.guideTriggerSession && this.pendingGuideTriggerIds.size === 0) {
            while (this.guideTriggerWaiters.length > 0) {
                const game = UIManager.Instance.GetUIView(UIName.UIGame);
                const clientGuideId = game?.activeInHierarchy ? this.getPendingClientGuide() : 0;
                const actionGuideId = game?.activeInHierarchy ? this.getPendingActionGuide() : 0;
                const priorityGuideId = clientGuideId || actionGuideId;
                const handoffIndex = this.guideTriggerWaiters.findIndex(
                    waiter => waiter.id === priorityGuideId && !!waiter.isClientGuide === !!clientGuideId,
                );
                // 局内先完成本地提示和 action 引导，目标准备期间也不让普通触发引导抢先。
                if (priorityGuideId && handoffIndex < 0) break;
                const priorityIndex =
                    handoffIndex >= 0
                        ? handoffIndex
                        : this.guideTriggerWaiters.findIndex(waiter => waiter.id === GuideTriggerMaxEnergyID);
                const waiter = this.guideTriggerWaiters.splice(Math.max(0, priorityIndex), 1)[0];
                if (!this.isGuideWaiterValid(waiter)) {
                    waiter.resolve(0);
                    continue;
                }
                const token = ++this.guideTriggerToken;
                this.guideTriggerSession = {
                    token,
                    id: waiter.id,
                    isClientGuide: waiter.isClientGuide,
                };
                waiter.resolve(token);
                break;
            }
        }
        if (this.guideTriggerSession || this.guideTriggerWaiters.length > 0) {
            this.unschedule(this.updateGuideTriggerQueue);
            this.scheduleOnce(this.updateGuideTriggerQueue, 0.1);
        }
    }

    private isGuideWaiterValid(waiter: GuideTriggerWaiter): boolean {
        const eligible = waiter.isClientGuide
            ? this.getPendingClientGuide() === waiter.id
            : this.hasGuideTrigger(waiter.id);
        return eligible && waiter.isHostValid();
    }

    private scheduleGuideTriggerCandidates(): void {
        this.unschedule(this.refreshGuideTriggerCandidates);
        this.scheduleOnce(this.refreshGuideTriggerCandidates, 0);
    }

    private refreshGuideTriggerCandidates(): void {
        if (
            !this.isLinearGuideCompleted() ||
            this.guideTriggerSession ||
            this.pendingGuideTriggerIds.size > 0 ||
            this.guideTriggerWaiters.length > 0
        )
            return;
        this.emitUI(UIEventName.GuideTrigger_Available);
        const main = UIManager.Instance.GetUIView(UIName.UIMain);
        const game = UIManager.Instance.GetUIView(UIName.UIGame);
        if (!main?.activeInHierarchy || game?.activeInHierarchy) return;
        const sign = UIManager.Instance.GetUIView(UIName.UIDaySign);
        if (sign?.activeInHierarchy) {
            this.onDaySignLoaded();
            return;
        }
        if (this.tryShowPendingMiniAreaGuide() || this.tryShowAreaUnlockGuide()) return;
        this.onLevelChanged({
            oldLevel: PlayerManager.getInstance().level,
            newLevel: PlayerManager.getInstance().level,
        });
        this.onPowerChanged({ newPower: PlayerManager.getInstance().getItemNum(Items.Power) });
    }

    public disableGuideTriggerForCurrentSession(id: number): void {
        const guideTriggerId = Number(id || 0);
        if (!guideTriggerId) {
            return;
        }

        this.disabledGuideTriggerIds.add(guideTriggerId);
        const openData = this.mainTriggerGuideOpenData;
        if (Number(openData?.guideTriggerID || openData?.guideTriggerId || 0) === guideTriggerId) {
            this.mainTriggerGuideOpenData = undefined;
        }
    }

    public enableGuideTriggerForCurrentSession(id: number): void {
        const guideTriggerId = Number(id || 0);
        if (guideTriggerId > 0) {
            this.disabledGuideTriggerIds.delete(guideTriggerId);
        }
    }

    public showGuideTrigger(id: number): boolean {
        const guideTriggerId = Number(id || 0);
        const hasGuideTrigger = this.hasGuideTrigger(guideTriggerId);
        const pending = this.pendingGuideTriggerIds.has(guideTriggerId);
        const alreadyRequested =
            this.guideTriggerSession?.id === guideTriggerId ||
            this.guideTriggerWaiters.some(waiter => waiter.id === guideTriggerId);
        if (!hasGuideTrigger || pending || alreadyRequested) {
            return false;
        }

        this.emitUI(UIControllerName.UIController_UIMainTriggerGuide, { guideTriggerID: guideTriggerId });
        return true;
    }

    public setMainTriggerGuideOpenData(data?: MainTriggerGuideOpenData): void {
        this.mainTriggerGuideOpenData = data;
    }

    public consumeMainTriggerGuideOpenData(): MainTriggerGuideOpenData | undefined {
        const data = this.mainTriggerGuideOpenData;
        this.mainTriggerGuideOpenData = undefined;
        return data;
    }

    clearGuideInteractionRule() {
        this.guideInteractionRule = undefined;
    }

    public lockGuideBoardPiece(gitemid: number): void {
        this.guideLockedBoardGitemid = Math.max(0, Number(gitemid) || 0);
    }

    public clearGuideBoardPieceLock(): void {
        this.guideLockedBoardGitemid = 0;
    }

    public isGuideBoardPieceLocked(gitemid: number): boolean {
        const targetGitemid = Number(gitemid) || 0;
        return targetGitemid > 0 && targetGitemid === this.guideLockedBoardGitemid;
    }

    private isMainViewActiveForShopGuide(): boolean {
        const main = UIManager.Instance.GetUIView(UIName.UIMain);
        const game = UIManager.Instance.GetUIView(UIName.UIGame);
        const mistGame = UIManager.Instance.GetUIView(UIName.UIGameMist);
        const miningGame = UIManager.Instance.GetUIView(UIName.UIGameMining);
        const mist2Game = UIManager.Instance.GetUIView(UIName.UIGameMist2);
        return (
            !!main?.activeInHierarchy &&
            !game?.activeInHierarchy &&
            !mistGame?.activeInHierarchy &&
            !miningGame?.activeInHierarchy &&
            !mist2Game?.activeInHierarchy
        );
    }

    private tryShowShopGuideTrigger(level: number): void {
        if (this.isShopOpen(level) && this.isMainViewActiveForShopGuide()) {
            this.showGuideTrigger(GuideTriggerShopID);
        }
    }

    private onLevelChanged(data: { oldLevel: number; newLevel: number }): void {
        this.tryShowShopGuideTrigger(data.newLevel);
    }

    private onUIOpenClosed(): void {
        this.scheduleOnce(() => this.tryShowShopGuideTrigger(PlayerManager.getInstance().level), 0);
    }

    private onDaySignLoaded(): void {
        if (this.showGuideTrigger(GuideTriggerDaySignID)) {
            return;
        }

        this.showGuideTrigger(GuideTriggerDaySignExtraID);
    }

    private onMainLoaded(): void {
        this.mainMapReady = true;
        this.tryShowShopGuideTrigger(PlayerManager.getInstance().level);
        if (this.areaUnlockAnimationActive) {
            return;
        }

        this.tryShowPendingMiniAreaGuide();
        this.tryShowAreaUnlockGuide();
    }

    private onMapProgressChanged(): void {
        if (!this.mainMapReady || this.areaUnlockAnimationActive) {
            return;
        }

        this.tryShowPendingMiniAreaGuide();
        this.tryShowAreaUnlockGuide();
    }

    private onMainTaskInfoUpdated(): void {
        this.tryShowAreaUnlockGuide();
    }

    private onAreaUnlockFxStarted(): void {
        this.areaUnlockAnimationActive = true;
    }

    private onMainLoading(): void {
        this.mainMapReady = false;
        this.miniAreaSyncReady = false;
        this.pendingOpenedMiniAreaGuideID = 0;
        this.buildProgressActive = false;
        this.mainTaskRewardPresentationActive = false;
    }

    private onBuildProgressStarted(): void {
        this.buildProgressActive = true;
    }

    private onBuildProgressFinished(): void {
        this.buildProgressActive = false;
        this.tryShowPendingMiniAreaGuide();
        this.tryShowAreaUnlockGuide();
    }

    private onGuideTriggerRequestFinished(data?: GuideTriggerRequestResult): void {
        if (Number(data?.id) !== GuideTriggerAreaUnlockNoticeID || !data?.success) {
            return;
        }

        if (!this.tryShowPendingMiniAreaGuide()) {
            this.tryShowAreaUnlockGuide();
        }
    }

    private onMainTaskRewardPresentationStarted(): void {
        this.mainTaskRewardPresentationActive = true;
    }

    private onMainTaskRewardPresentationFinished(): void {
        this.mainTaskRewardPresentationActive = false;
        this.tryShowPendingMiniAreaGuide();
        this.tryShowAreaUnlockGuide();
    }

    private onAreaUnlockRequested(): void {
        this.areaUnlockAnimationActive = true;
    }

    private onAreaUnlockFailed(): void {
        this.areaUnlockAnimationActive = false;
        this.tryShowPendingMiniAreaGuide();
        this.tryShowAreaUnlockGuide();
    }

    private onAreaUnlockFxFinished(data?: { areaID: number }): void {
        this.areaUnlockAnimationActive = false;
        const areaID = Number(data?.areaID);
        if (Number.isInteger(areaID) && areaID > 0) {
            this.areaUnlockDialogueActive = true;
            this.areaUnlockDialogueAreaID = areaID;
            this.emitUI(UIControllerName.UIController_UIAreaUnlockDialogue, { areaID });
            return;
        }

        this.tryShowPendingMiniAreaGuide();
        this.tryShowAreaUnlockGuide();
    }

    private onAreaUnlockDialogueCompleted(data?: { areaID: number; reason: string }): void {
        const areaID = Number(data?.areaID);
        if (!this.areaUnlockDialogueActive || areaID !== this.areaUnlockDialogueAreaID || !data?.reason) {
            return;
        }

        this.areaUnlockDialogueActive = false;
        this.areaUnlockDialogueAreaID = 0;
        if (areaID === 3) {
            this.tryShowAreaUnlockGuide();
            return;
        }

        this.tryShowPendingMiniAreaGuide();
        this.tryShowAreaUnlockGuide();
    }

    private onMiniAreaSyncFinished(data?: { succeeded: boolean; isInitialSync: boolean }): void {
        this.miniAreaSyncReady = !!data?.succeeded;
        if (this.miniAreaSyncReady && data?.isInitialSync) {
            const miniAreaID = this.getGuideTriggerValue(GuideTriggerLongOrderID);
            this.pendingOpenedMiniAreaGuideID = miniAreaID || 0;
        }
        if (this.miniAreaSyncReady && this.mainMapReady && !this.areaUnlockAnimationActive) {
            this.tryShowPendingMiniAreaGuide();
            this.tryShowAreaUnlockGuide();
        }
    }

    private onMiniAreaOpened(data?: { miniAreaId: number }): void {
        const miniAreaID = this.getGuideTriggerValue(GuideTriggerLongOrderID);
        if (data && data.miniAreaId === miniAreaID) {
            this.pendingOpenedMiniAreaGuideID = data.miniAreaId;
            this.miniAreaSyncReady = true;
            this.tryShowPendingMiniAreaGuide();
        }
    }

    private tryShowPendingMiniAreaGuide(): boolean {
        if (this.pendingOpenedMiniAreaGuideID <= 0) {
            return false;
        }

        const blockedBy: string[] = [];
        if (!this.mainMapReady) blockedBy.push('mainMapNotReady');
        if (!this.miniAreaSyncReady) blockedBy.push('miniAreaSyncNotReady');
        if (this.areaUnlockAnimationActive) blockedBy.push('areaUnlockAnimation');
        if (this.areaUnlockDialogueActive) blockedBy.push('areaUnlockDialogue');
        if (this.buildProgressActive) blockedBy.push('buildProgress');
        if (this.mainTaskRewardPresentationActive) blockedBy.push('mainTaskRewardPresentation');
        if (blockedBy.length > 0) {
            return false;
        }
        if (!this.tryShowLongOrderGuide(this.pendingOpenedMiniAreaGuideID)) {
            return false;
        }

        this.pendingOpenedMiniAreaGuideID = 0;
        return true;
    }

    private tryShowAreaUnlockGuide(): boolean {
        if (this.areaUnlockAnimationActive || this.areaUnlockDialogueActive) {
            return false;
        }

        if (this.tryShowGuide45ForCurrentTask()) {
            return true;
        }

        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (!mapModel) {
            return false;
        }

        const areaGuides = [GuideTriggerFreeBuildID]
            .map(id => ({ id, area: this.getGuideTriggerValue(id) }))
            .filter((guide): guide is { id: number; area: number } => guide.area !== undefined)
            .sort((left, right) => left.area - right.area);
        for (const guide of areaGuides) {
            if (mapModel.area >= guide.area && this.showGuideTrigger(guide.id)) {
                return true;
            }
        }

        return false;
    }

    private tryShowGuide45ForCurrentTask(): boolean {
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel | undefined;
        const taskID = Number(taskModel?.getCurrentLineTaskId()) || 0;
        const taskStatus = Number(taskModel?.curLineTask?.status) || 0;
        const configuredTaskID = this.getGuideTriggerValue(GuideTriggerAreaUnlockNoticeID) || 0;
        const guidePending = this.hasGuideTrigger(GuideTriggerAreaUnlockNoticeID);
        const matchesTask = taskID > 0 && taskID === configuredTaskID && taskStatus === 1;
        if (!guidePending || !matchesTask) {
            return false;
        }

        const blockedBy: string[] = [];
        if (!this.mainMapReady) blockedBy.push('mainMapNotReady');
        if (this.areaUnlockAnimationActive) blockedBy.push('areaUnlockAnimation');
        if (this.areaUnlockDialogueActive) blockedBy.push('areaUnlockDialogue');
        if (this.buildProgressActive) blockedBy.push('buildProgress');
        if (this.mainTaskRewardPresentationActive) blockedBy.push('mainTaskRewardPresentation');
        if (blockedBy.length > 0) {
            return false;
        }

        this.showGuideTrigger(GuideTriggerAreaUnlockNoticeID);
        return true;
    }

    private getGuideTriggerValue(guideTriggerID: number): number | undefined {
        const value = this.getGuideTriggerStepData(guideTriggerID, 1)?.value;
        const parsedValue = Number(value);
        return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : undefined;
    }

    private tryShowLongOrderGuide(miniAreaID: number): boolean {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel | undefined;
        const globalData = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData() as TBGlobal;
        const activeOrderID = mapModel?.buildOrder > 0 ? mapModel.buildOrder : Number(globalData?.long_order || 0);
        const miniAreaOpened = !!taskModel?.isMiniAreaOpened(miniAreaID);
        const orderStateReady = !!mapModel && mapModel.buildOrderState === 1;
        if (
            !this.mainMapReady ||
            !this.miniAreaSyncReady ||
            !miniAreaOpened ||
            !mapModel ||
            !orderStateReady ||
            activeOrderID <= 0
        ) {
            return false;
        }

        return this.showGuideTrigger(GuideTriggerLongOrderID);
    }

    private isShopOpen(level: number): boolean {
        return (
            ServiceLocator.get<IJsonService>(ServiceName.Json)
                .getTbLevel()
                .get(level)
                ?.lock?.includes(LevelLock.shop) || false
        );
    }

    private cloneGuideCells(cells: GameGuideBoardCell[]) {
        return cells.map(cell => ({ y: cell.y, x: cell.x }));
    }

    private getDefaultGuideInteractionRule(): GameGuideInteractionRule | undefined {
        const guide = parseInt(String(this.getGuideValue()), 10) || 0;
        const mergeGuideCells: { [key: number]: GameGuideBoardCell[] } = {
            2: [
                { y: 3, x: 1 },
                { y: 4, x: 1 },
            ],
            3: [
                { y: 4, x: 1 },
                { y: 4, x: 2 },
            ],
            4: [
                { y: 4, x: 2 },
                { y: 4, x: 3 },
            ],
            7: [
                { y: 4, x: 1 },
                { y: 4, x: 2 },
            ],
            8: [
                { y: 4, x: 2 },
                { y: 3, x: 2 },
            ],
        };
        const dragCells = mergeGuideCells[guide];
        if (!dragCells) {
            return undefined;
        }

        return {
            clickCells: [],
            dragCells: this.cloneGuideCells(dragCells),
            mergeOnly: true,
        };
    }

    public netGuild(id = this.guide) {
        const guideId = String(id);
        if (this.pendingGuideIds.has(guideId)) {
            return;
        }
        this.pendingGuideIds.add(guideId);
        //增加id判断
        HttpManager.Instance.request<{ next: string }, { guide: string }>(
            {
                msgId: NetRequestCode.Guide,
                param: { 'guide': guideId },
            },
            res => {
                this.pendingGuideIds.delete(guideId);
                this._onGuildSuccess(res);
            },
            err => {
                this.pendingGuideIds.delete(guideId);
                this._onGuildFailed(err, guideId);
            },
        );
    }

    public netGuideTrigger(id: number, action?: string): boolean {
        const guideTriggerId = Number(id || 0);
        if (!guideTriggerId || this.pendingGuideTriggerIds.has(guideTriggerId)) {
            return false;
        }

        const param: { 'id': number; 'action'?: string } = {
            'id': guideTriggerId,
        };
        if (action !== undefined) {
            param['action'] = action;
        }

        this.pendingGuideTriggerIds.add(guideTriggerId);
        HttpManager.Instance.request<unknown, { id: number; action?: string }>(
            {
                msgId: NetRequestCode.GuideTrigger,
                param,
            },
            () => {
                if (!this.pendingGuideTriggerIds.delete(guideTriggerId)) return;
                this._onGuideTriggerSuccess(guideTriggerId, action);
                this.scheduleGuideTriggerQueue();
                this.scheduleGuideTriggerCandidates();
            },
            err => {
                this.pendingGuideTriggerIds.delete(guideTriggerId);
                this._onGuideTriggerFailed(err, guideTriggerId);
                this.scheduleGuideTriggerQueue();
                this.scheduleGuideTriggerCandidates();
            },
        );
        return true;
    }

    public buildGuideAction(id: number): string | undefined {
        const guideTriggerId = Number(id || 0);
        const guideActions = PlayerManager.getInstance().guideAction;
        if (guideTriggerId === GuideTriggerLongOrderID) {
            return [guideTriggerId, ...guideActions.filter(action => Number(action) !== guideTriggerId)].join(',');
        }
        if (guideTriggerId === GuideTriggerOrderItemDetailID) {
            return guideActions.filter(action => Number(action) !== GuideTriggerOrderItemDetailActionID).join(',');
        }
        const consumedAction = GuideActivityOrderActions[guideTriggerId];
        if (consumedAction) {
            return guideActions.filter(action => Number(action) !== consumedAction).join(',');
        }
        if (guideTriggerId !== GuideType.CoinRace && guideTriggerId !== GuideType.RealPersonPk) {
            return undefined;
        }

        return [guideTriggerId, ...guideActions.filter(id => Number(id) !== guideTriggerId)].join(',');
    }

    public getPendingActivityOrderGuide(): number {
        const guideTriggerId = this.getPendingActionGuide();
        return GuideActivityOrderActions[guideTriggerId] ? guideTriggerId : 0;
    }

    public getPendingOrderItemDetailGuide(): number {
        if (
            this.getPendingActionGuide() !== GuideTriggerOrderItemDetailID ||
            this.hasGuideTrigger(GuideTriggerLongOrderID)
        ) {
            return 0;
        }
        return GuideTriggerOrderItemDetailID;
    }

    public getPendingActionGuide(): number {
        const guideActions = PlayerManager.getInstance().guideAction;
        for (const actionId of guideActions) {
            let guideTriggerId = this.getActivityGameGuideTriggerId(actionId);
            if (Number(actionId) === GuideTriggerOrderItemDetailActionID) {
                guideTriggerId = GuideTriggerOrderItemDetailID;
            }
            if (guideTriggerId && this.hasGuideTrigger(guideTriggerId)) {
                return guideTriggerId;
            }
        }
        return 0;
    }

    public markPopupSleepGuide(actionId: number): boolean {
        const guideTriggerId = this.getActivityGameGuideTriggerId(actionId);
        if (!guideTriggerId || !this.hasGuideTrigger(guideTriggerId) || this.popupSleepGuideTriggerId) {
            return false;
        }

        this.popupSleepGuideTriggerId = guideTriggerId;
        return true;
    }

    public getPopupSleepGuideTriggerId(): number {
        return this.popupSleepGuideTriggerId;
    }

    public consumePopupSleepGuide(guideTriggerId: number): boolean {
        if (!this.popupSleepGuideTriggerId || this.popupSleepGuideTriggerId !== Number(guideTriggerId || 0)) {
            return false;
        }

        this.popupSleepGuideTriggerId = 0;
        return true;
    }

    public cancelPopupSleepGuide(): boolean {
        if (!this.popupSleepGuideTriggerId) {
            return false;
        }

        this.popupSleepGuideTriggerId = 0;
        return true;
    }

    private getActivityGameGuideTriggerId(actionId: number): number {
        const guideId = Object.keys(GuideActivityOrderActions).find(
            id => GuideActivityOrderActions[Number(id)] === Number(actionId),
        );
        return Number(guideId || 0);
    }

    public completeGuideTriggerLocally(id: number): boolean {
        const guideTriggerId = Number(id || 0);
        if (!guideTriggerId) {
            return false;
        }

        const playerManager = PlayerManager.getInstance();
        const unfinishedGuideTriggers = playerManager.guideTrigger;
        playerManager.guideTrigger = unfinishedGuideTriggers.filter(id => Number(id) !== guideTriggerId);
        return playerManager.guideTrigger.length !== unfinishedGuideTriggers.length;
    }

    public advanceGuideLocally(nextGuide: string): void {
        this.setGuideValue(nextGuide);
        this.tryFinishSecondMainTaskRewardGuide();
        if (this.mainLinkGuideID.includes(this.guide)) {
            this.emitUI(UIControllerName.UIController_UIMainGuide);
        }
        this.emitUI(UIEventName.refreshGuide);
    }

    private onMainTaskRewardPresentationFinishedForGuide(): void {
        const guideID = Number(this.guide);
        if (guideID !== GuideIDs.SecondBuyBuildConfirm && guideID !== GuideIDs.SecondMainTaskReward) {
            return;
        }

        this.secondMainTaskRewardPresentationFinished = true;
        this.tryFinishSecondMainTaskRewardGuide();
    }

    private _onGuildSuccess(res: { next: string }): void {
        console.log('_onGuildSuccess:next=', res['next']);
        this.advanceGuideLocally(res['next']);
    }

    private tryFinishSecondMainTaskRewardGuide(): void {
        const guideID = Number(this.guide);
        if (!this.secondMainTaskRewardPresentationFinished || guideID !== GuideIDs.SecondMainTaskReward) {
            return;
        }

        this.secondMainTaskRewardPresentationFinished = false;
        this.netGuild(`${guideID}`);
    }

    private _onGuildFailed(err: ErrorResponse, guideId: string): void {
        if (guideId === '8' || guideId === '9') {
            this.clearGuideBoardPieceLock();
        }
        console.error('_onGuildFailed', err);
        this.emitUI(UIEventName.Guide_RequestFailed, {
            id: Number(guideId || 0),
            isTrigger: false,
        } as GuideRequestFailure);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    private _onGuideTriggerFailed(err: ErrorResponse, id: number): void {
        console.error('_onGuideTriggerFailed', err);
        this.emitUI(UIEventName.GuideTrigger_RequestFinished, { id, success: false } as GuideTriggerRequestResult);
        this.emitUI(UIEventName.Guide_RequestFailed, { id, isTrigger: true } as GuideRequestFailure);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    private _onGuideTriggerSuccess(id: number, action?: string): void {
        if (action !== undefined) {
            PlayerManager.getInstance().setGuideActions(action);
        }
        this.completeGuideTriggerLocally(id);
        if (id === GuideTriggerLongOrderID) {
            // 引导 30 依赖这笔订单。29 上报成功后即激活，进局仍由玩家点击。
            const orderID = this.getGuideTriggerValue(GuideTriggerOrderItemDetailID);
            const map = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
            if (orderID && map?.buildOrder === orderID && map.buildOrderState === 1) {
                map.netStartBuildTask(orderID, false);
            }
        }
        this.emitUI(UIEventName.GuideTrigger_RequestFinished, { id, success: true } as GuideTriggerRequestResult);

        const signView = UIManager.Instance.GetUIView(UIName.UIDaySign);
        if (Number(id) === GuideTriggerDaySignID && signView && signView.activeInHierarchy) {
            this.showGuideTrigger(GuideTriggerDaySignExtraID);
        }
    }

    public clear(): void {
        this.removeUIEventListener(UIEventName.GuideActive, this.guideTransfrom, this);
        this.removeUIEventListener(UIEventName.levelChanged, this.onLevelChanged, this);
        this.removeUIEventListener(UIEventName.UIGame_setPower, this.onPowerChanged, this);
        this.removeUIEventListener(UIEventName.UIGuideCommon_RequestGuideStep, this.requestGuideTriggerStep, this);
        this.removeUIEventListener(UIEventName.UIDaySign_Loaded, this.onDaySignLoaded, this);
        this.removeUIEventListener(UIEventName.UIMain_Loaded, this.onMainLoaded, this);
        this.removeUIEventListener(UIEventName.UIOpen_closed, this.onUIOpenClosed, this);
        this.removeUIEventListener(UIEventName.Map_BuildingsLoading, this.onMainLoading, this);
        this.removeUIEventListener(UIEventName.Map_MainTaskProgressChanged, this.onMapProgressChanged, this);
        this.removeUIEventListener(UIEventName.MainTaskInfo_Updated, this.onMainTaskInfoUpdated, this);
        this.removeUIEventListener(UIEventName.Map_BuildProgressStarted, this.onBuildProgressStarted, this);
        this.removeUIEventListener(UIEventName.Map_BuildProgressFinished, this.onBuildProgressFinished, this);
        this.removeUIEventListener(
            UIEventName.MainTaskGuide_RewardPresentationStarted,
            this.onMainTaskRewardPresentationStarted,
            this,
        );
        this.removeUIEventListener(
            UIEventName.MainTaskGuide_RewardPresentationFinished,
            this.onMainTaskRewardPresentationFinishedForGuide,
            this,
        );
        this.removeUIEventListener(
            UIEventName.MainTaskGuide_RewardPresentationFinished,
            this.onMainTaskRewardPresentationFinished,
            this,
        );
        this.removeUIEventListener(UIEventName.AreaLock_Click, this.onAreaUnlockRequested, this);
        this.removeUIEventListener(UIEventName.AreaLock_BuyFailed, this.onAreaUnlockFailed, this);
        this.removeUIEventListener(UIEventName.Map_AreaUnlockFxStarted, this.onAreaUnlockFxStarted, this);
        this.removeUIEventListener(UIEventName.Map_AreaUnlockFxFinished, this.onAreaUnlockFxFinished, this);
        this.removeUIEventListener(
            UIEventName.UIAreaUnlockDialogue_Completed,
            this.onAreaUnlockDialogueCompleted,
            this,
        );
        this.removeUIEventListener(UIEventName.Map_MiniAreaOpened, this.onMiniAreaOpened, this);
        this.removeUIEventListener(UIEventName.Map_MiniAreaSyncFinished, this.onMiniAreaSyncFinished, this);
        this.removeUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onGuideTriggerRequestFinished, this);

        this.guideTargetResolvers.clear();
        this.waitingForGeneratorUpgradePopup = false;
        this.clearGuideInteractionRule();
        this.clearGuideBoardPieceLock();
        this.pendingGuideIds.clear();
        this.pendingGuideTriggerIds.clear();
        this.unschedule(this.updateGuideTriggerQueue);
        this.unschedule(this.refreshGuideTriggerCandidates);
        this.guideTriggerSession = undefined;
        this.guideTriggerWaiters.splice(0).forEach(waiter => waiter.resolve(0));
        this.disabledGuideTriggerIds.clear();
        this.linearGuideDisabledForCurrentSession = false;
        this.secondMainTaskRewardPresentationFinished = false;
        this.mainTriggerGuideOpenData = undefined;
        this.popupSleepGuideTriggerId = 0;
        this.areaUnlockAnimationActive = false;
        this.areaUnlockDialogueActive = false;
        this.areaUnlockDialogueAreaID = 0;
        super.clear();
    }

    public registerGuideTargetResolver(key: string, owner: cc.Component, resolver: GuideTargetResolver): void {
        this.guideTargetResolvers.set(key, {
            owner,
            resolver,
        });
    }

    public unregisterGuideTargetResolver(key: string, owner: cc.Component): void {
        const state = this.guideTargetResolvers.get(key);
        if (!state || state.owner !== owner) {
            return;
        }

        this.guideTargetResolvers.delete(key);
    }

    public resolveGuideTargets(key: string): cc.Node[] {
        const state = this.guideTargetResolvers.get(key);
        if (!state) {
            return [];
        }

        if (!state.owner || !cc.isValid(state.owner.node)) {
            this.guideTargetResolvers.delete(key);
            return [];
        }

        return (state.resolver?.() || []).filter(node => {
            return node && cc.isValid(node) && node.activeInHierarchy;
        });
    }

    public isGuideTriggerUnfinished(id: number): boolean {
        return this.hasGuideTrigger(id);
    }

    public isWarehouseGuideUnlocked(): boolean {
        const requiredTaskId = this.getGuideTriggerValue(GuideTriggerWarehouseID);
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel | undefined;
        return requiredTaskId !== undefined && Number(taskModel?.getCurrentLineTaskId() || 0) >= requiredTaskId;
    }

    public getGuideTriggerStepData(id: number, subId = 1): TBGuideTriggerItem | undefined {
        const guideTriggerId = Number(id || 0);
        if (!guideTriggerId) {
            return undefined;
        }

        const triggerData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideTriggerData(guideTriggerId);
        if (!triggerData) {
            return undefined;
        }

        const guideSubId = Math.max(1, Number(subId || 1));
        const stepData = triggerData.guidetrigger.find(item => Number(item.sub_id) === guideSubId);
        if (!stepData) {
            return undefined;
        }

        return stepData;
    }

    public getGuideTriggerGeneratorItemId(id: number, subId = 1): number {
        const targetItemId = Number(this.getGuideTriggerStepData(id, subId)?.value || 0);
        if (!targetItemId) {
            return 0;
        }

        let targetGeneratorId = 0;
        let targetGeneratorLevel = Number.POSITIVE_INFINITY;
        ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbGeneratorDataList()
            .forEach(generator => {
                const canCreateTarget = [generator.chess1, generator.chess2, generator.chess4, generator.chess8].some(
                    rewards => rewards.some(reward => reward.id === targetItemId),
                );
                if (!canCreateTarget || generator.level >= targetGeneratorLevel) {
                    return;
                }

                targetGeneratorId = generator.id;
                targetGeneratorLevel = generator.level;
            });
        return targetGeneratorId;
    }

    public requestGuideTriggerStep(data: GuideCommonOpenData): boolean {
        const guideTriggerId = Number(data.id || 0);
        if (!guideTriggerId || !this.isGuideTriggerUnfinished(guideTriggerId)) {
            return false;
        }

        const stepData = this.getGuideTriggerStepData(guideTriggerId, data.subId);
        if (!stepData) {
            return false;
        }

        this.emitUI(UIControllerName.UIGuideCommon, data);
        return true;
    }
}
