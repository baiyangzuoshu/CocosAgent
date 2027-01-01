import HttpManager from '../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import {
    ServiceName,
    SoundID,
    ModelName,
    GameNextTimes,
    Items,
    NetRequestCode,
    PieceActionType,
    ItemCate,
    ChessType,
    UIGameGuideTable,
    MergeHintDelay,
    GuideTriggerCartBagID,
    GuideTriggerGiftBagID,
    GuideTriggerGiftOpenID,
    GuideTriggerPowerBuyID,
    LevelLock,
    isRedChestItemId,
    isGreenChestItemId,
} from '../Config/Constant';
import { ActivityType, UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type ActivityDataModel from '../DataModel/ActivityDataModel';
import type GameDataModel from '../DataModel/GameDataModel';
import { type BoxOpenRequestContext } from '../DataModel/GameDataModel';
import type GuideDataModel from '../DataModel/GuideDataModel';
import type ShopDataModel from '../DataModel/ShopDataModel';
import type TaskDataModel from '../DataModel/TaskDataModel';
import type { TBItem } from '../Config/JsonTypes';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import type {
    acquireRequest,
    acquireResponse,
    activityItemData,
    ErrorResponse,
    mapData,
    openRequest,
    successResponse,
} from '../Config/types';
import UIUtil from '../UI/Util/UIUtil';
import GameUtil from './GameUtil';
import TouchMove from './TouchMove';
import { NetRequestEvent } from '../ServerProxy/NetRequestCode';
import type MapDataModel from '../DataModel/MapDataModel';
import type { IJsonService } from '../Service/JsonService';
import type { UIFeedBackData } from '../UI/Game/UIFeedBackUICtrl';

type GameWorkOrderNode = cc.Node & {
    __orderGitemid?: number;
    __tipItemId?: number;
};
type OpenDetailTipOptions = {
    itemid: number;
    type?: number;
    showClose?: boolean;
    onPopupShown?: () => void;
    onFailed?: () => void;
};

export default class GameWork extends UIComponent {
    private isCurrentBoardActionPending() {
        const curX = this.gameModel.getCurrGamePos()[0];
        const curY = this.gameModel.getCurrGamePos()[1];
        return curX >= 0 && curY >= 0 && this.gameModel.isPendingBoardActionCell(curX, curY);
    }

    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    private onBagLocked = false;
    private bagAcquireRequestIdSeed = 0;
    private idleResetNodes: cc.Node[] = [];

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGame_onBuyClick, this.onBuyClick, this);
        this.addUIEventListener(UIEventName.UIGame_onOpenClick, this.onOpenClick, this);
        this.addUIEventListener(UIEventName.UIGame_onBagLock, this.unlockOnBag, this);
        this.addUIEventListener(UIEventName.UICardCollect_getCardCollectionOpenFailed, this.unlockOnBag, this);
        this.bindGameUIIdleReset();
    }

    protected onDestroy(): void {
        this.gameModel.pendingBoxOpenRequest = undefined;
        this.unbindGameUIIdleReset();
        super.onDestroy();
    }

    private bindGameUIIdleReset() {
        const paths = ['orderScroll', 'top', 'bottom', 'topRight'];
        paths.forEach(path => {
            const node = this.getChildByUrl(path);
            if (!node || !cc.isValid(node) || this.idleResetNodes.indexOf(node) !== -1) {
                return;
            }
            node.on(cc.Node.EventType.TOUCH_START, this.onGameUIUserOperation, this, true);
            node.on(cc.Node.EventType.TOUCH_MOVE, this.onGameUIUserOperation, this, true);
            node.on(cc.Node.EventType.TOUCH_END, this.onGameUIUserOperation, this, true);
            node.on(cc.Node.EventType.TOUCH_CANCEL, this.onGameUIUserOperation, this, true);
            this.idleResetNodes.push(node);
        });
    }

    private unbindGameUIIdleReset() {
        this.idleResetNodes.forEach(node => {
            if (!node || !cc.isValid(node)) {
                return;
            }
            node.off(cc.Node.EventType.TOUCH_START, this.onGameUIUserOperation, this, true);
            node.off(cc.Node.EventType.TOUCH_MOVE, this.onGameUIUserOperation, this, true);
            node.off(cc.Node.EventType.TOUCH_END, this.onGameUIUserOperation, this, true);
            node.off(cc.Node.EventType.TOUCH_CANCEL, this.onGameUIUserOperation, this, true);
        });
        this.idleResetNodes.length = 0;
    }

    private onGameUIUserOperation() {
        this.resetIdleHint();
    }
    /** 点击倍速按钮：请求后端切换 `PlayerManager.time` 档位（见 `GameNextTimes`） */
    async changeTime() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const mylevel = this.gameModel.playerManager.level;
        //小于46 出弹窗
        if (mylevel < 46) {
            this.emitUI(UIControllerName.UISpeedDetail);
        } else {
            //大于46出tips
            const time = this.gameModel.playerManager.time;
            const nextRule = this.gameModel.TbSpeed.get(GameNextTimes[time]);

            const myPower = this.gameModel.playerManager.getItemNum(Items.Power);
            let level = 1;
            if (nextRule) {
                if (mylevel >= nextRule?.level && myPower >= nextRule.energy) {
                    level = GameNextTimes[time];
                }
                if (level === time) {
                    return;
                }
                this.gameModel?.netChangeTimes(level);
            }
        }
    }
    /** 撤销上一次“卖出”操作（调用 recall 接口把道具召回到原位置） */
    onRevokeClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const curX = this.gameModel.playerManager.sellPos.x;
        const curY = this.gameModel.playerManager.sellPos.y;
        if (curX < 0 || curY < 0 || this.gameModel.isPendingBoardActionCell(curX, curY)) {
            return;
        }
        let dest = 0;
        this.gameModel.TbBoardData.forEach((v, i) => {
            if (v.pos === `${curY}-${curX}`) {
                dest = i;
            }
        });
        this.gameModel.netRecall(dest);
    }
    /** 卖出当前选中的道具（服务端结算），并提供“撤销”入口 */
    onSellClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.isCurrentBoardActionPending()) {
            return;
        }
        const curX = this.gameModel.getCurrGamePos()[0];
        const curY = this.gameModel.getCurrGamePos()[1];
        const showRevoke = this.gameModel.board[curY][curX].type !== 2;
        this.gameModel.requestDoubleClickAt({ x: curX, y: curY, showRevoke, sellType: 1 });
    }
    /** 退出游戏界面并通过转场返回主界面 */
    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const gameGuideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        if (gameGuideView && cc.isValid(gameGuideView)) {
            UIManager.Instance.DestroyUIView(UIName.UIGameGuide);
        }
        this.gameModel.setPrevGamePos(-1, -1);
        this.gameModel.setCurrGamePos(-1, -1);
        this.gameModel.playerManager.clearAllIdTimestamp();
        const mapData = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        mapData.netbuildInfo(true);
        //this.emitUI(UIControllerName.UIController_uiMain)
    }
    /** 打开仓库界面 */
    onWarehouseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIWarehouse);
    }

    onAir() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIAirDetail);
    }

    onSeason() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UISeasonMain);
    }

    openActivity(id: number) {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIEventName.UIActivity_openActivity, id);
    }

    feedBack(_button?: cc.Button, data?: UIFeedBackData) {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.emitUI(UIControllerName.UIFeedBack, data);
    }

    clickShop() {
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        if (!shopModel || !shopModel.isShopUnlocked()) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '功能等级未开放' });
            return;
        }
        this.emitUI(UIControllerName.UIController_UIShop, { defaultTab: 'right' });
    }

    UIFireDetail() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIFireDetail, { skipCloseEffect: true });
    }

    private unlockOnBag() {
        this.onBagLocked = false;
    }

    private lockOnBag() {
        if (this.onBagLocked) {
            return false;
        }
        this.onBagLocked = true;
        return true;
    }

    private onBagAcquireFailed(response: ErrorResponse) {
        this.unlockOnBag();
        this._httpFailed(response);
    }

    onBag() {
        this.clearIdleHint();
        const bagNum = this.gameModel.bagNum;
        const bagId = this.gameModel.bagId;
        const cardNum = this.gameModel.playerManager.cardNum;
        const cardId = this.gameModel.playerManager.cardId;
        if (cardNum > 0 && cardId !== 0) {
            if (!this.lockOnBag()) {
                return;
            }
            SoundManager.Instance.PlaySound(SoundID.point);
            const data = {
                id: cardId,
                callBack: UIEventName.UIGame_setBag,
            };
            this.emitUI(UIControllerName.UIOpenCard, data);
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        if (bagNum > 0 && bagId !== 0) {
            const board = this.gameModel.getBoard();

            const surroundingCoords = GameUtil.findNearestEmpty({
                startX: 0,
                startY: 0,
                board,
                num: 1,
                skipEmptyPos: (x, y) => this.gameModel.isPendingBoardActionCell(x, y),
            });
            if (!surroundingCoords) {
                const curNode = this.getChildByUrl('orderScroll/view/content/leftGroup/Bag');
                this.emitUI(UIControllerName.UIController_uiCommonGameTip, {
                    text: '棋盘已满',
                    node: curNode,
                    offsetX: 30,
                });
                return;
            }
            if (Array.isArray(surroundingCoords)) {
                return;
            }
            let dest = 0;
            this.gameModel.TbBoardData.forEach((v, i) => {
                if (v.pos === `${surroundingCoords.y}-${surroundingCoords.x}`) {
                    dest = i;
                }
            });

            GameUtil.findNearestEmptyPos.length = 0;
            const acquireRequestId = --this.bagAcquireRequestIdSeed;
            this.gameModel.reservePendingMoveBoardCells(acquireRequestId, [
                { x: surroundingCoords.x, y: surroundingCoords.y },
            ]);
            const finishAcquireRequest = () => {
                this.gameModel.clearPendingMoveBoardCells(acquireRequestId);
            };

            HttpManager.Instance.request<acquireResponse, acquireRequest>(
                {
                    msgId: NetRequestCode.acquire,
                    param: { 'dest': dest },
                },
                data => {
                    finishAcquireRequest();
                    this._acquireSuccess(data, bagId);
                },
                response => {
                    finishAcquireRequest();
                    this.onBagAcquireFailed(response);
                },
            );
        } else {
            alert('背包里没有道具了哦');
        }
    }

    onTask() {
        if (
            !ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(
                Number(this.gameModel.playerManager.level || 0),
                LevelLock.task,
            )
        ) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UITaskDetail);
    }

    public clearIdleHint() {
        this.getComponent(TouchMove)?.clearIdleHint();
    }

    public resetIdleHint() {
        this.getComponent(TouchMove)?.scheduleNearestMergeHint(MergeHintDelay.BoardChange);
    }

    onLineTask() {
        this.clearIdleHint();
        SoundManager.Instance.PlaySound(SoundID.point);
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        if (taskModel?.isLineTaskFinished()) {
            return;
        }
        this.emitUI(UIControllerName.UIController_UIMainTask);
    }

    _acquireSuccess(data: acquireResponse, acquiredBagId = 0) {
        const bagIcon = this.getChildByUrl('orderScroll/view/content/leftGroup/Bag/icon');
        const bagWorldPos = bagIcon?.parent ? bagIcon.parent.convertToWorldSpaceAR(bagIcon.getPosition()) : undefined;
        const showMaps = this.gameModel.normalizeMapDataList(data['show_maps']);
        const changedItemIds = showMaps.map((item: mapData) => Number(item?.['id'] || 0)).filter(itemId => itemId > 0);
        if (typeof data['bag_count'] === 'number' && typeof data['bag_id'] === 'number') {
            this.gameModel.setBagNum(data['bag_count']);
            this.gameModel.setBagId(data['bag_id']);
        }

        this.setBag();

        let queuedBagTransitionCount = 0;
        let finishedBagTransitionCount = 0;
        const refreshOrderAfterBagTransitions = () => {
            finishedBagTransitionCount++;
            if (finishedBagTransitionCount >= queuedBagTransitionCount) {
                this.emitUI(UIEventName.UIGame_refreshOrder, { changedItemIds, userOperation: true });
            }
        };

        if (showMaps.length > 0) {
            showMaps.forEach((v: mapData) => {
                const itemData: TBItem | undefined = this.gameModel.TbItem.get(v['id']);
                if (itemData?.cate !== ItemCate.Prop) {
                    const x = Number(this.gameModel.TbBoardData.get(v['guid'])?.pos.split('-')[1] ?? 0);
                    const y = Number(this.gameModel.TbBoardData.get(v['guid'])?.pos.split('-')[0] ?? 0);
                    const touchMove = this.getComponent(TouchMove);
                    if (bagWorldPos && touchMove) {
                        queuedBagTransitionCount++;
                        touchMove.queueBuildTransitionFromWorld({
                            sourceWorldPos: cc.v2(bagWorldPos.x, bagWorldPos.y),
                            targetX: x,
                            targetY: y,
                            finishCallback: refreshOrderAfterBagTransitions,
                            options: { generatorPieceFlight: true },
                        });
                    }
                    const dataXY = {
                        newX: x,
                        newY: y,
                        item: v['id'],
                        guid: v['guid'],
                        gitemid: v['gitemid'],
                        num: v['num'],
                        state: v['state'],
                        end_time: v['end_time'],
                        type: v['type'],
                        userOperation: true,
                    };

                    if (!dataXY) return;
                    this.emitUI(UIEventName.PieceCreate_pieveAdd, dataXY);
                }
            });
        }
        this.emitUI(UIEventName.UIGame_revokeSelect, false);
        GameUtil.findNearestEmptyPos.length = 0;
        this.tryAdvanceGuideAfterBagAcquire(acquiredBagId, showMaps);
    }

    private tryAdvanceGuideAfterBagAcquire(acquiredBagId: number, showMaps: mapData[]) {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guideTriggerId = [GuideTriggerCartBagID, GuideTriggerGiftBagID].find(id => {
            const targetItemId = Number(guideModel.getGuideTriggerStepData(id, 1)?.value || 0);
            return (
                targetItemId > 0 &&
                acquiredBagId === targetItemId &&
                guideModel.hasGuideTrigger(id) &&
                showMaps.some(item => Number(item['id'] || 0) === targetItemId)
            );
        });
        if (guideTriggerId) {
            guideModel.netGuideTrigger(guideTriggerId);
        }
    }

    onShop() {
        this.emitUI(UIControllerName.UIController_UIShop, { defaultTab: 'left' });
    }

    _noPowerFun() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (
            this.gameModel.playerManager.getItemNum(Items.Power) <= 0 &&
            guideModel.hasGuideTrigger(GuideTriggerPowerBuyID)
        ) {
            guideModel.showGuideTrigger(GuideTriggerPowerBuyID);
            return;
        }

        const activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
        const saleBubbleTime: activityItemData = activityModel.getActivityDataMap(
            ActivityType.GiftPower,
        ) as activityItemData;
        if (saleBubbleTime) {
            const diffTime = this.gameModel.playerManager.getDiffTime();
            const currentTime = Date.now() / 1000 + diffTime;
            const end_time = saleBubbleTime['end_time'];
            const start_time = saleBubbleTime['start_time'];
            if (start_time <= currentTime && currentTime <= end_time) {
                this.emitUI(UIControllerName.UIController_UIGiftPower);
            } else {
                this.emitUI(UIControllerName.UIController_UIPowerBuy);
            }
        } else {
            this.emitUI(UIControllerName.UIController_UIPowerBuy);
        }
    }

    onCarnivalClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UICarnivalGame, { skipCloseEffect: true });
    }

    onCardClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIWalletFrenzyGame, { skipCloseEffect: true });
    }

    onTipDetailClick(node: { node: cc.Node }, onPopupShown?: () => void, onFailed?: () => void) {
        const clickNode = node.node;
        let itemid = 0;
        let type = 0;
        if (clickNode.name !== 'itemTitle' && clickNode.name !== 'bgTButton' && clickNode.name !== 'tip') {
            const runtimeClickNode = clickNode as GameWorkOrderNode;
            const orderGitemid = runtimeClickNode.__orderGitemid;
            const tipItemId = runtimeClickNode.__tipItemId;
            if (clickNode.children[0]?.active && orderGitemid !== undefined) {
                itemid =
                    this.gameModel.maps.find(v => v['gitemid'] === Number(orderGitemid))?.['id'] ??
                    Number(tipItemId ?? 0);
            } else {
                itemid = Number(tipItemId ?? clickNode.name);
            }
        } else {
            const [curx, cury] = this.gameModel.getCurrGamePos();
            const selectedCell = this.gameModel.board[cury]?.[curx];
            if (!selectedCell) {
                onFailed?.();
                return;
            }

            itemid = selectedCell.item;
            type = selectedCell.type;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.gameModel.onTipDetailItemid = itemid;
        this.openDetailTip({ itemid, type, showClose: true, onPopupShown, onFailed });
    }

    public openDetailTip(options: OpenDetailTipOptions) {
        const { itemid, type, showClose, onPopupShown, onFailed } = options;
        if (itemid === Items.shears || itemid === Items.universal || type === 2) {
            const json: {
                id: number;
                text: string;
                type?: number;
                onOpenSettled?: () => void;
                onOpenFailed?: () => void;
            } = {
                id: itemid,
                text: '',
                type,
                onOpenSettled: onPopupShown,
                onOpenFailed: onFailed,
            };
            if (itemid === Items.shears) {
                json.text = '拖拽到其它物品上来将它们剪成两个低等级的物品。合并来增加使用次数。';
            }
            if (itemid === Items.universal) {
                json.text = '拖拽万能宝石到另一个物品上来使该物品的等级提升1级。';
            }
            if (type === 2) {
                json.text = '被冻结的棋子会在倒计时结束后融化消失。但消失之前仍可以和普通棋子进行合并操作。';
            }

            this.emitUI(UIControllerName.UISpecialTipDetail, json);
        } else {
            this.gameModel.netStage(itemid, { showClose, onPopupShown, onFailed });
        }
    }

    private isOpeningBoxCell(
        cell: { item?: number; num?: number; end_time?: number; type?: number } | undefined,
        currentTime: number,
    ) {
        if (!cell || !cell.item) {
            return false;
        }

        const genData = this.gameModel.TbGeneratorData.get(Number(cell.item));
        if (genData?.type !== 4) {
            return false;
        }

        const maxNum = Number(genData.ttl_amount || 0);
        const isNormalPiece =
            cell.type === ChessType.Common || cell.type === ChessType.luck || cell.type === ChessType.superLuck;
        return isNormalPiece && Number(cell.num || 0) === maxNum && Number(cell.end_time || 0) > currentTime;
    }

    private hasOpeningBoxOnBoard() {
        const currentTime = Date.now() / 1000 + this.gameModel.playerManager.getDiffTime();
        return this.gameModel.board.some(row => row?.some(cell => this.isOpeningBoxCell(cell, currentTime)));
    }

    onOpenClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.gameModel.pendingBoxOpenRequest || this.isCurrentBoardActionPending()) {
            return;
        }
        const curX = this.gameModel.getCurrGamePos()[0];
        const curY = this.gameModel.getCurrGamePos()[1];
        if (this.hasOpeningBoxOnBoard()) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '已有宝箱正在开启中' });
            return;
        }

        const item = this.gameModel.board[curY]?.[curX];
        const guid = Number(item?.guid || 0);
        const sourceItemId = Number(item?.item || 0);
        if (!guid || !sourceItemId) {
            return;
        }
        const request: BoxOpenRequestContext = { x: curX, y: curY, sourceGuid: guid, sourceItemId };
        this.gameModel.pendingBoxOpenRequest = request;
        this.gameModel.requestBoardMutation<successResponse, openRequest>(
            {
                msgId: NetRequestCode.buildOpen,
                param: { 'source': guid },
            },
            response => {
                if (this.gameModel.pendingBoxOpenRequest !== request) {
                    return;
                }
                try {
                    this._onOpenSuccess(response, request);
                } catch (error: unknown) {
                    console.error('宝箱开启成功，本地棋盘同步异常，正在刷新', error);
                    this.emitUI(UIEventName.UIGame_refreshBoard);
                } finally {
                    this.gameModel.pendingBoxOpenRequest = undefined;
                }
            },
            response => {
                if (this.gameModel.pendingBoxOpenRequest !== request) {
                    return;
                }
                this.gameModel.pendingBoxOpenRequest = undefined;
                this._httpFailed(response);
            },
        );
    }

    private _onOpenSuccess(data: successResponse, request: BoxOpenRequestContext) {
        const { x: xPos, y: yPos, sourceGuid, sourceItemId } = request;
        try {
            SoundManager.Instance.PlaySound(SoundID.openBaoxiang);
            const responseMaps = this.gameModel.normalizeMapDataList(data['maps']);
            const item = responseMaps.find(map => Number(map['guid']) === sourceGuid);
            if (!item) {
                throw new Error('开箱成功回包未包含目标宝箱的棋盘数据');
            }
            const newj = {
                y: yPos,
                x: xPos,
                item: item['id'],
                mask: 0,
                guid: item['guid'],
                gitemid: item['gitemid'],
                num: item['num'],
                state: item['state'],
                end_time: item['end_time'],
                type: item['type'],
            };
            const dataPrivate = { newj, oldj: null, newX: xPos, newY: yPos, cate: PieceActionType.Create };
            this.emitUI(UIEventName.PieceCreate_privateEmit, {
                dataPrivate,
                auto: false,
                userOperation: true,
            });
            const [selectedX, selectedY] = this.gameModel.getCurrGamePos();
            if (selectedX === xPos && selectedY === yPos) {
                const b = { itemId: item['id'], guid: item['guid'] };
                this.emitUI(UIEventName.UIGame_setBottomDetail, b);
                this.emitUI(UIEventName.UIGame_playBtnNodeEffect, { name: 'speed', type: 'scale', scale: 1.02 });
            }
        } finally {
            // 成功回包即已开启，引导进度不依赖本地棋子显示是否成功。
            this.tryCompleteGuideTriggerAfterOpen(sourceItemId);
            this.refreshGuideFromOpenResponse(data);
        }
    }

    private tryCompleteGuideTriggerAfterOpen(sourceItemId: number) {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const targetItemId = Number(guideModel.getGuideTriggerStepData(GuideTriggerGiftOpenID, 1)?.value || 0);
        if (targetItemId > 0 && sourceItemId === targetItemId && guideModel.hasGuideTrigger(GuideTriggerGiftOpenID)) {
            guideModel.netGuideTrigger(GuideTriggerGiftOpenID);
        }
    }

    private refreshGuideFromOpenResponse(data: successResponse) {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (data['guide'] === undefined || data['guide'] === null) {
            return;
        }

        const serverGuide = Number(data['guide']);
        const localGuide = Number(guideModel.getGuideValue()) || 0;
        const guide = Math.max(serverGuide, localGuide);
        guideModel.setGuideValue(guide.toString());
        if (guide >= ServiceLocator.get<IJsonService>(ServiceName.Json).getLinearGuideCompletedValue()) {
            return;
        }
        if (guideModel.mainLinkGuideID.includes(guide.toString())) {
            return;
        }
        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(guide);
        if (!guideData || Number(guideData.prefab || 0) !== 1) {
            return;
        }
        this.emitUI(UIControllerName.UIGameGuide, {
            id: guide,
            guideTable: UIGameGuideTable.TBGuide,
        });
    }
    /** 戳破气泡（tear 单个 gitemid）：本地先删除表现，再走服务端回包补图 */
    onPunctureClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.isCurrentBoardActionPending()) {
            return;
        }

        const curX = this.gameModel.getCurrGamePos()[0];
        const curY = this.gameModel.getCurrGamePos()[1];
        const item = this.gameModel.board[curY]?.[curX];
        if (!item || item.type !== ChessType.bubble || !item.gitemid) {
            return;
        }
        this.emitUI(UIControllerName.UIController_uiCommonSkin, {
            itemId: item.item,
            callBack: UIEventName.UIGame_tearSkinHttp,
            argument: item.gitemid.toString(),
        });
    }
    /** 购买气泡道具：删除泡泡并请求后端 buy，回包后补回 show_maps */
    onBuyClick() {
        if (this.isCurrentBoardActionPending()) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        const curX = this.gameModel.getCurrGamePos()[0];
        const curY = this.gameModel.getCurrGamePos()[1];
        const item = this.gameModel.board[curY]?.[curX];
        if (!item || !item.gitemid) {
            return;
        }
        const isGreenChestAcceleration = item.type === ChessType.Common && isGreenChestItemId(Number(item.item || 0));
        if (!isRedChestItemId(Number(item.item || 0)) && !isGreenChestAcceleration) {
            SoundManager.Instance.PlaySound(SoundID.initGem);
        }
        const gitemid = item.gitemid;
        if (item.type === 1) {
            const num = this.node
                .getChildByName('bottom')
                .getChildByName('btnNode')
                .getChildByName('speed')
                .getChildByName('num')
                .getComponent(cc.Label).string;
            this.emitUI(UIControllerName.UIController_uiCommonSkin, {
                itemId: item.item,
                texts: `${num}`,
                callBack: UIEventName.UIGame_buySkinHttp,
                argument: gitemid.toString(),
            });
        }
        const tbGenerator = this.gameModel.TbGeneratorData.get(item.item);
        if (item.type === 0 && tbGenerator?.time && tbGenerator?.time > 0) {
            this.gameModel.buyGid = gitemid;
            const num = this.node
                .getChildByName('bottom')
                .getChildByName('btnNode')
                .getChildByName('speed')
                .getChildByName('num')
                .getComponent(cc.Label).string;
            const data = { name: `${item.item}-${item.guid}`, status: '' };
            this.emitUI(UIControllerName.UIController_uiCommonSkin, {
                itemId: item.item,
                texts: `${num}`,
                callBack: UIEventName.UIGame_buildCdSkinHttp,
                argument: data,
            });
        }
    }

    private setBag() {
        const bagNum = this.gameModel.bagNum;
        const bagId = this.gameModel.bagId;
        if (bagNum > 0 && bagId !== 0) {
            this.getChildByUrl('orderScroll/view/content/leftGroup/Bag').active = true;
            this.getChildByUrl('orderScroll/view/content/leftGroup/Bag/NumBg/num').getComponent(cc.Label).string =
                bagNum.toString();
            const atlas = this.getItemAtlas(this.gameModel.TbItem.get(bagId)?.document);
            if (atlas) {
                this.getChildByUrl('orderScroll/view/content/leftGroup/Bag/icon').getComponent(cc.Sprite).spriteFrame =
                    atlas.getSpriteFrame(`${bagId}`);
            }
        } else {
            this.getChildByUrl('orderScroll/view/content/leftGroup/Bag').active = false;
            UIUtil.stopRedJumpAnimation(this.getChildByUrl('orderScroll/view/content/leftGroup/Bag/NumBg'));
        }
    }

    private getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
    }

    private _httpFailed(response: ErrorResponse) {
        console.error('stageOp failed=', response);
        this.gameModel.overOder = 0;
        this.gameModel.buildAutoSourcePos = undefined;
        this.gameModel.pendingSellShowRevoke = false;
        this.emitUI(NetRequestEvent._httpFailed, response);
    }

    onMistClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.gameModel.setPrevGamePos(-1, -1);
        this.gameModel.setCurrGamePos(-1, -1);
        this.emitUI(UIControllerName.UIController_uiGameMist2);
    }
}
