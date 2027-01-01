import {
    ActivityEndPopupTag,
    ActivityEndTag,
    ActivityStartPopupTag,
    ActivityState,
    HintType,
    TipText,
} from '../Config/Constant';
import { UIEventName } from '../Config/UIEventName';
import type { Item } from '../Config/JsonTypes';
import PlayerManager from '../Manager/PlayerManager';
import {
    type ActivityInfo,
    type activityItemData,
    type ActivityRewardInfo,
    type CommonHintData,
    type GameActivityEntryData,
} from '../Config/types';
import { IDataModel } from '../../FrameWork/IDataModel';

export default class ActivityBaseModel extends IDataModel {
    private _activityId: number = 0;
    private _startTime: number = 0;
    private _endTime: number = 0;
    private _season: number = 0;
    private _season_begin: number = ActivityStartPopupTag.Hide;
    private _season_end: number = ActivityEndPopupTag.Hide;
    private _group: number = 0;
    public _endTag: number = 0;
    // 自动领取的奖励
    public _rewardInfo: Map<number, ActivityRewardInfo> = new Map();

    get activityId(): number {
        return this._activityId;
    }

    set activityId(value: number) {
        this._activityId = value;
    }

    get startTime(): number {
        return this._startTime;
    }

    set startTime(value: number) {
        this._startTime = value;
    }

    get endTime(): number {
        return this._endTime;
    }

    set endTime(value: number) {
        this._endTime = value;
    }

    get season(): number {
        return this._season;
    }

    set season(value: number) {
        this._season = value;
    }

    get season_begin(): number {
        return this._season_begin;
    }

    set season_begin(value: number) {
        this._season_begin = value;
    }

    get season_end(): number {
        return this._season_end;
    }

    set season_end(value: number) {
        this._season_end = value;
    }

    get group(): number {
        return this._group;
    }

    set group(value: number) {
        this._group = value;
    }

    get endTag(): number {
        return this._endTag;
    }

    set endTag(value: number) {
        if (this._endTag === value) {
            return;
        }

        this._endTag = value;
        if (this._endTag === ActivityEndTag.Ended) {
            this.emitUI(UIEventName.UIMain_refreshActivity);
        }
    }

    public checkShowEndReward(): boolean {
        return false;
    }

    public checkShowEndPopups(): void {}

    public prepareEndPopup(): Promise<void> {
        return Promise.resolve();
    }

    public needPreloadRuntimeData(): boolean {
        return false;
    }

    public ensureRuntimeData(): void {}

    protected clearRuntimeData(): void {}

    // 获取活动唯一标识
    public getActivityUniqueId(): string {
        return `${this.activityId}_${this.season}`;
    }

    // 获取玩家活动唯一标识
    public getPlayerActivityUniqueId(key: string = ''): string {
        return `${key}_${this.getActivityUniqueId()}_${PlayerManager.getInstance().role_id}`;
    }

    public hasStartPopup(): boolean {
        return false;
    }

    public needShowStartPopup(): boolean {
        return this.season_begin === ActivityStartPopupTag.Show;
    }

    public needShowEndPopup(): boolean {
        return this.season_end === ActivityEndPopupTag.Show && this.endTag !== ActivityEndTag.Ended;
    }

    public checkShowStartPopup(isStartPopupEnabled: () => boolean): void {
        if (!isStartPopupEnabled()) {
            return;
        }

        if (!this.hasStartPopup()) {
            return;
        }

        if (!this.needShowStartPopup()) {
            return;
        }

        this.season_begin = ActivityStartPopupTag.Hide;
        this.showActivityStartUI();
    }

    public showActivityStartUI(): void {
        const data = {};
        this.emitUI(UIEventName.UIActivity_showActivityStartUI + this.activityId.toString(), data);
    }

    /** 距离 endTime 的剩余秒数（相对当前服务器时间） */
    public static remainSeconds(endTime: number, nowSec?: number): number {
        const t = nowSec ?? PlayerManager.getInstance().getCurrentServerTime();
        return endTime - t;
    }

    // 获取开始时间剩余秒数
    public getStartRemainSeconds(nowSec?: number): number {
        return ActivityBaseModel.remainSeconds(this.startTime, nowSec);
    }

    // 获取开始时间剩余秒数格式化
    public getStartRemainText(nowSec?: number): string {
        const remainSeconds = Math.max(0, this.getStartRemainSeconds(nowSec));
        return ActivityBaseModel.formatRemain(remainSeconds);
    }

    // 获取结束时间
    public getEndTime(): number {
        return this.endTime;
    }

    // 获取剩余秒数
    public getEndRemainSeconds(nowSec?: number): number {
        return ActivityBaseModel.remainSeconds(this.endTime, nowSec);
    }

    // 获取活动结束剩余时间
    public getEndRemainText(nowSec?: number): string {
        const remainSeconds = Math.max(0, this.getEndRemainSeconds(nowSec));
        if (remainSeconds <= 0) {
            return TipText.activityEnd;
        }
        return ActivityBaseModel.formatRemain(remainSeconds);
    }

    public static formatRemain(seconds: number): string {
        const totalSeconds = Math.max(0, Math.floor(seconds));
        const day = Math.floor(totalSeconds / 86400);
        const hour = Math.floor((totalSeconds % 86400) / 3600);
        const minute = Math.floor((totalSeconds % 3600) / 60);
        const sec = totalSeconds % 60;

        if (day > 0) {
            return `${day}天${hour}时`;
        }
        if (hour > 0) {
            return `${hour}时${minute}分`;
        }
        if (minute > 0) {
            return `${minute}分${sec}秒`;
        }
        return `${sec}秒`;
    }

    public getHintNumber(): number {
        return 0;
    }

    public getCommonHintData(): CommonHintData {
        return {
            type: HintType.Sprite,
            num: 0,
            isJump: true,
        };
    }

    // 活动是否开启
    public isOpen(nowSec?: number): boolean {
        return this.getActivityState(nowSec) === ActivityState.InProgress;
    }

    public isPreview(perViewSec: number, nowSec?: number): boolean {
        return this.getActivityState(perViewSec, nowSec) === ActivityState.Preview;
    }

    public isActivityEnded(nowSec?: number): boolean {
        return this.getActivityState(nowSec) === ActivityState.Ended;
    }

    public initActivityData(data: activityItemData): void {
        const seasonChanged = this._season !== 0 && this._season !== data['season'];
        this.startTime = data['start_time'];
        this.endTime = data['end_time'];
        this.season = data['season'];
        this.group = data['group'];

        if (seasonChanged) {
            this.clearRuntimeData();
        }
    }

    // 活动是否提前结束
    public isActivityEndedEarly(): boolean {
        return this.endTag === ActivityEndTag.Ended;
    }

    public initActivityInfo(info: ActivityInfo): void {
        this.endTag = info.end_tag;
        if (this.season_begin === ActivityStartPopupTag.Hide) {
            this.season_begin = info.season_begin;
        }

        if (this.season_end === ActivityEndPopupTag.Hide) {
            this.season_end = info.season_end;
        }

        const rewards = info.reward_info;
        if (rewards && rewards.length > 0) {
            this._rewardInfo.clear();
            for (const reward of rewards) {
                this._rewardInfo.set(reward.type, reward);
            }
        }
    }

    // 获取活动状态
    public getActivityState(previewSec?: number, nowSec?: number): number {
        if (this.isActivityEndedEarly()) {
            return ActivityState.Ended;
        }

        previewSec = previewSec ?? 24 * 60 * 60;
        nowSec = nowSec ?? PlayerManager.getInstance().getCurrentServerTime();
        if (nowSec < this.startTime - previewSec) {
            return ActivityState.NotStarted;
        } else if (nowSec < this.startTime) {
            return ActivityState.Preview;
        } else if (nowSec < this.endTime) {
            return ActivityState.InProgress;
        }
        return ActivityState.Ended;
    }

    // 获取自动领取奖励数量
    public getAutoClaimRewardCount(): number {
        return this._rewardInfo.size;
    }

    // 获取自动领取的奖励
    public getAutoClaimReward(type: number): Item[] {
        return this._rewardInfo.get(type)?.show ?? [];
    }
    public getAutoClaimRewardValues(type: number): number[] {
        return this._rewardInfo.get(type)?.values || [];
    }

    // 获取自动领取的奖励
    public getAutoClaimRewardInfo(type: number): ActivityRewardInfo | undefined {
        return this._rewardInfo.get(type);
    }

    // 移除自动领取的奖励
    public removeAutoClaimReward(type: number): void {
        this._rewardInfo.delete(type);
    }

    public buildGameEntryData(): GameActivityEntryData | undefined {
        return undefined;
    }

    public broadcastGameEntry(): void {
        const entryData = this.buildGameEntryData();
        if (!entryData) {
            return;
        }

        this.emitUI(UIEventName.UIActivity_gameEntryUpdate, entryData);
    }
}
