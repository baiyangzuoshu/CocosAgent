import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { LayerZIndex, ModelName, SoundID, GiftType, Items, TipText } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { ArtPath } from '../../Config/ArtPath';
import { UIEventName, UIControllerName } from '../../Config/UIEventName';
import type SeasonDataModel from '../../DataModel/SeasonDataModel';
import type { default as ShopDataModel, DiamondBuyTarget } from '../../DataModel/ShopDataModel';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import NetConfig from '../../Config/NetConfig';
import type { CommonRewardFlyTarget, ShopBuyRequest } from '../../Config/types';
import UISeasonMainUICtrl from './UISeasonMainUICtrl';
import SeasonActionHelp from './SeasonActionHelp';

type SeasonVipPurchasePhase = 'idle' | 'confirming' | 'claiming' | 'refreshing' | 'presenting';

export default class UISeasonVipUICtrl extends UIPop {
    seasonModel = DataManager.getInstance().getModel(ModelName.SeasonData) as SeasonDataModel;
    needCount = 0;
    shopID = 0;
    buyVipType: 1 | 2 = 1;
    btnAwaitTime = 0;
    curVip = 0;
    private purchasePhase: SeasonVipPurchasePhase = 'idle';
    private pendingPurchaseId = 0;
    private pendingSeasonId = 0;
    private pendingRequestId = 0;
    private pendingRewards: { id: number; num: number }[] = [];
    private pendingPointBefore = 0;
    private successTouchNode: cc.Node | null = null;
    private vipBadgePresentationDeferred = false;
    private actionHelp!: SeasonActionHelp;
    onLoad() {
        super.onLoad();
        this.seasonModel.refreshIfDirty();
        this.actionHelp = this.getComponent(SeasonActionHelp) || this.addComponent(SeasonActionHelp);

        this.init(UIName.UISeasonVip);

        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/vip/vip', this.vipBuyBtnEvent, this);
        this.AddButtonListener('bg/svip/svip', this.svipBuyBtnEvent, this);
        this.AddButtonListener('bg/svip2/svip', this.svip2BuyBtnEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIShop_DiamondBuyFailed, this.onDiamondBuyFailed, this);
        this.addUIEventListener(UIEventName.UIShopUI_buy, this.buyGo, this);
        this.addUIEventListener(UIEventName.UIShopUI_buyCancel, this.onBuyCancel, this);
        this.addUIEventListener(UIEventName.UISeasonVip_SeasonInfoUpdated, this.onSeasonInfoUpdated, this);
        this.addUIEventListener(UIEventName.UISeasonVip_SeasonInfoFailed, this.onSeasonInfoFailed, this);
        this.addUIEventListener(UIEventName.UIShop_DiamondBuySuccess, this.onDiamondBuySuccess, this);
        this.curVip = this.seasonModel.getVip();
        this.refreshUI();
        void this.initVipBadgeFx();
    }

    private async initVipBadgeFx(): Promise<void> {
        await this.registerPrefabs([ArtPath['FX_tongyongguang'].path]);
        if (!cc.isValid(this.node)) return;

        const prefab = this.getPrefab(ArtPath['FX_tongyongguang'].path);
        for (const path of ['vip/guang', 'svip/guang']) {
            this.actionHelp.playPersistentFx({
                target: this.getChildByUrl(path),
                prefab,
                clip: ArtPath['FX_tongyongguang'].clip,
            });
        }
    }

    protected refreshUI(): void {
        this.getChildByUrl('bg/vip').active = this.seasonModel.getVip() === 0;
        this.getChildByUrl('bg/svip').active = this.seasonModel.getVip() === 0;
        this.getChildByUrl('bg/svip2').active = this.seasonModel.getVip() >= 1;
        if (this.curVip !== this.seasonModel.getVip()) {
            this.curVip = this.seasonModel.getVip();
            this.getChildByUrl('vip').active = this.seasonModel.getVip() === 1;
            this.getChildByUrl('svip').active = this.seasonModel.getVip() === 2;
        }

        const datas = NetConfig.getInstance().getGiftsByType(GiftType.Season);
        datas.sort((a, b) => {
            return a['id'] - b['id'];
        });

        this.getChildByUrl('bg/vip/txz_tk_04/num').getComponent(cc.Label).string = `x${datas[0]['reward'][0]['num']}`;
        this.getChildByUrl('bg/svip/New Node/1/num').getComponent(cc.Label).string = `x${datas[1]['reward'][0]['num']}`;
        this.getChildByUrl('bg/svip/New Node/3/num').getComponent(cc.Label).string = `x${datas[1]['reward'][1]['num']}`;
        this.getChildByUrl('bg/svip2/New Node/3/num').getComponent(cc.Label).string =
            `x${datas[1]['reward'][1]['num']}`;

        this.getChildByUrl('bg/vip/vip/num').getComponent(cc.Label).string = `${datas[0]['price'][0]['num']}`;
        this.getChildByUrl('bg/svip/svip/num').getComponent(cc.Label).string = `${datas[1]['price'][0]['num']}`;
        this.getChildByUrl('bg/svip2/svip/num').getComponent(cc.Label).string = `${datas[2]['price'][0]['num']}`;
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    svipBuyBtnEvent() {
        if (this.purchasePhase !== 'idle') return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const datas = NetConfig.getInstance().getGiftsByType(GiftType.Season);
        datas.sort((a, b) => {
            return a['id'] - b['id'];
        });
        const d = datas[1];
        if (!d) {
            return;
        }
        this.needCount = d?.['price'][0]['num'];
        this.shopID = d['id'];
        this.buyVipType = 2;
        this.buyEvent(d['name']);
    }

    svip2BuyBtnEvent() {
        if (this.purchasePhase !== 'idle') return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const datas = NetConfig.getInstance().getGiftsByType(GiftType.Season);
        datas.sort((a, b) => {
            return a['id'] - b['id'];
        });
        const d = datas[2];
        if (!d) {
            return;
        }
        this.needCount = d?.['price'][0]['num'];
        this.shopID = d['id'];
        this.buyVipType = 2;
        this.buyEvent(d['name']);
    }

    vipBuyBtnEvent() {
        if (this.purchasePhase !== 'idle') return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const datas = NetConfig.getInstance().getGiftsByType(GiftType.Season);
        datas.sort((a, b) => {
            return a['id'] - b['id'];
        });

        const d = datas[0];
        if (!d) {
            return;
        }
        this.needCount = d?.['price'][0]['num'];
        this.shopID = d['id'];
        this.buyVipType = 1;
        this.buyEvent(d['name']);
    }

    buyEvent(name: string) {
        if (!this.checkDiamondBalance()) return;

        this.pendingPurchaseId = this.shopID;
        this.pendingSeasonId = this.seasonModel.season ?? 0;
        this.pendingRewards = [];
        this.setVipBadgePresentationDeferred(true);
        this.purchasePhase = 'confirming';
        const data = {
            type: 2,
            gift_id: this.shopID,
            shop_id: 0,
            texts: ['', `${this.needCount}`, name, `${PlayerManager.getInstance().HLDDZ_user.diamondCount}`],
            callBack: UIEventName.UIShopUI_buy,
        };
        this.emitUI(UIControllerName.UIController_UICommonBuyTip, data);
    }

    private checkDiamondBalance(): boolean {
        if (PlayerManager.getInstance().HLDDZ_user.diamondCount >= this.needCount) return true;
        if (PlayerManager.getInstance().canBuyDiamond === 0) {
            this.emitUI(UIControllerName.UIController_UIDiamondTip);
        } else {
            this.emitUI(UIControllerName.UIController_UIDiamondBuy, this.needCount);
        }
        return false;
    }

    protected onDestroy(): void {
        this.resetPurchase();
        super.onDestroy();
    }

    buyGo(id: number): void {
        if (this.purchasePhase !== 'confirming' || id !== this.pendingPurchaseId || !cc.isValid(this.node)) return;
        const seasonId = this.pendingSeasonId;
        if (
            seasonId <= 0 ||
            seasonId !== this.seasonModel.season ||
            this.seasonModel.getStartRemainSeconds() > 0 ||
            this.seasonModel.getEndRemainSeconds() <= 0
        ) {
            this.resetPurchase();
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.activityEnd });
            return;
        }
        if (!this.checkDiamondBalance()) {
            this.resetPurchase();
            return;
        }
        this.purchasePhase = 'claiming';
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        shopModel.netDiamondBuy(2, id, { showReward: false, seasonId });
    }

    private playVipFlyToMain(vipType: 1 | 2, onComplete: () => void): void {
        const isSvip = vipType === 2;
        const targetName = isSvip ? 'svip' : 'vip';
        const sourceNode = this.getChildByUrl(isSvip ? 'svip/txz_icon_hhtxz_l' : 'vip/txz_icon_viptxz_l');
        const maskNode = this.getChildByUrl(isSvip ? 'svip/mask' : 'vip/mask');
        const mainView = UIManager.Instance.GetUIView(UIName.UISeasonMain);
        const destNode = mainView
            ? mainView.getChildByName('bg')?.getChildByName('txz_title_02')?.getChildByName(targetName)
            : null;
        if (!sourceNode || !destNode || !cc.isValid(destNode)) {
            this.setVipBadgePresentationDeferred(false);
            onComplete();
            return;
        }

        const guangNode = this.getChildByUrl(`${targetName}/guang`);
        if (guangNode) {
            guangNode.active = false;
        }

        const clone = new cc.Node(`fly_season_${targetName}`);
        clone.parent = this.node.parent;
        clone.setPosition(this.node.parent.convertToNodeSpaceAR(sourceNode.convertToWorldSpaceAR(cc.v2(0, 0))));
        clone.zIndex = LayerZIndex.Max;
        const sprite = clone.addComponent(cc.Sprite);
        const sourceSprite = sourceNode.getComponent(cc.Sprite);
        if (sourceSprite && sourceSprite.spriteFrame) {
            sprite.spriteFrame = sourceSprite.spriteFrame;
        }
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        clone.setContentSize(sourceNode.getContentSize());
        sourceNode.active = false;

        const destPos = this.node.parent.convertToNodeSpaceAR(destNode.convertToWorldSpaceAR(cc.v2(0, 0)));
        const startPos = clone.getPosition();
        const midX = (startPos.x + destPos.x) * 0.5;
        const jumpTopY = Math.max(startPos.y, destPos.y) + 180;
        const controlPoint = cc.v2(midX, jumpTopY);
        cc.tween(clone)
            .delay(0.1)
            .call(() => {
                if (maskNode && cc.isValid(maskNode)) {
                    maskNode.active = false;
                }
            })
            .parallel(
                cc.tween().bezierTo(1, controlPoint, controlPoint, destPos),
                cc.tween().to(1, { scale: 0.6 }, { easing: 'quadIn' }),
            )
            .call(() => {
                clone.destroy();
                this.setVipBadgePresentationDeferred(false);
                onComplete();
            })
            .start();
    }

    private setVipBadgePresentationDeferred(deferred: boolean): void {
        this.vipBadgePresentationDeferred = deferred;
        const mainView = UIManager.Instance.GetUIView(UIName.UISeasonMain);
        const mainCtrl = mainView ? mainView.getComponent(UISeasonMainUICtrl) : null;
        mainCtrl?.setVipBadgePresentationDeferred(deferred);
    }

    private matchesPurchase(target: DiamondBuyTarget): boolean {
        return (
            this.purchasePhase === 'claiming' &&
            target?.id === this.pendingPurchaseId &&
            target.seasonId === this.pendingSeasonId
        );
    }

    private onDiamondBuySuccess(payload: DiamondBuyTarget & { data: ShopBuyRequest }): void {
        if (!this.matchesPurchase(payload)) return;
        this.pendingRewards = (payload.data['show'] || []).map(item => ({ id: item['id'], num: item['num'] }));
        this.pendingPointBefore = this.seasonModel.getPoint();
        this.beginSeasonInfoRefresh();
    }

    private onDiamondBuyFailed(payload: DiamondBuyTarget): void {
        if (this.matchesPurchase(payload)) this.resetPurchase();
    }

    private beginSeasonInfoRefresh(): void {
        this.purchasePhase = 'refreshing';
        this.pendingRequestId = this.seasonModel.netSeasonpassinfo();
    }

    private onSeasonInfoUpdated(payload: { requestId: number }): void {
        if (!payload || payload.requestId < this.pendingRequestId || this.purchasePhase !== 'refreshing') {
            return;
        }
        this.purchasePhase = 'presenting';
        this.showGiftBuySuccess(this.pendingRewards);
    }

    private onSeasonInfoFailed(payload: { requestId: number }): void {
        if (!payload || payload.requestId < this.pendingRequestId || this.purchasePhase !== 'refreshing') return;
        this.resetPurchase();
    }

    private onBuyCancel(payload: { id: number }): void {
        if (!payload || payload.id !== this.pendingPurchaseId || this.purchasePhase !== 'confirming') return;
        this.resetPurchase();
    }

    private resetPurchase(): void {
        if (this.successTouchNode && cc.isValid(this.successTouchNode, true)) {
            this.successTouchNode.off(cc.Node.EventType.TOUCH_END, this.onGiftBuySuccessContinue, this, true);
        }
        this.successTouchNode = null;
        if (this.vipBadgePresentationDeferred) {
            this.setVipBadgePresentationDeferred(false);
        }
        this.purchasePhase = 'idle';
        this.pendingPurchaseId = 0;
        this.pendingSeasonId = 0;
        this.pendingRequestId = 0;
        this.pendingRewards = [];
        this.pendingPointBefore = 0;
    }

    private showGiftBuySuccess(rewards: { id: number; num: number }[]): void {
        if (!cc.isValid(this.node) || this.successTouchNode) return;

        this.getChildByUrl('bg').active = false;
        const overlayName = this.buyVipType === 1 ? 'vip' : 'svip';
        const overlay = this.getChildByUrl(overlayName);
        overlay.active = true;
        this.getChildByUrl(`${overlayName}/New Node`).active = true;
        if (this.node.activeInHierarchy) SoundManager.Instance.PlaySound(SoundID.shopBuy);

        const pointReward = rewards
            .filter(item => item.id === Items.SeasonPoint)
            .reduce((num, item) => num + item.num, 0);
        const mainView = UIManager.Instance.GetUIView(UIName.UISeasonMain);
        const mainCtrl = mainView ? mainView.getComponent(UISeasonMainUICtrl) : null;
        if (pointReward > 0 && mainCtrl) {
            mainCtrl.refreshPointProgress(this.pendingPointBefore);
        }

        overlay.on(cc.Node.EventType.TOUCH_END, this.onGiftBuySuccessContinue, this, true);
        this.successTouchNode = overlay;
    }

    private onGiftBuySuccessContinue(): void {
        if (this.purchasePhase !== 'presenting' || !this.successTouchNode) return;

        const overlayName = this.buyVipType === 1 ? 'vip' : 'svip';
        this.successTouchNode.off(cc.Node.EventType.TOUCH_END, this.onGiftBuySuccessContinue, this, true);
        this.successTouchNode = null;
        this.getChildByUrl(`${overlayName}/New Node`).active = false;

        const rewards = this.pendingRewards.slice();
        const hasSeasonPoint = rewards.some(item => item.id === Items.SeasonPoint && item.num > 0);
        this.playVipFlyToMain(this.buyVipType, () => {
            if (rewards.length === 0) {
                this.closeSelf();
                return;
            }

            this.closeSelf(UIControllerName.UIController_UICommonReward, {
                rewards,
                title: '收集奖励',
                callback: hasSeasonPoint ? UIEventName.UISeasonMain_FlyRewardComplete : undefined,
                flyTargets: hasSeasonPoint ? this.getSeasonPointFlyTargets() : [],
            });
        });
    }

    private getSeasonPointFlyTargets(): CommonRewardFlyTarget[] {
        const mainView = UIManager.Instance.GetUIView(UIName.UISeasonMain);
        const pointNode = mainView?.getComponent(UISeasonMainUICtrl)?.preparePointFly(this.pendingPointBefore);
        return pointNode && cc.isValid(pointNode) ? [{ itemId: Items.SeasonPoint, destNodes: [pointNode] }] : [];
    }
}
