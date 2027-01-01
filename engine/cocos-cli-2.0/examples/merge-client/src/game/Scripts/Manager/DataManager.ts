import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { util } from '../../FrameWork/Utils/util';
import { DiamondSkipAD, HapticStyle, ModelName } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { IDataModel } from '../../FrameWork/IDataModel';
import SDKAdapter from '../SDKAdapter';
import PlayerManager from './PlayerManager';

export default class DataManager extends UIComponent {
    private static readonly HapticMinInterval = 80;
    private static Instance: DataManager;
    private lastHapticTime = 0;
    private queryTime = 0;
    private queryCount = 0;
    private queryInvertal = [0.3, 3, 5, 9];
    private queryDiamond = 0;
    private viewableAdCount = 0;
    public diamondBeforePayment = 0;

    public get canAd(): number {
        return this.viewableAdCount;
    }

    public set canAd(value: number) {
        if (this.viewableAdCount === value) return;
        this.viewableAdCount = value;
        if (value === 0) this.emitUI(UIEventName.adUnavailable);
    }

    onLoad() {
        DataManager.Instance = this;
    }

    public static getInstance() {
        return DataManager.Instance;
    }

    handleQuery(dt: number) {
        if (this.queryCount > 0) {
            this.queryTime -= dt;
            if (this.queryTime <= 0) {
                this.queryTime = this.queryInvertal[4 - this.queryCount];
                this.queryCount--;
                util.Log('this.queryTime=', this.queryTime);
                this.queryOrder();
            }
        }
    }

    queryOrder() {
        SDKAdapter.getInstance().HLDDZ_getPlayerProfile((data: number) => {
            util.Log('queryOrder', data, PlayerManager.getInstance().HLDDZ_user.diamondCount);
            if (PlayerManager.getInstance().HLDDZ_user.diamondCount >= this.queryDiamond) {
                this.queryCount = 0;
                // 充值成功后刷新钻石余额。
                this.emitUI(UIEventName.diamondChange);
                this.emitUI(UIEventName.UIMain_refreshUI);
            }
        });
    }

    startQuery(diamond = DiamondSkipAD) {
        this.queryCount = 4;
        this.queryTime = this.queryInvertal[4 - this.queryCount];
        this.queryCount--;
        this.queryDiamond = diamond;

        this.emitUI(UIControllerName.UIController_UIPaySuccess, { type: 1 });

        if (SDKAdapter.getInstance().isWebGame()) {
            setTimeout(() => {
                PlayerManager.getInstance().HLDDZ_user.diamondCount += 3000;
            }, 2300);
        }
    }

    update(dt: number) {
        this.handleQuery(dt);
    }

    queryViewableAdCount() {
        setTimeout(() => {
            SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
                this.canAd = data;
                this.emitUI(UIEventName.UIMain_refreshUI);
            });
        }, 3000);
    }

    playVibrateShort(style: HapticStyle = HapticStyle.Medium): void {
        if (!SoundManager.Instance || !SoundManager.Instance.GetShakeMute()) {
            return;
        }

        const now = Date.now();
        if (now - this.lastHapticTime < DataManager.HapticMinInterval) {
            return;
        }

        this.lastHapticTime = now;
        SDKAdapter.getInstance().HLDDZ_vibrateShort(style);
    }
    //
    private readonly models = new Map<string, IDataModel>();

    public registerDataModel(name: string, model: IDataModel): void {
        this.models.set(name, model);
    }

    public resetModels(alreadyClearedModel?: string): void {
        this.models.forEach((model, name) => {
            if (name !== alreadyClearedModel) model.clear();
        });
        this.models.clear();
    }

    public clear(modelName = ModelName.ShopData): void {
        this.models.get(modelName)?.clear?.();
    }

    public getModel<T extends IDataModel>(name: string): T | undefined {
        return this.models.get(name) as T | undefined;
    }

    protected onDestroy(): void {
        this.clear();
    }
}
