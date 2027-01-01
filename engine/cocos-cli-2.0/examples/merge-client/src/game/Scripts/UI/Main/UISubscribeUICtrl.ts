import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { SpriteAtlasRetention } from '../../Service/SpriteAtlasService';
import type GameDataModel from '../../DataModel/GameDataModel';
import SDKAdapter from '../../SDKAdapter';
import type LoginDataModel from '../../DataModel/LoginDataModel';

export default class UISubscribeUICtrl extends UIPop {
    private rewardAtlasRetention?: SpriteAtlasRetention;
    private subscribeSettingRefreshId = 0;
    private staminaRestoredSubscribeAccepted = false;
    private isRefreshingSubscribeSetting = false;

    onLoad(): void {
        super.onLoad();
        this.init(UIName.UISubscribe);
        this.AddButtonListener('bg/closeBtn', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/type1/useBtn', this.onSubscribeClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.LoginData_firstSubscribeRewardClaimed, this.refreshRewardState, this);
        cc.game.on(cc.game.EVENT_SHOW, this.refreshSubscribeButton, this);

        this.refreshRewardState();
        this.refreshSubscribeButton();
        void this.refreshRewardDisplay();
    }

    private refreshRewardState(): void {
        if (this.isClosing || !cc.isValid(this, true)) {
            return;
        }
        const canClaimReward = PlayerManager.getInstance().first_subscribed_at <= 0;
        this.getChildByUrl('bg/type1/tip2').active = canClaimReward;
        if (!canClaimReward) {
            this.getChildByUrl('bg/type1/dy_03').setPosition(cc.v2(0, 0));
        }
    }

    private refreshSubscribeButton(): void {
        if (this.isClosing || !cc.isValid(this, true) || SDKAdapter.getInstance().isApp()) {
            return;
        }

        const refreshId = ++this.subscribeSettingRefreshId;
        this.isRefreshingSubscribeSetting = true;
        SDKAdapter.getInstance().HLDDZ_getStaminaRestoredSubscribeSetting(settings => {
            if (refreshId !== this.subscribeSettingRefreshId || this.isClosing || !cc.isValid(this, true)) {
                return;
            }

            this.isRefreshingSubscribeSetting = false;
            const gameModel = DataManager.getInstance().getModel<GameDataModel>(ModelName.GameData);
            gameModel?.setStaminaRestoredSubscribeSetting(settings);
            const subscribed = settings.mainSwitch !== false && settings.templateStatus === 'accept';
            this.staminaRestoredSubscribeAccepted = subscribed;
            this.getChildByUrl('bg/type1/useBtn').active = !subscribed;
            this.getChildByUrl('bg/type1/complete').active = subscribed;

            if (subscribed && PlayerManager.getInstance().first_subscribed_at <= 0) {
                const loginModel = DataManager.getInstance().getModel<LoginDataModel>(ModelName.LoginData);
                loginModel?.syncFirstSubscribeStatus(1);
            }
        });
    }

    private OnKeyCodeBackPop(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    private async refreshRewardDisplay(): Promise<void> {
        const rewardContainer = this.getChildByUrl('bg/type1/tip2/layout');
        const rewardTemplate = rewardContainer.getChildByName('1');
        if (!rewardTemplate) {
            return;
        }

        rewardTemplate.active = false;
        const rewards = (
            ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData()?.subscribe_reward || []
        ).filter(reward => reward.id > 0 && reward.num > 0);
        const itemDocuments = new Map<number, string>();
        rewards.forEach(reward => {
            itemDocuments.set(
                reward.id,
                ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(reward.id)?.document?.trim() || '',
            );
        });
        const atlasDocuments = Array.from(new Set(Array.from(itemDocuments.values()).filter(Boolean)));
        const atlasManager = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        let retention: SpriteAtlasRetention | undefined;

        if (atlasManager && atlasDocuments.length > 0) {
            try {
                retention = await atlasManager.retainSpriteAtlasBatch(atlasDocuments);
            } catch (error) {
                console.error('UISubscribe reward atlas load failed', error);
            }
        }

        if (this.isClosing || !cc.isValid(this, true) || !cc.isValid(rewardContainer, true)) {
            retention?.release();
            return;
        }

        this.rewardAtlasRetention?.release();
        this.rewardAtlasRetention = retention;

        rewards.forEach((reward, index) => {
            const rewardNode = index === 0 ? rewardTemplate : cc.instantiate(rewardTemplate);
            if (index > 0) {
                rewardNode.name = `subscribeReward${index}`;
                rewardContainer.addChild(rewardNode);
            }
            rewardNode.active = true;

            const numberLabel = rewardNode.getChildByName('num')?.getComponent(cc.Label);
            if (numberLabel) {
                numberLabel.string = `x${reward.num}`;
            }

            const itemSprite = rewardNode.getChildByName('sp')?.getComponent(cc.Sprite);
            const itemDocument = itemDocuments.get(reward.id);
            const spriteFrame = itemDocument ? atlasManager?.getSpriteFrame(`${reward.id}`, itemDocument) : undefined;
            if (itemSprite) {
                itemSprite.enabled = !!spriteFrame;
                if (spriteFrame) {
                    itemSprite.spriteFrame = spriteFrame;
                }
            }
        });

        rewardContainer.getComponent(cc.Layout)?.updateLayout();
    }

    private onSubscribeClick(): void {
        if (
            SDKAdapter.getInstance().isApp() ||
            this.isRefreshingSubscribeSetting ||
            this.staminaRestoredSubscribeAccepted
        ) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        const gameModel = DataManager.getInstance().getModel<GameDataModel>(ModelName.GameData);
        const sessionId = gameModel?.getStaminaRestoredSubscribeSessionId();
        SDKAdapter.getInstance().HLDDZ_requestStaminaRestoredSubscribe(result => {
            if (gameModel && sessionId !== undefined) {
                gameModel.recordStaminaRestoredSubscribeResult(sessionId, result);
            }
            if (result === 'accept' && PlayerManager.getInstance().first_subscribed_at <= 0) {
                const loginModel = DataManager.getInstance().getModel<LoginDataModel>(ModelName.LoginData);
                loginModel?.syncFirstSubscribeStatus(1);
            }
            this.refreshSubscribeButton();
        });
        this.getChildByUrl('bg/type1').active = false;
        this.getChildByUrl('bg/type2').active = true;
    }

    protected onDestroy(): void {
        this.subscribeSettingRefreshId++;
        cc.game.off(cc.game.EVENT_SHOW, this.refreshSubscribeButton, this);
        this.rewardAtlasRetention?.release();
        this.rewardAtlasRetention = undefined;
        super.onDestroy();
    }
}
