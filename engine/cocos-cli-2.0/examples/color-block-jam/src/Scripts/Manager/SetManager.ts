import { util } from '../../FrameWork/Utils/util';
import type { ResponseData } from '../types';
import PlayerManager from './PlayerManager';
export default class SetManager {
    private static _instance: SetManager | null = null;
    public static get Instance(): SetManager {
        if (!SetManager._instance) {
            SetManager._instance = new SetManager();
        }
        return SetManager._instance;
    }
    public setData(res: ResponseData) {
        util.Log('setData', res);
        PlayerManager.getInstance().setServerTime(res['time']);
        const diffTime = Math.ceil(res['time'] - Date.now() / 1000);
        PlayerManager.getInstance().setDiffTime(diffTime);
        const data = res['data'] as {
            items: { id: number; num: number }[];
            item: number;
            casual_cake_time?: number;
        };
        const casualCakeTime = Number(data['casual_cake_time']);
        if (Number.isFinite(casualCakeTime)) {
            PlayerManager.getInstance().setCasualCakeTime(casualCakeTime);
        }
        if (data['items']) {
            data['items'].forEach(v => {
                PlayerManager.getInstance().setItems(v['id'], v['num']);
            });
        }
        if (data['item'] !== null && data['item'] !== undefined && data['item'] >= 0) {
            PlayerManager.getInstance().item = data['item'];
        }
    }
}
