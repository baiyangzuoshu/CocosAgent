import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { GuideTriggerFactoryID, ModelName } from '../../Config/Constant';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type GameDataModel from '../../DataModel/GameDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';
import UIUtil from '../../UI/Util/UIUtil';
import GuideTapGuard from '../GuideTapGuard';

interface FactoryGuidePresentation {
    getStep(): number;
    showMask(name: 'maskNull' | 'maskB'): cc.Node | undefined;
    cloneTarget(node: cc.Node): cc.Node | undefined;
    playHand(node: cc.Node): void;
    hideHand(): void;
    close(): void;
}

type FactoryGuideState = {
    presentation: FactoryGuidePresentation;
    mask: cc.Node;
    clone?: cc.Node;
    target?: cc.Node;
    openingWarehouse: boolean;
};

/** 触发引导 47。前两步只操作克隆按钮，介绍页上报后等待玩家关闭。 */
export default class TriggerFactory extends UIComponent {
    private state?: FactoryGuideState;
    private gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    private guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;

    onLoad(): void {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGame_WarehouseReady, this.onWarehouseReady, this);
        this.addUIEventListener(UIEventName.UIGame_setWarehouseButtonState, this.onWarehouseStateChanged, this);
        this.addUIEventListener(UIEventName.UIGame_factoryOpenChanged, this.onFactoryOpenChanged, this);
    }

    public showStep(presentation: FactoryGuidePresentation): boolean {
        this.clearStep();
        const step = presentation.getStep();
        if (!this.gameModel.factoryOpen || step < 0 || step > 2) return false;
        // 排队、加载或等待仓库按钮时可能插入新弹窗。退回棋盘候选队列，不消费 47。
        if (
            step === 0 &&
            (UIManager.Instance.hasPendingPopup() || !UIUtil.isOnlyUIView([UIName.UIGame, UIName.UIGameGuide]))
        ) {
            presentation.close();
            this.emitUI(UIEventName.UIGameGuide_OpenFailed, { id: GuideTriggerFactoryID });
            return false;
        }
        const mask = presentation.showMask(step === 2 ? 'maskNull' : 'maskB');
        if (!mask || !cc.isValid(mask, true)) return false;
        const popup = UIManager.Instance.GetUIView(UIName.UIWarehouse);
        if (step === 2) {
            if (!popup?.getChildByName('bg2')?.activeInHierarchy) return false;
            this.state = { presentation, mask, openingWarehouse: false };
            mask.on('click', this.onDismiss, this);
            this.node.on(cc.Node.EventType.TOUCH_END, this.onDismissTouch, this, true);
            this.guideModel.netGuideTrigger(GuideTriggerFactoryID);
            return true;
        }

        const target = step === 0
            ? UIManager.Instance.GetUIView(UIName.UIGame)?.getChildByName('bottom')?.getChildByName('warehouse')
            : popup?.getChildByName('layout')?.getChildByName('useBtn');
        if (!target?.activeInHierarchy || !cc.isValid(target, true)) return false;
        const clone = presentation.cloneTarget(target);
        if (!clone || !cc.isValid(clone, true)) return false;
        this.state = { presentation, mask, target, clone, openingWarehouse: false };
        const button = clone.getComponent(cc.Button) || clone.addComponent(cc.Button);
        button.enabled = true;
        button.interactable = true;
        button.clickEvents = [];
        clone.off('click');
        clone.on('click', this.onTargetClick, this);
        presentation.playHand(clone);
        return true;
    }

    private onTargetClick(): void {
        const state = this.state;
        if (!state || state.openingWarehouse || !this.gameModel.factoryOpen) return;
        const target = state.target;
        if (!target?.activeInHierarchy || !cc.isValid(target, true)) return;
        const step = state.presentation.getStep();
        if (step === 0) {
            state.openingWarehouse = true;
            this.emitUI(UIControllerName.UIWarehouse);
            return;
        }
        if (step !== 1) return;
        target.emit('click', target.getComponent(cc.Button));
        const page = UIManager.Instance.GetUIView(UIName.UIWarehouse)?.getChildByName('bg2');
        if (this.state === state && page?.activeInHierarchy) {
            this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext, { id: GuideTriggerFactoryID, expectedStep: step });
        }
    }

    private onWarehouseReady(): void {
        const state = this.state;
        if (!state?.openingWarehouse || state.presentation.getStep() !== 0) return;
        this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext, { id: GuideTriggerFactoryID, expectedStep: 0 });
    }

    private onWarehouseStateChanged(isOpen: boolean): void {
        const state = this.state;
        if (!state || isOpen) return;
        if (state.presentation.getStep() === 0) state.openingWarehouse = false;
        else state.presentation.close();
    }

    private onFactoryOpenChanged(): void {
        if (!this.gameModel.factoryOpen) this.state?.presentation.close();
    }

    private onDismissTouch(event: cc.Event.EventTouch): void {
        event.stopPropagation();
        this.onDismiss();
    }

    private onDismiss(): void {
        const state = this.state;
        if (state?.presentation.getStep() !== 2) return;
        if (GuideTapGuard.tryBegin()) state.presentation.close();
    }

    public clearStep(): void {
        const state = this.state;
        this.state = undefined;
        if (!state) return;
        this.node.off(cc.Node.EventType.TOUCH_END, this.onDismissTouch, this, true);
        state.presentation.hideHand();
        if (cc.isValid(state.mask)) state.mask.targetOff(this);
        if (state.clone && cc.isValid(state.clone)) {
            state.clone.targetOff(this);
            state.clone.destroy();
        }
        this.guideModel.clearGuideInteractionRule();
    }

    protected onDestroy(): void {
        this.clearStep();
        super.onDestroy();
    }
}
