import { ModelName } from '../../Config/Constant';
import type MapDataModel from '../../DataModel/MapDataModel';
import DataManager from '../../Manager/DataManager';
import MainBuildAccess from '../MainBuildAccess';
import type MainBuildControl from '../MainBuildControl';
import type MapBuild from '../MapBuild';
import type BuildMoveController from './BuildMoveController';

const enum BuildTouchInputState {
    Idle,
    ControlPressed,
    BuildPressed,
    MovingBuild,
    PlacingBuild,
}

type BuildTouchInputPort = {
    getSelectedBuild: () => MapBuild | null;
    setSelectedBuild: (build: MapBuild | null) => void;
    hasPlacingBuild: () => boolean;
    isTouchOnPlacePreview: (location: cc.Vec2) => boolean;
    isGuidePlacementDragLocked: () => boolean;
    isTouchOnControl: (location: cc.Vec2) => boolean;
    isWorldPositionCoveredByLockedCloud: (location: cc.Vec2) => boolean;
    beginPlaceDrag: (location: cc.Vec2) => void;
    updatePlacePreview: (location: cc.Vec2) => void;
    settlePlacePreview: (location: cc.Vec2) => void;
    clearSelectedBuild: () => void;
    selectBuild: (build: MapBuild) => void;
    refreshBuyBuildButtons: () => void;
    hideBuyBuildButtons: () => void;
    getMainBuildControl: () => MainBuildControl | null;
    resetPlaceDragGridOffset: () => void;
};

// 将地图触摸事件解析为选中、拖动和摆放操作，保持单一的输入状态来源。
export default class BuildTouchInputController {
    private readonly port: BuildTouchInputPort;
    private readonly buildMoveController: BuildMoveController;
    private touchBuild: MapBuild | null = null;
    private dragGridOffset: cc.Vec2 | null = null;
    private startTouchLocation = cc.v2();
    private inputState = BuildTouchInputState.Idle;
    private readonly dragThreshold = 8;

    constructor(options: { port: BuildTouchInputPort; buildMoveController: BuildMoveController }) {
        this.port = options.port;
        this.buildMoveController = options.buildMoveController;
    }

    public onTouchStart(event: cc.Event.EventTouch): boolean {
        const location = event.getLocation();
        this.startTouchLocation = cc.v2(location.x, location.y);
        this.touchBuild = null;
        this.dragGridOffset = null;
        this.inputState = BuildTouchInputState.Idle;

        if (this.port.isTouchOnControl(location)) {
            this.inputState = BuildTouchInputState.ControlPressed;
            return true;
        }

        if (this.port.hasPlacingBuild()) {
            if (this.port.isGuidePlacementDragLocked()) {
                return true;
            }
            if (!this.port.isTouchOnPlacePreview(location)) {
                return false;
            }

            this.inputState = BuildTouchInputState.PlacingBuild;
            this.port.beginPlaceDrag(location);
            return true;
        }

        const selectedBuild = this.port.getSelectedBuild();
        const touchesSelectedMovePreview =
            selectedBuild &&
            selectedBuild.isValid &&
            selectedBuild.isMoveMode() &&
            selectedBuild.containsWorldPoint(location);
        if (selectedBuild && selectedBuild.isValid && selectedBuild.isMoveMode() && !touchesSelectedMovePreview) {
            return false;
        }
        if (!touchesSelectedMovePreview && this.port.isWorldPositionCoveredByLockedCloud(location)) {
            return false;
        }

        const build = this.buildMoveController.findBuildAt(location, selectedBuild);
        if (build) {
            this.inputState = BuildTouchInputState.BuildPressed;
            const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
            if (mapModel && MainBuildAccess.isBuildCoveredByLockedArea(mapModel, build.getData())) {
                this.port.clearSelectedBuild();
                return true;
            }

            this.port.selectBuild(build);
            if (build.isMoveMode()) {
                const offset = this.buildMoveController.getDragGridOffset(build, location);
                if (offset) {
                    this.touchBuild = build;
                    this.dragGridOffset = offset;
                }
            }

            return true;
        }

        return false;
    }

    public onTouchMove(event: cc.Event.EventTouch): boolean {
        if (this.port.isGuidePlacementDragLocked()) {
            return true;
        }

        const location = event.getLocation();
        if (this.inputState === BuildTouchInputState.PlacingBuild) {
            this.port.updatePlacePreview(location);
            return true;
        }

        if (!this.touchBuild) {
            return this.inputState === BuildTouchInputState.ControlPressed;
        }

        if (
            this.inputState !== BuildTouchInputState.MovingBuild &&
            this.getTouchDistance(location) < this.dragThreshold
        ) {
            return true;
        }

        if (this.inputState !== BuildTouchInputState.MovingBuild) {
            this.port.getMainBuildControl()?.hide();
        }

        if (!this.dragGridOffset) {
            return true;
        }

        this.inputState = BuildTouchInputState.MovingBuild;
        this.buildMoveController.moveBuildPreview(this.touchBuild, this.dragGridOffset, location);
        this.port.setSelectedBuild(this.touchBuild);
        this.port.refreshBuyBuildButtons();
        return true;
    }

    public onTouchEnd(event: cc.Event.EventTouch): boolean {
        if (this.port.isGuidePlacementDragLocked()) {
            this.resetTouchState();
            return true;
        }

        const location = event.getLocation();
        if (this.inputState === BuildTouchInputState.PlacingBuild) {
            this.port.settlePlacePreview(location);
            this.resetTouchState();
            return true;
        }

        if (!this.touchBuild) {
            const handled = this.inputState === BuildTouchInputState.ControlPressed;
            this.resetTouchState();
            return handled;
        }

        if (this.inputState === BuildTouchInputState.MovingBuild) {
            this.port.setSelectedBuild(this.touchBuild);
            this.touchBuild.setSelected(true);
            this.port.refreshBuyBuildButtons();
        }

        this.resetTouchState();
        return true;
    }

    public onTouchCancel(_event: cc.Event.EventTouch): boolean {
        if (this.port.isGuidePlacementDragLocked()) {
            this.resetTouchState();
            return true;
        }

        if (this.inputState === BuildTouchInputState.PlacingBuild) {
            this.resetTouchState();
            return true;
        }

        if (this.touchBuild && this.inputState === BuildTouchInputState.MovingBuild) {
            if (this.touchBuild.isValid) {
                this.touchBuild.restorePosition();
                this.touchBuild.setSelected(true);
                this.port.getMainBuildControl()?.showForBuild(this.touchBuild);
                this.port.hideBuyBuildButtons();
            }
            this.resetTouchState();
            return true;
        }

        this.resetTouchState();
        return false;
    }

    public onBuildDeleted(gitemid: number): void {
        if (!this.touchBuild || this.touchBuild.gitemid !== gitemid) {
            return;
        }

        this.touchBuild = null;
        this.dragGridOffset = null;
        this.inputState = BuildTouchInputState.Idle;
    }

    public shouldBlockMapTouch(): boolean {
        return (
            this.inputState === BuildTouchInputState.ControlPressed ||
            this.inputState === BuildTouchInputState.MovingBuild ||
            this.inputState === BuildTouchInputState.PlacingBuild ||
            this.touchBuild !== null ||
            this.port.isGuidePlacementDragLocked()
        );
    }

    public dispose(): void {
        this.resetTouchState();
    }

    private resetTouchState(): void {
        this.touchBuild = null;
        this.dragGridOffset = null;
        this.inputState = BuildTouchInputState.Idle;
        this.port.resetPlaceDragGridOffset();
    }
    private getTouchDistance(location: cc.Vec2): number {
        const dx = location.x - this.startTouchLocation.x;
        const dy = location.y - this.startTouchLocation.y;
        return Math.sqrt(dx * dx + dy * dy);
    }
}
