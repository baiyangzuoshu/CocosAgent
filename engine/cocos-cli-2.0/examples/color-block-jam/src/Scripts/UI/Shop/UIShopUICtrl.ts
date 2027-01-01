import { quietLog } from "../../../platform/log";
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import {
    GameType,
    NetRequestCode,
    BundleName,
    UIName,
    UIEventName,
    UIControllerName,
    Items,
    SoundID,
} from '../../Constant';
import PlayerManager from '../../Manager/PlayerManager';
import type { shopItemRequest, ErrorResponse } from '../../types';
import UIShopPrefabUICtrl from './UIShopPrefabUICtrl';

export default class UIShopUICtrl extends UIComponent {
    realHeight!: number;
    private stageShopPrefabCtrl!: UIShopPrefabUICtrl;
    private battleShopPrefabCtrl!: UIShopPrefabUICtrl;

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIMain_switchGameType, this.onGameTypeChanged, this);
        this.setShopMode(PlayerManager.getInstance().type === GameType.Stage);
    }

    protected adaptPC() {
        this.adaptMain();
        this.node.scale = 1.15;
    }

    start() {
        this.httpShop();
    }

    private httpShop() {
        const shopData = PlayerManager.getInstance().getShopData();
        if (shopData) {
            quietLog(shopData);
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
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptMain();
        }
        this.AddButtonListener('top/backBtn', this.onCloseClick, this);
        this.AddButtonListener('top/switch/stageNormal', this.onStageShopClick, this);
        this.AddButtonListener('top/switch/gameNormal', this.onBattleShopClick, this);
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            UIName.UIShopPrefab,
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab) return;

        const stageView = cc.instantiate(prefab);
        stageView.parent = this.getChildByUrl('stageScrollView/view');
        this.stageShopPrefabCtrl = stageView.addComponent(UIShopPrefabUICtrl);
        this.stageShopPrefabCtrl.setShopMode(true);
        this.getChildByUrl('stageScrollView').getComponent(cc.ScrollView).content = stageView;

        const battleView = cc.instantiate(prefab);
        battleView.parent = this.getChildByUrl('battleScrollView/view');
        this.battleShopPrefabCtrl = battleView.addComponent(UIShopPrefabUICtrl);
        this.battleShopPrefabCtrl.setShopMode(false);
        this.getChildByUrl('battleScrollView').getComponent(cc.ScrollView).content = battleView;
        this.setShopMode(PlayerManager.getInstance().type === GameType.Stage);
        this.addUIEventListener(UIEventName.UIShop_setMenu, this.setMenu, this);
        this.setMenu();
    }

    private onStageShopClick() {
        this.setShopMode(true);
    }

    private onBattleShopClick() {
        this.setShopMode(false);
    }

    private onGameTypeChanged() {
        this.setShopMode(PlayerManager.getInstance().type === GameType.Stage);
    }

    private setShopMode(isStageShop: boolean) {
        const unlockStage = PlayerManager.getInstance().unlock_other_mode_stage;
        this.getChildByUrl('top/switch').active = PlayerManager.getInstance().canSwitchGameType(unlockStage);
        this.getChildByUrl('top/goldBtn').active = !isStageShop;
        this.getChildByUrl('stageScrollView').active = isStageShop;
        this.getChildByUrl('battleScrollView').active = !isStageShop;
        const stageNormalButton = this.getChildByUrl('top/switch/stageNormal');
        const stageButton = this.getChildByUrl('top/switch/stage');
        const battleNormalButton = this.getChildByUrl('top/switch/gameNormal');
        const battleButton = this.getChildByUrl('top/switch/battle');
        stageNormalButton.active = !isStageShop;
        stageButton.active = isStageShop;
        battleNormalButton.active = isStageShop;
        battleButton.active = !isStageShop;
        stageNormalButton.getComponent(cc.Button).interactable = !isStageShop;
        battleNormalButton.getComponent(cc.Button).interactable = isStageShop;
        stageButton.getComponent(cc.Button).interactable = false;
        battleButton.getComponent(cc.Button).interactable = false;
    }

    private _setShopShowFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    private setMenu(data?: Record<number, shopItemRequest>) {
        if (data) {
            this.stageShopPrefabCtrl?.syncShopData(data);
            this.battleShopPrefabCtrl?.syncShopData(data);
        }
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
            // 标准竖屏上，列表原始上沿为 550，覆盖了中心在 528 的模式按钮。
            // 与长屏分支一致，在页签下方起排，保持列表下沿不变。
            for (const key of ['stageScrollView', 'battleScrollView']) {
                const list = this.getChildByUrl(key);
                const offset = list.y - 490;
                list.y -= offset;
                list.height -= offset;
                this.getChildByUrl(key + '/scrollBar').height -= offset;
                this.getChildByUrl(key + '/view').height -= offset;
            }
            return;
        }
        const area = cc.v2(60, 60);
        const diffY = realSize.height / 2 - designHeight / 2 - area.y + 150;
        util.Log('diffY:', diffY);
        PlayerManager.getInstance().setDiffY(diffY);
        if (diffY > 0) {
            this.getChildByUrl('top').setPosition(0, diffY - 150);
            ['stageScrollView', 'battleScrollView'].forEach(url => {
                const scrollView = this.getChildByUrl(url);
                scrollView.setPosition(0, diffY + 350);
                scrollView.height += diffY;
                this.getChildByUrl(`${url}/scrollBar`).height += diffY;
                this.getChildByUrl(`${url}/view`).height += diffY;
            });
        }
    }

    onCloseClick() {
        this.removeUIEventListener(UIEventName.UIMain_switchGameType, this.onGameTypeChanged, this);
        this.removeUIEventListener(UIEventName.UIShop_setMenu, this.setMenu, this);
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UIShopPrefab);
        UIManager.Instance.DestroyUIView(UIName.UIShop);
        this.emitUI(UIEventName.closeItemsTips);
    }
}
