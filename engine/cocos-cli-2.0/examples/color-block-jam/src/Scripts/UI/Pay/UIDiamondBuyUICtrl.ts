import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { DiamondSkipAD, SoundID, UIName, SDKState, UIControllerName } from '../../Constant';
import DataManager from '../../Manager/DataManager';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { CPBuyResult } from '../../types';

export default class UIDiamondBuyUICtrl extends UIPop {
    private diamond = 0;
    private shopID = 10005011;
    private netTime = 9999;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIDiamondBuy);
        this.AddButtonListener('bg3/useBtn', this.onBuyClick, this);
        this.AddButtonListener('bg3/skipBtn', this.onCloseClick, this);
        this.AddButtonListener('bg3/closeBtn', this.onCloseClick, this);
    }

    initData(num?: number) {
        if (num) {
            this.diamond = num;
        } else {
            this.diamond = DiamondSkipAD;
        }

        this.netTime = 3;
        SDKAdapter.getInstance().HLDDZ_useDiamondNum(this.diamond, async (data: number, ret: CPBuyResult) => {
            this.netTime = 9999;
            if (1 === data) {
                this.shopID = ret.shopid;

                this.getChildByUrl('bg3/tip2/num').getComponent(cc.Label).string = `${ret.lacknum}`;
                this.getChildByUrl('bg3/tip3/tip3').getComponent(cc.Label).string =
                    `否花￥${ret.chargePrice}充值钻石${ret.getDiamondNum}`;
            } else {
                //this.emitUI(UIControllerName.UIController_uiCommonTip, { text: "网络异常，请检查网络！" });
            }
        });
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }
    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.closeSelf();
    }

    onBuyClick() {
        this.netTime = 3;
        SoundManager.Instance.PlaySound(SoundID.point);
        GameManager.getInstance().sdkState = SDKState.Pay;
        GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
        SDKAdapter.getInstance().HLDDZ_buyDiamondByShopID(this.shopID, (data: number) => {
            this.netTime = 9999;
            if (1 === data) {
                DataManager.getInstance().startQuery(this.diamond);
            } else {
                //this.emitUI(UIControllerName.UIController_uiCommonTip, { text: "网络异常，请检查网络！" });
            }

            this.closeSelf();
        });
    }

    update(dt: number) {
        this.netTime -= dt;
        if (this.netTime < 0) {
            this.netTime = 9999;
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }
}
