import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { MapScaleConfig, ServiceName } from '../Config/Constant';
import { UIEventName } from '../Config/UIEventName';
import type { TBBuilding } from '../Config/JsonTypes';
import type { IMapService } from '../Service/MapService';

interface TouchLike {
    getLocation(): cc.Vec2;
}

type ZoomForBuildAtGridOptions = {
    build: TBBuilding;
    gridX: number;
    gridY: number;
    onComplete?: () => void;
};

type FocusToBuildGridAnimatedOptions = ZoomForBuildAtGridOptions;

type ScaleMapAndFocusContentPointOptions = {
    targetScale: number;
    localPoint: cc.Vec2;
    duration?: number;
    onComplete?: () => void;
    onCancel?: () => void;
};

type FocusToLayerPointAnimatedWithCancelOptions = {
    layerNode: cc.Node;
    localPoint: cc.Vec2;
    onComplete: () => void;
    onCancel: () => void;
};

type FocusToContentPointAnimatedOptions = {
    localPoint: cc.Vec2;
    duration: number;
    onComplete?: () => void;
    onCancel?: () => void;
};

type ScaleMapAtOptions = {
    targetScale: number;
    worldCenter: cc.Vec2;
    duration?: number;
    deferViewRefresh?: boolean;
    onComplete?: () => void;
};

export default class MapTouch extends UIComponent {
    private mapNode!: cc.Node;
    private viewNode!: cc.Node;
    private contentNode!: cc.Node;
    private isMapMoving = false;
    private isPinching = false;
    private mapMoved = false;
    private isMapScaleAnimating = false;
    private cameraAnimationVersion = 0;
    private cameraAnimationCancelCallback: (() => void) | null = null;
    private pinchLastDistance = 0;
    private pinchLastCenter = cc.v2();

    onLoad() {
        super.onLoad();
    }

    initData(mapNode: cc.Node): void {
        this.mapNode = mapNode;
        this.viewNode = this.mapNode.getChildByName('view');
        this.contentNode = this.viewNode.getChildByName('content');
    }

    public onTouchStart(event: cc.Event.EventTouch): void {
        if (this.isMultiTouch(event)) {
            this.startPinch(event);
            return;
        }

        this.isMapMoving = true;
        this.mapMoved = false;
    }

    public onTouchMove(event: cc.Event.EventTouch): boolean {
        if (this.isPinching || this.isMultiTouch(event)) {
            this.updatePinch(event);
            return true;
        }

        if (!this.isMapMoving) {
            return false;
        }

        this.moveMap(event.getDelta());
        this.mapMoved = true;
        return true;
    }

    public onTouchEnd(_event: cc.Event.EventTouch): boolean {
        const isEmptyTap = this.isMapMoving && !this.mapMoved;
        this.finishMapGesture();
        return isEmptyTap;
    }

    public onTouchCancel(_event: cc.Event.EventTouch): void {
        this.finishMapGesture();
    }

    private finishMapGesture(): void {
        const moved = this.mapMoved;
        this.cancelTouch();
        if (moved) {
            this.emitMapViewChanged(true);
        }
    }

    public cancelTouch(): void {
        this.isMapMoving = false;
        this.isPinching = false;
        this.mapMoved = false;
        this.pinchLastDistance = 0;
    }

    public isPinchingTouch(): boolean {
        return this.isPinching;
    }

    public zoomForBuild(onComplete?: () => void): number {
        const originalScale = this.contentNode.scale;
        this.scaleMapAt({
            targetScale: this.getMaxMapScale(),
            worldCenter: this.getViewCenterWorldPosition(),
            duration: MapScaleConfig.BuildZoomDuration,
            onComplete,
        });
        return originalScale;
    }

    public zoomForBuildAtGrid(options: ZoomForBuildAtGridOptions): number {
        const { build, gridX, gridY, onComplete } = options;
        const originalScale = this.contentNode.scale;
        const localPoint = this.getBuildContentPoint(build, gridX, gridY);
        this.scaleMapAndFocusContentPoint({
            targetScale: this.getMaxMapScale(),
            localPoint,
            duration: MapScaleConfig.BuildZoomDuration,
            onComplete,
        });
        return originalScale;
    }

    public restoreBuildScale(
        originalScale: number,
        onComplete?: () => void,
        duration = MapScaleConfig.BuildZoomDuration,
    ): void {
        if (!cc.isValid(this.viewNode, true) || !cc.isValid(this.contentNode, true)) {
            if (onComplete) {
                onComplete();
            }
            return;
        }

        this.scaleMapAt({
            targetScale: originalScale,
            worldCenter: this.getViewCenterWorldPosition(),
            duration,
            onComplete,
        });
    }

    public zoomForTest(scaleDelta: number): void {
        this.zoomAtWorldPoint(this.getViewCenterWorldPosition(), scaleDelta);
    }

    public zoomAtWorldPoint(worldCenter: cc.Vec2, scaleDelta: number): boolean {
        const currentScale = this.contentNode.scale;
        const targetScale = this.clamp(currentScale + scaleDelta, this.getMinMapScale(), this.getMaxMapScale());
        if (Math.abs(targetScale - currentScale) < 0.001) {
            return false;
        }

        this.scaleMapAt({ targetScale, worldCenter });
        return true;
    }

    public focusToBuildGrid(build: TBBuilding, gridX: number, gridY: number): void {
        const localPoint = this.getBuildContentPoint(build, gridX, gridY);
        this.focusToContentPoint(localPoint);
    }

    public focusToBuildGridAnimated(options: FocusToBuildGridAnimatedOptions): void {
        const { build, gridX, gridY, onComplete } = options;
        const localPoint = this.getBuildContentPoint(build, gridX, gridY);
        this.focusToContentPointAnimated({ localPoint, duration: MapScaleConfig.BuildFocusDuration, onComplete });
    }

    public focusToLayerPoint(layerNode: cc.Node, localPoint: cc.Vec2): void {
        if (!layerNode || !layerNode.isValid) {
            return;
        }

        const worldPoint = layerNode.convertToWorldSpaceAR(localPoint);
        const contentPoint = this.contentNode.convertToNodeSpaceAR(worldPoint);
        this.focusToContentPoint(contentPoint);
    }

    public focusToLayerPointAnimated(layerNode: cc.Node, localPoint: cc.Vec2, onComplete?: () => void): void {
        if (!layerNode || !layerNode.isValid) {
            onComplete?.();
            return;
        }

        const worldPoint = layerNode.convertToWorldSpaceAR(localPoint);
        const contentPoint = this.contentNode.convertToNodeSpaceAR(worldPoint);
        this.focusToContentPointAnimated({
            localPoint: contentPoint,
            duration: MapScaleConfig.MainTaskFocusDuration,
            onComplete,
        });
    }

    public focusToLayerPointAnimatedWithCancel(options: FocusToLayerPointAnimatedWithCancelOptions): void {
        const { layerNode, localPoint, onComplete, onCancel } = options;
        if (!layerNode || !layerNode.isValid) {
            onCancel();
            return;
        }

        const worldPoint = layerNode.convertToWorldSpaceAR(localPoint);
        const contentPoint = this.contentNode.convertToNodeSpaceAR(worldPoint);
        this.focusToContentPointAnimated({
            localPoint: contentPoint,
            duration: MapScaleConfig.MainTaskFocusDuration,
            onComplete,
            onCancel,
        });
    }

    public focusToContentPoint(localPoint: cc.Vec2): void {
        const next = this.getFocusContentPosition(localPoint);
        this.contentNode.setPosition(next);
        this.emitMapViewChanged();
    }

    public cancelCameraAnimation(): void {
        const cancel = this.cameraAnimationCancelCallback;
        this.cameraAnimationCancelCallback = null;
        this.cameraAnimationVersion++;

        const wasScaleAnimating = this.isMapScaleAnimating;
        this.isMapScaleAnimating = false;

        const contentNode = this.contentNode;
        if (cc.isValid(contentNode)) {
            cc.Tween.stopAllByTarget(contentNode);

            // 已请求销毁的节点仍可停止 Tween，但不再读取缩放或刷新地图。
            if (wasScaleAnimating && cc.isValid(contentNode, true)) {
                const scale = contentNode.scale;
                this.emitMapScaleChanged(scale, scale, 0);
            }
        }

        cancel?.();
    }

    public isScaleAnimating(): boolean {
        return this.isMapScaleAnimating;
    }

    private getBuildContentPoint(build: TBBuilding, gridX: number, gridY: number): cc.Vec2 {
        const centerX = gridX + (build.lotx - 1) * 0.5;
        const centerY = gridY + (build.loty - 1) * 0.5;
        const localPoint = ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(centerX, centerY);
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (!buildLayer || !buildLayer.isValid) {
            return localPoint;
        }

        const worldPoint = buildLayer.convertToWorldSpaceAR(localPoint);
        return this.contentNode.convertToNodeSpaceAR(worldPoint);
    }

    private focusToContentPointAnimated(options: FocusToContentPointAnimatedOptions): void {
        const { localPoint, duration, onComplete, onCancel } = options;
        this.cancelCameraAnimation();
        const animationVersion = this.cameraAnimationVersion;
        this.cameraAnimationCancelCallback = onCancel || null;
        const next = this.getFocusContentPosition(localPoint);
        const complete = (): void => {
            if (animationVersion !== this.cameraAnimationVersion) {
                return;
            }
            this.cameraAnimationCancelCallback = null;
            this.contentNode.setPosition(this.clampContentPosition(this.contentNode.getPosition()));
            this.emitMapViewChanged();
            if (onComplete) {
                onComplete();
            }
        };

        if (
            duration <= 0 ||
            (Math.abs(next.x - this.contentNode.x) < 0.01 && Math.abs(next.y - this.contentNode.y) < 0.01)
        ) {
            this.contentNode.setPosition(next);
            complete();
            return;
        }

        cc.tween(this.contentNode)
            .to(duration, { x: next.x, y: next.y }, { easing: 'sineInOut' })
            .call(complete)
            .start();
    }

    private scaleMapAndFocusContentPoint(options: ScaleMapAndFocusContentPointOptions): void {
        const { targetScale, localPoint, duration = 0, onComplete, onCancel } = options;
        this.cancelCameraAnimation();
        const animationVersion = this.cameraAnimationVersion;
        this.cameraAnimationCancelCallback = onCancel || null;
        const oldScale = this.contentNode.scale;
        const nextScale = this.clamp(targetScale, this.getMinMapScale(), this.getMaxMapScale());

        this.contentNode.scale = nextScale;
        const nextPosition = this.getFocusContentPosition(localPoint);
        this.contentNode.scale = oldScale;

        const scaleChanged = Math.abs(nextScale - oldScale) >= 0.001;
        const positionChanged =
            Math.abs(nextPosition.x - this.contentNode.x) >= 0.01 ||
            Math.abs(nextPosition.y - this.contentNode.y) >= 0.01;
        const complete = (): void => {
            if (animationVersion !== this.cameraAnimationVersion) {
                return;
            }
            this.cameraAnimationCancelCallback = null;
            this.isMapScaleAnimating = false;
            this.contentNode.scale = nextScale;
            this.contentNode.setPosition(this.clampContentPosition(this.contentNode.getPosition()));
            if (scaleChanged) {
                this.emitMapScaleChanged(nextScale, nextScale, 0);
            }
            if (animationVersion !== this.cameraAnimationVersion) {
                return;
            }
            this.emitMapViewChanged();
            if (animationVersion !== this.cameraAnimationVersion) {
                return;
            }
            if (onComplete) {
                onComplete();
            }
        };

        if (!scaleChanged && !positionChanged) {
            complete();
            return;
        }

        if (duration > 0) {
            if (scaleChanged) {
                this.isMapScaleAnimating = true;
                this.emitMapScaleChanged(oldScale, nextScale, duration);
                if (animationVersion !== this.cameraAnimationVersion) {
                    return;
                }
            }
            cc.tween(this.contentNode)
                .to(
                    duration,
                    {
                        scale: nextScale,
                        x: nextPosition.x,
                        y: nextPosition.y,
                    },
                    { easing: 'sineInOut' },
                )
                .call(complete)
                .start();
        } else {
            this.contentNode.scale = nextScale;
            this.contentNode.setPosition(nextPosition);
            complete();
        }
    }

    private getFocusContentPosition(localPoint: cc.Vec2): cc.Vec2 {
        const viewCenter = cc.v2(
            (0.5 - this.viewNode.anchorX) * this.viewNode.width,
            (0.5 - this.viewNode.anchorY) * this.viewNode.height,
        );
        const currentInView = this.viewNode.convertToNodeSpaceAR(this.contentNode.convertToWorldSpaceAR(localPoint));
        const delta = cc.v2(viewCenter.x - currentInView.x, viewCenter.y - currentInView.y);
        const next = cc.v2(this.contentNode.x + delta.x, this.contentNode.y + delta.y);
        return this.clampContentPosition(next);
    }

    private getViewCenterWorldPosition(): cc.Vec2 {
        return this.viewNode.convertToWorldSpaceAR(
            cc.v2(
                (0.5 - this.viewNode.anchorX) * this.viewNode.width,
                (0.5 - this.viewNode.anchorY) * this.viewNode.height,
            ),
        );
    }

    private moveMap(delta: cc.Vec2): void {
        const next = cc.v2(this.contentNode.x + delta.x, this.contentNode.y + delta.y);
        const clamped = this.clampContentPosition(next);
        const moved = clamped.x !== this.contentNode.x || clamped.y !== this.contentNode.y;
        this.contentNode.setPosition(clamped);
        if (moved) {
            this.emitMapViewChanged(true);
        }
    }

    private clampContentPosition(position: cc.Vec2): cc.Vec2 {
        const scaledWidth = this.contentNode.width * this.contentNode.scale;
        const scaledHeight = this.contentNode.height * this.contentNode.scale;
        const xLimit = Math.max(0, (scaledWidth - this.viewNode.width) / 2);
        const minY = scaledHeight <= this.viewNode.height ? scaledHeight / 2 : this.viewNode.height / 2;
        const maxY = scaledHeight <= this.viewNode.height ? scaledHeight / 2 : scaledHeight - this.viewNode.height / 2;
        const clamped = cc.v2(this.clamp(position.x, -xLimit, xLimit), this.clamp(position.y, minY, maxY));

        return clamped;
    }

    private startPinch(event: cc.Event.EventTouch): void {
        const touches = this.getTouches(event);
        if (touches.length < 2) return;

        this.isMapMoving = false;
        this.isPinching = true;
        this.mapMoved = true;
        this.pinchLastDistance = this.getTouchDistance(touches);
        this.pinchLastCenter = this.getTouchCenter(touches);
    }

    private updatePinch(event: cc.Event.EventTouch): void {
        const touches = this.getTouches(event);
        if (touches.length < 2) {
            this.finishMapGesture();
            return;
        }

        if (!this.isPinching || this.pinchLastDistance <= 0) {
            this.startPinch(event);
            return;
        }

        const distance = this.getTouchDistance(touches);
        const center = this.getTouchCenter(touches);
        const scaleRatio = distance / this.pinchLastDistance;
        const targetScale = this.contentNode.scale * scaleRatio;
        this.scaleMapAt({ targetScale, worldCenter: center, deferViewRefresh: true });

        const centerDelta = cc.v2(center.x - this.pinchLastCenter.x, center.y - this.pinchLastCenter.y);
        if (Math.abs(centerDelta.x) > 0.01 || Math.abs(centerDelta.y) > 0.01) {
            this.moveMap(centerDelta);
        }

        this.pinchLastDistance = distance;
        this.pinchLastCenter = center;
    }

    private scaleMapAt(options: ScaleMapAtOptions): void {
        const { targetScale, worldCenter, duration = 0, deferViewRefresh = false, onComplete } = options;
        this.cancelCameraAnimation();
        const oldScale = this.contentNode.scale;
        const nextScale = this.clamp(targetScale, this.getMinMapScale(), this.getMaxMapScale());
        if (Math.abs(nextScale - oldScale) < 0.001) {
            if (onComplete) {
                onComplete();
            }
            return;
        }

        const localPoint = this.contentNode.convertToNodeSpaceAR(worldCenter);
        this.contentNode.scale = nextScale;

        const afterWorld = this.contentNode.convertToWorldSpaceAR(localPoint);
        const parent = this.contentNode.parent;
        const centerInParent = parent.convertToNodeSpaceAR(worldCenter);
        const afterInParent = parent.convertToNodeSpaceAR(afterWorld);
        const offset = cc.v2(centerInParent.x - afterInParent.x, centerInParent.y - afterInParent.y);
        const nextPosition = this.clampContentPosition(
            cc.v2(this.contentNode.x + offset.x, this.contentNode.y + offset.y),
        );
        this.contentNode.scale = oldScale;

        const applyViewChanged = (): void => {
            this.contentNode.setPosition(this.clampContentPosition(this.contentNode.getPosition()));
            this.emitMapViewChanged(deferViewRefresh);
        };
        const complete = (): void => {
            this.isMapScaleAnimating = false;
            this.contentNode.scale = nextScale;
            applyViewChanged();
            this.emitMapScaleChanged(nextScale, nextScale, 0);
            if (onComplete) {
                onComplete();
            }
        };

        if (duration > 0) {
            this.isMapScaleAnimating = true;
            this.emitMapScaleChanged(oldScale, nextScale, duration);
            cc.tween(this.contentNode)
                .to(
                    duration,
                    {
                        scale: nextScale,
                        x: nextPosition.x,
                        y: nextPosition.y,
                    },
                    { easing: 'sineInOut' },
                )
                .call(complete)
                .start();
        } else {
            this.contentNode.scale = nextScale;
            this.contentNode.setPosition(nextPosition);
            complete();
        }
    }
    public getMinMapScale(): number {
        return Math.max(MapScaleConfig.MaxScale / MapScaleConfig.MaxScaleToMinRatio, MapScaleConfig.MinScaleFloor);
    }

    public getMaxMapScale(): number {
        return MapScaleConfig.MaxScale;
    }

    public getInitialMapScale(): number {
        const minScale = this.getMinMapScale();
        return this.clamp(MapScaleConfig.InitialScale, minScale, this.getMaxMapScale());
    }

    private emitMapViewChanged(defer = false): void {
        this.emitUI(UIEventName.Map_ViewChanged, { defer });
    }

    private emitMapScaleChanged(fromScale: number, targetScale: number, duration: number): void {
        this.emitUI(UIEventName.Map_ScaleChanged, { fromScale, targetScale, duration });
    }

    private isMultiTouch(event: cc.Event.EventTouch): boolean {
        return this.getTouches(event).length >= 2;
    }

    private getTouches(event: cc.Event.EventTouch): TouchLike[] {
        const touchEvent = event as unknown as { getTouches?: () => TouchLike[] };
        return touchEvent.getTouches ? touchEvent.getTouches.call(event) : [];
    }

    private getTouchDistance(touches: TouchLike[]): number {
        const point1 = touches[0].getLocation();
        const point2 = touches[1].getLocation();
        const dx = point1.x - point2.x;
        const dy = point1.y - point2.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    private getTouchCenter(touches: TouchLike[]): cc.Vec2 {
        const point1 = touches[0].getLocation();
        const point2 = touches[1].getLocation();
        return cc.v2((point1.x + point2.x) / 2, (point1.y + point2.y) / 2);
    }

    private clamp(value: number, min: number, max: number): number {
        return Math.min(Math.max(value, min), max);
    }
}
