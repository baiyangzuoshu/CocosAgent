import HttpManager from '../../FrameWork/manager/HttpManager';
import {
    ActivityEndPopupTag,
    Items,
    MatchPairsAutoClaimRewardType,
    MatchPairsBoxState,
    NetRequestCode,
    RoleLotteryCostType,
    RoleLotteryDoCate,
    RoleLotteryEliminateType,
    RoleLotteryStageType,
} from '../Config/Constant';
import { ActivityPopupItemPriority, ActivityType, createActivityPopupInstanceConfig } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { Item, TBLotteryReward } from '../Config/JsonTypes';
import PlayerManager from '../Manager/PlayerManager';
import NetConfig from '../Config/NetConfig';
import type { ItemInfo } from '../Config/types';
import {
    ClientEvent,
    type ErrorResponse,
    type GameActivityEntryData,
    type httpItem,
    type LoginResponse,
    type roleLotteryCostRequest,
    type roleLotteryCostResponse,
    type roleLotteryData,
    type roleLotteryDoRequest,
    type roleLotteryDoResponse,
    type roleLotteryInfoResponse,
    type roleLotteryRemoveData,
    type roleLotteryRequest,
    type roleLotteryResponse,
} from '../Config/types';
import MatchPairsReplayLogic, {
    type IMatchPairsRoundDataSource,
    type MatchPairsPlaybackStep,
} from '../UI/MatchPairs/MatchPairsReplayLogic';
import ActivityBaseModel from './ActivityBaseModel';

export default class MatchPairsDataModel extends ActivityBaseModel implements IMatchPairsRoundDataSource {
    private _costType: number = RoleLotteryCostType.None;
    private _costId: number = Items.Gem;

    // 服务端进度奖励配置
    private _rewardConfig: Map<number, TBLotteryReward> = new Map();

    private _isTest: boolean = false;

    // 骞歌繍鑹?
    private _main: number = 0;

    // 杞鏁版嵁
    private _roundDataList: roleLotteryData[] = [];

    // 鎾斁杞
    private _round: number = 0;
    private _isSweep = false;
    private _matchCount: number | null = null;
    private _matchSkip: number | null = null;

    // 鍝釜闃舵 1 寮€濮嬫父鎴忛樁娈?2 琛ョ悆娓告垙闃舵
    private _type: number = RoleLotteryStageType.None;

    // 娑堥櫎鐨勫厓绱?
    private _eliminateElements: number[] = [];

    // 鍗″寘鏁伴噺
    private _cardPackCount: number = 0;

    // 瑕佹樉绀虹殑濂栧姳
    private _rewardData: Item[] = [];
    private _rewardBoxIds: number[] = [];

    // 缁撴潫瀵瑰眬
    private _isEndGame = false;

    private _cate: number = RoleLotteryDoCate.None;

    private _lotteryScore = 0;
    private _lotteryTag = 0;
    private _roleLotteryInfoState = {
        ready: false,
        requesting: false,
        showError: false,
        requestId: 0,
    };

    constructor() {
        super();

        this.activityId = ActivityType.MatchPairs;

        this.addUIEventListener(UIEventName.UILogin_getLoginData, this.onGetLoginData, this);
        this.addUIEventListener(
            UIEventName.UIActivity_showActivityStartUI + this.activityId.toString(),
            this.onShowActivityStartUI,
            this,
        );
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.activityId.toString(),
            this.onActivityEnd,
            this,
        );
        this.addUIEventListener(
            UIEventName.UIGame_setItems + Items.LotteryTicket.toString(),
            this.onLotteryTicketChanged,
            this,
        );
        this.addUIEventListener(ClientEvent.BinSocketReady, this.onSocketReady, this);
    }

    public clear(): void {
        this.removeUIEventListener(UIEventName.UILogin_getLoginData, this.onGetLoginData, this);
        this.removeUIEventListener(
            UIEventName.UIActivity_showActivityStartUI + this.activityId.toString(),
            this.onShowActivityStartUI,
            this,
        );
        this.removeUIEventListener(
            UIEventName.UIActivity_activityEnd + this.activityId.toString(),
            this.onActivityEnd,
            this,
        );
        this.removeUIEventListener(
            UIEventName.UIGame_setItems + Items.LotteryTicket.toString(),
            this.onLotteryTicketChanged,
            this,
        );
        this.removeUIEventListener(ClientEvent.BinSocketReady, this.onSocketReady, this);

        super.clear();
    }

    public checkShowEndPopups(): void {
        if (this.hasTicketConvertOrEndPopup()) {
            this.season_end = ActivityEndPopupTag.Hide;
            this.showTicketConvertOrEndPopup();
        }

        if (this.hasProgressBoxClaimPopup()) {
            this.showProgressBoxClaimPopup();
        }
    }

    private hasTicketConvertOrEndPopup(): boolean {
        return this.needShowEndPopup();
    }

    private showTicketConvertOrEndPopup(): boolean {
        const ticketConvert = this.getAutoClaimReward(MatchPairsAutoClaimRewardType.TicketConvert);
        if (ticketConvert.length > 0) {
            const data = {
                num: ticketConvert[0].num,
            };
            this.emitUI(UIControllerName.UIController_UIMatchPairsEnded, data);
            this.removeAutoClaimReward(MatchPairsAutoClaimRewardType.TicketConvert);
            return true;
        } else {
            const data = {
                num: 0,
            };
            this.emitUI(UIControllerName.UIController_UIMatchPairsEnded, data);
            return true;
        }
    }

    private hasProgressBoxClaimPopup(): boolean {
        const progressBoxRewards = this.getAutoClaimReward(MatchPairsAutoClaimRewardType.ProgressBox);
        return progressBoxRewards.length > 0;
    }

    private showProgressBoxClaimPopup(): boolean {
        const progressBoxRewards = this.getAutoClaimReward(MatchPairsAutoClaimRewardType.ProgressBox);
        if (progressBoxRewards.length > 0) {
            const data = {
                rewards: progressBoxRewards,
                popupConfig: createActivityPopupInstanceConfig(
                    this.activityId,
                    ActivityPopupItemPriority.ClaimedReward,
                ),
            };
            this.emitUI(UIControllerName.UIController_UICommonClaim, data);
            this.removeAutoClaimReward(MatchPairsAutoClaimRewardType.ProgressBox);
            return true;
        }

        return false;
    }

    public hasStartPopup(): boolean {
        return true;
    }

    public needPreloadRuntimeData(): boolean {
        return true;
    }

    public ensureRuntimeData(): void {
        if (this._roleLotteryInfoState.ready || this._roleLotteryInfoState.requesting) {
            return;
        }

        this.requestRoleLotteryInfo(false);
    }

    protected clearRuntimeData(): void {
        this.invalidateRoleLotteryInfo();
        this.clearData();
        this._matchCount = null;
        this._matchSkip = null;
        this._rewardConfig.clear();
        this._eliminateElements = [];
        this._cardPackCount = 0;
        this._rewardData = [];
        this._rewardBoxIds = [];
        this._isEndGame = false;
        this._cate = RoleLotteryDoCate.None;
        this._lotteryScore = 0;
        this._lotteryTag = 0;
        this.broadcastGameEntry();
    }

    private onSocketReady(): void {
        const { requesting, showError } = this._roleLotteryInfoState;
        this.invalidateRoleLotteryInfo();
        if (requesting) {
            this.requestRoleLotteryInfo(showError);
        }
    }

    private invalidateRoleLotteryInfo(): void {
        this._roleLotteryInfoState.ready = false;
        this._roleLotteryInfoState.requesting = false;
        this._roleLotteryInfoState.showError = false;
        this._roleLotteryInfoState.requestId += 1;
    }

    onShowActivityStartUI(data: { callBack: string }): void {
        this.emitUI(UIControllerName.UIController_UIMatchPairsStart, data);
    }

    onActivityEnd(): void {
        this.broadcastGameEntry();
    }

    onLotteryTicketChanged() {
        this.broadcastGameEntry();
    }

    onGetLoginData(data: LoginResponse): void {
        if (!data) {
            return;
        }

        const roleData = data['role'];
        if (!roleData) {
            return;
        }

        this.lotteryScore = roleData['sudoku_reason'] ?? 0;
        this.lotteryTag = roleData['sudoku_tag'] ?? 0;
        this.broadcastGameEntry();
    }

    get rewardConfig(): ReadonlyMap<number, TBLotteryReward> {
        return this._rewardConfig;
    }

    get costType(): number {
        return this._costType;
    }

    set costType(costType: number) {
        this._costType = costType;
    }

    get main(): number {
        return this._main;
    }

    set main(main: number) {
        this._main = main;
    }

    get roundDataList(): roleLotteryData[] {
        return this._roundDataList;
    }

    set roundDataList(roundDataList: roleLotteryData[]) {
        this._roundDataList = [];
        for (let i = 0; i < roundDataList.length; i++) {
            const roundData = roundDataList[i];
            this.addRoundData(roundData, false);
        }
        this.sortRoundDataList();
    }

    public sortRoundDataList(): void {
        this._roundDataList.sort((a, b) => a.round - b.round);
    }

    public addRoundData(roundData: roleLotteryData, isSort: boolean = true): void {
        const main_pos = [];
        const main_posData = roundData['main_pos'];
        if (main_posData) {
            for (let j = 0; j < main_posData.length; j++) {
                main_pos.push(main_posData[j]);
            }
        }

        const map = [];
        const mapData = roundData['map'];
        if (mapData) {
            for (let j = 0; j < mapData.length; j++) {
                const mapItem = mapData[j];
                map.push({
                    position: mapItem['position'],
                    color_item: mapItem['color_item'],
                });
            }
        }

        const new_put = [];
        const new_putData = roundData['new_put'];
        if (new_putData) {
            for (let j = 0; j < new_putData.length; j++) {
                new_put.push(new_putData[j]);
            }
        }

        const remove = [];
        const removeData = roundData['remove'];
        if (removeData) {
            for (let j = 0; j < removeData.length; j++) {
                const removeItem = removeData[j];

                const _remove = [];
                const _removeData = removeItem['remove'];
                if (_removeData) {
                    for (let k = 0; k < _removeData.length; k++) {
                        _remove.push(_removeData[k]);
                    }
                }

                remove.push({
                    remove_type: removeItem['remove_type'],
                    remove: _remove,
                    number: removeItem['number'],
                });
            }
        }

        const _roundData: roleLotteryData = {
            round: roundData['round'],
            number: roundData['number'],
            main_pos,
            map,
            new_put,
            remove,
            init_number: roundData['init_number'],
        };

        this._roundDataList.push(_roundData);

        if (isSort) {
            this.sortRoundDataList();
        }
    }

    get round(): number {
        return this._round;
    }

    set round(round: number) {
        this._round = round;
    }

    get isSweep(): boolean {
        return this._isSweep;
    }

    public canSweep(): boolean {
        return (
            this._matchCount !== null &&
            Number.isInteger(this._matchCount) &&
            this._matchCount >= 0 &&
            this._matchSkip !== null &&
            Number.isInteger(this._matchSkip) &&
            this._matchSkip >= 0 &&
            this._matchCount >= this._matchSkip
        );
    }

    get type(): number {
        return this._type;
    }

    set type(type: number) {
        this._type = type;
    }

    get eliminateElements(): number[] {
        return this._eliminateElements;
    }

    set eliminateElements(eliminateElements: number[]) {
        this._eliminateElements = eliminateElements;
    }

    public getLotteryBuy(): httpItem | undefined {
        const globalConf = NetConfig.getInstance().getGlobalById(`LotteryBuy`);
        if (!globalConf) {
            return;
        }

        if (globalConf['price'].length === 0) {
            return;
        }

        return globalConf['price'][0];
    }

    public getLotteryBuyNum(): number {
        const lotteryBuy = this.getLotteryBuy();
        if (!lotteryBuy) {
            return 0;
        }

        return lotteryBuy['Num'];
    }

    public getLotteryCost(index: number): httpItem | undefined {
        if (index < 0) {
            return;
        }

        const globalConf = NetConfig.getInstance().getGlobalById(`LotteryCost`);
        if (!globalConf) {
            return;
        }

        const length = globalConf['price'].length;
        if (length === 0 || index >= length) {
            return;
        }

        return globalConf['price'][index];
    }

    // 娣诲姞娑堥櫎鍏冪礌
    public addEliminateElement(element: number) {
        this._eliminateElements.push(element);
        this.emitUI(UIEventName.UIMatchPairs_updateRemoveNum, null);
    }

    get cardPackCount(): number {
        return this._cardPackCount;
    }

    set cardPackCount(cardPackCount: number) {
        this._cardPackCount = cardPackCount;
    }

    get rewardData(): Item[] {
        return this._rewardData;
    }

    get rewardBoxIds(): number[] {
        return this._rewardBoxIds;
    }

    set rewardData(rewardData: ItemInfo[]) {
        this._rewardData = [];
        if (rewardData) {
            for (let i = 0; i < rewardData.length; i++) {
                const rewardItem = rewardData[i];
                this._rewardData.push({
                    id: rewardItem['id'],
                    num: rewardItem['num'],
                });
            }
        }
    }

    get cate(): number {
        return this._cate;
    }

    set cate(cate: number) {
        this._cate = cate;
    }

    public get lotteryScore(): number {
        return this._lotteryScore;
    }

    public set lotteryScore(data: number) {
        this._lotteryScore = data ?? 0;
        this.emitUI(UIEventName.UIMatchPairs_setLotteryScore, this._lotteryScore);
    }

    public get lotteryTag(): number {
        return this._lotteryTag;
    }

    public set lotteryTag(data: number) {
        this._lotteryTag = data ?? 0;
        this.emitUI(UIEventName.UIMatchPairs_setLotteryTag, this._lotteryTag);
    }

    public calcRewardBoxIds(oldLotteryTag: number, newLotteryTag: number): void {
        this._rewardBoxIds = [];

        const oldTag = Math.max(0, Math.floor(oldLotteryTag ?? 0));
        const newTag = Math.max(0, Math.floor(newLotteryTag ?? 0));
        if (newTag <= oldTag) {
            return;
        }

        for (let id = oldTag + 1; id <= newTag; id++) {
            this._rewardBoxIds.push(id);
        }
    }

    // 鏄惁鏈夊鍔?
    public hasReward(): boolean {
        return this._rewardData?.length > 0;
    }

    public getHintNumber(): number {
        const rewards = Array.from(this.rewardConfig.values());
        if (rewards.length > 0 && rewards.every(reward => reward.id <= this.lotteryTag)) {
            return 0;
        }

        const lotteryBuy = this.getLotteryBuy();
        if (!lotteryBuy) {
            return 0;
        }

        const isEnough = PlayerManager.getInstance().isEnoughItem(Items.LotteryTicket, lotteryBuy['Num']);
        return isEnough ? 1 : 0;
    }

    // 鑾峰彇娑堣€楁暟鎹?
    public getCostData(type: number): Item | undefined {
        const lotteryCost = this.getLotteryCost(type);
        if (!lotteryCost) {
            return;
        }

        return {
            id: lotteryCost['Id'],
            num: lotteryCost['Num'],
        };
    }

    public addCardPackCount(count: number) {
        this._cardPackCount += count;
        this.emitUI(UIEventName.UIMatchPairs_updateBallNum, null);
    }

    // 鑾峰緱杞寮€濮嬪崱鍖呮暟閲?
    public getRoundStartCardPackCount(round: number): number {
        let roundData = this.getRoundData(round);
        if (!roundData) {
            return 0;
        }

        let count = roundData.number;

        // 鍙犲姞鏂版斁鍏ョ殑鍗″寘鏁伴噺
        count += roundData.new_put?.length || 0;

        count -= roundData.main_pos?.length || 0;

        count -= roundData.remove?.reduce((acc, item) => acc + item.number, 0) || 0;

        return count;
    }

    // 妫€娴嬪紑濮嬭祫婧愭槸鍚﹁冻澶?
    public isEnoughStartResource(): boolean {
        if (this._isTest) {
            return true;
        }

        const lotteryBuy = this.getLotteryBuy();
        if (!lotteryBuy) {
            return false;
        }

        return PlayerManager.getInstance().isEnoughItem(Items.LotteryTicket, lotteryBuy['Num']);
    }

    // 琛ョ悆璧勬簮鏄惁瓒冲
    public isEnoughPutBallResource(costType: number): boolean {
        if (this._isTest) {
            return true;
        }

        const costData = this.getCostData(costType);
        if (!costData) {
            return false;
        }

        return PlayerManager.getInstance().isEnoughItem(this._costId, costData.num);
    }

    // 鏍规嵁杞暟鍒濆鍖栨秷闄ゅ厓绱犲拰鍗″寘鏁伴噺
    public initData(round: number) {
        this._eliminateElements = [];

        if (round < 0) {
            this.cardPackCount = this.getRoundData(0)?.init_number || 0;
            return;
        }

        let cardPackCount = 0;

        for (let i = 0; i <= round; i++) {
            const roundData = this.getRoundData(i);
            if (!roundData) {
                continue;
            }

            cardPackCount += roundData.init_number || 0;
            cardPackCount -= roundData.new_put?.length || 0;
            cardPackCount += roundData.main_pos?.length || 0;

            roundData.remove?.forEach(item => {
                cardPackCount += item.number || 0;
                item.remove?.forEach(position => {
                    this._eliminateElements.push(roundData.map[position].color_item);
                });
            });
        }

        this.cardPackCount = cardPackCount;
    }

    /**
     * 根据服务端返回的完整轮次数据，恢复当前轮结束后的确定状态。
     * 用于动画中断退出、界面重进等场景，避免保留动画播放到一半的派生数据。
     */
    public restoreCurrentRoundState(): boolean {
        if (!this.isNeedReconnect()) {
            return false;
        }

        this.initData(this.round);
        return true;
    }

    public getCurrentRoundRemainingElementCount(): number {
        const roundData = this.getRoundData(this.round);
        if (!roundData) {
            return 0;
        }

        const removedPositions = new Set<number>();
        roundData.remove?.forEach(item => {
            item.remove?.forEach(position => removedPositions.add(position));
        });
        return roundData.map.filter(item => item.color_item !== 0 && !removedPositions.has(item.position)).length;
    }

    public getNextRound(): number {
        return this.round + 1;
    }

    // 鑾峰彇鏈€澶у洖鍚?
    public getMaxRound(): number {
        return this._roundDataList?.length - 1 || 0;
    }

    // 鑾峰彇杞鏁版嵁
    public getRoundData(round: number): roleLotteryData {
        return this._roundDataList?.[round] || null;
    }

    // 鏄惁鏈夎疆娆℃暟鎹?
    public hasRoundData(round: number): boolean {
        return this.getRoundData(round) !== null;
    }

    // 鑾峰彇涔扮悆鏁版嵁
    public getRoundBuyBallData(round: number): number {
        if (round <= 0) {
            return 0;
        }

        let roundData = this.getRoundData(round);
        if (!roundData) {
            return 0;
        }

        return roundData.init_number || 0;
    }

    // 鑾峰彇娓呭彴鏁版嵁
    public getRoundClearData(round: number): number {
        let roundData = this.getRoundData(round);
        if (!roundData) {
            return 0;
        }

        // 鏌ユ壘娑堥櫎鏁版嵁閲屾湁娌℃湁remove_type涓篊lear鐨勬暟鎹?
        let clearData = roundData.remove?.find(item => item.remove_type === RoleLotteryEliminateType.Clear);
        return clearData?.number || 0;
    }

    // 鑾峰彇琛ョ悆鏁版嵁
    public getPutBallData(round: number): number[] {
        let roundData = this.getRoundData(round);
        if (!roundData) {
            return [];
        }

        return roundData.new_put || [];
    }

    // 鑾峰彇鍏冪礌鏁版嵁
    public getRoundElementData(round: number, pos: number): number {
        let roundData = this.getRoundData(round);
        if (!roundData) {
            return 0;
        }

        return roundData.map[pos].color_item || 0;
    }

    // 鑾峰彇鍦板浘鏁版嵁
    public getRoundMapData(round: number): Map<number, number> {
        let map = new Map<number, number>();
        if (!this._roundDataList) {
            return map;
        }

        let roundData = this.getRoundData(round);
        if (!roundData) {
            return map;
        }

        for (let i = 0; i < roundData.map.length; i++) {
            map.set(roundData.map[i].position, roundData.map[i].color_item);
        }

        return map;
    }

    // 鑾峰彇杞骞歌繍鑹叉暟鎹?
    public getRoundLuckyColorData(round: number): number[] {
        let roundData = this.getRoundData(round);
        if (!roundData) {
            return [];
        }

        return roundData.main_pos || [];
    }

    // 鑾峰彇杞娑堥櫎鏁版嵁
    public getRoundRemoveData(round: number): roleLotteryRemoveData[] {
        let roundData = this.getRoundData(round);
        if (!roundData) {
            return [];
        }

        return roundData.remove || [];
    }

    /** 褰撳墠杞洖鏀炬楠わ紙绾€昏緫锛屼緵 UI 椹卞姩琛ㄧ幇灞傦級 */
    public getRoundPlaybackSteps(round: number): MatchPairsPlaybackStep[] | null {
        return MatchPairsReplayLogic.buildRoundSteps(round, this);
    }

    // 鑾峰彇瀵瑰纰版暟鎹?
    public requestRoleLotteryInfo(showError: boolean = true): void {
        const state = this._roleLotteryInfoState;
        if (state.ready) {
            this.emitUI(UIEventName.UIMatchPairs_getRoleLotteryInfoSuccess, null);
            return;
        }

        if (state.requesting) {
            state.showError = state.showError || showError;
            return;
        }

        state.requesting = true;
        state.showError = showError;
        const requestId = ++state.requestId;
        HttpManager.Instance.request<roleLotteryInfoResponse, {}>(
            {
                msgId: NetRequestCode.roleLotteryInfo,
                param: {},
            },
            response => {
                if (requestId !== state.requestId) {
                    return;
                }

                state.ready = true;
                state.requesting = false;
                state.showError = false;
                this._onRoleLotteryInfoSuccess(response);
            },
            response => {
                if (requestId !== state.requestId) {
                    return;
                }

                const shouldShowError = state.showError;
                state.ready = false;
                state.requesting = false;
                state.showError = false;
                this.emitUI(UIEventName.UIMatchPairs_getRoleLotteryInfoFailed, response);
                if (shouldShowError) {
                    this._onRoleLotteryInfoFailed(response);
                }
            },
        );
    }

    _onRoleLotteryInfoSuccess(response: roleLotteryInfoResponse): void {
        this._rewardConfig.clear();
        for (const config of response['reward_config'] ?? []) {
            const rewardConfig: TBLotteryReward = {
                id: config['id'],
                name: config['name'],
                res: config['res'],
                document: config['document'],
                points: config['points'],
                reward: (config['reward'] ?? []).map(item => ({ id: item['id'], num: item['num'] })),
            };
            this._rewardConfig.set(rewardConfig.id, rewardConfig);
        }
        this._matchCount = response['match_count'] ?? null;
        this._matchSkip = response['match_skip'] ?? null;
        this.main = response['main'];
        this.round = response['round'];
        this.type = response['type'];
        this._isSweep = response['sweep'] === 1;

        // 鏈嶅姟鍣ㄤ笅鏉ョ殑鏄棤搴忔暟缁勶紝闇€瑕佹帓搴忥紝鎸夌収round鎺掑簭
        this.roundDataList = response['data'];

        // 濡傛灉鏈夋柇绾块噸杩炴暟鎹紝鍒欏垵濮嬪寲鏁版嵁
        this.restoreCurrentRoundState();

        this.broadcastGameEntry();
        this.emitUI(UIEventName.UIMatchPairs_getRoleLotteryInfoSuccess, null);
    }

    _onRoleLotteryInfoFailed(response: ErrorResponse): void {
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'], error: response });
    }

    // 瀵瑰纰板紑濮嬫父鎴?
    public requestRoleLottery(color?: number, sweep: boolean = false): void {
        const isSweep = sweep && this.canSweep();
        let param: roleLotteryRequest;
        if (isSweep) {
            param = { 'sweep': 1 };
        } else {
            if (color === undefined) {
                this.emitUI(UIEventName.UIMatchPairs_roleLotteryFailed, null);
                return;
            }
            param = { 'id': color, 'sweep': 0 };
        }
        HttpManager.Instance.request<roleLotteryResponse, roleLotteryRequest>(
            {
                msgId: NetRequestCode.roleLottery,
                param,
            },
            response => {
                this._isSweep = (response['sweep'] ?? (isSweep ? 1 : 0)) === 1;
                this._onRoleLotterySuccess(response);
            },
            this._onRoleLotteryFailed.bind(this),
        );
    }

    _onRoleLotterySuccess(response: roleLotteryResponse): void {
        this._matchCount = response['match_count'] ?? null;
        this.round = response['round'];
        this.main = response['main'];
        // 鐩墠鏈嶅姟鍣ㄤ笉杩斿洖鏁版嵁
        // this.type = response.type;
        this.type = RoleLotteryStageType.StartGame;

        if (response['show']) {
            PlayerManager.getInstance().setItemsBatch(response['show']);
        }

        this.roundDataList = response['data'];

        this.initData(-1);

        // 娴嬭瘯浠ｇ爜
        // this.mockPairData();
        // this.mockThreeMatchData();
        // this.mockFamilyData();
        // end

        this.emitUI(UIEventName.UIMatchPairs_roleLotterySuccess, null);
    }

    _onRoleLotteryFailed(response: ErrorResponse): void {
        this.invalidateRoleLotteryInfo();
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'], error: response });
        this.emitUI(UIEventName.UIMatchPairs_roleLotteryFailed, null);
    }

    // 缁х画娓告垙
    public requestRoleLotteryDo(round: number, cate: number, isEndGame: boolean = false): void {
        this.cate = cate;
        this._isEndGame = isEndGame;
        HttpManager.Instance.request<roleLotteryDoResponse, roleLotteryDoRequest>(
            {
                msgId: NetRequestCode.roleLotteryDo,
                param: { 'cate': cate, 'count': round },
            },
            this._onRoleLotteryDoSuccess.bind(this),
            this._onRoleLotteryDoFailed.bind(this),
        );
    }

    _onRoleLotteryDoSuccess(response: roleLotteryDoResponse): void {
        // 淇敼杞鏁版嵁
        this.round = response['round'];

        // 淇敼鐜╁鏁版嵁
        if (this.cate === RoleLotteryDoCate.Exit) {
            this.rewardData = response['show_items'];
            const oldTag = this.lotteryTag;
            const newTag = response['tag'] ?? 0;
            this.calcRewardBoxIds(oldTag, newTag);
            this.lotteryTag = newTag;
            this.lotteryScore = response['sudoku_reason'] ?? this.lotteryScore;
            this.cate = RoleLotteryDoCate.None;
            this.broadcastGameEntry();
        }

        if (this._isEndGame) {
            this._isEndGame = false;
            this.emitUI(UIEventName.UIMatchPairs_activityEnd, null);
        } else {
            this.emitUI(UIEventName.UIMatchPairs_continueGameSuccess, null);
        }
    }

    _onRoleLotteryDoFailed(response: ErrorResponse): void {
        const isEndGame = this._isEndGame;
        this._isEndGame = false;
        this.cate = RoleLotteryDoCate.None;
        this.invalidateRoleLotteryInfo();
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'], error: response });
        this.emitUI(UIEventName.UIMatchPairs_continueGameFailed, { isEndGame });
    }

    // 鎵嬪姩缁撴潫娓告垙
    public requestRoleLotteryCost(type: number, isEndGame: boolean = false): void {
        this.costType = type;
        this._isEndGame = isEndGame;

        HttpManager.Instance.request<roleLotteryCostResponse, roleLotteryCostRequest>(
            {
                msgId: NetRequestCode.roleLotteryCost,
                param: { 'type': type },
            },
            this._onRoleLotteryCostSuccess.bind(this),
            this._onRoleLotteryCostFailed.bind(this),
        );
    }

    _onRoleLotteryCostSuccess(response: roleLotteryCostResponse): void {
        this.type = RoleLotteryStageType.None;

        if (this.costType === RoleLotteryCostType.End) {
            // 淇濆瓨瑕佹樉绀虹殑濂栧姳
            this.rewardData = response['show_items'];
            // 鏇存柊棰嗗杩涘害
            const oldTag = this.lotteryTag;
            const newTag = response['tag'] ?? 0;
            this.calcRewardBoxIds(oldTag, newTag);
            this.lotteryTag = newTag;
            // 鏇存柊瀵瑰纰扮Н鍒?
            this.lotteryScore = response['sudoku_reason'] ?? this.lotteryScore;

            this.broadcastGameEntry();
            if (this._isEndGame) {
                this._isEndGame = false;
                this.emitUI(UIEventName.UIMatchPairs_activityEnd, null);
            } else {
                this.emitUI(UIEventName.UIMatchPairs_manualEndGame, null);
            }

            // 娓呯┖鏁版嵁
            this.clearData();
        } else {
            // 娓呯┖涔嬪墠鐨勬暟鎹?
            this.round = response['round'];
            this.main = response['main'];
            // 鐩墠鏈嶅姟鍣ㄤ笉杩斿洖鏁版嵁
            // this.type = response.type;
            this.type = RoleLotteryStageType.BuyPackage;

            // 鍜屼箣鍓嶇殑鏁版嵁鍚堝苟
            for (let i = 0; i < response['data'].length; i++) {
                const roundData = response['data'][i];
                this.addRoundData(roundData, false);
            }
            this.sortRoundDataList();

            this.emitUI(UIEventName.UIMatchPairs_buyCardPackSuccess, null);
        }

        this.emitUI(UIEventName.UIMatchPairs_getLotteryCostSuccess, null);
        this.costType = RoleLotteryCostType.None;
    }

    _onRoleLotteryCostFailed(response: ErrorResponse): void {
        this.costType = RoleLotteryCostType.None;
        this._isEndGame = false;
        this.invalidateRoleLotteryInfo();
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'], error: response });
        this.emitUI(UIEventName.UIMatchPairs_getLotteryCostFailed, null);
    }

    // 鏄惁闇€瑕佹柇绾块噸杩?
    public isNeedReconnect(): boolean {
        if (this.getRoundData(this.round)) {
            return true;
        }
        return false;
    }

    // 鏄惁鍙互璐拱
    public isCanBuy(): boolean {
        return this.type === RoleLotteryStageType.StartGame;
    }

    // 娓呯┖鏁版嵁
    public clearData(): void {
        this.costType = RoleLotteryCostType.None;
        this._isSweep = false;
        this.roundDataList = [];
        this.round = -1;
        this.main = -1;
        this.type = RoleLotteryStageType.None;
    }

    // 妯℃嫙涓夋秷鏁版嵁
    public mockThreeMatchData(): void {
        this.roundDataList = [];

        let data: roleLotteryData = {
            round: 1,
            init_number: 9,
            number: 10,
            new_put: [0, 1, 2, 3, 4, 5, 6, 7, 8],
            main_pos: [],
            map: [
                { position: 0, color_item: 1 },
                { position: 1, color_item: 1 },
                { position: 2, color_item: 1 },
                { position: 3, color_item: 6 },
                { position: 4, color_item: 6 },
                { position: 5, color_item: 6 },
                { position: 6, color_item: 9 },
                { position: 7, color_item: 9 },
                { position: 8, color_item: 9 },
            ],
            remove: [
                { remove_type: RoleLotteryEliminateType.ThreeMatch, remove: [0, 1, 2], number: 3 },
                { remove_type: RoleLotteryEliminateType.ThreeMatch, remove: [3, 4, 5], number: 3 },
                { remove_type: RoleLotteryEliminateType.ThreeMatch, remove: [6, 7, 8], number: 3 },
            ],
        };

        this.roundDataList.push(data);

        let verticalData: roleLotteryData = {
            round: 2,
            init_number: 0,
            number: 10,
            new_put: [0, 1, 2, 3, 4, 5, 6, 7, 8],
            main_pos: [],
            map: [
                { position: 0, color_item: 2 },
                { position: 1, color_item: 3 },
                { position: 2, color_item: 8 },
                { position: 3, color_item: 2 },
                { position: 4, color_item: 3 },
                { position: 5, color_item: 8 },
                { position: 6, color_item: 2 },
                { position: 7, color_item: 3 },
                { position: 8, color_item: 8 },
            ],
            remove: [
                { remove_type: RoleLotteryEliminateType.ThreeMatch, remove: [0, 3, 6], number: 3 },
                { remove_type: RoleLotteryEliminateType.ThreeMatch, remove: [1, 4, 7], number: 3 },
                { remove_type: RoleLotteryEliminateType.ThreeMatch, remove: [2, 5, 8], number: 3 },
            ],
        };

        this.roundDataList.push(verticalData);

        let rDiagonalData: roleLotteryData = {
            round: 3,
            init_number: 0,
            number: 10,
            new_put: [0, 1, 2, 3, 4, 5, 6, 7, 8],
            main_pos: [4],
            map: [
                { position: 0, color_item: 3 },
                { position: 1, color_item: 1 },
                { position: 2, color_item: 2 },
                { position: 3, color_item: 4 },
                { position: 4, color_item: 3 },
                { position: 5, color_item: 6 },
                { position: 6, color_item: 7 },
                { position: 7, color_item: 8 },
                { position: 8, color_item: 3 },
            ],
            remove: [{ remove_type: RoleLotteryEliminateType.ThreeMatch, remove: [0, 4, 8], number: 3 }],
        };

        this.roundDataList.push(rDiagonalData);

        let lDiagonalData: roleLotteryData = {
            round: 3,
            init_number: 0,
            number: 10,
            new_put: [0, 4, 8],
            main_pos: [4],
            map: [
                { position: 0, color_item: 3 },
                { position: 1, color_item: 1 },
                { position: 2, color_item: 2 },
                { position: 3, color_item: 4 },
                { position: 4, color_item: 2 },
                { position: 5, color_item: 6 },
                { position: 6, color_item: 2 },
                { position: 7, color_item: 8 },
                { position: 8, color_item: 5 },
            ],
            remove: [{ remove_type: RoleLotteryEliminateType.ThreeMatch, remove: [2, 4, 6], number: 3 }],
        };

        this.roundDataList.push(lDiagonalData);
    }

    // 妯℃嫙瀵圭鏁版嵁
    public mockPairData(): void {
        this.roundDataList = [];

        let data: roleLotteryData = {
            round: 1,
            init_number: 9,
            number: 10,
            new_put: [0, 1, 2, 3, 4, 5, 6, 7, 8],
            main_pos: [4], // 涓棿鏍间綔涓哄垢杩愯壊婕旂ず
            map: [
                { position: 0, color_item: 1 },
                { position: 1, color_item: 2 },
                { position: 2, color_item: 2 },
                { position: 3, color_item: 1 },
                { position: 4, color_item: 2 },
                { position: 5, color_item: 4 },
                { position: 6, color_item: 9 },
                { position: 7, color_item: 9 },
                { position: 8, color_item: 3 },
            ],
            remove: [
                { remove_type: RoleLotteryEliminateType.Pair, remove: [0, 3], number: 1 },
                { remove_type: RoleLotteryEliminateType.Pair, remove: [1, 2], number: 1 },
                { remove_type: RoleLotteryEliminateType.Pair, remove: [6, 7], number: 1 },
            ],
        };

        this.roundDataList.push(data);
    }

    // 妯℃嫙鍏ㄥ绂忔暟鎹?
    public mockFamilyData(): void {
        this.roundDataList = [];

        let data: roleLotteryData = {
            round: 1,
            init_number: 9,
            number: 10,
            new_put: [0, 1, 2, 3, 4, 5, 6, 7, 8],
            main_pos: [4], // 涓棿鏍间綔涓哄垢杩愯壊婕旂ず
            map: [
                { position: 0, color_item: 1 },
                { position: 1, color_item: 2 },
                { position: 2, color_item: 3 },
                { position: 3, color_item: 4 },
                { position: 4, color_item: 5 },
                { position: 5, color_item: 6 },
                { position: 6, color_item: 7 },
                { position: 7, color_item: 8 },
                { position: 8, color_item: 9 },
            ],
            remove: [
                { remove_type: RoleLotteryEliminateType.Family, remove: [0, 1, 2, 3, 4, 5, 6, 7, 8], number: 1 },
                { remove_type: RoleLotteryEliminateType.Clear, remove: [], number: 5 },
            ],
        };

        this.roundDataList.push(data);
    }

    public buildGameEntryData(): GameActivityEntryData {
        return {
            activityId: this.activityId,
            visible: this.isOpen(),
            progress: 0, // 褰撳墠鏁伴噺
            max: 0, // 鏈€澶ф暟閲?
            rank: 0, // 鎺掑悕
            end_time: this.endTime, // 鐪熶汉pk缁撴潫鏃堕棿
            hint: this.getHintNumber(), // 绾㈢偣鏁伴噺
        };
    }

    // 获取宝箱状态
    public getBoxState(id: number): number {
        if (id <= this.lotteryTag) {
            return MatchPairsBoxState.Claimed;
        }

        const rewardConfig = this.rewardConfig.get(id);
        if (rewardConfig && rewardConfig.points <= this.lotteryScore) {
            return MatchPairsBoxState.Claimable;
        }

        return MatchPairsBoxState.Locked;
    }
}
