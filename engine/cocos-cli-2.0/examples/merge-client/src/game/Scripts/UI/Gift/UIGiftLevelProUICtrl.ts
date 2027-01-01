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
const REWARD_ROW_SIZE = 4;
const WRAPPED_REWARD_SPACING_X = 5;
const WRAPPED_REWARD_OFFSET_Y = 60;
const WRAPPED_REWARD_VERTICAL_PADDING = 12;
const WRAPPED_REWARD_ITEM_SCALE = 0.9;

interface RefreshRewardLayoutData {
    scrollView: cc.ScrollView;
    content: cc.Node;
    template: cc.Node;
    rewardCount: number;
}

export default class UIGiftLevelProUICtrl extends UIPop {
    private giftId = ActivityType.GiftLevelPro1;
    private giftModel = DataManager.getInstance().getModel(ModelName.GiftRealData) as GiftRealDataModel;
    private rewardFlyItems: CommonRewardFlyItemData[] = [];
    private purchaseFlowActive = false;
    private awaitBtnTime = 0;

    onLoad(): void {
        super.onLoad();
        this.init(UIName.UIGiftLevelPro);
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
        const scrollView = this.getChildByUrl('bg/New ScrollView')?.getComponent(cc.ScrollView);
        const useButton = this.getChildByUrl('bg/useBtn');
        if (template) {
            template.active = false;
        }
        if (useButton) {
            useButton.active = !!state && !!gift;
        }
        if (!state || !gift || !template || !content || !scrollView) {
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
        this.refreshRewardLayout({ scrollView, content, template, rewardCount: gift['reward'].length });

        const price = gift['price'][0];
        const priceLabel = this.getChildByUrl('bg/useBtn/num')?.getComponent(cc.Label);
        if (priceLabel) {
            priceLabel.string = price ? `${price['num']}` : '';
            priceLabel.node.active = !!price;
        }

        // price_before is maintained by the local tbgift table, while price/reward
        // come from the server configuration matched by the current gift state.
        const tableGift =
            ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftById(configId) ||
            ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftByGiftId(gift['gift_id']);
        const priceBefore = tableGift?.price_before?.[0];
        const priceBeforeNode = this.getChildByUrl('bg/useBtn/price_before');
        if (priceBeforeNode) {
            priceBeforeNode.active = !!priceBefore;
        }
        const priceBeforeLabel = this.getChildByUrl('bg/useBtn/price_before/num')?.getComponent(cc.Label);
        if (priceBeforeLabel) {
            priceBeforeLabel.string = priceBefore ? `${priceBefore.num}` : '';
        }
        const title = this.getChildByUrl('bg/title')?.getComponent(cc.Label);
        if (title) {
            title.string = state.level + gift['name'];
        }
        this.refreshCountdown();
    }

    private refreshRewardLayout(data: RefreshRewardLayoutData): void {
        const { scrollView, content, template, rewardCount } = data;
        const layout = content.getComponent(cc.Layout);
        const spacingX = layout ? layout.spacingX : 0;
        const itemWidth = template.width;
        const viewportWidth = scrollView.node.width;
        scrollView.node.x = 5;
        scrollView.node.y = -255;
        if (layout) {
            layout.enabled = false;
        }

        if (rewardCount > REWARD_ROW_SIZE) {
            const rowCount = Math.ceil(rewardCount / REWARD_ROW_SIZE);
            const spacingY = layout ? layout.spacingY : 0;
            const scaledItemWidth = itemWidth * WRAPPED_REWARD_ITEM_SCALE;
            const scaledItemHeight = template.height * WRAPPED_REWARD_ITEM_SCALE;
            const rowWidth = scaledItemWidth * REWARD_ROW_SIZE + WRAPPED_REWARD_SPACING_X * (REWARD_ROW_SIZE - 1);
            const totalHeight = scaledItemHeight * rowCount + spacingY * (rowCount - 1);
            const wrappedViewportWidth = Math.max(viewportWidth, rowWidth);
            const wrappedViewportHeight = Math.max(
                scrollView.node.height,
                totalHeight + WRAPPED_REWARD_OFFSET_Y * 2 + WRAPPED_REWARD_VERTICAL_PADDING,
            );
            const view = content.parent;

            scrollView.node.width = wrappedViewportWidth;
            scrollView.node.height = wrappedViewportHeight;
            if (view) {
                view.width = wrappedViewportWidth;
                view.height = wrappedViewportHeight;
            }
            scrollView.node.y = -270;
            content.width = wrappedViewportWidth;
            content.x = 0;
            scrollView.stopAutoScroll();
            scrollView.horizontal = false;
            scrollView.vertical = false;
            for (let index = 0; index < rewardCount; index++) {
                const rowIndex = Math.floor(index / REWARD_ROW_SIZE);
                const rowItemCount = Math.min(REWARD_ROW_SIZE, rewardCount - rowIndex * REWARD_ROW_SIZE);
                const columnIndex = index % REWARD_ROW_SIZE;
                const currentRowWidth =
                    scaledItemWidth * rowItemCount + WRAPPED_REWARD_SPACING_X * Math.max(0, rowItemCount - 1);
                const startX = -currentRowWidth * 0.5 + scaledItemWidth * 0.5;
                const rowY =
                    WRAPPED_REWARD_OFFSET_Y +
                    totalHeight * 0.5 -
                    scaledItemHeight * 0.5 -
                    rowIndex * (scaledItemHeight + spacingY);
                const item = content.children[index];
                item.scale = WRAPPED_REWARD_ITEM_SCALE;
                item.setPosition(
                    startX + columnIndex * (scaledItemWidth + WRAPPED_REWARD_SPACING_X),
                    rowY - content.position.y,
                );
            }
            return;
        }

        const visibleCount = Math.min(3, Math.max(1, rewardCount));
        const visibleWidth = itemWidth * visibleCount + spacingX * Math.max(0, visibleCount - 1);
        const itemScale = visibleWidth > viewportWidth ? viewportWidth / visibleWidth : 1;
        const scaledItemWidth = itemWidth * itemScale;
        const scaledSpacingX = spacingX * itemScale;
        const totalWidth = rewardCount > 0 ? scaledItemWidth * rewardCount + scaledSpacingX * (rewardCount - 1) : 0;
        const contentWidth = Math.max(viewportWidth, totalWidth);

        content.width = contentWidth;
        content.x = 0;

        const leftAlign = rewardCount >= 3;
        const startX = leftAlign
            ? -contentWidth * 0.5 + scaledItemWidth * 0.5
            : -totalWidth * 0.5 + scaledItemWidth * 0.5;
        for (let index = 0; index < rewardCount; index++) {
            const item = content.children[index];
            item.scale = itemScale;
            item.setPosition(startX + index * (scaledItemWidth + scaledSpacingX), item.position.y);
        }
        scrollView.stopAutoScroll();
        if (leftAlign) {
            scrollView.horizontal = true;
            scrollView.scrollToLeft(0);
        } else {
            scrollView.horizontal = false;
            content.x = 0;
        }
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
        GiftSound.playTap();
        if (price && Number(price['id']) === Items.Diamond) {
            const giftName = state['level'] !== undefined ? `${String(state['level'])}${gift['name']}` : gift['name'];
            this.showBuyConfirm(configId, price['num'], giftName);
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
        GiftSound.playOpen();
        await this.delay(0.5);
        if (!cc.isValid(this.node)) {
            return;
        }
        this.closeSelf();
        if (flyItems.length > 0) {
            this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
                'flyData': { items: flyItems },
                'isInGame': false,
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
        if (responseFlyItems.length > 0) {
            return responseFlyItems;
        }
        return this.rewardFlyItems.slice();
    }

    protected onDestroy(): void {
        this.unschedule(this.refreshCountdown);
        super.onDestroy();
    }

    update(dt: number): void {
        this.awaitBtnTime = Math.max(0, this.awaitBtnTime - dt);
    }
}
