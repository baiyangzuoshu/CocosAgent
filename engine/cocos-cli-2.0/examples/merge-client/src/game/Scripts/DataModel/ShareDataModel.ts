import HttpManager from '../../FrameWork/manager/HttpManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import { util } from '../../FrameWork/Utils/util';
import { ModelIds, NetRequestCode, RedPointName, ServiceName } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import PlayerManager from '../Manager/PlayerManager';
import {
    type ShareInfoResponse,
    type ShareRewardResponse,
    type ShareTaskRewardResponse,
    ItemInfo,
    type ErrorResponse,
    ShareTaskData,
    ShareData,
} from '../Config/types';
import { IDataModel } from '../../FrameWork/IDataModel';
import type { IJsonService } from '../Service/JsonService';
import type RedPointManager from '../../FrameWork/manager/RedPointManager';

export default class ShareDataModel extends IDataModel {
    count = 0;
    share: ShareData[] = [];
    share_tag = 0;
    reward: ShareTaskData[] = [];
    total_day = 0;
    share_role_id = 0;
    owner_role_id = 0;
    reward_count = 0;
    nickName = '';
    private readonly shareRewardRedPointKey = RedPointName.ShareReward;
    private shareInfoReady = false;
    private shareInfoDataLoaded = false;
    private shareInfoRequestToken = 0;

    constructor() {
        super();
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).registerProvider(this.shareRewardRedPointKey, () =>
            this.getShareRewardRedPointCount(),
        );
    }
    //
    public isComplete(role_id: number) {
        for (const d of this.share) {
            if (d.role_id === role_id) {
                return true;
            }
        }

        return false;
    }

    public taskPercent() {
        let count = 0;
        for (const task of this.share) {
            if (1 === task.tag) {
                count++;
            }
        }

        return { count, total: this.share.length };
    }

    public getNickName() {
        return this.nickName;
    }

    public getTag() {
        return this.share_tag;
    }

    public getRewardCount() {
        return this.reward_count;
    }

    public getOwnRoleId() {
        return this.owner_role_id;
    }

    public isShareInfoReady(): boolean {
        return this.shareInfoReady;
    }

    public hasShareInfoData(): boolean {
        return this.shareInfoDataLoaded;
    }

    public getPendingShareDailyReward(): ShareData | null {
        const roleId = PlayerManager.getInstance().role_id;
        if (this.owner_role_id !== roleId || this.share_tag !== 0 || this.isComplete(roleId)) {
            return null;
        }

        return this.share.find(item => item.tag !== 1) || null;
    }

    public getPendingShareTaskReward(): ShareTaskData | null {
        const count = this.taskPercent().count;
        return (
            this.reward
                .filter(item => item.tag !== 1 && item.days <= count)
                .sort((first, second) => first.id - second.id)[0] || null
        );
    }

    public getShareRewardRedPointCount(): number {
        if (util.isAppPCGame()) {
            return 0;
        }

        if (this.owner_role_id !== PlayerManager.getInstance().role_id) {
            return 0;
        }

        if (
            !ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(
                PlayerManager.getInstance().level,
                ModelIds.Share,
            )
        ) {
            return 0;
        }

        if (this.hasPendingShareReward() || this.hasPendingShareTaskReward()) {
            return 1;
        }

        return 0;
    }

    public clear(): void {
        this.shareInfoRequestToken++;
        this.shareInfoReady = false;
        this.shareInfoDataLoaded = false;
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).unregisterProvider(this.shareRewardRedPointKey);
    }

    public getShareDataById(day: number) {
        for (const d of this.share) {
            if (day === d.day) {
                return d;
            }
        }

        return this.share[0];
    }

    public getShareTaskById(id: number) {
        for (const d of this.reward) {
            if (id === d.id) {
                return d;
            }
        }

        return this.reward[0];
    }
    /*网络请求*/
    netShareInfo(role_id: number) {
        const requestToken = ++this.shareInfoRequestToken;
        this.shareInfoReady = false;
        HttpManager.Instance.request<ShareInfoResponse, { role_id: number }>(
            {
                msgId: NetRequestCode.ShareInfo,
                param: { 'role_id': role_id },
            },
            this._onShareInfoSuccess.bind(this, requestToken),
            this._onShareInfoFailed.bind(this, requestToken),
        );
    }

    _onShareInfoSuccess(requestToken: number, res: ShareInfoResponse) {
        if (requestToken !== this.shareInfoRequestToken) return;
        this.shareInfoReady = true;
        this.shareInfoDataLoaded = true;
        this.count = Number(res['count']) || 0;
        this.reward_count = Number(res['reward_count']) || 0;
        this.share_tag = Number(res['share_tag']) || 0;
        this.total_day = Number(res['total_day']) || 0;
        this.share_role_id = Number(res['share_role_id']) || 0;
        this.owner_role_id = Number(res['owner_role_id']) || 0;
        this.nickName = res['share_name'] || '';
        this.share = Array.isArray(res['daily']) ? res['daily'].map(day => this.normalizeShareData(day)) : [];
        for (const data of this.share) {
            if (data.avatar !== '') {
                LoadRemoteManager.getInstance().loadImage(util.processUrl(data.avatar));
            }
        }
        this.reward = Array.isArray(res['reward']) ? res['reward'].map(task => this.normalizeShareTaskData(task)) : [];

        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(this.shareRewardRedPointKey);
        this.emitUI(UIEventName.UIMainShareUICtrl_refreshUI);

        if (PlayerManager.getInstance().extraStr !== '') {
            this.emitUI(UIControllerName.UIController_UIMainShare);
            PlayerManager.getInstance().extraStr = '';
        }
    }

    _onShareInfoFailed(requestToken: number, res: ErrorResponse) {
        if (requestToken !== this.shareInfoRequestToken) return;
        this.shareInfoReady = false;
        console.error('_onSignInfoTaskFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }
    //
    netShareReward(role_id: number, id: number) {
        HttpManager.Instance.request<ShareRewardResponse, { role_id: number; id: number }>(
            {
                msgId: NetRequestCode.ShareReward,
                param: { 'role_id': role_id, 'id': id },
            },
            this._onShareRewardSuccess.bind(this, id),
            this._onShareRewardFailed.bind(this, id),
        );
    }

    _onShareRewardSuccess(id: number, res: ShareRewardResponse) {
        this.shareInfoReady = true;
        this.shareInfoDataLoaded = true;
        this.count = Number(res['count']) || 0;
        if (res['reward_count'] !== undefined) {
            this.reward_count = Number(res['reward_count']) || 0;
        }
        this.share_tag = 1;
        for (const d of Array.isArray(res['daily']) ? res['daily'] : []) {
            const data = this.getShareDataById(d['day']);
            if (data) {
                data.tag = Number(d['tag']) || 0;
                data.role_id = Number(d['role_id']) || 0;
                data.avatar = typeof d['avatar'] === 'string' ? d['avatar'] : data.avatar;
            }
        }
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(this.shareRewardRedPointKey);
        this.emitUI(UIEventName.UIMainShareUICtrl_refreshUI);
        const rewards = Array.isArray(res['show'])
            ? res['show'].map(item => this.normalizeItemInfo(item)).filter(item => item.id > 0 && item.num > 0)
            : [];
        this.emitUI(UIEventName.UIMainShareUICtrl_rewardSuccess, { day: id, rewards });
    }

    _onShareRewardFailed(id: number, res: ErrorResponse) {
        console.error('_onSignDayRewardTaskFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
        this.emitUI(UIEventName.UIMainShareUICtrl_rewardFailed, { day: id });
    }
    //
    netShareTaskReward(id: number) {
        HttpManager.Instance.request<ShareTaskRewardResponse, { id: number }>(
            {
                msgId: NetRequestCode.ShareTaskReward,
                param: { 'id': id },
            },
            this._onShareTaskRewardSuccess.bind(this, id),
            this._onShareTaskRewardFailed.bind(this, id),
        );
    }

    _onShareTaskRewardSuccess(id: number, res: ShareTaskRewardResponse) {
        if (res['count'] !== undefined) {
            this.count = Number(res['count']) || 0;
        }
        for (const d of Array.isArray(res['reward']) ? res['reward'] : []) {
            const data = this.getShareTaskById(d['id']);
            if (data) {
                data.tag = Number(d['tag']) || 0;
            }
        }
        const claimedTask = this.reward.find(task => task.id === id);
        if (claimedTask) claimedTask.tag = 1;
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(this.shareRewardRedPointKey);
        this.emitUI(UIEventName.UIMainShareUICtrl_refreshUI);
        const rewards = Array.isArray(res['show'])
            ? res['show'].map(item => this.normalizeItemInfo(item)).filter(item => item.id > 0 && item.num > 0)
            : [];
        this.emitUI(UIEventName.UIMainShareUICtrl_taskRewardSuccess, { id, rewards });
    }

    _onShareTaskRewardFailed(id: number, res: ErrorResponse) {
        console.error('_onSignDayRewardTaskFailed', res);
        this.emitUI(UIEventName.UIMainShareUICtrl_taskRewardFailed, {
            id,
            message: res['msg'],
            error: res,
        });
    }

    private hasPendingShareReward(): boolean {
        return this.getPendingShareDailyReward() !== null;
    }

    private hasPendingShareTaskReward(): boolean {
        return this.getPendingShareTaskReward() !== null;
    }

    private normalizeItemInfo(raw: unknown): ItemInfo {
        const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const data = new ItemInfo();
        data.id = Number(source['id']) || 0;
        data.num = Number(source['num']) || 0;
        return data;
    }

    private normalizeShareData(raw: unknown): ShareData {
        const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const data = new ShareData();
        data.day = Number(source['day']) || 0;
        data.tag = Number(source['tag']) || 0;
        data.role_id = Number(source['role_id']) || 0;
        data.avatar = typeof source['avatar'] === 'string' ? source['avatar'] : '';
        data.reward = Array.isArray(source['reward']) ? source['reward'].map(item => this.normalizeItemInfo(item)) : [];
        return data;
    }

    private normalizeShareTaskData(raw: unknown): ShareTaskData {
        const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const data = new ShareTaskData();
        data.days = Number(source['days']) || 0;
        data.id = Number(source['id']) || 0;
        data.tag = Number(source['tag']) || 0;
        data.reward = Array.isArray(source['reward']) ? source['reward'].map(item => this.normalizeItemInfo(item)) : [];
        return data;
    }
}
