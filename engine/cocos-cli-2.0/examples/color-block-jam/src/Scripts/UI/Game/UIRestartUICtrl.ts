import { quietLog } from "../../../platform/log";
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import ErrorMessage from '../../ErrorMessage';
import { GameBlock } from '../../Game/GameBlock';
import GameTouch from '../../Game/GameTouch';
import {
    UIEventName,
    FailType,
    UIName,
    BundleName,
    Items,
    NetRequestCode,
    SoundID,
    UIControllerName,
    SDKState,
    PowerDiamondIDNum,
    TipText,
    GameState,
    RestartDiamondID,
    GameMagic,
    ModelLevel,
    GameType,
} from '../../Constant';
import { BlockManager } from '../../Manager/BlockManager';
import DataManager from '../../Manager/DataManager';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import GridPlay from '../../Play/GridPlay';
import SDKAdapter from '../../SDKAdapter';
import type {
    MapPlayRewardResponse,
    ItemUseResponse,
    ErrorResponse,
    ShopBuyPowerRequest,
    ShopOrderRequest,
    ShopOrderResponse,
    ShopBuyResponse,
    uiCommonSkin,
    StageBuyResponse,
    itemsData,
    shopItemRequest,
} from '../../types';

export default class UIRestartUICtrl extends UIPop {
    private static lastReviveAt = 0;
    private readonly casualReviveGiftShopID = 10005027;
    private readonly casualReviveDiamondShopID = 10005031;
    private readonly casualReviveAdMax = 3;
    private btnAwaitTime = 0;
    private awaitInvertal = 0.3;
    private needDiamondCount2 = 0; //复活钻石
    private needDiamondCount = 0; //复活礼包钻石
    private shopID2 = 0; //复活钻石商店ID
    private shopID = 0; //复活礼包商店ID
    private needGoldCount = 0;
    private reviveRequestId = '';
    private reviveBalanceBefore = 0;
    private reviveDiamondBefore = 0;
    private reviveCurrency: 'coin' | 'diamond' = 'coin';

    private difftime!: number;
    private diffDays!: number;
    private powerTime!: number; //体力时间
    private countDownLable!: cc.Label; //体力
    private powerWTime!: number; //无限体力时间
    private powerWDiffDays!: number; //无限体力时间差
    private powerWLabel!: cc.Label; //无限体力时间差
    private diffpowerWTime!: number; //无限体力时间差

    private type = 0;
    private globalData = JsonManager.getInstance().getGlobalData(); //全局表
    async onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIRestart);
        this.getChildByUrl('bg/btn/battleBtn').active = PlayerManager.getInstance().type === GameType.Battle;
        this.getChildByUrl('bg/btn/gemBtn').active = PlayerManager.getInstance().type === GameType.Battle;
        this.getChildByUrl('bg/battle').active = PlayerManager.getInstance().type === GameType.Battle;
        this.getChildByUrl('bg/btn/stageBtn').active = PlayerManager.getInstance().type === GameType.Stage;
        this.getChildByUrl('bg/btn/gemStageBtn').active = PlayerManager.getInstance().type === GameType.Stage;
        this.getChildByUrl('bg/stage').active = PlayerManager.getInstance().type === GameType.Stage;

        this.AddButtonListener('bg/btn/battleBtn', this.onGoldBtnClick, this);
        this.AddButtonListener('bg/btn/stageBtn', this.onStageBtnClick, this);
        this.AddButtonListener('bg/btn/gemBtn', this.ongemBtnClick, this);
        this.AddButtonListener('bg/btn/gemStageBtn', this.ongemStageBtnClick, this);
        this.AddButtonListener('bg/battle/diamondInfo/diamondBtn', this.onDiamondBtnClick, this);
        this.AddButtonListener('bg/stage/diamondInfo/diamondBtn', this.onDiamondBtnClick, this);
        this.AddButtonListener('bg/mainBtn', this.onmainBtnClick, this);

        this.AddDelayButtonListener('bg/battle/diamondInfo/giftInfo/bg2/gift1', this.clickItemTipBtn, this); //道具
        this.AddDelayButtonListener('bg/battle/diamondInfo/giftInfo/bg2/gift2', this.clickItemTipBtn, this); //道具
        this.AddDelayButtonListener('bg/battle/diamondInfo/giftInfo/bg2/gift3', this.clickItemTipBtn, this); //道具
        this.AddDelayButtonListener('bg/battle/diamondInfo/giftInfo/bg2/gift4', this.clickItemTipBtn, this); //道具
        this.AddDelayButtonListener('bg/battle/diamondInfo/giftInfo/bg/gift1', this.clickItemTipBtn, this); //道具
        this.addUIEventListener(UIEventName.UIMain_setPower, this.setPower, this);
        this.addUIEventListener(UIEventName.UIMain_setMenu, this.setMenu, this);
        this.addUIEventListener(UIEventName.UIRestart_refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIRestart_genBuy, this.genBuy, this);
        this.addUIEventListener(UIEventName.UIRestart_genBuy2, this.genBuy2, this);

        SDKAdapter.getInstance().HLDDZ_getPlayerProfile((data: number) => {
            util.Log('H_p', data);
        });
        //
        SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
            GameManager.getInstance().canAd = data;
            util.Log('HLDDZ_queryViewableAdCount data=', data);
        });

        const path1 = 'reborn_first';
        const path2 = 'reborn_add';
        const globalData = JsonManager.getInstance().getGlobalData();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const reborn_firstData = (globalData[0] as any)[path1];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const reborn_addData = (globalData[0] as any)[path2];
        const reborn_first = reborn_firstData[0]['num'];
        const reborn_add = reborn_addData[0]['num'];
        util.Log(globalData, reborn_first, reborn_add);
        this.needGoldCount = reborn_first + (GameManager.getInstance().restartCount - 1) * reborn_add;
        if (GameManager.getInstance().restartCount > 0) {
            ErrorMessage.reviveFailedAgain({
                reviveCount: GameManager.getInstance().restartCount,
                failType: GameManager.getInstance().failType,
                previousFailType: BlockManager.getInstance().lastFailType,
                sinceLastReviveMs: UIRestartUICtrl.lastReviveAt
                    ? Date.now() - UIRestartUICtrl.lastReviveAt
                    : undefined,
                stage: PlayerManager.getInstance().getCurrentPassStage(),
                mode: PlayerManager.getInstance().type,
                remainingTime: this.getRemainingBombTime(),
                elapsedGameTime: GameManager.getInstance().time,
                mechanismState: this.getReviveMechanismState(),
            });
        }
        console.warn('GameManager.getInstance().failType=', GameManager.getInstance().failType);
        this.getChildByUrl(`bg/${GameManager.getInstance().failType}`).active = true;
        if (GameManager.getInstance().failType === FailType.DoorStuck) {
            this.getChildByUrl('bg/3/2').active = BlockManager.getInstance()._levelHasFenceDoor;
            this.getChildByUrl('bg/3/4').active = BlockManager.getInstance()._levelHasDirDoor;
        }
        if (this.getChildByUrl(`bg/${GameManager.getInstance().failType}/2d`)) {
            this.getChildByUrl(`bg/${GameManager.getInstance().failType}/2d`).active =
                PlayerManager.getInstance().help === 0;
        }
        if (this.getChildByUrl(`bg/${GameManager.getInstance().failType}/3d`)) {
            this.getChildByUrl(`bg/${GameManager.getInstance().failType}/3d`).active =
                PlayerManager.getInstance().help === 1;
        }

        this.playFX_jinbi1();
        this.getChildByUrl('top').active = false;

        this.AddDelayButtonListener('top/goldBtn/add', this.clickAddGoldBtn, this);
        this.AddDelayButtonListener('top/powerBtn/addBtn', this.clickPowerAddBtn, this); //体力增加按钮
        this.AddDelayButtonListener('top/powerBtn/33', this.clickPowerTipBtn, this); //TIP体力
        this.AddDelayButtonListener('top/power2Btn/33', this.clickPowerTipBtn, this); //TIP体力
        this.refreshUI();
        this.setPower();
        this.adaptMain();
        this.setMenu();
        //
        UIManager.Instance.DestroyUIView(UIName.UISet);
        UIManager.Instance.DestroyUIView(UIName.UIBagTip);
    }

    onStageBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const queryViewableAdCount = GameManager.getInstance().canAd;
        const stageBlocked =
            GameManager.getInstance().casualReviveAdCount >= this.casualReviveAdMax || queryViewableAdCount === 0;
        ErrorMessage.reviveClick({
            ...this.getReviveDiagnostic(),
            purchaseType: 'ad',
            requestInProgress: GameManager.getInstance().sdkState !== SDKState.None,
            clickBlocked: stageBlocked || GameManager.getInstance().sdkState !== SDKState.None,
            blockReason: stageBlocked ? 'ad_limit_or_unavailable' : undefined,
        });
        if (GameManager.getInstance().casualReviveAdCount >= this.casualReviveAdMax || queryViewableAdCount === 0) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }
        GameManager.getInstance().sdkState = SDKState.Ad;
        GameManager.getInstance().report.adOpen++;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            ErrorMessage.report('revive_ad_result', {
                ...this.getReviveDiagnostic(),
                reviveCount: GameManager.getInstance().restartCount,
                outcome: data === 1 ? 'rewarded' : 'failed_or_closed',
                sdkResult: data,
                requestInProgress: false,
            });
            SoundManager.Instance.ResumeMusic();
            GameManager.getInstance().sdkState = SDKState.None;
            console.warn('看完广告', data);
            if (1 === data) {
                GameManager.getInstance().reportNew.trueAdCount++;
                GameManager.getInstance().report.adCount++;
                GameManager.getInstance().gameADCount++;
                GameManager.getInstance().casualReviveAdCount++;
                GameManager.getInstance().reportADCount++;

                this.refreshCasualReviveAdButton();
                DataManager.getInstance().queryViewableAdCount();
                this.recover();
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                }
            }
        });
    }

    async playFX_jinbi1() {
        cc.tween(this.getChildByUrl('bg/battle/diamondInfo/diamondBtn/bg'))
            .repeatForever(cc.tween().to(1, { scale: 0.8 }).to(0.6, { scale: 1.0 }))
            .start();

        const prefab1 = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_jinbi1',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab1) return;
        const view1 = cc.instantiate(prefab1);
        this.getChildByUrl('bg/battle/diamondInfo/giftInfo/bg/gift1').addChild(view1);
    }

    adaptMain(): void {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);

        if (realSize.height <= designHeight) {
            this.getChildByUrl('top').setPosition(0, 0);
            return;
        }
        const area = cc.v2(60, 60);
        const diffY = realSize.height / 2 - designHeight / 2 - area.y;
        if (diffY > 0) this.getChildByUrl('top').setPosition(0, diffY);
    }

    private setMenu() {
        const goldLabel = this.getChildByUrl('top/goldBtn/num').getComponent(cc.Label);
        const goldFormat = util.formatNumber(PlayerManager.getInstance().getItemNum(Items.Coin));
        goldLabel.string = goldFormat;
        const powerW = PlayerManager.getInstance().getItemNum(Items.PowerM);
        const serverTime = PlayerManager.getInstance().getServerTime();
        if (0 === PlayerManager.getInstance().getPowerTime()) {
            return;
        }
        if (powerW >= serverTime) {
            this.getChildByUrl('top/powerBtn').active = false;
            this.getChildByUrl('top/power2Btn').active = true;
            this.powerWLabel = this.getChildByUrl('top/power2Btn/countDown').getComponent(cc.Label);
            this.powerWTime = powerW;
            this.diffpowerWTime = PlayerManager.getInstance().getDiffTime();
            this.powerWDiffDays = this.powerWTime - serverTime - 1;
            if (typeof this.powerWDiffDays === 'number' && this.powerWDiffDays > 0) {
                this.unschedule(this.countdownpowerW);
                this.powerWLabel.string = util.timestampToDateTime(this.powerWDiffDays);
                this.schedule(this.countdownpowerW, 1);
            } else {
                this.scheduleOnce(() => {
                    this.setHTTPPower();
                }, 1);
            }
        } else {
            this.getChildByUrl('top/powerBtn').active = true;
            this.getChildByUrl('top/power2Btn').active = false;
        }
    }
    private countdownpowerW() {
        if (typeof this.powerWDiffDays === 'number' && this.powerWDiffDays > 0) {
            const currentTime = Math.ceil(Date.now() / 1000 + this.diffpowerWTime);
            this.powerWDiffDays = this.powerWTime - currentTime;
            this.powerWLabel.string = util.timestampToDateTime(this.powerWDiffDays);
        } else {
            this.unschedule(this.countdownpowerW);
            this.scheduleOnce(() => {
                this.setHTTPPower();
            }, 1);
        }
    }

    //获取体力 //等接口 NetRequestCode.MapPlayReward
    setPower() {
        const player = PlayerManager.getInstance();
        const on_hook_time = this.globalData[0]['on_hook_time'];
        const on_hook_max = this.globalData[0]['on_hook_max'];
        const power = player.getItemNum(Items.Power) || 0;
        const power2 = PlayerManager.getInstance().item;
        const text = `体力剩余${power + power2}，每日限时体力（零点刷新）`;
        this.getChildByUrl('top/powerBtn/33/bg/text').getComponent(cc.Label).string = text;
        this.getChildByUrl('top/power2Btn/33/bg/text').getComponent(cc.Label).string = text;
        this.powerTime = player.getPowerTime() === 0 ? 0 : player.getPowerTime() + on_hook_time || 0;
        this.countDownLable = this.getChildByUrl('top/powerBtn/countDown').getComponent(cc.Label);
        const maxLabel = this.getChildByUrl('top/powerBtn/maxLabel');
        util.Log(maxLabel);
        this.getChildByUrl('top/powerBtn/num').getComponent(cc.Label).string = power.toString();
        util.Log('on_hook_max', on_hook_max, power);
        if (0 === PlayerManager.getInstance().getPowerTime()) {
            return;
        }
        if (power >= on_hook_max) {
            this.countDownLable.node.active = false;
            maxLabel.active = true;
        } else {
            maxLabel.active = false;
            const serverTime = player.getServerTime();
            this.difftime = player.getDiffTime();
            this.diffDays = this.powerTime - serverTime - 1;
            if (typeof this.diffDays === 'number' && this.diffDays > 0) {
                this.unschedule(this.countdownInterval);
                this.countDownLable.string = util.timestampToDateTime(this.diffDays);
                this.schedule(this.countdownInterval, 1);
            } else {
                this.scheduleOnce(() => {
                    this.setHTTPPower();
                }, 1);
            }
        }
    }

    private countdownInterval() {
        if (typeof this.diffDays === 'number' && this.diffDays > 0) {
            const currentTime = Math.ceil(Date.now() / 1000 + this.difftime);
            this.diffDays = this.powerTime - currentTime;
            this.countDownLable.string = util.timestampToDateTime(this.diffDays);
        } else {
            this.unschedule(this.countdownInterval);
            this.scheduleOnce(() => {
                this.setHTTPPower();
            }, 1);
        }
    }

    //获取体力 //等接口 NetRequestCode.MapPlayReward
    setHTTPPower() {
        HttpManager.Instance.request<MapPlayRewardResponse, ItemUseResponse>(
            {
                msgId: NetRequestCode.SetPower,
                param: { id: 0 },
            },
            this.setPower.bind(this),
            this._setPowerFailed.bind(this),
        );
    }

    //设置体力失败
    _setPowerFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
    }

    clickPowerTipBtn(node: { node: cc.Node }) {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.unschedule(this.onClickTipsFale);
        this.getChildByUrl('top/powerBtn/33/bg').active = false;
        this.getChildByUrl('top/power2Btn/33/bg').active = false;
        node.node.getChildByName('bg').active = true;
        this.schedule(this.onClickTipsFale, 2);
    }

    onClickTipsFale() {
        this.getChildByUrl('top/powerBtn/33/bg').active = false;
        this.getChildByUrl('top/power2Btn/33/bg').active = false;
        this.unschedule(this.onClickTipsFale);
    }

    clickItemTipBtn(node: { node: cc.Node }) {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.unschedule(this.onClickItemTipsFale);
        this.getChildByUrl('bg/battle/diamondInfo/giftInfo/bg2/gift1/bg').active = false;
        this.getChildByUrl('bg/battle/diamondInfo/giftInfo/bg2/gift2/bg').active = false;
        this.getChildByUrl('bg/battle/diamondInfo/giftInfo/bg2/gift3/bg').active = false;
        this.getChildByUrl('bg/battle/diamondInfo/giftInfo/bg2/gift4/bg').active = false;
        this.getChildByUrl('bg/battle/diamondInfo/giftInfo/bg/gift1/bg').active = false;
        node.node.getChildByName('bg').active = true;
        this.schedule(this.onClickItemTipsFale, 2);
    }

    onClickItemTipsFale() {
        this.getChildByUrl('bg/battle/diamondInfo/giftInfo/bg2/gift1/bg').active = false;
        this.getChildByUrl('bg/battle/diamondInfo/giftInfo/bg2/gift2/bg').active = false;
        this.getChildByUrl('bg/battle/diamondInfo/giftInfo/bg2/gift3/bg').active = false;
        this.getChildByUrl('bg/battle/diamondInfo/giftInfo/bg2/gift4/bg').active = false;
        this.unschedule(this.onClickItemTipsFale);
    }

    clickPowerAddBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_uiPowerTip);
    }

    clickAddGoldBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_uiShopLayer);
    }

    onDiamondBtnClick() {
        console.warn('onDiamondBtnClick');
        ErrorMessage.reviveClick({
            ...this.getReviveDiagnostic(),
            purchaseType: 'diamond_package',
            shopId: this.shopID,
            price: this.needDiamondCount,
            balanceBefore: PlayerManager.getInstance().HLDDZ_user.diamondCount,
            requestInProgress: GameManager.getInstance().sdkState !== SDKState.None,
            clickBlocked: false,
            insufficientBalance: PlayerManager.getInstance().HLDDZ_user.diamondCount < this.needDiamondCount2,
            clickOutcome: PlayerManager.getInstance().HLDDZ_user.diamondCount < this.needDiamondCount2
                ? 'open_recharge'
                : 'open_confirmation',
        });
        if (PlayerManager.getInstance().HLDDZ_user.diamondCount < this.needDiamondCount) {
            if (PlayerManager.getInstance().canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
                return; //不可充值
            }
            this.emitUI(UIControllerName.UIController_UIDiamondBuy, this.needDiamondCount);
            return;
        }

        const name = PlayerManager.getInstance().getShopData()[this.shopID]['name'];

        const data = {
            type: 2,
            shop_id: this.shopID,
            texts: ['', `${this.needDiamondCount}`, name, `${PlayerManager.getInstance().HLDDZ_user.diamondCount}`],
            callBack: UIEventName.UIRestart_genBuy2,
        };
        this.uiCommonSkin(data);
    }

    genBuy2() {
        this.getChildByUrl('bg').active = true;
        this.btnAwaitTime = 20.0;
        GameManager.getInstance().sdkState = SDKState.Diamond;
        this.beginRevivePurchase('diamond_package', this.shopID, this.needDiamondCount);
        if (PlayerManager.getInstance().costDiamondType === 1) {
            this.emitUI(UIControllerName.UIController_UINetMaskShow);
            HttpManager.Instance.request<ShopBuyPowerRequest, { id: number; type: number }>(
                { msgId: NetRequestCode.costdiamond, param: { 'id': this.shopID, 'type': 1 } },
                data => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    GameManager.getInstance().report.diamond +=
                        PowerDiamondIDNum[this.shopID as keyof typeof PowerDiamondIDNum];
                    this.btnAwaitTime = 2.0;
                    this._onShopBuySuccess(data);
                },
                err => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    this._setStageShowFailed(err);
                },
            );
            return;
        }
        HttpManager.Instance.request<ShopOrderRequest, ShopOrderResponse>(
            { msgId: NetRequestCode.ordertoken, param: { 'id': this.shopID, 'cate': 1 } },
            ShopOrderData => {
                GameManager.getInstance().sdkState = SDKState.Diamond;
                const billNo = ShopOrderData['token'];
                SDKAdapter.getInstance().HLDDZ_payDiamond(this.shopID, billNo, (data: number) => {
                    GameManager.getInstance().viewableAdCb();
                    ErrorMessage.report('revive_payment_result', {
                        ...this.getReviveDiagnostic(),
                        shopId: this.shopID,
                        sdkResult: data,
                        outcome: data === 1 ? 'success' : data === 0 ? 'cancelled' : 'failed',
                    });
                    if (1 === data) {
                        util.Log('购买成功', this.shopID);
                        GameManager.getInstance().report.diamond +=
                            PowerDiamondIDNum[this.shopID as keyof typeof PowerDiamondIDNum];
                        GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
                        this.btnAwaitTime = 2.0;

                        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
                            { msgId: NetRequestCode.shopBuy, param: { 'id': this.shopID, 'num': 1 } },
                            this._onShopBuySuccess.bind(this),
                            this._setStageShowFailed.bind(this),
                        );
                    } else if (data < 0) {
                        if (-1 === data || -100016 === data) {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond1 });
                        } else {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond2 });
                        }
                    }
                    this.btnAwaitTime = 2.0;
                });
            },
            this._setShopShowFailed.bind(this),
        );
    }

    private _setShopShowFailed(data: ErrorResponse) {
        this.finishReviveRequest('business_error', data);
        util.Log('ShopBuyPowerRequest failed, code=', data.msgId, ' msg=', data.msg);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    private _onShopBuySuccess(data: ShopBuyPowerRequest) {
        console.warn('_onShopBuySuccess ', data);
        this.finishReviveRequest('success', data);
        if (data['id'] && data['count']) {
            PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
        }
        if (data['left']) {
            console.warn('diamondCount=', data['left']);
            PlayerManager.getInstance().HLDDZ_user.diamondCount = data['left'];
            GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
        }
        this.recover();
    }

    private uiCommonSkin(data: uiCommonSkin) {
        this.emitUI(UIControllerName.UIController_uiCommonSkin, data);
    }

    ongemStageBtnClick() {
        console.warn('ongemStageBtnClick');
        ErrorMessage.reviveClick({
            ...this.getReviveDiagnostic(),
            purchaseType: 'diamond',
            price: this.needDiamondCount2,
            balanceBefore: PlayerManager.getInstance().HLDDZ_user.diamondCount,
            requestInProgress: GameManager.getInstance().sdkState !== SDKState.None,
            clickBlocked: false,
            insufficientBalance: PlayerManager.getInstance().HLDDZ_user.diamondCount < this.needDiamondCount2,
            clickOutcome: PlayerManager.getInstance().HLDDZ_user.diamondCount < this.needDiamondCount2
                ? 'open_recharge'
                : 'open_confirmation',
        });
        if (PlayerManager.getInstance().HLDDZ_user.diamondCount < this.needDiamondCount2) {
            if (PlayerManager.getInstance().canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
                return; //不可充值
            }
            this.emitUI(UIControllerName.UIController_UIDiamondBuy, this.needDiamondCount2);
            return;
        }

        const name = PlayerManager.getInstance().getShopData()[this.shopID2]['name'];

        const data = {
            type: 2,
            shop_id: this.shopID2,
            texts: ['', `${this.needDiamondCount2}`, name, `${PlayerManager.getInstance().HLDDZ_user.diamondCount}`],
            callBack: UIEventName.UIRestart_genBuy,
        };
        this.uiCommonSkin(data);
    }

    ongemBtnClick() {
        console.warn('ongemBtnClick');
        ErrorMessage.reviveClick({
            ...this.getReviveDiagnostic(),
            purchaseType: 'diamond',
            price: this.needDiamondCount2,
            balanceBefore: PlayerManager.getInstance().HLDDZ_user.diamondCount,
            requestInProgress: GameManager.getInstance().sdkState !== SDKState.None,
            clickBlocked: false,
            insufficientBalance: PlayerManager.getInstance().HLDDZ_user.diamondCount < this.needDiamondCount,
            clickOutcome: PlayerManager.getInstance().HLDDZ_user.diamondCount < this.needDiamondCount
                ? 'open_recharge'
                : 'open_confirmation',
        });
        if (PlayerManager.getInstance().HLDDZ_user.diamondCount < this.needDiamondCount2) {
            if (PlayerManager.getInstance().canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
                return; //不可充值
            }
            this.emitUI(UIControllerName.UIController_UIDiamondBuy, this.needDiamondCount2);
            return;
        }

        const name = PlayerManager.getInstance().getShopData()[this.shopID2]['name'];

        const data = {
            type: 2,
            shop_id: this.shopID2,
            texts: ['', `${this.needDiamondCount2}`, name, `${PlayerManager.getInstance().HLDDZ_user.diamondCount}`],
            callBack: UIEventName.UIRestart_genBuy,
        };
        this.uiCommonSkin(data);
    }

    genBuy() {
        this.getChildByUrl('bg').active = true;
        this.btnAwaitTime = 20.0;
        GameManager.getInstance().sdkState = SDKState.Diamond;
        this.beginRevivePurchase('diamond', this.shopID2, this.needDiamondCount2);
        if (PlayerManager.getInstance().costDiamondType === 1) {
            this.emitUI(UIControllerName.UIController_UINetMaskShow);
            HttpManager.Instance.request<ShopBuyPowerRequest, { id: number; type: number }>(
                { msgId: NetRequestCode.costdiamond, param: { 'id': this.shopID2, 'type': 1 } },
                data => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    GameManager.getInstance().report.diamond +=
                        PowerDiamondIDNum[this.shopID2 as keyof typeof PowerDiamondIDNum];
                    this.btnAwaitTime = 2.0;
                    this._onShopBuySuccess(data);
                },
                err => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    this._setStageShowFailed(err);
                },
            );
            return;
        }
        HttpManager.Instance.request<ShopOrderRequest, ShopOrderResponse>(
            { msgId: NetRequestCode.ordertoken, param: { 'id': this.shopID2, 'cate': 1 } },
            ShopOrderData => {
                GameManager.getInstance().sdkState = SDKState.Diamond;
                const billNo = ShopOrderData['token'];
                SDKAdapter.getInstance().HLDDZ_payDiamond(this.shopID2, billNo, (data: number) => {
                    GameManager.getInstance().viewableAdCb();
                    ErrorMessage.report('revive_payment_result', {
                        ...this.getReviveDiagnostic(),
                        shopId: this.shopID2,
                        sdkResult: data,
                        outcome: data === 1 ? 'success' : data === 0 ? 'cancelled' : 'failed',
                    });
                    if (1 === data) {
                        util.Log('购买成功', this.shopID2);
                        GameManager.getInstance().report.diamond +=
                            PowerDiamondIDNum[this.shopID2 as keyof typeof PowerDiamondIDNum];
                        GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
                        this.btnAwaitTime = 2.0;

                        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
                            { msgId: NetRequestCode.shopBuy, param: { 'id': this.shopID2, 'num': 1 } },
                            this._onShopBuySuccess.bind(this),
                            this._setStageShowFailed.bind(this),
                        );
                    } else if (data < 0) {
                        if (-1 === data || -100016 === data) {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond1 });
                        } else {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond2 });
                        }
                    }
                    this.btnAwaitTime = 2.0;
                });
            },
            this._setShopShowFailed.bind(this),
        );
    }

    onGoldBtnClick() {
        console.warn('onGoldBtnClick');
        const curGold = PlayerManager.getInstance().getItemNum(Items.Coin);
        ErrorMessage.reviveClick({
            ...this.getReviveDiagnostic(),
            purchaseType: 'coin',
            price: this.needGoldCount,
            coinBefore: curGold,
            requestInProgress: !!this.reviveRequestId,
            clickBlocked: curGold < this.needGoldCount,
            insufficientBalance: curGold < this.needGoldCount,
            blockReason: curGold < this.needGoldCount ? 'insufficient_coin' : undefined,
        });
        if (curGold < this.needGoldCount) {
            this.emitUI(UIControllerName.UIController_uiShopLayer);
            return;
        }

        this.beginRevivePurchase('coin', Items.Coin, this.needGoldCount);

        HttpManager.Instance.request<ShopBuyPowerRequest, StageBuyResponse>(
            { msgId: NetRequestCode.stageUse, param: { 'id': Items.Coin, 'count': this.needGoldCount } },
            this._onStageBuySuccess.bind(this),
            this._setStageShowFailed.bind(this),
        );
    }

    private _setStageShowFailed(data: ErrorResponse) {
        this.finishReviveRequest('business_error', data);
        util.Log('ShopBuyPowerRequest failed, code=', data.msgId, ' msg=', data.msg);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    private _onStageBuySuccess(data: ShopBuyPowerRequest) {
        this.finishReviveRequest('success', data);
        if (data['id'] && data['count']) {
            PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
        }

        this.recover();
    }

    recover() {
        const reviveState = this.getReviveDiagnostic();
        ErrorMessage.reviveStarted({ ...reviveState, mechanismState: this.getReviveMechanismState() });
        try {
            if (GameManager.getInstance().failType === FailType.BombUp) {
                GameManager.getInstance().reportNew.Field9++;
                BlockManager.getInstance().addBombTimeAll(20);
            } else if (GameManager.getInstance().failType === FailType.DoorStuck) {
                GameManager.getInstance().reportNew.Field8++;
                BlockManager.getInstance().tickDoorsAndCheckStuck();
                BlockManager.getInstance().refreshSwapColorDoors();
            } else if (GameManager.getInstance().failType === FailType.DoorBarrier) {
                GameManager.getInstance().reportNew.Field8++;
                BlockManager.getInstance().reviveBarrierStuck();
            } else if (GameManager.getInstance().failType === FailType.DoorJump) {
                GameManager.getInstance().reportNew.Field8++;
                BlockManager.getInstance().reviveJumpDoor();
            } else if (GameManager.getInstance().failType === FailType.GridDoor) {
                GameManager.getInstance().reportNew.Field8++;
                GridPlay.reviveGridDoorState(BlockManager.getInstance());
            } else if (GameManager.getInstance().failType === FailType.NarrowDoor) {
                GameManager.getInstance().reportNew.Field8++;
                BlockManager.getInstance().toggleNarrowDoors();
            } else if (GameManager.getInstance().failType === FailType.DoorBianck) {
                GameManager.getInstance().reportNew.Field8++;
                BlockManager.getInstance().tickDoorsAndCheckStuck();
                BlockManager.getInstance().refreshSwapColorDoors();
            } else if (GameManager.getInstance().failType === FailType.DoorColors) {
                GameManager.getInstance().reportNew.Field8++;
                BlockManager.getInstance().tickColorsDoors();
                BlockManager.getInstance().refreshSwapColorDoors();
            } else if (GameManager.getInstance().failType === FailType.LightClose) {
                GameManager.getInstance().reportNew.Field8++;
                BlockManager.getInstance().changeAllBlockLightState();
            } else if (GameManager.getInstance().failType === FailType.SwapColor) {
                GameManager.getInstance().reportNew.Field8++;
                BlockManager.getInstance().refreshSwapColorDoors();
            } else if (GameManager.getInstance().failType === FailType.ShiftColor) {
                GameManager.getInstance().reportNew.Field8++;
                BlockManager.getInstance().refreshShiftColorBlocks();
            } else if (GameManager.getInstance().failType === FailType.TFColor) {
                GameManager.getInstance().reportNew.Field8++;
                BlockManager.getInstance().refreshTfColorBlocks();
            } else if (GameManager.getInstance().failType === FailType.StepCount) {
                GameManager.getInstance().reportNew.Field9++;
                BlockManager.getInstance().addStepCountAll(2);
            } else {
                GameManager.getInstance().reportNew.Field9++;
            }
            GameManager.getInstance().useBagType = 0;
            GameManager.getInstance().reportNew.Field7++;
            GameManager.getInstance().reportNew.Resulte1++;
            this.emitUI(UIEventName.UIGame_clearBagState);
            this.emitUI(UIEventName.refreshBagTip);
            this.emitUI(UIEventName.GoldRestart);
            this.emitUI(UIEventName.RefreshGold);
            this.emitUI(UIEventName.UIGame_refreshBagUI);
            this.closeSelf();
            UIRestartUICtrl.lastReviveAt = Date.now();
            const postReviveState = this.getReviveDiagnostic();
            ErrorMessage.reviveFinished({
                ...reviveState,
                outcome: 'completed',
                ...postReviveState,
                remainingTimeAfter: postReviveState.remainingTime,
                movingBlockIdAfter: postReviveState.movingBlockId,
                inputLockedAfter: postReviveState.inputLocked,
                coinAfter: PlayerManager.getInstance().getItemNum(Items.Coin),
                mechanismStateAfter: this.getReviveMechanismState(),
            });
        } catch (error) {
            ErrorMessage.reviveFinished({
                ...reviveState,
                outcome: 'exception',
                error: String(error),
                remainingTimeAfter: this.getRemainingBombTime(),
                ...this.getReviveDiagnostic(),
            });
            throw error;
        }
    }

    private getReviveDiagnostic() {
        const game = GameManager.getInstance();
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        const touchState = gameView?.getComponent(GameTouch)?.getDiagnosticState();
        return {
            reviveCount: game.restartCount,
            failType: game.failType,
            stage: PlayerManager.getInstance().getCurrentPassStage(),
            mode: PlayerManager.getInstance().type,
            remainingTime: this.getRemainingBombTime(),
            elapsedGameTime: game.time,
            inputLocked: touchState ? touchState.inputLocked : game.state !== GameState.Start,
            movingBlockId: touchState ? touchState.movingBlockId : game.moveBlockID,
            hasMovingBlock: touchState ? touchState.hasMovingBlock : game.moveBlockID !== -999999,
        };
    }

    private getReviveMechanismState() {
        const blocks = BlockManager.getInstance();
        const sampleState = (nodes: cc.Node[]) => (nodes || []).slice(0, 12).map(node => {
            const block = node && node.isValid ? node.getComponent(GameBlock) : null;
            const info = block ? block.info : null;
            return info
                ? {
                      id: info['id'],
                      color: info['color'],
                      dir: info['dir'],
                      bombTime: info['bombTime'],
                      doorGridMode: info['doorGridMode'],
                      narrowDoorState: info['narrowDoorState'],
                      narrowDoorColor: info['narrowDoorColor'],
                      doorState: block.bianckState,
                      lightState: block.lightStateEnabled,
                  }
                : { node: node ? node.name : '' };
        });
        return {
            lastFailType: blocks.lastFailType,
            remainingBlocks: blocks.mapBlocks ? blocks.mapBlocks.length : 0,
            doors: blocks.doorBlocks ? blocks.doorBlocks.length : 0,
            hasFenceDoor: blocks._levelHasFenceDoor,
            hasDirectionDoor: blocks._levelHasDirDoor,
            blocks: sampleState(blocks.mapBlocks),
            doorState: sampleState(blocks.doorBlocks),
        };
    }

    private getRemainingBombTime(): number | null {
        const mapBlocks = BlockManager.getInstance().mapBlocks || [];
        let remainingTime: number | null = null;
        mapBlocks.forEach(node => {
            const block = node && node.isValid ? node.getComponent(GameBlock) : null;
            const bombTime = block ? Number(block.info['bombTime'] || 0) : 0;
            if (bombTime > 0 && (remainingTime === null || bombTime < remainingTime)) {
                remainingTime = bombTime;
            }
        });
        return remainingTime;
    }

    private beginRevivePurchase(purchaseType: string, shopId: number, price: number) {
        const game = GameManager.getInstance();
        const wasInProgress = !!this.reviveRequestId;
        this.reviveRequestId = `${Date.now()}-${game.restartCount}-${purchaseType}`;
        this.reviveCurrency = purchaseType === 'coin' ? 'coin' : 'diamond';
        this.reviveBalanceBefore = this.reviveCurrency === 'coin'
            ? PlayerManager.getInstance().getItemNum(Items.Coin)
            : PlayerManager.getInstance().HLDDZ_user.diamondCount;
        this.reviveDiamondBefore = PlayerManager.getInstance().HLDDZ_user.diamondCount;
        ErrorMessage.reviveRequestStart(this.reviveRequestId, {
            ...this.getReviveDiagnostic(),
            purchaseType,
            shopId,
            price,
            coinBefore: this.reviveCurrency === 'coin' ? this.reviveBalanceBefore : undefined,
            diamondBefore: this.reviveDiamondBefore,
            requestInProgress: wasInProgress,
        });
    }

    private finishReviveRequest(
        outcome: 'success' | 'business_error',
        result: ShopBuyPowerRequest | ErrorResponse,
    ) {
        if (!this.reviveRequestId) return;
        const responseError = result as ErrorResponse;
        let requestOutcome: 'success' | 'business_error' | 'timeout' | 'disconnect' = outcome;
        if (outcome === 'business_error' && responseError['code'] === 0) {
            requestOutcome = /timeout/i.test(responseError['msg']) ? 'timeout' : 'disconnect';
        }
        const coinAfter = PlayerManager.getInstance().getItemNum(Items.Coin);
        const diamondAfter = PlayerManager.getInstance().HLDDZ_user.diamondCount;
        const resultData = result as unknown as { [key: string]: unknown };
        const responseBalance = this.reviveCurrency === 'coin'
            ? (resultData['id'] === Items.Coin && typeof resultData['count'] === 'number'
                  ? resultData['count']
                  : coinAfter)
            : (typeof resultData['left'] === 'number' ? resultData['left'] : diamondAfter);
        const balanceAfter = responseBalance;
        const requestId = this.reviveRequestId;
        const resultFields = {
            ...this.getReviveDiagnostic(),
            outcome: requestOutcome,
            errorCode: responseError['code'],
            errorMessage: responseError['msg'],
            currency: this.reviveCurrency,
            coinBefore: this.reviveCurrency === 'coin' ? this.reviveBalanceBefore : undefined,
            coinAfter: this.reviveCurrency === 'coin' ? coinAfter : undefined,
            diamondBefore: this.reviveDiamondBefore,
            diamondAfter: this.reviveCurrency === 'diamond' ? balanceAfter : diamondAfter,
            actualDeduction: this.reviveBalanceBefore - balanceAfter,
            saved: requestOutcome === 'success' ? true : requestOutcome === 'business_error' ? false : undefined,
            serverResult: resultData,
            transactionId: typeof resultData['bill_no'] === 'string' ? resultData['bill_no'] : null,
        };
        ErrorMessage.reviveRequestResult(requestId, resultFields);
        ErrorMessage.reviveDeduction(requestId, {
            ...resultFields,
            duplicateRequest: this.reviveCurrency === 'coin' ? false : null,
            reusedOriginalResult: null,
        });
        this.reviveRequestId = '';
    }

    protected start(): void {
        this.emitUI(UIEventName.UIGame_refreshBagVisible, { isActive: false });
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

    onRefreshBtnClick() {
        GameManager.getInstance().state = GameState.Start;
        this.emitUI(UIEventName.UIGame_onRefreshClick);
        this.closeSelf();
    }

    initBattleData() {
        const shopItem = this.initRevivePackageData(10005017, 'bg/battle');
        if (!shopItem) return;

        const rc = GameManager.getInstance().restartCount > 3 ? 3 : GameManager.getInstance().restartCount;
        this.initReviveDiamondData(RestartDiamondID[rc], 'bg/btn/gemBtn');
        this.getChildByUrl('bg/btn/battleBtn/gold/num').getComponent(cc.Label).string = `${this.needGoldCount}`;
    }

    initStageData() {
        const shopItem = this.initRevivePackageData(this.casualReviveGiftShopID, 'bg/stage');
        if (!shopItem) return;

        this.refreshStageGiftInfo(shopItem);
        this.initReviveDiamondData(this.casualReviveDiamondShopID, 'bg/btn/gemStageBtn', true);
        this.refreshCasualReviveAdButton();
    }

    refreshUI() {
        if (PlayerManager.getInstance().type === GameType.Stage) {
            this.initStageData();
        } else {
            this.initBattleData();
        }
    }

    private initRevivePackageData(shopID: number, panelPath: string): shopItemRequest | undefined {
        this.shopID = shopID;
        const shopItem = PlayerManager.getInstance().getShopDataItem(shopID);
        if (!shopItem) {
            return undefined;
        }
        util.Log('shopItem=', shopItem);
        const diamondCount = shopItem?.['price'][0]['num'] || 0;
        const count = shopItem['count'] || 0;
        const max = shopItem['max'] || 0;
        if (count >= max) {
            this.getChildByUrl(panelPath).active = false;
        }
        this.needDiamondCount = diamondCount;
        this.getChildByUrl(`${panelPath}/diamondInfo/diamondBtn/num`).getComponent(cc.Label).string =
            `x${diamondCount}`;
        return shopItem;
    }

    private initReviveDiamondData(shopID: number, gemBtnPath: string, isStage = false) {
        this.shopID2 = shopID;
        const shopItem2 = PlayerManager.getInstance().getShopDataItem(shopID);
        if (!shopItem2) {
            return;
        }
        util.Log('shopItem2=', shopItem2);
        const diamondCount2 = shopItem2?.['price'][0]['num'] || 0;
        const count2 = shopItem2['count'] || 0;
        const max2 = shopItem2['max'] || 0;
        this.needDiamondCount2 = isStage ? 10 : diamondCount2;

        if (count2 >= max2) {
            this.getChildByUrl(gemBtnPath).active = false;
            if (!isStage) {
                this.getChildByUrl('bg/btn/battleBtn').setPosition(cc.v2(0, 0));
            }
        }

        this.getChildByUrl(`${gemBtnPath}/gold/num`).getComponent(cc.Label).string = `${this.needDiamondCount2}`;
    }

    private async refreshStageGiftInfo(shopItem: shopItemRequest) {
        const tableShopItem = JsonManager.getInstance()
            .getShopData()
            .find(item => item['id'] === this.casualReviveGiftShopID) as unknown as {
            reward?: itemsData[];
            showReward?: itemsData[];
        };
        const rewards = shopItem['show_reward']?.length
            ? shopItem['show_reward']
            : shopItem['reward']?.length
              ? shopItem['reward']
              : tableShopItem?.['showReward']?.length
                ? tableShopItem['showReward']
                : tableShopItem?.['reward'] || [];
        const giftPaths = [
            'bg/stage/diamondInfo/giftInfo/bg2/gift1',
            'bg/stage/diamondInfo/giftInfo/bg2/gift2',
            'bg/stage/diamondInfo/giftInfo/bg2/gift3',
        ];
        const itemData = JsonManager.getInstance().getItemsData();
        const shopAtlas = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'pList/tubiao',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;

        giftPaths.forEach((path, index) => {
            const giftNode = this.getChildByUrl(path);
            const reward = rewards[index];
            giftNode.active = !!reward;
            if (!reward) return;

            giftNode.getChildByName('num').getComponent(cc.Label).string = `x${reward['num']}`;
            const item = itemData.find(value => value['id'] === reward['id']);
            if (!item || !shopAtlas) return;

            giftNode.getComponent(cc.Sprite).spriteFrame = shopAtlas.getSpriteFrame(item['res']);
        });
    }

    private refreshCasualReviveAdButton() {
        if (PlayerManager.getInstance().type !== GameType.Stage) return;

        const canUse = GameManager.getInstance().casualReviveAdCount < this.casualReviveAdMax;
        const stageBtn = this.getChildByUrl('bg/btn/stageBtn');
        stageBtn.getComponent(cc.Button).interactable = canUse;
        this.getChildByUrl('bg/btn/stageBtn/normal').active = canUse;
        this.getChildByUrl('bg/btn/stageBtn/gray').active = !canUse;
    }

    onskip2BtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.getChildByUrl('bg').active = true;

        let can = true;
        if (PlayerManager.getInstance().canBuyDiamond === 0) {
            can = false;
        }
        this.getChildByUrl('bg/useBtn2').active = !can;
    }

    onskipBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;

        SoundManager.Instance.PlaySound(SoundID.point);
        this.getChildByUrl('bg').active = false;

        this.getChildByUrl('bg/useBtn2').active = false;
    }

    _onPlayFailed(err: unknown) {
        util.Log(err);
    }

    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        if (GameManager.getInstance().gameADCount >= GameManager.getInstance().gameADMax) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }

        GameManager.getInstance().sdkState = SDKState.Ad;
        GameManager.getInstance().report.adOpen++;
        this.btnAwaitTime = 20;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            GameManager.getInstance().sdkState = SDKState.None;
            if (1 === data) {
                PlayerManager.getInstance().setAdAdd();
                GameManager.getInstance().reportNew.trueAdCount++;
                GameManager.getInstance().report.adCount++;
                GameManager.getInstance().gameADCount++;
                GameManager.getInstance().reportADCount++;
                this.skillUse();

                DataManager.getInstance().queryViewableAdCount();
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                }
            }

            this.btnAwaitTime = 2.0;
        });
    }

    skillUse() {
        //
        GameManager.getInstance().state = GameState.Start;
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        this.emitUI(UIEventName.UIGame_onBagClick, GameMagic.Clean);
        this.closeSelf();
    }

    private showExitWarningIcon(path: string) {
        // 放弃复活的确认页只有时间、炸弹、出口三种图标。
        const type = GameManager.getInstance().failType;
        const icon = type === FailType.TimeUp || type === FailType.BombUp ? type : FailType.DoorStuck;
        for (const id of [FailType.TimeUp, FailType.BombUp, FailType.DoorStuck]) {
            this.getChildByUrl(`${path}/${id}`).active = id === icon;
        }
    }

    onmainBtnClick() {
        console.warn('onmainBtnClick');
        if (this.type > 0) {
            this.showFailUI();
            this.removeUIEventListener(UIEventName.UIMain_setPower, this.setPower, this);
            this.removeUIEventListener(UIEventName.UIMain_setMenu, this.setMenu, this);
            this.removeUIEventListener(UIEventName.UIRestart_refreshUI, this.refreshUI, this);
            this.closeSelf();
            return;
        }

        const daily = PlayerManager.getInstance().getDailyshow();
        if (PlayerManager.getInstance().canGodModel()) {
            this.getChildByUrl(`bg/${GameManager.getInstance().failType}`).active = false;
            if (daily && daily['start_stage'] > 0) {
                if (
                    PlayerManager.getInstance().getLastWin() > 0 &&
                    PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag
                ) {
                    this.type = 13;
                    this.getChildByUrl('bg/13').active = true;
                    this.showExitWarningIcon('bg/13/43');
                } else {
                    this.type = 11;
                    this.getChildByUrl('bg/11').active = true;
                }
            } else if (
                PlayerManager.getInstance().getLastWin() > 0 &&
                PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag
            ) {
                this.type = 12;
                this.getChildByUrl('bg/12').active = true;
                this.showExitWarningIcon('bg/12');
            } else {
                this.type = 10;
                this.getChildByUrl('bg/10').active = true;
            }
        } else if (daily && daily['start_stage'] > 0 && PlayerManager.getInstance().getLastWin() <= 0) {
            this.getChildByUrl('bg/4').active = true;
            this.getChildByUrl(`bg/${GameManager.getInstance().failType}`).active = false;

            this.type = 4;
        } else if (daily && daily['start_stage'] > 0 && PlayerManager.getInstance().getLastWin() > 0) {
            this.getChildByUrl('bg/5').active = true;
            this.showExitWarningIcon('bg/5');
            this.getChildByUrl(`bg/${GameManager.getInstance().failType}`).active = false;

            this.type = 5;
        } else if (
            PlayerManager.getInstance().getLastWin() > 0 &&
            PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag
        ) {
            this.getChildByUrl(`bg/${GameManager.getInstance().failType}`).active = false;
            this.getChildByUrl('bg/6').active = true;
            this.showExitWarningIcon('bg/6');

            this.type = 6;
        } else {
            this.showFailUI();
            this.removeUIEventListener(UIEventName.UIMain_setPower, this.setPower, this);
            this.removeUIEventListener(UIEventName.UIMain_setMenu, this.setMenu, this);
            this.removeUIEventListener(UIEventName.UIRestart_refreshUI, this.refreshUI, this);
            this.closeSelf();
        }

        quietLog('this.type=', this.type);
    }

    private showFailUI(): void {
        const eventName =
            PlayerManager.getInstance().type === GameType.Stage
                ? UIControllerName.UIController_uiStageFail
                : UIControllerName.UIController_uiFail;
        this.emitUI(eventName);
    }

    onuseGrayBtnClick() {
        util.Log('onuseGrayBtnClick');
        this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
    }

    update(dt: number) {
        super.update(dt);
        this.btnAwaitTime -= dt;
    }
}
