import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { MapScaleConfig } from '../Config/Constant';
import { UIEventName } from '../Config/UIEventName';

// Offsets from the centered anchor to the white interior's center in the 128x140 bubble texture.
const CURSOR_BUBBLE_BODY_CENTER_OFFSET_X_RATIO = -1.4 / 128;
const CURSOR_BUBBLE_BODY_CENTER_OFFSET_Y_RATIO = 10.3 / 140;

type ViewportClampOptions = {
    value: number;
    min: number;
    max: number;
    halfSize: number;
    padding: number;
};

type WorldBoundsToLocalOptions = {
    node: cc.Node;
    bounds: cc.Rect;
};

type CursorEdgePositionOptions = {
    cursorNode: cc.Node;
    mapViewNode: cc.Node;
    parent: cc.Node;
    targetViewCenter: cc.Vec2;
    viewBounds: cc.Rect;
};

export default class MapCursor extends UIComponent {
    private cursorNode: cc.Node | null = null;
    private cursorBubbleNode: cc.Node | null = null;
    private cursorHammerNode: cc.Node | null = null;
    private cursorTipNode: cc.Node | null = null;
    private cursorTipArrowNode: cc.Node | null = null;
    private mapViewNode: cc.Node | null = null;
    private targetNode: cc.Node | null = null;
    private cursorScaleX = 1;
    private cursorScaleY = 1;
    private cursorBubbleBaseAngle = 0;
    private cursorHammerBasePosition = cc.v2(0, 0);
    private cursorBaseOpacity = 255;
    private cursorTipArrowBasePosition = cc.v3();
    private cursorTipArrowDirection = cc.v2(0, 1);
    private refreshScheduled = false;

    onLoad(): void {
        super.onLoad();
        const topNode = this.node.getChildByName('top');
        this.cursorNode = topNode ? topNode.getChildByName('cursor') : null;
        this.cursorBubbleNode = this.cursorNode ? this.cursorNode.getChildByName('zjm_pic_qipao11') : null;
        this.cursorHammerNode = this.cursorNode ? this.cursorNode.getChildByName('zjm_icon_cz') : null;
        this.cursorTipNode = this.node.getChildByName('cursorTip');
        this.cursorTipArrowNode = this.cursorTipNode ? this.cursorTipNode.getChildByName('rwqd_pic_02') : null;
        if (this.cursorTipArrowNode) {
            this.cursorTipArrowBasePosition = this.cursorTipArrowNode.position.clone();
        }
        const mapNode = this.node.getChildByName('map');
        this.mapViewNode = mapNode ? mapNode.getChildByName('view') : null;
        const cursorNode = this.cursorNode;
        const cursorBubbleNode = this.cursorBubbleNode;
        const cursorHammerNode = this.cursorHammerNode;
        const mapViewNode = this.mapViewNode;
        if (!cursorNode || !cursorBubbleNode || !cursorHammerNode || !mapViewNode) {
            console.error('[MapCursor] UIMain 缺少 top/cursor/zjm_pic_qipao11/zjm_icon_cz 或 map/view 节点');
            return;
        }

        this.cursorScaleX = cursorNode.scaleX;
        this.cursorScaleY = cursorNode.scaleY;
        this.cursorBubbleBaseAngle = cursorBubbleNode.angle;
        this.cursorHammerBasePosition = cc.v2(cursorHammerNode.x, cursorHammerNode.y);
        this.cursorBaseOpacity = cursorNode.opacity;
        cursorNode.active = false;
        if (this.cursorTipNode) {
            this.cursorTipNode.active = false;
        }
        cursorBubbleNode.on(cc.Node.EventType.TOUCH_END, this.onCursorBubbleTapped, this);
        this.addUIEventListener(UIEventName.Map_ViewChanged, this.onMapViewChanged, this);
    }

    protected onDestroy(): void {
        if (this.cursorBubbleNode && cc.isValid(this.cursorBubbleNode)) {
            this.cursorBubbleNode.off(cc.Node.EventType.TOUCH_END, this.onCursorBubbleTapped, this);
        }
        super.onDestroy();
    }

    private onCursorBubbleTapped(event: cc.Event.EventTouch): void {
        event.stopPropagation();
        const targetNode = this.targetNode;
        const cursorTipNode = this.cursorTipNode;
        const cursorTipArrowNode = this.cursorTipArrowNode;
        if (
            !targetNode ||
            !cc.isValid(targetNode) ||
            !targetNode.activeInHierarchy ||
            !cursorTipNode ||
            !cursorTipArrowNode
        ) {
            return;
        }

        cursorTipNode.active = true;
        this.updateCursorTipArrow();
        this.playCursorTipArrowAnimation();
    }

    public setTaskHintNode(targetNode: cc.Node | null, forceRefresh: boolean = false): void {
        if (this.targetNode === targetNode && !forceRefresh) {
            return;
        }

        this.targetNode = targetNode;
        if (!targetNode) {
            this.hideCursor();
            return;
        }

        this.requestRefresh();
    }

    private onMapViewChanged(): void {
        this.requestRefresh();
        if (this.cursorTipNode?.active) {
            this.cursorTipNode.active = false;
            this.stopCursorTipArrowAnimation();
        }
    }

    private requestRefresh(): void {
        if (this.refreshScheduled || !this.cursorNode) {
            return;
        }

        this.refreshScheduled = true;
        this.scheduleOnce(() => {
            this.refreshScheduled = false;
            this.refreshCursor();
        }, 0);
    }

    private refreshCursor(): void {
        const cursorNode = this.cursorNode;
        const cursorBubbleNode = this.cursorBubbleNode;
        const cursorHammerNode = this.cursorHammerNode;
        const mapViewNode = this.mapViewNode;
        const targetNode = this.targetNode;
        if (
            !cursorNode ||
            !cursorBubbleNode ||
            !cursorHammerNode ||
            !mapViewNode ||
            !cc.isValid(cursorNode) ||
            !cc.isValid(cursorBubbleNode) ||
            !cc.isValid(cursorHammerNode) ||
            !cc.isValid(mapViewNode)
        ) {
            this.hideCursor();
            return;
        }
        if (!targetNode) {
            this.hideCursor();
            return;
        }
        if (!cc.isValid(targetNode)) {
            this.hideCursor();
            return;
        }
        if (!targetNode.activeInHierarchy) {
            this.hideCursor();
            return;
        }

        // Keep the common in-viewport path cheap; calculate full bounds only when the cue is needed.
        const targetSize = targetNode.getContentSize();
        const targetLocalCenter = cc.v2(
            (0.5 - targetNode.anchorX) * targetSize.width,
            (0.5 - targetNode.anchorY) * targetSize.height,
        );
        const targetWorldCenter = targetNode.convertToWorldSpaceAR(targetLocalCenter);
        const targetViewCenter = mapViewNode.convertToNodeSpaceAR(targetWorldCenter);
        const viewBounds = this.getViewportLocalBounds(mapViewNode);
        if (viewBounds.contains(targetViewCenter)) {
            this.hideCursor();
            return;
        }

        const targetBoundsWorld = targetNode.getBoundingBoxToWorld();
        const targetBoundsInView = this.convertWorldBoundsToLocal({
            node: mapViewNode,
            bounds: targetBoundsWorld,
        });

        // Fade the edge cue before the task marker enters the viewport.
        const cursorOpacity = this.getFadeOpacity(targetBoundsInView, viewBounds);
        if (cursorOpacity <= 0) {
            this.hideCursor();
            return;
        }

        const parent = cursorNode.parent;
        if (!parent) {
            this.hideCursor();
            return;
        }

        cursorNode.setScale(
            this.cursorScaleX * MapScaleConfig.MainTaskCursorScaleRatio,
            this.cursorScaleY * MapScaleConfig.MainTaskCursorScaleRatio,
        );
        cursorNode.active = true;
        cursorNode.opacity = cursorOpacity;
        const edgePositionOptions: CursorEdgePositionOptions = {
            cursorNode,
            mapViewNode,
            parent,
            targetViewCenter,
            viewBounds,
        };
        for (let refreshIndex = 0; refreshIndex < 2; refreshIndex++) {
            this.updateCursorBubbleAngle(targetWorldCenter);
            if (!this.positionCursorAtViewportEdge(edgePositionOptions)) {
                this.hideCursor();
                return;
            }
        }
        this.updateCursorBubbleAngle(targetWorldCenter);
    }

    private updateCursorBubbleAngle(targetWorldCenter: cc.Vec2): void {
        const cursorNode = this.cursorNode;
        const cursorBubbleNode = this.cursorBubbleNode;
        if (!cursorNode || !cursorBubbleNode || !cc.isValid(cursorNode) || !cc.isValid(cursorBubbleNode)) {
            return;
        }

        const targetInCursor = cursorNode.convertToNodeSpaceAR(targetWorldCenter);
        const directionX = targetInCursor.x - cursorBubbleNode.position.x;
        const directionY = targetInCursor.y - cursorBubbleNode.position.y;
        if (directionX === 0 && directionY === 0) {
            cursorBubbleNode.angle = this.cursorBubbleBaseAngle;
        } else {
            const directionAngle = (Math.atan2(directionY, directionX) * 180) / Math.PI;
            cursorBubbleNode.angle = directionAngle + 90;
        }

        this.updateCursorHammerPosition();
    }

    private updateCursorHammerPosition(): void {
        const cursorBubbleNode = this.cursorBubbleNode;
        const cursorHammerNode = this.cursorHammerNode;
        if (!cursorBubbleNode || !cursorHammerNode || !cc.isValid(cursorBubbleNode) || !cc.isValid(cursorHammerNode)) {
            return;
        }

        const angleRadians = (cursorBubbleNode.angle * Math.PI) / 180;
        const bubbleContentSize = cursorBubbleNode.getContentSize();
        const bodyCenterOffsetX =
            bubbleContentSize.width * cursorBubbleNode.scaleX * CURSOR_BUBBLE_BODY_CENTER_OFFSET_X_RATIO;
        const bodyCenterOffsetY =
            bubbleContentSize.height * cursorBubbleNode.scaleY * CURSOR_BUBBLE_BODY_CENTER_OFFSET_Y_RATIO;
        const cosAngle = Math.cos(angleRadians);
        const sinAngle = Math.sin(angleRadians);
        cursorHammerNode.setPosition(
            cursorBubbleNode.position.x + bodyCenterOffsetX * cosAngle - bodyCenterOffsetY * sinAngle,
            cursorBubbleNode.position.y + bodyCenterOffsetX * sinAngle + bodyCenterOffsetY * cosAngle,
        );
    }

    private positionCursorAtViewportEdge(options: CursorEdgePositionOptions): boolean {
        const visualBounds = this.getCursorVisualBounds(options.cursorNode);
        if (!visualBounds) {
            return false;
        }

        const visualBoundsInView = this.convertWorldBoundsToLocal({
            node: options.mapViewNode,
            bounds: visualBounds,
        });
        const visualCenter = cc.v2(
            visualBoundsInView.x + visualBoundsInView.width * 0.5,
            visualBoundsInView.y + visualBoundsInView.height * 0.5,
        );
        const halfWidth = visualBoundsInView.width * 0.5;
        const halfHeight = visualBoundsInView.height * 0.5;
        const padding = MapScaleConfig.MainTaskCursorEdgePadding;
        const edgeCenter = cc.v2(
            this.clampToViewport({
                value: options.targetViewCenter.x,
                min: options.viewBounds.xMin,
                max: options.viewBounds.xMax,
                halfSize: halfWidth,
                padding,
            }),
            this.clampToViewport({
                value: options.targetViewCenter.y,
                min: options.viewBounds.yMin,
                max: options.viewBounds.yMax,
                halfSize: halfHeight,
                padding,
            }),
        );
        const cursorOrigin = options.cursorNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const cursorOriginInView = options.mapViewNode.convertToNodeSpaceAR(cursorOrigin);
        const cursorOriginInViewPosition = cc.v2(
            edgeCenter.x - (visualCenter.x - cursorOriginInView.x),
            edgeCenter.y - (visualCenter.y - cursorOriginInView.y),
        );
        const cursorWorldPosition = options.mapViewNode.convertToWorldSpaceAR(cursorOriginInViewPosition);
        options.cursorNode.setPosition(options.parent.convertToNodeSpaceAR(cursorWorldPosition));
        return true;
    }

    private getViewportLocalBounds(node: cc.Node): cc.Rect {
        const size = node.getContentSize();
        return cc.rect(-size.width * node.anchorX, -size.height * node.anchorY, size.width, size.height);
    }

    private convertWorldBoundsToLocal(options: WorldBoundsToLocalOptions): cc.Rect {
        const bounds = options.bounds;
        const localCorners = [
            options.node.convertToNodeSpaceAR(cc.v2(bounds.xMin, bounds.yMin)),
            options.node.convertToNodeSpaceAR(cc.v2(bounds.xMin, bounds.yMax)),
            options.node.convertToNodeSpaceAR(cc.v2(bounds.xMax, bounds.yMin)),
            options.node.convertToNodeSpaceAR(cc.v2(bounds.xMax, bounds.yMax)),
        ];
        const minX = Math.min(...localCorners.map(point => point.x));
        const minY = Math.min(...localCorners.map(point => point.y));
        const maxX = Math.max(...localCorners.map(point => point.x));
        const maxY = Math.max(...localCorners.map(point => point.y));
        return cc.rect(minX, minY, maxX - minX, maxY - minY);
    }

    private getCursorVisualBounds(cursorNode: cc.Node): cc.Rect | null {
        let minX = Number.POSITIVE_INFINITY;
        let minY = Number.POSITIVE_INFINITY;
        let maxX = Number.NEGATIVE_INFINITY;
        let maxY = Number.NEGATIVE_INFINITY;
        let hasVisibleChild = false;

        for (const child of cursorNode.children) {
            if (!child.activeInHierarchy || !cc.isValid(child)) {
                continue;
            }

            const bounds = child.getBoundingBoxToWorld();
            minX = Math.min(minX, bounds.xMin);
            minY = Math.min(minY, bounds.yMin);
            maxX = Math.max(maxX, bounds.xMax);
            maxY = Math.max(maxY, bounds.yMax);
            hasVisibleChild = true;
        }

        if (!hasVisibleChild) {
            return null;
        }

        return cc.rect(minX, minY, maxX - minX, maxY - minY);
    }

    private getFadeOpacity(targetBounds: cc.Rect, viewportBounds: cc.Rect): number {
        const horizontalGap = Math.max(
            viewportBounds.xMin - targetBounds.xMax,
            targetBounds.xMin - viewportBounds.xMax,
            0,
        );
        const verticalGap = Math.max(
            viewportBounds.yMin - targetBounds.yMax,
            targetBounds.yMin - viewportBounds.yMax,
            0,
        );
        const distance = Math.sqrt(horizontalGap * horizontalGap + verticalGap * verticalGap);
        const fadeDistance = MapScaleConfig.MainTaskCursorFadeDistance;
        if (fadeDistance <= 0) {
            return distance > 0 ? this.cursorBaseOpacity : 0;
        }

        const fadeProgress = Math.min(1, distance / fadeDistance);
        const easedProgress = fadeProgress * fadeProgress * (3 - 2 * fadeProgress);
        return Math.round(this.cursorBaseOpacity * easedProgress);
    }

    private clampToViewport(options: ViewportClampOptions): number {
        const minCenter = options.min + options.padding + options.halfSize;
        const maxCenter = options.max - options.padding - options.halfSize;
        if (minCenter > maxCenter) {
            return (options.min + options.max) * 0.5;
        }

        return Math.max(minCenter, Math.min(maxCenter, options.value));
    }

    private hideCursor(): void {
        if (!this.cursorNode || !cc.isValid(this.cursorNode)) {
            return;
        }

        this.cursorNode.active = false;
        if (this.cursorTipNode && cc.isValid(this.cursorTipNode)) {
            this.cursorTipNode.active = false;
            this.stopCursorTipArrowAnimation();
        }
        this.cursorNode.setScale(this.cursorScaleX, this.cursorScaleY);
        this.cursorNode.opacity = this.cursorBaseOpacity;
        if (this.cursorBubbleNode && cc.isValid(this.cursorBubbleNode)) {
            this.cursorBubbleNode.angle = this.cursorBubbleBaseAngle;
        }
        if (this.cursorHammerNode && cc.isValid(this.cursorHammerNode)) {
            this.cursorHammerNode.setPosition(this.cursorHammerBasePosition);
        }
    }

    private updateCursorTipArrow(): void {
        const targetNode = this.cursorBubbleNode;
        const cursorTipNode = this.cursorTipNode;
        const cursorTipArrowNode = this.cursorTipArrowNode;
        if (!targetNode || !cursorTipNode || !cursorTipArrowNode || !cc.isValid(targetNode)) {
            return;
        }

        const targetWorld = targetNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const arrowCenterWorld = cursorTipArrowNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const targetInArrowParent = cursorTipArrowNode.parent?.convertToNodeSpaceAR(targetWorld);
        const arrowCenterInParent = cursorTipArrowNode.parent?.convertToNodeSpaceAR(arrowCenterWorld);
        if (!targetInArrowParent || !arrowCenterInParent) {
            return;
        }

        const dx = targetInArrowParent.x - arrowCenterInParent.x;
        const dy = targetInArrowParent.y - arrowCenterInParent.y;
        if (dx === 0 && dy === 0) {
            return;
        }

        const directionAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
        cursorTipArrowNode.angle = directionAngle + 90;
        this.cursorTipArrowDirection = cc.v2(dx, dy).normalize();
    }

    private playCursorTipArrowAnimation(): void {
        const arrowNode = this.cursorTipArrowNode;
        if (!arrowNode || !cc.isValid(arrowNode)) {
            return;
        }

        const basePosition = this.cursorTipArrowBasePosition;
        const endPosition = cc.v3(
            basePosition.x - this.cursorTipArrowDirection.x * 18,
            basePosition.y - this.cursorTipArrowDirection.y * 18,
            basePosition.z,
        );
        this.stopCursorTipArrowAnimation();
        arrowNode.setPosition(basePosition);
        cc.tween(arrowNode)
            .repeatForever(
                cc
                    .tween()
                    .to(0.35, { position: endPosition }, { easing: 'sineInOut' })
                    .to(0.35, { position: basePosition }, { easing: 'sineInOut' }),
            )
            .start();
    }

    private stopCursorTipArrowAnimation(): void {
        const arrowNode = this.cursorTipArrowNode;
        if (!arrowNode || !cc.isValid(arrowNode)) {
            return;
        }

        arrowNode.stopAllActions();
        cc.Tween.stopAllByTarget(arrowNode);
        arrowNode.setPosition(this.cursorTipArrowBasePosition);
    }
}
