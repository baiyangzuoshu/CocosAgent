import HttpManager from '../../FrameWork/manager/HttpManager';
import { Items, ServiceName, NetRequestCode } from '../Config/Constant';
import { ActivityType, UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import {
    type SeasonResponse,
    type EmptyRequest,
    type ErrorResponse,
    type GameActivityEntryData,
    type ActivityRewardInfo,
    SeasonTask,
} from '../Config/types';
import ActivityBaseModel from './ActivityBaseModel';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { Item } from '../Config/JsonTypes';

export type SeasonSettlementKey = number | ActivityRewardInfo | undefined;
type SeasonSettlementRequest = { 'season_id'?: number };

export interface SeasonRewardClaimed {
    id: number;
    type: number;
    requestId: number;
    rewards?: Item[];
}

export default class SeasonDataModel extends ActivityBaseModel {
    vip = 0;
    reward: number[] = [];
    vip_reward: number[] = [];
    task: SeasonTask[] = [];
    point = 0;
    infinite = 0; //宝箱领取次数
    private rewardRequestId = 0;
    private pendingBoxClaim?: { activityKey: string; requestId: number };
    private seasonBack?: { key: SeasonSettlementKey; settleOnClose: boolean };
    private readonly settlementRequests = new Map<SeasonSettlementKey, SeasonSettlementRequest>();
    private seasonInfoRequestId = 0;
    private seasonInfoLoadingActivityKey = '';
    private taskSnapshotActivityKey = '';
    private seasonInfoRefreshPending = false;
    public tagDirty = false;
    constructor() {
        super();

        this.activityId = ActivityType.Season;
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
        this.addUIEventListener(UIEventName.Net_DailyRefresh, this.onDailyRefresh, this);
        this.addUIEventListener(UIEventName.UIView_Closed, this.onViewClosed, this);
    }

    public clear(): void {
        this.pendingBoxClaim = undefined;
        this.seasonBack = undefined;
        this.settlementRequests.clear();
        this.seasonInfoRequestId++;
        this.seasonInfoLoadingActivityKey = '';
        this.seasonInfoRefreshPending = false;
        super.clear();
    }

    private onDailyRefresh(): void {
        this.tagDirty = true;
    }

    public refreshIfDirty(): void {
        if (!this.tagDirty) return;
        if (!this.isOpen()) return;
        this.tagDirty = false;
        this.refreshSeasonInfo();
    }

    public refreshSeasonInfo(): void {
        const activityKey = this.getSeasonInfoActivityKey();
        if (this.seasonInfoLoadingActivityKey === activityKey) {
            this.seasonInfoRefreshPending = true;
            return;
        }

        this.seasonInfoRefreshPending = false;
        this.netSeasonpassinfo();
    }

    private refreshPendingSeasonInfo(): void {
        if (!this.seasonInfoRefreshPending || this.seasonInfoLoadingActivityKey !== '') {
            return;
        }

        this.seasonInfoRefreshPending = false;
        this.netSeasonpassinfo();
    }

    private onShowActivityStartUI(): void {
        this.emitUI(UIControllerName.UIController_UIGiftSeason);
    }

    public needPreloadRuntimeData(): boolean {
        return true;
    }

    public ensureRuntimeData(): void {
        const activityKey = this.getSeasonInfoActivityKey();
        if (this.seasonInfoLoadingActivityKey === activityKey || this.taskSnapshotActivityKey === activityKey) {
            return;
        }

        this.netSeasonpassinfo();
    }

    public getSeasonInfoActivityKey(): string {
        return `${this.getActivityUniqueId()}_${this.startTime}`;
    }

    public getHintNumber(): number {
        const ret = this.buildGameEntryData();
        return ret.progress;
    }

    hasStartPopup() {
        return true;
    }

    onActivityEnd(): void {
        const key = this.getSettlementKey();
        if (!key || this.seasonBack?.key === key || this.settlementRequests.has(key)) return;
        this.emitUI(UIControllerName.UIController_UISeasonResult);
    }

    getTaskVipRewardState(id: number) {
        return this.vip_reward.includes(id);
    }

    getTaskRewardState(id: number) {
        return this.reward.includes(id);
    }

    getPoint() {
        return this.point;
    }

    public getSeasonRewardUnlockPoint(id: number): number {
        return ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbSeasonReward()
            .reduce((total, reward) => {
                return reward.id <= id ? total + reward.point : total;
            }, 0);
    }

    public getSeasonPointProgress(point = this.point): { level: number; current: number; need: number } {
        const totalPoint = Math.max(0, point);
        let spent = 0;
        let level = 1;
        let reward = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonRewardById(level);
        while (reward) {
            if (totalPoint < spent + reward.point) {
                return { level: Math.max(1, level), current: totalPoint - spent, need: reward.point };
            }
            spent += reward.point;
            reward = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonRewardById(++level);
        }

        const lastReward = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonRewardById(level - 1);
        if (!lastReward || lastReward.point <= 0) {
            return { level: 1, current: 0, need: 0 };
        }

        const extra = totalPoint - spent;
        return {
            level: level - 1 + Math.floor(extra / lastReward.point),
            current: extra % lastReward.point,
            need: lastReward.point,
        };
    }

    getVip() {
        return this.vip;
    }

    getTask() {
        return this.task;
    }

    getInfinite() {
        return this.infinite;
    }

    getTaskRewards() {
        const arr = [];
        for (const d of this.task) {
            if (d.status === 1) {
                arr.push(d);
            }
        }

        return arr;
    }
    //
    public buildGameEntryData(): GameActivityEntryData {
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const normalRewards = json.getTbSeasonRewardByType(1);
        const unclaimedRewards = normalRewards.filter(
            reward =>
                (reward.rewards.length > 0 && !this.reward.includes(reward.id)) ||
                (this.vip > 0 && reward.rewards_vip.length > 0 && !this.vip_reward.includes(reward.id)),
        );
        let hasReward = unclaimedRewards.some(reward => this.point >= this.getSeasonRewardUnlockPoint(reward.id));
        const boxes = this.vip >= 2 && normalRewards.length > 0 ? json.getTbSeasonRewardByType(0) : [];
        if (!hasReward && boxes.length > 0) {
            boxes.sort((a, b) => a.id - b.id);
            const claimed = Math.max(0, this.infinite);
            const nextBox = boxes[claimed % boxes.length];
            const cyclePoint = boxes.reduce((total, box) => total + box.point, 0);
            const unlockPoint =
                this.getSeasonRewardUnlockPoint(nextBox.id) + Math.floor(claimed / boxes.length) * cyclePoint;
            hasReward = this.point >= unlockPoint;
        }
        if (!hasReward) {
            const canUsePoints = unclaimedRewards.length > 0 || boxes.length > 0;
            hasReward = this.task.some(task => {
                if (task.status !== 1) return false;
                const config = json.getTbSeasonTaskById(task.task_id);
                if (!config) return false;
                return config.reward.some(
                    item => item.id > 0 && item.num > 0 && (canUsePoints || item.id !== Items.SeasonPoint),
                );
            });
        }
        return {
            activityId: this.activityId,
            visible: this.isOpen(),
            progress: hasReward ? 1 : 0,
            max: 1,
            rank: 1,
            end_time: this.endTime,
        };
    }
    //
    public netSeasonpassinfo() {
        this.seasonInfoRefreshPending = false;
        this.tagDirty = false;
        const requestId = ++this.seasonInfoRequestId;
        const activityKey = this.getSeasonInfoActivityKey();
        this.seasonInfoLoadingActivityKey = activityKey;
        const before = { activityKey, point: this.point, infinite: this.infinite };
        HttpManager.Instance.request<SeasonResponse, EmptyRequest>(
            {
                msgId: NetRequestCode.Seasonpassinfo,
                param: {},
            },
            this._onSeasonpassinfoSuccess.bind(this, requestId, before),
            this._onSeasonpassinfoFailed.bind(this, requestId, activityKey),
        );
        return requestId;
    }

    private _onSeasonpassinfoSuccess(
        requestId: number,
        before: { activityKey: string; point: number; infinite: number },
        res: SeasonResponse,
    ): void {
        if (requestId !== this.seasonInfoRequestId) return;
        const { activityKey } = before;
        if (activityKey !== this.getSeasonInfoActivityKey()) {
            if (activityKey === this.seasonInfoLoadingActivityKey) {
                this.seasonInfoLoadingActivityKey = '';
            }
            this.refreshPendingSeasonInfo();
            return;
        }

        this.seasonInfoLoadingActivityKey = '';
        const previousTasks = this.taskSnapshotActivityKey === activityKey ? this.task : [];
        this.taskSnapshotActivityKey = activityKey;
        this.vip = res['vip'];
        // 跨日刷新可能晚于任务或宝箱回包，只保护本次刷新在途期间已确认的增长。
        this.point = this.point > before.point ? Math.max(this.point, res['point']) : res['point'];
        this.infinite = this.infinite > before.infinite ? Math.max(this.infinite, res['infinite']) : res['infinite'];
        this.reward = [];
        for (const d of res['reward']) {
            this.reward.push(d);
        }

        this.vip_reward = [];
        for (const d of res['vip_reward']) {
            this.vip_reward.push(d);
        }

        this.task = [];
        for (const d of res['task']) {
            const item = new SeasonTask();
            item.task_id = d['task_id'];
            item.count = d['count'];
            item.status = d['status'];
            item.show_need = d['show_need'];
            item.cate = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonTaskById(item.task_id)?.cate || 1;
            for (const k of d['show_reward']) {
                item.show_reward.push({
                    id: k['id'],
                    num: k['num'],
                });
            }

            this.task.push(item);
        }

        const hasNewlyCompletedTask = this.task.some(task => {
            const previous = previousTasks.find(item => item.task_id === task.task_id);
            if (!previous || task.status !== 1) return false;
            if (previous.status !== 1) return true;
            // 可重复合并任务在未领取期间跨过下一份门槛，也算一次新达成。
            const need =
                task.show_need ||
                ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonTaskById(task.task_id)?.need;
            return (
                task.cate === 3 &&
                typeof need === 'number' &&
                need > 0 &&
                Math.floor(task.count / need) > Math.floor(previous.count / need)
            );
        });
        if (hasNewlyCompletedTask) this.emitUI(UIEventName.UISeasonTask_Completed);
        this.emitUI(UIEventName.refreshUI);
        this.emitUI(UIEventName.UIActivity_gameEntryUpdate, this.buildGameEntryData());
        this.emitUI(UIEventName.UISeasonVip_SeasonInfoUpdated, { requestId });
        this.refreshPendingSeasonInfo();
    }

    private _onSeasonpassinfoFailed(requestId: number, activityKey: string, err: ErrorResponse): void {
        if (requestId !== this.seasonInfoRequestId) return;
        this.tagDirty = true;
        if (activityKey !== this.getSeasonInfoActivityKey()) {
            if (activityKey === this.seasonInfoLoadingActivityKey) {
                this.seasonInfoLoadingActivityKey = '';
            }
            this.refreshPendingSeasonInfo();
            return;
        }

        this.seasonInfoLoadingActivityKey = '';
        console.error('_onSeasonpassinfoFailed', err);
        this.emitUI(UIEventName.UISeasonVip_SeasonInfoFailed, { requestId });
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
        this.refreshPendingSeasonInfo();
    }

    public netSeasonpassreward(id: number, type: number): number | undefined {
        const activityKey = this.getSeasonInfoActivityKey();
        const isBox = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonRewardById(id)?.type === 0;
        if (isBox && this.pendingBoxClaim?.activityKey === activityKey) return;

        const requestId = ++this.rewardRequestId;
        const infinite = this.infinite;
        if (isBox) this.pendingBoxClaim = { activityKey, requestId };
        const finish = (): boolean => {
            if (isBox) {
                if (this.pendingBoxClaim?.requestId !== requestId) return false;
                this.pendingBoxClaim = undefined;
            }
            return activityKey === this.getSeasonInfoActivityKey();
        };
        HttpManager.Instance.request<SeasonResponse, EmptyRequest>(
            {
                msgId: NetRequestCode.Seasonpassreward,
                param: { 'id': id, 'type': type },
            },
            (res: SeasonResponse) => {
                if (!finish()) return;
                const claimed: SeasonRewardClaimed = { id, type, requestId };
                if (isBox && res['infinite'] === infinite + 1) {
                    claimed.rewards = res['show_items']?.map(item => ({ id: item['id'], num: item['num'] }));
                }
                this._onSeasonpassrewardSuccess(claimed, res);
            },
            (err: ErrorResponse) => {
                if (finish()) this._onSeasonpassrewardFailed(err);
            },
        );
        return requestId;
    }

    private _onSeasonpassrewardSuccess(claimed: SeasonRewardClaimed, res: SeasonResponse): void {
        // 同期固定档的回包可能晚于开箱回包，不能让已领取次数倒退。
        this.infinite = Math.max(this.infinite, res['infinite']);

        this.reward = [];
        for (const d of res['reward']) {
            this.reward.push(d);
        }

        this.vip_reward = [];
        for (const d of res['vip_reward']) {
            this.vip_reward.push(d);
        }

        this.task = [];
        for (const d of res['task']) {
            const item = new SeasonTask();
            item.task_id = d['task_id'];
            item.count = d['count'];
            item.status = d['status'];
            item.show_need = d['show_need'];
            item.cate = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonTaskById(item.task_id)?.cate || 1;
            for (const k of d['show_reward']) {
                item.show_reward.push({
                    id: k['id'],
                    num: k['num'],
                });
            }
            this.task.push(item);
        }
        this.emitUI(UIEventName.UIGame_setItems);
        this.emitUI(UIEventName.UISeasonMain_RewardClaimed, claimed);
        this.emitUI(UIEventName.UIActivity_gameEntryUpdate, this.buildGameEntryData());
    }

    private _onSeasonpassrewardFailed(err: ErrorResponse): void {
        console.error('_onSeasonpassrewardFailed', err);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    public getSettlementKey(): SeasonSettlementKey {
        const notice = this.getAutoClaimRewardInfo(1);
        const seasonId = notice?.values[2] ?? 0;
        // 旧格式没有期号，只能认原通知；不能把两条缺号的通知视作同一期。
        return seasonId > 0 ? seasonId : notice;
    }

    public beginSeasonBack(): SeasonSettlementKey {
        const key = this.getSettlementKey();
        this.seasonBack = { key, settleOnClose: false };
        return key;
    }

    public markSettlementVipPurchased(key: SeasonSettlementKey): void {
        // 活动总览未带新结算通知时会复用旧记录，不能再把已补买的玩家引回购买页。
        const values = this.getAutoClaimRewardValues(1);
        if (typeof key === 'number' && key === values[2] && values[1] === 0) values[1] = 1;
    }

    public settleOnSeasonBackClose(key: SeasonSettlementKey): void {
        if (this.seasonBack && this.seasonBack.key === key) this.seasonBack.settleOnClose = true;
    }

    private onViewClosed(data: { pathName: string }): void {
        if (!this.seasonBack || data.pathName !== UIName.UISeasonBack) return;
        const { key, settleOnClose } = this.seasonBack;
        this.seasonBack = undefined;
        // 奖励飞行期间可能收到另一季的通知，结算目标必须是补买时的期号。
        if (settleOnClose && typeof key === 'number') this.netSeasonpasssettlement(key);
    }

    public netSeasonpasssettlement(purchasedSeasonId?: number): void {
        const key = purchasedSeasonId ?? this.getSettlementKey();
        if (!key || this.seasonBack?.key === key || this.settlementRequests.has(key)) return;

        const param: SeasonSettlementRequest = typeof key === 'number' ? { 'season_id': key } : {};
        this.settlementRequests.set(key, param);
        const finish = (): boolean => this.settlementRequests.get(key) === param && this.settlementRequests.delete(key);
        HttpManager.Instance.request<SeasonResponse, SeasonSettlementRequest>(
            { msgId: NetRequestCode.Seasonpasssettlement, param },
            (res: SeasonResponse) => {
                if (finish()) this._onSeasonpasssettlementSuccess(key, res, purchasedSeasonId !== undefined);
            },
            (err: ErrorResponse) => {
                if (!finish()) return;
                if (purchasedSeasonId !== undefined) this.markSettlementVipPurchased(purchasedSeasonId);
                this._onSeasonpasssettlementFailed(key, err);
            },
        );
    }

    private _onSeasonpasssettlementSuccess(key: SeasonSettlementKey, res: SeasonResponse, afterPurchase: boolean): void {
        if (key && key === this.getSettlementKey()) this.removeAutoClaimReward(1);
        this.emitUI(UIEventName.UISeasonReward_Settled, { key, success: true });
        const rewards = res['show_items'];
        if (!rewards?.length) {
            this.emitUI(UIEventName.UIGame_setItems);
        } else if (afterPurchase) {
            this.emitUI(UIControllerName.UIController_UICommonReward, {
                rewards,
                callback: UIEventName.UIGame_setItems,
            });
        } else {
            const visibleSize = cc.view.getVisibleSize();
            const worldPos = cc.v2(visibleSize.width * 0.5, visibleSize.height * 0.5);
            const items = rewards.map(item => ({
                id: item['id'],
                num: item['num'],
                worldPos,
            }));
            this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
                'flyData': { items },
                'callBack': UIEventName.UIGame_setItems,
            });
        }
    }

    private _onSeasonpasssettlementFailed(key: SeasonSettlementKey, err: ErrorResponse): void {
        this.emitUI(UIEventName.UISeasonReward_Settled, { key, success: false });
        console.error('_onSeasonpasssettlementFailed', err);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    public netSeasonpasstaskreward(): void {
        const activityKey = this.getSeasonInfoActivityKey();
        HttpManager.Instance.request<SeasonResponse, EmptyRequest>(
            {
                msgId: NetRequestCode.Seasonpasstaskreward,
                param: {},
            },
            (res: SeasonResponse) => {
                if (activityKey === this.getSeasonInfoActivityKey()) this._onSeasonpasstaskrewardSuccess(res);
            },
            (err: ErrorResponse) => {
                if (activityKey === this.getSeasonInfoActivityKey()) this._onSeasonpasstaskrewardFailed(err);
            },
        );
    }

    private _onSeasonpasstaskrewardSuccess(res: SeasonResponse): void {
        this.point = res['point'];
        this.task = [];
        for (const d of res['task']) {
            const item = new SeasonTask();
            item.task_id = d['task_id'];
            item.count = d['count'];
            item.status = d['status'];
            item.show_need = d['show_need'];
            item.cate = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonTaskById(item.task_id)?.cate || 1;
            for (const k of d['show_reward']) {
                item.show_reward.push({
                    id: k['id'],
                    num: k['num'],
                });
            }
            this.task.push(item);
        }
        this.emitUI(UIEventName.UIGame_setItems);
        this.emitUI(UIEventName.UISeasonTask_RewardClaimed);
        this.emitUI(UIEventName.refreshUI);
        this.emitUI(UIEventName.UIActivity_gameEntryUpdate, this.buildGameEntryData());
    }

    private _onSeasonpasstaskrewardFailed(err: ErrorResponse): void {
        console.error('_onSeasonpasstaskrewardFailed', err);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }
}
