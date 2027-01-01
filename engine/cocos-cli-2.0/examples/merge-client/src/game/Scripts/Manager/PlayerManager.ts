import { EventManager } from '../../FrameWork/manager/EventManager';

import { ServiceName, AppLevel, ChessType, Items, NetRequestCode } from '../Config/Constant';
import { UIEventName } from '../Config/UIEventName';
import {
    ClientEvent,
    type boardMaskData,
    type GameMistStatePatch,
    type GameStatePatch,
    type genData,
    type GeneratorPowerState,
    type HLDDZ_USER,
    type itemsData,
    type LoginResponse,
    type mapData,
    type orderData,
    type ResponseData,
} from '../Config/types';
import GameBoardEffect from '../Game/GameBoardEffect';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import TimeoutManager from '../../FrameWork/manager/TimeoutManager';
import { util } from '../../FrameWork/Utils/util';

interface SetDataPayload {
    need_refresh?: boolean;
    guide_action?: string;
    grids?: string | boardMaskData[] | null;
    items?: itemsData[] | null;
    maps?: mapData[] | null;
    fog_maps?: mapData[] | null;
    bag_count?: number | string | null;
    bag_id?: number | string | null;
    fog_bag_count?: number | null;
    fog_bag_id?: number | null;
    card_bag_count?: number | string | null;
    card_id?: number | string | null;
    menus?: orderData[] | null;
    request_id?: string;
}

type SetDataInput = ResponseData | SetDataPayload;
type GeneratorPowerReservation = {
    cost: number;
    requestId?: string;
    completed?: boolean;
    powerReceived?: boolean;
};
export default class PlayerManager {
    private static readonly LegacyEffectModeLocalStorageKey = 'EffectMode';
    private static readonly SmartAntiStutterLocalStorageKey = 'SmartAntiStutter';
    private static Instance: PlayerManager | null = null;
    private readonly loginResponseTimes = new WeakMap<object, number>();

    public static getInstance(): PlayerManager {
        if (!PlayerManager.Instance) {
            PlayerManager.Instance = new PlayerManager();
        }
        PlayerManager.Instance.registerEventListeners();
        return PlayerManager.Instance;
    }

    public netType = 1; //0外网，1内网
    /**
     * 能否充值，1表示能，0表示不能。
     */
    canBuyDiamond = 1;
    /**
     * 音乐开关，1表示开，0表示关。
     */
    musicOn = 0;
    /**
     * 音效开关，1表示开，0表示关。
     */
    soundEffectOn = 0;
    /*
    ①1组-真分享。全部使用真分享。
    ②2组-假分享，全部使用假分享。
    ③3组-全广告。全部使用广告
    ④4组-广告/真分享自主选择。点击后弹出解锁面板，有2个按钮：【看广告】【分享】。其中，分享使用真分享。
    上述看广告，均可使用月卡。
    注意：3和4组，【解锁停车位1】，即使是看广告，也不计入当大40次看广告限量那里，否则不同组之间会不公平
    */
    expStrategy = 2;
    expStrategies: number[] = [this.expStrategy];
    /*
    extraStr 扩展参数
    */
    extraStr = '';

    public cutWidth = 0;
    public role_id = 0;
    public first_subscribed_at = 0;

    public time: 1 | 2 | 4 | 8 = 1; //倍速 time+1
    public order = ''; //外完成的订单id
    public order_id = 0; //外完成的礼包id
    public level = 1; //等级
    public items: itemsData[] = []; //道具数据
    private pendingSellItemIds?: Map<string, number>;
    private generatorPowerReservations = new Map<object, GeneratorPowerReservation>();
    private generatorPowerSnapshot?: itemsData;
    public generators: genData[] = []; //生成器数据
    public grids: boardMaskData[] = []; //stage/enter.grids 全量刷新，并在合成遮罩变化后更新；空数组表示没有遮罩
    public new_role = 0; //
    public login = 0; //0今日第一次登录
    private serverTime = 0; //服务器时间
    /** 仅记录 stage/enterinfo 本次回包外壳的 time，避免借用其他接口的时间确认跨天。 */
    public enterInfoResponseTime = 0;
    private diffTime = 0; //服务器时间时间差
    public cardNum = 0; //卡包数量
    public cardId = 0; //卡包道具id
    public HLDDZ_user: HLDDZ_USER = {
        clientType: 136,
        accountType: 1, //qq=0,wx=1
        avatarUrl: '',
        diamondCount: 5,
        nickName: '',

        sessionKey: '',
        userid: '',
    };
    public sellPos: { x: number; y: number } = { x: -1, y: -1 }; //出售道具位置

    public idTimestamp: { [timestamp: number]: string[] } = {};
    private idTimestampCallback: { [id: string]: string } = {};
    private idTimestampDeadline: { [id: string]: number | undefined } = {};

    public timeRemaining: { [timestamp: number]: number } = {};

    private timeNodeMap: Map<number, cc.Node> = new Map(); // 存储时间戳与对应节点的映射关系

    private buildLock: boolean = false;

    public ad = 0;
    public guideTrigger: number[] = []; //未完成的数组 。 服务器传过来的是完成的数组
    public guideAction: number[] = []; //触发引导动作，服务器使用逗号分隔字符串保存
    public guide_client: number[] = []; //局外跳到局内时需要指向的订单 ID，索引 0 优先级最高
    private texiao: number = AppLevel.High; //0表示高特效，1表示中特效，2表示低特效
    private preferredTexiao: number = AppLevel.High;
    public tfversion = '9.11'; //服务器版本号

    public line_task_version = 0; //0走tblinetask;1走tblinetasknew
    public new_reward = 0; //显示7日标志：0不显示，1显示

    onLoad() {
        PlayerManager.Instance = this;
        this.registerEventListeners();
    }

    private registerEventListeners(): void {
        TimeoutManager.getInstance().setHost(this);
        EventManager.getInstance().on(UIEventName.Net_ServerTimeChanged, this.updateServerTime, this);
    }

    setRoleData(res: LoginResponse) {
        this.enterInfoResponseTime = 0;
        this.pendingSellItemIds = undefined;
        this.generatorPowerReservations.clear();
        this.generatorPowerSnapshot = undefined;
        const items = res['items'];
        const role = res['role'];
        this.new_reward = res['new_reward'];
        this.first_subscribed_at = Number(res['first_subscribed_at'] || 0);
        this.role_id = role['role_id'];
        this.order = role['order'];
        this.level = role['level'];
        this.tfversion = role['tfversion'] || '9.12';
        this.line_task_version = role['line_task_version'] || 0;
        const speedLevel = Number(role['times']);
        this.time = (speedLevel === 2 || speedLevel === 4 || speedLevel === 8 ? speedLevel : 1) as 1 | 2 | 4 | 8;
        this.order_id = role['order_id'];
        this.grids = [];
        this.new_role = role['new_role'] || 0;
        this.generators = Array.isArray(res['generators'])
            ? res['generators'].map(generator => this.normalizeGeneratorData(generator))
            : []; //生成器数据
        this.ad = role['ad'];
        this.login = role['login'];
        const guideTrigger = role['guide_trigger'];
        this.guideTrigger = this.getUnfinishedGuideTriggers(guideTrigger || []);
        this.setGuideActions(role['guide_action'] || '');
        this.items = Array.isArray(items) ? items.map(item => this.normalizeItemData(item)) : [];
        localStorage.removeItem(PlayerManager.LegacyEffectModeLocalStorageKey);
        this.settexiao(role['effect_mode'] ?? AppLevel.High);
        this.notifyGeneratorPowerChanged();
    }

    public settexiao(effectMode?: number) {
        let nextMode: number;
        if (effectMode !== undefined && effectMode !== null) {
            const normalizedMode = Number(effectMode);
            nextMode =
                normalizedMode === AppLevel.Middle || normalizedMode === AppLevel.Low ? normalizedMode : AppLevel.High;
        } else {
            if (this.texiao === 0) {
                nextMode = AppLevel.Middle;
            } else if (this.texiao === 1) {
                nextMode = AppLevel.Low;
            } else {
                nextMode = AppLevel.High;
            }
        }

        this.preferredTexiao = nextMode;
        this.applyTexiao(nextMode, 'user');
    }

    public setRuntimeTexiao(effectMode: number | null): void {
        const runtimeMode = effectMode === AppLevel.Middle || effectMode === AppLevel.Low ? effectMode : AppLevel.High;
        const effectiveMode = Math.max(this.preferredTexiao, runtimeMode);
        if (effectiveMode === this.texiao) {
            return;
        }
        this.texiao = effectiveMode;
        GameBoardEffect.setEffectMode(effectiveMode, false);
    }

    public isRuntimeTexiaoActive(): boolean {
        return this.texiao !== this.preferredTexiao;
    }

    public getSmartAntiStutterEnabled(): boolean {
        const enabled = localStorage.getItem(PlayerManager.SmartAntiStutterLocalStorageKey);
        return enabled === null ? !util.isAppPCGame() : enabled === '1';
    }

    public setSmartAntiStutterEnabled(enabled: boolean): void {
        const normalizedEnabled = !!enabled;
        if (this.getSmartAntiStutterEnabled() === normalizedEnabled) {
            return;
        }
        localStorage.setItem(PlayerManager.SmartAntiStutterLocalStorageKey, normalizedEnabled ? '1' : '0');
        EventManager.getInstance().emit(UIEventName.UIRoot_smartAntiStutterChanged, { enabled: normalizedEnabled });
    }

    private applyTexiao(effectMode: number, source: 'user'): void {
        this.texiao = effectMode;
        const disabled = effectMode === AppLevel.Low;
        const prefabDisabled = effectMode !== AppLevel.High;
        GameBoardEffect.setEffectMode(effectMode);
        EventManager.getInstance().emit(UIEventName.UIGame_effectModeChanged, {
            mode: effectMode,
            disabled,
            prefabDisabled,
            source,
        });
    }

    public gettexiao() {
        return this.texiao;
    }

    private parseGridData(rawData: unknown): boardMaskData[] {
        let parsedData = rawData;
        for (let i = 0; i < 3 && typeof parsedData === 'string'; i++) {
            if (!parsedData) {
                return [];
            }
            try {
                parsedData = JSON.parse(parsedData);
            } catch {
                return [];
            }
        }
        if (!Array.isArray(parsedData)) {
            return [];
        }
        return parsedData.reduce((grids, rawGrid) => {
            if (!rawGrid || typeof rawGrid !== 'object') {
                return grids;
            }
            const grid = rawGrid as Record<string, unknown>;
            const guid = Number(grid['guid']);
            const mask = Number(grid['mask']);
            if (!Number.isFinite(guid) || (mask !== 1 && mask !== 2)) {
                return grids;
            }
            grids.push({ guid, mask });
            return grids;
        }, [] as boardMaskData[]);
    }

    private normalizeItemData(raw: unknown): itemsData {
        const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        return {
            'end_time': Number(source['end_time'] ?? 0) || 0,
            'guid': Number(source['guid'] ?? 0) || 0,
            'id': Number(source['id'] ?? 0) || 0,
            'num': Number(source['num'] ?? 0) || 0,
            'state': Number(source['state'] ?? 0) || 0,
            'gitemid': Number(source['gitemid'] ?? 0) || 0,
            'type': Number(source['type'] ?? 0) || 0,
        };
    }

    private normalizeGeneratorData(raw: unknown): genData {
        const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        return {
            'end_time': Number(source['end_time'] ?? 0) || 0,
            'guid': Number(source['guid'] ?? 0) || 0,
            'id': Number(source['id'] ?? 0) || 0,
            'num': Number(source['num'] ?? 0) || 0,
            'state': Number(source['state'] ?? 0) || 0,
            'isUse': source['isUse'] === true || Number(source['isUse'] ?? 0) === 1,
        };
    }

    /** 出售的金币余额先随 StatePatch 到达，出售回执结束时释放关联。 */
    public bindSellRequest(requestId: string, itemId: number): () => void {
        const pending = this.pendingSellItemIds ?? new Map<string, number>();
        this.pendingSellItemIds = pending;
        pending.set(requestId, itemId);
        return () => pending.delete(requestId);
    }

    public setData(res: SetDataInput, msgId: string, requestItemId?: number) {
        const responseTime = this.getResponseTime(res);
        // HttpManager delivers the envelope before the attempt-checked login callback.
        // Apply its player and board snapshot only after the gameplay models exist.
        if (msgId === NetRequestCode.Login && this.isResponseData(res)) {
            if (res['data'] && typeof res['data'] === 'object' && typeof responseTime === 'number') {
                this.loginResponseTimes.set(res['data'], responseTime);
            }
            return;
        }
        if (msgId === NetRequestCode.enterInfo) {
            this.enterInfoResponseTime =
                typeof responseTime === 'number' && Number.isFinite(responseTime) && responseTime > 0
                    ? responseTime
                    : 0;
        }
        if (typeof responseTime === 'number') {
            this.updateServerTime(responseTime);
        }

        const data = this.getPayload(res);
        if (msgId === NetRequestCode.enterGame) {
            this.grids = this.parseGridData(data['grids']);
        }
        const gamePatch: GameStatePatch = {};
        const gameMistPatch: GameMistStatePatch = {};
        const items = data['items'];
        // 迷雾图鉴的 items 是收集记录，不能按玩家资源处理。
        if (msgId !== NetRequestCode.foghandbookInfo && Array.isArray(items)) {
            // 只标记对应 ID 的体力已到达；连续点击期间不应用中间余额。
            if (items.some(item => Number(item['id']) === Items.Power)) {
                this.generatorPowerReservations.forEach(reservation => {
                    if (
                        (reservation.requestId && reservation.requestId === data['request_id']) ||
                        (msgId === NetRequestCode.enterGame && reservation.completed)
                    ) {
                        reservation.powerReceived = true;
                    }
                });
            }
            const sellItemId = msgId === '' ? this.pendingSellItemIds?.get(data['request_id']) : requestItemId;
            items.forEach(v => {
                if (sellItemId && v['id'] === Items.Coin) {
                    this.setItems(v, 'sell', sellItemId);
                } else {
                    this.setItems(v);
                }
            });
            if (
                msgId === '' &&
                items.some(item => {
                    const id = Number(item['id']);
                    return id === Items.Power || id === Items.Coin || id === Items.Gem;
                })
            ) {
                EventManager.getInstance().emit(UIEventName.Player_TopResourcesPushed);
            }
        }

        const menus = data['menus'];
        // 交单增量由公共推送入口按接收顺序落地；查询由订单层校验版本后全量覆盖。
        if (
            msgId !== '' &&
            msgId !== NetRequestCode.menureward &&
            msgId !== NetRequestCode.orderShow &&
            Array.isArray(menus) &&
            menus.length > 0
        ) {
            gamePatch.menus = menus;
        }

        // 服务端要求重查时保留暂存快照，等 enterInfo 返回再刷新。
        const refreshBag = msgId === '' && data['need_refresh'];
        const bagCount = refreshBag ? undefined : this.getOptionalNumber(data, 'bag_count');
        const bagId = refreshBag ? undefined : this.getOptionalNumber(data, 'bag_id');
        const hasBagCount = bagCount !== undefined;
        const hasBagId = bagId !== undefined;
        if (hasBagCount) {
            gamePatch.bagCount = bagCount;
        }
        if (hasBagId) {
            gamePatch.bagId = bagId;
        }

        const fogBagCount = data['fog_bag_count'];
        const fogBagId = data['fog_bag_id'];
        if (typeof fogBagCount === 'number' && typeof fogBagId === 'number') {
            gameMistPatch.bagCount = fogBagCount;
            gameMistPatch.bagId = fogBagId;
        }

        const cardBagCount = this.getOptionalNumber(data, 'card_bag_count');
        const cardId = this.getOptionalNumber(data, 'card_id');
        const hasCardBagCount = cardBagCount !== undefined;
        const hasCardId = cardId !== undefined;
        if (hasCardBagCount) {
            this.setCardNum(cardBagCount);
        }
        if (hasCardId) {
            this.setCardId(cardId);
        }

        const maps = data['maps'];
        // 工厂收取的移除记录须先核对请求实例，且 Protobuf 可能省略归零的 guid。
        if (msgId !== NetRequestCode.factoryCollect && Array.isArray(maps)) {
            gamePatch.maps = maps;
        }

        const fogMaps = data['fog_maps'];
        if (Array.isArray(fogMaps)) {
            gameMistPatch.maps = fogMaps;
        }

        if (gamePatch.menus || gamePatch.maps || gamePatch.bagCount !== undefined || gamePatch.bagId !== undefined) {
            EventManager.getInstance().emit(UIEventName.GameData_applyStatePatch, gamePatch);
        }
        if (gameMistPatch.maps || gameMistPatch.bagCount !== undefined || gameMistPatch.bagId !== undefined) {
            EventManager.getInstance().emit(UIEventName.GameMistData_applyStatePatch, gameMistPatch);
        }
        if (hasBagCount || hasBagId || hasCardBagCount || hasCardId) {
            EventManager.getInstance().emit(UIEventName.UIGame_setBag);
        }
        if (typeof data['guide_action'] === 'string') {
            this.setGuideActions(data['guide_action']);
        }
        EventManager.getInstance().emit(ClientEvent.ApiResponseApplied, { msgId, data });
    }

    public syncLoginResponseTime(response: LoginResponse): void {
        const time = this.loginResponseTimes.get(response);
        if (time !== undefined) this.updateServerTime(time);
        this.loginResponseTimes.delete(response);
    }

    private getPayload(res: SetDataInput): SetDataPayload {
        return this.isResponseData(res) ? ((res['data'] || {}) as SetDataPayload) : res;
    }

    private getOptionalNumber(data: SetDataPayload, key: 'bag_count' | 'bag_id' | 'card_bag_count' | 'card_id') {
        if (!Object.prototype.hasOwnProperty.call(data, key)) {
            return undefined;
        }
        const value = data[key];
        if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
            return undefined;
        }
        const num = Number(value);
        return Number.isNaN(num) ? undefined : num;
    }

    private getResponseTime(res: SetDataInput): number | undefined {
        return this.isResponseData(res) ? res['time'] : undefined;
    }

    private isResponseData(res: SetDataInput): res is ResponseData {
        return Object.prototype.hasOwnProperty.call(res, 'data');
    }

    private getUnfinishedGuideTriggers(completedGuideTriggers: Array<number | string>): number[] {
        const completedIds = this.toGuideTriggerIdSet(completedGuideTriggers);
        return Array.from(ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideTrigger().keys()).filter(
            id => !completedIds.has(id),
        );
    }

    public getGuideClient(): number[] {
        return [...this.guide_client];
    }

    public addGuideClient(orderId: number, index: number = this.guide_client.length): void {
        if (!Number.isInteger(orderId) || orderId <= 0 || !Number.isInteger(index)) {
            return;
        }
        const existingIndex = this.guide_client.indexOf(orderId);
        if (existingIndex >= 0) {
            this.guide_client.splice(existingIndex, 1);
        }
        const insertIndex = Math.max(0, Math.min(index, this.guide_client.length));
        this.guide_client.splice(insertIndex, 0, orderId);
    }

    public removeGuideClient(orderId: number): void {
        const index = this.guide_client.indexOf(orderId);
        if (index >= 0) {
            this.guide_client.splice(index, 1);
        }
    }

    public setGuideActions(rawGuideActions: string): void {
        const guideActions = this.parseGuideActions(rawGuideActions);
        if (
            guideActions.length === this.guideAction.length &&
            guideActions.every((id, index) => id === this.guideAction[index])
        ) {
            return;
        }
        this.guideAction = guideActions;
        EventManager.getInstance().emit(UIEventName.GuideActionsChanged);
    }

    private parseGuideActions(rawGuideActions: string): number[] {
        if (!rawGuideActions) {
            return [];
        }

        return rawGuideActions.split(',').reduce((guideActions, rawGuideAction) => {
            const guideActionId = Number(rawGuideAction.trim());
            if (Number.isFinite(guideActionId) && guideActionId > 0 && !guideActions.includes(guideActionId)) {
                guideActions.push(guideActionId);
            }
            return guideActions;
        }, [] as number[]);
    }

    private toGuideTriggerIdSet(guideTriggers: Array<number | string>): Set<number> {
        const ids = guideTriggers.map(id => Number(id)).filter(id => !isNaN(id));
        return new Set(ids);
    }

    public setLevel(level: number) {
        if (this.level === level) {
            return;
        }

        const oldLevel = this.level;
        this.level = level;
        if (oldLevel < level) {
            EventManager.getInstance().emit(UIEventName.levelChanged, { oldLevel, newLevel: level });
        }
    }

    public getItemNum(id: number): number {
        const item = this.items.find(v => v['id'] === id);
        return item ? item['num'] : 0;
    }

    /** 点击校验使用可用体力；items 和 UI 仍保留已经确认的数量。 */
    public getAvailableGeneratorPower(): number {
        let reserved = 0;
        this.generatorPowerReservations.forEach(reservation => {
            reserved += reservation.cost;
        });
        return Math.max(0, this.getItemNum(Items.Power) - reserved);
    }

    /** 预扣只约束后续生成请求，不刷新 UI 或修改道具数量。 */
    public reserveGeneratorPower(request: object, cost: number): boolean {
        if (!Number.isFinite(cost) || cost < 0) {
            return false;
        }
        if (cost === 0 || this.generatorPowerReservations.has(request)) {
            return true;
        }
        if (this.getAvailableGeneratorPower() < cost) {
            return false;
        }
        if (this.generatorPowerReservations.size === 0) {
            this.generatorPowerSnapshot = undefined;
        }
        this.generatorPowerReservations.set(request, { cost });
        this.notifyGeneratorPowerChanged(cost);
        return true;
    }

    public waitForGeneratorPower(requiredPower: number): boolean {
        if (this.generatorPowerReservations.size === 0 || this.getAvailableGeneratorPower() >= requiredPower) {
            return false;
        }
        this.notifyGeneratorPowerChanged(requiredPower);
        return true;
    }

    public bindGeneratorPowerRequest(request: object, requestId: string): void {
        const reservation = this.generatorPowerReservations.get(request);
        if (reservation) {
            reservation.requestId = requestId;
        }
    }

    public settleGeneratorPower(request: object, spent: boolean, response?: unknown): void {
        const reservation = this.generatorPowerReservations.get(request);
        if (!reservation) {
            return;
        }
        const shouldSpend = spent && !this.hasFreeGeneratorResult(response);
        // 生成成功不代表已经收到体力；保留预扣直到最后一次实际体力数据到达。
        if (shouldSpend) {
            reservation.completed = true;
            if (!reservation.requestId && this.generatorPowerSnapshot) {
                reservation.powerReceived = true;
            }
            this.finishGeneratorPowerBatch();
            return;
        }
        this.generatorPowerReservations.delete(request);
        this.finishGeneratorPowerBatch();
    }

    private hasFreeGeneratorResult(response: unknown): boolean {
        if (!response || typeof response !== 'object' || !('show_maps' in response)) {
            return false;
        }
        const maps = response['show_maps'];
        return (
            Array.isArray(maps) &&
            maps.some((item: unknown) => {
                if (!item || typeof item !== 'object' || !('type' in item)) {
                    return false;
                }
                const type = Number(item['type']);
                return type === ChessType.luck || type === ChessType.superLuck;
            })
        );
    }

    /** 重连 heartbeat 的完整体力快照可校准已成功但丢失公共推送的请求。 */
    public syncGeneratorPowerAfterReconnect(): void {
        this.generatorPowerReservations.forEach(reservation => {
            if (reservation.completed) {
                reservation.powerReceived = true;
            }
        });
        this.finishGeneratorPowerBatch();
    }

    private finishGeneratorPowerBatch(): void {
        let waiting = false;
        let lastCompleted: GeneratorPowerReservation | undefined;
        this.generatorPowerReservations.forEach(reservation => {
            if (!reservation.completed) {
                waiting = true;
            } else {
                lastCompleted = reservation;
            }
        });
        if (waiting || (lastCompleted && !lastCompleted.powerReceived)) {
            this.notifyGeneratorPowerChanged();
            return;
        }
        const snapshot = this.generatorPowerSnapshot;
        if (lastCompleted && !snapshot) {
            this.notifyGeneratorPowerChanged();
            return;
        }
        this.generatorPowerReservations.clear();
        this.generatorPowerSnapshot = undefined;
        if (snapshot) {
            const previousPower = this.getItemNum(Items.Power);
            this.setItems(snapshot);
            // setItems 已刷新减少的资源；实际消耗较低或恢复增加也要直接校准显示。
            if (this.texiao !== AppLevel.Low && snapshot['num'] >= previousPower) {
                EventManager.getInstance().emit(UIEventName.UIGame_setItems);
            }
        }
        this.notifyGeneratorPowerChanged();
    }

    private notifyGeneratorPowerChanged(requiredPower = 1): void {
        const state: GeneratorPowerState = {
            owner: this,
            pending: this.generatorPowerReservations.size > 0,
            availablePower: this.getAvailableGeneratorPower(),
            requiredPower,
        };
        EventManager.getInstance().emit(UIEventName.GeneratorPower_Changed, state);
    }

    public isEnoughItem(id: number, count: number) {
        return this.getItemNum(id) >= count;
    }

    /**
     * 更改items中的键值对
     * @param key //修改的key值
     * @param value //key值对应的Value
     * @returns 接口返回值
     */
    public setItems(data: itemsData, type?: string, item_id?: number): void {
        const normalizedData = this.normalizeItemData(data);
        if (normalizedData['id'] === Items.Power && this.generatorPowerReservations.size > 0) {
            this.generatorPowerSnapshot = normalizedData;
            this.generatorPowerReservations.forEach(reservation => {
                if (reservation.completed && !reservation.requestId) {
                    reservation.powerReceived = true;
                }
            });
            this.finishGeneratorPowerBatch();
            return;
        }
        const itemsFind = this.items.find((v: itemsData) => v['id'] === normalizedData['id']);
        const previousNum = itemsFind?.['num'];
        const isTopResource =
            normalizedData['id'] === Items.Power ||
            normalizedData['id'] === Items.Coin ||
            normalizedData['id'] === Items.Gem;
        if (itemsFind) {
            (itemsFind as itemsData)['num'] = normalizedData['num'];
            (itemsFind as itemsData)['end_time'] = normalizedData['end_time'];
            (itemsFind as itemsData)['id'] = normalizedData['id'];
            (itemsFind as itemsData)['state'] = normalizedData['state'];
            (itemsFind as itemsData)['gitemid'] = normalizedData['gitemid'];
            (itemsFind as itemsData)['type'] = normalizedData['type'];
            (itemsFind as itemsData)['guid'] = normalizedData['guid'];
        } else {
            this.items.push(normalizedData);
        }
        const isTopResourceDecreased =
            isTopResource && previousNum !== undefined && normalizedData['num'] < previousNum;
        if (this.texiao === 2 || isTopResourceDecreased) {
            EventManager.getInstance().emit(UIEventName.UIGame_setItems);
        }

        if (isTopResource) {
            if (normalizedData['id'] === Items.Power) {
                EventManager.getInstance().emit(UIEventName.UIGame_setPower, { newPower: normalizedData['num'] });
                if (itemsFind && itemsFind['num'] < this.time) {
                    EventManager.getInstance().emit(UIEventName.UIGame_NoPower, {});
                }
            }
            if (normalizedData['id'] === Items.Coin) {
                EventManager.getInstance().emit(UIEventName.UIGame_setCoin, { type, item_id });
                EventManager.getInstance().emit(UIEventName.coinChange);
            }
            if (normalizedData['id'] === Items.Gem) {
                EventManager.getInstance().emit(UIEventName.UIGame_setGem);
            }
        } else {
            EventManager.getInstance().emit(UIEventName.UIGame_setItems + normalizedData['id'].toString());
        }
    }

    public getPlayTime() {
        return this.time;
    }
    // 设置一组道具
    public setTime(time: number): void {
        this.time = time as 1 | 2 | 4 | 8;
        if (this.getItemNum(Items.Power) < this.time) {
            EventManager.getInstance().emit(UIEventName.UIGame_NoPower, {});
        }
    }

    // 设置一组道具
    public setItemsBatch(data: itemsData[]): void {
        for (let i = 0; i < data.length; i++) {
            this.setItems(data[i]);
        }
    }

    /**
     * 更改items中的键值对
     * @param key //修改的key值
     * @param value //key值对应的Value
     * @returns 接口返回值
     */
    public setGen(data: genData): void {
        const normalizedData = this.normalizeGeneratorData(data);
        const itemsFind = this.generators.find((v: genData) => v['guid'] === normalizedData['guid']);
        if (itemsFind) {
            (itemsFind as genData)['num'] = normalizedData['num'];
            (itemsFind as genData)['end_time'] = normalizedData['end_time'];
            (itemsFind as genData)['id'] = normalizedData['id'];
            (itemsFind as genData)['state'] = normalizedData['state'];
        } else {
            this.generators.push(normalizedData);
        }
    }

    setServerTime(num: number) {
        this.serverTime = num;
    }

    getServerTime(): number {
        return this.serverTime;
    }

    updateServerTime(time: number) {
        if (!time || time <= 0) {
            return;
        }
        this.setServerTime(time);
        const diffTime = Math.ceil(time - Date.now() / 1000);
        this.setDiffTime(diffTime);
    }

    setDiffTime(num: number) {
        this.diffTime = num;
    }

    getDiffTime(): number {
        return this.diffTime;
    }

    /**
     * 维护时间戳与棋子/道具 id 的映射关系。
     * 设置新倒计时前，先把同一个 id 从旧时间戳分组里移除，避免同一 id 同时挂在多个倒计时上。
     */
    public getItemTimerId(id: number | string) {
        return `items${id}`;
    }

    public getItemDeadline(itemId: number): number | undefined {
        return this.idTimestampDeadline[this.getItemTimerId(itemId)];
    }

    public getGitemTimerId(id: number | string) {
        return `gitem${id}`;
    }

    public getActivityTimerId(id: number | string) {
        return `activity${id}`;
    }

    public getGitemIdFromTimerId(id: string) {
        const value = id.replace(/^gitem/, '');
        return Number(value) || 0;
    }

    private getTimestampCallbacks(ids: string[]) {
        const callbacks: string[] = [];
        (ids || []).forEach(id => {
            const callBack = this.idTimestampCallback[id];
            if (callBack && callbacks.indexOf(callBack) < 0) {
                callbacks.push(callBack);
            }
        });
        return callbacks;
    }

    public setIdTimestamp(data: { timestamp: number; id: string }[], callBack: string) {
        if (!data || !callBack) {
            return;
        }
        const timeoutManager = TimeoutManager.getInstance();

        for (const item of data) {
            const { timestamp, id } = item;
            const deadline = Number(timestamp);
            if (!id || isNaN(deadline) || deadline <= 0) {
                continue;
            }

            const oldDeadline = this.idTimestampDeadline[id];
            const oldIds = this.idTimestamp[deadline];
            if (oldDeadline === deadline && oldIds && oldIds.includes(id)) {
                if (this.idTimestampCallback[id] !== callBack) {
                    this.idTimestampCallback[id] = callBack;
                    timeoutManager.setDeadlineCallbacks(deadline, this.getTimestampCallbacks(oldIds));
                }
                continue;
            }

            if (oldDeadline !== undefined) {
                if (!this.removeIdFromDeadline(id, oldDeadline, timeoutManager)) {
                    this.clearIdTimestamp([id]);
                }
            }

            if (!this.idTimestamp[deadline]) {
                this.idTimestamp[deadline] = [];
            }
            if (!this.idTimestamp[deadline].includes(id)) {
                this.idTimestamp[deadline].push(id);
            }
            this.idTimestampCallback[id] = callBack;
            this.idTimestampDeadline[id] = deadline;
            timeoutManager.setDeadlineMap(deadline, callBack);
        }
    }

    private removeIdFromDeadline(id: string, deadline: number, timeoutManager: TimeoutManager) {
        const timestampMap = this.idTimestamp as unknown as Record<string, string[]>;
        const key = deadline.toString();
        const ids = timestampMap[key];
        if (!ids) {
            delete this.idTimestampCallback[id];
            delete this.idTimestampDeadline[id];
            return false;
        }

        const nextIds = ids.filter((currentId: string) => currentId !== id);
        if (nextIds.length === ids.length) {
            delete this.idTimestampCallback[id];
            delete this.idTimestampDeadline[id];
            return false;
        }

        delete this.idTimestampCallback[id];
        delete this.idTimestampDeadline[id];
        if (nextIds.length === 0) {
            delete timestampMap[key];
            delete this.timeRemaining[deadline];
            this.timeNodeMap.delete(deadline);
            timeoutManager.clearTimer(deadline);
            return true;
        }

        timestampMap[key] = nextIds;
        timeoutManager.setDeadlineCallbacks(deadline, this.getTimestampCallbacks(nextIds));
        return true;
    }

    /**
     * 按 id 批量清理倒计时映射。
     * - 命中 id 后会从对应时间戳数组中移除
     * - 若某个时间戳下的数组被清空，则同步清理缓存并停止该倒计时
     */
    public clearIdTimestamp(data: string[]) {
        if (!data || data.length === 0) {
            return;
        }

        const timeoutManager = TimeoutManager.getInstance();
        const idSet = new Set<string>();
        data.forEach(id => {
            const deadline = this.idTimestampDeadline[id];
            if (deadline !== undefined) {
                const removed = this.removeIdFromDeadline(id, deadline, timeoutManager);
                if (!removed) {
                    idSet.add(id);
                }
                return;
            }

            idSet.add(id);
        });
        if (idSet.size === 0) {
            return;
        }
        const timestampMap = this.idTimestamp as unknown as Record<string, string[]>;

        for (const key in timestampMap) {
            const timestamp = Number(key);
            const ids = timestampMap[key];
            if (!ids) {
                delete timestampMap[key];
                continue;
            }
            const nextIds = ids.filter((currentId: string) => !idSet.has(currentId));

            if (nextIds.length === ids.length) {
                continue;
            }
            ids.forEach(id => {
                if (idSet.has(id)) {
                    delete this.idTimestampCallback[id];
                    delete this.idTimestampDeadline[id];
                }
            });

            if (nextIds.length === 0) {
                delete timestampMap[key];
                if (!isNaN(timestamp)) {
                    delete this.timeRemaining[timestamp];
                    this.timeNodeMap.delete(timestamp);
                    timeoutManager.clearTimer(timestamp);
                }
                continue;
            }

            timestampMap[key] = nextIds;
            timeoutManager.setDeadlineCallbacks(timestamp, this.getTimestampCallbacks(nextIds));
        }
    }

    public clearAllIdTimestamp() {
        this.idTimestamp = {};
        this.idTimestampCallback = {};
        this.idTimestampDeadline = {};
        this.timeRemaining = {};
        this.timeNodeMap.clear();
        TimeoutManager.getInstance().clearAllTimers();
    }

    /** 重新创建棋盘前只清理棋盘道具计时器，保留活动、订单等其他计时任务。 */
    public clearBoardGitemTimestamps() {
        const gitemTimerIds = Object.keys(this.idTimestampDeadline).filter(id => id.indexOf('gitem') === 0);
        this.clearIdTimestamp(gitemTimerIds);
    }

    /** 到期事件派发完成后清理该 deadline 的全部倒计时缓存。 */
    public clearExpiredDeadline(deadline: number) {
        const timestampMap = this.idTimestamp as unknown as Record<string, string[]>;
        const key = deadline.toString();
        const ids = timestampMap[key] || [];
        ids.forEach(id => {
            delete this.idTimestampCallback[id];
            delete this.idTimestampDeadline[id];
        });
        delete timestampMap[key];
        delete this.timeRemaining[deadline];
        this.timeNodeMap.delete(deadline);
    }

    public setTimeRemaining(deadline: number, remaining: number) {
        this.timeRemaining[deadline] = remaining;
    }

    public setSellPos(data: { x: number; y: number }) {
        this.sellPos = data;
    }

    public setTimeNode(endTime: number, node: cc.Node) {
        this.timeNodeMap.set(endTime, node);
    }

    public getTimeNode(endTime: number): cc.Node | undefined {
        return this.timeNodeMap.get(endTime);
    }

    public getBuildLock(): boolean {
        return this.buildLock;
    }

    public setBuildLock(data: boolean) {
        this.buildLock = data;
    }

    public getCurrentServerTime(): number {
        return Date.now() / 1000 + this.diffTime;
    }

    public setCardNum(data: number) {
        const value = Number(data);
        this.cardNum = isNaN(value) ? 0 : value;
    }
    public setCardId(data: number) {
        const value = Number(data);
        this.cardId = isNaN(value) ? 0 : value;
    }
}
