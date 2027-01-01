import HttpManager from '../../FrameWork/manager/HttpManager';
import { util } from '../../FrameWork/Utils/util';
import { GameType, ModelEvent, NetRequestCode } from '../Constant';
import PlayerManager from '../Manager/PlayerManager';
import { type BoxRequest, type ErrorResponse, type WinResponse } from '../types';
import { IDataModel } from './IDataModel';

export default class BoxData extends IDataModel {
    private requestStageMode = false;

    netBox(id: number, isStageMode = PlayerManager.getInstance().type === GameType.Stage) {
        this.requestStageMode = isStageMode;
        const params: BoxRequest = {
            'id': id,
        };

        HttpManager.Instance.request<WinResponse, BoxRequest>(
            {
                msgId: isStageMode ? NetRequestCode.stageBox : NetRequestCode.BoxGet,
                param: params,
            },
            this._onBoxSuccess.bind(this),
            this._onBoxFailed.bind(this),
        );
    }

    _onBoxSuccess(res: WinResponse) {
        util.Log('_onBoxSuccess', res);

        const boxs = res['boxs'] || [];
        PlayerManager.getInstance().setBoxs(PlayerManager.getInstance().parseBoxIDs(boxs), this.requestStageMode);

        if (res['ad']) {
            PlayerManager.getInstance().ad = res['ad'];
        }

        this.emitUI(ModelEvent.BoxNetSuccess, res);
    }

    _onBoxFailed(res: ErrorResponse) {
        console.error('_onBoxFailed', res);
        this.emitUI(ModelEvent.BoxNetFail);
    }
}
