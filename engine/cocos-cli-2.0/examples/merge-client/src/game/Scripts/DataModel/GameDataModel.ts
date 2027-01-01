import HttpManager from '../../FrameWork/manager/HttpManager';
import LegacyApiAdapter from './Api/LegacyApiAdapter';
import {
    ServiceName,
    BoardDailyRefreshHour,
    BoardDailyRefreshMinute,
    ChessType,
    ItemCate,
    Items,
    NetRequestCode,
    OrderType,
    OrderTypeAvatar,
} from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import NetConfig from '../Config/NetConfig';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { FactorySeries, IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import { NetRequestEvent } from '../ServerProxy/NetRequestCode';
import {
    type boxResponse,
    type buyRequest,
    type enterResponse,
    type ErrorResponse,
    type FactoryCollectRequest,
    type FactoryItem,
    type FactoryMergeResult,
    type GameStatePatch,
    type mapData,
    type orderData,
    type PendingBuildRequest,
    type PendingSandRequest,
    type PendingWarehouseRequest,
    type PieceJson,
    type PlayTestRequest,
    type powerResponse,
    type speedResponse,
    type StageResponse,
    type successResponse,
    type task,
    type task_point,
} from '../Config/types';
import { IDataModel } from '../../FrameWork/IDataModel';

type StageTipOptions = {
    showClose?: boolean;
    onPopupShown?: () => void;
    onFailed?: () => void;
};

type RequestDoubleClickOptions = {
    x: number;
    y: number;
    showRevoke?: boolean;
    sellType?: number;
};

type StaminaRestoredSubscribeSetting = {
    mainSwitch: boolean | null;
    templateStatus: 'accept' | 'reject' | 'ban' | 'filter' | 'unset' | 'unknown' | 'unsupported';
};

export type BoxOpenRequestContext = {
    x: number;
    y: number;
    sourceGuid: number;
    sourceItemId: number;
};

type GiftOrderAnimationState = {
    key: string;
    stage?: number;
    loading?: Promise<number | undefined>;
};

type GiftOrderSubmissionState = {
    orderGuid: number;
    endTime: number;
    remainingSeconds: number;
};

export default class GameDataModel extends IDataModel {
    public boardRecovering = false;
    public pendingShopBoardCell?: { x: number; y: number };
    private static readonly EnterInfoDailyRetryInterval = 5000;
    private heatfireConfirmRequest: object | null = null;
    private giftOrderAnimationState?: GiftOrderAnimationState;
    private giftOrderSubmission?: GiftOrderSubmissionState;
    private giftOrderAnimationRequest: Promise<unknown> = Promise.resolve();
    private enterGameRequestVersion = 0;
    private enterGameRequesting = false;
    private enterGameRefreshPending = false;
    private enterInfoRefreshState = {
        requesting: false,
        responseTime: 0,
        targetDay: 0,
        retryAfter: 0,
        dailyRefresh: false,
    };

    public clear(): void {
        this.boardRecovering = false;
        this.resetFactorySession();
        this.pendingShopBoardCell = undefined;
        this.enterGameRequestVersion++;
        this.enterGameRequesting = false;
        this.enterGameRefreshPending = false;
        // 换号/重建数据模型后，旧请求不能再向新页面派发回包。
        this.resetOrderPushSequences();
        this.pendingWarehouseRequests.clear();
        this.heatfireConfirmRequest = null;
        this.giftOrderAnimationState = undefined;
        this.giftOrderSubmission = undefined;
        this.giftOrderAnimationRequest = Promise.resolve();
        this.giftStackFirstTag = 0;
        this.enterInfoRefreshState = {
            requesting: false,
            responseTime: 0,
            targetDay: 0,
            retryAfter: 0,
            dailyRefresh: false,
        };
        super.clear();
    }

    private staminaRestoredSubscribeSetting: StaminaRestoredSubscribeSetting = {
        mainSwitch: null,
        templateStatus: 'unknown',
    };
    private staminaRestoredSubscribeRequestStarted = false;
    private staminaRestoredSubscribeAccepted = false;
    private staminaPowerThresholdCrossed = false;
    private staminaRestoredSubscribeCountAdded = false;
    private staminaRestoredSubscribeSessionId = 0;
    private initPower = 0;
    /** 当前登录期间已满足条件并触发上报的体力恢复订阅次数。 */
    public staminaRestoredSubscribeCountThisLogin = 0;

    constructor() {
        super();
        this.addUIEventListener(UIEventName.GameData_applyStatePatch, this.applyStatePatch, this);
        this.addUIEventListener(UIEventName.UIGame_setPower, this.onServerPowerChanged, this);
        this.addUIEventListener(
            UIEventName.GameData_testStaminaRestoredSubscribeResult,
            this.recordStaminaRestoredSubscribeTestResult,
            this,
        );
    }

    public resetStaminaRestoredSubscribeSession(): void {
        this.staminaRestoredSubscribeSessionId++;
        this.staminaRestoredSubscribeSetting = { mainSwitch: null, templateStatus: 'unknown' };
        this.staminaRestoredSubscribeRequestStarted = false;
        this.staminaRestoredSubscribeAccepted = false;
        this.staminaPowerThresholdCrossed = false;
        this.staminaRestoredSubscribeCountAdded = false;
        this.staminaRestoredSubscribeCountThisLogin = 0;
        this.initPower = PlayerManager.getInstance().getItemNum(Items.Power);
        console.warn('[GameDataModel] 登录初始体力记录', { initPower: this.initPower });
    }

    public setStaminaRestoredSubscribeSetting(setting: StaminaRestoredSubscribeSetting): void {
        this.staminaRestoredSubscribeSetting = { ...setting };
        const rejected =
            setting.mainSwitch === false ||
            setting.templateStatus === 'reject' ||
            setting.templateStatus === 'ban' ||
            setting.templateStatus === 'filter';
        if (rejected) {
            this.staminaRestoredSubscribeAccepted = false;
        } else if (setting.templateStatus === 'accept') {
            this.staminaRestoredSubscribeAccepted = true;
            this.tryAddStaminaRestoredSubscribeCount();
        }
    }

    public canRequestStaminaRestoredSubscribe(): boolean {
        const setting = this.staminaRestoredSubscribeSetting;
        return setting.templateStatus === 'accept' && setting.mainSwitch !== false;
    }

    public getStaminaRestoredSubscribeSessionId(): number {
        return this.staminaRestoredSubscribeSessionId;
    }

    public tryStartStaminaRestoredSubscribeRequest(): number | null {
        if (this.staminaRestoredSubscribeRequestStarted || !this.canRequestStaminaRestoredSubscribe()) {
            return null;
        }
        this.staminaRestoredSubscribeRequestStarted = true;
        return this.staminaRestoredSubscribeSessionId;
    }

    public recordStaminaRestoredSubscribeResult(sessionId: number, result: string): void {
        if (sessionId !== this.staminaRestoredSubscribeSessionId) {
            return;
        }
        this.staminaRestoredSubscribeRequestStarted = true;
        if (result === 'accept') {
            this.staminaRestoredSubscribeAccepted = true;
            this.tryAddStaminaRestoredSubscribeCount();
        }
    }

    private onServerPowerChanged(data: { newPower: number }): void {
        const serverPower = Number(data?.newPower);
        if (
            !Number.isFinite(serverPower) ||
            this.initPower < 100 ||
            serverPower >= 100 ||
            this.staminaPowerThresholdCrossed
        ) {
            return;
        }

        this.staminaPowerThresholdCrossed = true;
        console.warn('[GameDataModel] 服务器回报体力首次低于100', {
            initPower: this.initPower,
            serverPower,
            subscribed: this.staminaRestoredSubscribeAccepted,
        });
        this.tryAddStaminaRestoredSubscribeCount();
    }

    private tryAddStaminaRestoredSubscribeCount(): void {
        if (this.staminaRestoredSubscribeCountAdded) {
            console.warn('[GameDataModel] 本次登录已触发订阅次数上报，跳过重复请求');
            return;
        }
        if (!this.staminaRestoredSubscribeAccepted || !this.staminaPowerThresholdCrossed) {
            console.warn('[GameDataModel] 暂不上报体力恢复订阅次数', {
                subscribeAccepted: this.staminaRestoredSubscribeAccepted,
                powerThresholdCrossed: this.staminaPowerThresholdCrossed,
            });
            return;
        }
        this.addStaminaRestoredSubscribeCount();
    }

    private recordStaminaRestoredSubscribeTestResult(result: string): void {
        if (result !== 'accept' || this.staminaRestoredSubscribeCountAdded) {
            return;
        }
        this.staminaRestoredSubscribeRequestStarted = true;
        this.staminaRestoredSubscribeAccepted = true;
        this.tryAddStaminaRestoredSubscribeCount();
    }

    private addStaminaRestoredSubscribeCount(): void {
        this.staminaRestoredSubscribeCountAdded = true;
        this.staminaRestoredSubscribeCountThisLogin = 1;
        this.initPower = 0;
        this.reportStaminaRestoredSubscribeCount();
    }

    private reportStaminaRestoredSubscribeCount(): void {
        const msgId = NetRequestCode.StaminaRestoredSubscribe;
        console.warn('[GameDataModel] 发送体力恢复订阅次数上报', { msgId });
        HttpManager.Instance.request<unknown, {}>(
            {
                msgId,
                param: {},
            },
            () => {
                console.warn('[GameDataModel] 体力恢复订阅次数上报成功', { msgId });
            },
            response => {
                console.error('[GameDataModel] 体力恢复订阅次数上报失败：', response);
            },
        );
    }

    /** 当前棋盘数据：二维数组 [y][x]，来自 tbBoard + maps/grids */
    public board: PieceJson[][] = [];
    /** “购买泡泡道具”操作的 gitemid（用于从倒计时列表移除） */
    public buyGid: number = 0; //气泡购买的道具id
    public TbGeneratorData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorData(); //生成器
    public TbAir = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbAirplane(); //空投表
    public get TbAirList() {
        return ServiceLocator.get<IJsonService>(ServiceName.Json).getTbAirplaneList(); //空投表
    }
    /** 配表：全局表*/
    public get TbGlobal() {
        return ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData(); //全局表
    }
    /** 配表：棋盘格子（tbBoard），用于 guid <-> pos 互查 */
    public TbBoardData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBoardData(); //棋盘表
    /** 配表：道具（tbItem），包含等级/图集/价格等 */
    public TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData(); //道具表
    public TbSpeed = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSpeed(); //倍速表
    public TbIce = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbIce(); //冰块表
    public TbBubble = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBubble(); //泡泡表
    public TbLevel = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLevel(); //等级表
    public get TbGem_costList() {
        return ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGem_costList(); //加速消耗宝石表
    }
    public pendingSellShowRevoke = false;
    private recallRequesting = false;
    /** 玩家运行态数据（maps/storeData/orderData/...） */
    public playerManager = PlayerManager.getInstance();
    public jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
    public itemId: number = 0; //购买的道具id

    /** 最近一次操作的格子变更集合（key = `${y}-${x}`） */
    public gameChangeArr?: Map<string, PieceJson>;
    //X轴坐标数组（用于生成中心坐标系）
    public xPosArr: number[] = [];
    //Y轴坐标数组（用于生成中心坐标系）
    public yPosArr: number[] = [];

    /** 当前正在结算的订单 guid（用于回包后更新订单列表） */
    public overOder: number = 0; //完成的订单id
    private pendingOrderBoardCellsByOrderGuid = new Map<number, Set<string>>();
    private pendingMoveBoardCellsByRequestId = new Map<number, Set<string>>();
    /** 普通仓库取出锁目的格，工厂收取锁源格。 */
    private pendingWarehouseRequests = new Map<number, PendingWarehouseRequest>();
    private factoryOpenState?: boolean;
    private readonly factoryUnlockGrids = new Set<number>();
    private factoryCounts = new Map<number, number>();
    // 收取时记录预加后的显示数量，合成时仅锁定材料，不预扣库存。
    private factoryPending = new Map<number, number | undefined>();
    private warehouseQueryVersion = 0;
    private factoryInventoryVersion = 0;
    private readonly factoryBagPatchIds = new Set<string>();
    private waitingFactoryReward = false;
    /** 普通宝箱等待开箱回包时，源格禁止再次操作。 */
    public pendingBoxOpenRequest?: BoxOpenRequestContext;
    /** 沙漏等待回包时按实例锁定源格，其他格子仍可操作。 */
    public pendingSandRequests = new Map<number, PendingSandRequest>();

    public pendingBuildRequests = new Map<number, PendingBuildRequest>();
    public buildRequestIdSeed = 0;

    public buildAutoId: number = 0; //自动生成器的道具id
    public buildAutoSourcePos?: { x: number; y: number }; //自动生成器本次出货的起飞格

    private pendingHeartbeats = 0;

    // 转场期间倒计时也会到期，不能依赖页面收到最后一次 tick 才解锁。
    public get powerLock(): boolean {
        return this.pendingHeartbeats > 0 || this.playerManager.getItemDeadline(Items.Power) !== undefined;
    }

    public boxOpenPos: number[] = [-1, -1];

    public onTipDetailItemid: number = 0; //点击详情的id
    //
    private currGamePos: number[] = [-1, -1]; //x,y
    public maps: mapData[] = []; //地图数据

    public storeData: mapData[] = []; //仓库数据
    private storeItemCounts = new Map<number, number>();
    public TaskReward: number[] = []; //订单奖励任务完成情况 //gitemid
    public airNum: number = 0; //空投数量
    public airTime: number = 0; //空投时间戳
    public airTag: number = 0; //空投tag
    public superTimes: number = 0; //超能次数.. 是否第一次开启八倍速引导 0未开启过 1 开启过
    public store_count = 0; //解锁仓库数量
    public orderData: orderData[] = []; //订单数据
    public orderDataVersion = 0;
    private latestOrderPushSequence = 0;
    private readonly orderPushSequences = new Map<string, number>();
    private orderNeedItemIds = new Set<number>();
    private orderNeedFiveStarVisible = false;
    public orderTime: number = 0; //订单数据
    public bagNum = 0; //背包数量
    public bagId = 0; //背包道具id
    public gameMoreIconMaxNum = 15; //通用多图标飞行动画最大显示数量

    public good_feedback = 0; //笑脸个数
    public heatfireTimes: number = 0; //火焰狂热时间
    public heatfireCount: number = 0; //火焰狂热领取的数量
    public heatfireTag: number = 0; //火焰狂热领取挡位 1-3
    public heatfireFirstTag: number = 1; //火焰狂热首次弹窗 0：未弹出
    public giftStackFirstTag = 0; //礼物活动首次详情待展示标记，仅当前登录期间保存
    public tipDeatilLevel: number = 0; //详情页棋子等级
    public saleBubbleEndTime: number = 0; //打折的结束时间
    public saleBubbleStartTime: number = 0; //打折的开启时间
    public fiveStarTimes: number = 0; //浣熊订单五星卡截止时间
    public fiveStarTag: number = 0; //浣熊订单五星卡 是否弹窗 0：没有

    public carnivalTimes: number = 0; //能量狂欢截止时间
    public carnivalTag: number = 0; //能量狂欢 是否弹窗 0：没有
    public cardCarnivalTimes: number = 0; //卡包狂欢截止时间
    public cardCarnivalTag: number = 0; //卡包狂欢 是否弹窗 0：没有

    public oldCoinNum = 0; //上一次金币数量，用于判断增加还是减少

    public oldGemNum = 0; //上一次宝石数量，用于判断增加还是减少

    public jiaoseName: string = ''; //角色名字

    public jiaoseAnimNode?: cc.Node; //角色动画节点

    public fiveStarNode?: cc.Node; // 浣熊订单节点

    public bubbleCount: number = 0; //看广告气泡次数

    public buildCount: number = 0; //看广告生成器次数

    public taskInfo: task[] = []; //当前每日任务

    public taskPoint!: task_point; //任务参数
    private taskLevel = 0;

    public maxfeedback: number = 0; //最大笑脸个数

    //期盼信息
    privateoard: PieceJson[][] = [];

    //棋盘内上一个聚焦的节点
    private prevGamePos: number[] = [-1, -1]; //x,y
    //当前是否是打折
    public isSale: boolean = false;

    public setPrevGamePos(newX: number, newY: number) {
        this.prevGamePos.length = 0;
        this.prevGamePos.push(newX);
        this.prevGamePos.push(newY);
    }
    public getPrevGamePos() {
        return this.prevGamePos;
    }
    public setXPosArr(data: number[]) {
        this.xPosArr = data;
    }
    public getXPosArr() {
        return this.xPosArr;
    }

    public setYPosArr(data: number[]) {
        this.yPosArr = data;
    }
    public getYPosArr() {
        return this.yPosArr;
    }
    public setBoard(data: PieceJson[][]) {
        this.board = data;
    }
    public getBoard() {
        return this.board;
    }

    private getPendingOrderBoardCellKey(x: number, y: number) {
        return `${x}-${y}`;
    }

    public reservePendingOrderBoardCells(orderGuid: number, cells: { x: number; y: number }[]) {
        if (!orderGuid) {
            return;
        }

        const keys = new Set<string>();
        (cells || []).forEach(cell => {
            if (!cell || cell.x < 0 || cell.y < 0) {
                return;
            }
            keys.add(this.getPendingOrderBoardCellKey(cell.x, cell.y));
        });
        if (keys.size > 0) {
            this.pendingOrderBoardCellsByOrderGuid.set(orderGuid, keys);
        } else {
            this.pendingOrderBoardCellsByOrderGuid.delete(orderGuid);
        }
    }

    public addPendingOrderBoardCells(orderGuid: number, cells: { x: number; y: number }[]) {
        if (!orderGuid) {
            return;
        }

        const keys = this.pendingOrderBoardCellsByOrderGuid.get(orderGuid) || new Set<string>();
        (cells || []).forEach(cell => {
            if (!cell || cell.x < 0 || cell.y < 0) {
                return;
            }
            keys.add(this.getPendingOrderBoardCellKey(cell.x, cell.y));
        });
        if (keys.size > 0) {
            this.pendingOrderBoardCellsByOrderGuid.set(orderGuid, keys);
        }
    }

    public clearPendingOrderBoardCells(orderGuid: number) {
        this.pendingOrderBoardCellsByOrderGuid.delete(orderGuid);
    }

    public clearAllPendingOrderBoardCells() {
        this.pendingOrderBoardCellsByOrderGuid.clear();
    }

    public isPendingOrderBoardCell(x: number, y: number, exceptOrderGuid?: number) {
        const key = this.getPendingOrderBoardCellKey(x, y);
        let pending = false;
        this.pendingOrderBoardCellsByOrderGuid.forEach((keys, orderGuid) => {
            if (orderGuid !== exceptOrderGuid && keys.has(key)) {
                pending = true;
            }
        });
        return pending;
    }

    public reservePendingMoveBoardCells(requestId: number, cells: { x: number; y: number }[]) {
        if (!requestId) {
            return;
        }

        const keys = new Set<string>();
        (cells || []).forEach(cell => {
            if (!cell || cell.x < 0 || cell.y < 0) {
                return;
            }
            keys.add(this.getPendingOrderBoardCellKey(cell.x, cell.y));
        });
        if (keys.size > 0) {
            this.pendingMoveBoardCellsByRequestId.set(requestId, keys);
        }
    }

    /** Only call after the adapter has drained all in-flight board mutations. */
    public clearRequestsAfterRuntimeRecovery(): void {
        this.pendingBuildRequests.clear();
        this.pendingSandRequests.clear();
        this.pendingWarehouseRequests.clear();
        this.pendingShopBoardCell = undefined;
        this.pendingBoxOpenRequest = undefined;
        this.recallRequesting = false;
        this.clearAllPendingMoveBoardCells();
        this.clearAllPendingOrderBoardCells();
    }

    public clearPendingMoveBoardCells(requestId: number) {
        this.pendingMoveBoardCellsByRequestId.delete(requestId);
    }

    public clearAllPendingMoveBoardCells() {
        this.pendingMoveBoardCellsByRequestId.clear();
    }

    public isPendingMoveBoardCell(x: number, y: number) {
        const key = this.getPendingOrderBoardCellKey(x, y);
        let pending = false;
        this.pendingMoveBoardCellsByRequestId.forEach(keys => {
            if (keys.has(key)) {
                pending = true;
            }
        });
        return pending;
    }

    public resetFactorySession(): void {
        this.factoryOpenState = undefined;
        this.factoryUnlockGrids.clear();
        this.factoryCounts.clear();
        this.factoryPending = new Map<number, number | undefined>();
        this.warehouseQueryVersion++;
        this.factoryInventoryVersion++;
        this.factoryBagPatchIds.clear();
        this.waitingFactoryReward = false;
    }

    public get factoryOpen(): boolean {
        return this.factoryOpenState === true;
    }

    public get factoryStatusKnown(): boolean {
        return this.factoryOpenState !== undefined;
    }

    public setFactoryOpen(open: boolean): void {
        if (!open) this.factoryUnlockGrids.clear();
        if (this.factoryOpenState === open && !this.factoryUnlockGrids.size) return;
        this.factoryOpenState = open;
        this.emitUI(UIEventName.UIGame_factoryOpenChanged);
    }

    public applyFactoryOpen(open: boolean, unlocked: number[]): void {
        if (open) unlocked.forEach(guid => this.factoryUnlockGrids.add(guid));
        this.setFactoryOpen(open);
        this.queryWarehouse();
    }

    /** 建盘前只记格号，等主棋盘就绪后用最新棋子和遮罩校验。 */
    public unlockFactoryMaterials(): { x: number; y: number }[] {
        const changed: { x: number; y: number }[] = [];
        if (!this.factoryOpen || !this.factoryUnlockGrids.size) return changed;
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const unlocked = new Set<number>();
        this.factoryUnlockGrids.forEach(guid => {
            const pos = this.TbBoardData.get(guid)?.pos;
            if (!pos) return;
            const [y, x] = pos.split('-').map(Number);
            const cell = this.board[y]?.[x];
            if (cell?.mask !== 1 || !json.isFactoryMaterial(cell.item)) return;
            cell.mask = 0;
            unlocked.add(guid);
            changed.push({ x, y });
        });
        this.factoryUnlockGrids.clear();
        if (changed.length) {
            this.playerManager.grids = this.playerManager.grids.filter(grid => !unlocked.has(grid.guid));
        }
        return changed;
    }

    /** 查询可被后发查询或开放通知取代。查询期间有收取/合成落地时重新取全量，避免回滚库存。 */
    public queryWarehouse(): void {
        const query = ++this.warehouseQueryVersion;
        const inventory = this.factoryInventoryVersion;
        const store = this.storeData;
        const capacity = this.store_count;
        HttpManager.Instance.request<successResponse, {}>(
            { msgId: NetRequestCode.warehouse, param: {} },
            data => {
                if (query !== this.warehouseQueryVersion) return;
                if (store === this.storeData && capacity === this.store_count) {
                    const items = this.normalizeMapDataList(data['store']);
                    this.setStoreData(items.sort((a, b) => a['index'] - b['index']));
                    if (data['store_count'] !== null && data['store_count'] !== undefined) {
                        this.setStoreNum(data['store_count']);
                    }
                    this.emitUI(UIEventName.UIGame_WarehouseDataChanged);
                }
                if (inventory !== this.factoryInventoryVersion) {
                    this.queryWarehouse();
                    return;
                }
                this.applyFactorySnapshot(data);
            },
            error => {
                if (query !== this.warehouseQueryVersion) return;
                this.showFactoryError(error);
            },
        );
    }

    public applyFactorySnapshot(data: successResponse): void {
        const open = data['factory_open'];
        const items = data['factory_items'];
        if (open === 0 || open === 1) this.setFactoryOpen(open === 1);
        if (Array.isArray(items) && this.updateFactoryCounts(items, true)) {
            this.emitUI(UIEventName.UIGame_factoryInventoryChanged);
        }
    }

    private updateFactoryCounts(items: FactoryItem[], replace: boolean): boolean {
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const next = replace ? new Map<number, number>() : new Map(this.factoryCounts);
        for (const item of items) {
            const id = item?.['id'];
            const count = item?.['num'] ?? 0;
            if (!id || !Number.isSafeInteger(count) || count < 0) return false;
            if (!json.isFactoryMaterial(id)) continue;
            if (count === 0) next.delete(id);
            else next.set(id, count);
        }
        this.factoryCounts = next;
        this.factoryInventoryVersion++;
        return true;
    }

    public getFactoryCount(id: number): number {
        return this.factoryPending.get(id) ?? this.factoryCounts.get(id) ?? 0;
    }

    public hasMergeableFactoryItem(group: FactorySeries): boolean {
        // 红点按显示库存判断，合成按钮仍需等收取请求结束。
        return this.factoryOpen && group.generators.some(item => item !== group.goal && this.getFactoryCount(item.id) >= 2);
    }

    public isFactoryItemPending(id: number): boolean {
        return this.factoryPending.has(id);
    }

    public canMergeFactoryItem(id: number): boolean {
        if (!this.factoryOpen || this.getFactoryCount(id) < 2 || this.isFactoryItemPending(id)) return false;
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const next = json.getItemsData().get(id)?.update;
        return !!next && json.isFactoryMaterial(id);
    }

    public requestFactoryCollect(
        request: FactoryCollectRequest,
        onResult: (success: boolean, error?: ErrorResponse) => void,
    ): void {
        const { guid, gitemid, itemId } = request;
        const pending = this.factoryPending;
        if (!this.factoryOpen || pending.has(itemId) || !this.jsonService.isFactoryMaterial(itemId)) {
            onResult(false);
            return;
        }
        pending.set(itemId, this.getFactoryCount(itemId) + 1);
        let settled = false;
        const finish = (success: boolean, error?: ErrorResponse): void => {
            if (settled || this.factoryPending !== pending) return;
            settled = true;
            pending.delete(itemId);
            try {
                this.emitUI(UIEventName.UIGame_factoryInventoryChanged);
                if (!success) this.recoverFactoryRequest(NetRequestCode.factoryCollect, error);
            } finally {
                onResult(success, error);
            }
        };
        const collected = (data: { maps?: mapData[]; factory_item?: FactoryItem }): void => {
            if (settled || this.factoryPending !== pending) return;
            const removal = data['maps']?.find(item => item['gitemid'] === gitemid);
            const stock = data['factory_item'];
            if (
                removal?.['state'] !== 2 ||
                (removal['guid'] ?? 0) !== 0 ||
                (removal['num'] ?? 0) !== 0 ||
                stock?.['id'] !== itemId ||
                !this.updateFactoryCounts([stock], false)
            ) {
                finish(false);
                return;
            }
            this.applyStatePatch({ maps: [{ ...removal, 'guid': 0 }] });
            finish(true);
        };
        try {
            this.emitUI(UIEventName.UIGame_factoryInventoryChanged);
            HttpManager.Instance.request(
                { msgId: NetRequestCode.factoryCollect, param: { 'source': guid, 'item': gitemid } },
                collected,
                error => finish(false, error),
            );
        } catch {
            finish(false);
        }
    }

    public get factoryRewardPending(): boolean {
        return this.waitingFactoryReward;
    }

    public recordFactoryBagPatch(requestId: string): void {
        if (requestId) this.factoryBagPatchIds.add(requestId);
    }

    public requestFactoryMerge(id: number): void {
        if (!this.canMergeFactoryItem(id)) return;
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const targetId = json.getItemsData().get(id).update;
        // 跨卡片的互斥只在提交时检查，切换系列时不把无关按钮渲染成禁用状态。
        if (this.isFactoryItemPending(targetId) || this.factoryRewardPending) return;
        const terminal = !json.isFactoryMaterial(targetId);
        const pending = this.factoryPending;
        pending.set(id, undefined);
        pending.set(targetId, undefined);
        if (terminal) {
            this.factoryBagPatchIds.clear();
            this.waitingFactoryReward = true;
        }
        let settled = false;
        const release = (): void => {
            settled = true;
            pending.delete(id);
            pending.delete(targetId);
            if (terminal) this.waitingFactoryReward = false;
            this.emitUI(UIEventName.UIGame_factoryInventoryChanged, id);
        };
        const failed = (error?: ErrorResponse): void => {
            if (settled || this.factoryPending !== pending) return;
            release();
            this.recoverFactoryRequest(NetRequestCode.factoryMerge, error);
            if (terminal) this.emitUI(UIEventName.UIGame_setBag);
        };
        const merged = (data: { factory_items?: FactoryItem[]; show_items?: FactoryItem[] }): void => {
            if (settled || this.factoryPending !== pending) return;
            const items = data['factory_items'];
            if (
                !items?.some(item => item['id'] === id) ||
                (!terminal && !items.some(item => item['id'] === targetId)) ||
                !this.updateFactoryCounts(items, false)
            ) {
                failed();
                return;
            }
            // 只有首个可产出生成器走通用奖励弹窗，中间等级只播放卡片升阶。
            const result: FactoryMergeResult = { targetId, rewards: [] };
            if (terminal) {
                for (const item of data['show_items'] || []) {
                    if (item['id'] === targetId && item['num'] > 0) {
                        result.rewards.push({ id: targetId, num: item['num'] });
                    }
                }
                if (!this.factoryBagPatchIds.has(LegacyApiAdapter.getResponseRequestId(data))) {
                    this.netEnterInfo();
                }
            }
            release();
            this.emitUI(UIEventName.UIGame_factoryMerged, result);
            if (terminal && !result.rewards.length) this.emitUI(UIEventName.UIGame_setBag);
        };
        try {
            this.emitUI(UIEventName.UIGame_factoryInventoryChanged, id);
            HttpManager.Instance.request({ msgId: NetRequestCode.factoryMerge, param: { 'id': id } }, merged, failed);
        } catch {
            failed();
        }
    }

    private showFactoryError(error: ErrorResponse): void {
        if (error['code'] === 10006) {
            this.emitUI(UIEventName.UIRoot_retryLogin);
        } else if (!error.suppressTip && error['msg']) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: error['msg'], error });
        }
    }

    private recoverFactoryRequest(msgId: string, error?: ErrorResponse): void {
        if (error) this.showFactoryError(error);
        if (error?.['code'] === 10006) return;
        this.queryWarehouse();
        if (error?.['code'] === 30000) return;
        this.netEnterInfo();
        // 收取由持有源格的 GameCreate 先停飞行、解锁，再刷新棋盘。
        if (msgId === NetRequestCode.factoryMerge && error?.['code'] !== 93007) {
            this.emitUI(UIEventName.UIGame_refreshBoard);
        }
    }

    public reservePendingWarehouseRequest(request: PendingWarehouseRequest): boolean {
        if (this.pendingWarehouseRequests.has(request.gitemid) || this.isPendingBoardActionCell(request.x, request.y)) {
            return false;
        }
        for (const pending of Array.from(this.pendingWarehouseRequests.values())) {
            if (pending.dest === request.dest) {
                return false;
            }
        }
        this.pendingWarehouseRequests.set(request.gitemid, request);
        return true;
    }

    public finishPendingWarehouseRequest(request: PendingWarehouseRequest): boolean {
        if (this.pendingWarehouseRequests.get(request.gitemid) !== request) {
            return false;
        }
        this.pendingWarehouseRequests.delete(request.gitemid);
        return true;
    }

    /** 取出成功必须同时携带有效状态和展示数据，且仍是本次棋子与目的格。 */
    public validateWarehousePullOutResponse(data: successResponse, request: PendingWarehouseRequest): mapData[] {
        const fields = ['maps', 'show_maps'] as const;
        const lists = fields.map(field => {
            const raw = data?.[field];
            if (!Array.isArray(raw) || raw.length === 0) {
                throw new Error(`pullout ${field} must be a non-empty array`);
            }
            const maps = this.normalizeMapDataList(raw);
            for (const map of maps) {
                if (
                    !Number.isSafeInteger(map['gitemid']) ||
                    map['gitemid'] <= 0 ||
                    map['gitemid'] !== request.gitemid
                ) {
                    throw new Error(`pullout ${field} gitemid does not match request`);
                }
                if (!Number.isSafeInteger(map['guid']) || map['guid'] <= 0 || map['guid'] !== request.dest) {
                    throw new Error(`pullout ${field} guid must match the non-zero destination`);
                }
                if (!Number.isSafeInteger(map['id']) || map['id'] <= 0) {
                    throw new Error(`pullout ${field} item id is invalid`);
                }
            }
            return maps;
        });
        const maps = lists[0];
        const showMaps = lists[1];
        if (maps.length !== 1 || showMaps.length !== 1 || maps[0]['id'] !== showMaps[0]['id']) {
            throw new Error('pullout maps and show_maps must describe the same single item');
        }
        return showMaps;
    }

    public isPendingBoardActionCell(x: number, y: number, exceptOrderGuid?: number) {
        if (this.boardRecovering) {
            return true;
        }
        let sandPending = false;
        this.pendingSandRequests.forEach(request => {
            if (request.x === x && request.y === y) {
                sandPending = true;
            }
        });
        let warehousePending = false;
        this.pendingWarehouseRequests.forEach(request => {
            if (request.x === x && request.y === y) {
                warehousePending = true;
            }
        });
        return (
            sandPending ||
            warehousePending ||
            (this.pendingShopBoardCell?.x === x && this.pendingShopBoardCell?.y === y) ||
            (this.pendingBoxOpenRequest?.x === x && this.pendingBoxOpenRequest?.y === y) ||
            this.isPendingOrderBoardCell(x, y, exceptOrderGuid) ||
            this.isPendingMoveBoardCell(x, y)
        );
    }
    public setBagNum(data: number) {
        const value = Number(data);
        this.bagNum = isNaN(value) ? 0 : value;
    }
    public setBagId(data: number) {
        const value = Number(data);
        this.bagId = isNaN(value) ? 0 : value;
    }

    private applyStatePatch(data: GameStatePatch) {
        if (data.menus) {
            this.setOrderData(data.menus);
            this.emitUI(UIEventName.UIGame_refreshOrder);
        }
        if (data.bagCount !== undefined) {
            this.setBagNum(data.bagCount);
        }
        if (data.bagId !== undefined) {
            this.setBagId(data.bagId);
        }
        if (!data.maps) {
            return;
        }

        const map = this.maps;
        data.maps.forEach((element: mapData) => {
            const patch = this.normalizeMapDataPatch(element);
            const hasGuid = Object.prototype.hasOwnProperty.call(patch, 'guid');
            if (hasGuid && patch['guid'] === 0) {
                const foundIndex = map.findIndex((v: mapData) => v['gitemid'] === patch['gitemid']);
                if (foundIndex !== -1) {
                    map.splice(foundIndex, 1);
                }
                return;
            }

            const foundItem = map.find((v: mapData) => {
                if (patch['gitemid']) {
                    return v['gitemid'] === patch['gitemid'];
                }
                return !!patch['guid'] && v['guid'] === patch['guid'];
            });
            if (foundItem) {
                Object.assign(foundItem, patch);
            } else {
                map.push(this.normalizeMapData(element));
            }
        });
        this.setMaps(map);
    }

    public setBubbleCount(data: number) {
        this.bubbleCount = data;
    }
    public setBuildCount(data: number) {
        this.buildCount = data;
    }

    private getWeekFailTipStorageKey(): string {
        return `taskWeekFail:${this.playerManager.netType}:${this.playerManager.role_id}`;
    }

    public shouldShowWeekFailTip(season: number = Number(this.taskPoint?.['season'])): boolean {
        if (!Number.isFinite(season) || season <= 0 || season !== Number(this.taskPoint?.['season'])) {
            return false;
        }
        // 入局时可能仍是上一周期的扣星标记，只认 task/info 结算后的结果。
        const lostStar = Number(this.taskPoint?.['last_star']) === 1;
        return lostStar && localStorage.getItem(this.getWeekFailTipStorageKey()) !== String(season);
    }

    public markWeekFailTipShown(season: number): void {
        if (!Number.isFinite(season) || season <= 0 || season !== Number(this.taskPoint?.['season'])) {
            return;
        }
        localStorage.setItem(this.getWeekFailTipStorageKey(), String(season));
    }

    public setMaxfeedback(data: number) {
        const value = this.normalizeFeedbackProgress(data);
        if (value !== undefined) {
            this.maxfeedback = value;
        }
    }
    public setGood_feedback(data: number) {
        const value = this.normalizeFeedbackProgress(data);
        if (value === undefined) {
            return;
        }
        this.good_feedback = value;
        this.emitUI(UIEventName.UIGame_setFeedBack);
    }
    public applyFeedbackRewardProgress(data: enterResponse) {
        const maxFeedback = this.normalizeFeedbackProgress(data['max_good_feedback']);
        const goodFeedback = this.normalizeFeedbackProgress(data['good_feedback']);
        if (maxFeedback !== undefined) {
            this.setMaxfeedback(maxFeedback);
        }
        if (goodFeedback !== undefined || maxFeedback !== undefined) {
            this.setGood_feedback(goodFeedback ?? this.good_feedback);
        }
    }

    private normalizeFeedbackProgress(data: unknown): number | undefined {
        if (typeof data !== 'number' && typeof data !== 'string') {
            return undefined;
        }
        if (typeof data === 'string' && data.trim() === '') {
            return undefined;
        }
        const value = Number(data);
        return Number.isFinite(value) ? value : undefined;
    }

    public setStoreNum(num: number) {
        this.store_count = num;
    }

    public setOrderData(data: orderData[], isCover: boolean = false): void {
        this.mergeOrderData(this.normalizeOrderDataList(data), isCover);
    }

    private mergeOrderData(orders: orderData[], isCover: boolean, sequence: number = 0): void {
        this.orderDataVersion++;
        const byId = new Map<number, orderData>();
        const byGuid = new Map<number, orderData>();
        for (const order of orders) {
            if (order['id']) byId.set(order['id'], order);
            byGuid.set(order['guid'], order);
            if (sequence > 0) this.recordOrderPushSequence(order, sequence);
        }
        // 同批重复时保留最后一条。先建索引再合并，换 guid 时不受回包顺序影响。
        const orderDataList = orders.filter(
            order => byGuid.get(order['guid']) === order && (!order['id'] || byId.get(order['id']) === order),
        );
        for (const oldOrder of this.orderData) {
            const order = (oldOrder['id'] && byId.get(oldOrder['id'])) || byGuid.get(oldOrder['guid']);
            if (!order) {
                if (!isCover) orderDataList.push(oldOrder);
                continue;
            }
            if (sequence > 0) this.recordOrderPushSequence(oldOrder, sequence);
            // 同 guid 换 id 是新单，不能继承旧倒计时。旧协议缺 id 时按 guid 保留已知标识。
            if (order['id'] && order['id'] !== oldOrder['id']) continue;
            if (!order['id'] && oldOrder['id']) order['id'] = oldOrder['id'];
            if (
                !isCover &&
                order['type'] === OrderType.Gift &&
                oldOrder['type'] === OrderType.Gift &&
                order['end_time'] === undefined
            ) {
                order['end_time'] = oldOrder['end_time'];
            }
        }
        orderDataList.sort((a, b) => b['guid'] - a['guid']);
        this.orderData = orderDataList.filter(order => !this.isGiftOrderExpired(order));
        this.rebuildOrderNeedItemIds();
        this.emitUI(UIEventName.GameData_orderMenuUpdated);
    }

    public resetOrderPushSequences(): void {
        this.latestOrderPushSequence = 0;
        this.orderPushSequences.clear();
    }

    private recordOrderPushSequence(order: orderData, sequence: number): void {
        this.orderPushSequences.set(`guid:${order['guid']}`, sequence);
        if (order['id']) {
            this.orderPushSequences.set(`id:${order['id']}`, sequence);
        }
    }

    public applyPushedOrders(menus: unknown, sequence: number): void {
        this.latestOrderPushSequence = Math.max(this.latestOrderPushSequence, sequence);
        const orders = this.normalizeOrderDataList(menus).filter(order => {
            const guidSequence = this.orderPushSequences.get(`guid:${order['guid']}`) || 0;
            const idSequence = this.orderPushSequences.get(`id:${order['id']}`) || 0;
            return sequence <= 0 || sequence > Math.max(guidSequence, idSequence);
        });
        if (orders.length > 0) {
            this.mergeOrderData(orders, false, sequence);
            this.emitUI(UIEventName.UIGame_refreshOrder);
        }
    }

    public completeOrderData(order: orderData | undefined): void {
        if (!order) {
            return;
        }
        const currentOrder = this.orderData.find(value => value['guid'] === order['guid']);
        // 同 guid 的新订单可能已经由推送替换，不能按旧请求将它删除。
        if (currentOrder?.['id'] && order['id'] && currentOrder['id'] !== order['id']) {
            return;
        }
        this.recordOrderPushSequence(currentOrder || order, this.latestOrderPushSequence);
        this.removeOrderData([order['guid']]);
    }

    private isFiveStarOrderActive() {
        const currentTime = Date.now() / 1000 + this.playerManager.getDiffTime();
        const endTime = Number(this.fiveStarTimes || 0);
        return endTime > 0 && endTime > currentTime;
    }

    public isGiftOrderExpired(order: orderData): boolean {
        if (order['type'] !== OrderType.Gift) {
            return false;
        }
        const endTime = Number(order['end_time'] || 0);
        const submission = this.giftOrderSubmission;
        if (submission?.orderGuid === order['guid'] && submission.endTime === endTime) {
            return false;
        }
        const currentTime = Date.now() / 1000 + this.playerManager.getDiffTime();
        return Number.isFinite(endTime) && endTime > 0 && currentTime >= endTime;
    }

    /** 最后一单发出请求后冻结显示与本地到期判断，结算仍以服务端回包为准。 */
    public beginGiftOrderSubmission(order: orderData): () => void {
        const stages = NetConfig.getInstance().giftStackData;
        const lastStage = stages[stages.length - 1];
        if (order['type'] !== OrderType.Gift || Number(lastStage?.['id']) !== order['guid']) {
            return () => {};
        }
        const remainingSeconds = this.getGiftOrderRemainingSeconds(order);
        if (!Number.isFinite(remainingSeconds) || remainingSeconds <= 0) {
            return () => {};
        }
        const submission: GiftOrderSubmissionState = {
            orderGuid: order['guid'],
            endTime: Number(order['end_time']),
            remainingSeconds,
        };
        this.giftOrderSubmission = submission;
        return () => {
            if (this.giftOrderSubmission === submission) this.giftOrderSubmission = undefined;
        };
    }

    public getGiftOrderRemainingSeconds(order: orderData): number {
        const submission = this.giftOrderSubmission;
        if (
            order['type'] === OrderType.Gift &&
            submission?.orderGuid === order['guid'] &&
            submission.endTime === Number(order['end_time'])
        ) {
            return submission.remainingSeconds;
        }
        return Math.max(0, Math.ceil(Number(order['end_time'] || 0) - this.playerManager.getCurrentServerTime()));
    }

    public markGiftOrderDetailShown(): void {
        this.giftStackFirstTag = 0;
    }

    private getGiftOrderAnimationKey(order?: orderData): string | undefined {
        if (order) {
            const endTime = Number(order['end_time']);
            if (
                order['type'] !== OrderType.Gift ||
                !Number.isFinite(endTime) ||
                endTime <= 0 ||
                this.isGiftOrderExpired(order) ||
                !this.orderData.some(
                    value =>
                        value['type'] === OrderType.Gift &&
                        value['guid'] === order['guid'] &&
                        Number(value['end_time']) === endTime,
                )
            )
                return undefined;
        }
        return `${this.playerManager.netType}:${this.playerManager.role_id}`;
    }

    public beginGiftOrderAnimationSession(): void {
        const key = this.getGiftOrderAnimationKey();
        if (!key) return;
        this.giftOrderAnimationState = { key };
        void this.loadGiftOrderAnimationStage();
    }

    private loadGiftOrderAnimationStage(): Promise<number | undefined> {
        const key = this.getGiftOrderAnimationKey();
        if (!key) return Promise.resolve(undefined);
        if (this.giftOrderAnimationState?.key !== key) this.giftOrderAnimationState = { key };
        const state = this.giftOrderAnimationState;
        if (state.stage !== undefined) return Promise.resolve(state.stage);
        if (state.loading) return state.loading;
        state.loading = this.requestGiftOrderAnimation({ state })
            .then(response => {
                if (this.giftOrderAnimationState !== state || this.getGiftOrderAnimationKey() !== key) return undefined;
                // 空字符串表示尚未播放；未知结构不覆盖档位。
                const value =
                    typeof response === 'object' && response !== null && 'animation_id' in response
                        ? response['animation_id']
                        : undefined;
                if (typeof value !== 'string' || !/^[0-5]?$/.test(value)) {
                    if (response !== undefined) console.warn('[GiftStackAnimation] 无法识别动画档位回包', response);
                    return undefined;
                }
                state.stage = value === '' ? 0 : Number(value);
                return state.stage;
            })
            .then(stage => {
                state.loading = undefined;
                return stage;
            });
        return state.loading;
    }

    public async getGiftOrderAnimationStage(order: orderData): Promise<number | undefined> {
        const state = this.giftOrderAnimationState;
        if (!state || this.getGiftOrderAnimationKey(order) !== state.key) return undefined;
        await state.loading;
        // 只等待读取/保存中的回包，不在弹窗里重新发起读取。
        await this.giftOrderAnimationRequest;
        if (this.giftOrderAnimationState !== state || this.getGiftOrderAnimationKey(order) !== state.key)
            return undefined;
        return state.stage;
    }

    public async resetGiftOrderAnimationStage(order: orderData): Promise<boolean> {
        const previous = await this.getGiftOrderAnimationStage(order);
        const state = this.giftOrderAnimationState;
        if (previous === undefined || !state) return false;
        const response = await this.requestGiftOrderAnimation({ order, state, animationId: '' });
        if (
            response === undefined ||
            this.giftOrderAnimationState !== state ||
            this.getGiftOrderAnimationKey() !== state.key
        )
            return false;
        state.stage = 0;
        return this.getGiftOrderAnimationKey(order) === state.key;
    }

    public async saveGiftOrderAnimationStage(order: orderData): Promise<void> {
        const stage = NetConfig.getInstance().giftStackData.findIndex(value => value['id'] === order['guid']) + 1;
        if (stage < 1 || stage > 5) return;
        const previous = await this.getGiftOrderAnimationStage(order);
        const state = this.giftOrderAnimationState;
        if (previous === undefined || previous >= stage || !state || this.getGiftOrderAnimationKey(order) !== state.key)
            return;
        const response = await this.requestGiftOrderAnimation({ order, state, animationId: String(stage) });
        if (
            response !== undefined &&
            this.giftOrderAnimationState === state &&
            this.getGiftOrderAnimationKey() === state.key
        )
            state.stage = stage;
    }

    private requestGiftOrderAnimation(options: {
        order?: orderData;
        state: GiftOrderAnimationState;
        animationId?: string;
    }): Promise<unknown> {
        const { order, state, animationId } = options;
        // 读取和保存共用队列，避免快速关闭/交单后旧档位的保存晚于新档位。
        const request = this.giftOrderAnimationRequest
            .then(() => {
                if (
                    this.giftOrderAnimationState !== state ||
                    this.getGiftOrderAnimationKey(order) !== state.key ||
                    (animationId !== undefined && animationId !== '' && Number(animationId) <= (state.stage ?? -1))
                )
                    return undefined;
                return new Promise<unknown>(resolve => {
                    HttpManager.Instance.request<unknown, { 'animation_id'?: string }>(
                        {
                            msgId: NetRequestCode.giftstackanimation,
                            param: animationId === undefined ? {} : { 'animation_id': animationId },
                        },
                        response => resolve(response),
                        (error: ErrorResponse) => {
                            console.error('[GiftStackAnimation] 动画档位请求失败', error);
                            resolve(undefined);
                        },
                    );
                });
            })
            .catch((error: unknown) => {
                console.error('[GiftStackAnimation] 动画档位请求异常', error);
                return undefined;
            });
        this.giftOrderAnimationRequest = request;
        return request;
    }

    public getVisibleOrderData(data: orderData[] = this.orderData) {
        const fiveStarActive = this.isFiveStarOrderActive();
        return (data || []).filter(order =>
            order['type'] === OrderType.Gift
                ? !this.isGiftOrderExpired(order)
                : order['avatar'] !== OrderTypeAvatar.FIve || fiveStarActive,
        );
    }

    private rebuildOrderNeedItemIds() {
        this.orderNeedFiveStarVisible = this.isFiveStarOrderActive();
        this.orderNeedItemIds.clear();
        this.getVisibleOrderData().forEach((order: orderData) => {
            (order?.['bills'] || []).forEach(bill => {
                const itemId = Number(bill?.['bill_id'] || 0);
                if (itemId) {
                    this.orderNeedItemIds.add(itemId);
                }
            });
        });
    }

    public getOrderNeedItemIds() {
        // 到期可以没有新的 menus 回包；读取时同步失效，供标记和动画预测共用。
        if (this.orderNeedFiveStarVisible !== this.isFiveStarOrderActive()) {
            this.rebuildOrderNeedItemIds();
        }
        return this.orderNeedItemIds;
    }

    public hasOrderNeedItemChange(itemIds: number[]) {
        const orderNeedItemIds = this.getOrderNeedItemIds();
        return itemIds.some(itemId => orderNeedItemIds.has(Number(itemId || 0)));
    }

    public removeOrderData(orderGuids: number[]) {
        if (!Array.isArray(orderGuids) || orderGuids.length <= 0) {
            return;
        }
        this.orderDataVersion++;

        const orderGuidMap: Record<number, boolean> = {};
        orderGuids.forEach((guid: number) => {
            if (guid) {
                orderGuidMap[guid] = true;
            }
        });
        this.orderData = (this.orderData || []).filter((order: orderData) => !orderGuidMap[order['guid']]);
        this.rebuildOrderNeedItemIds();
    }

    public setOrderTime(data: number) {
        this.orderTime = data;
    }
    //设置空投数量
    public setAirNum(data: number) {
        this.airNum = data;
    }
    //设置空投tag
    public setAirTag(data: number) {
        this.airTag = data;
    }
    //设置空投时间戳
    public setAirTime(data: number) {
        if (data === 0) {
            this.airTime = 0;
            return;
        }
        this.airTime = data;
    }
    //设置super_times
    public setSuperTimes(data: number) {
        this.superTimes = data;
    }

    public setTaskReward(data: number) {
        if (data) {
            this.TaskReward.push(data);
        } else {
            this.TaskReward = [];
            this.TaskReward.length = 0;
        }
    }
    public canStoreBoardPiece(cell?: PieceJson): boolean {
        if (
            !cell ||
            (cell.type !== ChessType.Common && cell.type !== ChessType.luck && cell.type !== ChessType.superLuck)
        ) {
            return false;
        }
        const generator = this.TbGeneratorData.get(cell.item);
        const maxNum = Number(generator?.ttl_amount || 0);
        const currentTime = Date.now() / 1000 + this.playerManager.getDiffTime();
        return !(
            generator?.type === 4 &&
            maxNum > 0 &&
            Number(cell.num || 0) === maxNum &&
            Number(cell.end_time || 0) > currentTime
        );
    }

    public normalizeMapDataPatch(raw: unknown): mapData {
        const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const normalized = {} as mapData;

        if (source['end_time'] !== undefined) {
            normalized['end_time'] = Number(source['end_time'] ?? 0) || 0;
        }
        if (source['gitemid'] !== undefined) {
            normalized['gitemid'] = Number(source['gitemid'] ?? 0) || 0;
        }
        if (source['guid'] !== undefined) {
            normalized['guid'] = Number(source['guid'] ?? 0) || 0;
        }
        if (source['id'] !== undefined) {
            normalized['id'] = Number(source['id'] ?? 0) || 0;
        }
        if (source['num'] !== undefined) {
            normalized['num'] = Number(source['num'] ?? 0) || 0;
        }
        if (source['state'] !== undefined) {
            normalized['state'] = Number(source['state'] ?? 0) || 0;
        }
        if (source['index'] !== undefined) {
            normalized['index'] = Number(source['index'] ?? 0) || 0;
        }
        if (source['type'] !== undefined) {
            normalized['type'] = Number(source['type'] ?? 0) || 0;
        }
        if (source['board_id'] !== undefined) {
            normalized['board_id'] = Number(source['board_id'] ?? 0) || 0;
        }
        if (source['choose'] !== undefined) {
            normalized['choose'] = source['choose'] === true || source['choose'] === 1 || source['choose'] === '1';
        }
        if (source['mask'] !== undefined) {
            normalized['mask'] = Number(source['mask'] ?? 0) || 0;
        }
        if (source['shade'] !== undefined) {
            normalized['shade'] = Number(source['shade'] ?? 0) || 0;
        }
        return normalized;
    }

    public normalizeMapData(raw: unknown): mapData {
        const patch = this.normalizeMapDataPatch(raw);
        return {
            'end_time': patch['end_time'] ?? 0,
            'gitemid': patch['gitemid'] ?? 0,
            'guid': patch['guid'] ?? 0,
            'id': patch['id'] ?? 0,
            'num': patch['num'] ?? 0,
            'state': patch['state'] ?? 0,
            'index': patch['index'] ?? 0,
            'type': patch['type'] ?? 0,
            ...(patch['board_id'] !== undefined ? { 'board_id': patch['board_id'] } : {}),
            ...(patch['choose'] !== undefined ? { 'choose': patch['choose'] } : {}),
            ...(patch['mask'] !== undefined ? { 'mask': patch['mask'] } : {}),
            ...(patch['shade'] !== undefined ? { 'shade': patch['shade'] } : {}),
        };
    }

    public normalizeMapDataList(raw: unknown): mapData[] {
        return Array.isArray(raw) ? raw.map(item => this.normalizeMapData(item)) : [];
    }

    public normalizeMapDataPatchList(raw: unknown): mapData[] {
        return Array.isArray(raw) ? raw.map(item => this.normalizeMapDataPatch(item)) : [];
    }

    public normalizeOrderData(raw: unknown): orderData {
        const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const bills = Array.isArray(source['bills'])
            ? source['bills'].map(bill => {
                  const billSource = (bill && typeof bill === 'object' ? bill : {}) as Record<string, unknown>;
                  return {
                      'bill_id': Number(billSource['bill_id'] ?? 0) || 0,
                  };
              })
            : [];
        const showReward = Array.isArray(source['show_reward'])
            ? source['show_reward'].map(reward => {
                  const rewardSource = (reward && typeof reward === 'object' ? reward : {}) as Record<string, unknown>;
                  return {
                      'end_time': Number(rewardSource['end_time'] ?? 0) || 0,
                      'gitemid': Number(rewardSource['gitemid'] ?? 0) || 0,
                      'guid': Number(rewardSource['guid'] ?? 0) || 0,
                      'id': Number(rewardSource['id'] ?? 0) || 0,
                      'num': Number(rewardSource['num'] ?? 0) || 0,
                      'state': Number(rewardSource['state'] ?? 0) || 0,
                      'type': Number(rewardSource['type'] ?? 0) || 0,
                  };
              })
            : [];
        const id = Number(source['id']);
        return {
            'id': Number.isSafeInteger(id) && id > 0 ? id : 0,
            'guid': Number(source['guid'] ?? 0) || 0,
            'bills': bills,
            'show_reward': showReward,
            'state': Number(source['state'] ?? 0) || 0,
            'type': Number(source['type'] ?? 0) || 0,
            'smile': Number(source['smile'] ?? 0) || 0,
            'end_time': source['end_time'] === undefined ? undefined : Number(source['end_time'] ?? 0) || 0,
            'avatar': Number(source['avatar'] ?? 0) || 0,
            'chess_reward': Array.isArray(source['chess_reward'])
                ? source['chess_reward'].map(value => Number(value) || 0)
                : [],
        };
    }

    public normalizeOrderDataList(raw: unknown): orderData[] {
        return Array.isArray(raw) ? raw.map(item => this.normalizeOrderData(item)) : [];
    }

    public setStoreData(data: mapData[], userOperation: boolean = false) {
        const nextStoreData = Array.isArray(data) ? data : [];
        const nextItemCounts = new Map<number, number>();
        nextStoreData.forEach((item: mapData) => {
            const itemId = Number(item?.['id'] || 0);
            if (itemId) {
                nextItemCounts.set(itemId, (nextItemCounts.get(itemId) || 0) + 1);
            }
        });

        const changedItemIds: number[] = [];
        const allItemIds = new Set<number>();
        this.storeItemCounts.forEach((_, itemId) => allItemIds.add(itemId));
        nextItemCounts.forEach((_, itemId) => allItemIds.add(itemId));
        allItemIds.forEach(itemId => {
            if ((this.storeItemCounts.get(itemId) || 0) !== (nextItemCounts.get(itemId) || 0)) {
                changedItemIds.push(itemId);
            }
        });

        this.storeData = nextStoreData;
        this.storeItemCounts = nextItemCounts;
        if (changedItemIds.length > 0) {
            this.emitUI(UIEventName.UIGame_refreshOrder, { changedItemIds, userOperation });
        }
    }
    public setMaps(data: mapData[]) {
        this.maps = Array.isArray(data) ? data : [];
    }
    public setCurrGamePos(newX: number, newY: number) {
        this.currGamePos.length = 0;
        this.currGamePos.push(newX);
        this.currGamePos.push(newY);
    }
    public getCurrGamePos() {
        return this.currGamePos;
    }
    //设置heatfire_times
    public setHeatfireTimes(data: number) {
        this.heatfireTimes = data;
    }
    //设置heatfire_count
    public setHeatfireCount(data: number) {
        this.heatfireCount = data;
    }
    //heatfireTag
    public setHeatfireTag(data: number) {
        this.heatfireTag = data;
    }
    public setHeatfireFirstTag(data: number) {
        this.heatfireFirstTag = data;
    }

    public setSaleBubbleEndTime(data: number) {
        this.saleBubbleEndTime = data;
    }
    public setSaleBubbleStartTime(data: number) {
        this.saleBubbleStartTime = data;
    }
    public setFiveStarTimes(data: number) {
        this.fiveStarTimes = data;
    }
    public setFiveStarTag(data: number) {
        this.fiveStarTag = data;
    }
    public setCarnivalTimes(data: number) {
        this.carnivalTimes = data;
    }
    public setCarnivalTag(data: number) {
        this.carnivalTag = data;
    }
    public setCardCarnivalTimes(data: number) {
        this.cardCarnivalTimes = data;
    }
    public setCardCarnivalTag(data: number) {
        this.cardCarnivalTag = data;
    }

    /**网络请求 */
    netRecall(dest: number) {
        if (this.boardRecovering || this.recallRequesting) {
            return;
        }
        this.recallRequesting = true;
        const sellPos = this.playerManager.sellPos;
        this.requestBoardMutation<successResponse, PlayTestRequest>(
            {
                msgId: NetRequestCode.recall,
                param: { 'dest': dest },
            },
            data => {
                try {
                    this._onRevokeSuccess(data);
                } finally {
                    if (this.playerManager.sellPos === sellPos) {
                        this.playerManager.setSellPos({ x: -1, y: -1 });
                    }
                }
            },
            this._onRevokeFailed.bind(this),
        );
    }
    _onRevokeSuccess(data: successResponse) {
        this.recallRequesting = false;
        this.emitUI(UIEventName.UIGame_setItems);
        this.emitUI(NetRequestEvent._onRevokeSuccess, data);
    }
    _onRevokeFailed(err: ErrorResponse) {
        this.recallRequesting = false;
        this.emitUI(NetRequestEvent._httpFailed, err);
    }
    //
    public requestDoubleClickAt(options: RequestDoubleClickOptions) {
        const { x, y, showRevoke = true, sellType = 0 } = options;
        if (x === -1 || y === -1 || !this.board[y]?.[x]) {
            return;
        }
        const guid = this.board[y][x].guid;
        const item = this.board[y][x].item;
        const type = this.board[y][x].type;
        if (!guid || !item) {
            return;
        }
        this.pendingSellShowRevoke = showRevoke;
        this.itemId = this.board[y][x].gitemid;
        const cate = this.TbItem.get(item)?.cate;
        if (type !== 2) {
            if (cate === ItemCate.Generator) {
                this.emitUI(UIControllerName.UIController_uiCommonSkin, {
                    itemId: item,
                    callBack: UIEventName.UIGame_sellSkinHttp,
                    argument: `${guid}-${item}-${sellType}`,
                });
            } else {
                //this.sellSkinHttp(`${guid}-${item}`);
                this.emitUI(UIEventName.UIGame_sellSkinHttp, `${guid}-${item}-${sellType}`);
            }
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonSkin, {
                itemId: item,
                callBack: UIEventName.UIGame_iceSkinHttp,
                argument: `${guid}-${item}`,
            });
        }
    }
    //
    netHeartbeat(source?: 'reconnect' | 'powerRecovery') {
        this.pendingHeartbeats++;
        HttpManager.Instance.request<powerResponse, {}>(
            {
                msgId: NetRequestCode.heartbeat,
                param: {},
            },
            data => {
                try {
                    this._onPowerSuccess(data);
                } finally {
                    this.pendingHeartbeats--;
                }
                if (
                    source === 'reconnect' &&
                    Array.isArray(data['items']) &&
                    data['items'].some(item => Number(item['id']) === Items.Power)
                ) {
                    this.playerManager.syncGeneratorPowerAfterReconnect();
                }
                if (source) {
                    this.emitUI(UIEventName.UIMain_refreshUI, { heartbeatSource: source });
                }
            },
            error => {
                this.pendingHeartbeats--;
                this._httpFailed(error);
            },
        );
    }
    _onPowerSuccess(data: powerResponse) {
        if (Array.isArray(data['items']) && data['items'].length > 0) {
            this.playerManager.setItemsBatch(data['items']);
        }

        const powerTime = Number(data['power_time'] ?? 0) + 1;
        const power = this.playerManager.getItemNum(Items.Power);
        const maxPower: number | null = this.TbGlobal?.on_hook_max_energy ?? 100;
        const powerTimerId = this.playerManager.getItemTimerId(Items.Power);
        if (power >= maxPower) {
            this.playerManager.clearIdTimestamp([powerTimerId]);
        } else {
            this.playerManager.setIdTimestamp(
                [{ timestamp: powerTime, id: powerTimerId }],
                UIEventName.UIGame_powerTime,
            );
        }
        this.emitUI(UIEventName.UIGame_setItems);
    }
    //
    public netBoxInfo(gitemid: number, onFailed?: () => void) {
        HttpManager.Instance.request<boxResponse, { gitemid: number }>(
            {
                msgId: NetRequestCode.boxinfo,
                param: { 'gitemid': gitemid },
            },
            this._setBoxinfo.bind(this),
            response => {
                onFailed?.();
                this._httpFailed(response);
            },
        );
    }
    _setBoxinfo(data: boxResponse) {
        const json = {
            itemId1: data['box_info'][0],
            itemId2: data['box_info'][1],
            itemId3: data['box_info'][2],
            callBack: UIEventName.UIGame_boxOpenSkinHttp,
            argument: [this.boxOpenPos[0], this.boxOpenPos[1]].toString(),
            type7BoxInfo: true,
        };
        this.emitUI(UIControllerName.UIChooseTip, json);
    }

    //
    public netStage(itemid: number, options: StageTipOptions = {}) {
        const { onFailed } = options;
        const level = this.TbItem.get(itemid)?.level;
        this.tipDeatilLevel = level ?? 0;
        this.onTipDetailItemid = itemid;
        HttpManager.Instance.request<StageResponse, buyRequest>(
            {
                msgId: NetRequestCode.Stage,
                param: { 'id': itemid },
            },
            data => this._onStageSuccess(data, options),
            response => {
                if (onFailed) {
                    onFailed();
                }
                this._httpFailed(response);
            },
        );
    }
    _onStageSuccess(data: StageResponse, options: StageTipOptions = {}) {
        const { onPopupShown, onFailed } = options;
        const level = Math.max(data['max_level'], this.tipDeatilLevel);
        const itemid = this.onTipDetailItemid;
        const tbItem = this.TbItem.get(Number(itemid));
        if (tbItem?.cate === ItemCate.Sand) {
            const json = {
                id: itemid,
                text: '',
                max: level,
                onOpenSettled: onPopupShown,
                onOpenFailed: onFailed,
            };
            json.text = tbItem.desc;
            this.emitUI(UIControllerName.UISpecialTipDetail, json);
        } else {
            const json = {
                id: this.onTipDetailItemid,
                max: level,
                stage: data['max_level'],
                showClose: options.showClose === true,
                onOpenSettled: onPopupShown,
                onOpenFailed: onFailed,
            };
            this.emitUI(UIControllerName.UITipDetail, json);
        }
    }
    /** 通用失败回调：记录错误并清理部分中间态 */
    _httpFailed(response: ErrorResponse) {
        console.error('stageOp failed=', response);
        this.overOder = 0;
        this.buildAutoSourcePos = undefined;
        this.pendingSellShowRevoke = false;
        this.emitUI(NetRequestEvent._httpFailed, response);
    }
    //
    public requestBoardMutation<D, P>(
        options: { msgId: string; param: P; waitHttpCommonPush?: boolean },
        onSuccess: (data: D) => void,
        onError: (error: ErrorResponse) => void,
    ): void {
        const finish = LegacyApiAdapter.getInstance().beginBoardRequest();
        try {
            HttpManager.Instance.request<D, P>(
                options,
                data => {
                    try {
                        onSuccess(data);
                    } catch (error: unknown) {
                        onError({
                            'msgId': options.msgId,
                            'msg': error instanceof Error ? error.message : '棋盘数据同步异常',
                        });
                    } finally {
                        finish();
                    }
                },
                error => {
                    try {
                        onError(error);
                    } finally {
                        finish();
                    }
                },
            );
        } catch (error: unknown) {
            finish();
            throw error;
        }
    }

    public netEnterGame() {
        if (this.enterGameRequesting) {
            this.enterGameRefreshPending = true;
            return;
        }
        this.enterGameRequesting = true;
        const version = ++this.enterGameRequestVersion;
        HttpManager.Instance.request<enterResponse, {}>(
            {
                msgId: NetRequestCode.enterGame,
                param: {},
            },
            data => {
                if (version !== this.enterGameRequestVersion) return;
                this.enterGameRequesting = false;
                if (this.enterGameRefreshPending) {
                    this.enterGameRefreshPending = false;
                    this.netEnterGame();
                    return;
                }
                this.enterGameSuccess(data);
            },
            error => {
                if (version !== this.enterGameRequestVersion) return;
                this.enterGameRequesting = false;
                if (this.enterGameRefreshPending) {
                    this.enterGameRefreshPending = false;
                    this.netEnterGame();
                    return;
                }
                this.enterGameFailed(error);
            },
        );
    }

    enterGameSuccess(res: enterResponse) {
        this.emitUI(NetRequestEvent.enterGameSuccess, res);
    }

    enterGameFailed(err: ErrorResponse) {
        console.error(err);
        this.emitUI(NetRequestEvent._httpFailed, err);
    }

    /** 复用局内检查，后台恢复或跨过多天时直接补取最新一天，不依赖任务倒计时。 */
    public refreshDailyEnterInfo(): void {
        const state = this.enterInfoRefreshState;
        state.targetDay = Math.max(
            state.targetDay,
            this.getDailyRefreshDayIndex(this.playerManager.getCurrentServerTime()),
        );
        if (
            state.requesting ||
            Date.now() < state.retryAfter ||
            (state.responseTime > 0 && this.getDailyRefreshDayIndex(state.responseTime) >= state.targetDay)
        ) {
            return;
        }
        this.netEnterInfo(true);
    }

    /** 局内每日刷新共用的业务日，按配置时分切换，沿用本地日历时区。 */
    private getDailyRefreshDayIndex(timestamp: number): number {
        const date = new Date(timestamp * 1000);
        if (date.getHours() * 60 + date.getMinutes() < BoardDailyRefreshHour * 60 + BoardDailyRefreshMinute) {
            date.setDate(date.getDate() - 1);
        }
        return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
    }

    /** 跨日查询不附带刷新订单和任务，失败重试沿用该用途。 */
    public get isDailyEnterInfoRefresh(): boolean {
        return this.enterInfoRefreshState.dailyRefresh;
    }

    public netEnterInfo(dailyRefresh: boolean = false): void {
        const state = this.enterInfoRefreshState;
        state.targetDay = Math.max(
            state.targetDay,
            this.getDailyRefreshDayIndex(this.playerManager.getCurrentServerTime()),
        );
        if (state.requesting) {
            // 入局或重连复用跨日中的请求时，仍需要完整刷新订单和任务。
            state.dailyRefresh = state.dailyRefresh && dailyRefresh;
            return;
        }
        state.dailyRefresh = dailyRefresh;
        state.requesting = true;
        state.retryAfter = Date.now() + GameDataModel.EnterInfoDailyRetryInterval;
        HttpManager.Instance.request<enterResponse, {}>(
            {
                msgId: NetRequestCode.enterInfo,
                param: {},
            },
            (res: enterResponse) => {
                if (state !== this.enterInfoRefreshState) {
                    return;
                }
                state.requesting = false;
                this.emitUI(NetRequestEvent.enterInfoRequestSuccess);
                this.enterInfoSuccess(res);
            },
            (err: ErrorResponse) => {
                if (state !== this.enterInfoRefreshState) {
                    return;
                }
                state.requesting = false;
                // 局内统一显示等待，并由棋盘宿主在失败一秒后重试此查询。
                this.enterInfoFailed(err);
            },
        );
    }

    enterInfoSuccess(res: enterResponse): void {
        const responseTime = this.playerManager.enterInfoResponseTime;
        const state = this.enterInfoRefreshState;
        if (Number.isFinite(responseTime) && responseTime > 0) {
            if (responseTime < state.responseTime) {
                return;
            }
            state.responseTime = responseTime;
        }
        // time 缺失或仍属于旧日时不会确认目标日，下次检查继续补刷。
        // 首次展示请求保留到详情页真正进入，后续补刷的 0 不能丢掉排队中的请求。
        if (Number(res['gift_stack_first_tag']) === 1) this.giftStackFirstTag = 1;
        this.emitUI(NetRequestEvent.enterInfoSuccess, res);
    }

    enterInfoFailed(err: ErrorResponse) {
        console.error(err);
        this.emitUI(NetRequestEvent._httpFailed, err);
    }

    public netAirdrop(data: string) {
        this.requestBoardMutation<successResponse, { dests: string }>(
            {
                msgId: NetRequestCode.airdrop,
                param: { 'dests': data },
            },
            this.airdropSuccess.bind(this),
            this.airdropFailed.bind(this),
        );
    }

    airdropSuccess(res: successResponse) {
        this.emitUI(NetRequestEvent.airdropSuccess, res);
    }

    airdropFailed(err: ErrorResponse) {
        console.error(err);
        this.emitUI(NetRequestEvent.airdropFailed, err);
        this.emitUI(NetRequestEvent._httpFailed, err);
    }

    public netDone(data: number) {
        HttpManager.Instance.request<successResponse, { 'cate': number }>(
            {
                msgId: NetRequestCode.done,
                param: { 'cate': data },
            },
            this.netDoneSuccess.bind(this),
            this.netDoneFailed.bind(this),
        );
    }

    netDoneSuccess(_res: successResponse) {}

    netDoneFailed(err: ErrorResponse) {
        console.error(err);
        this.emitUI(NetRequestEvent._httpFailed, err);
    }

    public netChangeTimes(data: number) {
        HttpManager.Instance.request<speedResponse, { level: number }>(
            {
                msgId: NetRequestCode.times,
                param: { 'level': data },
            },
            this.netChangeTimesSuccess.bind(this),
            this.netChangeTimesFailed.bind(this),
        );
    }

    netChangeTimesSuccess(res: speedResponse) {
        this.emitUI(NetRequestEvent._onTimesSuccess, res);
    }

    netChangeTimesFailed(err: ErrorResponse) {
        console.error(err);
        this.emitUI(NetRequestEvent._httpFailed, err);
    }

    public netSand(request: PendingSandRequest) {
        if (
            !request.gitemid ||
            this.pendingSandRequests.has(request.gitemid) ||
            this.isPendingBoardActionCell(request.x, request.y)
        ) {
            return;
        }
        this.pendingSandRequests.set(request.gitemid, request);
        try {
            this.requestBoardMutation<successResponse, { gitemid: number }>(
                {
                    msgId: NetRequestCode.sand,
                    param: { 'gitemid': request.gitemid },
                },
                res => this.netSandSuccess(res, request),
                err => this.netSandFailed(err, request),
            );
        } catch (error) {
            if (this.pendingSandRequests.get(request.gitemid) === request) {
                this.pendingSandRequests.delete(request.gitemid);
            }
            throw error;
        }
    }

    netSandSuccess(res: successResponse, request: PendingSandRequest) {
        if (this.pendingSandRequests.get(request.gitemid) !== request) {
            return;
        }
        try {
            this.emitUI(NetRequestEvent._onSandSuccess, { response: res, request });
        } finally {
            if (this.pendingSandRequests.get(request.gitemid) === request) {
                this.pendingSandRequests.delete(request.gitemid);
            }
        }
    }

    netSandFailed(err: ErrorResponse, request: PendingSandRequest) {
        if (this.pendingSandRequests.get(request.gitemid) !== request) {
            return;
        }
        this.pendingSandRequests.delete(request.gitemid);
        console.error(err);
        this.emitUI(NetRequestEvent._httpFailed, err);
    }

    public netHeatfireConfirm(): void {
        if (this.heatfireFirstTag !== 0 || this.heatfireConfirmRequest) return;
        const request = {};
        this.heatfireConfirmRequest = request;
        HttpManager.Instance.request<unknown, { 'end_time': number }>(
            {
                msgId: NetRequestCode.heatfireconfirm,
                param: { 'end_time': this.heatfireTimes },
            },
            () => {
                if (this.heatfireConfirmRequest !== request) return;
                this.heatfireConfirmRequest = null;
                this.setHeatfireFirstTag(1);
            },
            (error: ErrorResponse) => {
                if (this.heatfireConfirmRequest !== request) return;
                this.heatfireConfirmRequest = null;
                console.error('heatfireconfirm failed=', error);
            },
        );
    }

    public netFire() {
        HttpManager.Instance.request<enterResponse, {}>(
            {
                msgId: NetRequestCode.heatfire,
                param: {},
            },
            this.netHeatfireSuccess.bind(this),
            this.netHeatfireFailed.bind(this),
        );
    }

    netHeatfireSuccess(res: enterResponse) {
        this.heatfireCount = res['heatfire_count'];
        this.heatfireTag = res['heatfire_tag'];
        if (res['menus']) {
            this.setOrderData(res['menus']);
            this.emitUI(UIEventName.UIGame_refreshOrder);
        }
        this.emitUI(UIEventName.UIGame_refreshFireReward, { stage: this.heatfireTag });
    }

    private netHeatfireFailed(err: ErrorResponse) {
        this._httpFailed(err);
        this.emitUI(UIEventName.UIGame_refreshFireReward, { failed: true, stage: this.heatfireTag });
    }

    public setIsSale(data: boolean) {
        this.isSale = data;
    }

    public setTaskInfo(data: task[]) {
        this.taskInfo = data;
    }

    public setTaskPoint(data: task_point, source: 'info' | 'reward' = 'info') {
        // 周期时间仅以 task/info 为准，领奖只更新进度，不能改变新老账号判断或解锁天数。
        this.taskPoint =
            source === 'reward' && this.taskPoint
                ? { ...data, 'start_time': this.taskPoint['start_time'], 'season': this.taskPoint['season'] }
                : data;
    }

    public setTaskLevel(level?: number): void {
        const taskLevel = Number(level);
        this.taskLevel = Number.isFinite(taskLevel) && taskLevel > 0 ? taskLevel : 0;
    }

    public getTaskConfigLevel(): number {
        return this.taskLevel || this.playerManager.level;
    }

    public getTaskRewardDay() {
        const today = this.getDailyRefreshDayIndex(this.playerManager.getCurrentServerTime());
        const startTime = Number(this.taskPoint?.['start_time']);
        const endTime = Number(this.taskPoint?.['season']);
        // 未下发、空值和 0 均走老账号规则，只有有效开启时间才能判断新账号。
        if (
            Number.isFinite(startTime) &&
            startTime > 0 &&
            Number.isFinite(endTime) &&
            endTime - startTime > 7 * 86400
        ) {
            // 开启立即算第一天，每跨过一次配置的刷新时间增加一天，跨自然周不重置。
            return Math.max(1, Math.min(7, today - this.getDailyRefreshDayIndex(startTime) + 1));
        }
        const weekDay = new Date(today * 86400000).getUTCDay();
        return weekDay === 0 ? 7 : weekDay;
    }

    public getTaskUnlockKey() {
        return `${this.taskPoint?.['season'] || 0}:${this.taskPoint?.['start_time'] || 0}:${this.getTaskRewardDay()}`;
    }
}
