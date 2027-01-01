import HttpManager from '../../FrameWork/manager/HttpManager';
import { util } from '../../FrameWork/Utils/util';
import { ModelEvent, NetRequestCode, UIControllerName, UIEventName, SeverIPs } from '../Constant';
import { MD5 } from '../../FrameWork/Lib/MD5';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import {
    ReportLog,
    ReportLogNew,
    type ErrorResponse,
    type ItemUseResponse,
    type PlayResponse,
    type PlayTestRequest,
    type ShareRequest,
    type ShareResponse,
    type WinRequest,
    type WinResponse,
} from '../types';
import { IDataModel } from './IDataModel';

export default class CasualData extends IDataModel {
    netResult() {
        const val = `${GameManager.getInstance().gameMD5Time}yueli2025`;
        const token = MD5.getMD5(val);
        const params: WinRequest = {
            'win': 1,
            'token': token,
            'move': GameManager.getInstance().reportNew.Resulte4,
            'count': GameManager.getInstance().blockTotalCount,
            'item1': GameManager.getInstance().reportNew.Field3,
            'item2': GameManager.getInstance().reportNew.Field4,
            'item3': GameManager.getInstance().reportNew.Field5,
            'item4': GameManager.getInstance().reportNew.Field6,
        };

        HttpManager.Instance.request<WinResponse, WinRequest>(
            {
                msgId: NetRequestCode.stageResult,
                param: params,
            },
            this._onResultSuccess.bind(this),
            this._onResultFailed.bind(this),
        );
    }

    netPlay() {
        const params: PlayTestRequest = {
            'id': PlayerManager.getInstance().getMapID(),
        };
        const msgId = PlayerManager.getInstance().getPlayRequestCode(SeverIPs.official === HttpManager.address);

        HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
            {
                msgId,
                param: params,
            },
            this._onPlaySuccess.bind(this),
            this._onPlayFailed.bind(this),
        );
    }

    netAd() {
        HttpManager.Instance.request<WinResponse, ItemUseResponse>(
            {
                msgId: NetRequestCode.stageAd,
                param: { 'id': 0 },
            },
            this._onAdSuccess.bind(this),
            this._onAdFailed.bind(this),
        );
    }

    netShare(cate: number) {
        HttpManager.Instance.request<ShareResponse, ShareRequest>(
            {
                msgId: NetRequestCode.stageShare,
                param: { 'cate': cate },
            },
            this._onShareSuccess.bind(this),
            this._onShareFailed.bind(this),
        );
    }

    private _onAdSuccess(response: WinResponse) {
        util.Log('CasualAdSuccess', response);
        if (typeof response['ad'] === 'number') {
            PlayerManager.getInstance().ad = response['ad'];
        }
        for (const item of response['items'] || []) {
            PlayerManager.getInstance().setItems(item['id'], item['num']);
        }
        this.emitUI(ModelEvent.CasualAdSuccess, response);
        this.emitUI(UIEventName.UIMain_setPower);
    }

    private _onAdFailed(response: ErrorResponse) {
        console.error('CasualAdFailed', response);
        this.emitUI(ModelEvent.CasualAdFail, response);
        this.emitUI(UIControllerName.UIController_uiCommonTip, {
            text: response['code'] > 70000 ? response['msg'] : '网络异常，请检查网络！',
        });
    }

    private _onShareSuccess(response: ShareResponse) {
        util.Log('CasualShareSuccess', response);
        PlayerManager.getInstance().casual_share_game = response['casual_share_game'] || 0;
        for (const item of response['items'] || []) {
            PlayerManager.getInstance().setItems(item['id'], item['num']);
        }
        this.emitUI(UIEventName.UIMain_setPower);
        this.emitUI(ModelEvent.CasualShareSuccess, response);
    }

    private _onShareFailed(response: ErrorResponse) {
        console.error('CasualShareFailed', response);
        this.emitUI(ModelEvent.CasualShareFail, response);
    }

    private _onResultSuccess(response: WinResponse) {
        util.Log('CasualResultSuccess', response);
        if (response['cheat'] === 1) {
            this.emitUI(ModelEvent.CasualResultSuccess, response);
            return;
        }
        PlayerManager.getInstance().setMapID(response['next_id']);
        PlayerManager.getInstance().setCurrentPassStage(response['stage_id']);
        GameManager.getInstance().last_lose = 0;
        this.emitUI(ModelEvent.CasualResultSuccess, response);
    }

    private _onResultFailed(response: ErrorResponse) {
        console.error('CasualResultFailed', response);
        this.emitUI(ModelEvent.CasualResultFail, response);
    }

    private _onPlaySuccess(response: PlayResponse) {
        GameManager.getInstance().setDataMap(response);
        GameManager.getInstance().isFirst = true;
        GameManager.getInstance().report = new ReportLog();
        GameManager.getInstance().reportNew = new ReportLogNew();
        this.emitUI(ModelEvent.CasualPlaySuccess, response);
    }

    private _onPlayFailed(response: ErrorResponse) {
        console.error('CasualPlayFailed', response);
        this.emitUI(ModelEvent.CasualPlayFail, response);
    }
}
