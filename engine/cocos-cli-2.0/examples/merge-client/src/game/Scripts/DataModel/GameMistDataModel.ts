import HttpManager from '../../FrameWork/manager/HttpManager';
import { ServiceName, ItemCate, NetRequestCode } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import { NetRequestEvent } from '../ServerProxy/NetRequestCode';
import {
    type buyRequest,
    type enterResponse,
    type ErrorResponse,
    type GameMistStatePatch,
    type mapData,
    type orderData,
    type PendingBuildRequest,
    type PendingMistBagRequest,
    type PendingMistSellRequest,
    type PendingSandRequest,
    type PieceJson,
    type PlayTestRequest,
    type speedResponse,
    type StageResponse,
    type successResponse,
    type task,
    type task_point,
} from '../Config/types';
import { IDataModel } from '../../FrameWork/IDataModel';
import type { TBBoard } from '../Config/JsonTypes';

export default class GameMistDataModel extends IDataModel {
    constructor() {
        super();
        this.addUIEventListener(UIEventName.GameMistData_applyStatePatch, this.applyStatePatch, this);
    }

    /** 当前棋盘数据：二维数组 [y][x]，来自 tbBoard + maps/grids */
    public board: PieceJson[][] = [];
    public boardRecovering = false;
    public TbGeneratorData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbFogGeneratorData(); //生成器
    public TbAir = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbAirplane(); //空投表
    public get TbAirList() {
        return ServiceLocator.get<IJsonService>(ServiceName.Json).getTbAirplaneList(); //空投表
    }
    /** 配表：全局表*/
    public get TbGlobal() {
        return ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData(); //全局表
    }
    /** 配表：棋盘格子（tbBoard），用于 guid <-> pos 互查 */
    public TbBoardData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbFogBoardData(); //棋盘表
    private reversedBoardRows = false;

    public get boardRowsReversed(): boolean {
        return this.reversedBoardRows;
    }

    public setBoardRowsReversed(reversed: boolean): void {
        const source = this.jsonService.getTbFogBoardData();
        this.reversedBoardRows = reversed;
        if (!reversed) {
            this.TbBoardData = source;
            return;
        }
        const maxY = Array.from(source.values()).reduce(
            (maxRow, cell) => Math.max(maxRow, Number(cell.pos.split('-')[0])),
            0,
        );
        const boardData = new Map<number, TBBoard>();
        source.forEach((cell, guid) => {
            const [row, column] = cell.pos.split('-');
            boardData.set(guid, { ...cell, pos: `${maxY - Number(row)}-${column}` });
        });
        // 只改当前棋盘的坐标映射，JsonService 配表与服务器 guid 保持原值。
        this.TbBoardData = boardData;
    }
    /** 配表：道具（tbItem），包含等级/图集/价格等 */
    public TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getFogItemsData(); //道具表
    public TbLevel = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLevel(); //等级表
    public pendingSellShowRevoke = false;
    /** 玩家运行态数据（maps/orderData/...） */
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

    public pendingBuildRequests = new Map<number, PendingBuildRequest>();
    public pendingSandRequests = new Map<number, PendingSandRequest>();
    public pendingBagRequests = new Map<number, PendingMistBagRequest>();
    public pendingSellRequest?: PendingMistSellRequest;
    public buildRequestIdSeed = 0;

    public reservePendingBagRequest(request: PendingMistBagRequest): boolean {
        const cell = this.board[request.y]?.[request.x];
        if (
            this.pendingBagRequests.has(request.dest) ||
            this.isPendingBoardActionCell(request.x, request.y) ||
            !cell ||
            cell.item !== 0 ||
            cell.mask !== 0
        ) {
            return false;
        }
        this.pendingBagRequests.set(request.dest, request);
        return true;
    }

    public finishPendingBagRequest(request: PendingMistBagRequest): boolean {
        if (this.pendingBagRequests.get(request.dest) !== request) {
            return false;
        }
        this.pendingBagRequests.delete(request.dest);
        return true;
    }

    public isPendingBoardActionCell(x: number, y: number): boolean {
        if (this.boardRecovering) return true;
        if (this.pendingSellRequest?.x === x && this.pendingSellRequest.y === y) {
            return true;
        }
        const gitemid = this.board[y]?.[x]?.gitemid;
        if (gitemid && this.pendingSandRequests.has(gitemid)) {
            return true;
        }
        let pending = false;
        this.pendingSandRequests.forEach(request => {
            if (request.x === x && request.y === y) {
                pending = true;
            }
        });
        this.pendingBagRequests.forEach(request => {
            if (request.x === x && request.y === y) {
                pending = true;
            }
        });
        return pending;
    }

    public boxOpenPos: number[] = [-1, -1];

    public onTipDetailItemid: number = 0; //点击详情的id
    //
    private currGamePos: number[] = [-1, -1]; //x,y
    public maps: mapData[] = []; //地图数据
    public point: number = 0; //积分数据
    public reward: number[] = []; //奖励数据
    public boardIndex: number = 0; //棋盘格子位置
    public mistEndTime: number = 0; //迷雾结束时间

    public TaskReward: number[] = []; //订单奖励任务完成情况 //gitemid
    public airNum: number = 0; //空投数量
    public airTime: number = 0; //空投时间戳
    public airTag: number = 0; //空投tag
    public superTimes: number = 0; //超能次数.. 是否第一次开启八倍速引导 0未开启过 1 开启过
    public orderData: orderData[] = []; //订单数据
    public orderTime: number = 0; //订单数据
    public bagNum = 0; //背包数量
    public bagId = 0; //背包道具id

    public good_feedback = 0; //笑脸个数
    public heatfireTimes: number = 0; //火焰狂热时间
    public heatfireCount: number = 0; //火焰狂热领取的数量
    public heatfireTag: number = 0; //火焰狂热领取挡位 1-3
    public tipDeatilLevel: number = 0; //详情页棋子等级
    public fiveStarTimes: number = 0; //浣熊订单五星卡截止时间
    public fiveStarTag: number = 0; //浣熊订单五星卡 是否弹窗 0：没有

    public carnivalTimes: number = 0; //能量狂欢截止时间
    public carnivalTag: number = 0; //能量狂欢 是否弹窗 0：没有

    public oldCoinNum = 0; //上一次金币数量，用于判断增加还是减少

    public oldGemNum = 0; //上一次宝石数量，用于判断增加还是减少

    public jiaoseName: string = ''; //角色名字

    public jiaoseAnimNode?: cc.Node; //角色动画节点

    public fiveStarNode?: cc.Node; // 浣熊订单节点

    public buildCount: number = 0; //看广告生成器次数

    public taskInfo: task[] = []; //当前每日任务

    public taskPoint!: task_point; //任务参数

    public lastStar: number = 0;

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
    public setBagNum(data: number) {
        const value = Number(data);
        this.bagNum = isNaN(value) ? 0 : value;
    }
    public setBagId(data: number) {
        const value = Number(data);
        this.bagId = isNaN(value) ? 0 : value;
    }

    private applyStatePatch(data: GameMistStatePatch) {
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

    public setBuildCount(data: number) {
        this.buildCount = data;
    }
    public setLastStar(data: number) {
        this.lastStar = data;
    }
    public setGood_feedback(data: number) {
        this.good_feedback = data;
        this.emitUI(UIEventName.UIGame_setFeedBack);
    }
    public setOrderData(data: orderData[]) {
        const sortData = this.normalizeOrderDataList(data).sort((a, b) => b['guid'] - a['guid']);
        this.orderData = sortData;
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
        if (this.airTime > 0 || data === 0) {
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
        return {
            'guid': Number(source['guid'] ?? 0) || 0,
            'bills': bills,
            'show_reward': showReward,
            'state': Number(source['state'] ?? 0) || 0,
            'type': Number(source['type'] ?? 0) || 0,
            'smile': Number(source['smile'] ?? 0) || 0,
            'avatar': Number(source['avatar'] ?? 0) || 0,
            'chess_reward': Array.isArray(source['chess_reward'])
                ? source['chess_reward'].map(value => Number(value) || 0)
                : [],
        };
    }

    public normalizeOrderDataList(raw: unknown): orderData[] {
        return Array.isArray(raw) ? raw.map(item => this.normalizeOrderData(item)) : [];
    }

    public setMaps(data: mapData[]) {
        this.maps = Array.isArray(data) ? data : [];
    }

    public setPoint(data: number) {
        this.point = data;
        this.emitUI(UIEventName.UIMistGame_setMainUI);
    }

    public setReward(data: number[]) {
        if (this.reward === data) {
            return;
        }
        this.reward = data;
    }
    public setEndTime(data: number) {
        this.mistEndTime = data;
    }

    public setBoardIndex(data: string | number): void {
        const boardIndex = Number(data);
        if (!Number.isFinite(boardIndex)) {
            return;
        }
        this.boardIndex = boardIndex;
        this.emitUI(UIEventName.UIMistGame_setBoardIndex);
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

    /**网络请求 */
    netRecall(dest: number) {
        HttpManager.Instance.request<successResponse, PlayTestRequest>(
            {
                msgId: NetRequestCode.recall,
                param: { 'dest': dest },
            },
            this._onRevokeSuccess.bind(this),
            this._onRevokeFailed.bind(this),
        );
    }
    _onRevokeSuccess(data: successResponse) {
        this.emitUI(NetRequestEvent._onRevokeSuccess, data);
    }
    _onRevokeFailed(err: ErrorResponse) {
        this._httpFailed(err);
    }
    //
    public requestDoubleClickAt(x: number, y: number, showRevoke = true): void {
        if (
            this.pendingSellRequest ||
            x === -1 ||
            y === -1 ||
            !this.board[y]?.[x] ||
            this.isPendingBoardActionCell(x, y)
        ) {
            return;
        }
        const guid = this.board[y][x].guid;
        const item = this.board[y][x].item;
        if (!guid || !item) {
            return;
        }
        this.pendingSellShowRevoke = showRevoke;
        this.itemId = this.board[y][x].gitemid;
        const cate = this.TbItem.get(item)?.cate;
        if (cate === ItemCate.Generator) {
            this.emitUI(UIControllerName.UIController_uiCommonSkin, {
                itemId: item,
                callBack: UIEventName.UIGame_sellSkinHttp,
                argument: `${guid}-${item}`,
            });
        } else {
            //this.sellSkinHttp(`${guid}-${item}`);
            this.emitUI(UIEventName.UIGame_sellSkinHttp, `${guid}-${item}`);
        }
    }
    //
    public netStage(itemid: number) {
        const level = this.TbItem.get(itemid)?.level;
        this.tipDeatilLevel = level ?? 0;
        this.onTipDetailItemid = itemid;
        HttpManager.Instance.request<StageResponse, buyRequest>(
            {
                msgId: NetRequestCode.Stage,
                param: { 'id': itemid },
            },
            this._onStageSuccess.bind(this),
            this._httpFailed.bind(this),
        );
    }
    _onStageSuccess(data: StageResponse) {
        const level = Math.max(data['max_level'], this.tipDeatilLevel);
        const itemid = this.onTipDetailItemid;
        const tbItem = this.TbItem.get(Number(itemid));
        if (tbItem?.cate === ItemCate.Sand) {
            const json = {
                id: itemid,
                text: '',
                max: level,
            };
            json.text = tbItem.desc;
            this.emitUI(UIControllerName.UISpecialTipDetail, json);
        } else {
            const json = {
                id: this.onTipDetailItemid,
                max: this.tipDeatilLevel,
                stage: data['max_level'],
            };
            this.emitUI(UIControllerName.UITipDetail, json);
        }
    }
    /** 通用失败回调：记录错误并清理部分中间态 */
    _httpFailed(response: ErrorResponse) {
        console.error('stageOp failed=', response);
        this.overOder = 0;
        this.pendingSellShowRevoke = false;
        this.emitUI(UIEventName.UIMistGame_requestRefresh);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'], error: response });
    }
    //
    public netEnterGame() {
        HttpManager.Instance.request<enterResponse, {}>(
            {
                msgId: NetRequestCode.enterGame,
                param: {},
            },
            this.enterGameSuccess.bind(this),
            this.enterGameFailed.bind(this),
        );
    }

    enterGameSuccess(res: enterResponse) {
        this.emitUI(NetRequestEvent.enterGameSuccess, res);
    }

    enterGameFailed(err: ErrorResponse) {
        console.error(err);
        this._httpFailed(err);
    }

    public netEnterInfo() {
        HttpManager.Instance.request<enterResponse, {}>(
            {
                msgId: NetRequestCode.enterInfo,
                param: {},
            },
            this.enterInfoSuccess.bind(this),
            this.enterInfoFailed.bind(this),
        );
    }

    enterInfoSuccess(res: enterResponse) {
        this.emitUI(NetRequestEvent.enterInfoSuccess, res);
    }

    enterInfoFailed(err: ErrorResponse) {
        console.error(err);
        this._httpFailed(err);
    }

    public netAirdrop(data: string) {
        HttpManager.Instance.request<successResponse, { dests: string }>(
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
        this._httpFailed(err);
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
        this._httpFailed(err);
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
        this._httpFailed(err);
    }

    public netSand(data: number) {
        HttpManager.Instance.request<successResponse, { gitemid: number }>(
            {
                msgId: NetRequestCode.sand,
                param: { 'gitemid': data },
            },
            this.netSandSuccess.bind(this),
            this.netSandFailed.bind(this),
        );
    }

    netSandSuccess(res: successResponse) {
        this.emitUI(NetRequestEvent._onSandSuccess, res);
    }

    netSandFailed(err: ErrorResponse) {
        console.error(err);
        this._httpFailed(err);
    }

    public netFire() {
        HttpManager.Instance.request<enterResponse, {}>(
            {
                msgId: NetRequestCode.heatfire,
                param: {},
            },
            this.netHeatfireSuccess.bind(this),
            this._httpFailed.bind(this),
        );
    }

    netHeatfireSuccess(res: enterResponse) {
        this.heatfireCount = res['heatfire_count'];
        this.heatfireTag = res['heatfire_tag'];
        if (res['menus']) {
            this.setOrderData(res['menus']);
            this.emitUI(UIEventName.UIGame_refreshOrder);
        }
    }

    public setIsSale(data: boolean) {
        this.isSale = data;
    }

    public setTaskInfo(data: task[]) {
        this.taskInfo = data;
    }

    public setTaskPoint(data: task_point) {
        this.taskPoint = data;
    }
}
