import HttpManager from '../../FrameWork/manager/HttpManager';
import {
    ServiceName,
    ActivityEndPopupTag,
    Items,
    NetRequestCode,
    RealRewardState,
    RealRoundState,
} from '../Config/Constant';
import { ActivityType } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { Item } from '../Config/JsonTypes';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import { SocketId } from '../ServerProxy/msgID';
import { convertLongToNumber, type ProtoLongToNumber } from '../ServerProxy/ProtoLongUtil';
import { decodeS2C_Pvp_Notify, type S2C_Pvp_Notify } from '../ServerProxy/Protocol';
import {
    type ErrorResponse,
    type GameActivityEntryData,
    type RealAniData,
    type RealHistoryInfo,
    type RealInfoResponse,
    type RealPlayerInfo,
    type RealProgressInfo,
    type RealRewardResponse,
    type RealRobotPlayerInfo,
    type RealStartResponse,
} from '../Config/types';
import ActivityBaseModel from './ActivityBaseModel';

type PvpNotifyMessage = ProtoLongToNumber<S2C_Pvp_Notify>;

export default class RealPersonPkDataModel extends ActivityBaseModel {
    private _maxRound: number = 8;

    // 当前最大轮次缓存
    private _currentRound: number = 1;

    // 每轮分10段
    private _roundSegment: number = 10;

    // 历史排名数据
    private _historyList: Map<number, RealHistoryInfo> = new Map();

    // 玩家数据
    private _players: RealPlayerInfo[] = [];
    // 机器人数据
    private _robotPlayers: Map<number, RealRobotPlayerInfo> = new Map<number, RealRobotPlayerInfo>();

    private _openUI: boolean = false;
    private _startOpenUI: boolean = false;
    private _startOpenUICallback: string = '';

    // 下次拉取数据时间戳
    private _nextFetchTime: number = 0;
    // 每次拉取数据间隔时间
    private _fetchInterval: number = 30;
    private _isGetRealInfo: boolean = false;
    private _isRealInfoLoading: boolean = false;
    private _suppressRealInfoEndUI: boolean = false;

    private _showRoundEndUI: Map<string, boolean> = new Map();
    private _isShowEndedUI: boolean = false;

    private _playEndedAnimation: boolean = false;
    private _pendingEndPopup: boolean = false;

    get playEndedAnimation(): boolean {
        return this._playEndedAnimation;
    }

    set playEndedAnimation(value: boolean) {
        this._playEndedAnimation = value;
    }

    get players(): RealPlayerInfo[] {
        return this._players;
    }

    set players(players: RealPlayerInfo[]) {
        if (!this._players) {
            this._players = [];
        }

        this._players.length = 0;

        if (!players) {
            return;
        }

        for (const player of players) {
            // 分数过滤
            const newPlayer = {
                avatar: player['avatar'],
                count: player['count'],
                end_time: player['end_time'],
                name: player['name'],
                rank: player['rank'],
                reward_tag: player['reward_tag'],
                role_id: player['role_id'],
                room_id: player['room_id'],
                round: player['round'],
                season: player['season'],
                start_time: player['start_time'],
                state: player['state'],
            };
            const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBPvpData(newPlayer.round);
            if (cfg) {
                newPlayer.count = Math.min(newPlayer.count, cfg.points);
            }
            this._players.push(newPlayer);
        }
    }

    public addPlayerInfo(player: RealPlayerInfo): void {
        this._players.push(player);
    }

    get robotPlayers(): Map<number, RealRobotPlayerInfo> {
        return this._robotPlayers;
    }

    set robotPlayers(robotPlayers: RealRobotPlayerInfo[]) {
        if (!this._robotPlayers) {
            this._robotPlayers = new Map<number, RealRobotPlayerInfo>();
        }

        this._robotPlayers.clear();

        if (!robotPlayers) {
            return;
        }

        for (const player of robotPlayers) {
            const _player: RealRobotPlayerInfo = {
                id: -player['id'],
                inc_dec: player['inc_dec'],
                random: player['random'],
                rank: player['rank'],
                robot: player['robot'],
                start_time: player['start_time'],
            };
            this._robotPlayers.set(_player.id, _player);

            // 构建机器人玩家信息
            const robotPlayer = this.buildRobotPlayerInfo(_player);
            this.addPlayerInfo(robotPlayer);
        }
    }

    public getRobotPlayerInfo(id: number): RealRobotPlayerInfo | undefined {
        return this._robotPlayers.get(id);
    }

    get historyList(): Map<number, RealHistoryInfo> {
        return this._historyList;
    }

    set historyList(historyList: RealHistoryInfo[]) {
        this._historyList.clear();
        if (!historyList) {
            return;
        }

        for (const history of historyList) {
            this.addHistory(history);
        }
    }

    private addHistory(history: RealHistoryInfo): void {
        const _history: RealHistoryInfo = {
            round: history['round'],
            rank: history['rank'],
        };
        this._historyList.set(_history.round, _history);
        this.currentRound = Math.max(this.currentRound, _history.round + 1);
    }

    private addHistoryList(historyList: RealHistoryInfo[]): void {
        if (!historyList) {
            return;
        }

        for (const history of historyList) {
            this.addHistory(history);
        }
    }

    constructor() {
        super();
        this.activityId = ActivityType.RealPersonPk;

        this.addUIEventListener(UIEventName.UIRealPersonPkMain_openUI, this.openUI, this);
        this.addUIEventListener(UIEventName.UIRealPersonPkMain_startOpenUI, this.startOpenUI, this);
        this.addUIEventListener(UIEventName.UIRealPersonPkMain_rewardUIEnd, this.onRewardUIEnd, this);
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
        this.addUIEventListener(UIEventName.UIRealPersonPk_getRealStartSuccess, this.onGetRealStartSuccess, this);
        this.addUIEventListener(UIEventName.UIRealPersonPk_updateProgress, this.onUpdateProgress, this);

        this.addUIEventListener(SocketId.S2C_Pvp_Notify, this.onPvpNotify, this);

        const sch = cc.director.getScheduler();
        sch.enableForTarget(this);
        sch.schedule(this.onTick, this, 1, cc.macro.REPEAT_FOREVER, 0.5, false);
    }

    public clear(): void {
        this.removeUIEventListener(UIEventName.UIRealPersonPkMain_openUI, this.openUI, this);
        this.removeUIEventListener(UIEventName.UIRealPersonPkMain_startOpenUI, this.startOpenUI, this);
        this.removeUIEventListener(UIEventName.UIRealPersonPkMain_rewardUIEnd, this.onRewardUIEnd, this);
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
        this.removeUIEventListener(UIEventName.UIRealPersonPk_getRealStartSuccess, this.onGetRealStartSuccess, this);
        this.removeUIEventListener(UIEventName.UIRealPersonPk_updateProgress, this.onUpdateProgress, this);

        this.removeUIEventListener(SocketId.S2C_Pvp_Notify, this.onPvpNotify, this);

        const sch = cc.director.getScheduler();
        sch.unschedule(this.onTick, this);

        super.clear();
    }

    private onPvpNotify(data: Uint8Array): void {
        const message = convertLongToNumber(decodeS2C_Pvp_Notify(data)) as PvpNotifyMessage;
        this.updateRealPlayerProgress(message);
    }

    private onTick(): void {
        this.checkFetchData();
    }

    public checkFetchData(): void {
        if (!this.isOpen()) {
            return;
        }

        // 未开始不拉取数据
        if (this._isGetRealInfo && !this.isHasStart()) {
            return;
        }

        const now = PlayerManager.getInstance().getCurrentServerTime();
        if (this._nextFetchTime <= 0) {
            this._nextFetchTime = now + this._fetchInterval;
        }

        if (now < this._nextFetchTime) {
            return;
        }

        if (this.hasRobotPlayers()) {
            this.refreshRobotProgress();
        }
        this._nextFetchTime = now + this._fetchInterval;
    }

    get maxRound(): number {
        return this._maxRound;
    }

    public isMaxRound(round: number): boolean {
        return round > this._maxRound;
    }

    public needPreloadRuntimeData(): boolean {
        return true;
    }

    public ensureRuntimeData(): void {
        if (this._isGetRealInfo || this._isRealInfoLoading) {
            return;
        }

        this.netRealInfo(false, false);
    }

    protected clearRuntimeData(): void {
        this._currentRound = 1;
        this._historyList.clear();
        this._players = [];
        this._robotPlayers = new Map<number, RealRobotPlayerInfo>();
        this._nextFetchTime = 0;
        this._isGetRealInfo = false;
        this._isRealInfoLoading = false;
        this._suppressRealInfoEndUI = false;
        this._playEndedAnimation = false;
        this._pendingEndPopup = false;
        this.broadcastGameEntry();
    }

    private onActivityEnd(): void {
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

    private showActivityEndUI(): void {
        if (this._isGetRealInfo) {
            this.showEndedUI();
        } else {
            this._isShowEndedUI = true;
            this.netRealInfo();
        }
    }

    public hasStartPopup(): boolean {
        return true;
    }

    private onShowActivityStartUI(data: { callBack: string }): void {
        this.emitUI(UIControllerName.UIController_UIRealPersonPkStart, data);
    }

    private onGetRealStartSuccess(): void {
        this.emitUI(UIControllerName.UIController_UIRealPersonPkMain, {
            isStart: true,
            callBack: this._startOpenUICallback,
        });
        if (this._startOpenUI) {
            this.finishStartOpenUI();
        } else {
            this._startOpenUICallback = '';
        }
        this.emitUI(UIEventName.UIRealPersonPk_closeRoundUI);
    }

    private finishStartOpenUI(): void {
        this._startOpenUI = false;
        this._startOpenUICallback = '';
        this.emitUI(UIEventName.UIRealPersonPk_closeStartUI);
    }

    private failStartOpenUI(): void {
        if (this._startOpenUI) {
            this._startOpenUI = false;
            this._startOpenUICallback = '';
        }

        this.emitUI(UIEventName.UIRealPersonPk_startOpenFailed);
    }

    private onUpdateProgress(_data: { res: unknown; key?: string }): void {
        // if (!data || !data.res || typeof data.res !== "object") {
        //     return;
        // }
        // const key = data?.key || "pvp_count";
        // const res = data.res as Record<string, unknown>;
        // const count = res[key];
        // if (typeof count !== "number" || count <= 0) {
        //     return;
        // }
        // this.updateRealPlayerProgress(this.getMyRoleId(), count);
    }

    private hasRobotPlayers(): boolean {
        return !!this._robotPlayers && this._robotPlayers.size > 0;
    }

    private shouldFetchRoundEndInfo(progressList: RealProgressInfo[]): boolean {
        const myPlayer = this.getMyPlayerInfo();
        if (!myPlayer || myPlayer.state === RealRoundState.RoundEnd) {
            return false;
        }

        const myIndex = progressList.findIndex(item => item.role_id === this.getMyRoleId());
        const isTopThree = myIndex >= 0 && myIndex < 3;
        if (isTopThree) {
            return false;
        }

        const maxScore = this.getMaxScore(this.currentRound);
        if (maxScore <= 0) {
            return false;
        }

        const finishedCount = progressList.filter(player => player.count >= maxScore).length;

        return finishedCount >= 3;
    }

    private refreshRobotProgress(): void {
        const myPlayer = this.getMyPlayerInfo();
        if (!myPlayer || myPlayer.state === RealRoundState.RoundEnd) {
            return;
        }

        const progressList = this.buildProgressRankInfos();
        this.broadcastGameEntry();
        this.emitUI(UIEventName.UIRealPersonPk_getRealInfoSuccess);

        if (this.shouldFetchRoundEndInfo(progressList)) {
            this.netRealInfo(false, false);
        }
    }

    private updateRealPlayerProgress(message: PvpNotifyMessage): void {
        const roleKey = (message['RoleId'] || '').toString();
        if (!roleKey || roleKey === '0') {
            return;
        }

        const player = this.getRealPlayerInfoByRoleId(roleKey);
        if (!player) {
            return;
        }

        const notifyRound = message['Round'] || 0;
        if (notifyRound !== this.currentRound) {
            return;
        }

        let changed = false;
        const maxScore = this.getMaxScore(this.currentRound);
        if (message['Point'] !== undefined && message['Point'] >= 0) {
            const nextCount = maxScore > 0 ? Math.min(message['Point'], maxScore) : message['Point'];
            if (nextCount !== player.count) {
                player.count = nextCount;
                changed = true;
            }
        }

        if (message['EndTime'] !== undefined && message['EndTime'] >= 0 && message['EndTime'] !== player.end_time) {
            player.end_time = message['EndTime'];
            changed = true;
        }

        if (message['State'] !== undefined && message['State'] !== player.state) {
            player.state = message['State'];
            changed = true;
        }

        const hasServerRank = message['Rank'] !== undefined && message['Rank'] > 0;
        if (hasServerRank && message['Rank'] !== player.rank) {
            player.rank = message['Rank'] || 0;
            changed = true;
        }

        if (!changed) {
            return;
        }

        this.broadcastGameEntry();

        if (!this.checkShowRoundEndUI()) {
            this.emitUI(UIEventName.UIRealPersonPk_getRealInfoSuccess);
        }
    }

    private getRealPlayerInfoByRoleId(roleId: number | string): RealPlayerInfo | undefined {
        const roleKey = roleId.toString();
        return this.players.find(player => player.role_id.toString() === roleKey);
    }

    private getMyPlayerInfo(): RealPlayerInfo | undefined {
        return this.players?.find(player => player.role_id === this.getMyRoleId());
    }

    // 获取轮次排名
    private getRoundRank(round: number): number {
        const history = this.historyList.get(round);
        if (!history) {
            return 0;
        }

        return history.rank;
    }

    // 获取轮次状态
    public _getRoundState(): number {
        const myPlayer = this.getMyPlayerInfo();
        if (!myPlayer) {
            return RealRoundState.None;
        }

        return myPlayer.state;
    }

    // 当前轮次是否已经开局，结束待结算时仍视为已开局
    public isHasStart(): boolean {
        const myPlayer = this.getMyPlayerInfo();
        if (!myPlayer) {
            return false;
        }

        return true;
    }

    // 当前轮次是否正在进行
    public isCurrentRoundInProgress(): boolean {
        return this._getRoundState() === RealRoundState.InProgress;
    }

    public netRealInfo(showError: boolean = true, suppressEndUI: boolean = false): void {
        void this.requestRealInfoAfterConfigReady({ showError, suppressEndUI });
    }

    private async requestRealInfoAfterConfigReady(data: { showError: boolean; suppressEndUI: boolean }): Promise<void> {
        try {
            await ServiceLocator.get<IJsonService>(ServiceName.Json).loadRealPersonPkJson();
        } catch (error) {
            this._suppressRealInfoEndUI = false;
            this.failStartOpenUI();
            cc.error('[RealPersonPkDataModel] Failed to load runtime config before requesting RealInfo.', error);
            return;
        }

        this.requestRealInfo(data);
    }

    private requestRealInfo(data: { showError: boolean; suppressEndUI: boolean }): void {
        if (this._isRealInfoLoading) {
            if (!data.suppressEndUI) {
                this._suppressRealInfoEndUI = false;
            }
            return;
        }

        this._isRealInfoLoading = true;
        this._suppressRealInfoEndUI = data.suppressEndUI;
        HttpManager.Instance.request<RealInfoResponse, {}>(
            {
                msgId: NetRequestCode.RealInfo,
                param: {},
            },
            this._onRealInfoSuccess.bind(this),
            (err: ErrorResponse) => this._onRealInfoFailed(err, data.showError),
        );
    }

    private _onRealInfoSuccess(res: RealInfoResponse) {
        this._isRealInfoLoading = false;
        this._isGetRealInfo = true;

        this.endTag = res['end_tag'];
        this.historyList = res['history'];
        this.players = res['role_info'];
        this.robotPlayers = res['robot_info'];

        this.broadcastGameEntry();
        this.emitUI(UIEventName.UIRealPersonPk_getRealInfoSuccess);

        if (this._isShowEndedUI) {
            this._isShowEndedUI = false;
            this.showEndedUI();
            if (this._startOpenUI) {
                this.finishStartOpenUI();
            }
            return;
        }

        const showRoundEndUI = this._suppressRealInfoEndUI ? false : this.checkShowRoundEndUI();
        this._suppressRealInfoEndUI = false;

        if (this._openUI) {
            this._openUI = false;

            if (this.isMaxRound(this.currentRound) || showRoundEndUI) {
                return;
            }

            // 本轮失败结果已经展示过：
            // 再次进入时跳过竞速主界面，直接打开失败界面
            if (this.isFail() && this.isShowRoundEndUI(this.currentRound)) {
                this.emitUI(UIControllerName.UIController_UIRealPersonPkFail);
                return;
            }

            if (this.isHasStart()) {
                this.emitUI(UIControllerName.UIController_UIRealPersonPkMain, { isStart: false });
            } else {
                this.emitUI(UIControllerName.UIController_UIRealPersonPkRound);
            }
        }

        if (this._startOpenUI) {
            if (this.isMaxRound(this.currentRound) || showRoundEndUI) {
                this.finishStartOpenUI();
                return;
            }

            if (this.isHasStart()) {
                this.emitUI(UIControllerName.UIController_UIRealPersonPkMain, {
                    isStart: false,
                    callBack: this._startOpenUICallback,
                });
                this.finishStartOpenUI();
            } else {
                this.netRealStart();
            }
        }
    }

    public buildGameEntryData(): GameActivityEntryData {
        const hasStart = this.isCurrentRoundInProgress();
        const max = this.getMaxScore(this.currentRound);
        const visible = this.isOpen() && !this.isMaxRound(this.currentRound);
        const hint = this.getHintNumber();
        let progress = 0;
        let rank = 0;

        if (hasStart) {
            const progressList = this.buildProgressRankInfos();
            const myIndex = progressList.findIndex(item => item.role_id === this.getMyRoleId());
            const myProgress = myIndex >= 0 ? progressList[myIndex] : undefined;
            progress = myProgress?.count ?? 0;
            rank = myIndex + 1;
        }

        return {
            activityId: this.activityId,
            visible,
            progress,
            max,
            rank,
            hasStart,
            end_time: this.endTime,
            hint,
        };
    }

    private _onRealInfoFailed(err: ErrorResponse, showError: boolean = true) {
        this._isRealInfoLoading = false;
        this._suppressRealInfoEndUI = false;
        this.failStartOpenUI();
        if (!showError) {
            return;
        }

        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    public netRealReward() {
        HttpManager.Instance.request<RealRewardResponse, {}>(
            {
                msgId: NetRequestCode.RealReward,
                param: {},
            },
            this._onRealRewardSuccess.bind(this),
            this._onRealRewardFailed.bind(this),
        );
    }

    private _onRealRewardSuccess(res: RealRewardResponse) {
        this.playEndedAnimation = true;
        const round = this.currentRound;

        this.endTag = res['end_tag'];
        this.addHistoryList(res['history']);

        // 清除玩家数据
        this.players = [];

        // 获取排名
        const rank = this.getRoundRank(round);

        const data = {
            rank,
            rewards: [] as Item[],
        };

        if (res['show_reward']) {
            for (const item of res['show_reward']) {
                const reward: Item = {
                    id: item['id'],
                    num: item['num'],
                };
                data.rewards.push(reward);
            }
        }
        this.emitUI(UIControllerName.UIController_UIRealPersonPkResult, data);

        this.broadcastGameEntry();
    }

    private _onRealRewardFailed(err: ErrorResponse) {
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    public netRealStart() {
        HttpManager.Instance.request<RealStartResponse, {}>(
            {
                msgId: NetRequestCode.RealStart,
                param: {},
            },
            this._onRealStartSuccess.bind(this),
            this._onRealStartFailed.bind(this),
        );
    }

    private _onRealStartSuccess(res: RealStartResponse) {
        this.endTag = res['end_tag'];
        this.historyList = res['history'];
        this.players = res['role_info'];
        this.robotPlayers = res['robot_info'];
        this.resetCurrentRoundLocalState();

        this.emitUI(UIEventName.UIRealPersonPk_getRealStartSuccess);
        this.broadcastGameEntry();
    }

    private _onRealStartFailed(err: ErrorResponse) {
        this.failStartOpenUI();
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    // 获取当前轮数
    get currentRound(): number {
        return this._currentRound;
    }

    set currentRound(round: number) {
        this._currentRound = round;
    }

    public getRankReward(round: number, rank: number): Item[] {
        let reward: Item[] = [];

        if (rank < 1 || rank > 3) {
            return reward;
        }

        const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBPvpData(round);
        if (!cfg) {
            return reward;
        }

        if (rank === 3) {
            reward = cfg.reward.slice(0, 1) || [];
        } else if (rank === 2) {
            reward = cfg.reward.slice(0, 2) || [];
        } else if (rank === 1) {
            reward = cfg.reward || [];
        }

        return reward;
    }

    private openUI(): void {
        this._openUI = true;
        this.netRealInfo();
    }

    private startOpenUI(data?: { callBack?: string }): void {
        this._startOpenUI = true;
        this._startOpenUICallback = data?.callBack ?? '';
        this.netRealInfo();
    }

    private showEndedUI(callBack?: string): void {
        this._pendingEndPopup = false;
        this.playEndedAnimation = false;
        this.season_end = ActivityEndPopupTag.Hide;
        this.emitUI(UIControllerName.UIController_UIRealPersonPkEnded, { callBack });
        this.emitUI(UIEventName.UIRealPersonPkMain_closeAfterReward);
    }

    private onRewardUIEnd(): void {
        this.playEndedAnimation = false;
        if (this.flushPendingEndPopup()) {
            return;
        }

        if (this.isMaxRound(this.currentRound)) {
            this.showEndedUI();
            // 拉取活动数据
            this.emitUI(UIEventName.UIActivity_getActivityData);
            return;
        }

        this.emitUI(UIControllerName.UIController_UIRealPersonPkRound);
        this.emitUI(UIEventName.UIRealPersonPkMain_closeAfterReward);
    }

    private flushPendingEndPopup(): boolean {
        if (!this._pendingEndPopup) {
            return false;
        }

        this.checkShowEndPopups();
        return true;
    }

    public getMyAvatarImageUrl(): string {
        return PlayerManager.getInstance().HLDDZ_user.avatarUrl;
    }

    public getAvatarImageUrl(id: number): string {
        if (id === this.getMyRoleId()) {
            return this.getMyAvatarImageUrl();
        }
        const p = this.getRealPlayerInfo(id);
        return p?.avatar || '';
    }

    public canClaimReward(): boolean {
        return this.hasReward();
    }

    public hasReward(): boolean {
        const player = this.getMyPlayerInfo();
        if (!player) {
            return false;
        }

        if (player.state !== RealRoundState.RoundEnd) {
            return false;
        }

        if (player.rank <= 0 || player.rank > 3) {
            return false;
        }

        if (player.reward_tag === RealRewardState.Claimed) {
            return false;
        }

        return true;
    }

    public isFail(): boolean {
        const player = this.getMyPlayerInfo();
        if (!player) {
            return false;
        }

        if (player.state !== RealRoundState.RoundEnd) {
            return false;
        }

        if (player.rank >= 1 && player.rank <= 3) {
            return false;
        }

        return true;
    }

    public getHistoricalRoundRanks(): number[] {
        const ranks: number[] = [];
        for (let i = 0; i < this._maxRound; i++) {
            ranks[i] = 0;
        }

        this.historyList.forEach((history, round) => {
            ranks[round - 1] = history.rank;
        });

        return ranks;
    }

    public getRealPlayerInfo(id: number): RealPlayerInfo | undefined {
        return this.players.find(player => player.role_id === id);
    }

    // 获取默认玩家进度数据
    public getDefaultRealPlayerProgressInfo(id: number): RealProgressInfo {
        return {
            role_id: id,
            count: 0,
            end_time: 0,
        };
    }

    // 获取玩家进度数据
    public getRealPlayerProgressInfo(id: number): RealProgressInfo {
        const player = this.getRealPlayerInfo(id);
        if (player) {
            return this.getRealPlayerProgressInfoByPlayer(player);
        }

        return this.getDefaultRealPlayerProgressInfo(id);
    }

    // 获取玩家进度数据
    public getRealPlayerProgressInfoByPlayer(player: RealPlayerInfo): RealProgressInfo {
        const progressInfo = this.getDefaultRealPlayerProgressInfo(player.role_id);

        if (player) {
            progressInfo.role_id = player.role_id;
            progressInfo.count = player.count;
            progressInfo.end_time = player.end_time;
        }

        return progressInfo;
    }

    public getDefaultPlayerInfo(id: number): RealPlayerInfo {
        return {
            avatar: '',
            count: 0,
            end_time: 0,
            name: '',
            rank: 0,
            reward_tag: RealRewardState.Unclaimed,
            role_id: id,
            room_id: '',
            round: 0,
            season: 0,
            start_time: 0,
            state: RealRoundState.None,
        };
    }

    // 构建机器人PlayerInfo
    public buildRobotPlayerInfo(robotPlayer: RealRobotPlayerInfo): RealPlayerInfo {
        const player = this.getDefaultPlayerInfo(robotPlayer.id);
        const robotImageData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBRobotImageData(
            robotPlayer.robot,
        );
        if (robotImageData) {
            player.name = robotImageData.name;
            player.avatar = robotImageData.profile;
        }
        player.start_time = robotPlayer.start_time;
        return player;
    }

    // 更新机器人状态
    public updateRobotPlayerInfo(player: RealPlayerInfo, robotPlayer: RealRobotPlayerInfo, round: number): void {
        const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBPvpData(round);
        if (!cfg) {
            return;
        }

        if (!player) {
            return;
        }

        if (!robotPlayer) {
            return;
        }

        if (player.role_id > 0) {
            return;
        }

        const robotData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBRobotData(-player.role_id);
        if (!robotData) {
            return;
        }

        const now = PlayerManager.getInstance().getCurrentServerTime();

        // 流逝时间
        const duration = now - player.start_time;
        // 到达的轮数
        let progressIndex = 0;
        for (let i = robotData.round.length - 1; i >= 0; i--) {
            const roundTime = robotData.round[i];
            if (duration >= roundTime) {
                progressIndex = i + 1;
                break;
            }
        }

        // 更新分数
        let count = 0;
        if (progressIndex > 0) {
            count = this.calculateRobotCount(cfg.points, progressIndex, robotPlayer);
        }
        count = Math.min(count, cfg.points);
        player.count = count;

        player.end_time = 0;
        if (count >= cfg.points) {
            for (let i = 0; i < robotData.round.length; i++) {
                const finishCount = this.calculateRobotCount(cfg.points, i + 1, robotPlayer);
                if (finishCount >= cfg.points) {
                    player.end_time = player.start_time + robotData.round[i];
                    break;
                }
            }
            if (player.end_time <= 0) {
                player.end_time = now;
            }
        }

        // 更新状态
        player.state = count >= cfg.points ? RealRoundState.RoundEnd : RealRoundState.InProgress;
    }

    private calculateRobotCount(points: number, progressIndex: number, robotPlayer: RealRobotPlayerInfo): number {
        return (points / this._roundSegment) * progressIndex + robotPlayer.inc_dec * robotPlayer.random;
    }

    // 获取机器人进度数据
    public getRobotRealPlayerProgressInfo(id: number): RealProgressInfo {
        const progressInfo = this.getDefaultRealPlayerProgressInfo(id);
        progressInfo.count = 0;
        progressInfo.end_time = 0;
        return progressInfo;
    }

    // 获取全部玩家数据
    public getRealPlayerInfos(): RealPlayerInfo[] {
        const players: RealPlayerInfo[] = [];

        for (const player of this.players) {
            if (player.role_id > 0) {
                players.push(player);
            } else {
                // 机器人数据 需要判断是否要更新进度
                if (player.state !== RealRoundState.RoundEnd) {
                    // 获取机器人数据
                    const robotPlayer = this.getRobotPlayerInfo(player.role_id);
                    if (robotPlayer) {
                        this.updateRobotPlayerInfo(player, robotPlayer, this.currentRound);
                    }
                }
                players.push(player);
            }
        }

        return players;
    }

    public sortProgressInfo(progress: RealProgressInfo[]): RealProgressInfo[] {
        return progress.sort((a, b) => {
            const aFinished = a.end_time > 0;
            const bFinished = b.end_time > 0;
            if (aFinished !== bFinished) {
                return aFinished ? -1 : 1;
            }
            if (aFinished && a.end_time !== b.end_time) {
                return a.end_time - b.end_time;
            }
            if (a.count !== b.count) {
                return b.count - a.count;
            }

            const aIsRobot = a.role_id < 0;
            const bIsRobot = b.role_id < 0;
            if (aIsRobot !== bIsRobot) {
                return aIsRobot ? 1 : -1;
            }
            if (aIsRobot) {
                return Math.abs(a.role_id) - Math.abs(b.role_id);
            }
            return a.role_id - b.role_id;
        });
    }

    // 获取本地动画key
    public getLocalAniKey(): string {
        return this.getPlayerActivityUniqueId('RealPersonPk_AniData');
    }

    // 获取本地动画数据
    public getLocalAniData(round: number): RealAniData {
        const localAniData: RealAniData = { round, progress: [], season: this.season };

        const localAniDataStr = localStorage.getItem(this.getLocalAniKey());
        if (localAniDataStr) {
            const localAniDataObj = this.parseLocalAniData(localAniDataStr, round);
            // 判断是否时当前排期数据
            if (localAniDataObj) {
                localAniData.progress = localAniDataObj.progress;
            }
        }

        const roleIdSet = new Set<number>();
        for (const player of localAniData.progress) {
            roleIdSet.add(player.role_id);
        }

        // 新加入的玩家构建对应的数据
        const players = this.getRealPlayerInfos();
        for (const player of players) {
            if (roleIdSet.has(player.role_id)) {
                continue;
            }

            localAniData.progress.push({
                role_id: player.role_id,
                count: 0,
                end_time: 0,
            });
        }
        localAniData.progress = this.sortProgressInfo(localAniData.progress);
        return localAniData;
    }

    // 设置动画数据
    public setLocalAniData(aniData: RealAniData) {
        const progress = aniData.progress.filter(Boolean).map(item => ({
            'role_id': item.role_id,
            'count': item.count,
            'end_time': item.end_time,
        }));
        const aniDataStr = JSON.stringify({
            'round': aniData.round,
            'progress': progress,
            'season': aniData.season,
        });
        localStorage.setItem(this.getLocalAniKey(), aniDataStr);
    }

    private parseLocalAniData(value: string, round: number): RealAniData | null {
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

        const progress: RealProgressInfo[] = [];
        for (const item of rawProgress) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) {
                continue;
            }

            const rawItem = item as Record<string, unknown>;
            const rawRoleId = rawItem['role_id'];
            const rawCount = rawItem['count'];
            const rawEndTime = rawItem['end_time'];
            if (
                rawRoleId === undefined ||
                rawRoleId === null ||
                rawCount === undefined ||
                rawCount === null ||
                rawEndTime === undefined ||
                rawEndTime === null
            ) {
                continue;
            }

            const roleId = Number(rawRoleId);
            const count = Number(rawCount);
            const endTime = Number(rawEndTime);
            if (!Number.isFinite(roleId) || !Number.isFinite(count) || !Number.isFinite(endTime)) {
                continue;
            }

            progress.push({
                role_id: roleId,
                count,
                end_time: endTime,
            });
        }

        return { round, progress, season: this.season };
    }

    private resetCurrentRoundLocalState(): void {
        localStorage.removeItem(this.getLocalAniKey());

        const roundEndUIKey = this.getShowRoundEndUIKey(this.currentRound);
        this._showRoundEndUI.delete(roundEndUIKey);
        localStorage.removeItem(roundEndUIKey);
    }

    // 构建玩家排名数据
    private buildProgressRankInfos(): RealProgressInfo[] {
        const progress: RealProgressInfo[] = [];
        const players = this.getRealPlayerInfos();
        for (const player of players) {
            const progressInfo = this.getRealPlayerProgressInfoByPlayer(player);
            progress.push(progressInfo);
        }

        return this.applyServerPlayerRank(this.sortProgressInfo(progress));
    }

    private applyServerPlayerRank(progress: RealProgressInfo[]): RealProgressInfo[] {
        const myPlayer = this.getMyPlayerInfo();
        if (
            !myPlayer ||
            myPlayer.state !== RealRoundState.RoundEnd ||
            myPlayer.rank <= 0 ||
            myPlayer.rank > progress.length
        ) {
            return progress;
        }

        const myIndex = progress.findIndex(item => item.role_id === myPlayer.role_id);
        if (myIndex < 0) {
            return progress;
        }

        const myProgress = progress.splice(myIndex, 1)[0];
        progress.splice(myPlayer.rank - 1, 0, myProgress);
        return progress;
    }

    public buildAniData(): RealAniData {
        const players = this.buildProgressRankInfos();
        return { round: this._currentRound, progress: players, season: this.season };
    }

    public getMyRoleId(): number {
        return PlayerManager.getInstance().role_id;
    }

    public getMaxScore(round: number): number {
        const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBPvpData(round);
        if (cfg) {
            return cfg.points;
        }

        return 0;
    }

    // 获取资源id
    public getResourceId(): number {
        return Items.RealPersonPkScore;
    }

    public getShowRoundEndUIKey(round: number): string {
        return this.getPlayerActivityUniqueId(`show_round_end_ui_${round}`);
    }

    // 是否显示轮次结束UI
    public isShowRoundEndUI(round: number): boolean {
        const key = this.getShowRoundEndUIKey(round);
        if (this._showRoundEndUI.has(key)) {
            return this._showRoundEndUI.get(key) || false;
        }

        const value = localStorage.getItem(key);
        if (value === '1') {
            this._showRoundEndUI.set(key, true);
            return true;
        } else {
            this._showRoundEndUI.set(key, false);
            return false;
        }
    }

    public setShowRoundEndUI(round: number): void {
        const key = this.getShowRoundEndUIKey(round);
        this._showRoundEndUI.set(key, true);
        localStorage.setItem(key, '1');
    }

    public checkShowRoundEndUI(): boolean {
        if (!this.isHasStart()) {
            return false;
        }

        if (this.isFail() || this.canClaimReward()) {
            if (this.isShowRoundEndUI(this.currentRound)) {
                return false;
            }

            this.setShowRoundEndUI(this.currentRound);
            this.emitUI(UIControllerName.UIController_UIRealPersonPkMain, { isStart: false });
            return true;
        }

        return false;
    }

    public getHintNumber(): number {
        const hasStart = this.isCurrentRoundInProgress();
        const visible = this.isOpen() && !this.isMaxRound(this.currentRound);
        const hint = visible && (!hasStart || this.canClaimReward()) ? 1 : 0;

        return hint;
    }
}
