import { quietLog } from "../../../platform/log";
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    DiamondSkipAD,
    GameMagic,
    GameState,
    NetRequestCode,
    SDKState,
    StageSkillShopID,
    SoundID,
    TipText,
    UIControllerName,
    UIEventName,
    UIName,
} from '../../Constant';
import DataManager from '../../Manager/DataManager';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type {
    ErrorResponse,
    ShopBuyPowerRequest,
    ShopBuyResponse,
    ShopOrderRequest,
    ShopOrderResponse,
} from '../../types';

/**
 * 休闲模式道具弹窗：
 * - StageRocket(5)：看广告获得并使用火箭；
 * - StageClean(6)/StageColor(7)：消耗 10 钻石获得并使用锤子/吸尘器；
 * - 道具功能与 GameMagic.Rocket(1)/Clean(3)/Color(4) 对应（通过 UIGame_onBagClick 触发）。
 */
export default class UIStageSkillUICtrl extends UIPop {
    private skillType = 0; //GameMagic.StageRocket/StageClean/StageColor
    private awaitTime = 0;
    private TbGloba = JsonManager.getInstance().getGlobalData(); //全局表
    private shopId = 0;
    private diamondCost = DiamondSkipAD;
    private shopName = '';

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIStageSkill);
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/useBtn', this.onUseClick, this);
        this.AddButtonListener('bg/adBtn', this.onUseClick, this);
        this.addUIEventListener(UIEventName.UIStageSkill_confirmDiamond, this.onDiamondConfirm, this);

        GameManager.getInstance().state = GameState.Pause;
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    initData(type: number) {
        this.skillType = type;

        const shopId = StageSkillShopID[type];
        const shopData = JsonManager.getInstance().getShopData();
        console.warn('[StageSkillDebug] initData', {
            'type': type,
            'shopId': shopId,
            'shopDataLength': shopData.length,
        });
        const shopItem = shopData.find(item => item['id'] === shopId);
        if (!shopItem) {
            util.Log(`未找到休闲模式道具商品配置: ${shopId}`);
            return;
        }
        const price = shopItem['price'];
        console.warn('[StageSkillDebug] shopItem', {
            'id': shopItem['id'],
            'name': shopItem['name'],
            'price': price,
            'priceIsUndefined': price === undefined,
            'priceLength': price?.length,
        });
        this.shopId = shopItem['id'];
        this.diamondCost = price[0]?.['num'] ?? DiamondSkipAD;
        this.shopName = shopItem['name'];

        this.getChildByUrl('bg/5').active = type === GameMagic.StageRocket;
        this.getChildByUrl('bg/6').active = type === GameMagic.StageClean;
        this.getChildByUrl('bg/7').active = type === GameMagic.StageColor;

        const isAd = type === GameMagic.StageRocket;
        this.getChildByUrl('bg/adBtn').active = isAd;
        this.getChildByUrl('bg/useBtn/diamod').active = !isAd;
        this.getChildByUrl('bg/useBtn/diamod/num').getComponent(cc.Label).string = `${this.diamondCost}`;
    }

    private onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        GameManager.getInstance().state = GameState.Start;
        this.closeSelf();
    }

    private onUseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.awaitTime > 0) return;
        this.awaitTime = 1;

        if (this.skillType === GameMagic.StageRocket) {
            this.playAd();
        } else if (this.skillType === GameMagic.StageClean || this.skillType === GameMagic.StageColor) {
            this.showDiamondConfirm();
        }
    }

    private showDiamondConfirm() {
        const player = PlayerManager.getInstance();
        this.emitUI(UIControllerName.UIController_uiCommonSkin, {
            type: 2,
            shop_id: this.shopId,
            texts: ['', `${this.diamondCost}`, this.shopName, `${player.HLDDZ_user.diamondCount}`],
            callBack: UIEventName.UIStageSkill_confirmDiamond,
        });
    }

    private onDiamondConfirm() {
        this.costDiamond();
    }

    /** Stage 类型映射到原道具类型：5->1 火箭、6->3 锤子、7->4 吸尘器 */
    private toMagic(): number {
        if (this.skillType === GameMagic.StageRocket) return GameMagic.Rocket;
        if (this.skillType === GameMagic.StageClean) return GameMagic.Clean;
        if (this.skillType === GameMagic.StageColor) return GameMagic.Color;
        return 0;
    }

    /** 广告/扣钻成功：触发对应道具功能并关闭弹窗 */
    private onGetSkill() {
        const magic = this.toMagic();
        if (magic === 0) return;
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        this.emitUI(UIEventName.UIGame_onBagClick, magic);
        GameManager.getInstance().state = GameState.Start;
        this.closeSelf();
    }

    private playAd() {
        const adNum = PlayerManager.getInstance().ad;
        const queryViewableAdCount = GameManager.getInstance().canAd;
        if (adNum > this.TbGloba[0]['ad_max'] || queryViewableAdCount === 0) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }
        GameManager.getInstance().sdkState = SDKState.Ad;
        GameManager.getInstance().report.adOpen++;
        this.awaitTime = 20;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            GameManager.getInstance().sdkState = SDKState.None;
            if (1 === data) {
                GameManager.getInstance().reportNew.trueAdCount++;
                GameManager.getInstance().report.adCount++;
                GameManager.getInstance().gameADCount++;
                GameManager.getInstance().reportADCount++;
                DataManager.getInstance().queryViewableAdCount();
                this.shopBuySkill();
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                }
            }
            this.awaitTime = 1;
        });
    }

    private costDiamond() {
        if (PlayerManager.getInstance().HLDDZ_user.diamondCount < this.diamondCost) {
            if (PlayerManager.getInstance().canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
                return; //不可充值
            }
            this.emitUI(UIControllerName.UIController_UIDiamondBuy);
            return;
        }
        GameManager.getInstance().sdkState = SDKState.Diamond;
        if (PlayerManager.getInstance().costDiamondType === 1) {
            this.emitUI(UIControllerName.UIController_UINetMaskShow);
            HttpManager.Instance.request<ShopBuyPowerRequest, { id: number; type: number }>(
                {
                    msgId: NetRequestCode.costdiamond,
                    param: { 'id': this.shopId, 'type': 1 },
                },
                data => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    if (data['left']) {
                        console.warn('diamondCount=', data['left']);
                        PlayerManager.getInstance().HLDDZ_user.diamondCount = data['left'];
                        GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
                    } else {
                        SDKAdapter.getInstance().HLDDZ_getPlayerProfile(async (data: number) => {
                            quietLog('HLDDZ_getPlayerProfile state=', data);
                            GameManager.getInstance().diamondCount =
                                PlayerManager.getInstance().HLDDZ_user.diamondCount;
                        });
                    }
                    this.onGetSkill();
                    GameManager.getInstance().report.diamond += this.diamondCost;
                },
                response => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    util.Log('_setPowerFailed', response);
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'] });
                },
            );
            this.awaitTime = 2.0;
            return;
        }

        HttpManager.Instance.request<ShopOrderRequest, ShopOrderResponse>(
            {
                msgId: NetRequestCode.ordertoken,
                param: { 'id': Number(this.shopId), 'cate': 1 },
            },
            ShopOrderData => {
                GameManager.getInstance().sdkState = SDKState.Diamond;
                const billNo = ShopOrderData['token'];
                //const price: number = this.player.getShopData()[shop_id]["price"][0]["num"];
                SDKAdapter.getInstance().HLDDZ_payDiamond(this.shopId, billNo, (data: number) => {
                    GameManager.getInstance().viewableAdCb();
                    if (1 === data) {
                        util.Log('购买成功', this.shopId);
                        this.awaitTime = 20;
                        GameManager.getInstance().report.diamond += this.diamondCost;
                        GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
                        this.shopBuySkill();
                    } else if (data < 0) {
                        if (-1 === data || -100016 === data) {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond1 });
                        } else {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond2 });
                        }
                    }
                    this.awaitTime = 2.0;
                });
            },
            this.onShopBuySkillFailed.bind(this),
        );
    }

    private shopBuySkill() {
        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
            {
                msgId: NetRequestCode.shopBuy,
                param: { 'id': this.shopId, 'num': 1 },
            },
            data => {
                GameManager.getInstance().sdkState = SDKState.None;
                if (data['id'] && data['count']) {
                    PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
                }
                if (data['left'] !== undefined) {
                    PlayerManager.getInstance().HLDDZ_user.diamondCount = data['left'];
                    GameManager.getInstance().diamondCount = data['left'];
                }
                this.awaitTime = 1;
                this.onGetSkill();
            },
            this.onShopBuySkillFailed.bind(this),
        );
    }

    private onShopBuySkillFailed(response: ErrorResponse) {
        GameManager.getInstance().sdkState = SDKState.None;
        this.awaitTime = 1;
        util.Log('shopBuy skill failed', response);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'] });
    }

    update(dt: number) {
        super.update(dt);
        this.awaitTime -= dt;
    }
}
