import { GuideTriggerShopID } from '../../Config/Constant';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { GuideNodesConfig, type IMainTriggerGuideHost } from '../MainLineTask';

export default class TriggerShop {
    private iconDefaultY: number = 0;

    constructor(private readonly ui: IMainTriggerGuideHost) {
        this.ui.addUIEventListener(UIEventName.UIShopUI_buySuccess, this.onShopBuySuccess, this);
    }

    public initGuide(guideTriggerID: number, guideTriggerCount: number) {
        if (guideTriggerID !== GuideTriggerShopID) {
            return false;
        }

        if (guideTriggerCount === 0) {
            this.ui.addUIEventListener(UIEventName.UIShop_Loaded, this.onShopLoaded, this);
            this.refreshMainShopGuide();
            return true;
        }

        if (guideTriggerCount === 1) {
            this.refreshShopFreeGuide();
            return true;
        }

        return false;
    }

    private refreshMainShopGuide(retryCount = 0) {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerShopID, 0)) {
            return;
        }

        if (this.ui.hasOtherUIViewAboveMain()) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            this.ui.scheduleOnce(() => this.refreshMainShopGuide(retryCount), 0.1);
            return;
        }

        const target = this.ui.getGuideConfigNode(GuideNodesConfig['MainShop']);
        if (!target || !target.activeInHierarchy || !this.ui.isTargetVisibleInGuide(target)) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            if (retryCount < 20) {
                this.ui.scheduleOnce(() => this.refreshMainShopGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.ui.bindTargetClick(
            target,
            () => {
                this.ui.emitUI(UIEventName.MainTaskGuide_Cancel);
                this.ui.emitUI(UIControllerName.UIController_UIShop, { defaultTab: 'right' });
            },
            { replaceTargetClick: true, forwardTargetClick: false },
        );
        this.showTarget(target);
    }

    private onShopLoaded() {
        if (this.ui.isCurrentGuideTrigger(GuideTriggerShopID, 0)) {
            this.ui.goToGuideTrigger(1);
        }
    }

    private refreshShopFreeGuide(retryCount = 0) {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerShopID, 1)) {
            return;
        }

        const target = this.ui.getGuideConfigNode(GuideNodesConfig['ShopFreeButton']);
        if (!target || !target.activeInHierarchy || !this.ui.isTargetVisibleInGuide(target)) {
            this.ui.hideGuideMask('maskB');
            this.ui.setGuideTargetActive(false);
            if (retryCount < 60) {
                this.ui.scheduleOnce(() => this.refreshShopFreeGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.showTarget(target, -100);
    }

    private onShopBuySuccess(): void {
        if (this.ui.isCurrentGuideTrigger(GuideTriggerShopID, 1)) {
            this.ui.finishGuideTrigger();
        }
    }

    private showTarget(target: cc.Node, _textOffsetY = 0) {
        //this.ui.getChildByUrl('overlay/textBg').y = textOffsetY;
        const icon = this.ui.getChildByUrl('overlay/icon_xinshou3');
        if (this.iconDefaultY === 0) {
            this.iconDefaultY = icon.y;
        }
        //icon.y = this.iconDefaultY + textOffsetY;
        const pos = this.ui.getTargetCenterPos(target);
        this.ui.showMaskBTarget(target);
        this.ui.setGuideTargetActive(true);
        this.ui.refreshTargetEffectPos(pos);
    }
}
