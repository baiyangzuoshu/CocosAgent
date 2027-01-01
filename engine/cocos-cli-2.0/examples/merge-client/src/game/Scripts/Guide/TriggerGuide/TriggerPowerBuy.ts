import { GuideTriggerPowerBuyID, ModelName } from '../../Config/Constant';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type ShopDataModel from '../../DataModel/ShopDataModel';
import DataManager from '../../Manager/DataManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { GuideNodesConfig, type IMainTriggerGuideHost } from '../MainLineTask';
import UIUtil from '../../UI/Util/UIUtil';

export default class TriggerPowerBuy {
    private powerBuyCloseButton: cc.Node | null = null;
    private powerBuyCloseButtonOriginalActive?: boolean;

    constructor(private readonly ui: IMainTriggerGuideHost) {
        this.ui.addUIEventListener(UIEventName.UIPowerBuyUI_buySuccess, this.onPowerBuySuccess, this);
        this.ui.addUIEventListener(UIEventName.UIPowerBuy_Loaded, this.onPowerBuyLoaded, this);
    }

    public initGuide(guideTriggerID: number, guideTriggerCount: number) {
        if (guideTriggerID !== GuideTriggerPowerBuyID) {
            return false;
        }

        if (guideTriggerCount === 0) {
            this.refreshMainPowerGuide();
            return true;
        }

        if (guideTriggerCount === 1) {
            this.refreshPowerBuyGuide();
            return true;
        }

        return false;
    }

    private refreshMainPowerGuide(retryCount = 0) {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerPowerBuyID, 0)) {
            return;
        }

        this.closeExistingPowerBuyPopup();

        const target = this.getMainPowerNode();
        if (!target || !target.activeInHierarchy || !this.ui.isTargetVisibleInGuide(target)) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            if (retryCount < 20) {
                this.ui.scheduleOnce(() => this.refreshMainPowerGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.showTarget(target);
        this.ui.bindTargetClick(
            target,
            () => {
                this.ui.emitUI(UIControllerName.UIController_UIPowerBuy);
            },
            { replaceTargetClick: true },
        );
    }

    private onPowerBuyLoaded(loadedView: cc.Node): void {
        const currentView = UIManager.Instance.GetUIView(UIName.UIPowerBuy);
        if (!cc.isValid(loadedView, true) || currentView !== loadedView || !loadedView.activeInHierarchy) {
            return;
        }

        if (this.ui.isCurrentGuideTrigger(GuideTriggerPowerBuyID, 0)) {
            this.hidePowerBuyCloseButton();
            this.ui.goToGuideTrigger(1);
        }
    }

    private closeExistingPowerBuyPopup(): void {
        const powerBuyView = UIManager.Instance.GetUIView(UIName.UIPowerBuy);
        if (powerBuyView && powerBuyView.activeInHierarchy) {
            UIManager.Instance.DestroyUIView(UIName.UIPowerBuy, powerBuyView);
        }
    }

    private refreshPowerBuyGuide(retryCount = 0) {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerPowerBuyID, 1)) {
            return;
        }

        const target = this.ui.getGuideConfigNode(GuideNodesConfig['PowerBuyButton']);
        if (!target || !target.activeInHierarchy || !this.ui.isTargetVisibleInGuide(target)) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            if (retryCount < 60) {
                this.ui.scheduleOnce(() => this.refreshPowerBuyGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.hidePowerBuyCloseButton();
        UIUtil.setLabelString(target.getChildByName('num'), '免费');
        this.showTarget(target, true);
        this.ui.bindTargetClick(
            target,
            () => {
                const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
                shopModel.netShopBuy({ id: 10001, num: 1, is: false, guide: GuideTriggerPowerBuyID });
            },
            { replaceTargetClick: true, forwardTargetClick: false },
        );
    }

    private getMainPowerNode() {
        const gamePowerNode = this.ui.getGuideConfigNode(GuideNodesConfig['GamePower']);
        if (gamePowerNode && gamePowerNode.activeInHierarchy) {
            return gamePowerNode;
        }

        const gamePowerDownNode = this.ui.getGuideConfigNode(GuideNodesConfig['GamePowerDown']);
        if (gamePowerDownNode && gamePowerDownNode.activeInHierarchy) {
            gamePowerDownNode.getChildByName('Bg').getChildByName('num').getComponent(cc.Label).string = '0';
            return gamePowerDownNode;
        }

        const powerNode = this.ui.getGuideConfigNode(GuideNodesConfig['MainPower']);
        if (powerNode && powerNode.activeInHierarchy) {
            return powerNode;
        }
        return this.ui.getGuideConfigNode(GuideNodesConfig['MainPowerDown']);
    }

    private showTarget(target: cc.Node, transparentMask = false) {
        const pos = this.ui.getTargetCenterPos(target);
        this.ui.showMaskBTarget(target, { transparent: transparentMask });
        this.ui.setGuideTargetActive(true);
        this.ui.refreshTargetEffectPos(pos);
    }

    private onPowerBuySuccess() {
        if (this.ui.isCurrentGuideTrigger(GuideTriggerPowerBuyID, 1)) {
            this.restorePowerBuyCloseButton();
            this.ui.finishGuideTrigger(`${GuideTriggerPowerBuyID}`);
        }
    }

    public clear(): void {
        this.restorePowerBuyCloseButton();
    }

    private hidePowerBuyCloseButton(): void {
        const closeButton = this.ui.getGuideConfigNode(GuideNodesConfig['PowerBuyCloseButton']);
        if (!closeButton || !cc.isValid(closeButton, true)) {
            return;
        }

        if (this.powerBuyCloseButton !== closeButton) {
            this.restorePowerBuyCloseButton();
            this.powerBuyCloseButton = closeButton;
            this.powerBuyCloseButtonOriginalActive = closeButton.active;
        }
        closeButton.active = false;
    }

    private restorePowerBuyCloseButton(): void {
        if (this.powerBuyCloseButton && cc.isValid(this.powerBuyCloseButton, true)) {
            this.powerBuyCloseButton.active = this.powerBuyCloseButtonOriginalActive ?? true;
        }
        this.powerBuyCloseButton = null;
        this.powerBuyCloseButtonOriginalActive = undefined;
    }
}
