import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { MapScaleConfig } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { TBBuilding } from '../Config/JsonTypes';
import BuildTouch from './BuildTouch';
import MainBuildControl from './MainBuildControl';
import MainWork from './MainWork';
import MapTouch from './MapTouch';
import MapBuild from './MapBuild';
import MapPath from './MapPath';

type GuideBuildFocusOptions = {
    build: TBBuilding;
    gridX: number;
    gridY: number;
    onComplete?: () => void;
};

type GuidePlacementOptions = {
    build: TBBuilding;
    gridX: number;
    gridY: number;
    cancelable?: boolean;
};

type GuidePlacementTargetOptions = {
    buildId: number;
    gridX: number;
    gridY: number;
    cancelable?: boolean;
};

export default class MainTouch extends UIComponent {
    private mapNode!: cc.Node;
    private mapTouch!: MapTouch;
    private buildTouch!: BuildTouch;
    private buildHandledOnStart = false;
    private blockMapForBuildTouch = false;
    private mapInputReady = false;
    private upgradeGuideTouchLocked = false;
    private upgradeGuideInputLocked = false;
    private mainTaskCameraFocusLocked = false;
    private miniAreaRevealCameraLocked = false;
    private readonly buildControlMoveHideThreshold = 8;
    private touchMovedBeyondTapThreshold = false;
    private touchStartLocation = cc.v2();
    private exitStarted = false;

    onLoad() {
        super.onLoad();

        this.mapNode = this.node.getChildByName('map');
        const scrollView = this.mapNode.getComponent(cc.ScrollView);
        if (scrollView) {
            scrollView.enabled = false;
        }

        this.mapTouch = this.addComponent(MapTouch); //地图移动
        this.mapTouch.initData(this.mapNode);

        this.buildTouch = this.addComponent(BuildTouch); //建筑移动
        this.buildTouch.initData(this.mapTouch);

        this.mapNode.on(cc.Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.mapNode.on(cc.Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.mapNode.on(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.mapNode.on(cc.Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
        this.mapNode.on(cc.Node.EventType.MOUSE_WHEEL, this.onMouseWheel, this);
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.addUIEventListener(UIEventName.Map_BuildingsLoading, this.onMainLoading, this);
    }

    protected onDestroy(): void {
        this.prepareSDKExit();
        super.onDestroy();
    }

    private prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.mapInputReady = false;
        if (this.mapNode) {
            this.mapNode.off(cc.Node.EventType.TOUCH_START, this.onTouchStart, this);
            this.mapNode.off(cc.Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
            this.mapNode.off(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this);
            this.mapNode.off(cc.Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
            this.mapNode.off(cc.Node.EventType.MOUSE_WHEEL, this.onMouseWheel, this);
        }
        this.mapTouch?.cancelTouch();
        this.mapTouch?.cancelCameraAnimation();
        if (this.mapTouch) this.mapTouch.enabled = false;
        if (this.buildTouch) this.buildTouch.enabled = false;
        this.resetTouchRouteState();
    }

    public focusGuideBuild(build: TBBuilding, gridX: number, gridY: number): void {
        this.mapTouch.focusToBuildGrid(build, gridX, gridY);
    }

    public focusGuideBuildAnimated(options: GuideBuildFocusOptions): void {
        const { build, gridX, gridY, onComplete } = options;
        this.mapTouch.focusToBuildGridAnimated({ build, gridX, gridY, onComplete });
    }

    public cancelGuideCameraAnimation(): void {
        if (!this.mapTouch || !cc.isValid(this.mapTouch)) {
            return;
        }
        this.mapTouch.cancelCameraAnimation();
    }

    public isMapScaleAnimating(): boolean {
        return !!this.mapTouch && cc.isValid(this.mapTouch) && this.mapTouch.isScaleAnimating();
    }

    public isMapPinching(): boolean {
        return !!this.mapTouch && cc.isValid(this.mapTouch) && this.mapTouch.isPinchingTouch();
    }

    public getInitialMapScale(): number {
        return this.mapTouch.getInitialMapScale();
    }

    public focusGuidePoint(localPoint: cc.Vec2): void {
        this.mapTouch.focusToContentPoint(localPoint);
    }

    public focusGuideLayerPoint(layerNode: cc.Node, localPoint: cc.Vec2): void {
        this.mapTouch.focusToLayerPoint(layerNode, localPoint);
    }

    public focusGuideLayerPointAnimated(layerNode: cc.Node, localPoint: cc.Vec2, onComplete?: () => void): void {
        this.mapTouch.focusToLayerPointAnimated(layerNode, localPoint, onComplete);
    }

    public focusGuideLayerPointAnimatedWithCancel(options: {
        layerNode: cc.Node;
        localPoint: cc.Vec2;
        onComplete: () => void;
        onCancel: () => void;
    }): void {
        this.mapTouch.focusToLayerPointAnimatedWithCancel(options);
    }

    public startGuidePlacement(options: GuidePlacementOptions): void {
        this.buildTouch.startGuidePlacement(options);
    }

    public prepareGuidePlacementTarget(options: GuidePlacementTargetOptions): void {
        this.buildTouch.prepareGuidePlacementTarget(options);
    }

    public cancelGuidePlacement(): void {
        this.buildTouch.cancelPlacingBuild();
    }

    public isBuildPreviewActive(): boolean {
        return this.buildTouch.isBuildPreviewActive();
    }

    public isMapInputReady(): boolean {
        return this.mapInputReady;
    }

    public selectBuildForGuide(target: cc.Node): void {
        const build = target.getComponent(MapBuild);
        if (build) {
            this.buildTouch.selectBuildForGuide(build);
            this.buildHandledOnStart = true;
        }
    }

    public confirmGuidePlacementAtGrid(gridX: number, gridY: number): boolean {
        return this.buildTouch.confirmGuidePlacementAtGrid(gridX, gridY);
    }

    public getBuyBuildConfirmWorldPosition(): cc.Vec2 | null {
        return this.buildTouch.getBuyBuildConfirmWorldPosition();
    }

    public getBuyBuildConfirmWorldRect(): cc.Rect | null {
        return this.buildTouch.getBuyBuildConfirmWorldRect();
    }

    public getGuideBuildPreviewNode(): cc.Node | null {
        return this.buildTouch.getGuideBuildPreviewNode();
    }

    public zoomForBuild(): number {
        return this.mapTouch.zoomForBuild();
    }

    public zoomForGuideBuild(options: GuideBuildFocusOptions): number {
        const { build, gridX, gridY, onComplete } = options;
        return this.mapTouch.zoomForBuildAtGrid({ build, gridX, gridY, onComplete });
    }

    public restoreBuildScale(originalScale: number, onComplete?: () => void, duration?: number): void {
        this.mapTouch.restoreBuildScale(originalScale, onComplete, duration);
    }

    public zoomForTest(scaleDelta: number): void {
        this.mapTouch.zoomForTest(scaleDelta);
    }

    public runAfterBuildZoomCompleted(callback: () => void, waitForNextZoom = false): void {
        this.buildTouch.runAfterBuildZoomCompleted(callback, waitForNextZoom);
    }

    public setUpgradeGuideTouchLocked(active: boolean): void {
        this.upgradeGuideTouchLocked = active;
        if (active) {
            this.mapTouch.cancelTouch();
        }
    }

    public setUpgradeGuideInputLocked(locked: boolean): void {
        this.upgradeGuideInputLocked = locked;
        if (locked) {
            this.mapTouch.cancelTouch();
            this.hideBuildControl();
        }
    }

    public setMainTaskCameraFocusLocked(locked: boolean): void {
        this.mainTaskCameraFocusLocked = locked;
        if (locked) {
            this.mapTouch.cancelTouch();
            this.hideBuildControl();
        }
    }

    public setMiniAreaRevealCameraLocked(locked: boolean): void {
        this.miniAreaRevealCameraLocked = locked;
        if (locked) {
            this.mapTouch.cancelTouch();
            this.hideBuildControl();
        }
    }

    private isCameraFocusLocked(): boolean {
        return this.mainTaskCameraFocusLocked || this.miniAreaRevealCameraLocked;
    }

    private onTouchStart(event: cc.Event.EventTouch): void {
        this.resetTouchRouteState();
        if (this.upgradeGuideInputLocked) {
            this.cancelTouchForUpgradeGuide(event);
            return;
        }

        const location = event.getLocation();
        this.touchStartLocation = cc.v2(location.x, location.y);

        if (this.isCameraFocusLocked()) {
            this.cancelTouchForCameraFocus(event);
            return;
        }

        if (!this.mapInputReady) {
            this.cancelTouchWhileMapLoading(event);
            return;
        }

        if (this.isBuyBuildStrongGuideActive()) {
            this.cancelTouchForStrongGuide(event);
            return;
        }

        if (this.isMultiTouch(event)) {
            this.hideBuildControl();
            this.buildTouch.onTouchCancel(event);
            this.mapTouch.onTouchStart(event);
            return;
        }

        this.buildHandledOnStart = this.buildTouch.onTouchStart(event);
        this.blockMapForBuildTouch = this.buildHandledOnStart && this.buildTouch.shouldBlockMapTouch();

        if (this.blockMapForBuildTouch) {
            this.mapTouch.cancelTouch();
            return;
        }

        this.mapTouch.onTouchStart(event);
    }

    private onTouchMove(event: cc.Event.EventTouch): void {
        if (this.upgradeGuideInputLocked) {
            this.cancelTouchForUpgradeGuide(event);
            return;
        }

        if (this.isCameraFocusLocked()) {
            this.cancelTouchForCameraFocus(event);
            return;
        }

        if (!this.mapInputReady) {
            this.cancelTouchWhileMapLoading(event);
            return;
        }

        if (this.isBuyBuildStrongGuideActive()) {
            this.cancelTouchForStrongGuide(event);
            return;
        }

        if (this.upgradeGuideTouchLocked) {
            return;
        }

        if (this.isMultiTouch(event) || this.mapTouch.isPinchingTouch()) {
            this.hideBuildControl();
            this.buildTouch.onTouchCancel(event);
            this.mapTouch.onTouchMove(event);
            return;
        }

        const buildTouchHandled = this.buildTouch.onTouchMove(event);
        const location = event.getLocation();
        const dx = location.x - this.touchStartLocation.x;
        const dy = location.y - this.touchStartLocation.y;
        const moveDistance = Math.sqrt(dx * dx + dy * dy);
        if (moveDistance >= this.buildControlMoveHideThreshold) {
            this.touchMovedBeyondTapThreshold = true;
        }
        const shouldHideBuildControl = !this.buildHandledOnStart || moveDistance >= this.buildControlMoveHideThreshold;
        if (buildTouchHandled) {
            return;
        }

        if (shouldHideBuildControl) {
            this.hideBuildControl();
        }
        this.mapTouch.onTouchMove(event);
    }

    private hideBuildControl(): void {
        this.node.getComponent(MainBuildControl)?.hide();
    }

    private onTouchEnd(event: cc.Event.EventTouch): void {
        if (this.upgradeGuideInputLocked) {
            this.cancelTouchForUpgradeGuide(event);
            return;
        }

        if (this.isCameraFocusLocked()) {
            this.cancelTouchForCameraFocus(event);
            return;
        }

        if (!this.mapInputReady) {
            this.cancelTouchWhileMapLoading(event);
            return;
        }

        if (this.isBuyBuildStrongGuideActive()) {
            this.cancelTouchForStrongGuide(event);
            return;
        }

        if (this.mapTouch.isPinchingTouch()) {
            this.buildTouch.onTouchCancel(event);
            this.mapTouch.onTouchEnd(event);
            this.resetTouchRouteState();
            return;
        }

        const buildTouchHandled = this.buildTouch.onTouchEnd(event);
        if (buildTouchHandled) {
            this.mapTouch.cancelTouch();
            this.resetTouchRouteState();
            return;
        }

        const isEmptyTap = this.mapTouch.onTouchEnd(event);
        if (this.buildTouch.isPlacementInteractionActive()) {
            this.resetTouchRouteState();
            return;
        }
        const isResidentTapCandidate = !this.buildHandledOnStart && !this.touchMovedBeyondTapThreshold;
        const roleTapHandled =
            isResidentTapCandidate && !!this.node.getComponent(MapPath)?.handleResidentTap(event.getLocation());
        if (roleTapHandled) {
            this.node.getComponent(MainWork)?.onResidentTap();
        } else if (isEmptyTap && !this.buildHandledOnStart) {
            this.buildTouch.clearSelectedBuild();
            this.emitUI(UIEventName.MainTaskGuide_Cancel, { reason: 'emptyMapTap' });
            this.node.getComponent(MainWork)?.onEmptyGroundTap();
        }

        this.resetTouchRouteState();
    }

    private onTouchCancel(event: cc.Event.EventTouch): void {
        if (this.upgradeGuideInputLocked) {
            this.cancelTouchForUpgradeGuide(event);
            return;
        }

        if (this.isCameraFocusLocked()) {
            this.cancelTouchForCameraFocus(event);
            return;
        }

        if (!this.mapInputReady) {
            this.cancelTouchWhileMapLoading(event);
            return;
        }

        if (this.isBuyBuildStrongGuideActive()) {
            this.cancelTouchForStrongGuide(event);
            return;
        }

        this.buildTouch.onTouchCancel(event);
        this.mapTouch.onTouchCancel(event);
        this.resetTouchRouteState();
    }

    private onMouseWheel(event: cc.Event.EventMouse): void {
        if (
            !this.mapInputReady ||
            this.upgradeGuideInputLocked ||
            this.upgradeGuideTouchLocked ||
            this.isCameraFocusLocked() ||
            this.isBuyBuildStrongGuideActive()
        ) {
            event.stopPropagation();
            return;
        }

        const scrollY = event.getScrollY();
        if (scrollY === 0) {
            return;
        }

        event.stopPropagation();
        const scaleDelta = (scrollY / 120) * MapScaleConfig.MouseWheelScalePerNotch;
        const scaleChanged = this.mapTouch.zoomAtWorldPoint(event.getLocation(), scaleDelta);
        if (scaleChanged) {
            this.hideBuildControl();
        }
    }

    private isMultiTouch(event: cc.Event.EventTouch): boolean {
        const touchEvent = event as unknown as { getTouches?: () => unknown[] };
        return touchEvent.getTouches ? touchEvent.getTouches.call(event).length >= 2 : false;
    }

    private resetTouchRouteState(): void {
        this.buildHandledOnStart = false;
        this.blockMapForBuildTouch = false;
        this.touchMovedBeyondTapThreshold = false;
    }

    public setMapInputReady(ready: boolean): void {
        this.mapInputReady = ready;
    }

    private onMainLoading(): void {
        this.mapInputReady = false;
    }

    private cancelTouchWhileMapLoading(event: cc.Event.EventTouch): void {
        if (event && event.stopPropagation) {
            event.stopPropagation();
        }
        this.hideBuildControl();
        this.buildTouch.onTouchCancel(event);
        this.mapTouch.onTouchCancel(event);
        this.resetTouchRouteState();
    }

    private cancelTouchForUpgradeGuide(event: cc.Event.EventTouch): void {
        if (event && event.stopPropagation) {
            event.stopPropagation();
        }
        this.buildTouch.onTouchCancel(event);
        this.mapTouch.onTouchCancel(event);
        this.resetTouchRouteState();
    }

    private isBuyBuildStrongGuideActive(): boolean {
        const guide = this.node.getComponent('MainTaskGuide') as unknown as {
            isBuyBuildStrongGuideActive?: () => boolean;
        } | null;
        return !!guide && !!guide.isBuyBuildStrongGuideActive && guide.isBuyBuildStrongGuideActive();
    }

    private cancelTouchForStrongGuide(event: cc.Event.EventTouch): void {
        if (event && event.stopPropagation) {
            event.stopPropagation();
        }
        this.hideBuildControl();
        this.buildTouch.onTouchCancel(event);
        this.mapTouch.onTouchCancel(event);
        this.resetTouchRouteState();
    }

    private cancelTouchForCameraFocus(event: cc.Event.EventTouch): void {
        if (event && event.stopPropagation) {
            event.stopPropagation();
        }
        this.hideBuildControl();
        this.buildTouch.onTouchCancel(event);
        this.mapTouch.onTouchCancel(event);
        this.resetTouchRouteState();
    }
}
