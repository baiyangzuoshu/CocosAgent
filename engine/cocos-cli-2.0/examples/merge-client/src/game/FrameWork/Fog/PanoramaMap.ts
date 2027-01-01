import { FogRuntimeConfig, IS_CREATOR_EDITOR } from './FogConfig';

/** Shared editor/runtime camera fitting component for a map-sized fog layer. */
export default class PanoramaMap extends cc.Component {
    public fitGameCamera = FogRuntimeConfig.panorama.fitGameCamera;

    public cameraAreaRatio = FogRuntimeConfig.panorama.cameraAreaRatio;

    public cameraPadding = FogRuntimeConfig.panorama.cameraPadding;

    private drawnSize = '';

    public onLoad(): void {
        this.syncSize();
        this.redraw();
    }

    private syncSize(): void {
        if (this.node.parent) {
            this.node.setContentSize(this.node.parent.getContentSize());
        }
    }

    public update(): void {
        this.syncSize();
        const size = `${this.node.width}:${this.node.height}`;
        if (size !== this.drawnSize) {
            this.redraw();
        }
    }

    public lateUpdate(): void {
        if (IS_CREATOR_EDITOR || !this.fitGameCamera) {
            return;
        }

        const camera = cc.Camera.findCamera(this.node);
        if (!camera || !camera.alignWithScreen) {
            return;
        }

        const padding = Math.max(0, this.cameraPadding);
        const halfWidth = this.node.width / 2 + padding;
        const halfHeight = this.node.height / 2 + padding;
        const corners = [
            cc.v2(-halfWidth, -halfHeight),
            cc.v2(halfWidth, -halfHeight),
            cc.v2(halfWidth, halfHeight),
            cc.v2(-halfWidth, halfHeight),
        ].map(point => this.node.convertToWorldSpaceAR(point));
        const left = Math.min(...corners.map(point => point.x));
        const right = Math.max(...corners.map(point => point.x));
        const bottom = Math.min(...corners.map(point => point.y));
        const top = Math.max(...corners.map(point => point.y));
        const width = cc.visibleRect.width;
        const height = cc.visibleRect.height;
        if (width <= 0 || height <= 0 || right <= left || top <= bottom) {
            return;
        }

        const areaRatio = Math.max(0.01, Math.min(1, this.cameraAreaRatio));
        const canvas = cc.Canvas.instance;
        const design = canvas ? canvas.designResolution : { width: 960, height: 640 };
        if (design.width <= 0 || design.height <= 0) {
            return;
        }

        const referenceZoom = Math.min(design.width / (right - left), design.height / (top - bottom));
        camera.zoomRatio = (referenceZoom * (height / design.height)) / Math.sqrt(areaRatio);
        const center = cc.v2((left + right) / 2, (bottom + top) / 2);
        const position = camera.node.parent ? camera.node.parent.convertToNodeSpaceAR(center) : center;
        if (camera.node.x !== position.x || camera.node.y !== position.y) {
            camera.node.setPosition(position.x, position.y, camera.node.z);
        }
    }

    private redraw(): void {
        const graphics = this.getComponent(cc.Graphics) || this.addComponent(cc.Graphics);
        graphics.clear();
        this.drawnSize = `${this.node.width}:${this.node.height}`;
        const width = this.node.width;
        const height = this.node.height;
        graphics.fillColor = new cc.Color(222, 204, 156);
        graphics.rect(-width / 2, -height / 2, width, height);
        graphics.fill();
    }
}
