import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { LayerZIndex, ServiceName } from '../../Config/Constant';
import type { BuildData } from '../../Config/types';
import type { TBBuilding } from '../../Config/JsonTypes';
import type { BuildPlacementResult, IMapService } from '../../Service/MapService';
import BuildPlacementGrid from './BuildPlacementGrid';

type BuildPreviewViewOptions = {
    ownerNode: cc.Node;
    spriteOffsetY: number;
    isMainTaskPreview: () => boolean;
    onSpriteFrameReady: () => void;
};

const isBuildAvailabilityGridEnabled = true;

// 新建建筑预览与动画，地面网格由主界面共用。
export default class BuildPreviewView {
    private readonly ownerNode: cc.Node;
    private readonly spriteOffsetY: number;
    private readonly isMainTaskPreview: () => boolean;
    private readonly onSpriteFrameReady: BuildPreviewViewOptions['onSpriteFrameReady'];
    private previewNode: cc.Node | null = null;
    private placementGrid: BuildPlacementGrid | null = null;
    private floatNode: cc.Node | null = null;
    private ownedPreviewFrame: cc.SpriteFrame | null = null;
    private previewFramePath: string | null = null;
    private previewFrameLoadPath: string | null = null;
    private previewFrameLoadVersion = 0;
    private disposed = false;

    constructor(options: BuildPreviewViewOptions) {
        this.ownerNode = options.ownerNode;
        this.spriteOffsetY = options.spriteOffsetY;
        this.isMainTaskPreview = options.isMainTaskPreview;
        this.onSpriteFrameReady = options.onSpriteFrameReady;
    }

    public show(placement: BuildPlacementResult, build: TBBuilding): cc.Node | null {
        if (this.disposed) {
            return null;
        }

        const preview = this.ensurePreviewNode();
        if (!preview) {
            return null;
        }

        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        const preBuild = this.ownerNode.getChildByName('preBuild');
        if (!buildLayer || !preBuild) {
            return null;
        }

        preview.parent = preBuild;
        preview.active = true;
        this.syncTransform(placement.build);
        preview.zIndex = LayerZIndex.BuildPreview;
        this.updateFrame(preview, build);
        this.applyVisual(preview);
        if (isBuildAvailabilityGridEnabled) {
            if (!this.placementGrid || !cc.isValid(this.placementGrid, true)) {
                this.placementGrid = BuildPlacementGrid.getOrCreate(this.ownerNode);
            }
            this.placementGrid.show(this, {
                x: placement.build.x,
                y: placement.build.y,
                lotx: Math.max(1, build.lotx || 1),
                loty: Math.max(1, build.loty || 1),
                ignoreGitemid: 0,
                showAllAvailable: this.isMainTaskPreview(),
            });
        }
        return preview;
    }

    public syncTransform(buildData: BuildData): void {
        const preview = this.getValidPreviewNode();
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        const preBuild = this.ownerNode.getChildByName('preBuild');
        if (!preview || !preview.active || !buildLayer || !preBuild || !cc.isValid(buildLayer, true)) {
            return;
        }

        const position = ServiceLocator.get<IMapService>(ServiceName.Map).getBuildPosition(buildData);
        const origin = preBuild.convertToNodeSpaceAR(buildLayer.convertToWorldSpaceAR(position));
        const xAxis = preBuild.convertToNodeSpaceAR(
            buildLayer.convertToWorldSpaceAR(cc.v2(position.x + 1, position.y)),
        );
        const yAxis = preBuild.convertToNodeSpaceAR(
            buildLayer.convertToWorldSpaceAR(cc.v2(position.x, position.y + 1)),
        );
        preview.setPosition(origin);
        preview.setScale(xAxis.sub(origin).mag(), yAxis.sub(origin).mag());
    }

    public hasActivePreview(): boolean {
        const previewNode = this.getValidPreviewNode();
        return !!previewNode && previewNode.active;
    }

    public hasLoadedSpriteFrame(): boolean {
        const previewNode = this.getValidPreviewNode();
        const spriteNode = previewNode ? previewNode.getChildByName('sp') : null;
        const sprite = spriteNode ? spriteNode.getComponent(cc.Sprite) : null;
        const spriteFrame = sprite ? sprite.spriteFrame : null;
        return !!(previewNode && previewNode.active && spriteFrame && cc.isValid(spriteFrame, true));
    }

    public getGuideTargetNode(): cc.Node | null {
        const previewNode = this.getValidPreviewNode();
        if (!previewNode || !previewNode.active) {
            return null;
        }

        const spriteNode = previewNode.getChildByName('sp');
        return spriteNode && spriteNode.activeInHierarchy ? spriteNode : previewNode;
    }

    public getControlWorldPosition(): cc.Vec2 {
        const previewNode = this.getValidPreviewNode();
        if (!previewNode) {
            return cc.v2();
        }

        const spriteNode = previewNode.getChildByName('sp');
        const size = spriteNode ? spriteNode.getContentSize() : previewNode.getContentSize();
        return previewNode.convertToWorldSpaceAR(cc.v2(0, size.height + this.spriteOffsetY));
    }

    public isLocationOnPreview(location: cc.Vec2): boolean {
        const previewNode = this.getValidPreviewNode();
        if (!previewNode) {
            return false;
        }

        if (previewNode.getBoundingBoxToWorld().contains(location)) {
            return true;
        }

        const spriteNode = previewNode.getChildByName('sp');
        return !!(spriteNode && spriteNode.getBoundingBoxToWorld().contains(location));
    }

    public hide(): void {
        const previewNode = this.getValidPreviewNode();
        if (previewNode && previewNode.parent) {
            this.stopFloat();
            previewNode.active = false;
        }
        this.releasePreviewFrame();
        this.placementGrid?.hide(this);
        this.placementGrid = null;
    }

    public dispose(): void {
        if (this.disposed) {
            return;
        }

        this.disposed = true;
        this.previewFrameLoadVersion++;
        this.releasePreviewFrame();
        this.destroyPreview();
    }

    private ensurePreviewNode(): cc.Node | null {
        const previewNode = this.getValidPreviewNode();
        if (previewNode && previewNode.parent) {
            return previewNode;
        }
        if (!cc.isValid(this.ownerNode, true)) {
            return null;
        }

        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        const preBuild = this.ownerNode.getChildByName('preBuild');
        if (!buildLayer || !preBuild) {
            return null;
        }

        const preview = new cc.Node('buildPlacePreview');
        preview.parent = preBuild;
        preview.setAnchorPoint(0.5, 0);
        preview.active = false;

        const spriteNode = new cc.Node('sp');
        spriteNode.parent = preview;
        spriteNode.setAnchorPoint(0.5, 0);
        spriteNode.setPosition(cc.v2(0, this.spriteOffsetY));
        spriteNode.addComponent(cc.Sprite);

        this.previewNode = preview;
        return preview;
    }

    private updateFrame(preview: cc.Node, build: TBBuilding): void {
        const spriteNode = preview.getChildByName('sp');
        const sprite = spriteNode ? spriteNode.getComponent(cc.Sprite) : null;
        if (!sprite || !spriteNode) {
            return;
        }

        const resourcePath = ServiceLocator.get<IMapService>(ServiceName.Map).getBuildSpriteFramePathForBuilding(
            build,
            build.itemid,
        );
        if (!resourcePath) {
            return;
        }
        if (this.ownedPreviewFrame && this.previewFramePath === resourcePath && cc.isValid(this.ownedPreviewFrame)) {
            this.applyPreviewFrame(preview, this.ownedPreviewFrame);
            return;
        }
        if (this.previewFrameLoadPath === resourcePath) {
            return;
        }

        this.releasePreviewFrame();
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        const preloadedFrame = mapService.acquireTaskTargetSpriteFrame(resourcePath);
        if (preloadedFrame) {
            this.ownedPreviewFrame = preloadedFrame;
            this.previewFramePath = resourcePath;
            this.applyPreviewFrame(preview, preloadedFrame);
            this.onSpriteFrameReady();
            return;
        }

        const loadVersion = ++this.previewFrameLoadVersion;
        this.previewFrameLoadPath = resourcePath;
        void mapService.loadSpriteFrame(resourcePath).then(spriteFrame => {
            if (this.previewFrameLoadPath === resourcePath && loadVersion === this.previewFrameLoadVersion) {
                this.previewFrameLoadPath = null;
            }
            if (!spriteFrame) {
                return;
            }
            if (
                this.disposed ||
                loadVersion !== this.previewFrameLoadVersion ||
                this.previewNode !== preview ||
                !cc.isValid(preview, true) ||
                !preview.activeInHierarchy
            ) {
                spriteFrame.decRef();
                return;
            }

            const previousFrame = this.ownedPreviewFrame;
            this.ownedPreviewFrame = spriteFrame;
            this.previewFramePath = resourcePath;
            this.applyPreviewFrame(preview, spriteFrame);
            if (previousFrame && cc.isValid(previousFrame)) {
                previousFrame.decRef();
            }
            this.onSpriteFrameReady();
        });
    }

    private applyPreviewFrame(preview: cc.Node, spriteFrame: cc.SpriteFrame): void {
        const spriteNode = preview.getChildByName('sp');
        const sprite = spriteNode ? spriteNode.getComponent(cc.Sprite) : null;
        if (!spriteNode || !sprite) {
            return;
        }
        const size = spriteFrame.getOriginalSize();
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.trim = false;
        sprite.spriteFrame = spriteFrame;
        preview.setContentSize(size);
        spriteNode.setContentSize(size);
        spriteNode.setPosition(cc.v2(0, this.spriteOffsetY));
        this.playFloat(spriteNode);
    }

    private releasePreviewFrame(): void {
        this.previewFrameLoadVersion++;
        this.previewFrameLoadPath = null;
        const previewNode = this.getValidPreviewNode();
        const spriteNode = previewNode ? previewNode.getChildByName('sp') : null;
        const sprite = spriteNode && cc.isValid(spriteNode, true) ? spriteNode.getComponent(cc.Sprite) : null;
        if (sprite) {
            (sprite as { spriteFrame: cc.SpriteFrame | null }).spriteFrame = null;
        }
        const spriteFrame = this.ownedPreviewFrame;
        this.ownedPreviewFrame = null;
        this.previewFramePath = null;
        if (spriteFrame && cc.isValid(spriteFrame)) {
            spriteFrame.decRef();
        }
    }

    private getValidPreviewNode(): cc.Node | null {
        const previewNode = this.previewNode;
        if (previewNode && cc.isValid(previewNode, true)) {
            return previewNode;
        }
        if (previewNode) {
            this.previewNode = null;
            this.floatNode = null;
        }
        return null;
    }

    private applyVisual(preview: cc.Node): void {
        preview.opacity = 255;
        preview.color = new cc.Color(255, 255, 255, 255);
        const spriteNode = preview.getChildByName('sp');
        if (!spriteNode) {
            return;
        }

        spriteNode.opacity = 255;
    }

    private playFloat(spriteNode: cc.Node): void {
        if (this.floatNode === spriteNode) {
            return;
        }

        this.floatNode = spriteNode;
        cc.Tween.stopAllByTarget(spriteNode);
        spriteNode.setPosition(cc.v2(0, this.spriteOffsetY));
        cc.tween(spriteNode)
            .repeatForever(
                cc
                    .tween()
                    .to(0.45, { y: this.spriteOffsetY + 18 })
                    .to(0.45, { y: this.spriteOffsetY }),
            )
            .start();
    }

    private stopFloat(): void {
        const previewNode = this.getValidPreviewNode();
        if (!previewNode) {
            return;
        }
        const spriteNode = previewNode.getChildByName('sp');
        if (!spriteNode) {
            return;
        }

        cc.Tween.stopAllByTarget(spriteNode);
        this.floatNode = null;
        spriteNode.setPosition(cc.v2(0, this.spriteOffsetY));
    }

    private destroyPreview(): void {
        this.hide();
        const previewNode = this.getValidPreviewNode();
        if (previewNode && previewNode.parent) {
            previewNode.destroy();
        }
        this.previewNode = null;
    }
}
