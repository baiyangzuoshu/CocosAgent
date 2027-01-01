import { ActivityEndPopupTag, ActivityEndTag, ActivityStartPopupTag, ActivityState } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { ActivityPopupItemPriority, ActivityType, createActivityPopupInstanceConfig } from '../Config/UIName';
import {
    ClientEvent,
    type ActivityInfo,
    type activityItemData,
    type ApiRequestSucceeded,
    type DriftScoreFlight,
    type GameActivityEntryData,
} from '../Config/types';
import HttpManager from '../../FrameWork/manager/HttpManager';
import { NetRequestCode } from '../ServerProxy/NetRequestCode';
import { SocketId } from '../ServerProxy/msgID';
import { convertLongToNumber, type ProtoLongToNumber } from '../ServerProxy/ProtoLongUtil';
import {
    decodeS2C_Drift_Notify,
    type S2C_Drift_Notify,
    type S2C_DriftInfo_Res,
    type S2C_DriftDisplay_Res,
    type RewardData,
} from '../ServerProxy/Protocol';
import PlayerManager from '../Manager/PlayerManager';
import ActivityBaseModel from './ActivityBaseModel';
import LegacyApiAdapter from './Api/LegacyApiAdapter';
import TreasureDriftProgress, { isTreasureDriftInteger } from './TreasureDriftProgress';
import type { TreasureDriftRewardConfig, TreasureDriftReward } from './TreasureDriftTypes';
import { TreasureDriftEndReason } from './TreasureDriftTypes';

type DriftNotify = ProtoLongToNumber<S2C_Drift_Notify>;
type DriftInfo = ProtoLongToNumber<S2C_DriftInfo_Res>;

type DriftFlightSource = Pick<DriftScoreFlight, 'kind' | 'worldPos'>;

interface PendingDriftScore {
    readonly requestId: string;
    score?: number;
    operationSucceeded: boolean;
    flight?: DriftFlightSource;
    flightCancelled: boolean;
    timer: ReturnType<typeof setTimeout>;
}

interface DriftState {
    readonly score: number;
    readonly stageId: number;
    readonly stageScore: number;
    readonly rewardStep?: number;
}

interface DriftRewardBatch {
    readonly totalScore: number;
    readonly rewards: readonly TreasureDriftReward[];
}

interface DriftDisplayState {
    readonly stageId: number;
    readonly score: number;
    readonly actualScore: number;
}

interface DriftDisplayRequest {
    readonly season: number;
    readonly score: number;
}

/** 服务器剩余积分在此转换为累计表现进度；道具库存只沿 StatePatch 同步。 */
export default class TreasureDriftDataModel extends ActivityBaseModel {
    private static readonly pairTimeoutMs = 3000;
    private static readonly notifyRetentionMs = 10000;
    private static readonly maxPendingScores = 128;
    private static readonly maxCompletedRequests = 256;
    private readonly pendingScores = new Map<string, PendingDriftScore>();
    private readonly completedRequests = new Set<string>();
    private calculator?: TreasureDriftProgress;
    private actualScore = 0;
    private stateInitialized = false;
    private lastNotifyScore = -1;
    private readonly pendingRewards: DriftRewardBatch[] = [];
    private readonly pendingNotifications: DriftNotify[] = [];
    private infoRequest?: Promise<void>;
    private cancelInfoRequest?: () => void;
    private requestGeneration = 0;
    private presentationToken = 0;
    private presentationRewardCount = 0;
    private displayedScore = 0;
    // 查询恢复的游标不代表本客户端播过；只有表现完成才能推进这个下界。
    private presentedScore = 0;
    private serverDisplayedScore?: number;
    private displayRequest?: DriftDisplayRequest;
    private activityEnded = false;
    private pendingExpiryPopup = false;
    private pendingCompletionPopup = false;
    private pendingPreviousEndPopup = false;
    private previousEndNoticeShown = false;
    private endNoticeShown = false;
    private startNoticeShown = false;
    private pendingActivityInfo?: ActivityInfo;

    constructor() {
        super();
        this.activityId = ActivityType.TreasureDrift;
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.activityId.toString(),
            this.onActivityEnd,
            this,
        );
        this.addUIEventListener(SocketId.S2C_Drift_Notify, this.onDriftNotify, this);
        this.addUIEventListener(ClientEvent.BinSocketReady, this.ensureRuntimeData, this);
        this.addUIEventListener(ClientEvent.BinSocketVerified, this.ensureRuntimeData, this);
        this.addUIEventListener(ClientEvent.ApiRequestSucceeded, this.onRequestSucceeded, this);
        this.addUIEventListener(ClientEvent.BinSocketClose, this.clearPendingScores, this);
        this.addUIEventListener(ClientEvent.BinSocketError, this.clearPendingScores, this);
    }

    public initActivityInfo(info: ActivityInfo): void {
        // 公共回包先分发 info 再分发排期，换期信息等待对应排期清理完成后应用。
        if (info.season !== this.season) {
            this.pendingActivityInfo = info;
            return;
        }
        this.applyActivityInfo(info);
    }

    public initActivityData(data: activityItemData): void {
        super.initActivityData(data);
        const info = this.pendingActivityInfo;
        this.pendingActivityInfo = undefined;
        if (info && info.season === this.season) this.applyActivityInfo(info);
        this.updateTime(PlayerManager.getInstance().getCurrentServerTime());
        this.notifyStateChanged();
    }

    private applyActivityInfo(info: ActivityInfo): void {
        // 同期保留服务器已确认的完成状态；换期由 clearRuntimeData 重置。
        super.initActivityInfo(
            this.endTag === ActivityEndTag.Ended ? { ...info, end_tag: ActivityEndTag.Ended } : info,
        );
        if (this.startNoticeShown) this.season_begin = ActivityStartPopupTag.Hide;
        if (this.endNoticeShown || (this.previousEndNoticeShown && this.isOpen())) {
            this.season_end = ActivityEndPopupTag.Hide;
        }
        this.broadcastGameEntry();
    }

    /** 局内入口读取最新实际档位；max 为 0 表示已完成，读取不发起请求。 */
    public buildGameEntryData(): GameActivityEntryData {
        const position = this.calculator?.getPosition(this.actualScore);
        return {
            activityId: this.activityId,
            visible: this.isOpen() && !this.activityEnded && !!position,
            progress: position?.score ?? 0,
            max: position?.target ?? 0,
            rank: 0,
            end_time: this.endTime,
        };
    }

    private notifyStateChanged(): void {
        this.emitUI(UIEventName.TreasureDrift_stateChanged);
        this.broadcastGameEntry();
    }

    public isOpen(nowSec?: number): boolean {
        return !this.endNoticeShown && this.getActivityState(undefined, nowSec) === ActivityState.InProgress;
    }

    public canEnter(): boolean {
        return (
            this.season > 0 &&
            (this.isOpen() ||
                !!this.pendingEndReason ||
                (this.pendingCompletionPopup && !this.endNoticeShown) ||
                this.pendingRewards.length > 0 ||
                this.pendingNotifications.length > 0)
        );
    }

    public hasStartPopup(): boolean {
        return !this.startNoticeShown && this.isOpen() && !this.pendingEndReason;
    }

    public checkShowStartPopup(isStartPopupEnabled: () => boolean): void {
        if (!isStartPopupEnabled() || !this.hasStartPopup() || !this.needShowStartPopup()) return;
        // 排队和加载由原 UI 路由去重；成功展示前保留开始提示，失败后下次公共检查可重试。
        this.showActivityStartUI();
    }

    public acknowledgeStart(): void {
        if (!this.hasStartPopup()) return;
        this.startNoticeShown = true;
        this.season_begin = ActivityStartPopupTag.Hide;
    }

    public showActivityStartUI(): void {
        this.emitUI(UIControllerName.UIController_UITreasureDrift, {
            popupConfig: createActivityPopupInstanceConfig(this.activityId, ActivityPopupItemPriority.Start),
        });
    }

    public checkShowEndPopups(): void {
        this.updateTime(PlayerManager.getInstance().getCurrentServerTime());
        // ActivityGet 的排期/积分/season_begin 均为本期，season_end 可能仍待展示上一期结束。
        if (this.pendingPreviousEndPopup || (this.isOpen() && this.needShowEndPopup())) {
            this.pendingPreviousEndPopup = true;
            this.emitUI(UIControllerName.UIController_UITreasureDriftEnded, {
                reason: TreasureDriftEndReason.Expired,
                season: this.season,
                previousSeason: true,
            });
            return;
        }
        if (this.season <= 0 || this.endNoticeShown) return;
        if (this.pendingCompletionPopup) {
            // 在线完成保留到确认；按未播内容恢复主页或结束页，失败后等待下次公共检查。
            if (this.canShowEndPopup(TreasureDriftEndReason.Completed)) {
                this.emitUI(UIControllerName.UIController_UITreasureDriftEnded, {
                    reason: TreasureDriftEndReason.Completed,
                    season: this.season,
                });
            } else {
                this.emitUI(UIControllerName.UIController_UITreasureDrift, {
                    popupConfig: createActivityPopupInstanceConfig(
                        this.activityId,
                        ActivityPopupItemPriority.ClaimedReward,
                    ),
                });
            }
            return;
        }
        // 普通档位也保留真实领奖表现；配置未就绪时只恢复含奖励的推送，不强弹纯积分变化。
        if (
            this.isOpen() &&
            (this.pendingRewards.length > 0 ||
                this.pendingNotifications.some((message: DriftNotify): boolean => (message['items']?.length ?? 0) > 0))
        ) {
            this.emitUI(UIControllerName.UIController_UITreasureDrift, {
                popupConfig: createActivityPopupInstanceConfig(
                    this.activityId,
                    ActivityPopupItemPriority.ClaimedReward,
                ),
            });
            return;
        }
        if (!this.needShowEndPopup()) return;
        this.pendingExpiryPopup = true;
        if (this.pendingRewards.length > 0 || this.pendingNotifications.length > 0) {
            this.emitUI(UIControllerName.UIController_UITreasureDrift, {
                popupConfig: createActivityPopupInstanceConfig(this.activityId, ActivityPopupItemPriority.Ended),
            });
        } else {
            // 到期后登录直接展示结束页，无需恢复主页或补播未领奖的积分。
            this.emitUI(UIControllerName.UIController_UITreasureDriftEnded, {
                reason: TreasureDriftEndReason.Expired,
                season: this.season,
            });
        }
    }

    private onActivityEnd(): void {
        // 迟到的上一期结束事件不能结束已经切换的新一期。
        this.updateTime(PlayerManager.getInstance().getCurrentServerTime());
    }

    /** 正式活动回包提供的结束时间，单位为 Unix 秒；0 表示尚未配置。 */
    public setEndTime(endTime: number): boolean {
        if (!isTreasureDriftInteger(endTime) || endTime === this.endTime) return false;
        this.endTime = endTime;
        this.notifyStateChanged();
        return true;
    }

    public updateTime(nowSeconds: number): void {
        if (Number.isFinite(nowSeconds) && this.endTime > 0 && nowSeconds >= this.endTime) this.endActivity();
    }

    /** 记录到期以隐藏入口；结束弹窗等待公共活动刷新后的判断。 */
    public endActivity(): void {
        if (this.activityEnded) return;
        this.activityEnded = true;
        this.notifyStateChanged();
    }

    public get pendingEndReason(): TreasureDriftEndReason | undefined {
        if (this.endNoticeShown) return undefined;
        if (
            this.pendingCompletionPopup &&
            this.displayedScore >= this.actualScore &&
            this.pendingRewards.length === 0
        ) {
            return TreasureDriftEndReason.Completed;
        }
        return this.pendingExpiryPopup ? TreasureDriftEndReason.Expired : undefined;
    }

    public canShowEndPopup(reason: TreasureDriftEndReason, previousSeason = false): boolean {
        if (previousSeason) {
            return (
                this.pendingPreviousEndPopup &&
                !this.previousEndNoticeShown &&
                reason === TreasureDriftEndReason.Expired
            );
        }
        return (
            this.pendingEndReason === reason &&
            this.pendingRewards.length === 0 &&
            this.pendingNotifications.length === 0 &&
            (reason === TreasureDriftEndReason.Expired || this.displayedScore >= this.actualScore)
        );
    }

    public acknowledgeEnd(reason: TreasureDriftEndReason, previousSeason = false): boolean {
        if (!this.canShowEndPopup(reason, previousSeason)) return false;
        if (previousSeason) {
            this.pendingPreviousEndPopup = false;
            this.previousEndNoticeShown = true;
            if (this.isOpen()) this.season_end = ActivityEndPopupTag.Hide;
            return true;
        }
        this.endNoticeShown = true;
        this.season_end = ActivityEndPopupTag.Hide;
        this.emitUI(UIEventName.UIMain_refreshActivity);
        this.broadcastGameEntry();
        return true;
    }

    public needPreloadRuntimeData(): boolean {
        return !this.calculator;
    }

    public ensureRuntimeData(): void {
        if (this.season <= 0 || !this.canEnter()) return;
        this.netDriftInfo().catch((error: unknown): void => {
            console.error('[TreasureDrift] 查询活动状态失败', error);
        });
    }

    /** 同期并发查询共用请求；换期/退出会使旧请求及回包失效。 */
    public netDriftInfo(): Promise<void> {
        if (this.infoRequest) return this.infoRequest;
        const season = this.season;
        if (season <= 0) return Promise.reject(new Error('宝藏漂流尚未下发活动排期'));
        const generation = ++this.requestGeneration;
        const request = new Promise<void>((resolve, reject): void => {
            this.cancelInfoRequest = (): void => reject(new Error('宝藏漂流排期已失效'));
            HttpManager.Instance.request<S2C_DriftInfo_Res, Record<string, never>>(
                {
                    msgId: NetRequestCode.DriftInfo,
                    param: {},
                },
                (response: S2C_DriftInfo_Res): void => {
                    if (generation !== this.requestGeneration || season !== this.season) {
                        reject(new Error('宝藏漂流排期已变化'));
                        return;
                    }
                    try {
                        this.applyDriftInfo(convertLongToNumber(response));
                        resolve();
                    } catch (error) {
                        reject(error);
                    }
                },
                reject,
            );
        });
        const finish = (): void => {
            if (generation !== this.requestGeneration) return;
            this.infoRequest = undefined;
            this.cancelInfoRequest = undefined;
        };
        this.infoRequest = request.then(
            (): void => finish(),
            (error: unknown): never => {
                finish();
                throw error;
            },
        );
        return this.infoRequest;
    }

    private applyDriftInfo(info: DriftInfo): void {
        this.requirePeriod(info['activity_id'], info['plan_id']);
        const season = this.season;
        const normal = (info['stages'] ?? []).map(stage => ({
            round: stage['stage_id'] ?? 0,
            score: stage['score'] ?? 0,
            rewards: this.mapRewards(stage['items'] ?? []),
        }));
        const calculator = new TreasureDriftProgress({ version: `${this.season}:${JSON.stringify(normal)}`, normal });
        const total = this.getServerTotal(
            {
                score: info['current_score'] ?? 0,
                stageId: info['stage_id'] ?? 0,
                stageScore: info['stage_score'] ?? 0,
                rewardStep: info['reward_step'] ?? 0,
            },
            calculator,
        );
        const displayed =
            info['display_stage_id'] === undefined
                ? undefined
                : this.getDisplayTotal(
                      {
                          stageId: info['display_stage_id'],
                          score: info['display_score'] ?? 0,
                          actualScore: total,
                      },
                      calculator,
                  );
        const endTime = info['end_time'] ?? 0;
        if (!isTreasureDriftInteger(endTime)) throw new Error('宝藏漂流结束时间无效');
        if (this.calculator && this.calculator.config.version !== calculator.config.version) {
            throw new Error('宝藏漂流同一期奖励配置发生变化');
        }
        if (!this.calculator) this.calculator = calculator;
        this.replayNotifications(displayed);
        if (season !== this.season) throw new Error('宝藏漂流排期已变化');
        if (!this.stateInitialized) {
            // 展示游标恢复动画起点；查询不包含历史到账奖励，不能按配置补发。
            this.actualScore = total;
            this.displayedScore = displayed ?? total;
            this.stateInitialized = true;
        } else if (total > this.actualScore) {
            this.actualScore = total;
        }
        if (displayed !== undefined) this.serverDisplayedScore = Math.max(this.serverDisplayedScore ?? 0, displayed);
        this.endTime = endTime;
        this.updateTime(PlayerManager.getInstance().getCurrentServerTime());
        this.notifyStateChanged();
        this.netDriftDisplay();
    }

    private replayNotifications(initialDisplayed?: number): void {
        const pending: Array<{ message: DriftNotify; totalScore: number }> = [];
        this.pendingNotifications.splice(0).forEach((message: DriftNotify): void => {
            try {
                pending.push({ message, totalScore: this.notifyTotal(message) });
            } catch (error) {
                console.error('[TreasureDrift] 暂存积分推送无效', error);
            }
        });
        pending.sort((a, b): number => a.totalScore - b.totalScore);
        pending.forEach((entry): void => {
            try {
                this.applyDriftNotify(entry.message, initialDisplayed);
            } catch (error) {
                console.error('[TreasureDrift] 暂存积分推送无效', error);
            }
        });
    }

    private requirePeriod(activityId = 0, planId = 0): void {
        if (activityId !== this.activityId || planId <= 0 || planId !== this.season) {
            throw new Error('宝藏漂流回包与当前排期不一致');
        }
    }

    private mapRewards(items: ProtoLongToNumber<RewardData>[]): readonly TreasureDriftReward[] {
        return items.map((item): TreasureDriftReward => {
            const itemId = item['id'] ?? 0;
            const count = item['num'] ?? 0;
            if (!isTreasureDriftInteger(itemId) || itemId === 0 || !isTreasureDriftInteger(count) || count === 0) {
                throw new Error('宝藏漂流奖励数据无效');
            }
            return Object.freeze({ itemId, count });
        });
    }

    private getServerTotal(state: DriftState, calculator: TreasureDriftProgress): number {
        if (![state.score, state.stageId, state.stageScore].every(isTreasureDriftInteger)) {
            throw new Error('宝藏漂流积分数据无效');
        }
        const levels = calculator.config.normal;
        const index = state.stageId === 0 ? levels.length : levels.findIndex(level => level.round === state.stageId);
        if (
            index < 0 ||
            state.stageScore !== (levels[index]?.score ?? 0) ||
            (index < levels.length && state.score >= state.stageScore) ||
            (state.rewardStep !== undefined && state.rewardStep !== (levels[index - 1]?.round ?? 0))
        ) {
            throw new Error('宝藏漂流档位与奖励配置不一致');
        }
        const completed = levels.slice(0, index).reduce((sum, level): number => sum + level.score, 0);
        const total = completed + (index === levels.length ? 0 : state.score);
        if (!isTreasureDriftInteger(total)) throw new Error('宝藏漂流累计积分超出范围');
        return total;
    }

    private notifyTotal(message: DriftNotify): number {
        return this.getServerTotal(
            {
                score: message['current_score'] ?? 0,
                stageId: message['stage_id'] ?? 0,
                stageScore: message['stage_score'] ?? 0,
            },
            this.progress,
        );
    }

    /** before_score 是档内积分；末档可能截断超额加分，只接受可唯一还原的累计起点。 */
    private getNotifyBeforeTotal(message: DriftNotify, total: number): number | undefined {
        const beforeScore = message['before_score'] ?? 0;
        const addScore = message['add_score'] ?? 0;
        const finished = this.progress.getPosition(total).finished;
        let completed = 0;
        let beforeTotal: number | undefined;
        for (const level of this.progress.config.normal) {
            const candidate = completed + beforeScore;
            if (
                beforeScore < level.score &&
                isTreasureDriftInteger(candidate) &&
                candidate < total &&
                (finished ? addScore >= total - candidate : candidate === total - addScore)
            ) {
                if (beforeTotal !== undefined) return undefined;
                beforeTotal = candidate;
            }
            completed += level.score;
        }
        return beforeTotal;
    }

    /** 展示协议保留真实配置编号；末档完成的 (末档编号, 0) 对应累计终点。 */
    private getDisplayTotal(state: DriftDisplayState, calculator: TreasureDriftProgress): number {
        const levels = calculator.config.normal;
        const index = levels.findIndex(level => level.round === state.stageId);
        if (index < 0 || !isTreasureDriftInteger(state.score) || state.score >= levels[index].score) {
            throw new Error('宝藏漂流展示档位与配置不一致');
        }
        const total =
            state.score === 0 && index === levels.length - 1 && calculator.getPosition(state.actualScore).finished
                ? state.actualScore
                : levels.slice(0, index).reduce((sum, level): number => sum + level.score, 0) + state.score;
        if (!isTreasureDriftInteger(total) || total > state.actualScore)
            throw new Error('宝藏漂流展示进度超过实际进度');
        return total;
    }

    /** 仅上传已完成且超过服务器游标的进度；串行合并，失败后不重放旧请求。 */
    private netDriftDisplay(): void {
        if (
            this.displayRequest ||
            this.serverDisplayedScore === undefined ||
            this.displayedScore <= this.serverDisplayedScore ||
            !this.isOpen()
        )
            return;
        const request: DriftDisplayRequest = { season: this.season, score: this.displayedScore };
        const position = this.progress.getPosition(request.score);
        const level =
            this.progress.config.normal[position.finished ? position.completedLevels - 1 : position.completedLevels];
        this.displayRequest = request;
        const isCurrent = (): boolean => this.displayRequest === request && this.season === request.season;
        HttpManager.Instance.request<S2C_DriftDisplay_Res, { 'display_stage_id': number; 'display_score': number }>(
            {
                msgId: NetRequestCode.DriftDisplay,
                param: { 'display_stage_id': level.round, 'display_score': position.score },
            },
            (response: S2C_DriftDisplay_Res): void => {
                if (!isCurrent()) return;
                this.displayRequest = undefined;
                try {
                    const saved = convertLongToNumber(response);
                    const total = this.getDisplayTotal(
                        {
                            stageId: saved['display_stage_id'] ?? 0,
                            score: saved['display_score'] ?? 0,
                            actualScore: this.actualScore,
                        },
                        this.progress,
                    );
                    if (total < request.score) throw new Error('服务器保存的展示进度低于本次提交');
                    this.serverDisplayedScore = Math.max(this.serverDisplayedScore ?? 0, total);
                    this.netDriftDisplay();
                } catch (error) {
                    console.error('[TreasureDrift] 保存展示进度失败', error);
                }
            },
            (error: unknown): void => {
                if (!isCurrent()) return;
                this.displayRequest = undefined;
                console.error('[TreasureDrift] 保存展示进度失败', error);
            },
        );
    }

    private onDriftNotify(data: Uint8Array): void {
        try {
            const message = convertLongToNumber(decodeS2C_Drift_Notify(data));
            if (message['activity_id'] !== this.activityId || message['plan_id'] !== this.season) return;
            const season = this.season;
            const wasOpen = this.isOpen();
            if (!this.calculator) {
                this.pendingNotifications.push(message);
                this.ensureRuntimeData();
            } else {
                this.applyDriftNotify(message);
            }
            // 最后一笔推送可能已设置 end_tag；仍允许这笔操作完成原有的局内表现。
            if (this.season === season) this.receiveScoreFlight(message, wasOpen);
        } catch (error) {
            console.error('[TreasureDrift] 积分推送无效', error);
        }
    }

    private hasCurrentSchedule(): boolean {
        const now = PlayerManager.getInstance().getCurrentServerTime();
        return this.season > 0 && now >= this.startTime && now < this.endTime;
    }

    private getPendingScore(requestId: string): PendingDriftScore | undefined {
        if (!requestId || this.completedRequests.has(requestId)) return undefined;
        const existing = this.pendingScores.get(requestId);
        if (existing) return existing;
        if (this.pendingScores.size >= TreasureDriftDataModel.maxPendingScores) {
            const oldest: PendingDriftScore | undefined = this.pendingScores.values().next().value;
            if (oldest) this.finishPendingScore(oldest);
        }
        const pending: PendingDriftScore = {
            requestId,
            operationSucceeded: false,
            flightCancelled: false,
            timer: setTimeout((): void => this.finishPendingScore(pending), TreasureDriftDataModel.notifyRetentionMs),
        };
        this.pendingScores.set(requestId, pending);
        return pending;
    }

    private finishPendingScore(pending: PendingDriftScore): void {
        if (this.pendingScores.get(pending.requestId) !== pending) return;
        clearTimeout(pending.timer);
        this.pendingScores.delete(pending.requestId);
        this.completedRequests.add(pending.requestId);
        if (this.completedRequests.size > TreasureDriftDataModel.maxCompletedRequests) {
            const oldest: string | undefined = this.completedRequests.values().next().value;
            if (oldest !== undefined) this.completedRequests.delete(oldest);
        }
    }

    private clearPendingScores(): void {
        this.pendingScores.forEach((pending: PendingDriftScore): void => this.finishPendingScore(pending));
    }

    public cancelBoardFlights(): void {
        this.pendingScores.forEach((pending: PendingDriftScore): void => {
            pending.flight = undefined;
            pending.flightCancelled = true;
        });
    }

    private onRequestSucceeded(data: ApiRequestSucceeded): void {
        const isMerge = data.msgId === NetRequestCode.merge;
        const isOrder = data.msgId === NetRequestCode.menureward;
        const isShop = data.msgId === NetRequestCode.DiamondBuy;
        const param = data.param;
        const isBubble =
            data.msgId === NetRequestCode.buy &&
            param !== null &&
            typeof param === 'object' &&
            'cate' in param &&
            param['cate'] === 0;
        if (!isMerge && !isOrder && !isShop && !isBubble) return;
        if (!this.isOpen() && !this.pendingScores.has(data.requestId)) return;
        const pending = this.getPendingScore(data.requestId);
        if (!pending) return;
        const response = data.response;
        if (
            isShop ||
            (isMerge &&
                (!response ||
                    typeof response !== 'object' ||
                    !('drift_notify' in response) ||
                    response['drift_notify'] !== 1))
        ) {
            this.finishPendingScore(pending);
            return;
        }
        pending.operationSucceeded = true;
        if (pending.score === undefined) {
            clearTimeout(pending.timer);
            // 仅结束缺少积分通知的表现等待，绝不重发已经成功的业务请求。
            pending.timer = setTimeout(
                (): void => this.finishPendingScore(pending),
                TreasureDriftDataModel.pairTimeoutMs,
            );
        }
        this.tryPresentScore(pending);
    }

    public queueScoreFlight(options: DriftFlightSource & { response: object }): void {
        const requestId = LegacyApiAdapter.getResponseRequestId(options.response);
        if (!requestId || (!this.isOpen() && !this.pendingScores.has(requestId))) return;
        const pending = this.getPendingScore(requestId);
        if (!pending || pending.flightCancelled) return;
        pending.flight = { kind: options.kind, worldPos: { x: options.worldPos.x, y: options.worldPos.y } };
        this.tryPresentScore(pending);
    }

    private receiveScoreFlight(message: DriftNotify, wasOpen: boolean): void {
        const requestId = message['request_id'] ?? '';
        const score = message['add_score'] ?? 0;
        if (
            !requestId ||
            !this.hasCurrentSchedule() ||
            !isTreasureDriftInteger(score) ||
            (!wasOpen && !this.pendingScores.has(requestId))
        )
            return;
        const pending = this.getPendingScore(requestId);
        if (!pending || pending.score !== undefined) return;
        pending.score = score;
        clearTimeout(pending.timer);
        pending.timer = setTimeout(
            (): void => this.finishPendingScore(pending),
            TreasureDriftDataModel.notifyRetentionMs,
        );
        this.tryPresentScore(pending);
    }

    private tryPresentScore(pending: PendingDriftScore): void {
        const score = pending.score;
        if (score === undefined || !pending.operationSucceeded) return;
        if (pending.flightCancelled || score <= 0) {
            this.finishPendingScore(pending);
            return;
        }
        if (!pending.flight) return;
        const flight: DriftScoreFlight = {
            ...pending.flight,
            requestId: pending.requestId,
            planId: this.season,
            score,
        };
        this.finishPendingScore(pending);
        this.emitUI(UIEventName.UIGame_driftScoreFlight, flight);
    }

    private applyDriftNotify(message: DriftNotify, initialDisplayed?: number): void {
        this.requirePeriod(message['activity_id'], message['plan_id']);
        const total = this.notifyTotal(message);
        const addScore = message['add_score'] ?? 0;
        const beforeScore = message['before_score'] ?? 0;
        if (!isTreasureDriftInteger(addScore) || !isTreasureDriftInteger(beforeScore)) {
            throw new Error('宝藏漂流增量积分无效');
        }
        const rewards = this.mapRewards(message['items'] ?? []);
        const displayed =
            message['display_stage_id'] === undefined
                ? undefined
                : this.getDisplayTotal(
                      {
                          stageId: message['display_stage_id'],
                          score: message['display_score'] ?? 0,
                          actualScore: total,
                      },
                      this.progress,
                  );
        const endTag = message['end_tag'] ?? this.endTag;
        if (endTag !== ActivityEndTag.None && endTag !== ActivityEndTag.Ended) throw new Error('宝藏漂流结束标记无效');
        // request_id 仅关联业务请求；按同一期的单调累计进度过滤重复/过期状态。
        if (total <= this.lastNotifyScore) {
            // 同分补充的服务器结束/展示状态仍可落地，但绝不重复消费奖励增量。
            if (total === this.lastNotifyScore) {
                const displayChanged = displayed !== undefined && displayed > (this.serverDisplayedScore ?? -1);
                const endChanged = endTag === ActivityEndTag.Ended && this.endTag !== endTag;
                if (displayChanged) this.serverDisplayedScore = displayed;
                if (endChanged) this.endTag = endTag;
                if (displayChanged || endChanged) this.notifyStateChanged();
            }
            return;
        }
        if (!this.stateInitialized) {
            // 配置加载前暂存的推送也使用真实档位还原；末档截断后不能按增量反减。
            const before =
                this.getNotifyBeforeTotal(message, total) ??
                (this.progress.getPosition(total).finished
                    ? (initialDisplayed ?? displayed ?? total)
                    : Math.max(0, total - addScore));
            this.displayedScore = Math.min(displayed ?? before, before, initialDisplayed ?? before);
            this.stateInitialized = true;
        } else if (rewards.length > 0) {
            const before = this.getNotifyBeforeTotal(message, total);
            if (before !== undefined) {
                // 首次查询可能已读到本次发奖后的游标；补回未播区间，但不回退真实播完的进度。
                const origin = Math.max(this.presentedScore, before);
                if (origin < this.displayedScore) {
                    this.displayedScore = origin;
                    this.presentationToken++;
                }
            }
        }
        this.lastNotifyScore = total;
        this.actualScore = Math.max(this.actualScore, total);
        if (rewards.length > 0) this.pendingRewards.push({ totalScore: total, rewards });
        // 只有在线完成推送安排完成提示；查询到已完成状态不补弹。
        if (this.progress.getPosition(total).finished) this.pendingCompletionPopup = true;
        if (displayed !== undefined) this.serverDisplayedScore = Math.max(this.serverDisplayedScore ?? 0, displayed);
        if (endTag === ActivityEndTag.Ended) this.endTag = endTag;
        this.notifyStateChanged();
        if (rewards.length > 0 && this.canEnter()) {
            this.emitUI(UIControllerName.UIController_UITreasureDrift, {
                popupConfig: createActivityPopupInstanceConfig(
                    this.activityId,
                    ActivityPopupItemPriority.ClaimedReward,
                ),
            });
        }
    }

    public getPendingRewards(totalScore: number): readonly TreasureDriftReward[] {
        const rewards: TreasureDriftReward[] = [];
        this.pendingRewards.forEach((batch: DriftRewardBatch): void => {
            if (batch.totalScore <= totalScore) rewards.push(...batch.rewards);
        });
        return Object.freeze(rewards);
    }

    /** 奖励配置统一入口；正式配置来自 DriftInfo.stages。 */
    public getRewardConfig(): TreasureDriftRewardConfig {
        if (!this.calculator) throw new Error('宝藏漂流奖励配置尚未加载');
        return this.calculator.config;
    }

    /** 累计表现进度写入入口，不计算或发放实际奖励。 */
    public setTotalScore(totalScore: number): boolean {
        if (!isTreasureDriftInteger(totalScore) || totalScore === this.actualScore) {
            return false;
        }
        // 同时验证大数边界和奖励汇总，非法分数不得先覆盖当前状态。
        try {
            this.progress.getPosition(totalScore);
            this.progress.getRewards(0, totalScore);
        } catch {
            return false;
        }
        if (totalScore < this.actualScore) {
            this.displayedScore = Math.min(this.displayedScore, totalScore);
            this.presentedScore = Math.min(this.presentedScore, totalScore);
            this.pendingCompletionPopup = false;
            this.presentationToken++;
        }
        this.actualScore = totalScore;
        this.notifyStateChanged();
        return true;
    }

    public get progress(): TreasureDriftProgress {
        if (!this.calculator) this.calculator = new TreasureDriftProgress(this.getRewardConfig());
        return this.calculator;
    }

    public get totalScore(): number {
        return this.actualScore;
    }
    public get displayed(): number {
        return this.displayedScore;
    }
    public get hasRewardConfig(): boolean {
        return !!this.calculator;
    }

    public beginPresentation(): number {
        this.presentationRewardCount = this.pendingRewards.length;
        return ++this.presentationToken;
    }

    public isPresentationCurrent(token: number): boolean {
        return token > 0 && token === this.presentationToken;
    }

    public finishPresentation(token: number, score: number): boolean {
        if (
            !this.isPresentationCurrent(token) ||
            !isTreasureDriftInteger(score) ||
            score < this.displayedScore ||
            score > this.actualScore
        )
            return false;
        this.displayedScore = score;
        this.presentedScore = Math.max(this.presentedScore, score);
        // 只消费本次开始时捕获的奖励，期间新到的推送仍留待下一次展示。
        for (let index = this.presentationRewardCount - 1; index >= 0; index--) {
            if (this.pendingRewards[index].totalScore <= score) this.pendingRewards.splice(index, 1);
        }
        this.presentationRewardCount = 0;
        this.netDriftDisplay();
        return true;
    }

    public cancelPresentation(token: number): void {
        if (this.isPresentationCurrent(token)) this.presentationToken++;
    }

    public clear(): void {
        this.startTime = 0;
        this.endTime = 0;
        this.season = 0;
        this.group = 0;
        this.pendingActivityInfo = undefined;
        this.clearRuntimeData();
        super.clear();
    }

    protected clearRuntimeData(): void {
        this.clearPendingScores();
        this.completedRequests.clear();
        this.requestGeneration++;
        this.cancelInfoRequest?.();
        this.cancelInfoRequest = undefined;
        this.infoRequest = undefined;
        this.stateInitialized = false;
        this.lastNotifyScore = -1;
        this.pendingRewards.length = 0;
        this.pendingNotifications.length = 0;
        this.presentationRewardCount = 0;
        this.actualScore = 0;
        this.calculator = undefined;
        this.displayedScore = 0;
        this.presentedScore = 0;
        this.serverDisplayedScore = undefined;
        this.displayRequest = undefined;
        this.activityEnded = false;
        this.pendingExpiryPopup = false;
        this.pendingCompletionPopup = false;
        this.pendingPreviousEndPopup = false;
        this.previousEndNoticeShown = false;
        this.endNoticeShown = false;
        this.startNoticeShown = false;
        this.season_begin = ActivityStartPopupTag.Hide;
        this.season_end = ActivityEndPopupTag.Hide;
        this.endTag = ActivityEndTag.None;
        this._rewardInfo.clear();
        this.presentationToken++;
        this.notifyStateChanged();
    }
}
