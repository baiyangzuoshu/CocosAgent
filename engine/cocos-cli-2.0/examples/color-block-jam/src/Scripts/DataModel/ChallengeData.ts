import HttpManager from '../../FrameWork/manager/HttpManager';
import { util } from '../../FrameWork/Utils/util';
import { ModelEvent, NetRequestCode } from '../Constant';
import PlayerManager from '../Manager/PlayerManager';
import { type BoxRequest, type ErrorResponse, type dailyshowResponse } from '../types';
import { IDataModel } from './IDataModel';

export default class ChallengeData extends IDataModel {
    netResetTime() {
        const params: BoxRequest = {
            'id': 0,
        };

        HttpManager.Instance.request<dailyshowResponse, BoxRequest>(
            {
                msgId: NetRequestCode.DailyAD,
                param: params,
            },
            this._ChallengeAdSuccess.bind(this),
            this._ChallengeAdFail.bind(this),
        );
    }

    _ChallengeAdSuccess(data: dailyshowResponse) {
        util.Log('_ChallengeAdSuccess', data);

        PlayerManager.getInstance().setDailyshow(data);

        this.emitUI(ModelEvent.ChallengeAdSuccess);
    }

    _ChallengeAdFail(res: ErrorResponse) {
        console.error('_ChallengeAdFail', res);
        this.emitUI(ModelEvent.ChallengeAdFail);
    }
}
