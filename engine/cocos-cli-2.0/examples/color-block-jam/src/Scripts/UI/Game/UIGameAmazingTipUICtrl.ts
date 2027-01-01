import { MD5 } from '../../../FrameWork/Lib/MD5';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    SoundID,
    BundleName,
    ArtPath,
    NetRequestCode,
    Items,
    UIEventName,
    UIName,
    UIControllerName,
    SDKState,
    TipText,
} from '../../Constant';
import DataManager from '../../Manager/DataManager';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { ShopBuyPowerRequest, ShopBuyResponse, ErrorResponse, AdRequest, WinResponse } from '../../types';

export default class UIGameAmazingTipUICtrl extends UIPop {
    private TbGloba = JsonManager.getInstance().getGlobalData(); //全局表
    private id = 2;
    private type = 1; //1终端 2微信
    private adArr = [1, 2, 3];
    private adCount = 0;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIGameAmazingTip);

        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/2/adBtn', this.onadClick, this);
        this.AddButtonListener('bg/2/1/adBtn', this.onadClick, this);
        this.AddButtonListener('bg/2/2/adBtn', this.onadClick, this);
        this.AddButtonListener('bg/2/2/startBtn', this.onStartClick, this);
        this.AddButtonListener('bg/2/3/startBtn', this.onStartClick, this);
        this.AddButtonListener('bg/1/buyBtn', this.onBuyClick, this);
        this.getChildByUrl(`bg/1/main${this.id}`).active = true;
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    actionSeq(time: number) {
        let index = 0;
        const curCount = this.adCount - 1;
        for (let i = 1; i < 4; i++) {
            let isContinue = false;
            for (let j = 0; j < curCount; j++) {
                if (this.adArr[j] === i) {
                    isContinue = true;
                    break;
                }
            }

            if (isContinue) {
                continue;
            }

            const item = this.getChildByUrl(`bg/2/main/item/${i}`);
            item.getChildByName('normal').active = false;

            cc.tween(item.getChildByName('normal'))
                .delay(time + time * index)
                .call(() => {
                    item.getChildByName('normal').active = true;
                })
                .delay(time)
                .call(() => {
                    item.getChildByName('normal').active = false;
                })
                .start();

            index++;
        }

        return index;
    }

    async playAdAction() {
        // if(this.adCount<3){
        //     const t1=0.10;
        //     const t2=0.15;
        //     const t3=0.25;
        //     const delayTime1=[0,2*t1,3*t1,4*t1];
        //     const delayTime2=[0,2*t2,3*t2,4*t2];
        //     const delayTime3=[0,2*t3,3*t3,4*t3];
        //     const index=this.actionSeq(t1);
        //     await this.delay(delayTime1[index]);
        //     this.actionSeq(t2);
        //     await this.delay(delayTime2[index]);
        //     this.actionSeq(t3);
        //     await this.delay(delayTime3[index]);
        // }
        //
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);
        const item = this.getChildByUrl(`bg/2/main/item/${this.adArr[this.adCount - 1]}`);
        const FX_xuanzhong = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_xuanzhong,
            cc.Prefab,
        )) as cc.Prefab;
        const node = cc.instantiate(FX_xuanzhong);
        node.parent = item;
        node.setPosition(cc.v2(0, 0));
        node.zIndex = -1;
        node.getComponent(cc.Animation).play('xuanzhong');
        item.getChildByName('normal').active = true;
        item.getChildByName('normal').getChildByName('8').active = true;
    }

    public initData(t: number) {
        this.type = t;

        this.getChildByUrl('bg/1').active = this.type === 1;
        this.getChildByUrl('bg/2').active = this.type === 2;
        for (let i = 1; i < 4; i++) {
            const item = this.getChildByUrl(`bg/2/main/item/${i}`);
            item.getChildByName('normal').active = false;
        }

        const index = Math.floor(Math.random() * 10);
        if (0 === index) {
            this.adArr = [1, 2, 3];
        } else if (1 === index) {
            this.adArr = [1, 3, 2];
        } else if (2 === index) {
            this.adArr = [2, 1, 3];
        } else if (3 === index) {
            this.adArr = [2, 3, 1];
        } else if (4 === index) {
            this.adArr = [3, 1, 2];
        } else if (5 === index) {
            this.adArr = [3, 2, 1];
        } else {
            this.adArr = [1, 2, 3];
        }

        this.getChildByUrl('bg/2/1').active = true;
    }

    onBuyClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
            { msgId: NetRequestCode.shopBuy, param: { 'id': 10029, 'num': 1 } },
            this._onShopBuySuccess.bind(this),
            this._setShopShowFailed.bind(this),
        );
    }

    private _setShopShowFailed(data: ErrorResponse) {
        util.Log('ShopBuyPowerRequest failed, code=', data.msgId, ' msg=', data.msg);
    }

    private _onShopBuySuccess(data: ShopBuyPowerRequest) {
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);
        if (data['id'] && data['count']) {
            PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
        }

        if (data['show']) {
            data['show'].forEach(v => {
                if (v['id'] === Items.OutRocket) {
                    GameManager.getInstance().outRocketCount += 1;
                } else if (v['id'] === Items.Clock) {
                    GameManager.getInstance().outClockCount += 1;
                }

                this.emitUI(UIEventName.UIGame_kongtou);
            });
        }
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        this.emitUI(UIEventName.RefreshGold);

        this.closeSelf();
    }

    onStartClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIEventName.UIGame_kongtou);
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        this.closeSelf();
    }

    private onadClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const adNum = PlayerManager.getInstance().ad;
        if (adNum > this.TbGloba[0]['ad_max']) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }
        GameManager.getInstance().sdkState = SDKState.Ad;
        GameManager.getInstance().report.adOpen++;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            GameManager.getInstance().sdkState = SDKState.None;
            if (1 === data) {
                PlayerManager.getInstance().setAdAdd();
                GameManager.getInstance().reportNew.trueAdCount++;
                GameManager.getInstance().report.adCount++;
                GameManager.getInstance().gameADCount++;
                GameManager.getInstance().reportADCount++;
                this.netAd();
                DataManager.getInstance().queryViewableAdCount();
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                }
            }
        });
    }

    netAd() {
        const val = `${GameManager.getInstance().gameMD5Time}yueli20260101`;
        const token = MD5.getMD5(val);

        const index = this.adArr[this.adCount];
        let id = Items.OutRocket;
        if (3 === index) {
            id = Items.Clock;
        }

        const params: AdRequest = {
            'id': id,
            'token': token,
        };

        HttpManager.Instance.request<WinResponse, AdRequest>(
            {
                msgId: NetRequestCode.AddPower,
                param: params,
            },
            this._onAdSuccess.bind(this),
            this._onAdFailed.bind(this),
        );
    }

    _onAdSuccess(res: WinResponse) {
        util.Log('_onAdSuccess', res);

        this.adCount++;

        if (res['show']) {
            res['show'].forEach(v => {
                if (v['id'] === Items.OutRocket) {
                    GameManager.getInstance().outRocketCount += 1;

                    this.playAdAction();
                } else if (v['id'] === Items.Clock) {
                    GameManager.getInstance().outClockCount += 1;

                    this.playAdAction();
                }
            });
        }

        if (res['ad']) {
            PlayerManager.getInstance().ad = res['ad'];
        }

        const queryViewableAdCount = GameManager.getInstance().canAd;
        this.getChildByUrl('bg/closeBtn').active = !(this.adCount >= 1 || queryViewableAdCount === 0);

        this.getChildByUrl('bg/2/1').active = false;
        this.getChildByUrl('bg/2/2').active = 1 === this.adCount || 2 === this.adCount;
        this.getChildByUrl('bg/2/3').active = 3 === this.adCount;
    }

    _onAdFailed(res: ErrorResponse) {
        console.error('_onAdFailed', res);
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.adCount > 0) {
            this.emitUI(UIEventName.UIGame_kongtou);
            this.emitUI(UIEventName.UIGame_refreshBagUI);
        }
        this.closeSelf();
    }
}
