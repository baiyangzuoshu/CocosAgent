import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import {
    Items,
    ModelEvent,
    ModelName,
    NetRequestCode,
    SDKState,
    SoundID,
    TipText,
    UIControllerName,
    UIEventName,
    UIName,
} from '../../Constant';
import type CasualData from '../../DataModel/CasualData';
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
    WinResponse,
} from '../../types';

export default class UICakeUICtrl extends UIPop {
    private TbGlobal = JsonManager.getInstance().getGlobalData(); //全局表
    private TbShop = JsonManager.getInstance().getShopData();
    private readonly diamondShopId = 10005032;
    private readonly rewardPaths = ['bg/list/cake_1', 'bg/list/cake_2', 'bg/list/cake_3', 'bg/list/cake_4'];
    private readonly rewardSpinOrder = [0, 1, 3, 2];
    private rewardNodes: cc.Node[] = [];
    private rewardBaseScales: number[] = [];
    private isSpinning = false;
    private isBuying = false;
    private rewardData?: { add: number };

    onLoad() {
        super.onLoad();

        this.init(UIName.UICake);

        this.AddButtonListener('bg/closeBtn', this.closeBtn, this);
        this.AddButtonListener('bg/infoBtn', this.infoBtn, this);
        this.AddButtonListener('bg/adBtn', this.adBtn, this);
        this.AddButtonListener('bg/suggest/shopBtn', this.shopBtn, this);
        this.AddButtonListener('bg/suggest/buyBtn', this.buyBtn, this);
        this.refreshBuyButtonPrice();
        this.addUIEventListener(ModelEvent.CasualAdSuccess, this.onAdSuccess, this);
        this.addUIEventListener(ModelEvent.CasualAdFail, this.onAdFailed, this);
        this.addUIEventListener(UIEventName.UIShop_successBuy, this.confirmBuy, this);

        this.rewardNodes = this.rewardPaths.map(path => this.getChildByUrl(path));
        this.rewardBaseScales = this.rewardNodes.map(node => node.scale);
        this.resetRewardHighlights();
    }

    closeBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    infoBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UICakeInfo);
    }

    shopBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
        this.emitUI(UIControllerName.UIController_uiShop);
    }

    buyBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const shopConfig = this.TbShop.find(item => item['id'] === this.diamondShopId);
        const diamondPrice = shopConfig?.['price']?.find(item => item['id'] === Items.Gem)?.['num'];
        if (!shopConfig || diamondPrice === undefined) return;

        const player = PlayerManager.getInstance();
        if (player.HLDDZ_user.diamondCount < diamondPrice) {
            if (player.canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
            } else {
                this.emitUI(UIControllerName.UIController_UIDiamondBuy, diamondPrice);
            }
            return;
        }

        this.emitUI(UIControllerName.UIController_uiCommonSkin, {
            type: 2,
            shop_id: this.diamondShopId,
            texts: ['', diamondPrice, shopConfig['name'], player.HLDDZ_user.diamondCount],
            callBack: UIEventName.UIShop_successBuy,
        });
    }

    private confirmBuy(shopId: number): void {
        if (shopId !== this.diamondShopId || this.isBuying) return;

        const player = PlayerManager.getInstance();
        const shopConfig = this.TbShop.find(item => item['id'] === this.diamondShopId);
        const diamondPrice = shopConfig?.['price']?.find(item => item['id'] === Items.Gem)?.['num'];
        if (diamondPrice === undefined) return;
        if (player.HLDDZ_user.diamondCount < diamondPrice) {
            if (player.canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
            } else {
                this.emitUI(UIControllerName.UIController_UIDiamondBuy, diamondPrice);
            }
            return;
        }

        this.isBuying = true;
        GameManager.getInstance().sdkState = SDKState.Diamond;
        GameManager.getInstance().diamondCount = player.HLDDZ_user.diamondCount;
        if (player.costDiamondType === 1) {
            this.emitUI(UIControllerName.UIController_UINetMaskShow);
            HttpManager.Instance.request<ShopBuyPowerRequest, { id: number; type: number }>(
                {
                    msgId: NetRequestCode.costdiamond,
                    param: { 'id': this.diamondShopId, 'type': 1 },
                },
                data => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    this.onShopBuySuccess(data);
                },
                response => {
                    this.emitUI(UIControllerName.UIController_UINetMaskHide);
                    this.onShopBuyFailed(response);
                },
            );
            return;
        }

        HttpManager.Instance.request<ShopOrderRequest, ShopOrderResponse>(
            {
                msgId: NetRequestCode.ordertoken,
                param: { 'id': this.diamondShopId, 'cate': 1 },
            },
            order => {
                const billNo = order['token'];
                SDKAdapter.getInstance().HLDDZ_payDiamond(this.diamondShopId, billNo, (data: number) => {
                    if (data === 1) {
                        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
                            {
                                msgId: NetRequestCode.shopBuy,
                                param: { 'id': this.diamondShopId, 'num': 1 },
                            },
                            response => this.onShopBuySuccess(response),
                            response => this.onShopBuyFailed(response),
                        );
                    } else {
                        this.onShopBuyFailed();
                    }
                });
            },
            response => this.onShopBuyFailed(response),
        );
    }

    private onShopBuySuccess(data?: ShopBuyPowerRequest): void {
        const player = PlayerManager.getInstance();
        const rewardData = this.getCakeRewardData(data);
        if (data?.['id'] !== undefined && data['count'] !== undefined) {
            player.setShopDataIdCount(data['id'].toString(), data['count']);
        }
        if (data?.['left'] !== undefined) {
            player.HLDDZ_user.diamondCount = data['left'];
            this.finishShopBuy(rewardData);
            return;
        }
        SDKAdapter.getInstance().HLDDZ_getPlayerProfile(() => this.finishShopBuy(rewardData));
    }

    private getCakeRewardData(data?: ShopBuyPowerRequest): { add: number } | undefined {
        const rewards = data?.['show']?.length ? data['show'] : data?.['items'];
        const reward = rewards?.find(
            item => item['id'] === Items.Cake || item['id'] === Items.CakeM || item['id'] === Items.CakeH,
        );
        if (!reward) return undefined;

        return { add: reward['id'] === Items.Cake ? reward['num'] : 4 };
    }

    private finishShopBuy(rewardData?: { add: number }): void {
        GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
        this.isBuying = false;
        this.closeSelf();
        this.emitUI(UIEventName.UIMain_setMenu);
        if (rewardData) {
            this.emitUI(UIControllerName.UIController_UICakeReward, rewardData);
        }
    }

    private onShopBuyFailed(_response?: ErrorResponse): void {
        this.isBuying = false;
        GameManager.getInstance().sdkState = SDKState.None;
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.buyDiamond });
    }

    private refreshBuyButtonPrice(): void {
        const shopConfig = this.TbShop.find(item => item['id'] === this.diamondShopId);
        const diamondPrice = shopConfig?.['price']?.find(item => item['id'] === Items.Gem);
        const buyButton = this.getChildByUrl('bg/suggest/buyBtn');
        if (!buyButton) return;

        const priceLabel = buyButton?.getChildByName('num')?.getComponent(cc.Label);
        if (priceLabel) {
            priceLabel.string = diamondPrice && diamondPrice['num'] !== undefined ? `x${diamondPrice['num']}` : '';
        }

        const playerShopConfig = PlayerManager.getInstance().getShopDataItem(this.diamondShopId);
        const count = playerShopConfig?.['count'];
        const max = playerShopConfig?.['max'] ?? shopConfig?.['max'];
        if (count !== undefined && max !== undefined) {
            buyButton.active = count < max;
        }
    }

    adBtn() {
        if (this.isSpinning) return;

        SoundManager.Instance.PlaySound(SoundID.point);
        const adNum = PlayerManager.getInstance().ad;
        const queryViewableAdCount = GameManager.getInstance().canAd;
        if (adNum > this.TbGlobal[0]['ad_max'] || queryViewableAdCount === 0) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }

        this.setAdButtonEnabled(false);
        GameManager.getInstance().sdkState = SDKState.Ad;
        GameManager.getInstance().report.adOpen++;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            GameManager.getInstance().sdkState = SDKState.None;
            console.warn('看完广告', data);
            if (1 === data) {
                GameManager.getInstance().reportNew.trueAdCount++;
                GameManager.getInstance().report.adCount++;
                GameManager.getInstance().gameADCount++;
                GameManager.getInstance().reportADCount++;

                const casualData = DataManager.getInstance().getModel(ModelName.CasualData) as CasualData;
                casualData.netAd();
                DataManager.getInstance().queryViewableAdCount();
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                }
            }

            if (data !== 1) {
                this.setAdButtonEnabled(true);
            }
        });
    }

    private onAdSuccess(response: WinResponse): void {
        const reward = this.getReward(response);
        if (!reward) {
            this.setAdButtonEnabled(true);
            return;
        }

        this.rewardData = {
            add: reward['id'] === Items.Cake ? reward['num'] : 4,
        };
        const rewardIndex = this.getRewardIndex(response);
        this.startRewardMarquee(rewardIndex);
    }

    private onAdFailed(_response: ErrorResponse): void {
        this.setAdButtonEnabled(true);
    }

    private getRewardIndex(response: WinResponse): number {
        const reward = this.getReward(response);
        if (!reward) return 0;

        if (reward['id'] === Items.Cake) {
            return Math.max(0, Math.min(2, reward['num'] - 1));
        }

        return 3;
    }

    private getReward(response: WinResponse) {
        return (response['show']?.length ? response['show'] : response['items'])?.find(
            item => item['id'] === Items.Cake || item['id'] === Items.CakeM || item['id'] === Items.CakeH,
        );
    }

    private startRewardMarquee(rewardIndex: number): void {
        if (this.isSpinning || !this.rewardNodes.length) return;

        this.isSpinning = true;
        this.resetRewardHighlights();
        cc.Tween.stopAllByTarget(this.node);

        const rewardCount = this.rewardSpinOrder.length;
        const loopCount = 3 + Math.floor(Math.random() * 2);
        const stepCount = loopCount * rewardCount + rewardIndex + 1;
        const fastStepCount = Math.max(1, Math.floor(stepCount * 0.55));
        const rawDurations: number[] = [];

        for (let i = 0; i < stepCount; i++) {
            if (i < fastStepCount) {
                rawDurations.push(0.04);
                continue;
            }

            const progress = (i - fastStepCount + 1) / (stepCount - fastStepCount);
            rawDurations.push(0.08 + progress * progress * 0.22);
        }

        const durationScale = 1.25 / rawDurations.reduce((total, duration) => total + duration, 0);
        let currentIndex = -1;
        let sequence = cc.tween(this.node);
        rawDurations.forEach(duration => {
            sequence = sequence.delay(duration * durationScale).call(() => {
                currentIndex = (currentIndex + 1) % rewardCount;
                this.highlightReward(this.rewardSpinOrder[currentIndex]);
            });
        });
        sequence.call(() => this.celebrateReward(rewardIndex)).start();
    }

    private highlightReward(index: number): void {
        this.rewardNodes.forEach((node, nodeIndex) => {
            cc.Tween.stopAllByTarget(node);
            node.opacity = 255;
            node.getChildByName('2').active = nodeIndex !== index;
            node.getChildByName('3').active = nodeIndex === index;
            node.scale =
                nodeIndex === index ? this.rewardBaseScales[nodeIndex] * 1.08 : this.rewardBaseScales[nodeIndex];
        });
    }

    private celebrateReward(index: number): void {
        const rewardNode = this.rewardNodes[index];
        const baseScale = this.rewardBaseScales[index];
        cc.Tween.stopAllByTarget(rewardNode);
        this.highlightReward(index);

        cc.tween(rewardNode)
            .to(0.1, { opacity: 80 })
            .to(0.1, { opacity: 255 })
            .to(0.1, { opacity: 80 })
            .to(0.1, { opacity: 255 })
            .to(0.12, { scale: baseScale * 1.12 })
            .to(0.08, { scale: baseScale * 0.96 })
            .to(0.1, { scale: baseScale * 1.04 })
            .to(0.1, { scale: baseScale })
            .call(() => {
                this.isSpinning = false;
                const rewardData = this.rewardData;
                this.rewardData = undefined;
                this.closeSelf();
                if (rewardData) {
                    this.emitUI(UIControllerName.UIController_UICakeReward, rewardData);
                }
            })
            .start();
    }

    private resetRewardHighlights(): void {
        this.rewardNodes.forEach((node, index) => {
            node.opacity = 255;
            node.getChildByName('2').active = true;
            node.getChildByName('3').active = false;
            node.scale = this.rewardBaseScales[index] || node.scale;
        });
    }

    private setAdButtonEnabled(enabled: boolean): void {
        const button = this.getChildByUrl('bg/adBtn').getComponent(cc.Button);
        button.interactable = enabled;
    }

    protected onDestroy(): void {
        cc.Tween.stopAllByTarget(this.node);
        this.rewardNodes.forEach(node => cc.Tween.stopAllByTarget(node));
        super.onDestroy();
    }
}
