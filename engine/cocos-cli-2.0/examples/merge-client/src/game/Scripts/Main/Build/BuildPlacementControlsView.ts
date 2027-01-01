import { LayerZIndex } from '../../Config/Constant';
import type MapBuild from '../MapBuild';

type BuildPlacementControlsViewOptions = {
    ownerNode: cc.Node;
    addButtonListener: (path: string, callback: () => void) => void;
    onDelete: () => void;
    onConfirm: () => void;
    onConfirmOff: () => void;
    getControlWorldPosition: () => cc.Vec2;
};

type BuildPlacementControlsState = {
    hasPlacementPreview: boolean;
    selectedBuild: MapBuild | null;
    guidePlacementLocked: boolean;
    zoomActive: boolean;
    zoomCompleted: boolean;
    canPlace: boolean;
    canConfirm: boolean;
};

// 负责 buyBuild 控件节点、按钮状态、确认区域坐标和锚点跟随。
export default class BuildPlacementControlsView {
    private readonly ownerNode: cc.Node;
    private readonly addButtonListener: BuildPlacementControlsViewOptions['addButtonListener'];
    private readonly onDelete: () => void;
    private readonly onConfirm: () => void;
    private readonly onConfirmOff: () => void;
    private readonly getControlWorldPosition: () => cc.Vec2;
    private buyBuildNode: cc.Node | null = null;

    constructor(options: BuildPlacementControlsViewOptions) {
        this.ownerNode = options.ownerNode;
        this.addButtonListener = options.addButtonListener;
        this.onDelete = options.onDelete;
        this.onConfirm = options.onConfirm;
        this.onConfirmOff = options.onConfirmOff;
        this.getControlWorldPosition = options.getControlWorldPosition;
    }

    public initialize(): void {
        this.buyBuildNode = this.ownerNode.getChildByName('buyBuild');
        if (this.buyBuildNode) {
            this.buyBuildNode.active = false;
            this.buyBuildNode.zIndex = LayerZIndex.BuildPreview;
        }

        this.ensureButton('zjm_btn_delete');
        this.ensureButton('zjm_btn_chekon');
        this.ensureButton('zjm_btn_chekoff');
        this.addButtonListener('buyBuild/zjm_btn_delete', this.onDelete);
        this.addButtonListener('buyBuild/zjm_btn_chekon', this.onConfirm);
        this.addButtonListener('buyBuild/zjm_btn_chekoff', this.onConfirmOff);
    }

    public refresh(state: BuildPlacementControlsState): void {
        if (!this.buyBuildNode) {
            return;
        }

        const selectedMoveBuild =
            state.selectedBuild && state.selectedBuild.isValid && state.selectedBuild.isMoveMode();
        const visible = state.hasPlacementPreview || !!selectedMoveBuild;
        this.buyBuildNode.active = visible;
        if (!visible) {
            return;
        }

        this.buyBuildNode.zIndex = LayerZIndex.BuildPreview;
        const localPosition = this.ownerNode.convertToNodeSpaceAR(this.getControlWorldPosition());
        this.buyBuildNode.setPosition(localPosition);

        const deleteNode = this.buyBuildNode.getChildByName('zjm_btn_delete');
        const checkOnNode = this.buyBuildNode.getChildByName('zjm_btn_chekon');
        const checkOffNode = this.buyBuildNode.getChildByName('zjm_btn_chekoff');
        const waitingForBuildZoom = state.hasPlacementPreview && state.zoomActive && !state.zoomCompleted;
        if (deleteNode) {
            const showDelete = !state.guidePlacementLocked;
            deleteNode.active = showDelete;
            const deleteButton = deleteNode.getComponent(cc.Button);
            if (deleteButton) {
                deleteButton.interactable = showDelete;
            }
        }
        if (checkOffNode) {
            checkOffNode.active = waitingForBuildZoom ? !state.canPlace : !state.canConfirm;
            const checkOffButton = checkOffNode.getComponent(cc.Button);
            if (checkOffButton) {
                checkOffButton.interactable = checkOffNode.active && !waitingForBuildZoom;
            }
        }
        if (checkOnNode) {
            checkOnNode.active = waitingForBuildZoom ? state.canPlace : state.canConfirm;
            const checkOnButton = checkOnNode.getComponent(cc.Button);
            if (checkOnButton) {
                checkOnButton.interactable = state.canConfirm;
            }
        }
    }

    public hide(): void {
        if (this.buyBuildNode) {
            this.buyBuildNode.active = false;
        }
    }

    public isTouchOnControl(location: cc.Vec2): boolean {
        return !!(
            this.buyBuildNode &&
            this.buyBuildNode.activeInHierarchy &&
            this.buyBuildNode.getBoundingBoxToWorld().contains(location)
        );
    }

    public getConfirmWorldRect(): cc.Rect | null {
        if (!this.buyBuildNode || !this.buyBuildNode.activeInHierarchy) {
            return null;
        }

        const checkOnNode = this.buyBuildNode.getChildByName('zjm_btn_chekon');
        const checkOffNode = this.buyBuildNode.getChildByName('zjm_btn_chekoff');
        const buttonNode =
            checkOnNode && checkOnNode.activeInHierarchy
                ? checkOnNode
                : checkOffNode && checkOffNode.activeInHierarchy
                  ? checkOffNode
                  : this.buyBuildNode;
        return buttonNode.getBoundingBoxToWorld();
    }

    private ensureButton(name: string): void {
        const node = this.buyBuildNode ? this.buyBuildNode.getChildByName(name) : null;
        if (node && !node.getComponent(cc.Button)) {
            node.addComponent(cc.Button);
        }
    }
}
