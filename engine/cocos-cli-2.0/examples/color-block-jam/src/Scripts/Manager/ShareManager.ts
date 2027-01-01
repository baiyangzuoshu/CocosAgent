import { EventManager } from '../../FrameWork/manager/EventManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { util } from '../../FrameWork/Utils/util';
import { UIControllerName } from '../Constant';
import { unpackToOriginal } from '../Game/Pack';
import type { MapData, Pos, TPlan } from '../types';
import { ShareMapData } from '../types';
import PlayerManager from './PlayerManager';

export default class ShareManager {
    public static instance: ShareManager;
    public static getInstance(): ShareManager {
        if (ShareManager.instance == null) {
            ShareManager.instance = new ShareManager();
        }
        return ShareManager.instance;
    }
    private mapData: ShareMapData = new ShareMapData();
    public shareID = 0;
    public shareClickPos: Pos[] = [];
    public useBag = false;

    public reset() {
        this.shareID = 0;
        this.shareClickPos = [];
        this.useBag = false;
    }

    public getRoleID() {
        return this.mapData['role_id'];
    }
    public getMapID() {
        return this.mapData['data']['id'];
    }

    public getName() {
        return this.mapData['name'];
    }

    public getMapData() {
        return this.mapData;
    }

    parseExtraStr() {
        try {
            console.warn('extraStr', PlayerManager.getInstance().extraStr);
            const orig = unpackToOriginal(PlayerManager.getInstance().extraStr);
            console.warn('解压数据:', JSON.stringify(orig));
            if (Number(orig['role_id']) === PlayerManager.getInstance().role_id) {
                console.warn('自己分享自己', orig['role_id'], PlayerManager.getInstance().role_id);
                EventManager.getInstance().emit(UIControllerName.UIController_uiMain);
                return;
            }

            UIManager.Instance.removeAllUI();
            EventManager.getInstance().emit(UIControllerName.UIController_uiGame);
        } catch (error) {
            util.Log('extraStr unpackToOriginal error', error);
            EventManager.getInstance().emit(UIControllerName.UIController_uiMain);
            return;
        }
    }

    public resetMapData(data: ShareMapData) {
        util.Log('resetMapData', data);
        util.Log('resetMapData', data['data']);
        util.Log('resetMapData', data['plan']);

        this.mapData = new ShareMapData();
        this.mapData['role_id'] = data['role_id'];
        this.mapData['name'] = data['name'];
        this.mapData['data'] = {} as MapData;
        this.mapData['plan'] = {} as TPlan;
        this.setMapData(data['data']);
        this.setMapPlan(data['plan']);
    }

    public setMapData(map: MapData) {
        util.Log('setMapData', map);
        this.mapData['data']['id'] = map['id'];
    }

    public setMapPlan(plan: TPlan) {
        util.Log('setMapPlan', plan);
        util.Log("this.mapData['plan']", this.mapData['plan'], plan);
        this.mapData['plan'] = {} as TPlan;
        this.mapData['plan']['id'] = plan['id'];
        this.mapData['plan']['tileTypes'] = plan['tileTypes'];
        this.mapData['plan']['fleshRate1'] = plan['fleshRate1'];
        this.mapData['plan']['fleshRate2'] = plan['fleshRate2'];
        this.mapData['plan']['tile_types'] = plan['tile_types'];
        this.mapData['plan']['flesh_rate1'] = plan['flesh_rate1'];
        this.mapData['plan']['flesh_rate2'] = plan['flesh_rate2'];
        this.mapData['plan']['block1'] = plan['block1'];
        this.mapData['plan']['block2'] = plan['block2'];
        this.mapData['plan']['block3'] = plan['block3'];
        this.mapData['plan']['block4'] = plan['block4'];
        this.mapData['plan']['block5'] = plan['block5'];
        this.mapData['plan']['block6'] = plan['block6'];
        this.mapData['plan']['block7'] = plan['block7'];
        this.mapData['plan']['block8'] = plan['block8'];
    }

    public generateMap(role_id: number, name: string) {
        this.mapData['role_id'] = role_id;
        this.mapData['name'] = name;

        return this.mapData;
    }
}
