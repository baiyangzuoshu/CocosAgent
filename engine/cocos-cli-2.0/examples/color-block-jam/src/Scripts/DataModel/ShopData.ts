import { quietLog } from "../../platform/log";
import HttpManager from '../../FrameWork/manager/HttpManager';
import { util } from '../../FrameWork/Utils/util';
import { NetRequestCode } from '../Constant';
import PlayerManager from '../Manager/PlayerManager';
import { type AdCooldownResponse, type ErrorResponse } from '../types';
import { IDataModel } from './IDataModel';

export default class ShopData extends IDataModel {
    requestAdCooldown() {
        quietLog('requestAdCooldown');
        HttpManager.Instance.request<AdCooldownResponse, Record<string, never>>(
            {
                msgId: NetRequestCode.adCooldown,
                param: {},
            },
            this._onAdCooldownSuccess.bind(this),
            this._onAdCooldownFailed.bind(this),
        );
    }

    private _onAdCooldownSuccess(data: AdCooldownResponse) {
        quietLog('_onAdCooldownSuccess', data);
        const adCoolTime = Number(data['ad_cooldown_time']);
        PlayerManager.getInstance().adCoolTime = adCoolTime;
    }

    private _onAdCooldownFailed(response: ErrorResponse) {
        util.Log('adCooldown failed', response);
    }
}
