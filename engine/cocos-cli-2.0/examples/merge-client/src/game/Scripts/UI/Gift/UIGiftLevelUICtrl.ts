import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, ItemCate, Items, ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import NetConfig from '../../Config/NetConfig';
import type { GiftRealDataModel } from '../../DataModel/GiftDataModel';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import MathUtil from '../../../FrameWork/Utils/mathUtil';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UIUtil from '../Util/UIUtil';
import type * as Protocol from '../../ServerProxy/Protocol';
import { type CommonRewardFlyItemData } from '../../Config/types';
import GiftSound from './GiftSound';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';

const COOLDOWN = 0.5;

export default class UIGiftLevelUICtrl extends UIPop {
    private giftId = ActivityType.GiftLevel;
    private giftModel = DataManager.getInstance().getModel(ModelName.GiftRealData) as GiftRealDataModel;
    private rewardFlyItems: CommonRewardFlyItemData[] = [];
    private purchaseFlowActive = false;
    private awaitBtnTime = 0;

    onLoad(): void {
        super.onLoad();
        this.init(UIName.UIGiftLevel);
        GiftSound.playEnter();
        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/useBtn', this.buyBtnEvent, this);
        this.addUIEventListener(UIEventName.UIGift_refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIShopUI_buySuccess, this.onBuySuccess, this);
        this.addUIEventListener(UIEventName.UIShopUI_buy, this.onConfirmBuy, this);
        this.schedule(this.refreshCountdown, 1, cc.macro.REPEAT_FOREVER, 0);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.initCommonTimeFx();
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/ddp_time_bg01/common_icon_time'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 0.8);
        }
    }

    public initData(data?: { giftId?: number }): void {
        this.giftModel.refreshIfDirty();
        this.purchaseFlowActive = false;
        if (data?.giftId !== undefined) {
            this.giftId = data.giftId;
        }
        this.refreshUI();
    }

    private refreshUI(): void {
        if (this.purchaseFlowActive) {
            return;
        }
        const state = this.giftModel.getGiftByGiftId(this.giftId);
        const configId = Number(state?.['config_id'] || 0);
        const gift = configId > 0 ? NetConfig.getInstance().getGiftById(configId) : null;
        const template = this.getChildByUrl('bg/item');
        const content = this.getChildByUrl('bg/New ScrollView/view/content');
        const useButton = this.getChildByUrl('bg/useBtn');
        if (template) {
            template.active = false;
        }
        if (useButton) {
            useButton.active = !!state && !!gift;
        }
        if (!state || !gift || !template || !content) {
            for (const child of content?.children.slice() || []) {
                child.removeFromParent(false);
                child.destroy();
            }
            this.refreshCountdown();
            return;
        }
        for (const child of content.children.slice()) {
            child.removeFromParent(false);
            child.destroy();
        }
        for (const reward of gift['reward']) {
            const item = cc.instantiate(template);
            item.parent = content;
            item.active = true;
            const sprite = item.getChildByName('sp')?.getComponent(cc.Sprite);
            const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(
                ServiceName.SpriteAtlas,
            ).getItemSpriteFrameByName(`${reward['id']}`);
            if (sprite && spriteFrame) {
                sprite.spriteFrame = spriteFrame;
            }
            const detailsButton = item.getChildByName('common_details');
            if (detailsButton) {
                const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(reward['id']);
                detailsButton.active =
                    !!itemData &&
                    itemData.cate !== ItemCate.Prop &&
                    itemData.cate !== ItemCate.Card &&
                    itemData.cate !== ItemCate.SynthesisProp;
                if (detailsButton.active) {
                    const button = detailsButton.getComponent(cc.Button) || detailsButton.addComponent(cc.Button);
                    button.transition = cc.Button.Transition.NONE;
                    detailsButton.off('click');
                    detailsButton.on('click', () => this.playItemInfo(reward['id']), this);
                }
            }
            const num = item.getChildByName('num')?.getComponent(cc.Label);
            if (num) {
                num.string = `x${reward['num']}`;
                num.node.active = true;
            }
        }

        const price = gift['price'][0];
        const priceLabel = this.getChildByUrl('bg/useBtn/num')?.getComponent(cc.Label);
        if (priceLabel && price) {
            priceLabel.string = `${price['num']}`;
        }
        this.refreshCountdown();
    }

    private refreshCountdown(): void {
        const state = this.giftModel.getGiftByGiftId(this.giftId);
        const expireTime = Number(state?.['expire_time'] || 0);
        const timeNode = this.getChildByUrl('bg/ddp_time_bg01/time');
        if (!timeNode) {
            return;
        }
        timeNode.parent.active = expireTime > 0;
        const label = timeNode.getComponent(cc.Label);
        if (label) {
            label.string =
                expireTime > 0
                    ? MathUtil.formatCountdown(expireTime - PlayerManager.getInstance().getCurrentServerTime())
                    : '';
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
        const state = this.giftModel.getGiftByGiftId(this.giftId);
        const instanceId = state?.['instance_id'];
        const configId = Number(state?.['config_id'] || 0);
        const gift = configId > 0 ? NetConfig.getInstance().getGiftById(configId) : null;
        const price = gift?.['price']?.[0];
        if (!instanceId) {
            return;
        }
        GiftSound.playButton();
        if (price && Number(price['id']) === Items.Diamond) {
            this.showBuyConfirm(configId, price['num'], gift['name']);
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
        const state = this.giftModel.getGiftByGiftId(this.giftId);
        if (Number(state?.['config_id'] || 0) !== Number(configId || 0)) {
            return;
        }
        const gift = NetConfig.getInstance().getGiftById(Number(configId || 0));
        const price = gift?.['price']?.[0];
        if (
            price &&
            Number(price['id']) === Items.Diamond &&
            PlayerManager.getInstance().HLDDZ_user.diamondCount < price['num']
        ) {
            if (PlayerManager.getInstance().canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
            } else {
                this.emitUI(UIControllerName.UIController_UIDiamondBuy, price['num']);
            }
            return;
        }
        this.buyGift(state);
    }

    private buyGift(state: Protocol.GiftPackState | null): void {
        const instanceId = state?.['instance_id'];
        if (instanceId) {
            this.captureRewardFlyItems();
            this.purchaseFlowActive = true;
            this.giftModel.netGiftBuy({ instanceId });
        }
    }

    private async onBuySuccess(data?: Protocol.S2C_CostDiamond_Res): Promise<void> {
        const flyItems = this.getRewardFlyItems(data?.['show']);
        this.rewardFlyItems = [];
        this.giftModel.netGiftInfo();
        GiftSound.playPurchaseSuccess();
        await this.delay(0.5);
        if (!cc.isValid(this.node)) {
            return;
        }
        this.closeSelf();
        if (flyItems.length > 0) {
            this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
                'flyData': { items: flyItems },
                'isInGame': false,
                'skipGetRewardSound': true,
            });
        }
    }

    private captureRewardFlyItems(): void {
        const state = this.giftModel.getGiftByGiftId(this.giftId);
        const configId = Number(state?.['config_id'] || 0);
        const gift = configId > 0 ? NetConfig.getInstance().getGiftById(configId) : null;
        const content = this.getChildByUrl('bg/New ScrollView/view/content');
        const fallbackPos = this.node.convertToWorldSpaceAR(cc.v2(0, 0));
        this.rewardFlyItems = (gift?.['reward'] || [])
            .filter(reward => reward['num'] > 0)
            .map((reward, index) => {
                const itemNode = content?.children[index];
                const sourceNode = itemNode?.getChildByName('sp') || itemNode;
                return {
                    id: reward['id'],
                    num: reward['num'],
                    worldPos: sourceNode?.convertToWorldSpaceAR(cc.v2(0, 0)) || fallbackPos,
                };
            });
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
        this.unschedule(this.refreshCountdown);
        super.onDestroy();
    }

    update(dt: number): void {
        this.awaitBtnTime = Math.max(0, this.awaitBtnTime - dt);
    }
}
