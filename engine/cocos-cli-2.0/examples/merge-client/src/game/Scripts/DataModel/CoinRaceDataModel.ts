import HttpManager from '../../FrameWork/manager/HttpManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import {
    ServiceName,
    ActivityEndPopupTag,
    ActivityEndTag,
    Items,
    NetRequestCode,
    WinRewardState,
    WinRoundState,
} from '../Config/Constant';
import { ActivityType, UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { Item, TBCoinBattle, TBRobot, TBRobotImage } from '../Config/JsonTypes';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import { NetManager, type SocketRequestError, type SocketRequestHandle } from '../Net/NetManager';
import { SocketId } from '../ServerProxy/msgID';
import {
    decodeS2C_Winner_Notify,
    decodeS2C_WinnerConfirm_Res,
    encodeC2S_WinnerConfirm_Req,
} from '../ServerProxy/Protocol';
import { convertLongToNumber, numberToLong } from '../ServerProxy/ProtoLongUtil';
import type { ItemInfo } from '../Config/types';
import {
    type ErrorResponse,
    ClientEvent,
    type CoinRaceCompleteTipData,
    type GameActivityEntryData,
    type WinAniData,
    type WinInfoResponse,
    type WinProgressData,
    type WinRewardResponse,
    type WinRobotData,
    type WinRoundData,
    type WinStartResponse,
} from '../Config/types';
import ActivityBaseModel from './ActivityBaseModel';

type RobotProgressOptions = {
    robotId: number;
    time: number;
    random: number;
    incDec: number;
};

type ShowEndedUIOptions = {
    callBack?: string;
    preferPreviousSeason?: boolean;
};

type CompleteTipState = CoinRaceCompleteTipData & {
    showTag: number;
    displayed: boolean;
};

export default class CoinRaceDataModel extends ActivityBaseModel {
    private _coinBattleData!: Map<number, TBCoinBattle>;
    private _robotData!: Map<number, TBRobot>;
    private _robotImageData!: Map<number, TBRobotImage>;

    // 最大轮次
    private _maxRound: number = 12;

    // 一轮回合数
    private _roundCount: number = 10;

    // 轮次数据
    private _roundDataMap: Map<number, WinRoundData> = new Map();
    // 最近一个历史赛季的轮次数据，仅用于跨赛季结算展示
    private _previousRoundDataMap: Map<number, WinRoundData> = new Map();
    private _previousSeason: number = 0;
    // 当前最大轮次缓存，避免每次读取都遍历 _roundDataMap
    private _currentRound: number = -1;

    private _myRoleId: number = -1;

    private _openUI: boolean = false;

    // 领取的奖励
    private _claimReward: Item[] = [];
    // 领取的附加奖励
    private _claimExtraReward: Item[] = [];

    private _callBack: string = '';

    private _isGetInfo: boolean = false;
    private _isWinInfoLoading: boolean = false;
    private _isShowEndedUI: boolean = false;

    private _oldCoinNum: number = 0;

    private _nextLocalRefreshTime: number = 0;
    private _localRefreshInterval: number = 30;

    private _playEndedAnimation: boolean = false;
    private _pendingEndPopup: boolean = false;
    private _isStart: boolean = false;

    private _isWinRewardRequesting = false;
    private _isWinStartRequesting = false;
    private completeTipState?: CompleteTipState;
    private completeTipRequest?: CoinRaceCompleteTipData;
    private winnerConfirmRequest?: SocketRequestHandle;
    private winnerConfirmRetryTimer?: ReturnType<typeof setTimeout>;
    private winnerConfirmRetryCount: number = 0;
    private readonly winnerConfirmRetryDelaysMs: readonly number[] = [1000, 3000, 10000];
    private winnerTipRevision: number = 0;

    get isStart(): boolean {
        return this._isStart;
    }

    set isStart(value: boolean) {
        this._isStart = value;
    }

    constructor() {
        super();
        this.activityId = ActivityType.CoinRace;

        this.addUIEventListener(UIEventName.UICoinRaceMain_openUI, this.openUI, this);
        this.addUIEventListener(UIEventName.UICoinRaceMain_rewardUIEnd, this.onRewardUIEnd, this);
        this.addUIEventListener(UIEventName.UICoinRaceRound_finalPresentationEnd, this.onFinalPresentationEnd, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.activityId.toString(),
            this.onActivityEnd,
            this,
        );
        this.addUIEventListener(
            UIEventName.UIActivity_showActivityStartUI + this.activityId.toString(),
            this.onShowActivityStartUI,
            this,
        );
        this.addUIEventListener(UIEventName.UIGame_setCoin, this.onSetCoin, this);
        this.addUIEventListener(SocketId.S2C_Winner_Notify, this.onWinnerNotify, this);
        this.addUIEventListener(UIEventName.UIOpen_closed, this.requestCompleteTip, this);
        this.addUIEventListener(UIEventName.UIView_Opened, this.requestCompleteTip, this);
        this.addUIEventListener(UIEventName.UIView_Closed, this.requestCompleteTip, this);
        this.addUIEventListener(ClientEvent.BinSocketReady, this.retryWinnerConfirm, this);

        const sch = cc.director.getScheduler();
        sch.enableForTarget(this);
        sch.schedule(this.onTick, this, 1, cc.macro.REPEAT_FOREVER, 0.5, false);
    }

    public clear(): void {
        this.resetCompleteTip();
        this.removeUIEventListener(SocketId.S2C_Winner_Notify, this.onWinnerNotify, this);
        this.removeUIEventListener(UIEventName.UIOpen_closed, this.requestCompleteTip, this);
        this.removeUIEventListener(UIEventName.UIView_Opened, this.requestCompleteTip, this);
        this.removeUIEventListener(UIEventName.UIView_Closed, this.requestCompleteTip, this);
        this.removeUIEventListener(ClientEvent.BinSocketReady, this.retryWinnerConfirm, this);
        this.removeUIEventListener(UIEventName.UICoinRaceMain_openUI, this.openUI, this);
        this.removeUIEventListener(UIEventName.UICoinRaceMain_rewardUIEnd, this.onRewardUIEnd, this);
        this.removeUIEventListener(UIEventName.UICoinRaceRound_finalPresentationEnd, this.onFinalPresentationEnd, this);
        this.removeUIEventListener(
            UIEventName.UIActivity_activityEnd + this.activityId.toString(),
            this.onActivityEnd,
            this,
        );
        this.removeUIEventListener(
            UIEventName.UIActivity_showActivityStartUI + this.activityId.toString(),
            this.onShowActivityStartUI,
            this,
        );
        this.removeUIEventListener(UIEventName.UIGame_setCoin, this.onSetCoin, this);

        const sch = cc.director.getScheduler();
        sch.unschedule(this.onTick, this);

        super.clear();
    }

    private onTick(): void {
        this.checkLocalProgressRefresh();
    }

    private checkLocalProgressRefresh(): void {
        if (!this.isOpen()) {
            this._nextLocalRefreshTime = 0;
            return;
        }

        const currentRoundData = this.getCurrentRoundData();
        if (!currentRoundData || currentRoundData.state !== WinRoundState.InProgress) {
            this._nextLocalRefreshTime = 0;
            return;
        }

        const now = PlayerManager.getInstance().getCurrentServerTime();
        if (this._nextLocalRefreshTime <= 0) {
            this._nextLocalRefreshTime = now + this._localRefreshInterval;
            return;
        }

        if (now < this._nextLocalRefreshTime) {
            return;
        }

        this._nextLocalRefreshTime = now + this._localRefreshInterval;
        this.emitLocalProgressUpdate();
    }

    private emitLocalProgressUpdate(): void {
        this.broadcastGameEntry();
        this.emitUI(UIEventName.UICoinRaceMain_localProgressUpdate);
    }

    get maxRound(): number {
        return this._maxRound;
    }

    get myRoleId(): number {
        return this._myRoleId;
    }

    get playEndedAnimation(): boolean {
        return this._playEndedAnimation;
    }

    set playEndedAnimation(value: boolean) {
        const wasPlaying = this._playEndedAnimation;
        this._playEndedAnimation = value;
        if (wasPlaying && !this._playEndedAnimation) {
            this.flushPendingEndPopup();
        }
    }

    public isMaxRound(round: number): boolean {
        return round === this._maxRound;
    }

    public needPreloadRuntimeData(): boolean {
        return true;
    }

    public ensureRuntimeData(): void {
        if (this._isGetInfo || this._isWinInfoLoading) {
            return;
        }

        this.netWinInfo(false);
    }

    protected clearRuntimeData(): void {
        this.resetCompleteTip();
        this._roundDataMap.clear();
        this._previousRoundDataMap.clear();
        this._previousSeason = 0;
        this._currentRound = -1;
        this._isGetInfo = false;
        this._isWinInfoLoading = false;
        this._isShowEndedUI = false;
        this._playEndedAnimation = false;
        this._pendingEndPopup = false;
        this.isStart = false;
        this._claimReward = [];
        this._claimExtraReward = [];
        this._nextLocalRefreshTime = 0;
        this.broadcastGameEntry();
    }

    private openUI(): void {
        this._openUI = true;
        if (this._isGetInfo) {
            this.handleWinInfoFlow();
            return;
        }

        this.netWinInfo();
    }

    private onRewardUIEnd(): void {
        this.emitUI(UIControllerName.UIController_UICoinRaceRound, { round: this._currentRound, isJump: true });
        this.emitUI(UIEventName.UICoinRaceMain_closeAfterReward);
    }

    private onFinalPresentationEnd(): void {
        if (!this.isMaxRound(this._currentRound)) {
            return;
        }

        this.showEndedUI();
        this.emitUI(UIEventName.UIActivity_getActivityData);
    }

    private onActivityEnd(): void {
        this.resetCompleteTip();
        this.broadcastGameEntry();
    }

    public checkShowEndPopups(): void {
        if (!this.needShowEndPopup() && !this._pendingEndPopup) {
            return;
        }

        if (this.playEndedAnimation) {
            this._pendingEndPopup = true;
            return;
        }

        this._pendingEndPopup = false;
        this.showActivityEndUI();
    }

    private showEndedUI(options?: ShowEndedUIOptions): void {
        this._pendingEndPopup = false;
        this._playEndedAnimation = false;
        this.season_end = ActivityEndPopupTag.Hide;
        const historicalRanks = this.getEndedRoundRanks(options?.preferPreviousSeason ?? false);
        this.emitUI(UIControllerName.UIController_UICoinRaceEnded, {
            callBack: options?.callBack,
            historicalRanks,
        });
    }

    private flushPendingEndPopup(): void {
        if (!this._pendingEndPopup) {
            return;
        }

        this.checkShowEndPopups();
    }

    private showActivityEndUI(): void {
        if (this._isGetInfo) {
            this.showEndedUI({ preferPreviousSeason: true });
        } else {
            this._isShowEndedUI = true;
            this.netWinInfo();
        }
    }

    public hasStartPopup(): boolean {
        return true;
    }

    private onShowActivityStartUI(data: { callBack?: string }): void {
        this._callBack = data?.callBack ?? '';
        this.openUI();
    }

    private onSetCoin(data: { type: string; item_id: number }): void {
        const newCoinNum = PlayerManager.getInstance().getItemNum(Items.Coin);
        const oldCoinNum = this._oldCoinNum;
        this._oldCoinNum = newCoinNum;

        if (oldCoinNum === 0) {
            return;
        }

        if (data.type === 'sell') {
            return;
        }

        const diff = newCoinNum - oldCoinNum;
        if (diff <= 0) {
            return;
        }

        this.updateProgress(diff);
    }

    private updateProgress(diff: number): void {
        const currentRoundData = this.getCurrentRoundData();
        if (!currentRoundData) {
            return;
        }

        if (currentRoundData.state !== WinRoundState.InProgress) {
            return;
        }

        if (diff <= 0) {
            return;
        }

        const targetCount = this.getCoinBattleData(currentRoundData.round)?.coins ?? 0;
        const nextCount = currentRoundData.count + diff;

        currentRoundData.count = targetCount > 0 ? Math.min(nextCount, targetCount) : nextCount;

        this._nextLocalRefreshTime = PlayerManager.getInstance().getCurrentServerTime() + this._localRefreshInterval;

        this.emitLocalProgressUpdate();
    }

    private onWinnerNotify(buffer: Uint8Array): void {
        try {
            const message = convertLongToNumber(decodeS2C_Winner_Notify(buffer));
            this.applyWinnerTip(
                { season: message['season'] ?? 0, round: message['round'] ?? 0 },
                message['show_tag'] ?? 0,
            );
        } catch (error) {
            cc.error('[CoinRace] Invalid Winner notification', error);
        }
    }

    private applyWinnerTip(data: CoinRaceCompleteTipData, showTag: number): void {
        if (
            !Number.isSafeInteger(data.season) ||
            data.season <= 0 ||
            !Number.isSafeInteger(data.round) ||
            data.round <= 0 ||
            data.season !== this.season ||
            !this.isOpen() ||
            data.round < this._currentRound ||
            (showTag !== 0 && showTag !== 1)
        )
            return;

        const state = this.completeTipState;
        if (state && state.season === data.season && state.round > data.round) return;
        if (!state || state.season !== data.season || state.round !== data.round) {
            this.winnerConfirmRequest?.cancel();
            this.winnerConfirmRequest = undefined;
            this.clearWinnerConfirmRetry();
            this.winnerConfirmRetryCount = 0;
            this.completeTipState = { ...data, showTag, displayed: false };
        } else {
            state.showTag = showTag;
        }
        if (showTag === 0) {
            this.winnerConfirmRequest?.cancel();
            this.winnerConfirmRequest = undefined;
            this.clearWinnerConfirmRetry();
        }
        this.winnerTipRevision++;
        const row = this.getRoundData(data.round);
        if (row?.season === data.season) row.show_tag = showTag;
        this.emitUI(UIEventName.UICoinRaceCompleteTip_stateChanged);
        this.requestCompleteTip();
        this.retryWinnerConfirm();
    }

    public isCompleteTipCurrent(data: CoinRaceCompleteTipData): boolean {
        const state = this.completeTipState;
        const row = this.getRoundData(data.round);
        return (
            !!state &&
            state.season === data.season &&
            state.round === data.round &&
            this.season === data.season &&
            this.isOpen() &&
            this._currentRound <= data.round &&
            !(row?.season === data.season && row.reward_tag === WinRewardState.Claimed)
        );
    }

    public canShowCompleteTip(data: CoinRaceCompleteTipData): boolean {
        const state = this.completeTipState;
        return (
            !!state &&
            this.isCompleteTipCurrent(data) &&
            state.showTag === 1 &&
            !state.displayed &&
            !this.playEndedAnimation &&
            !this._isWinRewardRequesting
        );
    }

    private requestCompleteTip(): void {
        const state = this.completeTipState;
        if (!state || this.completeTipRequest || !this.canShowCompleteTip(state)) return;
        const gameView = UIManager.Instance?.GetUIView(UIName.UIGame);
        if (!gameView || !cc.isValid(gameView, true) || !gameView.activeInHierarchy) return;
        const tipView = UIManager.Instance.GetUIView(UIName.UICoinRaceCompleteTip);
        if (tipView && cc.isValid(tipView, true)) return;
        const request: CoinRaceCompleteTipData = { season: state.season, round: state.round };
        this.completeTipRequest = request;
        this.emitUI(UIControllerName.UIController_UICoinRaceCompleteTip, request);
    }

    public finishCompleteTipRequest(data: CoinRaceCompleteTipData): void {
        if (this.completeTipRequest !== data) return;
        this.completeTipRequest = undefined;
        // 仅交接到更新的提示；同一提示加载失败时不立即循环重试。
        if (!this.isCompleteTipCurrent(data)) this.requestCompleteTip();
    }

    public markCompleteTipDisplayed(data: CoinRaceCompleteTipData): void {
        const state = this.completeTipState;
        if (!state || !this.canShowCompleteTip(data)) return;
        state.displayed = true;
        this.retryWinnerConfirm();
    }

    public prepareCompleteTipEntry(data: CoinRaceCompleteTipData): boolean {
        if (!this.isCompleteTipCurrent(data)) return false;
        // 通知可能早于本地进度同步；沿原活动入口刷新一次，再进入原领奖流程。
        if (this._currentRound !== data.round || !this.hasCurrentRoundReward()) this._isGetInfo = false;
        return true;
    }

    private retryWinnerConfirm(): void {
        const state = this.completeTipState;
        if (!state?.displayed || state.showTag !== 1 || this.winnerConfirmRequest || !this.isCompleteTipCurrent(state))
            return;
        this.clearWinnerConfirmRetry();
        const net = NetManager.getInstance();
        if (!net.isBusinessReady()) {
            this.scheduleWinnerConfirmRetry(state);
            return;
        }
        this.winnerConfirmRequest =
            net.request(
                SocketId.C2S_WinnerConfirm_Req,
                encodeC2S_WinnerConfirm_Req({
                    'season': numberToLong(state.season),
                    'round': numberToLong(state.round),
                }),
                {
                    onResponse: (buffer: Uint8Array): void => {
                        if (this.completeTipState !== state) return;
                        this.winnerConfirmRequest = undefined;
                        try {
                            const response = convertLongToNumber(decodeS2C_WinnerConfirm_Res(buffer));
                            if (response['season'] !== state.season || response['round'] !== state.round) return;
                            if ((response['show_tag'] ?? 0) !== 0) return;
                            this.applyWinnerTip(
                                { season: state.season, round: state.round },
                                response['show_tag'] ?? 0,
                            );
                        } catch (error) {
                            cc.error('[CoinRace] Invalid WinnerConfirm response', error);
                        }
                    },
                    onError: (error: SocketRequestError): void => {
                        if (this.completeTipState !== state) return;
                        this.winnerConfirmRequest = undefined;
                        if (error.reason !== 'server') this.scheduleWinnerConfirmRetry(state);
                    },
                },
            ) ?? undefined;
        if (!this.winnerConfirmRequest) this.scheduleWinnerConfirmRetry(state);
    }

    private scheduleWinnerConfirmRetry(state: CompleteTipState): void {
        if (
            this.completeTipState !== state ||
            this.winnerConfirmRetryTimer !== undefined ||
            state.showTag !== 1 ||
            !state.displayed ||
            !this.isCompleteTipCurrent(state) ||
            this.winnerConfirmRetryCount >= this.winnerConfirmRetryDelaysMs.length
        )
            return;
        const delay = this.winnerConfirmRetryDelaysMs[this.winnerConfirmRetryCount++];
        this.winnerConfirmRetryTimer = setTimeout((): void => {
            this.winnerConfirmRetryTimer = undefined;
            if (this.completeTipState === state) this.retryWinnerConfirm();
        }, delay);
    }

    private clearWinnerConfirmRetry(): void {
        if (this.winnerConfirmRetryTimer === undefined) return;
        clearTimeout(this.winnerConfirmRetryTimer);
        this.winnerConfirmRetryTimer = undefined;
    }

    private resetCompleteTip(): void {
        this.winnerConfirmRequest?.cancel();
        this.winnerConfirmRequest = undefined;
        this.clearWinnerConfirmRetry();
        this.winnerConfirmRetryCount = 0;
        this.completeTipState = undefined;
        this.winnerTipRevision++;
        this.emitUI(UIEventName.UICoinRaceCompleteTip_stateChanged);
    }

    public buildGameEntryData(): GameActivityEntryData {
        const currentRoundData = this.getCurrentRoundData();
        const entryRound = Math.max(1, this._currentRound);
        const max = this.getCoinBattleData(entryRound)?.coins ?? 0;
        const progress = currentRoundData?.count ?? 0;
        const visible = this.isOpen();
        let rank = currentRoundData?.rank ?? 0;

        if (visible && currentRoundData?.state === WinRoundState.InProgress) {
            const progressList = this.buildProgressRankList();
            rank = progressList.findIndex(progress => progress.id === this._myRoleId) + 1;
        }

        return {
            activityId: this.activityId,
            visible,
            progress: Math.min(progress, max),
            max,
            rank,
            end_time: this.endTime,
            hint: this.getHintNumber(),
        };
    }

    public isActivityEnded(nowSec?: number): boolean {
        if (this.endTag === ActivityEndTag.Ended) {
            return true;
        }
        return super.isActivityEnded(nowSec);
    }

    get coinBattleData(): Map<number, TBCoinBattle> {
        if (!this._coinBattleData) {
            this._coinBattleData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCoinBattle();
        }
        return this._coinBattleData;
    }

    public getCoinBattleData(id: number): TBCoinBattle | undefined {
        return this.coinBattleData.get(id) || undefined;
    }

    get robotData(): Map<number, TBRobot> {
        if (!this._robotData) {
            this._robotData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBRobot();
        }
        return this._robotData;
    }

    public getRobotData(id: number): TBRobot | undefined {
        return this.robotData.get(id) || undefined;
    }

    get robotImageData(): Map<number, TBRobotImage> {
        if (!this._robotImageData) {
            this._robotImageData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBRobotImage();
        }
        return this._robotImageData;
    }

    public getRobotImageData(id: number): TBRobotImage | undefined {
        return this.robotImageData.get(id) || undefined;
    }

    get roundDataMap(): Map<number, WinRoundData> {
        return this._roundDataMap;
    }

    set roundDataMap(data: Map<number, WinRoundData>) {
        this._roundDataMap = data;
        this._currentRound = -1;
        this._roundDataMap.forEach((_value, round) => {
            if (round > this._currentRound) {
                this._currentRound = round;
            }
        });
    }

    public setRoundData(data: WinRoundData) {
        this._roundDataMap.set(data['round'], data);
        if (data['round'] > this._currentRound) {
            this._currentRound = data['round'];
        }
    }

    public getRoundData(round: number): WinRoundData | undefined {
        return this._roundDataMap.get(round) || undefined;
    }

    // 获取当前轮次数据
    public getCurrentRoundData(): WinRoundData | undefined {
        return this.getRoundData(this._currentRound);
    }

    public netWinInfo(showError: boolean = true): void {
        void this.requestWinInfoAfterConfigReady(showError);
    }

    private async requestWinInfoAfterConfigReady(showError: boolean): Promise<void> {
        try {
            await ServiceLocator.get<IJsonService>(ServiceName.Json).loadCoinRaceJson();
        } catch (error) {
            cc.error('[CoinRaceDataModel] Failed to load runtime config before requesting WinInfo.', error);
            return;
        }

        this.requestWinInfo(showError);
    }

    private requestWinInfo(showError: boolean): void {
        if (this._isWinInfoLoading) {
            return;
        }

        this._isWinInfoLoading = true;
        const winnerTipRevision = this.winnerTipRevision;
        HttpManager.Instance.request<WinInfoResponse, {}>(
            {
                msgId: NetRequestCode.WinInfo,
                param: {},
            },
            (res: WinInfoResponse): void => this._onWinInfoSuccess(res, winnerTipRevision),
            (err: ErrorResponse) => this._onWinInfoFailed(err, showError),
        );
    }

    private _onWinInfoSuccess(res: WinInfoResponse, winnerTipRevision: number = this.winnerTipRevision): void {
        this._isWinInfoLoading = false;
        const show = res['show'] ?? [];
        const currentRoundDataMap: Map<number, WinRoundData> = new Map();

        for (const item of show) {
            const roundData = this.normalizeRoundData(item);
            if (roundData.season === this.season) {
                currentRoundDataMap.set(roundData.round, roundData);
                continue;
            }

            this.setPreviousRoundData(roundData);
        }

        this._isGetInfo = true;
        this.roundDataMap = currentRoundDataMap;
        if (currentRoundDataMap.size === 0) {
            this.isStart = false;
        }
        if (currentRoundDataMap.size > 0 || show.length === 0) {
            this.endTag = res['end_tag'];
        }
        this.broadcastGameEntry();
        this.emitUI(UIEventName.UICoinRaceMain_getWinInfoSuccess);

        this.handleWinInfoFlow();
        const currentRound = this.getCurrentRoundData();
        if (currentRound && winnerTipRevision === this.winnerTipRevision) {
            this.applyWinnerTip({ season: currentRound.season, round: currentRound.round }, currentRound.show_tag);
        }
    }

    private normalizeRoundData(item: WinRoundData): WinRoundData {
        return {
            count: item['count'],
            show_tag: item['show_tag'] ?? 0,
            reward_tag: item['reward_tag'],
            robot: item['robot'],
            rank: item['rank'],
            round: item['round'],
            season: Number(item['season'] ?? this.season),
            start_time: item['start_time'],
            end_time: item['end_time'],
            state: item['state'],
        };
    }

    private setPreviousRoundData(roundData: WinRoundData): void {
        if (roundData.season <= 0 || roundData.season >= this.season) {
            return;
        }

        if (roundData.season > this._previousSeason) {
            this._previousSeason = roundData.season;
            this._previousRoundDataMap.clear();
        }
        if (roundData.season === this._previousSeason) {
            this._previousRoundDataMap.set(roundData.round, roundData);
        }
    }

    private handleWinInfoFlow(): void {
        if (this._isShowEndedUI) {
            this._isShowEndedUI = false;
            this.showEndedUI({ preferPreviousSeason: true });
            if (!this._openUI) {
                return;
            }
        }

        // 检测弹窗
        const roundData = this.getRoundData(this._currentRound);
        if (roundData && (roundData.state === WinRoundState.InProgress || this.hasCurrentRoundReward())) {
            if (this._openUI) {
                this._openUI = false;
                this.emitUI(UIControllerName.UIController_UICoinRaceMain, { callBack: this._callBack });
            }
        } else {
            if (this._openUI) {
                this._openUI = false;
                this.emitUI(UIControllerName.UIController_UICoinRaceRound, {
                    round: this._currentRound,
                    isJump: false,
                    callBack: this._callBack,
                });
            } else {
                // 如果没有数据，强制弹出轮次界面
                if (!this.needShowStartPopup()) {
                    this.emitUI(UIControllerName.UIController_UICoinRaceRound, {
                        round: this._currentRound,
                        isJump: false,
                        callBack: this._callBack,
                    });
                }
            }
        }

        this._callBack = '';
    }

    private _onWinInfoFailed(err: ErrorResponse, showError: boolean = true) {
        this._isWinInfoLoading = false;
        if (!showError) {
            return;
        }

        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    public netWinReward() {
        if (this._isWinRewardRequesting || !this.canClaimReward()) {
            return;
        }

        this._isWinRewardRequesting = true;

        HttpManager.Instance.request<WinRewardResponse, {}>(
            {
                msgId: NetRequestCode.WinReward,
                param: {},
            },
            res => {
                try {
                    this._onWinRewardSuccess(res);
                } finally {
                    this._isWinRewardRequesting = false;
                }
            },
            err => {
                try {
                    this._onWinRewardFailed(err);
                } finally {
                    this._isWinRewardRequesting = false;
                }
            },
        );
    }

    private setClaimReward(items: ItemInfo[]): void {
        this._claimReward = [];

        if (items && items.length > 0) {
            for (let i = 0; i < items.length; i++) {
                this._claimReward.push({
                    id: items[i]['id'],
                    num: items[i]['num'],
                });
            }
        }
    }

    private setClaimExtraReward(items: ItemInfo[]): void {
        this._claimExtraReward = [];
        if (items && items.length > 0) {
            for (let i = 0; i < items.length; i++) {
                this._claimExtraReward.push({
                    id: items[i]['id'],
                    num: items[i]['num'],
                });
            }
        }
    }

    private _onWinRewardSuccess(res: WinRewardResponse) {
        this._playEndedAnimation = true;
        // 更新数据 排名 奖励
        const roundData = this.getRoundData(this._currentRound);
        if (roundData) {
            roundData.rank = res['rank'];
            roundData.reward_tag = WinRewardState.Claimed;
            roundData.state = WinRoundState.RoundEnd;
        }
        this._nextLocalRefreshTime = 0;

        this.setClaimReward(res['show_reward']);
        this.setClaimExtraReward(res['show_extra']);
        this.endTag = res['end_tag'];

        // 显示结算界面
        this.emitUI(UIControllerName.UIController_UICoinRaceResult, {
            rank: roundData?.rank ?? 0,
            rewards: this.getClaimReward(),
        });

        this.broadcastGameEntry();
    }

    private _onWinRewardFailed(err: ErrorResponse) {
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    public netWinStart() {
        if (this._isWinStartRequesting) {
            return;
        }

        this._isWinStartRequesting = true;

        HttpManager.Instance.request<WinStartResponse, {}>(
            {
                msgId: NetRequestCode.WinStart,
                param: {},
            },
            res => {
                try {
                    this._onWinStartSuccess(res);
                } finally {
                    this._isWinStartRequesting = false;
                }
            },
            err => {
                try {
                    this._onWinStartFailed(err);
                } finally {
                    this._isWinStartRequesting = false;
                }
            },
        );
    }

    private _onWinStartSuccess(res: WinStartResponse) {
        this.isStart = true;
        this._isGetInfo = true;

        this.endTag = res['end_tag'];
        if (res['show'] && res['show'].length > 0) {
            for (const item of res['show']) {
                this.setRoundData(this.normalizeRoundData(item));
            }
        }

        this._nextLocalRefreshTime = PlayerManager.getInstance().getCurrentServerTime() + this._localRefreshInterval;
        this.emitUI(UIEventName.UICoinRaceMain_getWinStartSuccess);
        this.broadcastGameEntry();
    }

    private _onWinStartFailed(err: ErrorResponse) {
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    // 获得轮次机器人数据
    public getRoundRobotData(round: number): WinRobotData[] {
        const roundData = this.getRoundData(round);
        if (!roundData) {
            return [];
        }
        return this.getRobotDataByString(roundData.robot);
    }

    // 获得当前轮次机器人数据
    public getCurrentRoundRobotData(): WinRobotData[] {
        return this.getRoundRobotData(this._currentRound);
    }

    private getRobotDataByString(robot: string): WinRobotData[] {
        const result: WinRobotData[] = [];
        if (robot) {
            const robotList = JSON.parse(robot);
            for (const robotItem of robotList) {
                result.push({
                    id: robotItem['id'],
                    random: robotItem['random'],
                    inc_dec: robotItem['inc_dec'],
                });
            }
        }
        return result;
    }

    // 获取轮次排名奖励
    public getRankReward(round: number, rank: number): Item[] {
        let reward: Item[] = [];

        if (rank < 1 || rank > 3) {
            return reward;
        }

        const coinBattleData = this.getCoinBattleData(round);
        if (!coinBattleData) {
            return reward;
        }

        if (rank === 3) {
            reward = coinBattleData.reward.slice(0, 1) || [];
        } else if (rank === 2) {
            reward = coinBattleData.reward.slice(0, 2) || [];
        } else if (rank === 1) {
            reward = coinBattleData.reward || [];
        }

        return reward;
    }

    // 获取轮次额外奖励
    public getExtraReward(round: number): Item[] {
        let reward: Item[] = [];

        const coinBattleData = this.getCoinBattleData(round);
        if (!coinBattleData) {
            return reward;
        }

        reward = reward.concat(coinBattleData.extra_reward);

        return reward;
    }

    // 获取当前轮数
    public getCurrentRound(): number {
        return this._currentRound;
    }

    // 获取机器人达到的节点和时间
    /**
     *
     * @param robotId 机器人id
     * @param time 当前时间
     * @returns WinProgressData 进度数据
     */
    public getRobotProgressByTime(options: RobotProgressOptions): WinProgressData {
        const { robotId, time, random, incDec } = options;
        const robotData = this.getRobotData(robotId);
        if (!robotData) {
            return { id: robotId, index: 0, time: 0 };
        }

        for (let i = robotData.round.length - 1; i >= 0; i--) {
            const roundTime = Math.max(robotData.round[i] + random * incDec, 0);
            if (time >= roundTime) {
                return { id: robotId, index: i + 1, time: roundTime };
            }
        }
        return { id: robotId, index: 0, time };
    }

    // 获取我的进度数据
    public getMyProgressData(round: number): WinProgressData {
        const progressData: WinProgressData = { id: this.myRoleId, index: 0, time: 0 };

        const currentRoundData = this.getRoundData(round);
        if (!currentRoundData) {
            return progressData;
        }

        const coinBattleData = this.getCoinBattleData(round);
        if (!coinBattleData) {
            return progressData;
        }

        const state = currentRoundData.state;
        const startTime = currentRoundData.start_time;
        let duration = 0;
        if (state === WinRoundState.InProgress) {
            duration = PlayerManager.getInstance().getCurrentServerTime() - startTime;
        } else if (state === WinRoundState.RoundEnd) {
            duration = currentRoundData.end_time - startTime;
        }
        duration = Math.max(0, duration);
        const safeCoins = Math.max(coinBattleData.coins, 1);
        const rawIndex = Math.floor((currentRoundData.count / safeCoins) * this._roundCount);
        const index = Math.max(0, Math.min(this._roundCount, rawIndex));

        progressData.index = state === WinRoundState.RoundEnd ? this._roundCount : index;
        progressData.time = duration;

        return progressData;
    }

    // 获取我的当前轮次进度数据
    public getMyCurrentRoundProgressData(): WinProgressData {
        return this.getMyProgressData(this._currentRound);
    }

    // 根据服务器数据构建排名数据
    public buildProgressRankList(): WinProgressData[] {
        const progressList: WinProgressData[] = [];

        // 添加自己
        const myProgress = this.getMyCurrentRoundProgressData();
        if (!myProgress) {
            return progressList;
        }

        progressList.push(myProgress);

        // 添加机器人
        const currentRoundData = this.getCurrentRoundData();
        if (!currentRoundData) {
            return progressList;
        }

        // 计算机器人的进度
        const robots: WinRobotData[] = this.getRobotDataByString(currentRoundData.robot);
        for (const robot of robots) {
            const progress = this.getRobotProgressByTime({
                robotId: robot.id,
                time: myProgress.time,
                random: robot.random,
                incDec: robot.inc_dec,
            });
            progressList.push(progress);
        }

        // 按照进度排序 index 从大到小 相同的 时间越小越靠前 时间相同的 id 越小越靠前
        return this.sortProgress(progressList);
    }

    // 构建动画数据
    public buildAniData(): WinAniData {
        const currentRoundData = this.getRoundData(this._currentRound);
        if (!currentRoundData) {
            return { round: 0, progress: [], season: this.season };
        }

        const progressList = this.buildProgressRankList();
        const aniData: WinAniData = { round: this._currentRound, progress: progressList, season: this.season };
        this.mergeLocalBoxAniData(aniData, this.getLocalAniData(this._currentRound));
        return aniData;
    }

    public getMyAvatarImageUrl(): string {
        return PlayerManager.getInstance().HLDDZ_user.avatarUrl;
    }

    // 获取头像图片
    public getAvatarImageUrl(id: number): string {
        if (id === this.myRoleId) {
            return PlayerManager.getInstance().HLDDZ_user.avatarUrl;
        }

        const robotImageData = this.getRobotImageData(id);
        return robotImageData?.profile || '';
    }

    // 排序进度
    public sortProgress(progress: WinProgressData[]): WinProgressData[] {
        return progress.sort((a, b) => b.index - a.index || a.time - b.time || a.id - b.id);
    }

    // 获取本地动画数据
    public getLocalAniData(round: number): WinAniData {
        const localAniData: WinAniData = { round, progress: [], season: this.season };

        const localAniDataStr = localStorage.getItem(this.getLocalAniKey());
        if (localAniDataStr) {
            const savedAniData = this.parseLocalAniData(localAniDataStr, round);
            // 判断是否时当前排期数据
            if (savedAniData) {
                localAniData.progress = savedAniData.progress;
            }
        }

        if (localAniData.progress.length === 0) {
            // 构建对应的数据
            const roleIds = this.getRoleIds();
            for (const roleId of roleIds) {
                localAniData.progress.push({
                    id: roleId,
                    index: 0,
                    time: 0,
                });
            }
            localAniData.progress = this.sortProgress(localAniData.progress);
        }
        if (this.normalizeLocalAniData(localAniData)) {
            this.setLocalAniData(localAniData);
        }
        return localAniData;
    }

    // 获取本地动画key
    public getLocalAniKey(): string {
        return this.getPlayerActivityUniqueId('CoinRace_AniData');
    }

    // 设置动画数据
    public setLocalAniData(aniData: WinAniData) {
        const progress = aniData.progress.filter(Boolean).map(item => {
            const data: Record<string, number> = {
                'id': item.id,
                'index': item.index,
                'time': item.time,
            };
            if (item.boxRank !== undefined) {
                data['boxRank'] = item.boxRank;
            }
            return data;
        });
        const aniDataStr = JSON.stringify({
            'round': aniData.round,
            'progress': progress,
            'season': aniData.season,
        });
        localStorage.setItem(this.getLocalAniKey(), aniDataStr);
    }

    private parseLocalAniData(value: string, round: number): WinAniData | null {
        let parsed: unknown;
        try {
            parsed = JSON.parse(value) as unknown;
        } catch {
            return null;
        }

        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return null;
        }

        const raw = parsed as Record<string, unknown>;

        if (Number(raw['season']) !== this.season || Number(raw['round']) !== round) {
            return null;
        }

        const rawProgress = raw['progress'];
        if (!Array.isArray(rawProgress)) {
            return null;
        }

        const progress: WinProgressData[] = [];
        for (const item of rawProgress) {
            if (!item || typeof item !== 'object') {
                continue;
            }

            const rawItem = item as Record<string, unknown>;
            const rawId = rawItem['id'];
            const rawIndex = rawItem['index'];
            const rawTime = rawItem['time'];
            if (
                rawId === undefined ||
                rawId === null ||
                rawIndex === undefined ||
                rawIndex === null ||
                rawTime === undefined ||
                rawTime === null
            ) {
                continue;
            }

            const id = Number(rawId);
            const index = Number(rawIndex);
            const time = Number(rawTime);
            if (!Number.isFinite(id) || !Number.isFinite(index) || !Number.isFinite(time)) {
                continue;
            }

            const progressItem: WinProgressData = { id, index, time };
            const rawBoxRank = rawItem['boxRank'];
            if (rawBoxRank !== undefined && rawBoxRank !== null) {
                const boxRank = Number(rawBoxRank);
                if (Number.isFinite(boxRank)) {
                    progressItem.boxRank = boxRank;
                }
            }
            progress.push(progressItem);
        }

        return { round, progress, season: this.season };
    }

    private mergeLocalBoxAniData(aniData: WinAniData, localAniData: WinAniData): void {
        if (!aniData?.progress || !localAniData?.progress) {
            return;
        }

        const localProgressMap = new Map<number, WinProgressData>();
        for (const progress of localAniData.progress) {
            if (!progress) {
                continue;
            }
            localProgressMap.set(progress.id, progress);
        }

        for (const progress of aniData.progress) {
            if (!progress || progress.index < this._roundCount) {
                continue;
            }

            const localProgress = localProgressMap.get(progress.id);
            if (localProgress?.boxRank) {
                progress.boxRank = localProgress.boxRank;
            }
        }
    }

    private normalizeLocalAniData(aniData: WinAniData): boolean {
        if (!aniData?.progress) {
            return false;
        }

        let changed = false;
        for (let i = 0; i < aniData.progress.length; i++) {
            const progress = aniData.progress[i];
            if (!progress) {
                continue;
            }

            if (progress.index < this._roundCount) {
                if (progress.boxRank) {
                    delete progress.boxRank;
                    changed = true;
                }
                continue;
            }

            const rank = i + 1;
            if (progress.boxRank !== rank) {
                progress.boxRank = rank;
                changed = true;
            }
        }

        return changed;
    }

    public getRoleIds(): number[] {
        const roleIds: number[] = [];
        // 放入自己的id
        roleIds.push(this.myRoleId);

        const currRobotData = this.getCurrentRoundRobotData();
        if (!currRobotData || currRobotData.length === 0) {
            return roleIds;
        }
        for (const robot of currRobotData) {
            if (!robot) {
                continue;
            }

            roleIds.push(robot.id);
        }
        return roleIds;
    }

    // 获取可以领取的奖励
    public hasReward(round: number): boolean {
        // 回合结束且奖励未领取
        const roundData = this.getRoundData(round);
        if (!roundData) {
            return false;
        }

        if (!this.isOpen() || roundData.season !== this.season) {
            return false;
        }

        // 只有明确未领取才继续判断
        if (roundData.reward_tag !== WinRewardState.Unclaimed) {
            return false;
        }

        // 服务端已经确认回合结束
        if (roundData.state === WinRoundState.RoundEnd) {
            return true;
        }

        // 未知状态不允许领奖
        if (roundData.state !== WinRoundState.InProgress) {
            return false;
        }

        // 服务端状态尚未更新时，用本地进度兜底
        const targetCount = this.getCoinBattleData(round)?.coins ?? 0;
        return targetCount > 0 && roundData.count >= targetCount;
    }

    // 当前轮是否有奖励
    public hasCurrentRoundReward(): boolean {
        return this.hasReward(this._currentRound);
    }

    // 获取领取的奖励
    public getClaimReward(): Item[] {
        return this._claimReward;
    }

    // 获取轮次奖励
    public getClaimExtraReward(): Item[] {
        return this._claimExtraReward;
    }

    // 是否有奖励可以领取
    public canClaimReward(round?: number): boolean {
        round = round ?? this._currentRound;
        return this.hasReward(round);
    }

    public getHistoricalRoundRanks(): number[] {
        return this.buildHistoricalRoundRanks(Array.from(this._roundDataMap.values()));
    }

    private getEndedRoundRanks(preferPreviousSeason: boolean): number[] {
        if (preferPreviousSeason && this._previousRoundDataMap.size > 0) {
            return this.buildHistoricalRoundRanks(Array.from(this._previousRoundDataMap.values()));
        }
        return this.getHistoricalRoundRanks();
    }

    private buildHistoricalRoundRanks(roundDataList: WinRoundData[]): number[] {
        const ranks: number[] = [];
        for (let i = 0; i < this._maxRound; i++) {
            ranks[i] = 0;
        }

        for (const data of roundDataList) {
            const round = data.round;
            if (round > 0 && round <= this._maxRound) {
                ranks[round - 1] = data.rank;
            }
        }
        return ranks;
    }

    public getHintNumber(): number {
        if (!this.isOpen()) {
            return 0;
        }

        if (this.canClaimReward()) {
            return 1;
        }

        return 0;
    }
}
