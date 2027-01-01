import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { BundleName, ItemType, TableName, type HLDDZ_USER } from '../Constant';
import { type IConfigCar_Map } from '../etc/config/ConfigCar_Map';
import type { VipData } from '../types';

export default class PlayerManager extends cc.Component {
    public static Instance: PlayerManager;
    private curMapID = 1;
    public curGold = 0;
    public collection: number[] = [];
    public ownPictures: number[] = [];
    public showPicture = 50010;
    public share_game = 0;
    public sign_item = 0; //今日签到获得道具
    public sign_game = 0; //今日签到可获得道具
    public sign_model = 0; //0不显示 1显示
    public share_sign = 0; //是否签到红点显示
    public magic: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
    public cutWidth = 0;
    public netType = 1; //0外网，1内网
    public help = false; //视觉辅助
    /**
     * 能否充值，1表示能，0表示不能。
     */
    canBuyDiamond = 1;
    /**
     * 音乐开关，1表示开，0表示关。
     */
    musicOn = 0;
    /**
     * 音效开关，1表示开，0表示关。
     */
    soundEffectOn = 0;
    /*
    ①1组-真分享。全部使用真分享。
    ②2组-假分享，全部使用假分享。
    ③3组-全广告。全部使用广告
    ④4组-广告/真分享自主选择。点击后弹出解锁面板，有2个按钮：【看广告】【分享】。其中，分享使用真分享。
    上述看广告，均可使用月卡。
    注意：3和4组，【解锁停车位1】，即使是看广告，也不计入当大40次看广告限量那里，否则不同组之间会不公平
    */
    expStrategy = 2;
    /**
     * 多个实验策略。
     */
    expStrategies: number[] = [];
    public max_stage = 0;
    public rewardTag = 0;
    public items: { id: number; num: number }[] = [];

    public HLDDZ_user: HLDDZ_USER = {
        clientType: 136,
        accountType: 1,
        avatarUrl: '',
        diamondCount: 5,
        nickName: '',

        sessionKey: '',
        userid: '',
    };

    public vip: VipData = {
        count: 0,
        end_time: 0,
        open: 0,
        start_time: 0,
        vip_level: 0,
        remain_time: 0,
        red: 0,
    };

    public pcEnergy = 0; //体力
    public timeEnergy = 0; //恢复体力时间
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        PlayerManager.Instance = this;
    }

    public resetVip(responseData: VipData) {
        PlayerManager.Instance.vip.count = responseData['count'];
        PlayerManager.Instance.vip.end_time = responseData['end_time'];
        PlayerManager.Instance.vip.open = responseData['open'];
        PlayerManager.Instance.vip.start_time = responseData['start_time'];
        PlayerManager.Instance.vip.vip_level = responseData['vip_level'];
        PlayerManager.Instance.vip.remain_time = responseData['remain_time'];
        PlayerManager.Instance.vip.red = responseData['red'];
    }

    public setItem(id: number, num: number): void {
        const itemID = Number(id);
        const itemNum = Number(num);
        if (!isFinite(itemID) || !isFinite(itemNum) || itemNum < 0) return;

        const item = { 'id': itemID, 'num': itemNum };
        let itemIndex = -1;
        for (let i = 0; i < this.items.length; i++) {
            if (this.items[i]['id'] === itemID) {
                itemIndex = i;
                break;
            }
        }
        if (itemIndex >= 0) {
            this.items[itemIndex] = item;
        } else {
            this.items.push(item);
        }

        if (itemID === ItemType.Gold) {
            this.curGold = itemNum;
        }
    }

    public getItemNum(id: number): number {
        const itemID = Number(id);
        for (const item of this.items) {
            if (item['id'] === itemID) return item['num'];
        }
        return 0;
    }

    async setMapID(id: number) {
        this.curMapID = id;

        const arr: IConfigCar_Map[] = [];

        const jsonData = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            TableName.car_map,
            cc.JsonAsset,
        )) as cc.JsonAsset;
        for (const key in jsonData.json) {
            arr.push(jsonData.json[key]);
        }

        arr.sort((a, b) => {
            return Number(a['id']) - Number(b['id']);
        });

        this.collection = [];
        for (const v of arr) {
            if (Number(v['id']) >= id) {
                break;
            }

            this.collection.push(v['icon'] as number);
        }
    }

    canShowCard() {
        let is = false;

        if (
            HttpRequest.time >= PlayerManager.Instance.vip.start_time &&
            HttpRequest.time <= PlayerManager.Instance.vip.end_time
        ) {
            is = true;
        }

        if (PlayerManager.Instance.canBuyDiamond === 0 || PlayerManager.Instance.vip.open === 0) {
            is = false;
        }

        if (PlayerManager.Instance.vip.remain_time > HttpRequest.time) {
            is = true;
        }

        return is;
    }

    canUpgradeCard() {
        let is = false;

        if (PlayerManager.Instance.vip.remain_time > 0) {
            const diff = PlayerManager.Instance.vip.remain_time - HttpRequest.time;
            const day = Math.floor(diff / (3600 * 24));
            //const hours = Math.floor((diff - (3600 * 24) * day) / 3600)

            if (day >= 3) {
                if (PlayerManager.Instance.vip.vip_level < 3) {
                    is = true;
                }
            } else {
                is = false;
            }
        } else {
            if (PlayerManager.Instance.vip.vip_level < 3) {
                is = true;
            }
        }

        return is;
    }

    isCollection(id: number) {
        return this.collection.includes(id);
    }

    getMapID(): number {
        return this.curMapID;
    }
}
