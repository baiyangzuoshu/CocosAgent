import HttpManager from '../../FrameWork/manager/HttpManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { ModelIds, ModelName, NetRequestCode, RedPointName, ServiceName } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import {
    type EmptyRequest,
    type ShopResponse,
    type ErrorResponse,
    ShopItem,
    ItemInfo,
    type ShopBuyResponse,
    type ShopOrderRequest,
    type ShopOrderResponse,
    type ShopBuyRequest,
    type ShopBuyToBoardResponse,
} from '../Config/types';
import { IDataModel } from '../../FrameWork/IDataModel';
import type RedPointManager from '../../FrameWork/manager/RedPointManager';
import DataManager from '../Manager/DataManager';
import type { GiftDataModel } from './GiftDataModel';
import type GameDataModel from './GameDataModel';
import GameUtil from '../Game/GameUtil';
import { NetRequestEvent } from '../ServerProxy/NetRequestCode';
import SDKAdapter from '../SDKAdapter';

type ShopBuyOptions = {
    id: number;
    num: number;
    is?: boolean;
    guide?: number;
};

export interface DiamondBuyTarget {
    id: number;
    seasonId?: number;
}

type ShopBoardPurchase = {
    id: number;
    guid: number;
    x: number;
    y: number;
    sourceWorldPos: { x: number; y: number };
    gameModel: GameDataModel;
};

export default class ShopDataModel extends IDataModel {
    shops: ShopItem[] = [];
    isShow = true;
    private readonly freeChestShopId = 20003;
    private readonly freeChestRedPointKey = RedPointName.ShopFreeChest;
    private shopInfoRequestId = 0;
    private shopInfoRequesting = false;
    private shopInfoRefreshPending = false;
    private dailyShopInfoRefreshPending = false;
    public tagDirty = true;
    private readonly pendingItemPurchases = new Set<number>();
    private pendingBoardPurchase?: ShopBoardPurchase;

    constructor() {
        super();

        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).registerProvider(this.freeChestRedPointKey, () =>
            this.getFreeChestRedPointCount(),
        );
        this.addUIEventListener(UIEventName.Net_DailyRefresh, this.onDailyRefresh, this);
        this.addUIEventListener(UIEventName.UIShopUI_rewardFlyEnd, this.onShopRewardFlyEnd, this);
    }

    public setShopDataIdCount(id: number, count: number, endTime?: number) {
        const data = this.getShopDataById(id);
        if (data) {
            data.count = count;
            if (endTime !== undefined) {
                data.end_time = endTime;
            }
            if (id === this.freeChestShopId) {
                ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(this.freeChestRedPointKey);
            }
        }
    }

    /** 商店是否已解锁（tblevel.lock 含 Shop，当前 3 级解锁） */
    public isShopUnlocked(): boolean {
        return ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(
            PlayerManager.getInstance().level,
            ModelIds.Shop,
        );
    }

    public getShopDataById(id: number) {
        for (const item of this.shops) {
            if (item.shop_id === id) {
                return item;
            }
        }

        return null;
    }

    public getShopDatasByType(type: number) {
        const arr = [];
        for (const item of this.shops) {
            if (item.type === type) {
                arr.push(item);
            }
        }

        return arr;
    }

    public getFreeChestRedPointCount(): number {
        const freeChest = this.getShopDataById(this.freeChestShopId);
        if (!freeChest) {
            return 0;
        }

        return freeChest.count < freeChest.max ? 1 : 0;
    }

    public hasFreeChestRedPoint(): boolean {
        return this.getFreeChestRedPointCount() > 0;
    }

    public clear(): void {
        if (this.pendingBoardPurchase) {
            this.finishBoardPurchase(this.pendingBoardPurchase);
        }
        this.pendingItemPurchases.clear();
        this.shopInfoRequestId++;
        this.shopInfoRequesting = false;
        this.shopInfoRefreshPending = false;
        this.dailyShopInfoRefreshPending = false;
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).unregisterProvider(this.freeChestRedPointKey);
        super.clear();
    }

    private onDailyRefresh(): void {
        this.tagDirty = true;
    }

    public get hasCurrentShopInfo(): boolean {
        return !this.tagDirty && !this.shopInfoRequesting;
    }

    public refreshIfDirty(): void {
        if (!this.tagDirty) return;
        this.tagDirty = false;
        if (this.shopInfoRequesting) {
            this.dailyShopInfoRefreshPending = true;
            return;
        }

        this.netShopInfo();
    }
    //
    netDiamondBuy(type: number, id: number, options: { showReward?: boolean; seasonId?: number } = {}): void {
        const { showReward = true, seasonId } = options;
        const param: { 'type': number; 'id': number; 'season_id'?: number } = { 'type': type, 'id': id };
        if (seasonId !== undefined) param['season_id'] = seasonId;
        console.warn('param:', param);
        // 打开网络等待遮罩（diamondBuy 接口）
        this.emitUI(UIControllerName.UIController_UINetMask);
        // 当季购买和过期补买使用同一商品，回执必须沿用发起时的目标期号。
        const target: DiamondBuyTarget = seasonId === undefined ? { id } : { id, seasonId };
        HttpManager.Instance.request<ShopBuyRequest, typeof param>(
            { msgId: NetRequestCode.DiamondBuy, param },
            this._onDiamondBuySuccess.bind(this, target, showReward),
            this._setDiamondBuyFailed.bind(this, target),
        );
    }

    private _setDiamondBuyFailed(target: DiamondBuyTarget, data: ErrorResponse) {
        // 接口返回，提前销毁等待遮罩
        this.emitUI(UIEventName.UINetMask_Close);
        console.error('_setDiamondBuyFailed failed, code=', data['msgId'], ' msg=', data['msg']);
        this.emitUI(UIEventName.UIShop_DiamondBuyFailed, target);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: data['msg'], error: data });
    }

    private _onDiamondBuySuccess(target: DiamondBuyTarget, showReward: boolean, data: ShopBuyRequest) {
        // 接口返回，提前销毁等待遮罩
        this.emitUI(UIEventName.UINetMask_Close);
        console.warn(target, showReward, data);
        if (data['leftdiamondcount'] !== undefined) {
            PlayerManager.getInstance().HLDDZ_user.diamondCount = data['leftdiamondcount'];
            this.emitUI(UIEventName.diamondChange);
        } else {
            SDKAdapter.getInstance().HLDDZ_getPlayerProfile(async (_data: number) => {
                DataManager.getInstance().diamondBeforePayment = PlayerManager.getInstance().HLDDZ_user.diamondCount;
            });
        }

        if (data['id'] && data['count']) {
            this.setShopDataIdCount(data['id'], data['count']);
        }
        if (data['ad']) {
            PlayerManager.getInstance().ad = data['ad'];
        }
        const shouldWaitRewardFly = !!(data['show'] && data['show'].length > 0 && showReward);
        if (shouldWaitRewardFly) {
            this.emitUI(UIControllerName.UIController_UICommonReward, {
                rewards: data['show'],
                callback: UIEventName.UIShopUI_rewardFlyEnd,
            });
        }
        if (data['shop']) {
            for (const item of data['shop']) {
                const data = this.getShopDataById(item['shop_id']);
                if (data) {
                    data.count = item['count'];
                    data.show_reward = [];
                    for (const k of item['show_reward']) {
                        const t = new ItemInfo();
                        t.gitemid = k['gitemid'];
                        t.guid = k['guid'];
                        t.id = k['id'];
                        t.num = k['num'];

                        data.show_reward.push(t);
                    }
                    //
                    data.price = [];
                    for (const k of item['price']) {
                        const t = new ItemInfo();
                        t.gitemid = k['gitemid'];
                        t.guid = k['guid'];
                        t.id = k['id'];
                        t.num = k['num'];

                        data.price.push(t);
                    }
                }
            }
        }

        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(this.freeChestRedPointKey);
        if (!shouldWaitRewardFly) {
            this.emitUI(UIEventName.UIGame_setItems);
        }
        this.emitUI(UIEventName.UIMain_refreshUI);
        this.emitUI(UIEventName.UIPowerBuyUI_buySuccess, data);
        this.emitUI(UIEventName.UIGiftPowerUI_refreshList);
        this.emitUI(UIEventName.UIShop_DiamondBuySuccess, { ...target, data });
        //
        const giftModel = DataManager.getInstance().getModel(ModelName.GiftData) as GiftDataModel;
        giftModel.netGiftinfo();
    }
    /**
     * 网络请求
     */
    netShopInfo() {
        if (this.shopInfoRequesting) {
            this.shopInfoRefreshPending = true;
            return;
        }

        this.shopInfoRequesting = true;
        this.tagDirty = false;
        const requestId = ++this.shopInfoRequestId;
        HttpManager.Instance.request<ShopResponse, EmptyRequest>(
            {
                msgId: NetRequestCode.ShopInfo,
                param: {},
            },
            this._onShopInfoSuccess.bind(this, requestId),
            this._onShopInfoFailed.bind(this, requestId),
        );
    }

    private async _onShopInfoSuccess(requestId: number, res: ShopResponse): Promise<void> {
        if (requestId !== this.shopInfoRequestId) {
            return;
        }
        this.shopInfoRequesting = false;
        if (this.dailyShopInfoRefreshPending) {
            this.refreshPendingShopInfo();
            return;
        }

        this.shops = [];
        for (const item of res['shop_conf']) {
            const data = new ShopItem();
            data.cate = item['cate'];
            data.next = item['next'];
            data.desc = item['desc'];
            data.end_time = item['end_time'];
            data.img = item['img'];
            data.max = item['max'];
            data.name = item['name'];
            data.type = item['type'];
            data.price = [];
            for (const k of item['price']) {
                const t = new ItemInfo();
                t.gitemid = k['gitemid'];
                t.guid = k['guid'];
                t.id = k['id'];
                t.num = k['num'];

                data.price.push(t);
            }

            data.shop_id = item['shop_id'];
            data.show = item['show'];
            data.show_reward = [];
            for (const k of item['show_reward']) {
                const t = new ItemInfo();
                t.gitemid = k['gitemid'];
                t.guid = k['guid'];
                t.id = k['id'];
                t.num = k['num'];

                data.show_reward.push(t);
            }

            this.shops.push(data);
        }

        for (const item of res['shop']) {
            this.setShopDataIdCount(item['shop_id'], item['count'], item['end_time']);
        }

        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(this.freeChestRedPointKey);
        this.emitUI(UIEventName.UIMain_refreshUI);
        this.refreshPendingShopInfo();
    }

    private _onShopInfoFailed(requestId: number, err: ErrorResponse): void {
        if (requestId !== this.shopInfoRequestId) {
            return;
        }
        this.shopInfoRequesting = false;
        this.tagDirty = true;
        if (this.dailyShopInfoRefreshPending) {
            this.refreshPendingShopInfo();
            return;
        }

        console.error('_onShopInfoFailed', err);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
        this.refreshPendingShopInfo();
    }

    private refreshPendingShopInfo(): void {
        if (this.shopInfoRequesting) {
            return;
        }

        if (this.dailyShopInfoRefreshPending) {
            this.dailyShopInfoRefreshPending = false;
            this.shopInfoRefreshPending = false;
            this.netShopInfo();
            return;
        }

        if (this.shopInfoRefreshPending) {
            this.shopInfoRefreshPending = false;
            this.netShopInfo();
        }
    }

    private onShopRewardFlyEnd(): void {
        this.emitUI(UIEventName.UIGame_setItems);
    }

    private canBuyShopItem(id: number): boolean {
        const item = this.getShopDataById(id);
        if (!item || this.pendingItemPurchases.has(id)) {
            return false;
        }
        if (item.count >= item.max) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '该商品已售罄' });
            return false;
        }
        if (item.price.some(price => !PlayerManager.getInstance().isEnoughItem(price.id, price.num))) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '紫水晶不足' });
            return false;
        }
        return true;
    }

    public buyShopItem(id: number, showReward = true): void {
        if (!this.canBuyShopItem(id)) return;
        this.pendingItemPurchases.add(id);
        this.netShopBuy({ id, num: 1, is: showReward });
    }

    public buyShopItemToBoard(id: number, sourceWorldPos: { x: number; y: number }): boolean {
        const gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
        if (gameModel.boardRecovering || this.pendingBoardPurchase || !this.canBuyShopItem(id)) {
            return false;
        }
        const request: ShopBoardPurchase = { id, guid: 0, x: -1, y: -1, sourceWorldPos, gameModel };
        const board = gameModel.getBoard();
        // 按棋盘行列顺序选择第一个可用空格；满盘时 guid=0 发入暂存区。
        for (let y = 0; y < board.length && request.guid === 0; y++) {
            for (let x = 0; x < board[y].length; x++) {
                const cell = board[y][x];
                if (
                    !cell ||
                    cell.mask !== 0 ||
                    cell.item !== 0 ||
                    GameUtil.findNearestEmptyPos.includes(`${x}-${y}`) ||
                    gameModel.isPendingBoardActionCell(x, y)
                ) {
                    continue;
                }
                gameModel.TbBoardData.forEach((config, guid) => {
                    if (config.pos === `${y}-${x}`) request.guid = guid;
                });
                if (request.guid > 0) {
                    request.x = x;
                    request.y = y;
                    break;
                }
            }
        }
        this.pendingBoardPurchase = request;
        this.pendingItemPurchases.add(id);
        if (request.guid > 0) gameModel.pendingShopBoardCell = request;
        try {
            gameModel.requestBoardMutation<ShopBuyToBoardResponse, { id: number; num: number; guid: number }>(
                { msgId: NetRequestCode.ShopBuyToBoard, param: { 'id': id, 'num': 1, 'guid': request.guid } },
                data => {
                    if (this.pendingBoardPurchase !== request) return;
                    // 完整回包由 LegacyApiAdapter 的 [Socket][recv] 日志打印。
                    this._onShopBuySuccess(id, data, request.guid === 0);
                    if (request.guid > 0) {
                        this.emitUI(UIEventName.UIGame_shopBuyToBoardSuccess, {
                            response: data,
                            sourceWorldPos: request.sourceWorldPos,
                            guid: request.guid,
                        });
                    }
                    this.finishBoardPurchase(request);
                },
                error => this.onBoardPurchaseFailed(request, error),
            );
        } catch (error: unknown) {
            this.onBoardPurchaseFailed(request, {
                'msgId': NetRequestCode.ShopBuyToBoard,
                'msg': error instanceof Error ? error.message : '棋盘购买请求异常',
            });
        }
        return true;
    }

    private finishBoardPurchase(request: ShopBoardPurchase): boolean {
        if (this.pendingBoardPurchase !== request) return false;
        this.pendingBoardPurchase = undefined;
        this.pendingItemPurchases.delete(request.id);
        if (request.gameModel.pendingShopBoardCell === request) {
            request.gameModel.pendingShopBoardCell = undefined;
        }
        return true;
    }

    private onBoardPurchaseFailed(request: ShopBoardPurchase, error: ErrorResponse): void {
        if (!this.finishBoardPurchase(request)) return;
        // 服务端可能已经扣费落盘，失败只拉快照，不重发购买。
        try {
            this.netShopInfo();
        } finally {
            this.emitUI(NetRequestEvent._httpFailed, error);
        }
    }

    //
    netShopBuy(options: ShopBuyOptions) {
        const { id, num, is = true, guide = 0 } = options;
        this.isShow = is;
        let param: ShopBuyResponse = { 'id': id, 'num': num };
        if (guide > 0) {
            param = { 'id': id, 'num': num, 'guide': guide };
        }
        HttpManager.Instance.request<ShopBuyRequest, ShopBuyResponse>(
            { msgId: NetRequestCode.ShopBuy, param },
            this._onShopBuySuccess.bind(this, id),
            this._setShopShowFailed.bind(this, id),
        );
    }

    private _setShopShowFailed(id: number, data: ErrorResponse) {
        this.pendingItemPurchases.delete(id);
        console.error('ShopBuyPowerRequest failed, code=', data['msgId'], ' msg=', data['msg']);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: data['msg'], error: data });
    }

    private _onShopBuySuccess(id: number, data: Partial<ShopBuyRequest>, showReward = this.isShow) {
        this.pendingItemPurchases.delete(id);
        if (data['id'] && data['count']) {
            this.setShopDataIdCount(data['id'], data['count']);
        }
        if (data['ad']) {
            PlayerManager.getInstance().ad = data['ad'];
        }
        const shouldWaitRewardFly = !!(data['show'] && data['show'].length > 0 && showReward);
        if (shouldWaitRewardFly) {
            this.emitUI(UIControllerName.UIController_UICommonReward, {
                rewards: data['show'],
                callback: UIEventName.UIShopUI_rewardFlyEnd,
            });
        }
        if (data['shop']) {
            for (const item of data['shop']) {
                const data = this.getShopDataById(item['shop_id']);
                if (data) {
                    this.setShopDataIdCount(item['shop_id'], item['count'], item['end_time']);
                    data.show_reward = [];
                    for (const k of item['show_reward']) {
                        const t = new ItemInfo();
                        t.gitemid = k['gitemid'];
                        t.guid = k['guid'];
                        t.id = k['id'];
                        t.num = k['num'];

                        data.show_reward.push(t);
                    }
                    //
                    data.price = [];
                    for (const k of item['price']) {
                        const t = new ItemInfo();
                        t.gitemid = k['gitemid'];
                        t.guid = k['guid'];
                        t.id = k['id'];
                        t.num = k['num'];

                        data.price.push(t);
                    }
                }
            }
        }

        if (data['set_shop']) {
            this.netShopInfo();
        }

        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(this.freeChestRedPointKey);
        if (!shouldWaitRewardFly) {
            this.emitUI(UIEventName.UIGame_setItems);
        }
        this.emitUI(UIEventName.UIMain_refreshUI);
        this.emitUI(UIEventName.UIGame_setBag);
        this.emitUI(UIEventName.UIShopUI_buySuccess, data);
        this.emitUI(UIEventName.UIPowerBuyUI_buySuccess, data);
        this.emitUI(UIEventName.UIGiftPowerUI_refreshList);
    }
    //
    netOrdertoken(id: number, cate: number) {
        HttpManager.Instance.request<ShopOrderResponse, ShopOrderRequest>(
            { msgId: NetRequestCode.Ordertoken, param: { 'id': id, 'cate': cate } },
            this.OrdertokenSuccess.bind(this, id, cate),
            this.OrdertokenFailed.bind(this, id),
        );
    }

    private OrdertokenFailed(id: number, data: ErrorResponse) {
        console.error('ShopBuyPowerRequest failed, code=', data['msgId'], ' msg=', data['msg']);
        this.emitUI(UIEventName.UIShop_OrdertokenFailed, { id });
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: data['msg'] });
    }

    private OrdertokenSuccess(id: number, cate: number, data: ShopOrderResponse) {
        this.emitUI(UIEventName.UIShop_OrdertokenCreated, { id, cate, token: data['token'] });
        this.emitUI(UIEventName.ordertoken, { token: data['token'] });
    }
}
