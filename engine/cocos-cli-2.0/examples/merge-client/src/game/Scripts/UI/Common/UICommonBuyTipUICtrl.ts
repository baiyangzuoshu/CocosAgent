import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, ModelName, Items, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import type ShopDataModel from '../../DataModel/ShopDataModel';
import DataManager from '../../Manager/DataManager';
import NetConfig from '../../Config/NetConfig';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import { UIEventName } from '../../Config/UIEventName';

export default class UICommonBuyTipUICtrl extends UIPop {
    private callBack!: string;
    private shop_id!: number;
    private confirmed = false;
    onLoad() {
        super.onLoad();
        this.init(UIName.UICommonBuyTip);

        this.AddButtonListener('bg/layout/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg/layout/skipBtn', this.OnKeyCodeBackPop, this);

        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
    }

    initData(data: { type: number; shop_id: number; texts: string[]; callBack?: string; gift_id?: number }) {
        if (data.type === 1) {
            this.node.getChildByName('bg').getChildByName('tip1').getComponent(cc.Label).string = data.texts[0];
        }
        if (data.type === 2) {
            if (data.texts[0]) {
                this.node
                    .getChildByName('bg')
                    .getChildByName('tip2')
                    .getChildByName('tip2')
                    .getComponent(cc.Label).string = data.texts[0];
            }
            if (data.texts[1]) {
                this.node
                    .getChildByName('bg')
                    .getChildByName('tip2')
                    .getChildByName('num')
                    .getComponent(cc.Label).string = data.texts[1];
            }
            if (data.texts[2]) {
                this.node
                    .getChildByName('bg')
                    .getChildByName('tip3')
                    .getChildByName('gift')
                    .getComponent(cc.Label).string = `获得“${data.texts[2]}”`;
            }
            if (data.texts[3]) {
                this.node
                    .getChildByName('bg')
                    .getChildByName('tip4')
                    .getChildByName('num')
                    .getComponent(cc.Label).string = `${data.texts[3]} `;
            }
        }
        if (data.callBack) {
            this.callBack = data.callBack;
        }
        if (data.shop_id) {
            this.shop_id = data.shop_id;
            const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
            const shopData = shopModel.getShopDataById(this.shop_id);
            if (!shopData) {
                console.error('not found ', this.shop_id);
                return;
            }
            const coin = shopData.price;
            const ImgHide = coin?.[0]?.['id'] === Items.Coin;
            this.getChildByUrl('bg/tip2/gold').active = ImgHide;
            this.getChildByUrl('bg/tip2/gem').active = !ImgHide;
            this.getChildByUrl('bg/tip4/gold').active = ImgHide;
            this.getChildByUrl('bg/tip4/gem').active = !ImgHide;

            this.node.getChildByName('bg').getChildByName('tip3').getChildByName('num1').active = true;
            this.node.getChildByName('bg').getChildByName('tip3').getChildByName('sp1').active = true;
            const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                `${shopData.show_reward[0].id}`,
            );
            if (sf) {
                this.node
                    .getChildByName('bg')
                    .getChildByName('tip3')
                    .getChildByName('sp1')
                    .getComponent(cc.Sprite).spriteFrame = sf;
            }
            this.node
                .getChildByName('bg')
                .getChildByName('tip3')
                .getChildByName('num1')
                .getComponent(cc.Label).string = `${shopData.show_reward[0].num}`;
        }
        if (data.gift_id) {
            const giftData = NetConfig.getInstance().getGiftById(data.gift_id);
            const infiniteGift = giftData
                ? null
                : ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteById(data.gift_id);
            const d = giftData || infiniteGift;
            if (!d) {
                console.error('not found ', this.shop_id);
                return;
            }
            const coin = d['price'];
            const ImgHide = coin?.[0]?.['id'] === Items.Coin;
            this.getChildByUrl('bg/tip2/gold').active = ImgHide;
            this.getChildByUrl('bg/tip2/gem').active = !ImgHide;
            this.getChildByUrl('bg/tip4/gold').active = ImgHide;
            this.getChildByUrl('bg/tip4/gem').active = !ImgHide;

            if (infiniteGift) {
                const tip3 = this.node.getChildByName('bg').getChildByName('tip3');
                tip3.getChildByName('gift').getComponent(cc.Label).string = '获得';
                const spriteTemplate = tip3.getChildByName('sp1');
                const numberTemplate = tip3.getChildByName('num1');
                tip3.children
                    .filter(child => child.name.indexOf('infiniteReward') === 0)
                    .forEach(child => {
                        child.removeFromParent();
                        child.destroy();
                    });
                spriteTemplate.active = false;
                numberTemplate.active = false;
                infiniteGift.reward.forEach((reward, index) => {
                    const spriteNode = cc.instantiate(spriteTemplate);
                    spriteNode.name = `infiniteRewardSp${index}`;
                    spriteNode.active = true;
                    const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(
                        ServiceName.SpriteAtlas,
                    ).getItemSpriteFrameByName(`${reward.id}`);
                    if (spriteFrame) {
                        spriteNode.getComponent(cc.Sprite).spriteFrame = spriteFrame;
                    }
                    tip3.addChild(spriteNode);

                    const numberNode = cc.instantiate(numberTemplate);
                    numberNode.name = `infiniteRewardNum${index}`;
                    numberNode.active = true;
                    const numberLabel = numberNode.getComponent(cc.Label);
                    const numberText = `${reward.num}`;
                    numberLabel.string = numberText;
                    numberNode.width = Math.max(40, numberText.length * numberLabel.fontSize * 0.55 + 8);
                    tip3.addChild(numberNode);
                });
                tip3.anchorX = 0.5;
                const rewardLayout = tip3.getComponent(cc.Layout);
                rewardLayout?.updateLayout();
                if (rewardLayout) {
                    const activeChildren = tip3.children.filter(child => child.active);
                    tip3.width =
                        activeChildren.reduce((width, child) => width + child.width, 0) +
                        Math.max(0, activeChildren.length - 1) * rewardLayout.spacingX +
                        rewardLayout.paddingLeft +
                        rewardLayout.paddingRight;
                    rewardLayout.updateLayout();
                }
            }

            this.shop_id = data.gift_id;
        }
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    onuse3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.confirmed = true;
        this.closeSelf();
        if (this.callBack) {
            this.emitUI(this.callBack, this.shop_id);
        }
    }

    protected onDestroy(): void {
        super.onDestroy();
        if (!this.confirmed && this.shop_id) {
            this.emitUI(UIEventName.UIShopUI_buyCancel, { id: this.shop_id });
        }
    }
}
