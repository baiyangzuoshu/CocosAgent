import { quietLog } from "../../platform/log";
import HttpManager from '../../FrameWork/manager/HttpManager';
import { NetRequestCode } from '../Constant';
import { type ErrorResponse, type PlayResponse, type PlayTestRequest } from '../types';
import { IDataModel } from './IDataModel';

export default class SetData extends IDataModel {
    netHelp(state: number) {
        const params: PlayTestRequest = {
            'id': state,
        };

        HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
            {
                msgId: NetRequestCode.Onoff,
                param: params,
            },
            this._onHelpSuccess.bind(this),
            this._onHelpFailed.bind(this),
        );
    }

    _onHelpSuccess(res: PlayResponse) {
        quietLog('_onHelpSuccess', res);
    }

    _onHelpFailed(res: ErrorResponse) {
        quietLog('_onHelpFailed', res);
    }
}
