import { ModelName } from '../Config/Constant';
import { UIEventName } from '../Config/UIEventName';
import { ActivityType } from '../Config/UIName';
import DataManager from '../Manager/DataManager';
import {
    decodeS2C_Activity_Notify,
    decodeS2C_FactoryOpen_Notify,
    decodeS2C_FogBoardAutoMergeOpen_Notify,
    decodeS2C_FogBoardAutoMergeUpdate_Notify,
    decodeS2C_StatePatch_Notify,
} from '../ServerProxy/Protocol';
import { convertLongToNumber, longToNumber } from '../ServerProxy/ProtoLongUtil';
import { SocketId } from '../ServerProxy/msgID';
import { IDataModel } from '../../FrameWork/IDataModel';
import { ClientEvent } from '../Config/types';
import type MistDataModel from './MistDataModel';
import type GameDataModel from './GameDataModel';
import type SeasonDataModel from './SeasonDataModel';

export default class CommonNotifyDataModel extends IDataModel {
    private readonly receivedOrderPushes = new Set<string>();

    constructor() {
        super();
        this.addUIEventListener(SocketId.S2C_Activity_Notify, this.onActivityNotify, this);
        this.addUIEventListener(SocketId.S2C_Notify, this.onStatePatchNotify, this);
        this.addUIEventListener(SocketId.S2C_FactoryOpen_Notify, this.onFactoryOpen, this);
        this.addUIEventListener(SocketId.S2C_FogBoardAutoMergeOpen_Notify, this.onAutoMergeOpen, this);
        this.addUIEventListener(SocketId.S2C_FogBoardAutoMergeUpdate_Notify, this.onAutoMergeUpdate, this);
        this.addUIEventListener(ClientEvent.BinSocketReady, this.resetOrderPushes, this);
    }

    public clear(): void {
        super.clear();
        this.removeUIEventListener(SocketId.S2C_Activity_Notify, this.onActivityNotify, this);
        this.removeUIEventListener(SocketId.S2C_Notify, this.onStatePatchNotify, this);
        this.removeUIEventListener(SocketId.S2C_FactoryOpen_Notify, this.onFactoryOpen, this);
        this.removeUIEventListener(SocketId.S2C_FogBoardAutoMergeOpen_Notify, this.onAutoMergeOpen, this);
        this.removeUIEventListener(SocketId.S2C_FogBoardAutoMergeUpdate_Notify, this.onAutoMergeUpdate, this);
        this.removeUIEventListener(ClientEvent.BinSocketReady, this.resetOrderPushes, this);
        this.resetOrderPushes();
    }

    private resetOrderPushes(): void {
        this.receivedOrderPushes.clear();
        DataManager.getInstance().getModel<GameDataModel>(ModelName.GameData)?.resetOrderPushSequences();
    }

    // 两条通知不带活动和期号，只能投递给本次连接已用全盘快照确认的棋盘。
    private getActiveMistBoard(): MistDataModel | undefined {
        const manager = DataManager.getInstance();
        const boards = [ModelName.MistData, ModelName.Mist2Data]
            .map(name => manager.getModel<MistDataModel>(name))
            .filter(model => model?.hasQuickMergeBoard);
        return boards.length === 1 ? boards[0] : undefined;
    }

    private onAutoMergeOpen(data: Uint8Array): void {
        const model = this.getActiveMistBoard();
        if (!model) return;
        try {
            const message = decodeS2C_FogBoardAutoMergeOpen_Notify(data);
            model.applyQuickMergeOpen(message['level'] ?? 0, message['task_point'] ?? 0, message['upgrade_need'] ?? 0);
        } catch {
            this.emitUI(UIEventName.UIMistGame_requestRefresh);
        }
    }

    private onAutoMergeUpdate(data: Uint8Array): void {
        const model = this.getActiveMistBoard();
        if (!model) return;
        try {
            const message = decodeS2C_FogBoardAutoMergeUpdate_Notify(data);
            model.applyQuickMergeProgress(message['level'] ?? 0, message['upgrade_need'] ?? 0, message['is_upgrade'] === 1);
        } catch {
            this.emitUI(UIEventName.UIMistGame_requestRefresh);
        }
    }

    private onFactoryOpen(data: Uint8Array): void {
        const gameModel = DataManager.getInstance().getModel<GameDataModel>(ModelName.GameData);
        try {
            const notify = decodeS2C_FactoryOpen_Notify(data);
            const unlocked = notify['unlock_grids'] || [];
            console.log('[Socket][push][Factory] route=FactoryOpen', {
                'factory_open': notify['factory_open'] ?? 0,
                'unlock_grids': unlocked,
            });
            gameModel?.applyFactoryOpen(notify['factory_open'] === 1, unlocked);
        } catch (error) {
            console.error('[Socket][error][Factory] route=FactoryOpen 工厂开放通知处理失败', error);
            gameModel?.queryWarehouse();
        }
    }

    private onStatePatchNotify(data: Uint8Array): void {
        try {
            const responseData = convertLongToNumber(decodeS2C_StatePatch_Notify(data));
            const requestId = responseData['request_id'];
            const sequence = responseData['server_seq'] || 0;
            const menus = responseData['menus'];
            if (menus?.length) {
                console.log('[StatePatch] 长连接订单推送', {
                    'request_id': requestId,
                    'server_seq': sequence,
                    'menus': menus,
                });
            }
            const gameModel = DataManager.getInstance().getModel<GameDataModel>(ModelName.GameData);
            // 在去重前记录原始暂存字段，方便按合成请求号核对推送顺序和重复包。
            if (
                gameModel?.factoryRewardPending ||
                responseData['bag_id'] !== undefined ||
                responseData['bag_count'] !== undefined ||
                responseData['need_refresh']
            ) {
                console.log(`[Socket][push][Factory] route=StatePatch requestId=${requestId || '-'}`, {
                    'request_id': requestId,
                    'server_seq': sequence,
                    'bag_id': responseData['bag_id'],
                    'bag_count': responseData['bag_count'],
                    'need_refresh': responseData['need_refresh'] ?? false,
                });
            }
            if (!gameModel) {
                return;
            }
            const pushKey = sequence
                ? `sequence:${sequence}:${requestId || ''}`
                : requestId
                  ? `request:${requestId}`
                  : '';
            if (pushKey && this.receivedOrderPushes.has(pushKey)) {
                return;
            }
            if (pushKey) {
                this.receivedOrderPushes.add(pushKey);
                // 仅保留去重窗口，不让登录期间的请求历史无限增长。
                if (this.receivedOrderPushes.size > 256) {
                    const oldestPushKey = this.receivedOrderPushes.values().next().value;
                    if (oldestPushKey !== undefined) this.receivedOrderPushes.delete(oldestPushKey);
                }
            }
            // 不等待 HTTP，避免较早请求的慢回包把推送落地顺序倒过来。
            gameModel.applyPushedOrders(menus, sequence);
            if (responseData['need_refresh']) {
                gameModel.netEnterInfo();
                this.emitUI(UIEventName.UIGame_refreshBoard);
            } else if (gameModel.factoryRewardPending && responseData['bag_count'] && responseData['bag_id']) {
                gameModel.recordFactoryBagPatch(requestId);
            }
        } catch (error) {
            console.error('[StatePatch] 长连接推送解析或订单同步失败:', error);
        }
    }

    private onActivityNotify(data: Uint8Array): void {
        const responseData = decodeS2C_Activity_Notify(data);
        const activityId = responseData['Data'] ? longToNumber(responseData['Data']) : 0;
        if (activityId !== ActivityType.Season) {
            return;
        }

        DataManager.getInstance().getModel<SeasonDataModel>(ModelName.SeasonData)?.netSeasonpassinfo();
    }
}
