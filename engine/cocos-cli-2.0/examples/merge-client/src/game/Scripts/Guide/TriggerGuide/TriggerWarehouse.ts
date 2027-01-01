import { UIManager } from '../../../FrameWork/manager/UIManager';
import GuideTapGuard from '../GuideTapGuard';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { GuideTriggerWarehouseID, ModelName, UIEventNameM } from '../../Config/Constant';
import type { GameGuideBoardCell } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type GameDataModel from '../../DataModel/GameDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import type { GuideTriggerRequestResult } from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';

export interface WarehouseGuidePresentation {
    getStep(): number;
    showMask(): cc.Node | undefined;
    showCutout(nodes: cc.Node[]): boolean;
    cloneTarget(node: cc.Node): cc.Node | undefined;
    playHand(source: cc.Node, destination?: cc.Node): void;
    hideHand(): void;
    targetLoadFailed(): void;
    close(): void;
}

type WarehouseGuideTarget = { coord: GameGuideBoardCell; gitemid: number; node: cc.Node };
type WarehouseGuideState = {
    presentation: WarehouseGuidePresentation;
    gameNode: cc.Node;
    bottom: cc.Node;
    warehouse: cc.Node;
    clone?: cc.Node;
    mask?: cc.Node;
    target?: WarehouseGuideTarget;
    completionStage: 'idle' | 'openingWarehouse' | 'submitting';
    targetReadyChecks: number;
};

export default class TriggerWarehouse extends UIComponent {
    private static readonly TargetReadyMaxAttempts = 3;
    private static readonly TargetReadyRetryInterval = 1;
    private state?: WarehouseGuideState;
    private gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    private guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;

    onLoad(): void {
        super.onLoad();
        this.addUIEventListener(UIEventNameM.GAMECHANGE, this.onBoardChanged, this);
        this.addUIEventListener(UIEventName.UIGame_setBottomDetail, this.onBoardChanged, this);
        this.addUIEventListener(UIEventName.UIGame_WarehousePutSuccess, this.onWarehousePutFinished, this);
        this.addUIEventListener(UIEventName.UIGame_setWarehouseButtonState, this.onWarehouseStateChanged, this);
        this.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onGuideFinished, this);
    }

    public showStep(presentation: WarehouseGuidePresentation): boolean {
        this.clearStep();
        const gameNode = UIManager.Instance.GetUIView(UIName.UIGame);
        const bottom = gameNode?.getChildByName('bottom');
        const warehouse = bottom?.getChildByName('warehouse');
        if (!gameNode || !bottom || !warehouse?.activeInHierarchy) {
            return false;
        }
        this.state = { presentation, gameNode, bottom, warehouse, completionStage: 'idle', targetReadyChecks: 0 };
        if (presentation.getStep() === 1) {
            const board = gameNode.getChildByName('Root')?.getChildByName('Board');
            if (!board) {
                this.clearStep();
                return false;
            }
            if (!presentation.showCutout([board, bottom])) {
                this.clearStep();
                return false;
            }
            this.forEachTouchType(eventType => bottom.on(eventType, this.onBottomTouch, this, true));
            this.refreshTarget();
            return true;
        }
        const state = this.state;
        state.mask = presentation.showMask();
        state.clone = presentation.cloneTarget(warehouse);
        if (!state.mask || !state.clone) {
            this.clearStep();
            return false;
        }
        if (presentation.getStep() === 0) {
            state.mask.on('click', this.onIntroClick, this);
            return true;
        }
        const button = state.clone.getComponent(cc.Button) || state.clone.addComponent(cc.Button);
        button.enabled = true;
        button.interactable = true;
        button.clickEvents = [];
        state.clone.off('click');
        state.clone.on('click', this.onWarehouseClick, this);
        presentation.playHand(state.clone);
        return true;
    }

    public clearStep(): void {
        this.unschedule(this.refreshTarget);
        const state = this.state;
        this.state = undefined;
        if (!state) {
            return;
        }
        state.presentation.hideHand();
        if (cc.isValid(state.bottom)) {
            this.forEachTouchType(eventType => state.bottom.off(eventType, this.onBottomTouch, this, true));
        }
        if (state.mask && cc.isValid(state.mask)) {
            state.mask.off('click', this.onIntroClick, this);
        }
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

    private onIntroClick(): void {
        if (this.state?.presentation.getStep() === 0) {
            if (!GuideTapGuard.tryBegin()) return;
            this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext, { id: GuideTriggerWarehouseID });
        }
    }

    private onWarehousePutFinished(): void {
        if (this.state?.presentation.getStep() === 1) {
            this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext, { id: GuideTriggerWarehouseID });
        }
    }

    private onWarehouseClick(): void {
        const state = this.state;
        if (!state || state.presentation.getStep() !== 2 || state.completionStage !== 'idle') {
            return;
        }
        const warehouseView = UIManager.Instance.GetUIView(UIName.UIWarehouse);
        if (warehouseView && cc.isValid(warehouseView) && warehouseView.activeInHierarchy) {
            state.completionStage = 'openingWarehouse';
            this.onWarehouseStateChanged(true);
            return;
        }
        if (!cc.isValid(state.warehouse)) {
            state.presentation.close();
            return;
        }
        state.completionStage = 'openingWarehouse';
        state.warehouse.emit('click');
    }

    private onWarehouseStateChanged(isOpen: boolean): void {
        const state = this.state;
        if (!state || state.presentation.getStep() !== 2 || state.completionStage !== 'openingWarehouse') {
            return;
        }
        if (!isOpen) {
            state.completionStage = 'idle';
            return;
        }
        state.completionStage = 'submitting';
        if (!this.guideModel.netGuideTrigger(GuideTriggerWarehouseID)) {
            state.completionStage = 'idle';
        }
    }

    private onGuideFinished(result?: GuideTriggerRequestResult): void {
        const state = this.state;
        if (
            !state ||
            state.presentation.getStep() !== 2 ||
            state.completionStage !== 'submitting' ||
            result?.id !== GuideTriggerWarehouseID
        ) {
            return;
        }
        if (!result.success) {
            state.completionStage = 'idle';
            return;
        }
        state.presentation.close();
    }

    private onBoardChanged(): void {
        const state = this.state;
        if (!state || state.presentation.getStep() !== 1) {
            return;
        }
        state.targetReadyChecks = 0;
        this.unschedule(this.refreshTarget);
        this.scheduleOnce(this.refreshTarget, 0);
    }

    private refreshTarget(): void {
        const state = this.state;
        if (!state || state.presentation.getStep() !== 1) {
            return;
        }
        const candidates: WarehouseGuideTarget[] = [];
        const clickCells: GameGuideBoardCell[] = [];
        const dragCells: GameGuideBoardCell[] = [];
        this.gameModel.getBoard().forEach((row, rowIndex) => {
            row.forEach((cell, columnIndex) => {
                if (
                    !cell ||
                    Number(cell.mask || 0) !== 0 ||
                    Number(cell.shade || 0) !== 0 ||
                    this.gameModel.isPendingBoardActionCell(columnIndex, rowIndex)
                ) {
                    return;
                }
                const coord = { x: columnIndex, y: rowIndex };
                if (!cell.item) {
                    dragCells.push(coord);
                    return;
                }
                if (!this.gameModel.canStoreBoardPiece(cell) || Number(cell.gitemid || 0) <= 0) {
                    return;
                }
                clickCells.push(coord);
                dragCells.push(coord);
                const node = this.getPieceNode(state.gameNode, coord);
                if (!node || !cc.isValid(node) || !node.activeInHierarchy) {
                    return;
                }
                candidates.push({ coord, gitemid: cell.gitemid, node });
            });
        });
        this.guideModel.setGuideInteractionRule({
            clickCells: clickCells.length > 0 ? clickCells : [{ x: -1, y: -1 }],
            dragCells,
            warehouseEnabled: true,
            selectionOnly: true,
        });
        if (candidates.length === 0) {
            state.target = undefined;
            state.presentation.hideHand();
            state.targetReadyChecks++;
            if (state.targetReadyChecks >= TriggerWarehouse.TargetReadyMaxAttempts) {
                state.presentation.targetLoadFailed();
                return;
            }
            this.unschedule(this.refreshTarget);
            this.scheduleOnce(this.refreshTarget, TriggerWarehouse.TargetReadyRetryInterval);
            return;
        }
        state.targetReadyChecks = 0;
        const previous = state.target;
        const current = candidates.find(
            target =>
                target.gitemid === previous?.gitemid &&
                target.coord.x === previous.coord.x &&
                target.coord.y === previous.coord.y &&
                target.node === previous.node,
        );
        if (current) {
            return;
        }
        state.target = candidates.find(target => target.gitemid !== previous?.gitemid) || candidates[0];
        state.presentation.playHand(state.target.node, state.warehouse);
    }

    private getPieceNode(gameNode: cc.Node, coord: GameGuideBoardCell): cc.Node | undefined {
        const group = gameNode
            .getChildByName('Root')
            ?.getChildByName('Board')
            ?.getChildByName('items')
            ?.getChildByName(`group${coord.y}`);
        const cellNode = group?.getChildByName(`piece${coord.x + 1}`) || group?.children[coord.x];
        return cellNode?.children.find(child => /itemc/i.test(child.name));
    }

    private onBottomTouch(event: cc.Event.EventTouch): void {
        const state = this.state;
        if (!state || state.presentation.getStep() !== 1) {
            return;
        }
        const buttons = state.bottom.getChildByName('btnNode');
        let target = event.target as cc.Node;
        while (target && target !== state.bottom) {
            if (target.parent === state.bottom && target.name === 'revoke') {
                return;
            }
            if (target.parent === buttons && (target.name === 'sell' || target.name === 'del')) {
                return;
            }
            target = target.parent;
        }
        event.stopPropagationImmediate();
    }

    private forEachTouchType(callback: (eventType: string) => void): void {
        [
            cc.Node.EventType.TOUCH_START,
            cc.Node.EventType.TOUCH_MOVE,
            cc.Node.EventType.TOUCH_END,
            cc.Node.EventType.TOUCH_CANCEL,
        ].forEach(callback);
    }
}
