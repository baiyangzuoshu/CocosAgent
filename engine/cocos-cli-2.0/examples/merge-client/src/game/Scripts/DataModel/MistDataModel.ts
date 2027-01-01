import HttpManager from '../../FrameWork/manager/HttpManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { ServiceName, RedPointName, Items, HintType, NetRequestCode, SoundID } from '../Config/Constant';
import { ActivityType } from '../Config/UIName';
import { UIEventName, UIControllerName } from '../Config/UIEventName';
import { TBFogItem } from '../Config/JsonTypes';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import {
    type CollectionResponse,
    type CommonHintData,
    type EmptyRequest,
    type ErrorResponse,
    type FogCollectionReward,
    FogItemReward,
    type FogTaskResponse,
    type GameActivityEntryData,
    type mapData,
    type mistBroadResponse,
    type PieceJson,
} from '../Config/types';
import ActivityBaseModel from './ActivityBaseModel';
import NetConfig from '../Config/NetConfig';
import type RedPointManager from '../../FrameWork/manager/RedPointManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';

export interface MistQuickMergeResult {
    before: mapData[];
    after: mapData[];
    reveal: mapData[];
}

export type MistCollectionStep = {
    kind: 'point' | 'reward';
    id: number;
    season: number;
    viewId?: string;
};

export default class MistDataModel extends ActivityBaseModel {
    curItems: TBFogItem[] = [];
    collectionItems: FogItemReward[] = [];
    unownedCollectionItemIds: number[] = [];
    collectionReward: number[] = [];
    task_point = 0;
    task_reward: number[] = [];
    task_vip = 0;
    task_vip_reward: number[] = [];
    public taskAutoMergeOpen = false;
    private quickMergeSeason?: number;
    private quickMergeOpen = false;
    private quickMergeRules: mistBroadResponse['auto_merge_rules'];
    private quickMerge?: { level: number; remaining: number };
    private refreshHandbookAfterRequest = false;
    private collectionItemStateReady = false;
    private fogHandbookInfoRequesting = false;
    private localCollectedItemIds = new Set<number>();
    private collectionStateVersion = 0;
    private collectionViewId?: string;
    private checkRewardsOnInfo = false;
    private readonly attemptedSeries = new Set<number>();
    private readonly collectionQueue: MistCollectionStep[] = [];
    private collectionAnimation?: MistCollectionStep;
    private collectionRequest?: MistCollectionStep;
    private static rewardSequence = 0;
    private collectionPopup?: { event: string; finish: () => void };

    constructor(activityId: number = ActivityType.MistBoard) {
        super();
        this.activityId = activityId;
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
        this.addUIEventListener(UIEventName.UIGame_activityTimeOutShow, this.onActivityTimeOut, this);
        this.addUIEventListener(UIEventName.UIGame_setItems + Items.Shovel.toString(), this.onShovelChanged, this);
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).registerProvider(this.collectionRedPointName, () =>
            this.getCollectionRedPointCount(),
        );
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).registerProvider(this.taskRedPointName, () =>
            this.getTaskRedPointCount(),
        );
    }

    public get collectionRedPointName(): string {
        return this.activityId === ActivityType.MistBoard2 ? RedPointName.Mist2Collection : RedPointName.MistCollection;
    }

    public get taskRedPointName(): string {
        return this.activityId === ActivityType.MistBoard2 ? RedPointName.Mist2Task : RedPointName.MistTask;
    }

    public clear(): void {
        this.closeQuickMergeBoard();
        this.collectionViewId = undefined;
        this.resetCollectionRuntimeData();
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).unregisterProvider(this.collectionRedPointName);
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).unregisterProvider(this.taskRedPointName);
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
        this.removeUIEventListener(UIEventName.UIGame_activityTimeOutShow, this.onActivityTimeOut, this);
        this.removeUIEventListener(UIEventName.UIGame_setItems + Items.Shovel.toString(), this.onShovelChanged, this);
        super.clear();
    }

    private onShovelChanged(): void {
        this.broadcastGameEntry();
    }

    public get hasQuickMergeBoard(): boolean {
        return this.quickMergeSeason === this.season && this.quickMergeSeason !== undefined && this.isOpen();
    }

    public get quickMergeInfo(): { level: number; remaining: number } | undefined {
        return this.hasQuickMergeBoard ? this.quickMerge : undefined;
    }

    public closeQuickMergeBoard(): void {
        this.quickMergeSeason = undefined;
        this.quickMergeOpen = false;
        this.quickMergeRules = undefined;
        if (this.quickMerge) this.updateQuickMerge(0, 0);
    }

    public applyQuickMergeSnapshot(data: mistBroadResponse): void {
        if (!this.isOpen() || data['season'] !== this.season) {
            this.closeQuickMergeBoard();
            return;
        }
        this.quickMergeSeason = this.season;
        this.quickMergeOpen = data['auto_merge_open'] === 1;
        // 打开任务页时先用本期棋盘开关，任务信息回包后再更新。
        this.taskAutoMergeOpen = this.quickMergeOpen;
        this.quickMergeRules = data['auto_merge_rules'];
        this.task_point = data['task_point'] ?? 0;
        this.updateQuickMerge(data['auto_merge_level'] ?? 0, data['upgrade_need'] ?? 0);
    }

    public updateDigProgress(points: number): void {
        this.task_point = points;
        this.invalidateTaskRedPoint();
    }

    public applyQuickMergeOpen(level: number, points: number, remaining: number): void {
        if (!this.hasQuickMergeBoard || !this.quickMergeOpen || this.quickMerge) return;
        this.task_point = points;
        this.updateQuickMerge(level, remaining);
    }

    public applyQuickMergeProgress(level: number, remaining: number, upgraded: boolean): void {
        if (!this.hasQuickMergeBoard || !this.quickMergeOpen) return;
        const previous = this.quickMerge?.level ?? 0;
        if (level < previous) return;
        this.updateQuickMerge(level, remaining);
        if (upgraded && level > previous) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '合成器已升级~' });
        }
    }

    private updateQuickMerge(level: number, remaining: number): void {
        this.quickMerge = this.quickMergeOpen && level > 0 ? { level, remaining } : undefined;
        this.emitUI(UIEventName.UIMistGame_quickMergeChanged, this.activityId);
    }

    // 开通和升级推送只更新等级。点击时按最新等级查规则，不推算合成结果。
    public hasQuickMergePair(board: PieceJson[][]): boolean {
        const level = this.quickMerge?.level;
        const ids = this.quickMergeRules?.find(rule => rule['level'] === level)?.['item_ids'];
        if (!ids?.length) return false;

        const seen = new Set<number>();
        for (const row of board) {
            for (const cell of row) {
                if (!cell?.gitemid || !cell.item || cell.mask || cell.shade || !ids.includes(cell.item)) continue;
                if (seen.has(cell.item)) return true;
                seen.add(cell.item);
            }
        }
        return false;
    }

    public netQuickMerge(): Promise<MistQuickMergeResult> | undefined {
        if (!this.quickMergeInfo) return;
        return new Promise<MistQuickMergeResult>((resolve, reject) => {
            HttpManager.Instance.request<MistQuickMergeResult, EmptyRequest>(
                { msgId: NetRequestCode.fogboardautomerge, param: {} },
                resolve,
                reject,
            );
        });
    }

    protected clearRuntimeData(): void {
        this.closeQuickMergeBoard();
        this.taskAutoMergeOpen = false;
        this.resetCollectionRuntimeData();
        this.task_point = 0;
        this.task_reward = [];
        this.task_vip = 0;
        this.task_vip_reward = [];
        this.invalidateCollectionRedPoint();
        this.invalidateTaskRedPoint();
    }

    private resetCollectionRuntimeData(): void {
        this.collectionStateVersion++;
        this.refreshHandbookAfterRequest = false;
        this.collectionItems = [];
        this.collectionReward = [];
        this.unownedCollectionItemIds = [];
        this.collectionItemStateReady = false;
        this.fogHandbookInfoRequesting = false;
        this.localCollectedItemIds.clear();
        this.checkRewardsOnInfo = false;
        this.attemptedSeries.clear();
        this.collectionQueue.length = 0;
        this.collectionAnimation = undefined;
        this.collectionRequest = undefined;
        this.clearCollectionPopup();
        // 换期时图鉴可能还没关闭，同时取消旧牌的翻牌和点击占用。
        if (this.collectionViewId) this.emitUI(UIEventName.UIMistCollectionUICtrl_pointComplete);
    }

    private onActivityTimeOut(data?: { deadline: number; remaining: number }): void {
        if (
            !data ||
            Math.ceil(Number(data['remaining'] || 0)) > 0 ||
            Number(data['deadline'] || 0) !== Number(this.endTime || 0)
        ) {
            return;
        }

        const entryData = this.buildGameEntryData();
        entryData.visible = false;
        this.emitUI(UIEventName.UIActivity_gameEntryUpdate, entryData);
    }

    private onShowActivityStartUI(): void {
        this.emitUI(UIControllerName.UIController_UIGiftMist, { activityId: this.activityId });
    }

    onActivityEnd() {
        if (this.getAutoClaimRewardCount()) {
            this.emitUI(UIControllerName.UIController_UIMistResult, { activityId: this.activityId });
        }
    }

    public buildGameEntryData(): GameActivityEntryData {
        const visible = this.isOpen();
        const num = PlayerManager.getInstance().getItemNum(Items.Shovel);
        return {
            activityId: this.activityId,
            visible,
            progress: num,
            max: 0,
            rank: 0,
            end_time: this.endTime,
        };
    }

    public getHintNumber(): number {
        return PlayerManager.getInstance().getItemNum(Items.Shovel);
    }

    public getCommonHintData(): CommonHintData {
        return {
            type: HintType.Number,
            num: PlayerManager.getInstance().getItemNum(Items.Shovel),
            isJump: false,
        };
    }

    public hasStartPopup(): boolean {
        return this.isOpen();
    }

    public getTaskPoint() {
        return this.task_point;
    }

    public getTaskVip() {
        return this.task_vip;
    }

    public getTaskRewardState(id: number) {
        return this.task_reward.includes(id);
    }

    public getTaskVipRewardState(id: number) {
        return this.task_vip_reward.includes(id);
    }

    public getCollectionRewardState(id: number) {
        return this.collectionReward.some(rewardId => Number(rewardId) === Number(id));
    }

    public isCollectionItemStateReady(): boolean {
        return this.collectionItemStateReady;
    }

    public isUnownedCollectionItem(itemId: number): boolean {
        return this.unownedCollectionItemIds.includes(Number(itemId));
    }

    public consumeUnownedCollectionItem(itemId: number): boolean {
        const normalizedItemId = Number(itemId);
        const index = this.unownedCollectionItemIds.indexOf(normalizedItemId);
        if (index < 0) {
            return false;
        }

        this.unownedCollectionItemIds.splice(index, 1);
        this.localCollectedItemIds.add(normalizedItemId);
        this.tryAutoClaimFullCollectionReward();
        return true;
    }

    public getCollectionRedPointCount(): number {
        let count = this.collectionItems.filter(item => item.new === 0).length;
        ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbFogHandbook()
            .forEach(handbook => {
                if (
                    this.isSeriesItemRewardCollected(handbook.itemseries) &&
                    !this.getCollectionRewardState(handbook.id)
                ) {
                    count++;
                }
            });
        return count;
    }

    public getTaskRedPointCount(): number {
        let count = 0;
        ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbFogTaskReward()
            .forEach(reward => {
                if (this.task_point < reward.need) {
                    return;
                }
                if (!this.getTaskRewardState(reward.id)) {
                    count++;
                }
                if (this.task_vip === 1 && !this.getTaskVipRewardState(reward.id)) {
                    count++;
                }
            });
        return count;
    }

    private invalidateCollectionRedPoint(): void {
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(this.collectionRedPointName);
    }

    private invalidateTaskRedPoint(): void {
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(this.taskRedPointName);
    }

    private isSeriesItemRewardCollected(series: number): boolean {
        const items = this.getItemsBySeries(series);
        return (
            items.length > 0 &&
            items.every(item => {
                const collected = this.getItemById(item['id']);
                return !!collected && collected.new !== 0;
            })
        );
    }

    public getItemPercent() {
        const handbookSeries = new Set<number>();
        ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbFogHandbook()
            .forEach(handbook => {
                if (handbook.type !== 2) handbookSeries.add(Number(handbook.itemseries));
            });
        const itemIds = new Set(
            this.curItems.filter(item => handbookSeries.has(Number(item['series']))).map(item => Number(item['id'])),
        );
        const collectedIds = new Set(this.collectionItems.map(item => Number(item.id)));
        this.localCollectedItemIds.forEach(id => collectedIds.add(id));
        let index = 0;
        itemIds.forEach(id => {
            if (collectedIds.has(id)) index++;
        });
        return { index, max: itemIds.size };
    }

    public tryAutoClaimFullCollectionReward(): void {
        if (!this.collectionItemStateReady || this.getCollectionRewardState(10)) {
            return;
        }

        const { index, max } = this.getItemPercent();
        if (max <= 0 || index < max) {
            return;
        }

        const handbooks = Array.from(
            ServiceLocator.get<IJsonService>(ServiceName.Json).getTbFogHandbook().values(),
        ).filter(handbook => handbook.type !== 2);
        const allRewardsClaimed =
            handbooks.length > 0 &&
            handbooks.every(
                handbook =>
                    this.getCollectionRewardState(handbook.id) && this.isSeriesItemRewardCollected(handbook.itemseries),
            );
        if (!allRewardsClaimed) {
            return;
        }

        this.netFoghandbookReward(10);
    }

    public getItemById(id: number) {
        for (const d of this.collectionItems) {
            if (d.id === id) {
                return d;
            }
        }

        return null;
    }

    public getFogName(row: { name: string; name_1?: string }): string {
        return this.activityId === ActivityType.MistBoard2 && row.name_1 ? row.name_1 : row.name;
    }

    public getItemsBySeries(series: number) {
        const arr = [];
        for (const d of this.curItems) {
            if (d['series'] === series) {
                arr.push(d);
            }
        }

        return arr;
    }
    /** 使用登录成功回包中的迷雾配置刷新本地活动数据。 */
    public netGetTbConf(): void {
        const fogItems = NetConfig.getInstance().fogItemData;
        const localItems = ServiceLocator.get<IJsonService>(ServiceName.Json).getFogItemsData();
        this.curItems = [];
        for (const item of fogItems) {
            const d = new TBFogItem();
            d['id'] = item['id'];
            d.name_1 = localItems.get(item['id'])?.name_1 ?? '';
            d.name = this.getFogName({ name: item['name'], name_1: d.name_1 });
            d['series'] = item['series'];
            d['res'] = item['res'];
            d['desc'] = item['desc'];
            d['point'] = item['point'];

            this.curItems.push(d);
        }
        if (!this.collectionItemStateReady && !this.fogHandbookInfoRequesting) {
            this.netFoghandbookInfo();
        }
        this.invalidateCollectionRedPoint();
        this.emitUI(UIEventName.UIMistCollectionUICtrl_refreshUI);
    }

    public netFogboardTaskinfo() {
        const stateVersion = this.collectionStateVersion;
        HttpManager.Instance.request<FogTaskResponse, EmptyRequest>(
            {
                msgId: NetRequestCode.fogboardTaskinfo,
                param: {},
            },
            (res: FogTaskResponse) => {
                if (stateVersion === this.collectionStateVersion) this._onFogboardTaskinfoSuccess(res);
            },
            (err: ErrorResponse) => {
                if (stateVersion === this.collectionStateVersion) this._onFogboardTaskinfoFailed(err);
            },
        );
    }

    private _onFogboardTaskinfoSuccess(res: FogTaskResponse): void {
        this.taskAutoMergeOpen = res['auto_merge_open'] === 1;
        this.task_point = res['task_point'];
        this.task_reward = res['task_reward'] || [];
        this.task_vip = res['task_vip'];
        this.task_vip_reward = res['task_vip_reward'] || [];

        this.invalidateTaskRedPoint();
        this.emitUI(UIEventName.UIMistTaskUICtrl_refreshUI);
    }

    private _onFogboardTaskinfoFailed(err: ErrorResponse): void {
        console.error('_onFogboardTaskinfoFailed', err);
        this.onMistRequestFailed(err);
    }

    public netFogboardTaskreward(id: number, type: number) {
        const stateVersion = this.collectionStateVersion;
        HttpManager.Instance.request<FogTaskResponse, EmptyRequest>(
            {
                msgId: NetRequestCode.fogboardTaskreward,
                param: { 'id': id, 'type': type },
            },
            (res: FogTaskResponse) => {
                if (stateVersion === this.collectionStateVersion) this._onFogboardTaskrewardSuccess(id, type, res);
            },
            (err: ErrorResponse) => {
                if (stateVersion === this.collectionStateVersion) this._onFogboardTaskrewardFailed(id, type, err);
            },
        );
    }

    private _onFogboardTaskrewardSuccess(id: number, type: number, res: FogTaskResponse): void {
        this.task_point = res['task_point'];
        this.task_reward = res['task_reward'] || [];
        this.task_vip = res['task_vip'];
        this.task_vip_reward = res['task_vip_reward'] || [];
        this.emitUI(UIEventName.UIMistTaskUICtrl_rewardResult, { activityId: this.activityId, id, type, success: true });
        this.invalidateTaskRedPoint();
        this.emitUI(UIEventName.UIMistTaskUICtrl_refreshUI);
    }

    private _onFogboardTaskrewardFailed(id: number, type: number, err: ErrorResponse): void {
        this.emitUI(UIEventName.UIMistTaskUICtrl_rewardResult, { activityId: this.activityId, id, type, success: false });
        console.error('_onFogboardTaskrewardFailed', err);
        this.onMistRequestFailed(err);
    }

    public openCollection(viewId: string): void {
        this.collectionViewId = viewId;
        this.attemptedSeries.clear();
        this.checkRewardsOnInfo = true;
        this.netFoghandbookInfo();
    }

    public closeCollection(viewId: string): void {
        if (this.collectionViewId === viewId) this.collectionViewId = undefined;
        // 旧页可能晚于新页销毁，只释放自己播放的动画，领奖和全局弹窗继续。
        if (this.collectionAnimation?.viewId === viewId) {
            this.finishCollectionAnimation(this.collectionAnimation);
        }
    }

    public refreshMergedHandbook(): void {
        if (this.fogHandbookInfoRequesting) this.refreshHandbookAfterRequest = true;
        else this.netFoghandbookInfo(false, false);
    }

    public netFoghandbookInfo(resetCollectionState = false, refreshTasks = true): void {
        if (resetCollectionState) {
            this.resetCollectionRuntimeData();
            this.invalidateCollectionRedPoint();
            this.emitUI(UIEventName.UIMistCollectionUICtrl_refreshUI);
        }
        if (this.fogHandbookInfoRequesting) {
            return;
        }
        this.fogHandbookInfoRequesting = true;
        const stateVersion = this.collectionStateVersion;
        HttpManager.Instance.request<CollectionResponse, EmptyRequest>(
            {
                msgId: NetRequestCode.foghandbookInfo,
                param: {},
            },
            (res: CollectionResponse) => {
                if (stateVersion === this.collectionStateVersion) {
                    this._onFoghandbookInfoSuccess(res, refreshTasks);
                }
            },
            (err: ErrorResponse) => {
                if (stateVersion === this.collectionStateVersion) {
                    this._onFoghandbookInfoFailed(err);
                }
            },
        );
    }

    private _onFoghandbookInfoSuccess(res: CollectionResponse, refreshTasks = true): void {
        this.fogHandbookInfoRequesting = false;
        if (this.refreshHandbookAfterRequest) {
            this.refreshHandbookAfterRequest = false;
            this.netFoghandbookInfo(false, refreshTasks);
            return;
        }
        const checkRewards = this.checkRewardsOnInfo;
        this.checkRewardsOnInfo = false;
        if (refreshTasks) this.netFogboardTaskinfo();
        this.mergeCollectionSnapshot(res['collectionItems'] || res['items'] || [], res['reward'] || []);

        this.unownedCollectionItemIds = [];
        ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getFogItemsData()
            .forEach(item => {
                const itemId = Number(item.id || 0);
                if (
                    itemId > 0 &&
                    Number(item.series || 0) > 0 &&
                    !this.getItemById(itemId) &&
                    !this.localCollectedItemIds.has(itemId)
                ) {
                    this.unownedCollectionItemIds.push(itemId);
                }
            });
        this.collectionItemStateReady = true;

        this.tryAutoClaimFullCollectionReward();
        this.invalidateCollectionRedPoint();
        this.emitUI(UIEventName.UIMistCollectionUICtrl_refreshUI);
        if (checkRewards) this.tryAutoClaimSeriesRewards();
    }

    private _onFoghandbookInfoFailed(err: ErrorResponse): void {
        this.fogHandbookInfoRequesting = false;
        if (this.refreshHandbookAfterRequest) {
            this.refreshHandbookAfterRequest = false;
            this.refreshMergedHandbook();
            return;
        }
        this.checkRewardsOnInfo = false;
        console.error('_onFoghandbookInfoFailed', err);
        this.onMistRequestFailed(err);
    }

    private tryAutoClaimSeriesRewards(): void {
        const themes = Array.from(ServiceLocator.get<IJsonService>(ServiceName.Json).getTbFogHandbook().values());
        for (const theme of themes.sort((a, b) => a.id - b.id)) {
            if (theme.type !== 2 && !this.attemptedSeries.has(theme.id)) {
                this.netFoghandbookReward(theme.id);
            }
        }
    }

    private isCollectionPending(kind: MistCollectionStep['kind'], id: number): boolean {
        const matches = (step?: MistCollectionStep): boolean => step?.kind === kind && step.id === id;
        return (
            matches(this.collectionAnimation) || matches(this.collectionRequest) || this.collectionQueue.some(matches)
        );
    }

    public isCollectionPointRequesting(id: number): boolean {
        return this.isCollectionPending('point', id);
    }

    public netFoghandbookPoint(id: number): void {
        if (this.isCollectionPointRequesting(id) || this.getItemById(id)?.new !== 0) return;
        this.collectionQueue.push({ kind: 'point', id, season: this.season });
        this.processCollectionQueue();
    }

    private _onFoghandbookPointSuccess(id: number, res: FogCollectionReward): void {
        const handbook = res['handbook'];
        this.mergeCollectionSnapshot(handbook['items'] || [], handbook['reward'] || []);
        this.tryAutoClaimFullCollectionReward();
        if (res['show_items']) {
            this.emitUI(UIEventName.UIMistCollectionUICtrl_reward, {
                rewards: res['show_items'],
                itemId: id,
            });
        }
        this.invalidateCollectionRedPoint();
        this.emitUI(UIEventName.UIMistCollectionUICtrl_refreshUI);
        this.emitUI(UIEventName.UIMistCollectionUICtrl_pointComplete, id);
        this.tryAutoClaimSeriesRewards();
    }

    private _onFoghandbookPointFailed(id: number, err: ErrorResponse): void {
        console.error('_onFoghandbookPointFailed', err);
        this.onMistRequestFailed(err);
        this.emitUI(UIEventName.UIMistCollectionUICtrl_refreshUI);
        this.emitUI(UIEventName.UIMistCollectionUICtrl_pointComplete, id);
    }

    private canClaimCollectionReward(id: number): boolean {
        if (!this.collectionItemStateReady || this.getCollectionRewardState(id)) return false;
        if (id === 10) return true;
        const theme = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbFogHandbookData(id);
        return !!theme && theme.type !== 2 && this.isSeriesItemRewardCollected(theme.itemseries);
    }

    public netFoghandbookReward(id: number): void {
        if (!this.isOpen() || !this.canClaimCollectionReward(id) || this.isCollectionPending('reward', id)) return;
        // 本次打开自动尝试一次，失败后仍可手动领取。
        this.attemptedSeries.add(id);
        this.collectionQueue.push({ kind: 'reward', id, season: this.season });
        this.processCollectionQueue();
    }

    public get collectionRewardRequesting(): boolean {
        return !!(this.collectionAnimation || this.collectionRequest);
    }

    private processCollectionQueue(): void {
        if (this.collectionRewardRequesting || this.collectionPopup) return;
        while (this.collectionQueue.length > 0) {
            const step = this.collectionQueue.shift();
            if (!step) continue;
            const expired = step.season !== this.season || !this.isOpen();
            if (expired || (step.kind === 'point' && this.getItemById(step.id)?.new !== 0)) {
                if (step.kind === 'point') this.emitUI(UIEventName.UIMistCollectionUICtrl_pointComplete, step.id);
                continue;
            }
            if (step.kind === 'reward' && !this.canClaimCollectionReward(step.id)) continue;
            if (step.kind === 'reward' && step.id !== 10 && this.collectionViewId) {
                this.startCollectionAnimation(step);
            } else {
                this.sendCollectionRequest(step);
            }
            return;
        }
    }

    private startCollectionAnimation(step: MistCollectionStep): void {
        step.viewId = this.collectionViewId;
        this.collectionAnimation = step;
        this.emitUI(UIEventName.UIMistCollectionUICtrl_play, step);
    }

    public finishCollectionAnimation(step: MistCollectionStep): void {
        if (this.collectionAnimation !== step) return;
        this.collectionAnimation = undefined;
        if (
            step.kind === 'reward' &&
            step.season === this.season &&
            this.isOpen() &&
            this.canClaimCollectionReward(step.id)
        ) {
            this.sendCollectionRequest(step);
        } else {
            this.processCollectionQueue();
        }
    }

    private sendCollectionRequest(step: MistCollectionStep): void {
        const point = step.kind === 'point';
        this.collectionRequest = step;
        // 单项翻牌与请求并行，两个都完成才轮到下一项。主题奖先播完行内特效再发请求。
        if (point && this.collectionViewId) this.startCollectionAnimation(step);
        if (!point && step.id === 10) SoundManager.Instance.PlaySound(SoundID.reward);
        HttpManager.Instance.request<FogCollectionReward, EmptyRequest>(
            {
                msgId: point ? NetRequestCode.foghandbookPoint : NetRequestCode.foghandbookReward,
                param: { 'id': step.id },
            },
            (res: FogCollectionReward) => {
                if (this.collectionRequest !== step) return;
                try {
                    if (point) this._onFoghandbookPointSuccess(step.id, res);
                    else this._onFoghandbookRewardSuccess(step.id, res);
                } finally {
                    this.finishCollectionRequest(step);
                }
            },
            (err: ErrorResponse) => {
                if (this.collectionRequest !== step) return;
                try {
                    if (point) this._onFoghandbookPointFailed(step.id, err);
                    else this._onFoghandbookRewardFailed(err);
                } finally {
                    this.finishCollectionRequest(step);
                }
            },
        );
    }

    private finishCollectionRequest(step: MistCollectionStep): void {
        if (this.collectionRequest !== step) return;
        this.collectionRequest = undefined;
        this.processCollectionQueue();
    }

    private _onFoghandbookRewardSuccess(id: number, res: FogCollectionReward): void {
        const handbook = res['handbook'];
        this.mergeCollectionSnapshot(handbook['items'] || [], handbook['reward'] || []);
        if (!this.getCollectionRewardState(id)) {
            this.collectionReward.push(id);
        }
        this.invalidateCollectionRedPoint();
        this.emitUI(UIEventName.UIMistCollectionUICtrl_refreshUI, { collectionRewardId: id });
        const rewards = res['show_items'];
        if (rewards?.length) {
            const event = `${UIEventName.MistCollection_rewardFinished}:${++MistDataModel.rewardSequence}`;
            const finish = (): void => {
                if (this.collectionPopup?.event !== event) return;
                this.clearCollectionPopup();
                this.processCollectionQueue();
            };
            this.collectionPopup = { event, finish };
            this.addUIEventListener(event, finish, this);
            this.emitUI(UIControllerName.UIController_UICommonReward, {
                rewards,
                activityId: this.activityId,
                enterSound: SoundID.cardReveal,
                callback: event,
            });
        }
        if (id !== 10) this.tryAutoClaimFullCollectionReward();
    }

    private clearCollectionPopup(): void {
        if (!this.collectionPopup) return;
        const { event, finish } = this.collectionPopup;
        this.removeUIEventListener(event, finish, this);
        this.collectionPopup = undefined;
    }

    private mergeCollectionSnapshot(items: FogItemReward[], rewardIds: number[]): void {
        const existingItems = new Map(this.collectionItems.map(item => [Number(item.id), item]));
        for (const data of items) {
            const id = Number(data['id']);
            if (!id) continue;
            const existing = existingItems.get(id);
            const item = new FogItemReward();
            item.id = id;
            item.series = Number(data['series'] ?? existing?.series ?? 0);
            item.new = Math.max(Number(data['new'] ?? 0), existing?.new ?? 0);
            existingItems.set(id, item);
            this.localCollectedItemIds.delete(id);
        }
        this.collectionItems = Array.from(existingItems.values());
        const rewards = new Set(this.collectionReward.map(id => Number(id)));
        rewardIds.forEach(id => rewards.add(Number(id)));
        this.collectionReward = Array.from(rewards);
    }

    private _onFoghandbookRewardFailed(err: ErrorResponse): void {
        console.error('_onFoghandbookRewardFailed', err);
        this.onMistRequestFailed(err);
    }

    public netFogboardSeasonsettlement() {
        HttpManager.Instance.request<FogCollectionReward, EmptyRequest>(
            {
                msgId: NetRequestCode.fogboardSeasonsettlement,
                param: {},
            },
            this._onFogboardSeasonsettlementSuccess.bind(this),
            this._onFogboardSeasonsettlementFailed.bind(this),
        );
    }

    private _onFogboardSeasonsettlementSuccess(_res: FogCollectionReward): void {
        this.emitUI(UIControllerName.UIController_UIMistResult, { activityId: this.activityId });
        //服务器主动推送物品更新
        this.scheduleOnce(() => {
            this.emitUI(UIEventName.UIActivity_updateHint);
        }, 1.0);
    }

    private _onFogboardSeasonsettlementFailed(err: ErrorResponse): void {
        console.error('_onFogboardSeasonsettlementFailed', err);
        this.onMistRequestFailed(err);
    }

    private onMistRequestFailed(err: ErrorResponse): void {
        this.emitUI(UIEventName.UIMistGame_requestRefresh);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }
}
