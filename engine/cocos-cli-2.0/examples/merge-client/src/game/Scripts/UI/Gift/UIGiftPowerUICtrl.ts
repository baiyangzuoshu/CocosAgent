import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { Items, ModelName, ServiceName, SoundID, TipText } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import NetConfig from '../../Config/NetConfig';
import { type CommonRewardFlyItemData } from '../../Config/types';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type { GiftRealDataModel } from '../../DataModel/GiftDataModel';
import type ShopDataModel from '../../DataModel/ShopDataModel';
import type LoginDataModel from '../../DataModel/LoginDataModel';
import type { TBGlobal } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import MathUtil from '../../../FrameWork/Utils/mathUtil';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import SDKAdapter from '../../SDKAdapter';
import ErrorMessage from '../../ErrorMessage';
import type { ItemInfo, ShopItem } from '../../Config/types';
import { type activityItemData } from '../../Config/types';
import * as Protocol from '../../ServerProxy/Protocol';
import UIPop from '../../../FrameWork/ui/UIPop';
import UIUtil from '../Util/UIUtil';

const GIFT_POWER_MILESTONE_ITEM_ID = 50005;

export default class UIGiftPowerUICtrl extends UIPop {
    ids: number[] = [];
    TbGlobal = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData() as TBGlobal;
    private selectedShopId = 0;
    private isBuySuccessAnimating = false;
    private itemBasePositions: cc.Vec2[] = [];
    adShopID = 10018;
    btnAwaitTime = 0;
    private enterAniNodes: cc.Node[] = [];
    private enterScaleMap = new Map<cc.Node, number>();

    onLoad() {
        super.onLoad();
        this.init(UIName.UIGiftPower);
        DataManager.getInstance().getModel<ShopDataModel>(ModelName.ShopData)?.refreshIfDirty();
        DataManager.getInstance().getModel<LoginDataModel>(ModelName.LoginData)?.refreshIfDirty();
        this.adaptScale();
        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/item/1/getBtn', this.getBtnEvent, this);
        this.AddButtonListener('bg/ad/shop_btn_free', this.adEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.UIGiftPowerUI_get, this.get, this);
        this.addUIEventListener(UIEventName.UIPowerBuyUI_buySuccess, this.buySuccess, this);
        this.addUIEventListener(UIEventName.UIGiftPowerUI_refreshList, this.refreshList, this);
        this.addUIEventListener(UIEventName.UIMain_refreshUI, this.refreshList, this);
        this.initCommonTimeFx();

        this.refreshList();
        this.refreshTime();
        this.scheduleOnce(() => this.playEnterAnimation(), 0);
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/wjtl_bg_01/wjtl_bg_02'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 1.2);
        }
    }

    private playEnterAnimation(): void {
        this.enterAniNodes = [];
        this.addEnterAniNode(this.getChildByUrl('bg/item/1'));
        this.addEnterAniNode(this.getChildByUrl('bg/item/2'));
        this.addEnterAniNode(this.getChildByUrl('bg/item/3'));
        this.addEnterAniNode(this.getChildByUrl('bg/ad'));
        for (let i = 0; i < this.enterAniNodes.length; i++) {
            const node = this.enterAniNodes[i];
            const scale = this.enterScaleMap.get(node) ?? 1;
            cc.tween(node)
                .delay(i * 0.06)
                .to(0.1, { scale: scale * 1.12 })
                .to(0.08, { scale })
                .start();
        }
    }

    private addEnterAniNode(node: cc.Node): void {
        if (!cc.isValid(node)) return;
        cc.Tween.stopAllByTarget(node);
        if (!this.enterScaleMap.has(node)) {
            this.enterScaleMap.set(node, node.scale);
        }
        node.scale = 0;
        this.enterAniNodes.push(node);
    }

    get(shopId?: number) {
        const id = shopId || this.selectedShopId;
        if (!id) return;

        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        shopModel.netShopBuy({ id, num: 1, is: false });
    }

    buySuccess() {
        const shopId = this.selectedShopId;
        this.selectedShopId = 0;
        if (!shopId || shopId !== this.ids[0]) {
            this.refreshList();
            return;
        }

        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        const shopData = shopModel.getShopDataById(shopId);
        const reward = shopData?.show_reward?.[0];
        if (!reward) {
            this.refreshList();
            return;
        }

        this.playBuySuccessAnim(reward.id, reward.num);
    }

    adEvent() {
        if (this.btnAwaitTime > 0) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const adNum = PlayerManager.getInstance().ad;
        const canAd = DataManager.getInstance().canAd;
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        const shopData = shopModel.getShopDataById(this.adShopID);
        if (adNum > NetConfig.getInstance().adMax || canAd === 0 || !shopData || shopData.count >= shopData.max) {
            this.emitUI(UIControllerName.UIController_UIPowerTip);
            return;
        }
        this.btnAwaitTime = 5;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            this.btnAwaitTime = 0;
            SDKAdapter.getInstance().HLDDZ_ResumeMusic();
            ErrorMessage.reportRewardedVideoAdResult(data, 'UIGiftPower.adEvent');
            if (1 === data) {
                DataManager.getInstance().queryViewableAdCount();

                const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
                this.selectedShopId = this.adShopID;
                shopModel.netShopBuy({ id: this.adShopID, num: 1, is: true });
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                } else {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '请重新登录斗地主！' });
                }
            }
        });
    }

    getBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);

        const shopId = this.ids[0];
        if (!shopId) return;

        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        const shopData = shopModel.getShopDataById(shopId);
        if (!shopData) {
            console.error('not found ', shopId);
            return;
        }

        this.selectedShopId = shopId;

        const price = shopData.price[0];
        if (!price) {
            this.get(shopId);
            return;
        }

        const priceItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(price.id);
        const priceName = priceItem ? priceItem.name : '';
        if (!PlayerManager.getInstance().isEnoughItem(price.id, price.num)) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: `${priceName}不足!` });
            return;
        }

        const reward = shopData.show_reward[0];
        const items: ItemInfo[] = [];
        items.push({ id: price.id, num: price.num, gitemid: 0, guid: 0 });
        items.push({ id: reward.id, num: reward.num, gitemid: 0, guid: 0 });
        this.emitUI(UIControllerName.UIController_uiCommon1, { cb: UIEventName.UIGiftPowerUI_get, items });
    }
    protected start(): void {
        this.refreshList();
        this.refreshTime();
    }

    refreshList() {
        this.refreshMilestoneCount();
        if (this.isBuySuccessAnimating) {
            return;
        }

        this.clearTempFourthItem();
        this.resetItemSlotState();
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        this.ids = this.getGiftPowerShopIds(3);

        for (let i = 1; i < 4; i++) {
            const root = this.getChildByUrl(`bg/item/${i}`);
            const data = shopModel.getShopDataById(this.ids[i - 1]);
            this.refreshShopItemNode(root, data, i);
        }
        //
    }

    private playBuySuccessAnim(itemId: number, num: number): void {
        const firstItem = this.getChildByUrl('bg/item/1');
        const secondItem = this.getChildByUrl('bg/item/2');
        const thirdItem = this.getChildByUrl('bg/item/3');
        if (!firstItem || !cc.isValid(firstItem)) {
            this.refreshList();
            return;
        }

        this.cacheItemBasePositions();
        this.isBuySuccessAnimating = true;
        firstItem.parent.getComponent(cc.Layout).enabled = false;

        // 统一使用 UICommonRewardFly 播放奖励飞入动画
        const spNode = this.findChildByPath(firstItem, 'DD/sp');
        const worldPos = spNode
            ? spNode.convertToWorldSpaceAR(cc.v2(0, 0))
            : firstItem.convertToWorldSpaceAR(cc.v2(0, 0));
        const flyItems: CommonRewardFlyItemData[] = [
            {
                id: itemId,
                num,
                worldPos,
            },
        ];
        this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
            'flyData': { items: flyItems },
            'isInGame': false,
        });

        const stayTime = 0.5;
        const hideTime = 0.5;
        const moveTime = 0.5;
        const fourthItem = this.createFourthMoveItem();
        if (fourthItem && cc.isValid(fourthItem)) {
            cc.Tween.stopAllByTarget(fourthItem);
            fourthItem.active = true;
            cc.tween(fourthItem)
                .delay(stayTime)
                .to(
                    moveTime,
                    { x: this.itemBasePositions[3].x, y: this.itemBasePositions[3].y },
                    { easing: 'sineInOut' },
                )
                .start();
        }

        cc.Tween.stopAllByTarget(firstItem);
        cc.tween(firstItem)
            .delay(stayTime)
            .to(hideTime, { scaleX: 0.1, scaleY: 0.1 }, { easing: 'sineInOut' })
            .call(() => {
                if (cc.isValid(firstItem)) {
                    firstItem.active = false;
                }
            })
            .start();

        if (secondItem && cc.isValid(secondItem) && secondItem.active) {
            cc.Tween.stopAllByTarget(secondItem);
            cc.tween(secondItem)
                .delay(stayTime)
                .to(
                    moveTime,
                    { x: this.itemBasePositions[1].x, y: this.itemBasePositions[1].y },
                    { easing: 'sineInOut' },
                )
                .call(() => {
                    this.playItemUnlockAnim(secondItem, () => this.finishBuySuccessAnim());
                })
                .start();
        } else {
            this.scheduleOnce(() => this.finishBuySuccessAnim(), stayTime + hideTime + moveTime);
        }

        if (thirdItem && cc.isValid(thirdItem) && thirdItem.active) {
            cc.Tween.stopAllByTarget(thirdItem);
            cc.tween(thirdItem)
                .delay(stayTime)
                .to(
                    moveTime,
                    { x: this.itemBasePositions[2].x, y: this.itemBasePositions[2].y },
                    { easing: 'sineInOut' },
                )
                .start();
        }
    }

    private createFourthMoveItem(): cc.Node | null {
        const thirdItem = this.getChildByUrl('bg/item/3');
        const itemRoot = this.getChildByUrl('bg/item');
        if (!thirdItem || !itemRoot || !cc.isValid(thirdItem) || !cc.isValid(itemRoot)) {
            return null;
        }

        const ids = this.getGiftPowerShopIds(3);
        const fourthId = ids[2];
        if (!fourthId) {
            return null;
        }

        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        const data = shopModel.getShopDataById(fourthId);
        if (!data) {
            return null;
        }

        const node = cc.instantiate(thirdItem);
        node.name = '4';
        node.parent = itemRoot;
        node.active = false;
        node.opacity = 255;
        node.setScale(1);
        node.zIndex = thirdItem.zIndex;
        const startPos = this.getFourthItemStartPosition();
        node.setPosition(startPos);
        this.refreshShopItemNode(node, data, 4);
        const button = node.getChildByName('getBtn')?.getComponent(cc.Button);
        if (button) {
            button.interactable = false;
        }
        return node;
    }

    private playItemUnlockAnim(itemNode: cc.Node, onComplete?: () => void): void {
        const lockNodes = [
            this.findChildByPath(itemNode, 'getBtn/coin/lock'),
            this.findChildByPath(itemNode, 'getBtn/no/lock'),
        ].filter((node): node is cc.Node => !!node && cc.isValid(node) && node.active);

        if (lockNodes.length <= 0) {
            if (onComplete) {
                onComplete();
            }
            return;
        }

        let pendingCount = lockNodes.length;

        lockNodes.forEach(lockNode => {
            const lockX = lockNode.x;
            const lockY = lockNode.y;
            const lockOpacity = lockNode.opacity || 255;
            cc.Tween.stopAllByTarget(lockNode);
            cc.tween(lockNode)
                .to(0.04, { x: lockX - 6 })
                .to(0.08, { x: lockX + 6 })
                .to(0.04, { x: lockX })
                .to(0.04, { x: lockX - 6 })
                .to(0.08, { x: lockX + 6 })
                .to(0.04, { x: lockX })
                .to(0.24, { y: lockY - 90, opacity: 0 }, { easing: 'sineIn' })
                .call(() => {
                    if (!cc.isValid(lockNode)) {
                        pendingCount--;
                        if (pendingCount <= 0 && onComplete) {
                            onComplete();
                        }
                        return;
                    }
                    lockNode.active = false;
                    lockNode.opacity = lockOpacity;
                    lockNode.setPosition(lockX, lockY);
                    pendingCount--;
                    if (pendingCount <= 0 && onComplete) {
                        onComplete();
                    }
                })
                .start();
        });
    }

    private finishBuySuccessAnim(): void {
        this.isBuySuccessAnimating = false;
        this.refreshList();
        this.getChildByUrl('bg/item').getComponent(cc.Layout).enabled = true;
    }

    private clearTempFourthItem(): void {
        const itemRoot = this.getChildByUrl('bg/item');
        const fourthItem = itemRoot ? itemRoot.getChildByName('4') : null;
        if (fourthItem && cc.isValid(fourthItem)) {
            fourthItem.destroy();
        }
    }

    private getGiftPowerShopIds(maxCount: number): number[] {
        const ids: number[] = [];
        const globalData = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData() as TBGlobal;
        let curId = globalData.energy_activity;
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        let guard = 0;
        while (curId > 0 && guard++ < 100) {
            const item = shopModel.getShopDataById(curId);
            if (!item) break;
            if (item.max > 0 && item.count >= item.max) {
                if (item.next > 0 && item.next !== curId) {
                    curId = item.next;
                    continue;
                }
                break;
            } else {
                break;
            }
        }

        for (let i = 0; i < maxCount; i++) {
            if (curId <= 0) break;
            const item = shopModel.getShopDataById(curId);
            if (!item) break;

            ids.push(curId);
            if (item.next > 0 && item.next !== curId) {
                curId = item.next;
            } else {
                curId = item.shop_id || curId;
            }
        }

        return ids;
    }

    private refreshShopItemNode(root: cc.Node, data: ShopItem | null | undefined, index: number): void {
        if (!root || !cc.isValid(root)) {
            return;
        }

        if (!data) {
            root.active = false;
            return;
        }

        root.active = true;
        const coinNode = this.findChildByPath(root, 'getBtn/coin');
        const noNode = this.findChildByPath(root, 'getBtn/no');
        if (data.price.length > 0) {
            if (coinNode) coinNode.active = true;
            if (noNode) noNode.active = false;
            const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                `${data.price[0].id}`,
            );
            const priceSp = this.findChildByPath(root, 'getBtn/coin/sp');
            if (sf && priceSp) {
                priceSp.getComponent(cc.Sprite).spriteFrame = sf;
            }
            const priceNum = this.findChildByPath(root, 'getBtn/coin/num');
            if (priceNum) {
                priceNum.getComponent(cc.Label).string = `${data.price[0].num}`;
                priceNum.active = data.price[0].num > 1;
            }
        } else {
            if (coinNode) coinNode.active = false;
            if (noNode) noNode.active = true;
        }

        const coinLock = this.findChildByPath(root, 'getBtn/coin/lock');
        const noLock = this.findChildByPath(root, 'getBtn/no/lock');
        if (coinLock) coinLock.active = index > 1;
        if (noLock) noLock.active = index > 1;

        const reward = data.show_reward[0];
        if (reward) {
            const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                `${reward.id}`,
            );
            const rewardSp = this.findChildByPath(root, 'DD/sp');
            if (sf && rewardSp) {
                rewardSp.getComponent(cc.Sprite).spriteFrame = sf;
            }
            const rewardNum = this.findChildByPath(root, 'DD/num');
            if (rewardNum) {
                rewardNum.getComponent(cc.Label).string = `${reward.num}`;
                rewardNum.active = reward.num > 1;
            }
        }
    }

    private cacheItemBasePositions(): void {
        for (let i = 1; i < 4; i++) {
            const item = this.getChildByUrl(`bg/item/${i}`);
            if (item && cc.isValid(item) && !this.itemBasePositions[i]) {
                this.itemBasePositions[i] = item.getPosition();
            }
        }
    }

    private getFourthItemStartPosition(): cc.Vec2 {
        this.cacheItemBasePositions();
        const secondPos = this.itemBasePositions[2];
        const thirdPos = this.itemBasePositions[3];
        if (secondPos && thirdPos) {
            return cc.v2(thirdPos.x + (thirdPos.x - secondPos.x), thirdPos.y + (thirdPos.y - secondPos.y));
        }
        if (thirdPos) {
            return cc.v2(thirdPos.x, thirdPos.y - 120);
        }
        return cc.v2(0, -120);
    }

    private resetItemSlotState(): void {
        this.cacheItemBasePositions();
        for (let i = 1; i < 4; i++) {
            const item = this.getChildByUrl(`bg/item/${i}`);
            if (!item || !cc.isValid(item)) continue;

            cc.Tween.stopAllByTarget(item);
            item.opacity = 255;
            item.setScale(1);
            if (this.itemBasePositions[i]) {
                item.setPosition(this.itemBasePositions[i]);
            }
        }
    }

    private findChildByPath(root: cc.Node, path: string): cc.Node | null {
        let node: cc.Node | null = root;
        const names = path.split('/');
        for (const name of names) {
            if (!node || !cc.isValid(node)) {
                return null;
            }
            node = node.getChildByName(name);
        }
        return node;
    }

    protected refreshTime(): void {
        const activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
        const saleBubbleTime: activityItemData = activityModel.getActivityDataMap(
            ActivityType.GiftPower,
        ) as activityItemData;
        if (!saleBubbleTime) return;

        const diffTime = PlayerManager.getInstance().getDiffTime();
        const currentTime = Date.now() / 1000 + diffTime;
        const end_time = saleBubbleTime['end_time'];
        const time = end_time - currentTime;
        this.getChildByUrl('bg/wjtl_bg_01/time').getComponent(cc.Label).string = MathUtil.formatCountdown(time);
    }

    private refreshMilestoneCount(): void {
        const label = this.getChildByUrl('bg/wjtl_bg_01/num')?.getComponent(cc.Label);
        if (!label) {
            return;
        }

        label.string = '0';
        const globalData = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData() as TBGlobal;
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        let shopId = globalData.energy_activity;
        let remainingCount = 0;
        const visitedShopIds = new Set<number>();

        while (shopId > 0 && !visitedShopIds.has(shopId)) {
            visitedShopIds.add(shopId);
            const shop = shopModel.getShopDataById(shopId);
            if (!shop) {
                return;
            }

            const remainingPurchases = Math.max(0, shop.max - shop.count);
            if (remainingPurchases > 0 && shop.show_reward.some(reward => reward.id === GIFT_POWER_MILESTONE_ITEM_ID)) {
                label.string = `${remainingCount + 1}`;
                return;
            }

            remainingCount += remainingPurchases;
            if (shop.next <= 0 || shop.next === shopId) {
                return;
            }
            shopId = shop.next;
        }
    }

    protected onDestroy(): void {
        for (const node of this.enterAniNodes) {
            if (cc.isValid(node)) {
                cc.Tween.stopAllByTarget(node);
            }
        }
        this.enterScaleMap.clear();
        super.onDestroy();
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);

        const power = PlayerManager.getInstance().getItemNum(Items.Power);
        console.warn(
            'power < PlayerManager.getInstance().getPlayTime() ',
            power,
            PlayerManager.getInstance().getPlayTime(),
        );
        if (power < PlayerManager.getInstance().getPlayTime()) {
            //体力礼包出现时机为玩家体力不足（目前剩余体力数小于当前体力倍速），玩家点击体力数量，先弹出体力用紫水晶购买弹窗，如果玩家关闭弹窗，则拉起体力礼包。
            const giftModel = DataManager.getInstance().getModel(ModelName.GiftRealData) as GiftRealDataModel;
            giftModel.netGiftTrigger(Protocol.GiftTriggerScene.GIFT_TRIGGER_SCENE_ENERGY_PURCHASE_POPUP_CLOSED);
        }

        this.closeSelf();
    }

    update(dt: number) {
        this.btnAwaitTime -= dt;
    }
}
