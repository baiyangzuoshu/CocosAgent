import HttpManager from '../../FrameWork/manager/HttpManager';
import NetSequence from '../../FrameWork/Net/NetSequence';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { ActivityEndTag, ActivityState, ServiceName } from '../Config/Constant';
import { ActivityType } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import {
    type ActivityInfo,
    type activityItemData,
    type ApiResponseApplied,
    ClientEvent,
    type ErrorResponse,
    type GameActivityEntryData,
    type HLDDZ_USER,
    type itemsData,
} from '../Config/types';
import PlayerManager from '../Manager/PlayerManager';
import { NetManager } from '../Net/NetManager';
import SDKAdapter from '../SDKAdapter';
import { NetRequestCode } from '../ServerProxy/NetRequestCode';
import type { IJsonService } from '../Service/JsonService';
import ActivityBaseModel from './ActivityBaseModel';
import type ActivityDataModel from './ActivityDataModel';
import LegacyApiAdapter from './Api/LegacyApiAdapter';

export interface MistPackReward {
    'id': number;
    'num': number;
}

interface MistPackGroups {
    'activity': number;
    'id': number;
    'stage': number;
    'end_tag': number;
    'reward': MistPackReward[];
    'bonus': MistPackReward[];
}

export interface MistPackPanel extends MistPackGroups {
    'theme': number;
    'cost': number;
    'end_time': number;
}

export interface MistPackPurchase extends MistPackGroups {
    'leftdiamondcount'?: number;
    'items': itemsData[];
    'next'?: MistPackPanel;
}

interface PurchaseRequest {
    'activity': number;
    'id': number;
    'unique_id': string;
}

function validGroups(data: MistPackGroups): boolean {
    const valid = (item: MistPackReward): boolean =>
        !!item && Number.isInteger(item['id']) && item['id'] > 0 && Number.isInteger(item['num']) && item['num'] > 0;
    return Array.isArray(data['reward']) && data['reward'].length > 0 && data['reward'].every(valid) &&
        Array.isArray(data['bonus']) && data['bonus'].every(valid);
}

export default class MistPackDataModel extends ActivityBaseModel {
    private dirtyAfterOverview?: number;

    public get tagDirty(): boolean {
        return this.dirtyAfterOverview !== undefined;
    }
    public panel?: MistPackPanel;
    public buying = false;
    public theme = 0;
    public period = '';
    public overviewVersion = 0;
    private awaitingOverview = false;
    private awaitingAssets = false;
    private assetsLoading = false;
    private roleId = 0;
    private hasStatus = false;
    private viewed = false;
    private lastDigPopupAt = 0;
    private static readonly digPopupIntervalSeconds = 60 * 60;
    private mistEnd = 0;
    private status?: ActivityInfo;
    private overview?: { data: object; version: number; roleId: number };
    private suspendedAt = 0;
    private disposed = false;
    private pending?: PurchaseRequest;
    private infoRequest?: Promise<MistPackPanel>;

    constructor(private readonly getActivities: () => ActivityDataModel | undefined) {
        super();
        this.activityId = ActivityType.MistPack;
        this.addUIEventListener(ClientEvent.ApiResponseApplied, this.onResponseApplied, this);
        this.addUIEventListener(UIEventName.UIActivity_activityEnd + ActivityType.MistBoard, this.onOverviewReady, this);
        this.addUIEventListener(UIEventName.UIActivity_gameEntryUpdate, this.onBoardEntry, this);
        this.addUIEventListener(ClientEvent.BinSocketClose, this.suspend, this);
        this.addUIEventListener(ClientEvent.BinSocketError, this.suspend, this);
        this.addUIEventListener(ClientEvent.BinSocketReady, this.resume, this);
        this.addUIEventListener(ClientEvent.BinSocketVerified, this.resume, this);
        this.addUIEventListener(UIEventName.Net_DailyRefresh, this.onDailyRefresh, this);
        cc.game.on(cc.game.EVENT_HIDE, this.suspend, this);
    }

    public clear(): void {
        this.disposed = true;
        this.overview = undefined;
        this.status = undefined;
        cc.game.off(cc.game.EVENT_HIDE, this.suspend, this);
        this.resetPeriod();
        super.clear();
    }

    private resetPeriod(): void {
        this.overviewVersion++;
        this.period = '';
        this.theme = 0;
        this.mistEnd = 0;
        this.hasStatus = false;
        this.viewed = false;
        this.awaitingOverview = false;
        this.awaitingAssets = false;
        this.assetsLoading = false;
        this.panel = undefined;
        this.infoRequest = undefined;
        this.pending = undefined;
        this.buying = false;
        this.endTag = ActivityEndTag.None;
    }

    private onResponseApplied(event: ApiResponseApplied): void {
        if (event.msgId !== NetRequestCode.activityGet) return;
        // 公共模型随后才会分发状态和排期，不能在这里读上一期的 season。
        this.overview = { data: event.data, version: this.overviewVersion, roleId: PlayerManager.getInstance().role_id };
        this.status = undefined;
    }

    public initActivityInfo(info: ActivityInfo): void {
        this.status = info;
    }

    public initActivityData(data: activityItemData): void {
        if (this.season !== data['season']) this.hasStatus = false;
        super.initActivityData(data);
    }

    // 每次总览完成都会检查迷雾结算，此时所有排期均已写入，且主界面尚未刷新。
    private onOverviewReady(): void {
        const snapshot = this.overview;
        this.overview = undefined;
        const activities = this.getActivities();
        const player = PlayerManager.getInstance();
        if (!snapshot || !activities || snapshot.version !== this.overviewVersion || snapshot.roleId !== player.role_id) return;
        const data = snapshot.data;
        const requestId = LegacyApiAdapter.getResponseRequestId(data);
        if (this.suspendedAt && requestId && Number(requestId) <= this.suspendedAt) return;
        // 总览串行处理，只有跨日后真正发起的请求才能消费本次失效标记。
        if (activities.overviewRequestVersion !== this.dirtyAfterOverview) this.dirtyAfterOverview = undefined;
        this.suspendedAt = 0;
        const infos: ActivityInfo[] = 'activity_info' in data && Array.isArray(data['activity_info']) ? data['activity_info'] : [];
        const schedules = activities.activityDataMap;
        const now = player.getCurrentServerTime();
        const boards = [schedules.get(ActivityType.MistBoard), schedules.get(ActivityType.MistBoard2)]
            .filter((row): row is activityItemData => !!row);
        const active = boards.filter(row => row['start_time'] <= now && now < row['end_time']);
        this.syncPeriod(schedules.get(this.activityId), active.length === 1 ? active[0] : undefined, infos);
        activities.setActivityState(this.activityId, this.getActivityState());
    }

    private syncPeriod(offer: activityItemData | undefined, board: activityItemData | undefined, infos: ActivityInfo[]): void {
        const player = PlayerManager.getInstance();
        const now = player.getCurrentServerTime();
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        this.awaitingOverview = false;
        if (!offer || !board || !(offer['start_time'] <= now && now < offer['end_time']) ||
            !Number.isInteger(offer['season']) || offer['season'] <= 0 ||
            !Number.isInteger(board['season']) || board['season'] <= 0 ||
            player.level < (json.getTbActivityData(this.activityId)?.level ?? Infinity) ||
            player.level < (json.getTbActivityData(board['id'])?.level ?? Infinity)) {
            if (this.period) this.resetPeriod();
            return;
        }
        const period = `${player.role_id}:${offer['season']}:${board['id']}:${board['season']}`;
        if (period !== this.period) {
            this.resetPeriod();
            this.period = period;
            if (this.roleId !== player.role_id) this.lastDigPopupAt = 0;
            this.roleId = player.role_id;
            this.theme = board['id'];
            try {
                this.viewed = cc.sys.localStorage.getItem(this.viewedKey) === period;
                const saved = Number(cc.sys.localStorage.getItem(this.getDigPopupKey()));
                if (saved > this.lastDigPopupAt && saved <= now) this.lastDigPopupAt = saved;
            } catch {
                // 禁用本地存储时仍可使用本次会话内的已查看状态。
            }
        }
        this.mistEnd = board['end_time'];
        const status = this.status?.season === this.season ? this.status : undefined;
        const boardEnded = infos.some(info => info['id'] === this.theme && info['season'] === board['season'] &&
            info['end_tag'] === ActivityEndTag.Ended);
        if (boardEnded || status?.end_tag === ActivityEndTag.Ended || this.isActivityEndedEarly()) {
            if (!this.buying) this.saveOrder(undefined);
            this.finishPeriod();
            return;
        }
        this.hasStatus = status?.end_tag === ActivityEndTag.None;
        if (!this.hasStatus) {
            this.panel = undefined;
            return;
        }
        // Socket 省略 red_dot 时只读本期查看记录，不以红点字段决定入口显隐。
        const raw = infos.find(info => info['id'] === this.activityId && info['season'] === this.season);
        if (raw && 'red_dot' in raw && raw['red_dot'] === 0) this.rememberViewed();
    }

    public get checking(): boolean {
        return this.awaitingOverview || this.awaitingAssets;
    }

    public isOpen(now = PlayerManager.getInstance().getCurrentServerTime()): boolean {
        return !this.disposed && this.hasStatus && now < this.mistEnd && this.roleId === PlayerManager.getInstance().role_id &&
            this.getActivityState(undefined, now) === ActivityState.InProgress;
    }

    public getEndRemainSeconds(now = PlayerManager.getInstance().getCurrentServerTime()): number {
        return Math.min(this.mistEnd, this.endTime) - now;
    }

    private onBoardEntry(entry: GameActivityEntryData): void {
        if (entry.activityId === this.theme && !entry.visible && this.hasStatus && this.getEndRemainSeconds() <= 0) {
            this.broadcastGameEntry();
        }
    }

    public broadcastGameEntry(): void {
        // 到期时公共总览可能仍在路上，两个入口不应继续接受点击。
        if (this.hasStatus && this.getEndRemainSeconds() <= 0) {
            this.hasStatus = false;
            this.emitUI(UIEventName.UIMain_refreshActivity);
        }
        this.emitUI(UIEventName.MistPack_changed);
    }

    public getHintNumber(): number {
        return this.isOpen() && !this.viewed ? 1 : 0;
    }

    private get viewedKey(): string {
        return `mistPackViewed:${this.roleId}`;
    }

    private rememberViewed(): void {
        if (this.viewed) return;
        this.viewed = true;
        try {
            cc.sys.localStorage.setItem(this.viewedKey, this.period);
        } catch {
            // 本地存储不可用时，同期刷新仍保留内存标记。
        }
    }

    // 缺工具自动弹窗按角色计时，两种棋盘共用，独立于本期首次查看红点。
    private getDigPopupKey(): string {
        return `mistPackDigShownAt:${this.roleId}`;
    }

    public canShowDigPopup(): boolean {
        const now = PlayerManager.getInstance().getCurrentServerTime();
        if (!this.isOpen(now)) return false;
        return !this.lastDigPopupAt || now - this.lastDigPopupAt >= MistPackDataModel.digPopupIntervalSeconds;
    }

    public markViewed(panel: MistPackPanel, fromDig: boolean): void {
        const now = PlayerManager.getInstance().getCurrentServerTime();
        if (panel !== this.panel || !this.isOpen(now)) return;
        if (fromDig) {
            this.lastDigPopupAt = now;
            try {
                cc.sys.localStorage.setItem(this.getDigPopupKey(), String(this.lastDigPopupAt));
            } catch {
                // 存储不可用时，当前会话仍按上次展示时间限频。
            }
        }
        if (this.viewed) return;
        this.rememberViewed();
        this.emitUI(UIEventName.UIActivity_updateHint);
    }

    private finishPeriod(): void {
        this.hasStatus = false;
        this.panel = undefined;
        this.endTag = ActivityEndTag.Ended;
        this.emitUI(UIEventName.MistPack_changed);
    }

    private suspend(): void {
        if (!this.period || this.disposed) return;
        this.overviewVersion++;
        // 请求可能已在后台前发出，只有此后发出的总览才能解除购买锁。
        this.suspendedAt = NetSequence.next();
        this.awaitingOverview = true;
        this.awaitingAssets = this.awaitingAssets || !!this.pending;
        this.assetsLoading = false;
        this.panel = undefined;
        this.infoRequest = undefined;
        this.emitUI(UIEventName.MistPack_changed);
    }

    private resume(): void {
        if (this.checking) this.refreshOverview();
    }

    private onDailyRefresh(): void {
        this.dirtyAfterOverview = this.getActivities()?.overviewRequestVersion ?? 0;
    }

    public refreshIfDirty(): void {
        if (this.tagDirty) this.refreshOverview();
    }

    public refreshOverview(): void {
        if (this.disposed || this.season <= 0 || !NetManager.getInstance().isBusinessReady()) return;
        this.emitUI(UIEventName.UIActivity_getActivityData);
        if (this.awaitingAssets && !this.assetsLoading) void this.refreshAssets();
    }

    private handleAuthError(error: unknown): boolean {
        if (this.disposed || !error || typeof error !== 'object') return false;
        let code = 'code' in error ? error['code'] : undefined;
        if (code === undefined && 'msg' in error && typeof error['msg'] === 'string') {
            // HttpManager 对非 2xx 原样透传响应体，鉴权中间件同时在 JSON 中写入 401。
            try {
                const body: unknown = JSON.parse(error['msg']);
                if (body && typeof body === 'object' && 'code' in body) code = body['code'];
            } catch {
                return false;
            }
        }
        if (code !== 401 && code !== 10006) return false;
        this.suspend();
        this.emitUI(UIControllerName.UIController_UICommonActionTip, {
            text: '登录已失效，请重新登录后核对礼包和资产。',
            confirmText: '重新登录',
            confirmCallBack: UIEventName.UIRoot_retryLogin,
            cancelText: '返回斗地主',
            cancelCallBack: UIEventName.UIRoot_returnToHost,
        });
        return true;
    }

    private validPanel(panel: MistPackPanel): boolean {
        return !!panel && panel['activity'] === this.activityId && panel['theme'] === this.theme &&
            panel['end_tag'] === 0 && Number.isInteger(panel['id']) && panel['id'] > 0 &&
            Number.isInteger(panel['stage']) && panel['stage'] > 0 &&
            Number.isInteger(panel['cost']) && panel['cost'] > 0 &&
            Number.isInteger(panel['end_time']) && panel['end_time'] <= this.endTime &&
            panel['end_time'] > PlayerManager.getInstance().getCurrentServerTime() && validGroups(panel);
    }

    public loadPanel(): Promise<MistPackPanel> {
        if (!this.isOpen() || this.checking || this.buying || !NetManager.getInstance().isBusinessReady()) {
            return Promise.reject(new Error('请刷新礼包状态'));
        }
        if (this.infoRequest) return this.infoRequest;
        const version = this.overviewVersion;
        const request = new Promise<MistPackPanel>((resolve, reject) => {
            HttpManager.Instance.request<MistPackPanel, { 'activity': number }>(
                { msgId: NetRequestCode.MistPackInfo, param: { 'activity': this.activityId } }, resolve, reject,
            );
        }).then(panel => {
            if (version !== this.overviewVersion || !this.isOpen()) throw new Error('礼包活动已变化');
            if (panel?.['activity'] === this.activityId && panel['theme'] === this.theme && panel['end_tag'] === 1) {
                this.saveOrder(undefined);
                this.finishPeriod();
                throw new Error('本期礼包已购完');
            }
            if (!this.validPanel(panel)) throw new Error('礼包数据已变化，请重新打开');
            this.panel = panel;
            this.restoreOrder(panel);
            return panel;
        });
        this.infoRequest = request;
        const done = (): void => {
            if (this.infoRequest === request) this.infoRequest = undefined;
        };
        request.then(done, (error: unknown) => {
            done();
            if (version === this.overviewVersion) this.handleAuthError(error);
        });
        return request;
    }

    public canBuy(panel: MistPackPanel): boolean {
        return this.panel === panel && !this.checking && !this.buying && !this.infoRequest && this.isOpen() &&
            this.validPanel(panel) && NetManager.getInstance().isBusinessReady();
    }

    public get diamondBalance(): number | undefined {
        const user: HLDDZ_USER & { diamondCount?: number } = PlayerManager.getInstance().HLDDZ_user;
        return Number.isFinite(user?.diamondCount) ? user.diamondCount : undefined;
    }

    private validPurchase(result: MistPackPurchase, panel: MistPackPanel): boolean {
        if (!result || result['activity'] !== panel['activity'] || result['id'] !== panel['id'] ||
            result['stage'] !== panel['stage'] || !validGroups(result)) return false;
        const inventory = result['items'];
        if (!Array.isArray(inventory) || !inventory.length || inventory.some(item => !item ||
            !Number.isInteger(item['id']) || item['id'] <= 0 || !Number.isInteger(item['num']) || item['num'] < 0)) {
            return false;
        }
        if (result['end_tag'] === ActivityEndTag.Ended) return true;
        const next = result['next'];
        return result['end_tag'] === ActivityEndTag.None && !!next && this.validPanel(next) &&
            next['stage'] > panel['stage'] && next['id'] !== panel['id'];
    }

    public async buy(panel: MistPackPanel): Promise<MistPackPurchase> {
        if (!this.canBuy(panel) || (this.diamondBalance ?? -1) < panel['cost']) throw new Error('请重新确认礼包');
        const period = this.period;
        const version = this.overviewVersion;
        const roleId = this.roleId;
        const retry = !!this.pending;
        const request = this.pending ?? {
            'activity': panel['activity'],
            'id': panel['id'],
            'unique_id': (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 16),
        };
        this.buying = true;
        this.saveOrder(request);
        try {
            const result = await new Promise<MistPackPurchase>((resolve, reject) => {
                HttpManager.Instance.request<MistPackPurchase, PurchaseRequest>(
                    { msgId: NetRequestCode.MistPackBuy, param: request }, resolve, reject,
                );
            });
            if (this.disposed || version !== this.overviewVersion || roleId !== PlayerManager.getInstance().role_id) {
                throw new Error('礼包状态已变化');
            }
            if (!this.validPurchase(result, panel)) throw new Error('正在核对购买结果');
            this.saveOrder(undefined);
            this.rememberViewed();
            // items 已由 HttpManager 在业务回调前应用，两个奖励组都只用于展示。
            const balance = result['leftdiamondcount'];
            if (balance !== undefined && Number.isFinite(balance) && balance >= 0) {
                const user: HLDDZ_USER & { diamondCount?: number } = PlayerManager.getInstance().HLDDZ_user;
                user.diamondCount = balance;
                this.emitUI(UIEventName.diamondChange);
                this.emitUI(UIEventName.UIGame_setDepositNum);
            }
            this.emitUI(UIEventName.UIGame_setItems);
            if (result['end_tag'] === ActivityEndTag.Ended) this.finishPeriod();
            else if (!this.isActivityEndedEarly()) this.panel = result['next'];
            return result;
        } catch (error) {
            if (this.disposed || roleId !== PlayerManager.getInstance().role_id) throw error;
            if (this.period !== period || this.pending !== request) {
                // 旧期 HTTP 回执可能已更新公共库存，只核对资产，不触碰新期档位或订单。
                if (!this.buying && !this.assetsLoading) void this.refreshAssets();
                throw error;
            }
            const failure = error as ErrorResponse;
            if (failure?.suppressTip || (failure?.isHttpError && failure['code'] === 10011)) {
                if (!retry) this.saveOrder(undefined);
            } else if (!this.handleAuthError(error)) {
                this.suspend();
                this.refreshOverview();
            }
            throw error;
        } finally {
            if (this.period === period && this.roleId === roleId && (!this.pending || this.pending === request)) {
                this.buying = false;
            }
        }
    }

    private async refreshAssets(): Promise<void> {
        const version = this.overviewVersion;
        this.assetsLoading = true;
        try {
            // enterinfo 只刷新棋盘附加信息；role/info 返回玩家的完整道具快照。
            const inventory = new Promise<{ 'items': itemsData[] }>((resolve, reject) => {
                HttpManager.Instance.request<{ 'items': itemsData[] }, {}>(
                    { msgId: NetRequestCode.RoleInfo, param: {} }, resolve, reject,
                );
            });
            const balance = new Promise<void>((resolve, reject) => {
                const profile = SDKAdapter.getInstance().HLDDZ_getPlayerProfile(status => {
                    if (status === 1 && this.diamondBalance !== undefined) resolve();
                    else reject(new Error('钻石余额刷新失败'));
                });
                Promise.resolve(profile).catch(reject);
            });
            const [data] = await Promise.all([inventory, balance]);
            if (version !== this.overviewVersion || this.disposed) return;
            if (!Array.isArray(data?.['items']) || !data['items'].length) throw new Error('道具快照无效');
            this.awaitingAssets = false;
            this.emitUI(UIEventName.diamondChange);
            this.emitUI(UIEventName.UIGame_setDepositNum);
            this.emitUI(UIEventName.UIGame_setItems);
            this.emitUI(UIEventName.MistPack_changed);
        } catch (error) {
            if (version !== this.overviewVersion || this.disposed || this.handleAuthError(error)) return;
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '资产核对失败，请稍后重新打开礼包', error });
        } finally {
            if (version === this.overviewVersion) this.assetsLoading = false;
        }
    }

    // 只持久化未决请求的原参数；重新打开同一期且仍为同一档，才允许玩家手动确认同单重试。
    private get orderKey(): string {
        return `mistPack:${this.period}`;
    }

    private saveOrder(request: PurchaseRequest | undefined): void {
        this.pending = request;
        try {
            if (request) cc.sys.localStorage.setItem(this.orderKey, JSON.stringify(request));
            else cc.sys.localStorage.removeItem(this.orderKey);
        } catch {
            // 部分小游戏关闭本地存储时，本次会话仍沿用内存中的流水号。
        }
    }

    private restoreOrder(panel: MistPackPanel): void {
        try {
            const saved = !this.pending && cc.sys.localStorage.getItem(this.orderKey);
            if (saved) {
                const order: unknown = JSON.parse(saved);
                if (order && typeof order === 'object' && 'activity' in order && 'id' in order && 'unique_id' in order &&
                    order['activity'] === panel['activity'] && order['id'] === panel['id'] &&
                    typeof order['unique_id'] === 'string' && /^[a-zA-Z0-9_-]{1,16}$/.test(order['unique_id'])) {
                    this.pending = { 'activity': panel['activity'], 'id': panel['id'], 'unique_id': order['unique_id'] };
                } else {
                    this.saveOrder(undefined);
                }
            }
        } catch {
            // 存储不可读时保留尚未确认的内存请求。
        }
        if (this.pending && this.pending['id'] !== panel['id']) this.saveOrder(undefined);
    }
}
