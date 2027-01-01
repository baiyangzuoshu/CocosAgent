import HttpManager from '../../FrameWork/manager/HttpManager';
import {
    ServiceName,
    ActivityEndPopupTag,
    ActivityEndTag,
    ActivityPopupType,
    ActivityStartPopupTag,
    ActivityState,
    HintType,
    NetRequestCode,
} from '../Config/Constant';
import { ActivityType } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { TBActivity, TBGlobal } from '../Config/JsonTypes';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import {
    type activityGetResponse,
    type ActivityInfo,
    type activityItemData,
    type ActivityRewardInfo,
    type CommonHintData,
    type ErrorResponse,
    type GameActivityEntryData,
} from '../Config/types';
import type ActivityBaseModel from './ActivityBaseModel';
import { IDataModel } from '../../FrameWork/IDataModel';
import PlayerManager from '../Manager/PlayerManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import NetConfig from '../Config/NetConfig';
import ErrorMessage from '../ErrorMessage';

export default class ActivityDataModel extends IDataModel {
    private _activityDataMap: Map<number, activityItemData> = new Map();
    private _tbGlobal!: TBGlobal;
    private _tbActivity!: Map<number, TBActivity>;
    private _perViewSec: number = 24 * 60 * 60;
    private _endedActivityIds: number[] = [];
    private _openActivityIds: number[] = [];
    private _previewOpenActivityIds: number[] = [];
    private _isActivityGetLoading: boolean = false;
    private _overviewRequestVersion = 0;
    private _pendingActivityGet: boolean = false;
    private _isCleared: boolean = false;
    private _activityDataModelMap: Map<number, ActivityBaseModel> = new Map();
    /** 玩家运行态数据（maps/storeData/orderData/...） */
    public playerManager = PlayerManager.getInstance();
    constructor(activityModelEntries: ReadonlyArray<readonly [number, ActivityBaseModel]>) {
        super();

        for (const [activityType, model] of activityModelEntries) {
            this._activityDataModelMap.set(activityType, model);
        }

        UIManager.Instance?.setPopupGroupPriorityResolver(config => {
            if (config.activityType === undefined) {
                return undefined;
            }
            return this.getActivityData(config.activityType)?.popup_order;
        });

        this.addUIEventListener(UIEventName.UIActivity_checkShowEndFlowPopups, this.checkShowEndFlowPopups, this);
        this.addUIEventListener(UIEventName.UIMain_checkShowStartActivity, this.checkShowStartActivity, this);
        this.addUIEventListener(UIEventName.UIActivity_openActivity, this.openActivity, this);
        this.addUIEventListener(UIEventName.levelChanged, this.onLevelChanged, this);
        this.addUIEventListener(UIEventName.UIActivity_getActivityData, this.onGetActivityData, this);
        this.addUIEventListener(UIEventName.UIActivity_getTbConf, this.netGetTbConf, this);

        // 开启定时器
        const sch = cc.director.getScheduler();
        sch.enableForTarget(this);
        sch.schedule(this.onTick, this, 1, cc.macro.REPEAT_FOREVER, 0.5, false);
    }

    public clear() {
        this._isCleared = true;
        UIManager.Instance?.setPopupGroupPriorityResolver(undefined);
        this.removeUIEventListener(UIEventName.UIActivity_checkShowEndFlowPopups, this.checkShowEndFlowPopups, this);
        this.removeUIEventListener(UIEventName.UIMain_checkShowStartActivity, this.checkShowStartActivity, this);
        this.removeUIEventListener(UIEventName.UIActivity_openActivity, this.openActivity, this);
        this.removeUIEventListener(UIEventName.levelChanged, this.onLevelChanged, this);
        this.removeUIEventListener(UIEventName.UIActivity_getActivityData, this.onGetActivityData, this);
        this.removeUIEventListener(UIEventName.UIActivity_getTbConf, this.netGetTbConf, this);

        const sch = cc.director.getScheduler();
        sch.unschedule(this.onTick, this);

        this._activityDataMap.clear();
        this._activityDataModelMap.clear();
        super.clear();
    }

    private onLevelChanged(_data: { oldLevel: number; newLevel: number }): void {
        this.netActivityGet();
    }

    private onGetActivityData(): void {
        this.netActivityGet();
    }

    private onTick(): void {
        // 遍历活动数据 如果有活动结束则调用活动结束事件
        const activityDatas = Array.from(this._activityDataMap.values());
        const now = PlayerManager.getInstance().getCurrentServerTime();
        const gameEntryUpdateIds: number[] = [];
        for (const activityItemData of activityDatas) {
            if (activityItemData['state'] === ActivityState.NotStarted) {
                if (now >= activityItemData['start_time'] - this._perViewSec && now < activityItemData['start_time']) {
                    activityItemData['state'] = ActivityState.Preview;
                    this.emitUI(UIEventName.UIActivity_activityPreviewStart, { 'id': activityItemData['id'] });
                    this._previewOpenActivityIds.push(activityItemData['id']);
                }
            } else if (activityItemData['state'] === ActivityState.Preview) {
                if (now >= activityItemData['start_time'] && now < activityItemData['end_time']) {
                    activityItemData['state'] = ActivityState.InProgress;
                    this.ensureRuntimeDataForOpenActivity(activityItemData['id']);
                    gameEntryUpdateIds.push(activityItemData['id']);
                    this._openActivityIds.push(activityItemData['id']);
                }
            } else if (activityItemData['state'] === ActivityState.InProgress) {
                if (now >= activityItemData['end_time']) {
                    activityItemData['state'] = ActivityState.Ended;
                    this._endedActivityIds.push(activityItemData['id']);
                    gameEntryUpdateIds.push(activityItemData['id']);
                }
            }
        }

        // 地脉探宝的入口按本地活动时间切换，不等待新一轮活动列表回包。
        if (gameEntryUpdateIds.includes(ActivityType.MistBoard2)) {
            this.emitUI(UIEventName.UIMain_refreshActivity);
        }
        if (this._endedActivityIds.length > 0 || this._openActivityIds.length > 0) {
            this.netActivityGet();
        }

        if (this._previewOpenActivityIds.length > 0) {
            this._previewOpenActivityIds = [];

            // 没有打开或者结束的活动则刷新UI
            if (this._openActivityIds.length === 0 && this._endedActivityIds.length === 0) {
                this.emitUI(UIEventName.UIMain_refreshActivity);
                this.emitUI(UIEventName.UIMain_refreshCardBtn);
            }
        }

        this.broadcastGameEntries(gameEntryUpdateIds);
    }

    public getDataModel(type: number): ActivityBaseModel | undefined {
        return this._activityDataModelMap.get(type);
    }

    get activityDataMap(): Map<number, activityItemData> {
        return this._activityDataMap;
    }

    set activityDataMap(value: Map<number, activityItemData>) {
        this._activityDataMap = value;
        this.emitUI(UIEventName.UIMain_refreshActivity);
    }

    // 设置活动状态
    public setActivityState(id: number, state: number) {
        const activityItemData = this._activityDataMap.get(id);
        if (activityItemData) {
            activityItemData['state'] = state;
        }
    }

    public addActivity(activityItem: activityItemData, updateUI: boolean = true) {
        const activityItemData: activityItemData = {
            'id': activityItem['id'],
            'season': activityItem['season'],
            'start_time': activityItem['start_time'],
            'end_time': activityItem['end_time'],
            'group': activityItem['group'],
            'state': ActivityState.NotStarted,
        };
        const activityDataModel = this.getDataModel(activityItemData['id']);
        if (activityDataModel) {
            activityDataModel.initActivityData(activityItemData);
            activityItemData['state'] = activityDataModel.getActivityState(this._perViewSec);
        }
        this._activityDataMap.set(activityItemData['id'], activityItemData);

        if (updateUI) {
            this.emitUI(UIEventName.UIMain_refreshActivity);
        }
    }

    // 删除一个活动
    public removeActivity(type: number, updateUI: boolean = true) {
        const activityDataModel = this.getDataModel(type);
        if (activityDataModel) {
            activityDataModel.startTime = 0;
            activityDataModel.endTime = 0;
        }

        this._activityDataMap.delete(type);

        if (updateUI) {
            this.emitUI(UIEventName.UIMain_refreshActivity);
        }
    }

    public addActivityInfo(activityInfo: ActivityInfo) {
        const info: ActivityInfo = {
            id: activityInfo['id'],
            season: activityInfo['season'] ?? 0,
            season_begin: activityInfo['season_begin'] ?? ActivityStartPopupTag.Show,
            season_end: activityInfo['season_end'] ?? ActivityEndPopupTag.Show,
            end_tag: activityInfo['end_tag'] ?? 0,
            reward_info: [],
        };

        const rewards = activityInfo['reward_info'];
        if (rewards) {
            for (const reward of rewards) {
                const rewardInfo: ActivityRewardInfo = {
                    type: reward['type'],
                    show: [],
                    values: [],
                };

                const items = reward['show'];
                if (items) {
                    for (const item of items) {
                        rewardInfo.show.push({
                            id: item['id'],
                            num: item['num'],
                        });
                    }
                }

                const values = reward['values'];
                if (values) {
                    for (const value of values) {
                        rewardInfo.values.push(value);
                    }
                }
                info.reward_info.push(rewardInfo);
            }
        }

        const activityDataModel = this.getDataModel(info.id);
        if (activityDataModel) {
            activityDataModel.initActivityInfo(info);
        }
    }

    public get overviewRequestVersion(): number {
        return this._overviewRequestVersion;
    }

    public netActivityGet() {
        if (this._isActivityGetLoading) {
            this._pendingActivityGet = true;
            return;
        }

        this._isActivityGetLoading = true;
        this._overviewRequestVersion++;
        HttpManager.Instance.request<activityGetResponse, {}>(
            {
                msgId: NetRequestCode.activityGet,
                param: {},
            },
            this._onActivityGetSuccess.bind(this),
            this._onActivityGetFailed.bind(this),
        );
    }

    private async _onActivityGetSuccess(res: activityGetResponse): Promise<void> {
        try {
            //console.log('[Activity] activityGet 服务器返回数据:', JSON.stringify(res));
            this.reportActivityGetLevelMismatch(res);
            const oldActivityIds = Array.from(this._activityDataMap.keys());
            this._activityDataMap.clear();

            // 先处理数据 这个协议服务器不会清理end_tag数据 需要客户端手动处理
            const itemDataMap: Map<number, activityItemData> = new Map();
            const infoMap: Map<number, ActivityInfo> = new Map();
            const showList = res['show'] ?? [];
            const infoList = res['activity_info'] ?? [];

            for (const itemData of showList) {
                itemDataMap.set(itemData['id'], itemData);
            }

            for (const id of oldActivityIds) {
                if (!itemDataMap.has(id)) {
                    this.removeActivity(id, false);
                }
            }

            for (const info of infoList) {
                const itemData = itemDataMap.get(info['id']);

                if (itemData && itemData['season'] !== info['season']) {
                    info['end_tag'] = ActivityEndTag.None;
                }

                infoMap.set(info['id'], info);
            }

            infoMap.forEach(info => {
                this.addActivityInfo(info);
            });

            itemDataMap.forEach(itemData => {
                this.addActivity(itemData, false);
            });

            if (this.isActivityOpen(ActivityType.Season)) {
                try {
                    await ServiceLocator.get<IJsonService>(ServiceName.Json).loadSeasonJson();
                } catch (error) {
                    if (!this._isCleared) {
                        console.error('[ActivityDataModel] season entry config load failed:', error);
                    }
                }
                if (this._isCleared) {
                    return;
                }
            }

            this.preloadRuntimeDataForOpenActivities();
            await this.prepareEndFlowPopups();
            if (this._isCleared) {
                return;
            }

            const newActivityIds = Array.from(this._activityDataMap.keys());
            const updateActivityIds = oldActivityIds.concat(newActivityIds);
            UIManager.Instance.batchPopups(() => {
                if (this._endedActivityIds.length > 0) {
                    for (const id of this._endedActivityIds) {
                        this.emitUI(UIEventName.UIActivity_activityEnd + id.toString());
                    }
                    updateActivityIds.push(...this._endedActivityIds);
                    this._endedActivityIds = [];
                }
                this.checkShowEndFlowPopups();
                this.checkShowStartActivity();
            });

            if (this._openActivityIds.length > 0) {
                this._openActivityIds = [];
                this.emitUI(UIEventName.UIMain_checkShowStartActivity);
            }

            //
            this.emitUI(UIEventName.UIActivity_activityEnd + ActivityType.MistBoard.toString());
            this.emitUI(UIEventName.UIActivity_activityEnd + ActivityType.MistBoard2.toString());
            this.emitUI(UIEventName.UIActivity_activityEnd + ActivityType.Season.toString());
            //
            this.emitUI(UIEventName.UIMain_refreshActivity);
            this.emitUI(UIEventName.UIMain_refreshCardBtn);
            this.broadcastGameEntries(updateActivityIds);
        } finally {
            this._isActivityGetLoading = false;
            if (!this._isCleared) {
                this.requestPendingActivityGet();
            }
        }
    }

    private reportActivityGetLevelMismatch(res: activityGetResponse): void {
        try {
            const receivedAt = Date.now();
            const playerLevel = this.playerManager.level;
            const mismatchedActivities: { 'id': number; 'name': string; 'required_level': number }[] = [];
            for (const item of res['show'] ?? []) {
                const config = this.getActivityData(item['id']);
                if (config && playerLevel < config.level) {
                    mismatchedActivities.push({
                        'id': config.id,
                        'name': config.name,
                        'required_level': config.level,
                    });
                }
            }

            if (mismatchedActivities.length === 0) {
                return;
            }

            ErrorMessage.reportActivityGetLevelMismatch({
                'response': JSON.stringify(res),
                'received_at_ms': receivedAt,
                'server_time_seconds': this.playerManager.getServerTime(),
                'player_level': playerLevel,
                'mismatched_activities': JSON.stringify(mismatchedActivities),
            });
        } catch {
            // 诊断失败不能中断原有活动数据处理。
        }
    }

    private preloadRuntimeDataForOpenActivities(): void {
        this._activityDataMap.forEach(activityItemData => {
            this.ensureRuntimeDataForOpenActivity(activityItemData['id']);
        });
    }

    private async prepareEndFlowPopups(): Promise<void> {
        const preparations: Promise<void>[] = [];

        for (const activityItemData of this.getActivityDatas()) {
            const activityId = activityItemData['id'];
            const model = this.getDataModel(activityId);

            if (!model || !this.isActivityEndPopupEnabled(activityId)) {
                continue;
            }

            preparations.push(
                model.prepareEndPopup().catch(error => {
                    console.error('[ActivityDataModel] prepare end popup failed:', activityId, error);
                }),
            );
        }

        await Promise.all(preparations);
    }

    private ensureRuntimeDataForOpenActivity(activityId: number): void {
        const model = this.getDataModel(activityId);
        if (!model) {
            return;
        }

        if (!model.isOpen()) {
            return;
        }

        if (!model.needPreloadRuntimeData()) {
            return;
        }

        model.ensureRuntimeData();
    }

    private broadcastGameEntries(activityIds: number[]): void {
        if (!activityIds || activityIds.length <= 0) {
            return;
        }

        const idSet = new Set<number>(activityIds);
        idSet.forEach(activityId => {
            const model = this.getDataModel(activityId);
            if (model) {
                model.broadcastGameEntry();
            }
        });
    }

    private _onActivityGetFailed(err: ErrorResponse) {
        this._isActivityGetLoading = false;
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
        this.requestPendingActivityGet();
    }

    private requestPendingActivityGet(): void {
        if (!this._pendingActivityGet) {
            return;
        }

        this._pendingActivityGet = false;
        this.netActivityGet();
    }

    public get tbGlobal(): TBGlobal {
        if (!this._tbGlobal) {
            const tbGlobal = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData();
            if (tbGlobal) {
                this._tbGlobal = tbGlobal;
            }
        }
        return this._tbGlobal;
    }

    public get tbActivity(): Map<number, TBActivity> {
        if (!this._tbActivity) {
            this._tbActivity = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbActivity();
        }
        return this._tbActivity;
    }

    public getActivityData(id: number): TBActivity | undefined {
        return this.tbActivity.get(id);
    }

    public getEntryIconOffset(id: number): cc.Vec2 {
        const values = this.getActivityData(id)?.offset?.split(',');
        if (values?.length !== 2 || values.some(value => !value.trim())) {
            return cc.v2(0, 0);
        }
        const [x, y] = values.map(Number);
        return Number.isFinite(x) && Number.isFinite(y) ? cc.v2(x, y) : cc.v2(0, 0);
    }

    // 是否时预览活动
    public isPreviewActivity(type: number): boolean {
        const activityData = this.getActivityData(type);
        if (!activityData) {
            return false;
        }

        if (activityData.preview === 1) {
            return true;
        }

        return false;
    }

    // 是否再预览期间
    public isPreviewPeriod(type: number, now?: number): boolean {
        if (!this.isPreviewActivity(type)) {
            return false;
        }

        const model = this.getDataModel(type);
        if (!model) {
            return false;
        }

        return model.isPreview(this._perViewSec, now);
    }

    // 获取活动图标是否显示
    public isActivityIconVisible(type: number, location: number, now?: number): boolean {
        const activityData = this.getActivityData(type);
        if (!activityData) {
            return false;
        }

        if (activityData.location !== location) {
            return false;
        }

        const model = this.getDataModel(type);
        if (!model) {
            return false;
        }

        if (!model.isOpen(now)) {
            // 预览
            if (this.isPreviewPeriod(type, now)) {
                return true;
            }

            return false;
        }

        return true;
    }

    public getVisibleActivities(location: number, now?: number): activityItemData[] {
        const result = Array.from(this._activityDataMap.values()).filter(activityItemData => {
            return this.isActivityIconVisible(activityItemData['id'], location, now);
        });

        // 按照id排序
        result.sort((a, b) => a['id'] - b['id']);

        return result;
    }

    public openActivity(entry: number | { activityId: number; digBoardId: string }): void {
        const type = typeof entry === 'number' ? entry : entry.activityId;
        this.emitUI(UIEventName.MainTaskGuide_Cancel);
        switch (type) {
            case ActivityType.BakingContest:
                if (this.isActivityOpen(type)) {
                    this.emitUI(UIEventName.BakingContest_openRequested);
                }
                break;
            case ActivityType.CoinRace:
                if (this.isPreviewPeriod(type)) {
                    this.emitUI(UIControllerName.UIController_UICoinRacePreview);
                } else {
                    this.emitUI(UIEventName.UICoinRaceMain_openUI);
                }
                break;
            case ActivityType.MatchPairs:
                this.emitUI(UIControllerName.UIController_UIMatchPairsMain);
                break;
            case ActivityType.TreasureDrift:
                if (this.isActivityOpen(type)) this.emitUI(UIControllerName.UIController_UITreasureDrift);
                break;
            case ActivityType.MistPack:
                if (this.isActivityOpen(type)) {
                    this.emitUI(UIControllerName.UIController_UIMistPack, typeof entry === 'number' ? undefined : entry.digBoardId);
                }
                break;
            case ActivityType.StepPeak:
                if (this.isActivityOpen(type)) this.emitUI(UIControllerName.UIController_UIGiftStep);
                break;
            case ActivityType.RealPersonPk:
                if (this.isPreviewPeriod(type)) {
                    this.emitUI(UIControllerName.UIController_UIRealPersonPkPreview);
                } else {
                    this.emitUI(UIEventName.UIRealPersonPkMain_openUI);
                }
                break;
            case ActivityType.GiftBubble:
                this.emitUI(UIControllerName.UIController_UIGiftBubble);
                break;
            case ActivityType.GiftGet1:
            case ActivityType.GiftGet2:
            case ActivityType.GiftGet3:
                this.emitUI(UIControllerName.UIController_UIGiftGet, { giftId: type });
                break;
            case ActivityType.GiftLevel:
                this.emitUI(UIControllerName.UIController_UIGiftLevel, { giftId: type });
                break;
            case ActivityType.GiftLevelPro1:
            case ActivityType.GiftLevelPro2:
            case ActivityType.GiftLevelPro3:
                this.emitUI(UIControllerName.UIController_UIGiftLevelPro, { giftId: type });
                break;
            case ActivityType.GiftPowerPro12:
            case ActivityType.GiftPowerPro13:
            case ActivityType.GiftPowerPro14:
            case ActivityType.GiftPowerPro15:
            case ActivityType.GiftPowerPro16:
            case ActivityType.GiftPowerPro17:
            case ActivityType.GiftPowerPro18:
            case ActivityType.GiftPowerPro19:
                this.emitUI(UIControllerName.UIController_UIGiftPowerPro, { giftId: type });
                break;
            case ActivityType.MistBoard:
                if (!this.isPreviewPeriod(type)) {
                    this.emitUI(UIControllerName.UIController_uiGameMist);
                }
                break;
            case ActivityType.MistBoard2:
                if (this.isActivityOpen(type)) {
                    this.emitUI(UIControllerName.UIController_uiGameMist2);
                }
                break;
            case ActivityType.Season:
                this.emitUI(UIControllerName.UIController_UISeasonMain);

                break;
            case ActivityType.CardCollect:
                this.emitUI(UIEventName.UICardCollect_openUI);
                break;
            default:
                break;
        }
    }

    // 获取活动剩余时间
    public getActivityRemainSeconds(id: number, now?: number): number {
        const activityDataModel = this._activityDataModelMap.get(id);
        if (!activityDataModel) {
            return 0;
        }
        return activityDataModel.getEndRemainSeconds(now);
    }

    public getActivityStartRemainText(id: number, now?: number): string {
        const activityDataModel = this._activityDataModelMap.get(id);
        if (!activityDataModel) {
            return '';
        }
        return activityDataModel.getStartRemainText(now);
    }

    // 获取活动剩余时间格式化
    public getActivityEndRemainText(id: number, now?: number): string {
        const activityDataModel = this._activityDataModelMap.get(id);
        if (!activityDataModel) {
            return '';
        }
        return activityDataModel.getEndRemainText(now);
    }

    // 活动是否开启
    public isActivityOpen(id: number, now?: number): boolean {
        const activityDataModel = this._activityDataModelMap.get(id);
        if (!activityDataModel) {
            return false;
        }
        return activityDataModel.isOpen(now);
    }

    public getCommonHintData(id: number, now?: number): CommonHintData {
        const data: CommonHintData = {
            type: HintType.Sprite,
            num: 0,
            isJump: true,
        };

        const activityDataModel = this._activityDataModelMap.get(id);
        if (!activityDataModel) {
            return data;
        }

        if (!activityDataModel.isOpen(now)) {
            return data;
        }

        return activityDataModel.getCommonHintData();
    }

    public getHintNumber(id: number, now?: number): number {
        const activityDataModel = this._activityDataModelMap.get(id);
        if (!activityDataModel) {
            return 0;
        }

        if (!activityDataModel.isOpen(now)) {
            return 0;
        }

        return activityDataModel.getHintNumber();
    }

    // 检测显示领取奖励界面
    public checkShowEndFlowPopups() {
        const activityDatas = this.getActivityDatas();
        for (const activityItemData of activityDatas) {
            const model = this.getDataModel(activityItemData['id']);
            if (!model) {
                continue;
            }

            if (!this.isActivityEndPopupEnabled(activityItemData['id'])) {
                continue;
            }

            model.checkShowEndPopups();
        }
    }

    // 检测显示活动开始界面
    public checkShowStartActivity() {
        const activityDatas = this.getActivityDatas();
        for (const activityItemData of activityDatas) {
            const model = this.getDataModel(activityItemData['id']);
            if (!model) {
                continue;
            }

            model.checkShowStartPopup(() => this.isActivityStartPopupEnabled(activityItemData['id']));
        }
    }

    private getActivityDatas(): activityItemData[] {
        return Array.from(this._activityDataMap.values());
    }

    private isActivityStartPopupEnabled(id: number): boolean {
        const activityData = this.getActivityData(id);
        if (!activityData) {
            return false;
        }
        return activityData.popup === ActivityPopupType.Start || activityData.popup === ActivityPopupType.StartEnd;
    }

    private isActivityEndPopupEnabled(id: number): boolean {
        const activityData = this.getActivityData(id);
        if (!activityData) {
            return false;
        }
        return activityData.popup === ActivityPopupType.StartEnd;
    }

    public getActivityDataMap(id?: number) {
        if (id) {
            return this._activityDataMap.get(id);
        } else {
            return this._activityDataMap;
        }
    }

    // 获取入口数据
    public getEntryData(activityType: number): GameActivityEntryData | undefined {
        const model = this.getDataModel(activityType);
        if (!model) {
            return undefined;
        }
        return model.buildGameEntryData();
    }

    /** 兼容旧任务刷新事件；配置已由登录成功回包写入 NetConfig。 */
    public netGetTbConf(): void {
        if (!NetConfig.getInstance().isReady()) {
            return;
        }

        this.emitUI(UIEventName.UIActivity_getTbConfSuccess);
    }

    public isTbConfReady(): boolean {
        return NetConfig.getInstance().isReady();
    }
}
