import HttpManager from '../../../FrameWork/manager/HttpManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import {
    GameType,
    GameState,
    NetRequestCode,
    BundleName,
    UIName,
    UIEventName,
    UIControllerName,
    Items,
    SoundID,
} from '../../Constant';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import type { shopItemRequest, ErrorResponse } from '../../types';
import UIShopPrefabUICtrl from './UIShopPrefabUICtrl';

export default class UIShopLayerUICtrl extends UIComponent {
    realHeight!: number;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddDelayButtonListener('top/switch/stageNormal', this.onStageBtnClick, this);
        this.AddDelayButtonListener('top/switch/gameNormal', this.onBattleBtnClick, this);
        this.addUIEventListener(UIEventName.UIMain_switchGameType, this.onGameTypeChanged, this);
        this.setShopMode(PlayerManager.getInstance().type === GameType.Stage);
        if (GameManager.getInstance().state === GameState.Start) {
            GameManager.getInstance().state = GameState.Shop;
        }
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    start() {
        this.httpShop();
    }

    private httpShop() {
        const shopData = PlayerManager.getInstance().getShopData();
        if (shopData) {
            this._setShopShowP(shopData);
        } else {
            HttpManager.Instance.request(
                { msgId: NetRequestCode.shopShow, param: {} },
                this._setShopShowP.bind(this),
                this._setShopShowFailed.bind(this),
            );
        }
    }
    private async _setShopShowP(data: Record<number, shopItemRequest>) {
        PlayerManager.getInstance().setShopData(data);
        this.AddButtonListener('backBtn', this.onCloseClick, this);
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            UIName.UIShopPrefab,
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab) return;

        const isStage = PlayerManager.getInstance().type === GameType.Stage;
        const shopModes = [
            { scrollPath: 'battleScrollView', isStage: false },
            { scrollPath: 'stageScrollView', isStage: true },
        ];
        for (const mode of shopModes) {
            const scrollView = this.getChildByUrl(mode.scrollPath);
            const content = this.getChildByUrl(`${mode.scrollPath}/view`);
            const view = cc.instantiate(prefab);
            view.parent = content;
            view.addComponent(UIShopPrefabUICtrl).setShopMode(mode.isStage);
            scrollView.active = false;
            scrollView.getComponent(cc.ScrollView).content = view;
        }
        this.scheduleOnce(() => {
            this.setShopMode(isStage);
        }, 0);
        this.adaptMain();
        this.addUIEventListener(UIEventName.UIShopLayer_setMenu, this.setMenu, this);
        this.setMenu();
    }

    private onStageBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.setShopMode(true);
    }

    private onBattleBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.setShopMode(false);
    }

    private onGameTypeChanged() {
        this.setShopMode(PlayerManager.getInstance().type === GameType.Stage);
    }

    private setShopMode(isStage: boolean) {
        const unlockStage = PlayerManager.getInstance().unlock_other_mode_stage;
        this.getChildByUrl('top/switch').active = PlayerManager.getInstance().canSwitchGameType(unlockStage);
        this.getChildByUrl('top/goldBtn').active = !isStage;
        this.getChildByUrl('battleScrollView').active = !isStage;
        this.getChildByUrl('stageScrollView').active = isStage;
        const stageNormalButton = this.getChildByUrl('top/switch/stageNormal');
        const stageButton = this.getChildByUrl('top/switch/stage');
        const battleNormalButton = this.getChildByUrl('top/switch/gameNormal');
        const battleButton = this.getChildByUrl('top/switch/battle');
        stageNormalButton.active = !isStage;
        stageButton.active = isStage;
        battleNormalButton.active = isStage;
        battleButton.active = !isStage;
        stageNormalButton.getComponent(cc.Button).interactable = !isStage;
        battleNormalButton.getComponent(cc.Button).interactable = isStage;
        stageButton.getComponent(cc.Button).interactable = false;
        battleButton.getComponent(cc.Button).interactable = false;
    }
    private _setShopShowFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        this.onCloseClick();
    }

    private setMenu() {
        util.Log('UIShop_setMenu', PlayerManager.getInstance().getItemNum(Items.Coin).toString());
        const goldLabel = this.getChildByUrl('top/goldBtn/num').getComponent(cc.Label);
        const goldFormat = util.formatNumber(PlayerManager.getInstance().getItemNum(Items.Coin));
        goldLabel.string = goldFormat;
        const gemLabel = this.getChildByUrl('top/gemBtn/num').getComponent(cc.Label);
        const gemFormat = util.formatNumber(PlayerManager.getInstance().HLDDZ_user.diamondCount);
        gemLabel.string = gemFormat;
    }

    adaptMain(): void {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        this.realHeight = util.clamp(realSize.height, designHeight, designHeight * 2);

        if (realSize.height <= designHeight) {
            this.getChildByUrl('top').setPosition(0, 0);
            return;
        }
        const area = cc.v2(60, 60);
        const diffY = realSize.height / 2 - designHeight / 2 - area.y;
        util.Log('diffY:', diffY);
        if (diffY > 0) {
            this.getChildByUrl('top').setPosition(0, diffY);
        }
    }

    onCloseClick() {
        this.removeUIEventListener(UIEventName.UIMain_switchGameType, this.onGameTypeChanged, this);
        SoundManager.Instance.PlaySound(SoundID.point);
        util.Log('GameManager.getInstance().state=', GameManager.getInstance().state);
        if (GameManager.getInstance().state === GameState.Shop) {
            GameManager.getInstance().state = GameState.Start;
        }
        this.emitUI(UIEventName.closeItemsTips);
        UIManager.Instance.DestroyUIView(UIName.UIShopPrefab);
        UIManager.Instance.DestroyUIView(UIName.UIShopLayer);
        this.removeUIEventListener(UIEventName.UIShopLayer_setMenu, this.setMenu, this);
    }
}
