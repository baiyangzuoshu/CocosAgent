import { DEFAULT_NET_TIMEOUT_MS } from '../../FrameWork/Net/NetTimeout';
import HttpManager from '../../FrameWork/manager/HttpManager';
import { ActivityEndPopupTag, ActivityEndTag, ActivityStartPopupTag, ActivityState } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { ActivityType, ActivityPopupItemPriority, createActivityPopupInstanceConfig } from '../Config/UIName';
import { ClientEvent, type ActivityInfo, type activityItemData, type GameActivityEntryData } from '../Config/types';
import { NetRequestCode } from '../ServerProxy/NetRequestCode';
import { CakeSocketId } from '../ServerProxy/msgID';
import { decodeS2C_CakeProgress_Notify, decodeS2C_CakeResult_Notify } from '../ServerProxy/Protocol';
import { convertLongToNumber } from '../ServerProxy/ProtoLongUtil';
import PlayerManager from '../Manager/PlayerManager';
import ActivityBaseModel from './ActivityBaseModel';
import {
    bakingInteger,
    bakingPhase,
    bakingRecord,
    getBakingContestTeams,
    parseBakingContestDisplayPlayers,
    parseBakingContestInfo,
    parseBakingContestMatchId,
    parseBakingContestMatchState,
    parseBakingContestPlayers,
    parseBakingContestResult,
    validateBakingContestRoster,
    type BakingContestInfoContext,
} from './BakingContestState';
import BakingContestDisplayState from './BakingContestDisplayState';
import BakingContestResultPreview, { type BakingContestResultPreviewMode } from './BakingContestResultPreview';
import {
    BakingContestEndReason,
    BakingContestMatchState,
    BakingContestPhase,
    BakingContestPresentationPhase,
    BakingContestRules,
    type BakingContestDisplayPlayer,
    type BakingContestOpenRequest,
    type BakingContestPresentation,
    type BakingContestRequest,
    type BakingContestSnapshot,
} from './BakingContestTypes';

interface CakeRequest {
    readonly msgId: string;
    readonly param: BakingContestRequest;
    readonly apply: (value: unknown) => boolean;
}
interface DisplayWrite {
    readonly matchId: string;
    readonly players: readonly BakingContestDisplayPlayer[];
}
interface BoardScoreSource {
    readonly matchId: string;
    readonly cell?: { x: number; y: number };
    expiresAt: number;
    accepted: boolean;
    ambiguous: boolean;
}
interface PendingBoardScore {
    readonly score: number;
    readonly candidates: BoardScoreSource[];
}
interface BufferedPush {
    progress?: unknown;
    result?: unknown;
}
const BannerRules = { displaySeconds: 2, normalCooldown: 60, sprintCooldown: 20 } as const;

/** Server-owned match state; this model owns snapshots, push recovery and display acknowledgements. */
export default class BakingContestDataModel extends ActivityBaseModel {
    /** 仅 Creator 预览生效；在本局结算前选择 selfMvp / teammateMvp / loss / off 使用真实结果。 */
    public resultPreviewMode: BakingContestResultPreviewMode = 'off';
    private readonly resultPreview = new BakingContestResultPreview();
    private snapshotValue?: BakingContestSnapshot;
    private display?: BakingContestDisplayState;
    private generation = 0;
    /** 有效的同一期排期修正保留打开意图，其他会话失效仍取消打开。 */
    private openGeneration = 0;
    private operationEpoch = 0;
    private presentationToken = 0;
    private disposed = false;
    private disconnected = false;
    private ownerRoleId = 0;
    private requestPromise?: Promise<boolean>;
    private finishRequest?: (value: boolean) => void;
    private displayPromise?: Promise<boolean>;
    private finishDisplay?: (value: boolean) => void;
    private pendingDisplay?: DisplayWrite;
    private pendingActivityInfo?: ActivityInfo;
    private errorText = '';
    private endNoticeAcknowledged = false;
    private completionNoticePending = false;
    private startNoticeShown = false;
    private readonly buffered = new Map<string, BufferedPush>();
    private readonly boardScoreSources = new Set<BoardScoreSource>();
    private pendingBoardScores: PendingBoardScore[] = [];
    private readonly confirmed = new Set<string>();
    private bannerLeader?: number;
    private bannerEndTime?: number;

    public constructor() {
        super();
        this.activityId = ActivityType.BakingContest;
        this.addUIEventListener(UIEventName.BakingContest_openRequested, this.onOpenRequested, this);
        this.addUIEventListener(CakeSocketId.S2C_CakeProgress_Notify, this.onProgress, this);
        this.addUIEventListener(CakeSocketId.S2C_CakeResult_Notify, this.onResult, this);
        this.addUIEventListener(ClientEvent.BinSocketReady, this.ensureRuntimeData, this);
        this.addUIEventListener(ClientEvent.BinSocketVerified, this.ensureRuntimeData, this);
        this.addUIEventListener(ClientEvent.BinSocketClose, this.onDisconnected, this);
        this.addUIEventListener(ClientEvent.BinSocketError, this.onDisconnected, this);
        this.addUIEventListener(UIEventName.UIActivity_activityEnd + this.activityId, this.onPeriodEnded, this);
        this.addUIEventListener(UIEventName.UIMain_refreshActivity, this.onActivityListChanged, this);
    }

    public get snapshot(): BakingContestSnapshot | undefined {
        return this.snapshotValue;
    }
    public get hasInfo(): boolean {
        const snapshot = this.presentationTarget;
        return (
            !!snapshot &&
            snapshot.activityId === this.activityId &&
            snapshot.season === this.season &&
            snapshot.startTime === this.startTime &&
            snapshot.endTime === this.endTime
        );
    }
    public get busy(): boolean {
        return !!this.requestPromise;
    }
    public get error(): string {
        return this.errorText;
    }
    public get presentationTarget(): BakingContestSnapshot | undefined {
        const snapshot = this.snapshotValue;
        return snapshot && this.isContextCurrent(snapshot) ? snapshot : undefined;
    }
    public get displaySnapshot(): BakingContestSnapshot | undefined {
        const target = this.presentationTarget;
        return target && this.display?.view(target);
    }
    public isResultDisplayed(snapshot: BakingContestSnapshot): boolean {
        return this.display?.resultShown(snapshot) ?? true;
    }
    public get hasPendingPresentation(): boolean {
        const target = this.presentationTarget;
        const from = this.displaySnapshot;
        return (
            !!target &&
            !!from &&
            (from.hats < target.hats ||
                !this.isResultDisplayed(target) ||
                target.players.some(
                    player => player.score > (from.players.find(item => item.slotId === player.slotId)?.score ?? 0),
                ))
        );
    }
    public get canAdvanceScoresOnClose(): boolean {
        const target = this.presentationTarget;
        const from = this.displaySnapshot;
        return (
            !this.disposed &&
            !this.busy &&
            !this.hasEnded &&
            target?.matchState === BakingContestMatchState.Racing &&
            !target.settlement &&
            !target.pendingReward &&
            !!from &&
            from.hats === target.hats
        );
    }
    public get needsSettlement(): boolean {
        return this.snapshotValue?.matchState === BakingContestMatchState.ResultPending;
    }
    public get waitingForResult(): boolean {
        return this.needsSettlement && !this.snapshotValue?.settlement;
    }
    public get hasEnded(): boolean {
        return (
            this.endTag === ActivityEndTag.Ended ||
            (this.endTime > 0 && PlayerManager.getInstance().getCurrentServerTime() >= this.endTime)
        );
    }
    public get hasNaturallyExpired(): boolean {
        return (
            this.endTag !== ActivityEndTag.Ended &&
            this.endTime > 0 &&
            PlayerManager.getInstance().getCurrentServerTime() >= this.endTime
        );
    }
    public get canShowEndNotice(): boolean {
        // 到期提示独立于旧比赛状态、动画、奖励和请求，不等待状态6结算。
        if (this.hasNaturallyExpired) return this.canEnter() && this.season_end === ActivityEndPopupTag.Show;
        const snapshot = this.presentationTarget;
        const pending =
            this.endTag === ActivityEndTag.Ended
                ? this.completionNoticePending
                : this.season_end === ActivityEndPopupTag.Show;
        return (
            pending &&
            this.canEnter() &&
            this.hasInfo &&
            this.hasEnded &&
            !this.busy &&
            !!snapshot &&
            !this.hasPendingPresentation &&
            !snapshot.pendingReward &&
            !this.pendingDisplay &&
            !this.displayPromise &&
            (snapshot.matchState < BakingContestMatchState.Racing ||
                snapshot.matchState === BakingContestMatchState.ResultConfirmed)
        );
    }
    public get endReason(): BakingContestEndReason {
        return this.endTag === ActivityEndTag.Ended ? BakingContestEndReason.Completed : BakingContestEndReason.Expired;
    }
    private get needsEndRecovery(): boolean {
        const snapshot = this.presentationTarget;
        const waitingForResult =
            !!snapshot &&
            snapshot.matchState >= BakingContestMatchState.Racing &&
            snapshot.matchState <= BakingContestMatchState.ResultPending;
        return (
            !this.hasInfo ||
            waitingForResult ||
            this.hasPendingPresentation ||
            !!snapshot?.pendingReward ||
            !!this.pendingDisplay ||
            !!this.displayPromise
        );
    }
    public get nextMatchKind(): 0 | 1 {
        return this.snapshotValue?.matchState === BakingContestMatchState.Unmatched ? 0 : 1;
    }
    public get canMatch(): boolean {
        const state = this.snapshotValue?.matchState;
        return (
            this.hasInfo &&
            !this.disconnected &&
            this.isOpen() &&
            !this.busy &&
            !this.errorText &&
            !this.hasPendingPresentation &&
            !this.pendingDisplay &&
            (state === BakingContestMatchState.Unmatched ||
                state === BakingContestMatchState.PartnerReady ||
                state === BakingContestMatchState.ResultConfirmed)
        );
    }
    public get canStart(): boolean {
        return (
            this.hasInfo &&
            !this.disconnected &&
            this.isOpen() &&
            !this.busy &&
            !this.errorText &&
            this.snapshotValue?.matchState === BakingContestMatchState.Ready
        );
    }
    public get canConfirmResult(): boolean {
        const snapshot = this.presentationTarget;
        return (
            !this.hasNaturallyExpired &&
            !this.disconnected &&
            !this.busy &&
            !this.errorText &&
            !!snapshot?.settlement &&
            snapshot.matchState === BakingContestMatchState.ResultPending &&
            !snapshot.pendingReward &&
            !this.hasPendingPresentation &&
            !this.pendingDisplay &&
            !this.displayPromise
        );
    }

    public initActivityInfo(info: ActivityInfo): void {
        if (info.season !== this.season) {
            this.pendingActivityInfo = info;
            return;
        }
        super.initActivityInfo(
            this.endTag === ActivityEndTag.Ended ? { ...info, end_tag: ActivityEndTag.Ended } : info,
        );
        if (this.endNoticeAcknowledged) this.season_end = ActivityEndPopupTag.Hide;
        if (this.snapshotValue) {
            if (this.snapshotValue.endTag !== this.endTag) {
                this.snapshotValue = { ...this.snapshotValue, endTag: this.endTag };
            }
            this.captureCompletionNotice(this.snapshotValue);
        }
        this.changed();
    }
    public initActivityData(data: activityItemData): void {
        const pending = this.pendingActivityInfo;
        const previousScheduleValid = this.hasValidSchedule;
        const scheduleChanged =
            this.season > 0 &&
            this.season === data['season'] &&
            (this.startTime !== data['start_time'] || this.endTime !== data['end_time']);
        super.initActivityData(data);
        if (scheduleChanged) {
            if (!previousScheduleValid || !this.hasValidSchedule) this.openGeneration++;
            this.clearMatchData();
        }
        if (pending?.season === this.season) {
            this.pendingActivityInfo = undefined;
            this.initActivityInfo(pending);
        }
        this.changed();
        if (scheduleChanged && !this.hasNaturallyExpired && this.canEnter()) void this.refresh();
    }
    public isOpen(nowSec?: number): boolean {
        return !this.endNoticeAcknowledged && this.getActivityState(undefined, nowSec) === ActivityState.InProgress;
    }
    public canEnter(): boolean {
        const now = PlayerManager.getInstance().getCurrentServerTime();
        return (
            !this.disposed &&
            !this.endNoticeAcknowledged &&
            this.season > 0 &&
            this.startTime > 0 &&
            this.endTime > this.startTime &&
            now >= this.startTime &&
            (this.isOpen() || this.endTag === ActivityEndTag.Ended || this.needShowEndPopup() || !!this.snapshotValue)
        );
    }
    public needPreloadRuntimeData(): boolean {
        return !this.hasNaturallyExpired && this.canEnter();
    }
    public ensureRuntimeData(): void {
        this.disconnected = false;
        if (this.hasNaturallyExpired) {
            this.checkShowEndPopups();
            return;
        }
        if (this.canEnter()) void this.refresh();
    }
    public async prepareEndPopup(): Promise<void> {
        if (!this.hasNaturallyExpired && this.canEnter() && this.hasEnded) await this.refresh();
    }

    private async onOpenRequested(data?: BakingContestOpenRequest): Promise<void> {
        this.ensureOwner();
        if (this.hasNaturallyExpired) {
            this.checkShowEndPopups();
            return;
        }
        const recovery = data?.recovery === true;
        const openGeneration = this.openGeneration;
        const season = this.season;
        const owner = PlayerManager.getInstance().role_id;
        const allowed = (): boolean =>
            openGeneration === this.openGeneration &&
            season === this.season &&
            owner === PlayerManager.getInstance().role_id &&
            this.canEnter() &&
            (recovery ? this.hasEnded || this.needsSettlement : this.isOpen());
        while (allowed() && !this.hasInfo) {
            const generation = this.generation;
            const success = await this.refresh();
            if (!success && (generation === this.generation || (!this.hasInfo && !this.requestPromise))) return;
        }
        if (!allowed() || !this.hasInfo) return;
        if (this.hasNaturallyExpired) {
            this.checkShowEndPopups();
            return;
        }
        if (recovery && this.hasEnded && !this.canShowEndNotice && !this.needsEndRecovery) return;
        if (recovery && this.canShowEndNotice) {
            this.emitUI(UIControllerName.UIController_UIBakingContestEnded, {
                reason: this.endReason,
                season: this.season,
            });
        } else
            this.emitUI(
                UIControllerName.UIController_UIBakingContest,
                recovery
                    ? {
                          popupConfig: createActivityPopupInstanceConfig(
                              this.activityId,
                              ActivityPopupItemPriority.Ended,
                          ),
                      }
                    : undefined,
            );
    }

    public refresh(): Promise<boolean> {
        this.ensureOwner();
        if (this.requestPromise) return this.requestPromise;
        if (this.hasNaturallyExpired || !this.canEnter()) return Promise.resolve(false);
        const epoch = this.operationEpoch;
        return this.runRequest({
            msgId: NetRequestCode.bakingInfo,
            param: {},
            apply: value => epoch === this.operationEpoch && this.applyInfo(value),
        });
    }

    public match(kind?: 0 | 1): Promise<boolean> {
        const previous = this.presentationTarget;
        if (!this.canMatch || !previous) return Promise.resolve(false);
        const matchKind = kind ?? this.nextMatchKind;
        if (
            matchKind === 1 &&
            previous.matchState !== BakingContestMatchState.PartnerReady &&
            previous.matchState !== BakingContestMatchState.ResultConfirmed
        )
            return Promise.resolve(false);
        const epoch = this.operationEpoch;
        return this.runRequest({
            msgId: NetRequestCode.bakingMatch,
            param: { 'match_kind': matchKind },
            apply: value => {
                if (epoch !== this.operationEpoch || this.snapshotValue !== previous) return false;
                const data = bakingRecord(value);
                if (bakingInteger(data['match_kind'] ?? 0) !== matchKind) throw new Error('匹配类别与请求不一致');
                const state = parseBakingContestMatchState(data['match_state']);
                if (
                    state < (matchKind === 0 ? BakingContestMatchState.PartnerReady : BakingContestMatchState.Ready) ||
                    state > BakingContestMatchState.Ready
                )
                    throw new Error('匹配响应状态无效');
                const partial = parseBakingContestPlayers(data['players'] ?? [], previous.selfRoleId);
                if (
                    partial.length !== (matchKind === 0 ? 1 : 2) ||
                    partial.some(player => (matchKind === 0 ? player.slotId !== 2 : player.slotId < 3))
                ) {
                    throw new Error('匹配局部人员无效');
                }
                const reset = previous.matchState === BakingContestMatchState.ResultConfirmed;
                const base = previous.players.map(player =>
                    reset
                        ? {
                              ...player,
                              score: 0,
                              playerKind: player.slotId <= 2 ? player.playerKind : 2,
                              avatar: player.slotId <= 2 ? player.avatar : '',
                          }
                        : player,
                );
                const players = base.map(player => partial.find(item => item.slotId === player.slotId) ?? player);
                validateBakingContestRoster(players, state);
                this.operationEpoch++;
                this.commit({
                    ...previous,
                    matchId: '',
                    matchState: state,
                    phase: bakingPhase(state, this.endTag),
                    players,
                    displayPlayers: players.map(player => ({ slotId: player.slotId, score: 0 })),
                    settlement: undefined,
                    pendingReward: undefined,
                });
                return true;
            },
        });
    }

    public startRound(): Promise<boolean> {
        const previous = this.presentationTarget;
        if (!this.canStart || !previous) return Promise.resolve(false);
        const epoch = this.operationEpoch;
        return this.runRequest({
            msgId: NetRequestCode.bakingStart,
            param: {},
            apply: value => {
                if (epoch !== this.operationEpoch || this.snapshotValue !== previous) return false;
                const matchId = parseBakingContestMatchId(bakingRecord(value)['match_id']);
                this.operationEpoch++;
                this.commit({
                    ...previous,
                    matchId,
                    matchState: BakingContestMatchState.Racing,
                    phase: BakingContestPhase.Racing,
                });
                this.applyBuffered(matchId);
                return true;
            },
        });
    }

    public beginPresentation(): number {
        return ++this.presentationToken;
    }
    /** 玩家主动关闭普通比赛积分表现时，将显示游标推进到最新快照；结算和领奖不走此入口。 */
    public advanceScoresOnClose(): boolean {
        if (!this.canAdvanceScoresOnClose) return false;
        const to = this.presentationTarget;
        const from = this.displaySnapshot;
        if (!to || !from) return false;
        if (
            to.players.every(player => player.score === from.players.find(item => item.slotId === player.slotId)?.score)
        )
            return true;
        return this.finishPresentation({
            token: this.beginPresentation(),
            phase: BakingContestPresentationPhase.Scores,
            from,
            to,
        });
    }
    public isPresentationCurrent(token: number): boolean {
        return (
            !this.disposed && !this.hasNaturallyExpired && token === this.presentationToken && !!this.presentationTarget
        );
    }
    public finishPresentation(step: BakingContestPresentation): boolean {
        const target = this.presentationTarget;
        if (
            !this.isPresentationCurrent(step.token) ||
            !target ||
            !this.display ||
            step.to.matchId !== target.matchId ||
            step.to.season !== this.season ||
            step.to.hats > target.hats ||
            !step.to.players.every(
                player => player.score <= (target.players.find(item => item.slotId === player.slotId)?.score ?? -1),
            )
        )
            return false;
        this.display.complete(step);
        if (step.phase === BakingContestPresentationPhase.Scores && step.to.matchId) {
            this.pendingDisplay = {
                matchId: step.to.matchId,
                players: step.to.players.map(player => ({ slotId: player.slotId, score: player.score })),
            };
            void this.flushDisplay();
        }
        return true;
    }
    public cancelPresentation(token: number): void {
        if (token === this.presentationToken) this.presentationToken++;
    }

    private flushDisplay(): Promise<boolean> {
        if (this.displayPromise) return this.displayPromise;
        if (!this.hasInfo || this.hasNaturallyExpired) return Promise.resolve(false);
        const write = this.pendingDisplay;
        if (!write) return Promise.resolve(true);
        if (this.disconnected) {
            this.errorText = '显示分数保存未完成，请连接恢复后重试';
            this.changed();
            return Promise.resolve(false);
        }
        const generation = this.generation;
        const context = this.context();
        const promise = new Promise<boolean>(resolve => {
            this.finishDisplay = resolve;
        });
        this.displayPromise = promise;
        const finish = (success: boolean): void => {
            if (generation !== this.generation || this.disposed) return;
            const resolve = this.finishDisplay;
            this.finishDisplay = undefined;
            this.displayPromise = undefined;
            resolve?.(success);
            this.changed();
            if (success && this.pendingDisplay) void this.flushDisplay();
        };
        try {
            const serverPlayers = this.resultPreview.serverDisplay(write.matchId, write.players);
            HttpManager.Instance.request<unknown, BakingContestRequest>(
                {
                    msgId: NetRequestCode.bakingDisplay,
                    param: {
                        'match_id': write.matchId,
                        'display_players': serverPlayers.map(player => ({
                            'id': player.slotId,
                            'score': player.score,
                        })),
                    },
                },
                (value: unknown): void => {
                    if (generation !== this.generation || this.disposed) return;
                    const snapshot = this.snapshotValue;
                    if (!this.isContextCurrent(context) || !snapshot || write.matchId !== snapshot.matchId) {
                        finish(false);
                        return;
                    }
                    if (snapshot.matchState === BakingContestMatchState.ResultConfirmed) {
                        finish(true);
                        return;
                    }
                    try {
                        const data = bakingRecord(value);
                        if (parseBakingContestMatchId(data['match_id']) !== write.matchId)
                            throw new Error('显示分数响应串局');
                        const serverSnapshot = this.resultPreview.serverSnapshot(snapshot);
                        const savedPlayers = parseBakingContestDisplayPlayers(
                            data['display_players'] ?? [],
                            serverSnapshot.players,
                        );
                        if (
                            serverPlayers.some(
                                player =>
                                    player.score >
                                    (savedPlayers.find(item => item.slotId === player.slotId)?.score ?? -1),
                            )
                        ) {
                            throw new Error('显示分数尚未保存');
                        }
                        const displayPlayers = savedPlayers.map(player => ({
                            ...player,
                            score: this.resultPreview.hasResult(write.matchId)
                                ? Math.max(
                                      player.score,
                                      write.players.find(item => item.slotId === player.slotId)?.score ?? 0,
                                  )
                                : player.score,
                        }));
                        this.snapshotValue = {
                            ...snapshot,
                            displayPlayers: displayPlayers.map(player => ({
                                ...player,
                                score: Math.max(
                                    player.score,
                                    snapshot.displayPlayers.find(item => item.slotId === player.slotId)?.score ?? 0,
                                ),
                            })),
                        };
                        this.display?.observe(this.snapshotValue);
                        if (this.pendingDisplay === write) this.pendingDisplay = undefined;
                        finish(true);
                    } catch (error: unknown) {
                        this.fail('显示分数保存未完成，请重试', error);
                        finish(false);
                    }
                },
                (): void => {
                    if (generation !== this.generation || this.disposed) return;
                    if (
                        this.isContextCurrent(context) &&
                        write.matchId === this.snapshotValue?.matchId &&
                        this.snapshotValue.matchState !== BakingContestMatchState.ResultConfirmed
                    ) {
                        this.errorText = '显示分数保存未完成，请重试';
                    }
                    finish(false);
                },
            );
        } catch (error: unknown) {
            this.fail('显示分数保存未完成，请重试', error);
            finish(false);
        }
        return promise;
    }

    public async retrySynchronization(): Promise<boolean> {
        this.errorText = '';
        if (this.pendingDisplay && !(await this.flushDisplay())) return false;
        return this.canConfirmResult ? this.confirmResult() : this.refresh();
    }
    public async completeRewardPresentation(matchId: string): Promise<boolean> {
        const snapshot = this.presentationTarget;
        if (
            this.hasNaturallyExpired ||
            !snapshot ||
            snapshot.matchId !== matchId ||
            snapshot.pendingReward?.id !== matchId
        )
            return false;
        this.snapshotValue = { ...snapshot, pendingReward: undefined };
        this.changed();
        return this.canConfirmResult ? this.confirmResult() : true;
    }
    public confirmResult(): Promise<boolean> {
        const snapshot = this.presentationTarget;
        if (!this.canConfirmResult || !snapshot) return Promise.resolve(false);
        return this.runRequest({
            msgId: NetRequestCode.bakingResultConfirm,
            param: { 'match_id': snapshot.matchId },
            apply: value => {
                const data = bakingRecord(value);
                if (
                    parseBakingContestMatchId(data['match_id']) !== snapshot.matchId ||
                    this.snapshotValue?.matchId !== snapshot.matchId ||
                    parseBakingContestMatchState(data['match_state']) !== BakingContestMatchState.ResultConfirmed
                ) {
                    throw new Error('结算确认响应不一致');
                }
                this.confirmed.add(snapshot.matchId);
                this.operationEpoch++;
                this.commit({
                    ...this.resultPreview.serverSnapshot(this.snapshotValue),
                    matchState: BakingContestMatchState.ResultConfirmed,
                    phase: bakingPhase(BakingContestMatchState.ResultConfirmed, this.endTag),
                    pendingReward: undefined,
                });
                return true;
            },
        }).then(success => {
            // Refresh the next level's configuration, never the public ActivityGet lifecycle.
            if (success && this.isOpen()) void this.refresh();
            return success;
        });
    }

    private context(): BakingContestInfoContext {
        return {
            activityId: this.activityId,
            season: this.season,
            selfRoleId: PlayerManager.getInstance().role_id,
            startTime: this.startTime,
            endTime: this.endTime,
            endTag: this.endTag,
        };
    }
    private get hasValidSchedule(): boolean {
        return this.season > 0 && this.startTime > 0 && this.endTime > this.startTime;
    }
    private isContextCurrent(context: BakingContestInfoContext): boolean {
        return (
            !this.disposed &&
            this.hasValidSchedule &&
            context.activityId === this.activityId &&
            context.season === this.season &&
            context.startTime === this.startTime &&
            context.endTime === this.endTime &&
            context.selfRoleId === PlayerManager.getInstance().role_id
        );
    }
    private runRequest(options: CakeRequest): Promise<boolean> {
        if (this.disposed || this.disconnected || this.busy || !this.canEnter()) return Promise.resolve(false);
        const generation = this.generation;
        const context = this.context();
        this.errorText = '';
        const promise = new Promise<boolean>(resolve => {
            this.finishRequest = resolve;
        });
        this.requestPromise = promise;
        const finish = (success: boolean): void => {
            if (generation !== this.generation || this.disposed) return;
            const resolve = this.finishRequest;
            this.finishRequest = undefined;
            this.requestPromise = undefined;
            this.changed();
            resolve?.(success);
        };
        this.changed();
        try {
            HttpManager.Instance.request<unknown, BakingContestRequest>(
                { msgId: options.msgId, param: options.param },
                value => {
                    if (generation !== this.generation || this.disposed) return;
                    if (!this.isContextCurrent(context)) {
                        finish(false);
                        return;
                    }
                    try {
                        finish(options.apply(value));
                    } catch (error: unknown) {
                        this.fail('活动数据暂时不可用，请刷新重试', error);
                        finish(false);
                    }
                },
                (): void => {
                    if (generation !== this.generation || this.disposed) return;
                    if (this.isContextCurrent(context)) this.errorText = '连接未完成，请刷新活动后重试';
                    finish(false);
                },
            );
        } catch (error: unknown) {
            this.fail('活动请求失败，请刷新重试', error);
            finish(false);
        }
        return promise;
    }

    private applyInfo(value: unknown): boolean {
        const previous = this.presentationTarget;
        const server = parseBakingContestInfo(value, this.context());
        if (previous?.matchId === server.matchId && server.matchState < previous.matchState) return false;
        if (server.settlement && previous?.matchId === server.matchId) {
            this.validateResult(server, this.resultPreview.serverSnapshot(previous));
        }
        if (
            !server.settlement &&
            server.matchState === BakingContestMatchState.ResultPending &&
            this.resultPreview.hasResult(server.matchId)
        ) {
            const original = this.resultPreview.serverSnapshot(server);
            if (
                server.hats !== original.hats ||
                server.targetScore !== original.targetScore ||
                server.players.some(player => {
                    const old = original.players.find(item => item.slotId === player.slotId);
                    return !old || player.playerKind !== old.playerKind || player.score !== old.score;
                })
            )
                return false;
        }
        const incoming = this.projectResultPreview(server, previous);
        const restoringPreview =
            incoming.matchState === BakingContestMatchState.ResultConfirmed &&
            this.resultPreview.hasResult(incoming.matchId);
        if (previous) {
            if (!previous.matchId && !incoming.matchId && incoming.matchState < previous.matchState) return false;
            if (previous.matchId === incoming.matchId && incoming.matchId) {
                if (incoming.matchState < previous.matchState) return false;
                if (incoming.settlement) this.validateResult(incoming, previous);
                if (
                    incoming.players.some(player => {
                        const old = previous.players.find(item => item.slotId === player.slotId);
                        return !old || old.playerKind !== player.playerKind;
                    }) &&
                    incoming.matchState !== BakingContestMatchState.ResultConfirmed
                )
                    return false;
                if (incoming.matchState === BakingContestMatchState.ResultConfirmed)
                    this.confirmed.add(incoming.matchId);
                else if (previous.settlement) {
                    if (
                        incoming.players.some(
                            player =>
                                player.score !== previous.players.find(item => item.slotId === player.slotId)?.score,
                        )
                    )
                        return false;
                    this.commit({ ...previous, displayPlayers: incoming.displayPlayers });
                    this.applyBuffered(incoming.matchId);
                    this.requestResultPresentation();
                    return true;
                } else if (
                    incoming.players.some(
                        player =>
                            player.score < (previous.players.find(item => item.slotId === player.slotId)?.score ?? 0),
                    )
                )
                    return false;
            } else if (
                previous.matchState >= BakingContestMatchState.Racing &&
                previous.matchState < BakingContestMatchState.ResultConfirmed &&
                (!incoming.matchId || incoming.matchId !== previous.matchId)
            )
                return false;
            if (!restoringPreview && incoming.hats < previous.hats) return false;
        }
        this.resultPreview.accept(server, incoming);
        this.commit(incoming);
        if (incoming.endTag === ActivityEndTag.Ended) this.endTag = ActivityEndTag.Ended;
        if (incoming.matchId) this.applyBuffered(incoming.matchId);
        this.requestResultPresentation();
        return true;
    }

    private requestResultPresentation(): void {
        if (
            this.hasNaturallyExpired ||
            this.disposed ||
            this.disconnected ||
            !this.hasInfo ||
            !this.needsSettlement ||
            !this.canEnter()
        )
            return;
        this.emitUI(UIEventName.BakingContest_openRequested, { recovery: true });
    }
    private commit(snapshot: BakingContestSnapshot, checkBanner = false): void {
        const previous = this.presentationTarget;
        const showBanner = this.checkScoreBanner(previous, snapshot, checkBanner);
        if (
            !previous ||
            previous.matchId !== snapshot.matchId ||
            (snapshot.matchState === BakingContestMatchState.ResultConfirmed &&
                previous.matchState !== snapshot.matchState)
        ) {
            this.presentationToken++;
            this.display = new BakingContestDisplayState(snapshot);
        }
        this.snapshotValue = snapshot;
        this.captureCompletionNotice(snapshot);
        if (snapshot.matchState === BakingContestMatchState.ResultConfirmed) this.resultPreview.clear();
        if (snapshot.matchState === BakingContestMatchState.ResultConfirmed) this.pendingDisplay = undefined;
        this.display?.observe(snapshot);
        this.errorText = this.pendingDisplay && !this.displayPromise ? '显示分数保存未完成，请重试' : '';
        this.changed(showBanner);
    }

    private checkScoreBanner(
        previous: BakingContestSnapshot | undefined,
        next: BakingContestSnapshot,
        check: boolean,
    ): boolean {
        const sameMatch =
            !!previous &&
            !!next.matchId &&
            previous.matchId === next.matchId &&
            previous.round === next.round &&
            previous.season === next.season &&
            previous.selfRoleId === next.selfRoleId &&
            previous.startTime === next.startTime &&
            previous.endTime === next.endTime &&
            previous.targetScore === next.targetScore;
        if (!sameMatch) this.resetBanner();
        const [own, opponent] = getBakingContestTeams(next);
        const leader = own === opponent ? undefined : own > opponent ? 0 : 1;
        const oldLeader = this.bannerLeader;
        // 平分保留最近一次非平局的关系，跳过的提示同样不能延迟补播。
        if (leader !== undefined) this.bannerLeader = leader;
        if (
            !check ||
            !sameMatch ||
            !previous ||
            previous.matchState !== BakingContestMatchState.Racing ||
            next.matchState !== BakingContestMatchState.Racing ||
            this.disconnected ||
            this.hasEnded ||
            !this.isOpen() ||
            next.targetScore <= 0 ||
            own >= next.targetScore ||
            opponent >= next.targetScore ||
            leader === undefined
        )
            return false;
        const oldTeams = getBakingContestTeams(previous);
        const leading = leader === 0 ? own : opponent;
        const trailing = leader === 0 ? opponent : own;
        let cooldown: number | undefined;
        if (oldLeader !== undefined && leader !== oldLeader) {
            if (trailing < next.targetScore * 0.5 && leading - trailing >= 10) cooldown = BannerRules.normalCooldown;
            else if (
                trailing >= next.targetScore * 0.5 &&
                trailing < next.targetScore * 0.85 &&
                leading - trailing >= 3
            )
                cooldown = BannerRules.normalCooldown;
            else if (trailing >= next.targetScore * 0.85) cooldown = BannerRules.sprintCooldown;
        }
        if (oldTeams[leader] < next.targetScore * 0.5 && leading >= next.targetScore * 0.5)
            cooldown = cooldown ?? BannerRules.normalCooldown;
        const now = PlayerManager.getInstance().getCurrentServerTime();
        if (cooldown === undefined || (this.bannerEndTime !== undefined && now - this.bannerEndTime < cooldown))
            return false;
        // 展示方只消费广播；按需求中的固定2秒展示时长计算结束时刻，不依赖UI回报。
        this.bannerEndTime = now + BannerRules.displaySeconds;
        return true;
    }

    private resetBanner(): void {
        this.bannerLeader = undefined;
        this.bannerEndTime = undefined;
    }

    private onProgress(binary: Uint8Array): void {
        if (this.disposed || this.disconnected) return;
        try {
            this.receivePush('progress', convertLongToNumber(decodeS2C_CakeProgress_Notify(binary)));
        } catch (error: unknown) {
            this.fail('积分通知无效，请刷新活动', error);
        }
    }
    private onResult(binary: Uint8Array): void {
        if (this.disposed || this.disconnected) return;
        try {
            this.receivePush('result', convertLongToNumber(decodeS2C_CakeResult_Notify(binary)));
        } catch (error: unknown) {
            this.fail('结算通知无效，请刷新活动', error);
        }
    }
    private receivePush(kind: 'progress' | 'result', value: unknown): void {
        this.ensureOwner();
        const id = parseBakingContestMatchId(bakingRecord(value)['match_id']);
        if (this.confirmed.has(id) || !this.canEnter()) return;
        if (this.presentationTarget?.matchId === id) {
            if (kind === 'result') this.applyResult(value);
            else this.applyProgress(value);
            return;
        }
        const pending = this.buffered.get(id) ?? {};
        if (kind === 'result') pending.result = value;
        else {
            const players = parseBakingContestPlayers(bakingRecord(value)['players'] ?? [], this.ownerRoleId);
            validateBakingContestRoster(players, BakingContestMatchState.Racing);
            if (pending.progress) {
                const old = parseBakingContestPlayers(
                    bakingRecord(pending.progress)['players'] ?? [],
                    this.ownerRoleId,
                );
                if (
                    players.some(player => player.score < (old.find(item => item.slotId === player.slotId)?.score ?? 0))
                )
                    return;
            }
            pending.progress = value;
        }
        this.buffered.set(id, pending);
        if (this.buffered.size > BakingContestRules.maxBufferedMatches) {
            const oldest = this.buffered.keys().next();
            if (!oldest.done) this.buffered.delete(oldest.value);
        }
        if (!this.busy) void this.refresh();
    }
    private applyBuffered(id: string): void {
        const buffered = this.buffered.get(id);
        if (!buffered) return;
        this.buffered.delete(id);
        if (buffered.result) this.applyResult(buffered.result);
        else if (buffered.progress) this.applyProgress(buffered.progress);
    }
    // CakeProgress 提供四人的累计分，只有唯一来源时才把本人增量归到合成格。
    public beginBoardScoreSource(cell?: {
        x: number;
        y: number;
    }): ((expectsNotification: boolean) => void) | undefined {
        const match = this.presentationTarget;
        if (!match?.matchId || match.matchState !== BakingContestMatchState.Racing || this.disconnected) return;
        this.pruneBoardScoreSources(match.matchId);
        const source: BoardScoreSource = {
            matchId: match.matchId,
            cell,
            accepted: false,
            ambiguous: false,
            expiresAt: Date.now() + DEFAULT_NET_TIMEOUT_MS,
        };
        this.boardScoreSources.add(source);
        return expectsNotification => {
            if (!this.boardScoreSources.has(source)) return;
            this.pruneBoardScoreSources(match.matchId);
            if (expectsNotification) {
                source.accepted = true;
                source.expiresAt = Date.now() + 3000;
            } else {
                this.boardScoreSources.delete(source);
            }
            this.resolveBoardScores();
        };
    }

    public clearBoardScoreSources(): void {
        this.boardScoreSources.clear();
        this.pendingBoardScores = [];
    }

    private pruneBoardScoreSources(matchId: string): void {
        this.boardScoreSources.forEach(source => {
            if (source.matchId === matchId && source.expiresAt > Date.now()) return;
            this.boardScoreSources.delete(source);
            // 超时与明确的 0 不同，已到达的分数仍可能来自该操作。
            this.pendingBoardScores = this.pendingBoardScores.filter(delta => {
                if (!delta.candidates.includes(source)) return true;
                delta.candidates.forEach(candidate => {
                    candidate.ambiguous = true;
                });
                return false;
            });
        });
    }

    private applyBoardScoreDelta(before: BakingContestSnapshot, after: BakingContestSnapshot): void {
        const oldScore = before.players.find(player => player.slotId === 1)?.score;
        const newScore = after.players.find(player => player.slotId === 1)?.score;
        if (oldScore === undefined || newScore === undefined || newScore <= oldScore) return;
        this.pruneBoardScoreSources(after.matchId);
        if (!this.boardScoreSources.size) return;
        this.pendingBoardScores.push({ score: newScore - oldScore, candidates: Array.from(this.boardScoreSources) });
        this.resolveBoardScores();
    }

    private resolveBoardScores(): void {
        while (this.pendingBoardScores.length) {
            const delta = this.pendingBoardScores[0];
            const candidates = delta.candidates.filter(source => this.boardScoreSources.has(source));
            if (candidates.some(source => !source.accepted)) return;
            this.pendingBoardScores.shift();
            const source = candidates[0];
            if (!source) continue;
            if (candidates.length > 1)
                candidates.forEach(candidate => {
                    candidate.ambiguous = true;
                });
            this.boardScoreSources.delete(source);
            if (source.cell && !source.ambiguous && this.presentationTarget?.matchId === source.matchId) {
                this.emitUI(UIEventName.UIGame_bakingMergeScore, { ...source.cell, score: delta.score });
            }
        }
    }

    private applyProgress(value: unknown): void {
        const previous = this.presentationTarget;
        if (!previous || previous.matchState !== BakingContestMatchState.Racing) return;
        const players = parseBakingContestPlayers(bakingRecord(value)['players'] ?? [], previous.selfRoleId);
        validateBakingContestRoster(players, BakingContestMatchState.Racing);
        if (
            players.some(player => {
                const old = previous.players.find(item => item.slotId === player.slotId);
                return !old || old.playerKind !== player.playerKind || player.score < old.score;
            })
        )
            return;
        const next = { ...previous, players };
        const scoreChanged = players.some(
            player => player.score !== previous.players.find(old => old.slotId === player.slotId)?.score,
        );
        this.commit(next, scoreChanged);
        this.applyBoardScoreDelta(previous, next);
    }
    private applyResult(value: unknown): void {
        const previous = this.presentationTarget;
        if (!previous || previous.matchState === BakingContestMatchState.ResultConfirmed) return;
        const serverPrevious = this.resultPreview.serverSnapshot(previous);
        const server = parseBakingContestResult(value, serverPrevious);
        this.validateResult(server, serverPrevious);
        const result = this.projectResultPreview(server, previous);
        this.validateResult(result, previous);
        if (previous.settlement) return;
        this.resultPreview.accept(server, result);
        this.operationEpoch++;
        // Retain the full terminal presentation before the public endTag event can close entry UIs.
        this.commit(result);
        this.applyBoardScoreDelta(serverPrevious, server);
        if (result.endTag === ActivityEndTag.Ended) this.endTag = ActivityEndTag.Ended;
        this.changed();
        this.requestResultPresentation();
    }

    private validateResult(result: BakingContestSnapshot, previous: BakingContestSnapshot): void {
        if (
            result.players.some(player => {
                const before = previous.players.find(item => item.slotId === player.slotId);
                return !before || before.playerKind !== player.playerKind;
            })
        )
            throw new Error('终局阵容与本场比赛不一致');
        if (previous.settlement) {
            if (
                JSON.stringify(previous.settlement) !== JSON.stringify(result.settlement) ||
                previous.hats !== result.hats ||
                previous.round !== result.round ||
                previous.targetScore !== result.targetScore ||
                previous.players.some(
                    player => result.players.find(item => item.slotId === player.slotId)?.score !== player.score,
                )
            ) {
                throw new Error('服务器重复终局不一致');
            }
            return;
        }
        if (
            result.players.some(
                player => player.score < (previous.players.find(item => item.slotId === player.slotId)?.score ?? 0),
            )
        ) {
            throw new Error('终局分数回退');
        }
    }

    private projectResultPreview(
        snapshot: BakingContestSnapshot,
        previous?: BakingContestSnapshot,
    ): BakingContestSnapshot {
        const mode = typeof CC_PREVIEW !== 'undefined' && CC_PREVIEW ? this.resultPreviewMode : 'off';
        return this.resultPreview.project(snapshot, { mode, previous });
    }

    private captureCompletionNotice(snapshot: BakingContestSnapshot): void {
        // 只有待补播的最终结算产生完成提示，登录读取已确认的状态7不重新产生。
        if (
            snapshot.matchState === BakingContestMatchState.ResultPending &&
            snapshot.settlement &&
            snapshot.endTag === ActivityEndTag.Ended &&
            !this.endNoticeAcknowledged
        )
            this.completionNoticePending = true;
    }

    private fail(message: string, error: unknown): void {
        this.errorText = message;
        console.error('[BakingContest]', message, error);
        this.changed();
    }
    private changed(showBanner = false): void {
        this.emitUI(UIEventName.BakingContest_stateChanged);
        this.emitUI(UIEventName.UIActivity_gameEntryUpdate, this.buildGameEntryData(showBanner));
        this.emitUI(UIEventName.UIActivity_updateHint);
    }
    private onPeriodEnded(): void {
        if (!this.hasValidSchedule) {
            // 公共 Info 可能先于新排期到达，移除旧比赛时仍保留待接管的数据。
            const pending = this.pendingActivityInfo;
            this.clearRuntimeData();
            this.pendingActivityInfo = pending;
        }
        this.changed();
    }
    private onActivityListChanged(): void {
        if (!this.hasValidSchedule) this.onPeriodEnded();
    }
    private ensureOwner(): void {
        const owner = PlayerManager.getInstance().role_id;
        if (this.ownerRoleId && this.ownerRoleId !== owner) this.clearRuntimeData();
        this.ownerRoleId = owner;
    }
    private onDisconnected(): void {
        this.clearBoardScoreSources();
        this.disconnected = true;
        this.openGeneration++;
        this.generation++;
        this.operationEpoch++;
        this.finishRequest?.(false);
        this.finishDisplay?.(false);
        this.finishRequest = undefined;
        this.finishDisplay = undefined;
        this.requestPromise = undefined;
        this.displayPromise = undefined;
        this.buffered.clear();
        this.changed();
    }

    public hasStartPopup(): boolean {
        return !this.disposed && !this.startNoticeShown && this.isOpen();
    }
    public checkShowStartPopup(enabled: () => boolean): void {
        if (enabled() && this.hasStartPopup() && this.needShowStartPopup()) this.showActivityStartUI();
    }
    public showActivityStartUI(): void {
        this.emitUI(UIControllerName.UIController_UIBakingContestStart, { season: this.season });
    }
    public acknowledgeStart(): void {
        if (this.hasStartPopup()) {
            this.startNoticeShown = true;
            this.season_begin = ActivityStartPopupTag.Hide;
        }
    }
    public acknowledgeEnd(reason: BakingContestEndReason): boolean {
        if (!this.canShowEndNotice || reason !== this.endReason) return false;
        // There is no Cake end-notice network request; the authoritative lifecycle is already ended.
        this.endNoticeAcknowledged = true;
        this.completionNoticePending = false;
        this.season_end = ActivityEndPopupTag.Hide;
        this.changed();
        this.emitUI(UIEventName.UIMain_refreshActivity);
        return true;
    }
    public checkShowEndPopups(): void {
        if (!this.canEnter() || !this.hasEnded) return;
        if (this.canShowEndNotice) {
            this.emitUI(UIControllerName.UIController_UIBakingContestEnded, {
                reason: this.endReason,
                season: this.season,
            });
        } else if (!this.hasNaturallyExpired && this.needsEndRecovery)
            this.emitUI(UIEventName.BakingContest_openRequested, { recovery: true });
    }
    public buildGameEntryData(showBanner = false): GameActivityEntryData {
        const snapshot = this.snapshotValue;
        return {
            activityId: this.activityId,
            visible: this.canEnter() && this.isOpen(),
            progress: snapshot ? getBakingContestTeams(snapshot)[0] : 0,
            max: snapshot?.targetScore ?? 0,
            rank: 0,
            end_time: this.endTime,
            hasStart: snapshot?.matchState === BakingContestMatchState.Racing,
            hint: this.getHintNumber(),
            bakingContest: {
                matchId: snapshot?.matchId ?? '',
                matchState: snapshot?.matchState ?? BakingContestMatchState.Unknown,
                round: snapshot?.round ?? 0,
                showBanner,
                players:
                    snapshot?.players.map(player => ({
                        slotId: player.slotId,
                        team: player.team,
                        score: player.score,
                    })) ?? [],
            },
        };
    }
    public getHintNumber(): number {
        return this.canEnter() && this.isOpen() && this.snapshotValue?.matchState !== BakingContestMatchState.Racing
            ? 1
            : 0;
    }
    /** 同一期排期修正只作废比赛会话，不消费公共开始、结束提示。 */
    private clearMatchData(): void {
        this.resultPreview.clear();
        this.clearBoardScoreSources();
        this.resetBanner();
        this.generation++;
        this.operationEpoch++;
        this.finishRequest?.(false);
        this.finishDisplay?.(false);
        this.finishRequest = undefined;
        this.finishDisplay = undefined;
        this.requestPromise = undefined;
        this.displayPromise = undefined;
        this.pendingDisplay = undefined;
        this.snapshotValue = undefined;
        this.display = undefined;
        this.presentationToken++;
        this.buffered.clear();
        this.confirmed.clear();
        this.errorText = '';
    }
    protected clearRuntimeData(): void {
        this.openGeneration++;
        this.clearMatchData();
        this.pendingActivityInfo = undefined;
        this.endNoticeAcknowledged = false;
        this.completionNoticePending = false;
        this.startNoticeShown = false;
        this.endTag = ActivityEndTag.None;
        this.season_begin = ActivityStartPopupTag.Hide;
        this.season_end = ActivityEndPopupTag.Hide;
    }
    public clear(): void {
        this.disposed = true;
        this.clearRuntimeData();
        super.clear();
    }
}
