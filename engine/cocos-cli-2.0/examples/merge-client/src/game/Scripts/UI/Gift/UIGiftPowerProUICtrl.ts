import UIPop from '../../../FrameWork/ui/UIPop';
import { ArtPath } from '../../Config/ArtPath';
import { ServiceName, ItemCate, Items, ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type { GiftRealDataModel } from '../../DataModel/GiftDataModel';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import MathUtil from '../../../FrameWork/Utils/mathUtil';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UIUtil from '../Util/UIUtil';
import * as Protocol from '../../ServerProxy/Protocol';
import { type CommonRewardFlyItemData } from '../../Config/types';
import type { Item, TBGiftInfinite } from '../../Config/JsonTypes';
import GiftSound from './GiftSound';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';

const COOLDOWN = 0.5;
const REWARD_SHIFT_DURATION = 0.24;
const REWARD_LOCK_SHAKE_DURATION = 0.03;
const REWARD_LOCK_SHAKE_DISTANCE = 5;
const REWARD_LOCK_SHAKE_COUNT = 3;
const GIFT_POWER_PRO_MILESTONE_ITEM_ID = 50005;

interface GiftPowerProDisplaySlot {
    rewards: Item[];
    unlocked: boolean;
    action: 'buy' | 'free';
    price?: Item;
}

interface AppendGiftExtraRewardSlotsData {
    slots: GiftPowerProDisplaySlot[];
    gift: TBGiftInfinite;
    startIndex: number;
    unlocked: boolean;
}

interface GiftPowerProDisplayData {
    slots: GiftPowerProDisplaySlot[];
    price?: Item;
}

interface RewardShiftItemData {
    node: cc.Node;
    targetSlot: cc.Node;
    playLockAnimation: boolean;
}

interface RewardShiftAnimationData {
    shiftItem: RewardShiftItemData;
    container: cc.Node;
    onLockFinished?: () => void;
}

interface AnimationInputLockState {
    node: cc.Node | null;
    siblingIndex: number;
}

interface GiftPowerProRequestContext {
    instanceId: string;
    configId: number;
}

interface GiftPowerProResponseEvent extends GiftPowerProRequestContext {
    response: Protocol.S2C_CostDiamond_Res | Protocol.S2C_GiftInfiniteClaim_Res;
}

export default class UIGiftPowerProUICtrl extends UIPop {
    public giftId = ActivityType.GiftGet1;
    private giftModel = DataManager.getInstance().getModel(ModelName.GiftRealData) as GiftRealDataModel;
    private rewardFlyItems: CommonRewardFlyItemData[] = [];
    private rewardFlyPending = false;
    private rewardShiftPlaying = false;
    private pendingAction: ({ kind: 'buy' | 'free' } & GiftPowerProRequestContext) | null = null;
    private pendingConfirmation: GiftPowerProRequestContext | null = null;
    private awaitBtnTime = 0;
    private readonly animationInputLock: AnimationInputLockState = {
        node: null,
        siblingIndex: -1,
    };

    onLoad(): void {
        super.onLoad();
        this.init(UIName.UIGiftPowerPro);
        GiftSound.playEnter();
        this.setAnimationInputLocked(false);
        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        const buyButtonPath = this.getChildByUrl('bg/buy') ? 'bg/buy' : 'bg/item/buy';
        if (this.getChildByUrl(buyButtonPath)) {
            this.AddButtonListener(buyButtonPath, this.buyBtnEvent, this);
        }
        this.addUIEventListener(UIEventName.UIGift_refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIGiftPowerPro_buySuccess, this.onBuySuccess, this);
        this.addUIEventListener(UIEventName.UIGiftPowerPro_buyFailed, this.onBuyFailed, this);
        this.addUIEventListener(UIEventName.UIShopUI_buy, this.onConfirmBuy, this);
        this.addUIEventListener(UIEventName.UIShopUI_buyCancel, this.onBuyCancel, this);
        this.addUIEventListener(UIEventName.UIGiftPowerPro_claimSuccess, this.onClaimSuccess, this);
        this.addUIEventListener(UIEventName.UIGiftPowerPro_claimFailed, this.onClaimFailed, this);
        this.addUIEventListener(UIEventName.UIGiftPowerPro_rewardFlyEnd, this.onRewardFlyEnd, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.schedule(this.refreshCountdown, 1, cc.macro.REPEAT_FOREVER, 0);
        this.initCommonTimeFx();
        this.playOpenAnimation();
        void this.initRewardEffects();
    }

    private playOpenAnimation(): void {
        const animationNode = this.getChildByUrl('bg/FX_wulb');
        const animation = animationNode?.getComponent(cc.Animation);
        if (!animation) {
            return;
        }
        animation.stop();
        animation.play('wjlbxx');
    }

    private async initRewardEffects(): Promise<void> {
        await this.registerPrefabs([ArtPath['FX_wujinlibao1'].path, ArtPath['FX_wujinlibao2'].path]);
        if (!cc.isValid(this.node, true)) {
            return;
        }
        this.refreshUI();
    }

    private getRewardEffectConfig(index: number): (typeof ArtPath)['FX_wujinlibao1'] {
        return index === 1 ? ArtPath['FX_wujinlibao1'] : ArtPath['FX_wujinlibao2'];
    }

    private attachRewardEffects(
        root: cc.Node,
        effectPrefab: cc.Prefab,
        effectConfig: (typeof ArtPath)['FX_wujinlibao1'],
    ): void {
        if (!cc.isValid(root, true) || !effectPrefab) {
            return;
        }
        if (root.name === 'FX_tongyongxzg') {
            const effectName = effectConfig.path.substring(effectConfig.path.lastIndexOf('/') + 1);
            if (root.children.some(child => child.name === effectName)) {
                return;
            }
            root.children.slice().forEach(child => {
                if (
                    child.name === 'FX_tongyongxzg' ||
                    child.name === 'FX_wujinlibao1' ||
                    child.name === 'FX_wujinlibao2'
                ) {
                    child.destroy();
                }
            });
            const effectNode = cc.instantiate(effectPrefab);
            effectNode.name = effectName;
            effectNode.active = false;
            effectNode.parent = root;
            effectNode.setPosition(0, 0);
            effectNode.active = true;
            const animation = effectNode.getComponent(cc.Animation);
            const clipName = effectConfig.clip;
            if (animation && clipName && animation.getAnimationState(clipName)) {
                animation.play(clipName);
            }
            return;
        }
        root.children.slice().forEach(child => this.attachRewardEffects(child, effectPrefab, effectConfig));
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/zk_ppdfj_04/common_icon_time'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 0.8);
        }
    }

    public initData(data?: { giftId?: number }): void {
        this.giftModel.refreshIfDirty();
        if (data?.giftId !== undefined) {
            this.giftId = data.giftId;
        }
        this.refreshUI();
    }

    private refreshUI(): void {
        this.refreshMilestoneCount();
        if (this.rewardShiftPlaying) {
            return;
        }

        const displayData = this.getDisplayData();
        if (!displayData) {
            this.refreshRewardSlots([]);
            this.refreshCountdown();
            return;
        }

        const template = this.getChildByUrl('bg/item');
        if (template) {
            template.active = false;
        }
        this.refreshRewardSlots(displayData.slots, displayData.price);
        this.refreshCountdown();
    }

    private refreshMilestoneCount(): void {
        const label = this.getChildByUrl('bg/wjlb_bg/num')?.getComponent(cc.Label);
        if (!label) {
            return;
        }

        label.string = '0';
        const state = this.giftModel.getGiftInfiniteState();
        const configId = Number(state?.['config_id'] || 0);
        let gift =
            configId > 0 ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(configId) : null;
        if (!state || !gift) {
            return;
        }

        const currentNodeType = state['node_type'];
        const currentFreeIndex =
            currentNodeType === Protocol.GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_FREE
                ? Math.max(0, Math.floor(Number(state['free_index'] || 0)))
                : 0;
        let isCurrentGift = true;
        let remainingCount = 0;
        let startFreeIndex = currentFreeIndex;
        const visitedGiftIds = new Set<number>();

        while (gift && !visitedGiftIds.has(gift.gift_id)) {
            visitedGiftIds.add(gift.gift_id);

            const hasPendingPayNode = isCurrentGift
                ? currentNodeType === Protocol.GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_PAY
                : gift.price.length > 0;
            if (hasPendingPayNode) {
                remainingCount++;
                if (gift.reward.some(reward => reward.id === GIFT_POWER_PRO_MILESTONE_ITEM_ID)) {
                    label.string = `${remainingCount}`;
                    return;
                }
            }

            for (let index = startFreeIndex; index < gift.extra_reward.length; index++) {
                remainingCount++;
                if (gift.extra_reward[index].id === GIFT_POWER_PRO_MILESTONE_ITEM_ID) {
                    label.string = `${remainingCount}`;
                    return;
                }
            }

            gift = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteByGiftId(gift.gift_id + 1);
            isCurrentGift = false;
            startFreeIndex = 0;
        }
    }

    private getDisplayData(): GiftPowerProDisplayData | null {
        const state = this.giftModel.getGiftInfiniteState();
        const configId = Number(state?.['config_id'] || 0);
        const gift =
            configId > 0 ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(configId) : null;
        if (!state || !gift) {
            return null;
        }

        const isFreeNode = state['node_type'] === Protocol.GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_FREE;
        return {
            slots: this.getDisplaySlots(state, gift, isFreeNode),
            price: gift.price[0],
        };
    }

    private getDisplaySlots(
        state: Protocol.GiftInfiniteState,
        gift: TBGiftInfinite,
        isFreeNode: boolean,
    ): GiftPowerProDisplaySlot[] {
        const slots: GiftPowerProDisplaySlot[] = [];
        let currentGiftId = gift.gift_id;
        const currentStartIndex = Math.max(0, Number(state['free_index'] || 0));

        if (!isFreeNode) {
            this.appendGiftRewardSlot(slots, gift, true);
            this.appendGiftExtraRewardSlots({ slots, gift, startIndex: 0, unlocked: false });
            currentGiftId = gift.gift_id + 1;
        } else {
            this.appendGiftExtraRewardSlots({ slots, gift, startIndex: currentStartIndex, unlocked: true });
            currentGiftId = gift.gift_id + 1;
        }

        while (slots.length < 6) {
            const nextGift = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteByGiftId(
                currentGiftId,
            );
            if (!nextGift) {
                const previousLength = slots.length;
                this.appendGiftRewardSlot(slots, gift, false);
                this.appendGiftExtraRewardSlots({ slots, gift, startIndex: 0, unlocked: false });
                if (slots.length === previousLength) {
                    break;
                }
            }
            if (!nextGift) {
                continue;
            }

            this.appendGiftRewardSlot(slots, nextGift, false);
            this.appendGiftExtraRewardSlots({ slots, gift: nextGift, startIndex: 0, unlocked: false });
            currentGiftId = nextGift.gift_id + 1;
        }

        return slots;
    }

    private appendGiftRewardSlot(slots: GiftPowerProDisplaySlot[], gift: TBGiftInfinite, unlocked: boolean): boolean {
        if (slots.length >= 6 || gift.reward.length <= 0) {
            return false;
        }
        slots.push({
            rewards: gift.reward.slice(0, 2),
            unlocked,
            action: gift.price.length > 0 ? 'buy' : 'free',
            price: gift.price[0],
        });
        return true;
    }

    private appendGiftExtraRewardSlots(data: AppendGiftExtraRewardSlotsData): void {
        const { slots, gift, startIndex, unlocked } = data;
        for (let index = startIndex; index < gift.extra_reward.length && slots.length < 6; index++) {
            slots.push({
                rewards: [gift.extra_reward[index]],
                unlocked: unlocked && slots.length === 0,
                action: 'free',
            });
        }
    }

    private refreshRewardSlots(slots: GiftPowerProDisplaySlot[], price?: Item): void {
        for (let index = 1; index <= 6; index++) {
            const slot = this.getRewardSlot(index);
            if (!slot) {
                continue;
            }

            const displaySlot = slots[index - 1];
            const rewardItem = this.getOrCreateRewardItem(slot);
            slot.active = !!displaySlot;
            slot.opacity = 255;
            if (!rewardItem) {
                continue;
            }
            rewardItem.active = !!displaySlot;
            rewardItem.opacity = displaySlot?.unlocked ? 255 : 160;
            if (!displaySlot) {
                continue;
            }

            const effectConfig = this.getRewardEffectConfig(index);
            const effectPrefab = this.getPrefab(effectConfig.path);
            if (effectPrefab) {
                this.attachRewardEffects(rewardItem, effectPrefab, effectConfig);
            }
            this.refreshRewardSlotBackground(rewardItem, index);
            this.refreshRewardItemLayout(rewardItem, displaySlot.rewards, !displaySlot.unlocked);
            this.refreshRewardAction(rewardItem, displaySlot, price);
        }
    }

    private refreshRewardItemLayout(itemRoot: cc.Node, rewards: Item[], locked: boolean): void {
        const singleRoot = itemRoot.getChildByName('1');
        const doubleRoot = itemRoot.getChildByName('2');
        const showSingle = rewards.length === 1;
        const showDouble = rewards.length === 2;
        if (singleRoot) {
            singleRoot.active = showSingle;
            const itemNode = singleRoot.getChildByName('item');
            if (showSingle && itemNode) {
                this.refreshRewardItem(itemNode, rewards[0], locked);
            }
        }
        if (doubleRoot) {
            doubleRoot.active = showDouble;
            if (showDouble) {
                doubleRoot.children
                    .filter(child => child.name === 'item')
                    .forEach((itemNode, index) => {
                        if (rewards[index]) {
                            this.refreshRewardItem(itemNode, rewards[index], locked);
                        }
                    });
            }
        }
    }

    private refreshRewardAction(itemRoot: cc.Node, displaySlot: GiftPowerProDisplaySlot, fallbackPrice?: Item): void {
        const action = displaySlot.action;
        const freeNode = itemRoot.getChildByName('free');
        const buyNode = itemRoot.getChildByName('buy');
        if (freeNode) {
            freeNode.active = action === 'free';
            this.refreshActionLock(freeNode, !displaySlot.unlocked);
            if (action === 'free' && displaySlot.unlocked) {
                freeNode.off('click', this.freeBtnEvent, this);
                freeNode.on('click', this.freeBtnEvent, this);
            } else {
                freeNode.off('click', this.freeBtnEvent, this);
            }
        }
        if (buyNode) {
            buyNode.active = action === 'buy';
            this.refreshActionLock(buyNode, !displaySlot.unlocked);
        }
        if (action !== 'buy' || !buyNode) {
            return;
        }

        const priceLabel = buyNode.getChildByName('num')?.getComponent(cc.Label);
        const price = displaySlot.price || fallbackPrice;
        if (priceLabel && price) {
            priceLabel.string = `${price.num}`;
        }
        if (!displaySlot.unlocked) {
            return;
        }
        const button = buyNode.getComponent(cc.Button);
        if (button) {
            button.enabled = true;
        }
        buyNode.off('click', this.buyBtnEvent, this);
        buyNode.on('click', this.buyBtnEvent, this);
    }

    private refreshActionLock(actionNode: cc.Node, locked: boolean): void {
        const lockNode = actionNode.getChildByName('lock');
        if (lockNode) {
            lockNode.active = locked;
        }
        const button = actionNode.getComponent(cc.Button);
        if (button) {
            button.interactable = !locked;
            button.enabled = true;
            if (locked) {
                actionNode.off('click', this.buyBtnEvent, this);
            }
        }
    }

    private refreshRewardSlotBackground(itemRoot: cc.Node, index: number): void {
        const baseNormal = itemRoot.getChildByName('wjlb_01');
        const baseLocked = itemRoot.getChildByName('wjlb_02');
        const firstHighlight = itemRoot.getChildByName('wjlb_03');
        if (baseNormal) {
            baseNormal.active = index === 1;
        }
        if (baseLocked) {
            baseLocked.active = index !== 1;
        }
        if (firstHighlight) {
            firstHighlight.active = index === 1;
        }
    }

    private getRewardSlot(index: number): cc.Node | null {
        return this.getChildByUrl(`bg/${index}`) || this.getChildByUrl(`bg/pos${index}`);
    }

    private refreshRewardItem(itemNode: cc.Node, reward: Item, locked: boolean): void {
        const spriteNode = itemNode.getChildByName('10001') || itemNode.getChildByName('sp');
        const sprite = spriteNode?.getComponent(cc.Sprite);
        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
            `${reward.id}`,
        );
        if (sprite && spriteFrame) {
            sprite.spriteFrame = spriteFrame;
        }

        const rewardNum = itemNode.getChildByName('num')?.getComponent(cc.Label);
        if (rewardNum) {
            rewardNum.string = `${reward.num}`;
        }

        const detailsButton = itemNode.getChildByName('common_details');
        if (!detailsButton) {
            return;
        }
        const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(reward.id);
        detailsButton.active =
            !locked &&
            !!itemData &&
            itemData.cate !== ItemCate.Prop &&
            itemData.cate !== ItemCate.Card &&
            itemData.cate !== ItemCate.SynthesisProp;
        const button = detailsButton.getComponent(cc.Button);
        if (button) {
            button.interactable = !locked && detailsButton.active;
        }
        if (detailsButton.active) {
            const detailButton = button || detailsButton.addComponent(cc.Button);
            detailButton.transition = cc.Button.Transition.NONE;
            detailsButton.off('click');
            detailsButton.on('click', () => this.playItemInfo(reward.id), this);
        } else {
            detailsButton.off('click');
        }
    }

    private getOrCreateRewardItem(slot: cc.Node): cc.Node | null {
        const existingItem = slot.getChildByName('rewardItem');
        if (existingItem) {
            return existingItem;
        }

        const template = this.getChildByUrl('bg/item');
        if (!template) {
            return null;
        }

        const rewardItem = cc.instantiate(template);
        rewardItem.name = 'rewardItem';
        rewardItem.parent = slot;
        rewardItem.setPosition(0, 0);
        rewardItem.active = true;
        const slotSprite = slot.getComponent(cc.Sprite);
        if (slotSprite) {
            slotSprite.enabled = false;
        }
        return rewardItem;
    }

    private refreshCountdown(): void {
        const state = this.giftModel.getGiftInfiniteState();
        const giftState = state?.['instance_id'] ? this.giftModel.getGiftByInstanceId(state['instance_id']) : null;
        const endTime = Number(state?.['end_time'] || giftState?.['expire_time'] || 0);
        const refreshTime = Math.max(0, Math.ceil(endTime - PlayerManager.getInstance().getCurrentServerTime()));
        const timeNode = this.getChildByUrl('bg/zk_ppdfj_04/time');
        if (!timeNode) {
            return;
        }
        timeNode.parent.active = refreshTime > 0;
        const label = timeNode.getComponent(cc.Label);
        if (label) {
            label.string = refreshTime > 0 ? MathUtil.formatCountdown(refreshTime) : '';
        }
    }

    OnKeyCodeBackPop(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    private playItemInfo(id: number): void {
        if (!this.tryCooldown()) {
            return;
        }
        UIUtil.playItemInfo(id);
    }

    private tryCooldown(): boolean {
        if (this.awaitBtnTime > 0) {
            //this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return false;
        }
        this.awaitBtnTime = COOLDOWN;
        return true;
    }

    private buyBtnEvent(): void {
        if (this.isBusy()) {
            return;
        }
        const state = this.giftModel.getGiftInfiniteState();
        const instanceId = state?.['instance_id'];
        const configId = Number(state?.['config_id'] || 0);
        const gift =
            configId > 0 ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(configId) : null;
        const price = gift?.price?.[0];
        if (!instanceId) {
            return;
        }
        GiftSound.playTap();
        if (price && Number(price.id) === Items.Diamond) {
            this.pendingConfirmation = { instanceId, configId };
            this.showBuyConfirm(configId, price.num, gift.name);
            return;
        }
        this.buyGift(state);
    }

    private showBuyConfirm(configId: number, price: number, giftName: string): void {
        this.emitUI(UIControllerName.UIController_UICommonBuyTip, {
            type: 2,
            gift_id: configId,
            shop_id: 0,
            texts: ['', `${price}`, giftName, `${PlayerManager.getInstance().HLDDZ_user.diamondCount}`],
            callBack: UIEventName.UIShopUI_buy,
        });
    }

    private onConfirmBuy(configId?: number): void {
        if (this.pendingAction || this.rewardFlyPending || this.rewardShiftPlaying) {
            return;
        }
        const state = this.giftModel.getGiftInfiniteState();
        const confirmation = this.pendingConfirmation;
        if (!confirmation) return;
        if (
            confirmation.configId !== Number(configId || 0) ||
            confirmation.instanceId !== state?.['instance_id'] ||
            state?.['node_type'] !== Protocol.GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_PAY ||
            Number(state?.['config_id'] || 0) !== Number(configId || 0)
        ) {
            this.pendingConfirmation = null;
            return;
        }
        this.pendingConfirmation = null;
        const gift = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(Number(configId || 0));
        const price = gift?.price?.[0];
        if (
            price &&
            Number(price.id) === Items.Diamond &&
            PlayerManager.getInstance().HLDDZ_user.diamondCount < price.num
        ) {
            if (PlayerManager.getInstance().canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
            } else {
                this.emitUI(UIControllerName.UIController_UIDiamondBuy, price.num);
            }
            return;
        }
        this.buyGift(state);
    }

    private buyGift(state: Protocol.GiftInfiniteState | null): void {
        const instanceId = state?.['instance_id'];
        const configId = Number(state?.['config_id'] || 0);
        if (
            !instanceId ||
            configId <= 0 ||
            state?.['node_type'] !== Protocol.GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_PAY ||
            this.isBusy()
        ) {
            return;
        }
        this.beginRequest('buy', { instanceId, configId });
        this.captureRewardFlyItems();
        this.giftModel.netGiftBuy({ instanceId, uniqueId: `${Date.now()}`, configId, type: 3 });
    }

    private freeBtnEvent(): void {
        if (this.isBusy()) {
            return;
        }
        const state = this.giftModel.getGiftInfiniteState();
        if (
            state?.['node_type'] === Protocol.GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_FREE &&
            state['instance_id'] &&
            state['config_id']
        ) {
            const request = { instanceId: state['instance_id'], configId: Number(state['config_id']) };
            this.beginRequest('free', request);
            GiftSound.playTap();
            this.captureRewardFlyItems();
            this.giftModel.netGiftInfiniteClaim();
        }
    }

    private onBuySuccess(event: GiftPowerProResponseEvent): void {
        if (!this.matchesPendingAction('buy', event)) {
            return;
        }
        this.pendingAction = null;
        const data = event.response as Protocol.S2C_CostDiamond_Res;
        GiftSound.playReward();
        this.showPurchaseRewardGain(data?.['show']);
        this.playRewardFly(data?.['show']);
    }

    private onClaimSuccess(event: GiftPowerProResponseEvent): void {
        if (!this.matchesPendingAction('free', event)) {
            return;
        }
        this.pendingAction = null;
        const data = event.response as Protocol.S2C_GiftInfiniteClaim_Res;
        GiftSound.playReward();
        this.playRewardFly(data?.['show']);
    }

    private onBuyFailed(request: GiftPowerProRequestContext): void {
        this.onRequestFailed('buy', request);
    }

    private onClaimFailed(request: GiftPowerProRequestContext): void {
        this.onRequestFailed('free', request);
    }

    private onBuyCancel(payload: { id: number }): void {
        if (payload?.id === this.pendingConfirmation?.configId) {
            this.pendingConfirmation = null;
        }
    }

    private onRequestFailed(kind: 'buy' | 'free', request: GiftPowerProRequestContext): void {
        if (!this.matchesPendingAction(kind, request)) {
            return;
        }
        this.pendingAction = null;
        this.rewardFlyItems = [];
        this.rewardFlyPending = false;
        this.setAnimationInputLocked(false);
        this.refreshUI();
    }

    private beginRequest(kind: 'buy' | 'free', request: GiftPowerProRequestContext): void {
        this.pendingAction = { kind, ...request };
        this.setAnimationInputLocked(true);
    }

    private isBusy(): boolean {
        return !!this.pendingConfirmation || !!this.pendingAction || this.rewardFlyPending || this.rewardShiftPlaying;
    }

    private matchesPendingAction(kind: 'buy' | 'free', request: GiftPowerProRequestContext): boolean {
        return this.pendingAction?.kind === kind && this.matchesRequest(request);
    }

    private matchesRequest(request: GiftPowerProRequestContext): boolean {
        return (
            !!this.pendingAction &&
            this.pendingAction.instanceId === request.instanceId &&
            this.pendingAction.configId === request.configId
        );
    }

    private playRewardFly(rewards?: Protocol.RewardData[]): void {
        const flyItems = this.getRewardFlyItems(rewards);
        this.rewardFlyItems = [];
        if (!cc.isValid(this.node)) {
            return;
        }
        if (flyItems.length <= 0) {
            this.playRewardShiftAnimation();
            return;
        }

        this.setAnimationInputLocked(true);
        this.rewardFlyPending = true;
        this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
            'flyData': { items: flyItems },
            'isInGame': false,
            'callBack': UIEventName.UIGiftPowerPro_rewardFlyEnd,
            'skipGetRewardSound': true,
        });
    }

    private onRewardFlyEnd(): void {
        if (!this.rewardFlyPending) {
            return;
        }
        this.rewardFlyPending = false;
        this.playRewardShiftAnimation();
    }

    private playRewardShiftAnimation(): void {
        if (this.rewardShiftPlaying || !cc.isValid(this.node, true)) {
            return;
        }

        this.setAnimationInputLocked(true);
        const displayData = this.getDisplayData();
        const container = this.getChildByUrl('bg');
        if (!displayData || !container) {
            this.setAnimationInputLocked(false);
            this.refreshUI();
            return;
        }

        const shiftItems: RewardShiftItemData[] = [];
        for (let index = 2; index <= 6; index++) {
            const rewardItem = this.getRewardSlot(index)?.getChildByName('rewardItem');
            const targetSlot = this.getRewardSlot(index - 1);
            if (!rewardItem || !targetSlot || !rewardItem.active) {
                continue;
            }
            this.moveRewardItemToContainer(rewardItem, container);
            shiftItems.push({
                node: rewardItem,
                targetSlot,
                playLockAnimation: index === 2,
            });
        }

        const leavingItem = this.getRewardSlot(1)?.getChildByName('rewardItem');
        if (leavingItem && leavingItem.active) {
            this.moveRewardItemToContainer(leavingItem, container);
        }

        const incomingItem = displayData.slots[5]
            ? this.createIncomingRewardItem(displayData.slots[5], displayData.price, container)
            : null;
        if (incomingItem) {
            const targetSlot = this.getRewardSlot(6);
            if (targetSlot) {
                shiftItems.push({
                    node: incomingItem,
                    targetSlot,
                    playLockAnimation: false,
                });
            } else {
                incomingItem.destroy();
            }
        }

        const activeLeavingItem = leavingItem?.active ? leavingItem : null;
        const totalAnimations = shiftItems.length + (activeLeavingItem ? 1 : 0);
        if (totalAnimations <= 0) {
            this.setAnimationInputLocked(false);
            this.refreshUI();
            return;
        }

        GiftSound.playShift();
        this.rewardShiftPlaying = true;
        let completedAnimations = 0;
        let lockAnimationFinished = !shiftItems.some(shiftItem => shiftItem.playLockAnimation);
        const tryFinishAnimation = (): void => {
            if (!cc.isValid(this.node, true)) {
                return;
            }
            if (completedAnimations < totalAnimations || !lockAnimationFinished) {
                return;
            }
            this.rewardShiftPlaying = false;
            this.refreshUI();
            this.setAnimationInputLocked(false);
        };
        const finishAnimation = (): void => {
            completedAnimations++;
            tryFinishAnimation();
        };
        const finishLockAnimation = (): void => {
            lockAnimationFinished = true;
            tryFinishAnimation();
        };

        for (const shiftItem of shiftItems) {
            this.startRewardShiftItemAnimation(
                {
                    shiftItem,
                    container,
                    onLockFinished: shiftItem.playLockAnimation ? finishLockAnimation : undefined,
                },
                finishAnimation,
            );
        }
        if (activeLeavingItem) {
            this.startRewardLeavingAnimation(activeLeavingItem, finishAnimation);
        }
    }

    private setAnimationInputLocked(locked: boolean): void {
        const noPointNode = this.getChildByUrl('bg/noPoint');
        if (!noPointNode || !cc.isValid(noPointNode, true) || !noPointNode.parent) {
            return;
        }

        if (locked) {
            if (this.animationInputLock.node === noPointNode) {
                return;
            }
            this.animationInputLock.node = noPointNode;
            this.animationInputLock.siblingIndex = noPointNode.getSiblingIndex();
            noPointNode.active = true;
            noPointNode.setSiblingIndex(noPointNode.parent.childrenCount - 1);
            return;
        }

        if (this.animationInputLock.node !== noPointNode) {
            noPointNode.active = false;
            return;
        }
        noPointNode.active = false;
        noPointNode.setSiblingIndex(
            Math.min(this.animationInputLock.siblingIndex, Math.max(0, noPointNode.parent.childrenCount - 1)),
        );
        this.animationInputLock.node = null;
        this.animationInputLock.siblingIndex = -1;
    }

    private moveRewardItemToContainer(item: cc.Node, container: cc.Node): void {
        const worldPosition = item.convertToWorldSpaceAR(cc.v2(0, 0));
        item.parent = container;
        const localPosition = container.convertToNodeSpaceAR(worldPosition);
        item.setPosition(localPosition.x, localPosition.y);
    }

    private createIncomingRewardItem(
        displaySlot: GiftPowerProDisplaySlot,
        price: Item | undefined,
        container: cc.Node,
    ): cc.Node | null {
        const template = this.getChildByUrl('bg/item');
        if (!template) {
            return null;
        }

        const incomingItem = cc.instantiate(template);
        incomingItem.name = 'rewardShiftIncoming';
        incomingItem.active = true;
        this.refreshRewardSlotBackground(incomingItem, 6);
        this.refreshRewardItemLayout(incomingItem, displaySlot.rewards, !displaySlot.unlocked);
        this.refreshRewardAction(incomingItem, displaySlot, price);

        const effectConfig = this.getRewardEffectConfig(6);
        const effectPrefab = this.getPrefab(effectConfig.path);
        if (effectPrefab) {
            this.attachRewardEffects(incomingItem, effectPrefab, effectConfig);
        }

        const targetSlot = this.getRewardSlot(6);
        if (!targetSlot) {
            incomingItem.destroy();
            return null;
        }
        const targetWorldPosition = targetSlot.convertToWorldSpaceAR(cc.v2(0, 0));
        const horizontalOffset = Math.max(targetSlot.width, incomingItem.width) + 40;
        incomingItem.parent = container;
        const incomingWorldPosition = cc.v2(targetWorldPosition.x + horizontalOffset, targetWorldPosition.y);
        const incomingLocalPosition = container.convertToNodeSpaceAR(incomingWorldPosition);
        incomingItem.setPosition(incomingLocalPosition.x, incomingLocalPosition.y);
        return incomingItem;
    }

    private startRewardShiftItemAnimation(data: RewardShiftAnimationData, onFinished: () => void): void {
        const { node, targetSlot } = data.shiftItem;
        if (!cc.isValid(node, true) || !cc.isValid(targetSlot, true)) {
            data.onLockFinished?.();
            onFinished();
            return;
        }

        const targetWorldPosition = targetSlot.convertToWorldSpaceAR(cc.v2(0, 0));
        const targetLocalPosition = data.container.convertToNodeSpaceAR(targetWorldPosition);
        cc.tween(node)
            .to(
                REWARD_SHIFT_DURATION,
                { position: cc.v3(targetLocalPosition.x, targetLocalPosition.y, 0) },
                { easing: 'quadOut' },
            )
            .call(() => {
                if (cc.isValid(node, true) && cc.isValid(targetSlot, true)) {
                    node.parent = targetSlot;
                    node.name = 'rewardItem';
                    node.setPosition(0, 0);
                }
                if (data.shiftItem.playLockAnimation) {
                    this.playFirstRewardLockAnimation(node, data.onLockFinished);
                }
                onFinished();
            })
            .start();
    }

    private startRewardLeavingAnimation(node: cc.Node, onFinished: () => void): void {
        cc.tween(node)
            .to(REWARD_SHIFT_DURATION, { scaleX: 0.1, scaleY: 0.1, opacity: 0 }, { easing: 'quadIn' })
            .call(() => {
                if (cc.isValid(node, true)) {
                    node.destroy();
                }
                onFinished();
            })
            .start();
    }

    private showPurchaseRewardGain(rewards?: Protocol.RewardData[]): void {
        const firstItem = this.getRewardSlot(1)?.getChildByName('rewardItem');
        const template = this.getChildByUrl('bg/item/1/item');
        if (!firstItem || !template) {
            return;
        }

        const rewardItems = this.getRewardFlyItems(rewards).filter(
            reward => reward.id !== Items.Power && reward.id !== Items.Gem,
        );
        if (rewardItems.length <= 0) {
            return;
        }

        const offset = (rewardItems.length - 1) * 48;
        rewardItems.forEach((reward, index) => {
            const gainNode = cc.instantiate(template);
            gainNode.name = `rewardGain${index + 1}`;
            gainNode.parent = firstItem;
            gainNode.zIndex = 20;
            gainNode.opacity = 0;
            gainNode.setScale(0.7);
            gainNode.setPosition(index * 96 - offset, firstItem.height * 0.5 + 105);
            this.refreshRewardItem(gainNode, { id: reward.id, num: reward.num }, false);

            const detailsButton = gainNode.getChildByName('common_details');
            if (detailsButton) {
                detailsButton.active = false;
                detailsButton.off('click');
            }
            const rewardNum = gainNode.getChildByName('num')?.getComponent(cc.Label);
            if (rewardNum) {
                rewardNum.string = `+${reward.num}`;
                rewardNum.node.active = true;
            }

            cc.tween(gainNode).to(0.15, { scale: 1, opacity: 255 }, { easing: 'backOut' }).start();
        });
    }

    private playFirstRewardLockAnimation(item: cc.Node, onFinished?: () => void): void {
        if (!cc.isValid(item, true)) {
            onFinished?.();
            return;
        }
        const lockNodes = ['free', 'buy']
            .map(actionName => item.getChildByName(actionName)?.getChildByName('lock'))
            .filter((node): node is cc.Node => !!node && cc.isValid(node, true) && node.active);
        if (lockNodes.length <= 0) {
            onFinished?.();
            return;
        }

        let unlockSoundPlayed = false;
        let pendingCount = lockNodes.length;
        const lockFinished = (): void => {
            pendingCount--;
            if (pendingCount <= 0) {
                onFinished?.();
            }
        };
        lockNodes.forEach(lockNode => {
            const lockX = lockNode.x;
            const lockY = lockNode.y;
            cc.Tween.stopAllByTarget(lockNode);
            const shake = cc
                .tween()
                .to(REWARD_LOCK_SHAKE_DURATION, { x: lockX - REWARD_LOCK_SHAKE_DISTANCE })
                .to(REWARD_LOCK_SHAKE_DURATION * 2, { x: lockX + REWARD_LOCK_SHAKE_DISTANCE })
                .to(REWARD_LOCK_SHAKE_DURATION, { x: lockX });
            cc.tween(lockNode)
                .repeat(REWARD_LOCK_SHAKE_COUNT, shake)
                .call(() => {
                    if (!unlockSoundPlayed) {
                        unlockSoundPlayed = true;
                        GiftSound.playUnlock();
                    }
                })
                .to(0.18, { y: lockY - 90, opacity: 0 }, { easing: 'sineIn' })
                .call(lockFinished)
                .start();
        });
    }

    private captureRewardFlyItems(): void {
        const state = this.giftModel.getGiftInfiniteState();
        const configId = Number(state?.['config_id'] || 0);
        const gift =
            configId > 0 ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(configId) : null;
        const fallbackPos = this.node.convertToWorldSpaceAR(cc.v2(0, 0));
        const isFreeNode = state?.['node_type'] === Protocol.GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_FREE;
        const slots = state && gift ? this.getDisplaySlots(state, gift, isFreeNode) : [];
        this.rewardFlyItems = [];
        slots.forEach((displaySlot, slotIndex) => {
            displaySlot.rewards
                .filter(reward => reward.num > 0)
                .forEach((reward, rewardIndex) => {
                    const sourceNode = this.getRewardSourceNode(slotIndex, rewardIndex);
                    this.rewardFlyItems.push({
                        id: reward.id,
                        num: reward.num,
                        worldPos: sourceNode?.convertToWorldSpaceAR(cc.v2(0, 0)) || fallbackPos,
                    });
                });
        });
    }

    private getRewardSourceNode(slotIndex: number, rewardIndex: number): cc.Node | null {
        const rewardItem = this.getRewardSlot(slotIndex + 1)?.getChildByName('rewardItem');
        if (!rewardItem) {
            return null;
        }
        const itemRoot = rewardItem.getChildByName('1')?.active
            ? rewardItem.getChildByName('1')
            : rewardItem.getChildByName('2');
        const itemNode =
            itemRoot?.children.filter(child => child.name === 'item')[rewardIndex] ||
            itemRoot?.children.find(child => child.name === 'item');
        if (!itemNode) {
            return rewardItem;
        }
        return (
            itemNode.getChildByName('sp') ||
            itemNode.getChildByName('10001') ||
            itemNode.getChildByName('DD')?.getChildByName('sp') ||
            itemNode
        );
    }

    private getRewardFlyItems(rewards?: Protocol.RewardData[]): CommonRewardFlyItemData[] {
        if (!rewards || rewards.length <= 0) {
            return this.rewardFlyItems.slice();
        }

        const fallbackPos = this.node.convertToWorldSpaceAR(cc.v2(0, 0));
        const responseFlyItems = rewards
            .map((reward, index) => {
                const id = Number(reward['id']);
                return {
                    id: id > 0 ? id : Number(reward['gitemid'] || 0),
                    num: Number(reward['num'] || 0),
                    worldPos: this.rewardFlyItems[index]?.worldPos || fallbackPos,
                };
            })
            .filter(reward => reward.id > 0 && reward.num > 0);
        return responseFlyItems.length > 0 ? responseFlyItems : this.rewardFlyItems.slice();
    }

    protected onDestroy(): void {
        this.pendingConfirmation = null;
        this.pendingAction = null;
        this.rewardShiftPlaying = false;
        this.rewardFlyPending = false;
        this.setAnimationInputLocked(false);
        this.unschedule(this.refreshCountdown);
        super.onDestroy();
    }

    update(dt: number): void {
        this.awaitBtnTime = Math.max(0, this.awaitBtnTime - dt);
    }
}
