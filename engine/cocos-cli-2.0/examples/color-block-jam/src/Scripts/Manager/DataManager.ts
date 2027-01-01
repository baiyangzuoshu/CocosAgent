import { gameTimeout } from '@cocos/runtime/web'
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { DiamondSkipAD, ModelName, UIControllerName, UIEventName } from '../Constant';
import BoxData from '../DataModel/BoxData';
import CasualData from '../DataModel/CasualData';
import ChallengeData from '../DataModel/ChallengeData';
import GameData from '../DataModel/GameData';
import type { IDataModel } from '../DataModel/IDataModel';
import SetData from '../DataModel/SetData';
import ShopData from '../DataModel/ShopData';
import SDKAdapter from '../SDKAdapter';
import GameManager from './GameManager';
import PlayerManager from './PlayerManager';

export default class DataManager extends UIComponent {
    private static Instance: DataManager;
    private queryTime = 0;
    private queryCount = 0;
    private queryInvertal = [0.3, 3, 5, 9];
    private queryDiamond = 0;
    onLoad() {
        DataManager.Instance = this;

        this.init();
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
                //this.emitUI(UIControllerName.UIController_UIPaySuccess, { type: 2 });
                //充值成功后回调
                this.emitUI(UIEventName.UIShop_setMenu);
                this.emitUI(UIEventName.UIShopLayer_setMenu);
            }
        });
    }
    //
    startQuery(diamond = DiamondSkipAD) {
        this.queryCount = 4;
        this.queryTime = this.queryInvertal[4 - this.queryCount];
        this.queryCount--;
        this.queryDiamond = diamond;

        this.emitUI(UIControllerName.UIController_UIPaySuccess, { type: 1 });

        if (SDKAdapter.getInstance().isWebGame()) {
            gameTimeout(() => {
                PlayerManager.getInstance().HLDDZ_user.diamondCount += 3000;
            }, 2300);
        }
    }
    queryViewableAdCount() {
        gameTimeout(() => {
            SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
                GameManager.getInstance().canAd = data;
            });
        }, 3000);
    }
    playVibrateShort() {
        if (SoundManager.Instance.GetShakeMute()) {
            SDKAdapter.getInstance().HLDDZ_vibrateShort();
        }
    }
    update(dt: number) {
        this.handleQuery(dt);
    }

    //
    private readonly models = new Map<string, IDataModel>();

    public registerDataModel(name: string, factory: IDataModel): void {
        this.models.set(name, factory);
    }

    public init(): void {
        this.models.clear();

        this.registerDataModel(ModelName.BoxData, new BoxData());
        this.registerDataModel(ModelName.GameData, new GameData());
        this.registerDataModel(ModelName.CasualData, new CasualData());
        this.registerDataModel(ModelName.SetData, new SetData());
        this.registerDataModel(ModelName.ChallengeData, new ChallengeData());
        this.registerDataModel(ModelName.ShopData, new ShopData());
    }

    public clear(modelName = ModelName.BoxData): void {
        this.models.get(modelName)?.clear?.();
    }

    public getModel<T extends IDataModel>(name: string): T | undefined {
        return this.models.get(name) as T | undefined;
    }
}
