import { ResManager } from '../../FrameWork/manager/ResManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { BundleName, UIControllerName, UIName } from '../Constant';
import SDKAdapter from '../SDKAdapter';
import UICardInfoUICtrl from '../UI/UICardInfoUICtrl';
import UICommonTip2UICtrl from '../UI/UICommonTip2UICtrl';
import UICommonTipUICtrl from '../UI/UICommonTipUICtrl';
import UIDiamondBuyUICtrl from '../UI/UIDiamondBuyUICtrl';
import UIDiamondTipUICtrl from '../UI/UIDiamondTipUICtrl';
import UIFailUICtrl from '../UI/UIFailUICtrl';
import UIGameUICtrl from '../UI/UIGameUICtrl';
import UIMainUICtrl from '../UI/UIMainUICtrl';
import UIPaySuccessCtrl from '../UI/UIPaySuccessCtrl';
import UIPayTipUICtrl from '../UI/UIPayUICtrl';
import UIRestartUICtrl from '../UI/UIRestartUICtrl';
import UIRewardCommonUICtrl from '../UI/UIRewardCommonUICtrl';
import UIShareTipUICtrl from '../UI/UIShareTipUICtrl';
import UITipUICtrl from '../UI/UITipUICtrl';
import UIUpgradeUICtrl from '../UI/UIUpgradeUICtrl';
import UIWinUICtrl from '../UI/UIWinUICtrl';

export default class UIController extends UIComponent {
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        this.addUIEventListener(UIControllerName.UIController_showFail, this.showFail, this);
        this.addUIEventListener(UIControllerName.UIController_Upgrade, this.upgrade, this);
        this.addUIEventListener(UIControllerName.UIController_win, this.win, this);
        this.addUIEventListener(UIControllerName.UIController_restart, this.restart, this);
        this.addUIEventListener(UIControllerName.UIController_uiMain, this.uiMain, this);
        this.addUIEventListener(UIControllerName.UIController_uiGame, this.uiGame, this);
        this.addUIEventListener(UIControllerName.UIController_UIShareTip, this.UIShareTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIDiamondTip, this.UIDiamondTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIDiamondBuy, this.UIDiamondBuy, this);
        this.addUIEventListener(UIControllerName.UIController_UICommonTip, this.UICommonTip, this);
        this.addUIEventListener(UIControllerName.UIController_UICommonTip2, this.UICommonTip2, this);
        this.addUIEventListener(UIControllerName.UIController_UICommonTipHot, this.UICommonTipHot, this);
        this.addUIEventListener(UIControllerName.UIController_UIPayTip, this.UIPayTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIPaySuccess, this.UIPaySuccess, this);
        this.addUIEventListener(UIControllerName.UIController_UITip, this.UITip, this);
        this.addUIEventListener(UIControllerName.UIController_UICardInfo, this.UICardInfo, this);
        this.addUIEventListener(UIControllerName.UIController_UIRewardCommon, this.UIRewardCommon, this);
    }

    protected onDestroy(): void {
        util.Log('UIController onDestroy');
    }

    async UIRewardCommon(data: { rewards: { id: number; num: number }[] }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIRewardCommon);
        if (!view) return;
        view.addComponent(UIRewardCommonUICtrl).initData(data['rewards']);
    }

    async UICardInfo() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardInfo);
        if (!view) return;
        view.addComponent(UICardInfoUICtrl);

        this.emitUI(UIControllerName.UIController_UICommonTip2, { text: '购买成功' });
    }

    async UITip(res: unknown) {
        const data: { type: number; text: string } = res as { type: number; text: string };
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UITip);
        if (!view) return;
        const ts = view.addComponent(UITipUICtrl);
        ts.init(data['type'], data['text']);
    }

    async UIPaySuccess(res: unknown) {
        const data: { type: number } = res as { type: number };
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIPaySuccess);
        if (!view) return;
        const ts = view.addComponent(UIPaySuccessCtrl);
        ts.init(data['type']);
    }

    async UIPayTip(res: unknown) {
        const data: { type: number } = res as { type: number };
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIPayTip);
        if (!view) return;
        const ts = view.addComponent(UIPayTipUICtrl);
        ts.init(data['type']);
    }

    async UICommonTip(res: unknown) {
        const data: { text: string } = res as { text: string };
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICommonTip);
        if (!view) return;
        const ts = view.addComponent(UICommonTipUICtrl);
        ts.initText(data['text']);
    }

    async UICommonTipHot(res: unknown) {
        const data: { text: string } = res as { text: string };
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICommonTip2);
        if (!view) return;
        const ts = view.addComponent(UICommonTip2UICtrl);
        ts.initText(data['text']);
    }

    async UICommonTip2(res: unknown) {
        const data: { text: string } = res as { text: string };
        const viewName = `GUI/${UIName.UICommonTip}`;
        // 实例化UI视图出来;
        const bundleName = BundleName;

        const uiPrefab = (await ResManager.Instance.IE_GetAsset(bundleName, viewName, cc.Prefab)) as cc.Prefab;
        if (!uiPrefab) {
            console.error('cannot find ui Prefab: ', viewName);
            return;
        }
        const uiView: cc.Node = cc.instantiate(uiPrefab) as cc.Node;
        const parent = UIManager.Instance.uiRoot;
        parent.addChild(uiView);

        const ts = uiView.addComponent(UICommonTipUICtrl);
        ts.initText(data['text']);
    }

    async UIDiamondBuy() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIDiamondBuy);
        if (!view) return;
        view.addComponent(UIDiamondBuyUICtrl);
    }

    async UIDiamondTip() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIDiamondTip);
        if (!view) return;
        view.addComponent(UIDiamondTipUICtrl);
    }

    async UIShareTip() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIShareTip);
        if (!view) return;
        view.addComponent(UIShareTipUICtrl);
    }

    async uiGame() {
        if (!SDKAdapter.getInstance().isMiniGame()) {
            //cc.macro.CLEANUP_IMAGE_CACHE = false;
            //cc.dynamicAtlasManager.enabled = true;
        }

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGame);
        if (!view) return;
        view.addComponent(UIGameUICtrl);
    }

    async uiMain() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIMain);
        if (!view) return;
        view.addComponent(UIMainUICtrl);
    }

    async restart() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIRestart);
        if (!view) return;
        view.addComponent(UIRestartUICtrl);
    }

    async win() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIWin);
        if (!view) return;
        view.addComponent(UIWinUICtrl);
    }

    async upgrade() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIUpgrade);
        if (!view) return;
        const ts = view.addComponent(UIUpgradeUICtrl);
        ts.init();
    }

    private async showFail() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIFail);
        if (!view) return;
        view.addComponent(UIFailUICtrl);
    }

    // update (dt) {}
}
