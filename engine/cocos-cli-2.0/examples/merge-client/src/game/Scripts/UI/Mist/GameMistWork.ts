import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';

import {
    SoundID,
    ModelName,
    NetRequestCode,
    UIEventNameM,
    PieceActionType,
    ItemCate,
    OpenID,
} from '../../Config/Constant';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';

import type GameMistDataModel from '../../DataModel/GameMistDataModel';
import type MapDataModel from '../../DataModel/MapDataModel';
import GameMistCreate from '../../Game/GameMistCreate';
import GameUtil from '../../Game/GameUtil';
import TouchMove from '../../Game/TouchMove';
import DataManager from '../../Manager/DataManager';
import {
    type acquireRequest,
    type ErrorResponse,
    type mapData,
    type mistBroadResponse,
    type PendingMistBagRequest,
    type PieceJsonPos,
} from '../../Config/types';

export default class GameMistWork extends UIComponent {
    gameMistModel: GameMistDataModel = DataManager.getInstance().getModel(ModelName.GameMistData) as GameMistDataModel;
    private returnOpenID = OpenID.Main;

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIMistGame_closeGameMistCreate, this.onClickClose, this);
    }

    public setReturnOpenID(returnOpenID?: number): void {
        this.returnOpenID = returnOpenID === OpenID.Game ? OpenID.Game : OpenID.Main;
    }

    onClickClose() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.getComponent(GameMistCreate)?.stopMistRuntime();

        if (this.returnOpenID === OpenID.Game) {
            this.emitUI(UIControllerName.UIController_uiGame);
        } else {
            const mapData = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
            mapData.netbuildInfo(true);
            //this.emitUI(UIControllerName.UIController_uiMain);
        }
    }
    onClickbtnCollection() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UIMistCollection);
    }
    onClickbtnTask() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UIMistTask);
    }
    onClicbtnScore() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UIMistScore);
    }
    onClickBag(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.getComponent(GameMistCreate)?.canPutMistBagItem()) {
            return;
        }
        const bagNum = this.gameMistModel.bagNum;
        const bagId = this.gameMistModel.bagId;
        if (bagNum > 0 && bagId !== 0) {
            if (this.gameMistModel.pendingBagRequests.size >= bagNum) {
                return;
            }
            const board = this.gameMistModel.getBoard();
            const surroundingCoords = GameUtil.findNearestEmpty({
                startX: 0,
                startY: 0,
                board,
                skipEmptyPos: (x, y) => this.gameMistModel.isPendingBoardActionCell(x, y),
            });
            if (!surroundingCoords || Array.isArray(surroundingCoords)) {
                const curNode = this.getChildByUrl('Bag');
                this.emitUI(UIControllerName.UIController_uiCommonGameTip, { text: '棋盘已满', node: curNode });
                return;
            }
            let dest = 0;
            this.gameMistModel.TbBoardData.forEach((v, i) => {
                if (v.pos === `${surroundingCoords.y}-${surroundingCoords.x}`) {
                    dest = i;
                }
            });

            const request: PendingMistBagRequest = {
                dest,
                x: surroundingCoords.x,
                y: surroundingCoords.y,
                owner: this,
            };
            if (!dest || !this.gameMistModel.reservePendingBagRequest(request)) {
                return;
            }
            try {
                HttpManager.Instance.request<mistBroadResponse, acquireRequest>(
                    {
                        msgId: NetRequestCode.fogboardput,
                        param: { 'dest': request.dest },
                    },
                    data => this._acquireSuccess(data, request),
                    error => this.onAcquireFailed(error, request),
                );
            } catch (error) {
                console.error('[GameMistWork] fog bag request failed', error);
                this.onAcquireFailed({ 'msgId': NetRequestCode.fogboardput, 'msg': '背包取出失败，请重试' }, request);
            }
        } else {
            alert('背包里没有道具了哦');
        }
    }

    _acquireSuccess(data: mistBroadResponse, request: PendingMistBagRequest): void {
        if (this.gameMistModel.pendingBagRequests.get(request.dest) !== request) {
            return;
        }
        try {
            if (cc.isValid(this.node, true)) {
                this.applyAcquireSuccess(data);
            }
        } finally {
            this.gameMistModel.finishPendingBagRequest(request);
            if (cc.isValid(this.node, true)) {
                this.getComponent(GameMistCreate)?.onMistBagRequestFinished();
            }
        }
    }

    private onAcquireFailed(response: ErrorResponse, request: PendingMistBagRequest): void {
        if (!this.gameMistModel.finishPendingBagRequest(request) || !cc.isValid(this.node, true)) {
            return;
        }
        this.getComponent(GameMistCreate)?.onMistBagRequestFinished();
        this._httpFailed(response);
    }

    private applyAcquireSuccess(data: mistBroadResponse): void {
        const bagIcon = this.getChildByUrl('Bag/icon');
        const bagWorldPos = bagIcon?.parent ? bagIcon.parent.convertToWorldSpaceAR(bagIcon.getPosition()) : undefined;
        this.gameMistModel.setBagNum(data['fog_bag_count']);
        this.gameMistModel.setBagId(data['fog_bag_id']);
        this.emitUI(UIEventName.UIGame_setMistBag, {
            bagNum: data['fog_bag_count'],
            bagId: data['fog_bag_id'],
        });

        const fogMaps = this.gameMistModel.normalizeMapDataPatchList(data['fog_maps']);
        if (fogMaps.length > 0) {
            const changeList: PieceJsonPos[] = [];
            const touchMove = this.getComponent(TouchMove);

            fogMaps.forEach((v: mapData) => {
                const pos = this.getBoardPosByGuid(Number(v['guid']));
                if (!pos) {
                    return;
                }

                const oldCell = this.gameMistModel.getBoard()[pos.y]?.[pos.x];
                const posData: PieceJsonPos = {
                    y: pos.y,
                    x: pos.x,
                    item: Number(v['id'] ?? oldCell?.item ?? 0),
                    mask: Number(v['mask'] ?? oldCell?.mask ?? 0),
                    guid: Number(v['guid'] ?? oldCell?.guid ?? 0),
                    gitemid: Number(v['gitemid'] ?? oldCell?.gitemid ?? 0),
                    num: Number(v['num'] ?? oldCell?.num ?? 0),
                    state: Number(v['state'] ?? oldCell?.state ?? 0),
                    end_time: Number(v['end_time'] ?? oldCell?.end_time ?? 0),
                    type: Number(v['type'] ?? oldCell?.type ?? 0),
                    shade: Number(v['shade'] ?? oldCell?.shade ?? 0),
                };

                changeList.push(posData);

                const itemData = this.gameMistModel.TbItem.get(posData.item);
                if (bagWorldPos && posData.item !== 0 && itemData?.cate !== ItemCate.Prop) {
                    touchMove?.queueBuildTransitionFromWorld({
                        sourceWorldPos: cc.v2(bagWorldPos.x, bagWorldPos.y),
                        targetX: posData.x,
                        targetY: posData.y,
                        options: { generatorPieceFlight: true },
                    });
                }
            });

            this.syncMistMapsFromFogMaps(fogMaps);
            if (changeList.length > 0) {
                this.emitUI(UIEventNameM.GAMECHANGE, { data: changeList, cate: PieceActionType.Create, auto: false });
            }
        }
    }

    protected onDestroy(): void {
        this.gameMistModel.pendingBagRequests.forEach(request => {
            if (request.owner === this) {
                this.gameMistModel.finishPendingBagRequest(request);
            }
        });
        super.onDestroy();
    }

    private getBoardPosByGuid(guid: number) {
        const pos = this.gameMistModel.TbBoardData.get(Number(guid))?.pos;
        if (!pos) {
            return undefined;
        }
        const posArr = pos.split('-');
        return {
            x: Number(posArr[1]),
            y: Number(posArr[0]),
        };
    }

    private syncMistMapsFromFogMaps(fogMaps: mapData[]) {
        const nextMaps = this.gameMistModel.maps.slice();
        fogMaps.forEach(item => {
            const mapIndex = nextMaps.findIndex(v => {
                if (item['gitemid'] && v['gitemid'] === item['gitemid']) {
                    return true;
                }
                return !!item['guid'] && v['guid'] === item['guid'];
            });
            if (mapIndex === -1) {
                nextMaps.push(item);
            } else {
                nextMaps[mapIndex] = { ...nextMaps[mapIndex], ...item };
            }
        });
        this.gameMistModel.setMaps(nextMaps);
    }

    /** 通用失败回调：记录错误并清理部分中间态 */
    _httpFailed(response: ErrorResponse) {
        console.error('stageOp failed=', response);
        this.gameMistModel.overOder = 0;
        this.gameMistModel.pendingSellShowRevoke = false;
        this.emitUI(UIEventName.UIMistGame_requestRefresh);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'], error: response });
    }

    onClickRule() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UIMistRule);
    }
}
