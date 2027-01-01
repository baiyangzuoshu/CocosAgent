import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { DiamondSkipAD, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import SDKAdapter from '../../SDKAdapter';
import { type CPBuyResult } from '../../Config/types';
import { UIControllerName } from '../../Config/UIEventName';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';

export default class UIDiamondBuyUICtrl extends UIPop {
    private diamond = 0;
    private shopID = 10005011;
    private netTime = 9999;
    onLoad() {
        super.onLoad();
        this.init(UIName.UIDiamondBuy);

        this.AddButtonListener('bg/useBtn', this.onBuyClick, this);
        this.AddButtonListener('bg/skipBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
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

                this.getChildByUrl('bg/tip2/num').getComponent(cc.Label).string = `${ret.lacknum}，`;
                this.getChildByUrl('bg/tip3/tip2').getComponent(cc.Label).string = `是否花￥${ret.chargePrice}充值`;
                this.getChildByUrl('bg/tip3/num').getComponent(cc.Label).string = `${ret.getDiamondNum}`;

                this.getChildByUrl('bg/tip2').active = true;
                this.getChildByUrl('bg/tip3').active = true;
            } else {
                console.warn('HLDDZ_useDiamondNum data=', data);
                this.emitUI(UIControllerName.UIController_uiCommonTip, {
                    text: '钻石异常，请重新登录游戏',
                });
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
        DataManager.getInstance().diamondBeforePayment = PlayerManager.getInstance().HLDDZ_user.diamondCount;
        SDKAdapter.getInstance().HLDDZ_buyDiamondByShopID(this.shopID, (data: number) => {
            this.netTime = 9999;
            if (1 === data) {
                DataManager.getInstance().startQuery(this.diamond);
            }

            this.closeSelf();
        });
    }

    update(dt: number) {
        this.netTime -= dt;
        if (this.netTime < 0) {
            this.netTime = 9999;
            console.warn('网络异常，请检查网络！');
        }
    }
}
