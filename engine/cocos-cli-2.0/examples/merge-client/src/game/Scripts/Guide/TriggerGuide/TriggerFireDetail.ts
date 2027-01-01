import { UIManager } from '../../../FrameWork/manager/UIManager';
import GuideTapGuard from '../GuideTapGuard';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { GuideTriggerFireDetailID, ModelName, UIGameGuideTable } from '../../Config/Constant';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import type { GuideTriggerRequestResult } from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';

export interface FireDetailGuidePresentation {
    getStep(): number;
    showMask(name: 'maskNull' | 'maskB'): cc.Node | undefined;
    cloneTarget(node: cc.Node): cc.Node | undefined;
    playHand(node: cc.Node): void;
    hideHand(): void;
    close(): void;
}

type FireDetailGuideState = {
    presentation: FireDetailGuidePresentation;
    detail: cc.Node;
    target: cc.Node;
    mask?: cc.Node;
    clone?: cc.Node;
    completionStage: 'idle' | 'clicking' | 'submitting' | 'retry';
};

export default class TriggerFireDetail extends UIComponent {
    private state?: FireDetailGuideState;
    private guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;

    public static tryOpen(owner: UIComponent): boolean {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (
            !cc.isValid(owner.node) ||
            !owner.node.activeInHierarchy ||
            !guideModel.hasGuideTrigger(GuideTriggerFireDetailID)
        ) {
            return false;
        }
        if (
            [UIName.UIGameGuide, UIName.UIMainGuide].some(name => {
                const view = UIManager.Instance.GetUIView(name);
                return view && cc.isValid(view);
            })
        ) {
            return false;
        }
        owner.emitUI(UIControllerName.UIGameGuide, {
            id: GuideTriggerFireDetailID,
            guideTable: UIGameGuideTable.TBGuideTrigger,
        });
        return true;
    }

    onLoad(): void {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIFireDetail_FirstItemSelected, this.onFirstItemSelected, this);
        this.addUIEventListener(UIEventName.UIFireDetail_Closed, this.onDetailClosed, this);
        this.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onGuideFinished, this);
    }

    public showStep(presentation: FireDetailGuidePresentation): boolean {
        this.clearStep();
        const detail = UIManager.Instance.GetUIView(UIName.UIFireDetail);
        const target = detail?.getChildByName('bg')?.getChildByName('bg_1');
        if (
            !detail ||
            !cc.isValid(detail) ||
            !detail.activeInHierarchy ||
            !target ||
            !cc.isValid(target) ||
            (presentation.getStep() > 0 && !target.activeInHierarchy)
        ) {
            return false;
        }
        const state: FireDetailGuideState = { presentation, detail, target, completionStage: 'idle' };
        this.state = state;
        state.mask = presentation.showMask(presentation.getStep() === 0 ? 'maskNull' : 'maskB');
        if (!state.mask || !cc.isValid(state.mask)) {
            this.clearStep();
            return false;
        }
        if (presentation.getStep() === 0) {
            const button = state.mask.getComponent(cc.Button) || state.mask.addComponent(cc.Button);
            button.enabled = true;
            button.interactable = true;
            button.clickEvents = [];
            state.mask.on('click', this.onNextStep, this);
            this.node.on(cc.Node.EventType.TOUCH_END, this.onIntroTouchEnd, this, true);
            return true;
        }
        if (presentation.getStep() === 1) {
            state.clone = presentation.cloneTarget(target);
            if (!state.clone || !cc.isValid(state.clone)) {
                this.clearStep();
                return false;
            }
            const button = state.clone.getComponent(cc.Button) || state.clone.addComponent(cc.Button);
            button.enabled = true;
            button.interactable = true;
            button.clickEvents = [];
            state.clone.off('click');
            state.clone.on('click', this.onTargetClick, this);
            presentation.playHand(state.clone);
            return true;
        }
        presentation.close();
        return true;
    }

    public clearStep(): void {
        this.node.off(cc.Node.EventType.TOUCH_END, this.onIntroTouchEnd, this, true);
        const state = this.state;
        this.state = undefined;
        if (!state) {
            return;
        }
        state.presentation.hideHand();
        if (state.mask && cc.isValid(state.mask)) {
            state.mask.targetOff(this);
        }
        if (state.clone && cc.isValid(state.clone)) {
            state.clone.targetOff(this);
            state.clone.destroy();
        }
    }

    protected onDestroy(): void {
        this.clearStep();
        super.onDestroy();
    }

    private onIntroTouchEnd(event: cc.Event.EventTouch): void {
        if (this.state?.presentation.getStep() === 0) {
            event.stopPropagation();
            this.onNextStep();
        }
    }

    private onNextStep(): void {
        const step = this.state?.presentation.getStep();
        if (step === 0) {
            if (!GuideTapGuard.tryBegin()) return;
            this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext, { id: GuideTriggerFireDetailID, expectedStep: step });
        }
    }

    private onTargetClick(): void {
        const state = this.state;
        if (!state || state.presentation.getStep() !== 1) {
            return;
        }
        if (state.completionStage === 'submitting' || state.completionStage === 'clicking') {
            return;
        }
        if (state.completionStage === 'retry') {
            this.submitCompletion();
            return;
        }
        const button = state.target.getComponent(cc.Button);
        if (!button || !button.enabled || !button.interactable) {
            state.presentation.close();
            return;
        }
        state.completionStage = 'clicking';
        state.target.emit('click', button);
        if (this.state === state && state.completionStage === 'clicking') {
            state.presentation.close();
        }
    }

    private onFirstItemSelected(data?: { node: cc.Node; target: cc.Node }): void {
        const state = this.state;
        if (
            !state ||
            state.presentation.getStep() !== 1 ||
            state.completionStage !== 'clicking' ||
            data?.node !== state.detail ||
            data.target !== state.target
        ) {
            return;
        }
        this.submitCompletion();
    }

    private submitCompletion(): void {
        const state = this.state;
        if (!state) {
            return;
        }
        state.completionStage = 'submitting';
        if (!this.guideModel.netGuideTrigger(GuideTriggerFireDetailID)) {
            state.completionStage = 'retry';
        }
    }

    private onGuideFinished(result?: GuideTriggerRequestResult): void {
        const state = this.state;
        if (!state || state.completionStage !== 'submitting' || Number(result?.id) !== GuideTriggerFireDetailID) {
            return;
        }
        if (!result || !result.success) {
            state.completionStage = 'retry';
            return;
        }
        state.presentation.close();
    }

    private onDetailClosed(detail: cc.Node): void {
        if (this.state?.detail === detail) {
            this.state.presentation.close();
        }
    }
}
