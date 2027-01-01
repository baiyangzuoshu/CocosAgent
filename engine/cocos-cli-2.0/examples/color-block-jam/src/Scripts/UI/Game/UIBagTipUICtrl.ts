import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    GameState,
    GameMagic,
    SoundID,
    UIName,
    Items,
    UIControllerName,
    NetRequestCode,
    UIEventName,
} from '../../Constant';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import SDKAdapter from '../../SDKAdapter';
import type { ShopBuyPowerRequest, ShopBuyResponse, ErrorResponse } from '../../types';

export default class UIBagTipUICtrl extends UIPop {
    private type = 0;
    private awaitTime = 0;
    private curShopID = 0;
    private curPrice = 0;
    private curTime = 1;
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIBagTip);
        this.AddButtonListener('bg/closeBtn', this.onBtnClick, this);
        this.AddDelayButtonListener('bg/useBtn', this.onuseBtnClick, this);

        GameManager.getInstance().state = GameState.Pause;

        SDKAdapter.getInstance().HLDDZ_getPlayerProfile((data: number) => {
            util.Log('H_p', data);
            const payDiamond =
                PlayerManager.getInstance().HLDDZ_user.diamondCount - GameManager.getInstance().diamondCount;
            if (payDiamond > 0) {
                //this.emitUI(UIControllerName.UIController_UIPaySuccess, { type: 2 });
            }
        });

        SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
            GameManager.getInstance().canAd = data;
            util.Log('HLDDZ_queryViewableAdCount data=', data);
        });
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    isUseSpeical() {
        if (util.isAppPCGame()) {
            return false;
        }

        return true;
    }

    initData(t: number) {
        this.type = t;

        this.getChildByUrl('bg/1').active = t === GameMagic.Rocket;
        this.getChildByUrl('bg/2').active = t === GameMagic.Time;
        this.getChildByUrl('bg/3').active = t === GameMagic.Clean;
        this.getChildByUrl('bg/4').active = t === GameMagic.Color;

        switch (this.type) {
            case GameMagic.Rocket:
                this.curShopID = 10016;
                break;
            case GameMagic.Time: {
                this.curShopID = 10015;
                break;
            }
            case GameMagic.Clean: {
                this.curShopID = 10017;
                break;
            }
            case GameMagic.Color: {
                this.curShopID = 10018;
                break;
            }
            default:
                break;
        }

        const shopItem = PlayerManager.getInstance().getShopDataItem(this.curShopID);
        util.Log('shopItem', shopItem);
        const count = shopItem?.['price'][0]['num'] || 0;
        this.curPrice = count;
        this.getChildByUrl('bg/useBtn/icon/num').getComponent(cc.Label).string = `x${count}`;
    }

    onBtnClick() {
        GameManager.getInstance().state = GameState.Start;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.closeSelf();
    }

    onuseBtnClick() {
        GameManager.getInstance().stageOp();
        if (this.awaitTime > 0) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);

        this.netBuy();
    }

    netBuy() {
        const curGold = PlayerManager.getInstance().getItemNum(Items.Coin);
        if (this.curPrice > curGold) {
            this.emitUI(UIControllerName.UIController_uiShopLayer);
            return;
        }
        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
            { msgId: NetRequestCode.shopBuy, param: { 'id': this.curShopID, 'num': this.curTime } },
            this._onShopBuySuccess.bind(this),
            this._setStageShowFailed.bind(this),
        );
    }

    private _setStageShowFailed(data: ErrorResponse) {
        util.Log('ShopBuyPowerRequest failed, code=', data.msgId, ' msg=', data.msg);
        if (data.code > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: data.msg });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }
    private _onShopBuySuccess(data: ShopBuyPowerRequest) {
        if (data['id'] && data['count']) {
            PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
        }
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        this.emitUI(UIEventName.RefreshGold);
        this.emitUI(UIEventName.UIGame_netUseSkill, this.type);
        GameManager.getInstance().state = GameState.Start;

        this.closeSelf();
    }

    skillUse() {
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        this.emitUI(UIEventName.UIGame_onBagClick, this.type);
        GameManager.getInstance().state = GameState.Start;

        this.closeSelf();
    }

    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        SDKAdapter.getInstance().HLDDZ_getPlayerProfile((data: number) => {
            util.Log('H_p', data);
            const payDiamond =
                PlayerManager.getInstance().HLDDZ_user.diamondCount - GameManager.getInstance().diamondCount;
            if (payDiamond > 0) {
                //this.emitUI(UIControllerName.UIController_UIPaySuccess, { type: 2 });
            }
        });
        this.getChildByUrl('bg').active = false;
        this.getChildByUrl('bg2').active = true;

        this.getChildByUrl('bg/useBtn2').active = false;
    }

    update(dt: number) {
        super.update(dt);

        this.awaitTime -= dt;
    }
}
