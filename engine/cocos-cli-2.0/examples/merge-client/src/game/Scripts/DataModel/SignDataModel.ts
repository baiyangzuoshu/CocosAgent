import HttpManager from '../../FrameWork/manager/HttpManager';
import { ServiceName, ModelIds, NetRequestCode } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import PlayerManager from '../Manager/PlayerManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import { type SignInfoResponse, type ErrorResponse, SignDay, SignTaskReward, ItemInfo } from '../Config/types';
import { IDataModel } from '../../FrameWork/IDataModel';

export default class SignDataModel extends IDataModel {
    count = 0;
    roundCount = 0;
    daily: SignDay[] = [];
    login_tag = 0;
    reward: SignTaskReward[] = [];
    total_day = 0;
    private signInfoRequestPending = false;

    constructor() {
        super();
        this.addUIEventListener(UIEventName.levelChanged, this.onLevelChanged, this);
    }

    private onLevelChanged(data?: { oldLevel?: number; newLevel?: number }): void {
        const level = Number(data?.['newLevel']);
        if (!Number.isFinite(level) || !this.isSignOpen(level)) {
            return;
        }

        const oldLevel = Number(data?.['oldLevel']);
        if (Number.isFinite(oldLevel) && !this.isSignOpen(oldLevel)) {
            PlayerManager.getInstance().login = 0;
        }

        this.netSignInfo();
    }

    private isSignOpen(level = PlayerManager.getInstance().level): boolean {
        return ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(level, ModelIds.Login);
    }

    //
    public getDailyTag() {
        return this.login_tag;
    }

    public getCount() {
        return this.count;
    }

    public getRoundCount() {
        return this.roundCount;
    }

    public getTotalDay() {
        return this.total_day;
    }

    public getDaliyDataById(day: number) {
        for (const d of this.daily) {
            if (day === d.day) {
                return d;
            }
        }

        return this.daily[0];
    }

    public getDaliyTaskById(id: number) {
        for (const d of this.reward) {
            if (id === d.id) {
                return d;
            }
        }

        return this.reward[0];
    }

    public taskPercent() {
        let count = 0;
        for (const task of this.reward) {
            if (1 === task.tag) {
                count++;
            }
        }

        return { count, total: this.reward.length };
    }
    /*网络请求*/
    netSignInfo() {
        if (this.signInfoRequestPending) {
            return;
        }

        this.signInfoRequestPending = true;
        HttpManager.Instance.request<SignInfoResponse, {}>(
            {
                msgId: NetRequestCode.signInfo,
                param: {},
            },
            this._onSignInfoSuccess.bind(this),
            this._onSignInfoFailed.bind(this),
        );
    }

    _onSignInfoSuccess(res: SignInfoResponse) {
        this.signInfoRequestPending = false;
        this.count = Number(res['count']) || 0;
        this.roundCount = Number(res['roundCount']) || 0;
        this.login_tag = Number(res['login_tag']) || 0;
        this.total_day = Number(res['total_day']) || 0;
        this.daily = Array.isArray(res['daily']) ? res['daily'].map(day => this.normalizeSignDay(day)) : [];
        this.reward = Array.isArray(res['reward']) ? res['reward'].map(task => this.normalizeSignTaskReward(task)) : [];
        //
        if (0 === PlayerManager.getInstance().login) {
            PlayerManager.getInstance().login = 1;
            this.emitUI(UIControllerName.UIController_UIDaySign);
        }
    }

    _onSignInfoFailed(res: ErrorResponse) {
        this.signInfoRequestPending = false;
        console.error('_onSignInfoTaskFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }
    //
    netSignDayReward() {
        HttpManager.Instance.request<SignInfoResponse, {}>(
            {
                msgId: NetRequestCode.signDayReward,
                param: {},
            },
            this._onSignDayRewardSuccess.bind(this),
            this._onSignDayRewardFailed.bind(this),
        );
    }

    _onSignDayRewardSuccess(res: SignInfoResponse) {
        this.count = Number(res['count']) || 0;
        this.roundCount = Number(res['roundCount']) || 0;
        this.login_tag = 1; //res["login_tag"];
        for (const d of Array.isArray(res['daily']) ? res['daily'] : []) {
            const data = this.getDaliyDataById(d['day']);
            if (data) {
                data.tag = Number(d['tag']) || 0;
            }
        }
        this.emitUI(UIEventName.UIDaySignUICtrl_refreshUI);
        this.emitUI(UIEventName.UIDaySignUICtrl_rewardSuccess);
    }

    _onSignDayRewardFailed(res: ErrorResponse) {
        console.error('_onSignDayRewardTaskFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
        this.emitUI(UIEventName.UIDaySignUICtrl_rewardFailed);
    }
    //
    netSignTaskReward(id: number) {
        HttpManager.Instance.request<SignInfoResponse, { id: number }>(
            {
                msgId: NetRequestCode.signTaskReward,
                param: { 'id': id },
            },
            this._onSignTaskRewardSuccess.bind(this),
            this._onSignTaskRewardFailed.bind(this),
        );
    }

    _onSignTaskRewardSuccess(res: SignInfoResponse) {
        for (const d of Array.isArray(res['reward']) ? res['reward'] : []) {
            const data = this.getDaliyTaskById(d['id']);
            if (data) {
                data.tag = Number(d['tag']) || 0;
            }
        }
        this.emitUI(UIEventName.UIDaySignUICtrl_refreshUI);
        this.emitUI(UIEventName.UIDaySignUICtrl_taskRewardSuccess);
    }

    _onSignTaskRewardFailed(res: ErrorResponse) {
        console.error('_onSignDayRewardTaskFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
        this.emitUI(UIEventName.UIDaySignUICtrl_rewardFailed);
    }

    public clear(): void {
        this.signInfoRequestPending = false;
        super.clear();
    }

    private normalizeItemInfo(raw: unknown): ItemInfo {
        const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const data = new ItemInfo();
        data.id = Number(source['id']) || 0;
        data.num = Number(source['num']) || 0;
        return data;
    }

    private normalizeSignDay(raw: unknown): SignDay {
        const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const data = new SignDay();
        data.day = Number(source['day']) || 0;
        data.tag = Number(source['tag']) || 0;
        data.reward = Array.isArray(source['reward']) ? source['reward'].map(item => this.normalizeItemInfo(item)) : [];
        return data;
    }

    private normalizeSignTaskReward(raw: unknown): SignTaskReward {
        const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const data = new SignTaskReward();
        data.days = Number(source['days']) || 0;
        data.id = Number(source['id']) || 0;
        data.tag = Number(source['tag']) || 0;
        data.reward = Array.isArray(source['reward']) ? source['reward'].map(item => this.normalizeItemInfo(item)) : [];
        return data;
    }
}
