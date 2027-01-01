import { FogRuntimeConfig, IS_CREATOR_EDITOR } from './FogConfig';

type PolygonColliderWithEditing = cc.PolygonCollider & {
    editing?: boolean;
};

export interface FogDefinition {
    id: string;
    initiallyUnlocked: boolean;
    softness: number;
    points: cc.Vec2[];
    patternId?: string;
    contourSize?: number;
    gapSize?: number;
    cloudBleed?: number;
    cloudBleedDirection?: cc.Vec2;
}

/** Returns the exact polygon used by CloudFog for rendering a region. */
export function getBakedFogPoints(definition: FogDefinition): cc.Vec2[] {
    const direction = definition.cloudBleedDirection;
    const bleed = Math.max(0, definition.cloudBleed || 0);
    if (!direction || bleed === 0 || definition.points.length < 3) return definition.points;
    const length = Math.hypot(direction.x, direction.y);
    if (length < 0.001) return definition.points;
    const dx = direction.x / length;
    const dy = direction.y / length;
    const center = definition.points.reduce(
        (sum, point) => ({
            x: sum.x + point.x / definition.points.length,
            y: sum.y + point.y / definition.points.length,
        }),
        { x: 0, y: 0 },
    );
    let edgeIndex = 0;
    let edgeScore = -Infinity;
    definition.points.forEach((point, index) => {
        const next = definition.points[(index + 1) % definition.points.length];
        const midpointX = (point.x + next.x) * 0.5;
        const midpointY = (point.y + next.y) * 0.5;
        const score = (midpointX - center.x) * dx + (midpointY - center.y) * dy;
        if (score > edgeScore) {
            edgeScore = score;
            edgeIndex = index;
        }
    });
    const nextIndex = (edgeIndex + 1) % definition.points.length;
    return definition.points.map((point, index) => {
        const shift = index === edgeIndex || index === nextIndex ? bleed : 0;
        return cc.v2(point.x + dx * shift, point.y + dy * shift);
    });
}

/** Region authoring component. Runtime code reads PolygonCollider points once. */
export default class FogRegion extends cc.Component {
    public editVertices = FogRuntimeConfig.region.editVertices;

    public regionId = FogRuntimeConfig.region.regionId;
    public patternId = '';

    public initiallyUnlocked = FogRuntimeConfig.region.initiallyUnlocked;

    public edgeSoftness = FogRuntimeConfig.region.edgeSoftness;
    public contourSize = FogRuntimeConfig.region.contourSize;
    public gapSize = FogRuntimeConfig.region.gapSize;
    public cloudBleed = 0;
    public cloudBleedDirection = cc.v2(0, 0);

    private signature = '';

    public onLoad(): void {
        this.ensurePolygon();

        if (!IS_CREATOR_EDITOR) {
            this.disableEditorGraphics();
            return;
        }

        this.syncVertexEditing();
        this.drawOutline();
    }

    public onEnable(): void {
        this.syncVertexEditing();
    }

    public onDisable(): void {
        const polygon = this.getComponent(cc.PolygonCollider);
        if (polygon) {
            (polygon as PolygonColliderWithEditing).editing = false;
        }
    }

    private syncVertexEditing(): void {
        const polygon = this.ensurePolygon();
        // The editor extension owns vertex handles. Native collider handles
        // must not intercept input in the authoring scene.
        const editablePolygon = polygon as PolygonColliderWithEditing;
        if (editablePolygon.editing) {
            editablePolygon.editing = false;
        }
    }

    private ensurePolygon(): cc.PolygonCollider {
        let polygon = this.getComponent(cc.PolygonCollider);
        if (!polygon) {
            polygon = this.addComponent(cc.PolygonCollider);
            const width = Math.max(1, this.node.width);
            const height = Math.max(1, this.node.height);
            const left = -width * this.node.anchorX;
            const bottom = -height * this.node.anchorY;
            polygon.points = [
                cc.v2(left, bottom),
                cc.v2(left + width, bottom),
                cc.v2(left + width, bottom + height),
                cc.v2(left, bottom + height),
            ];
        }

        if (!IS_CREATOR_EDITOR) {
            polygon.enabled = false;
            (polygon as PolygonColliderWithEditing).editing = false;
        }
        return polygon;
    }

    private localPoints(): cc.Vec2[] {
        const polygon = this.ensurePolygon();
        const offset = polygon.offset || cc.v2(0, 0);
        return polygon.points.map(point => cc.v2(point.x + offset.x, point.y + offset.y));
    }

    public update(): void {
        if (!IS_CREATOR_EDITOR) {
            return;
        }

        this.syncVertexEditing();
        const signature = this.localPoints()
            .map(point => `${point.x},${point.y}`)
            .join(';');
        if (signature !== this.signature) {
            this.signature = signature;
            this.drawOutline();
        }
    }

    private drawOutline(): void {
        if (!IS_CREATOR_EDITOR) {
            return;
        }

        let graphics = this.getComponent(cc.Graphics);
        if (!graphics) {
            graphics = this.addComponent(cc.Graphics);
        }

        graphics.clear();
        graphics.enabled = true;

        const points = this.localPoints();
        if (points.length < 2) {
            return;
        }
        graphics.strokeColor = cc.color(195, 139, 54);
        graphics.lineWidth = 3;
        graphics.moveTo(points[0].x, points[0].y);
        points.slice(1).forEach(point => graphics.lineTo(point.x, point.y));
        graphics.close();
        graphics.stroke();
    }

    private disableEditorGraphics(): void {
        const graphics = this.getComponent(cc.Graphics);
        if (!graphics) {
            return;
        }

        const renderGraphics = graphics as cc.Graphics & { disableRender?: () => void };
        if (renderGraphics.disableRender) {
            renderGraphics.disableRender();
        }
        graphics.enabled = false;
    }

    public toFogDefinition(fogNode: cc.Node): FogDefinition {
        const points = this.localPoints();
        if (points.length < 3 || points.some(point => !Number.isFinite(point.x) || !Number.isFinite(point.y))) {
            throw new Error(`FogRegion ${this.regionId} requires at least 3 valid polygon vertices`);
        }

        let area = 0;
        points.forEach((point, index) => {
            const next = points[(index + 1) % points.length];
            area += point.x * next.y - next.x * point.y;
        });
        if (Math.abs(area) < 0.001) {
            throw new Error(`FogRegion ${this.regionId} has zero area`);
        }
        if (
            typeof this.regionId !== 'string' ||
            !this.regionId.trim() ||
            !Number.isFinite(this.edgeSoftness) ||
            this.edgeSoftness < 0
        ) {
            throw new Error('FogRegion requires a nonempty ID and nonnegative edge softness');
        }

        return {
            id: this.regionId,
            patternId: this.patternId || this.regionId,
            initiallyUnlocked: this.initiallyUnlocked,
            softness: this.edgeSoftness,
            contourSize: this.contourSize,
            gapSize: this.gapSize,
            cloudBleed: this.cloudBleed,
            cloudBleedDirection: this.cloudBleedDirection,
            points: points.map(point => fogNode.convertToNodeSpaceAR(this.node.convertToWorldSpaceAR(point))),
        };
    }
}
