import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { GuideTriggerSpeedBoost4ID, GuideTriggerSpeedDetailID } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';

export type UISpeedGuideData = {
    guideTriggerId?: number;
};

/** 体力助力触发引导弹窗。 */
export default class UISpeedGuideUICtrl extends UIComponent {
    private guideTriggerId = GuideTriggerSpeedDetailID;
    private closeRequested = false;

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.AddButtonListener('bg/close/closeBtn', this.onCloseClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onCloseClick, this);
        this.refreshGuideIntro(0);
    }

    initData(data?: UISpeedGuideData) {
        this.guideTriggerId = Number(data?.guideTriggerId || GuideTriggerSpeedDetailID);
        this.setClosePending(false);
        this.refreshGuideIntro(this.guideTriggerId);
    }

    setClosePending(pending: boolean) {
        this.closeRequested = pending;
        const closeButton = this.getChildByUrl('bg/close/closeBtn')?.getComponent(cc.Button);
        if (closeButton) {
            closeButton.interactable = !pending;
        }
    }

    private onCloseClick() {
        if (this.closeRequested) {
            return;
        }
        this.setClosePending(true);
        this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext, { id: this.guideTriggerId });
    }

    private refreshGuideIntro(guideTriggerId: number) {
        const hideNode = this.getChildByUrl('bg/hide');
        if (!hideNode) {
            return;
        }

        hideNode.children.forEach(child => {
            child.active = false;
        });
        const visibleNodeNames =
            guideTriggerId === GuideTriggerSpeedBoost4ID
                ? ['text4', 'icon4', 'bg4']
                : guideTriggerId === GuideTriggerSpeedDetailID
                  ? ['text2', 'bg2', 'icon2']
                  : [];
        visibleNodeNames.forEach(name => {
            const node = this.getChildByUrl(`bg/hide/${name}`);
            if (node) {
                node.active = true;
            }
        });
    }
}
