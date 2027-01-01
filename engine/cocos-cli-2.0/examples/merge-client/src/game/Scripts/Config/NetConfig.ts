import { type ConfigShowRes } from '../ServerProxy/Protocol';
import { convertLongToNumber, type ProtoLongToNumber } from '../ServerProxy/ProtoLongUtil';
import { TBFogItem } from './JsonTypes';
import {
    type bubbleConf,
    type daily_reward,
    type globalConf,
    GiftData,
    type httpItem,
    ItemInfo,
    type taskConf,
} from './types';

type NumberConfigShowRes = ProtoLongToNumber<ConfigShowRes> & {
    'ad_bubble'?: number;
    'ad_speedup'?: number;
};
type GiftStackStageConfig = NonNullable<NumberConfigShowRes['gift_stack']>[number];

export default class NetConfig {
    private static instance: NetConfig | null = null;

    private config: NumberConfigShowRes | null = null;
    private _bubbleData: bubbleConf[] = [];
    private _globalData: globalConf[] = [];
    private _taskData: taskConf[] = [];
    private _dailyRewardData: daily_reward[] = [];
    private _fogItemData: TBFogItem[] = [];
    private _giftData: GiftData[] = [];
    private _serverData: NonNullable<NumberConfigShowRes['server']> = [];
    private _lineTaskMax = 0;
    private _ad_max = 25;

    public static getInstance(): NetConfig {
        if (!NetConfig.instance) {
            NetConfig.instance = new NetConfig();
        }
        return NetConfig.instance;
    }

    public setConfig(config?: ConfigShowRes): void {
        if (!config) console.error('服务器没有下发config');
        this.replaceConfig(config);
    }

    private replaceConfig(config?: ConfigShowRes): void {
        this['config'] = config ? (convertLongToNumber(config) as NumberConfigShowRes) : null;
        this['_bubbleData'] = [];
        this['_globalData'] = [];
        this['_taskData'] = [];
        this['_dailyRewardData'] = [];
        this['_fogItemData'] = [];
        this['_giftData'] = [];
        this['_serverData'] = this['config']?.['server'] || [];
        this['_lineTaskMax'] = this.toNumber(this['config']?.['linetask_max']);
        this['_ad_max'] = this.toNumber(this['config']?.['ad_max']);
        if (!this['config']) {
            return;
        }

        this['_bubbleData'] = (this['config']['bubble'] || []).map(item => ({
            'id': this.toNumber(item['id']),
            'price': this.toItems(item['price']),
            'discount': this.toItems(item['discount']),
        }));
        this['_globalData'] = (this['config']['global'] || []).map(item => ({
            'id': item['id'] || '',
            'price': this.toItems(item['price']),
        }));
        this['_taskData'] = (this['config']['task'] || []).map(item => ({
            'id': this.toNumber(item['id']),
            'sneed': this.toNumber(item['sneed']),
            'need': this.toNumber(item['need']),
            'cate': this.toNumber(item['cate']),
            'name': item['name'] || '',
            'desc': item['desc'] || '',
            'reward_daily': this.toNumber(item['reward_daily']),
            'point': this.toNumber(item['point']),
            'rewards': this.toItems(item['rewards']),
            'res': item['res'] || '',
            'rank': this.toNumber(item['rank']),
        }));
        this['_dailyRewardData'] = (this['config']['daily_reward'] || []).map(item => ({
            'id': this.toNumber(item['id']),
            'point': this.toNumber(item['point']),
            'reward': this.toItems(item['reward']),
            'show_number': this.toNumber(item['show_number']),
            'show_reward': this.toNumber(item['show_reward']),
            'type': this.toNumber(item['type']),
        }));
        this['_fogItemData'] = (this['config']['fog_item'] || []).map(item => {
            const fogItem = new TBFogItem();
            fogItem['id'] = this.toNumber(item['id']);
            fogItem['name'] = item['name'] || '';
            fogItem['series'] = this.toNumber(item['series']);
            fogItem['res'] = this.toNumber(item['res']);
            fogItem['point'] = this.toNumber(item['point']);
            fogItem['desc'] = item['desc'] || '';
            return fogItem;
        });
        this['_giftData'] = (this['config']['gift'] || []).map(item => this.toGiftData(item));
        console.log('[NetConfig] 礼包配置:', this['config']);
    }

    public clear(): void {
        this.replaceConfig();
    }

    public isReady(): boolean {
        return this['config'] !== null;
    }

    public getConfig(): NumberConfigShowRes | null {
        return this['config'];
    }

    public get bubbleData(): bubbleConf[] {
        return this['_bubbleData'];
    }

    public get globalData(): globalConf[] {
        return this['_globalData'];
    }

    public get taskData(): taskConf[] {
        return this['_taskData'];
    }

    public get dailyRewardData(): daily_reward[] {
        return this['_dailyRewardData'];
    }

    public get fogItemData(): TBFogItem[] {
        return this['_fogItemData'];
    }

    public get serverData(): NonNullable<NumberConfigShowRes['server']> {
        return this['_serverData'];
    }

    public get lineTaskMax(): number {
        return this['_lineTaskMax'];
    }

    public get adMax(): number {
        return this['_ad_max'];
    }

    public get adBubbleMax(): number | undefined {
        const value = this.getConfig()?.['ad_bubble'];
        return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
    }

    public get adSpeedupMax(): number | undefined {
        const value = this.getConfig()?.['ad_speedup'];
        return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
    }

    public getBubbleById(id: number): bubbleConf | undefined {
        return this['_bubbleData'].find(item => item['id'] === id);
    }

    public getGlobalById(id: string): globalConf | undefined {
        return this['_globalData'].find(item => item['id'] === id);
    }

    public getTaskById(id: number): taskConf | undefined {
        return this['_taskData'].find(item => item['id'] === id);
    }

    public getDailyRewardById(id: number): daily_reward | undefined {
        return this['_dailyRewardData'].find(item => item['id'] === id);
    }

    public getGiftByType(type: number): GiftData | null {
        return this['_giftData'].find(item => item['type'] === type) || null;
    }

    public getGiftsByType(type: number): GiftData[] {
        return this['_giftData'].filter(item => item['type'] === type);
    }

    public getGiftById(id: number): GiftData | null {
        return this['_giftData'].find(item => item['id'] === id) || null;
    }

    public getGiftByGiftId(giftId: number): GiftData | null {
        return this['_giftData'].find(item => item['gift_id'] === giftId) || null;
    }

    public get giftStackData(): GiftStackStageConfig[] {
        return (this.getConfig()?.['gift_stack'] || [])
            .slice()
            .sort((left, right) => Number(left['id'] || 0) - Number(right['id'] || 0));
    }

    public getGiftStackById(id: number): GiftStackStageConfig | undefined {
        return this.giftStackData.find(stage => stage['id'] === id);
    }

    public get giftStackFinalReward(): NonNullable<GiftStackStageConfig['extra_reward']> {
        const stages = this.giftStackData;
        return stages[stages.length - 1]?.['extra_reward'] || [];
    }

    private toNumber(value?: number | string): number {
        return value === undefined ? 0 : Number(value);
    }

    private toItems(items?: Array<{ id?: number; num?: number }>): httpItem[] {
        return (items || []).map(item => ({
            'Id': this.toNumber(item['id']),
            'Num': this.toNumber(item['num']),
        }));
    }

    private toGiftData(item: NonNullable<NumberConfigShowRes['gift']>[number]): GiftData {
        const gift = new GiftData();
        gift['id'] = this.toNumber(item['id']);
        gift['gift_id'] = this.toNumber(item['gift_id']);
        gift['type'] = this.toNumber(item['type']);
        gift['name'] = item['name'] || '';
        gift['res'] = item['res'] || '';
        gift['value'] = (item['value'] || []).map(value => this.toNumber(value));
        gift['reward'] = this.toItemInfoList(item['reward']);
        gift['price'] = this.toItemInfoList(item['price'] || item['cost']);
        return gift;
    }

    private toItemInfoList(items?: Array<{ id?: number; num?: number }>): ItemInfo[] {
        return (items || []).map(item => {
            const result = new ItemInfo();
            result['id'] = this.toNumber(item['id']);
            result['num'] = this.toNumber(item['num']);
            return result;
        });
    }
}
