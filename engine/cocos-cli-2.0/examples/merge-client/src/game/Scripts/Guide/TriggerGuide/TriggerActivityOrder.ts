import { UIManager } from '../../../FrameWork/manager/UIManager';
import GuideTapGuard from '../GuideTapGuard';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import {
    GuideActivityOrderActions,
    GuideTriggerCoinRaceGameID,
    GuideTriggerOrderListActionID,
    ModelName,
} from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import { ActivityType } from '../../Config/UIName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import type GameDataModel from '../../DataModel/GameDataModel';
import type { GuideTriggerRequestResult } from '../../DataModel/GuideDataModel';
import { getOrderContentEntryActive } from '../../Game/activityWork';
import DataManager from '../../Manager/DataManager';

export interface ActivityOrderGuidePresentation {
    root: cc.Node;
    showMask(): void;
    centerTarget(node: cc.Node): void;
    cloneTarget(node: cc.Node): cc.Node | undefined;
    close(): void;
}

type ActivityOrderGuideState = {
    id: number;
    phase: 'showing' | 'closing' | 'submitting';
    presentation?: ActivityOrderGuidePresentation;
    clone?: cc.Node;
};

// Owned by UIGame, so completion can wait for the guide view's actual destruction.
export default class TriggerActivityOrder extends UIComponent {
    private state?: ActivityOrderGuideState;
    private guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
    private activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
    private gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;

    onLoad(): void {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGameGuide_Closed, this.onGuideClosed, this);
        this.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onRequestFinished, this);
    }

    public isCompleting(): boolean {
        return !!this.state && this.state.phase !== 'showing';
    }

    public getTarget(id: number): cc.Node | undefined {
        if (!GuideActivityOrderActions[id]) {
            return undefined;
        }
        if (id === GuideTriggerOrderListActionID) {
            const orderGroup = this.getChildByUrl('orderScroll/view/content/orderGroup');
            const orderGuids = new Set((this.gameModel.orderData || []).map(order => Number(order['guid'] || 0)));
            return orderGroup?.children.some(
                node =>
                    cc.isValid(node) &&
                    getOrderContentEntryActive(node) &&
                    orderGuids.has(Number((node as cc.Node & { __orderGuid?: number }).__orderGuid || 0)),
            )
                ? orderGroup
                : undefined;
        }
        const value = this.guideModel.getGuideTriggerStepData(id, 1)?.value;
        if (!value) {
            return undefined;
        }
        const content = this.getChildByUrl('orderScroll/view/content');
        const target = content?.getChildByName(String(value));
        if (!target || !cc.isValid(target, true) || !getOrderContentEntryActive(target)) {
            return undefined;
        }
        if (id === GuideTriggerCoinRaceGameID && !this.isCoinRaceTargetReady(target)) {
            const entryData = this.activityModel.getEntryData(ActivityType.CoinRace);
            if (entryData) {
                this.emitUI(UIEventName.UIActivity_gameEntryUpdate, entryData);
            }
            return undefined;
        }
        return target;
    }

    private isCoinRaceTargetReady(target: cc.Node): boolean {
        const character = target.getChildByName('Bg')?.getChildByName('coinRaceJiaose5');
        return (
            !!character &&
            cc.isValid(character, true) &&
            character.activeInHierarchy &&
            character.children.some(child => cc.isValid(child, true) && child.active)
        );
    }

    public show(id: number, presentation: ActivityOrderGuidePresentation): boolean {
        if (this.isCompleting()) {
            presentation.close();
            return true;
        }
        this.clearPresentation();
        if (this.guideModel.getPendingActivityOrderGuide() !== id) {
            presentation.close();
            return true;
        }
        const target = this.getTarget(id);
        if (!target) {
            return false;
        }
        presentation.showMask();
        presentation.centerTarget(target);
        const clone = presentation.cloneTarget(target);
        if (!clone || !cc.isValid(clone, true)) {
            clone?.destroy();
            return false;
        }
        this.state = { id, phase: 'showing', presentation, clone };
        presentation.root.on(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this, true);
        return true;
    }

    public clearPresentation(root?: cc.Node): void {
        const state = this.state;
        const presentation = state?.presentation;
        if (!state || (root && presentation?.root !== root)) {
            return;
        }
        if (presentation && cc.isValid(presentation.root)) {
            presentation.root.off(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this, true);
        }
        if (state.clone && cc.isValid(state.clone)) {
            state.clone.destroy();
        }
        state.clone = undefined;
        state.presentation = undefined;
        if (state.phase === 'showing') {
            this.state = undefined;
        }
    }

    private onTouchEnd(event: cc.Event.EventTouch): void {
        const state = this.state;
        if (!state || state.phase !== 'showing') {
            return;
        }
        event.stopPropagationImmediate();
        if (!GuideTapGuard.tryBegin()) return;
        state.phase = 'closing';
        state.presentation?.close();
    }

    private onGuideClosed(): void {
        const state = this.state;
        if (!state || state.phase !== 'closing' || !cc.isValid(this.node, true)) {
            return;
        }
        state.phase = 'submitting';
        this.clearPresentation();
        if (!this.guideModel.netGuideTrigger(state.id, this.guideModel.buildGuideAction(state.id))) {
            this.state = undefined;
        }
    }

    private onRequestFinished(result?: GuideTriggerRequestResult): void {
        const state = this.state;
        if (!state || state.phase !== 'submitting' || result?.id !== state.id) {
            return;
        }
        this.state = undefined;
        if (result.success && this.guideModel.consumePopupSleepGuide(state.id)) {
            UIManager.Instance.endPopSleep();
        }
    }

    protected onDestroy(): void {
        this.clearPresentation();
        this.state = undefined;
        super.onDestroy();
    }
}
