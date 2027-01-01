import CloudFogBaker, { type BakedCloud, type CloudBakeSteps } from './CloudFogBaker';
import type { FogDefinition } from './FogRegion';

const MAX_REVEAL_MASK_DIMENSION = 512;

interface MaskMember {
    definition: FogDefinition;
    progress: number;
}
type RevealPoints = (definition: FogDefinition) => cc.Vec2[];
interface MemberFront {
    distance: Uint16Array;
    noise: Uint8Array;
    radius: number;
    softness: number;
}
/** Source member/union normalization, retaining the client's independent center-out reveal. */
export default class CloudFogMask {
    public readonly texture: cc.Texture2D;
    private bytes: Uint8Array;
    private readonly sourceWidth: number;
    private readonly sourceHeight: number;
    private readonly maskWidth: number;
    private readonly maskHeight: number;
    private readonly sourceXIndices: Uint16Array;
    private readonly sourceYIndices: Uint16Array;
    private readonly fronts: Array<MemberFront | undefined> = [];
    private state = '';
    private disposed = false;

    public constructor(
        private baked: BakedCloud,
        private members: MaskMember[],
        private getRevealPoints: RevealPoints = definition => definition.points,
    ) {
        if (!baked.memberFields || !baked.unionField) throw new Error('CloudFog: missing member silhouettes');
        this.sourceWidth = baked.texture.width;
        this.sourceHeight = baked.texture.height;
        const scale = Math.min(1, MAX_REVEAL_MASK_DIMENSION / Math.max(this.sourceWidth, this.sourceHeight));
        this.maskWidth = Math.max(1, Math.min(MAX_REVEAL_MASK_DIMENSION, Math.ceil(this.sourceWidth * scale)));
        this.maskHeight = Math.max(1, Math.min(MAX_REVEAL_MASK_DIMENSION, Math.ceil(this.sourceHeight * scale)));
        this.sourceXIndices = this.createSourceIndices(this.sourceWidth, this.maskWidth);
        this.sourceYIndices = this.createSourceIndices(this.sourceHeight, this.maskHeight);
        this.texture = new cc.Texture2D();
        this.bytes = new Uint8Array(this.maskWidth * this.maskHeight * 4);
        this.texture.packable = false;
        this.texture.setFilters(cc.Texture2D.Filter.LINEAR, cc.Texture2D.Filter.LINEAR);
        this.texture.setWrapMode(cc.Texture2D.WrapMode.CLAMP_TO_EDGE, cc.Texture2D.WrapMode.CLAMP_TO_EDGE);
    }

    public update(): void {
        CloudFogBaker.finish(this.updateSteps());
    }

    public isCurrent(): boolean {
        return this.state === this.members.map(member => member.progress).join(',');
    }

    public *updateSteps(): CloudBakeSteps<void> {
        if (this.disposed) return;
        const state = this.members.map(member => member.progress).join(',');
        if (state === this.state) return;
        this.state = state;
        const progress = this.members.map(member => member.progress * member.progress * (3 - 2 * member.progress));
        if (progress.every(value => value === 0)) {
            // With every member still covered, the joint mask is fully opaque;
            // initialize it directly instead of normalizing each pixel.
            this.bytes.fill(255);
            this.texture.initWithData(this.bytes, cc.Texture2D.PixelFormat.RGBA8888, this.maskWidth, this.maskHeight);
            return;
        }
        progress.forEach((p, index) => {
            if (p > 0 && p < 1 && !this.fronts[index]) this.fronts[index] = this.prepareFront(this.members[index]);
            if (p <= 0 || p >= 1) this.fronts[index] = undefined;
        });
        const fields = this.baked.memberFields;
        const normalizer = this.baked.unionField;
        if (!fields || !normalizer) return;
        for (let y = 0; y < this.maskHeight; y++) {
            if ((y & 7) === 0) yield;
            const sourceRow = this.sourceYIndices[y] * this.sourceWidth;
            const maskRow = y * this.maskWidth;
            for (let x = 0; x < this.maskWidth; x++) {
                const maskIndex = maskRow + x;
                const sourceIndex = sourceRow + this.sourceXIndices[x];
                let joint = 1,
                    value = 0;
                for (let j = 0; j < progress.length; j++) {
                    let coverage = 0;
                    if (progress[j] <= 0) coverage = 1;
                    else if (progress[j] < 1) {
                        const front = this.fronts[j] || this.prepareFront(this.members[j]);
                        this.fronts[j] = front;
                        coverage = this.coverage(front, maskIndex, progress[j]);
                    }
                    joint = Math.min(joint, coverage);
                    value = Math.max(value, fields[j][sourceIndex] * coverage);
                }
                value = Math.max(value, normalizer[sourceIndex] * joint);
                const alpha = normalizer[sourceIndex]
                    ? Math.min(255, Math.round((255 * value) / normalizer[sourceIndex]))
                    : 255;
                const byteIndex = maskIndex * 4;
                this.bytes[byteIndex] = this.bytes[byteIndex + 1] = this.bytes[byteIndex + 2] = alpha;
                this.bytes[byteIndex + 3] = 255;
            }
        }
        this.texture.initWithData(this.bytes, cc.Texture2D.PixelFormat.RGBA8888, this.maskWidth, this.maskHeight);
    }

    private createSourceIndices(sourceSize: number, maskSize: number): Uint16Array {
        const indices = new Uint16Array(maskSize);
        for (let index = 0; index < maskSize; index++) {
            indices[index] = Math.min(sourceSize - 1, Math.floor(((index + 0.5) * sourceSize) / maskSize));
        }
        return indices;
    }

    private coverage(front: MemberFront, index: number, progress: number): number {
        const distance = (front.distance[index] / 65535) * front.radius;
        const radius = (front.radius + front.softness) * progress;
        const amplitude = Math.min(distance * 1.6, front.radius * progress * 0.8);
        const irregular = distance + (front.noise[index] / 255 - 0.5) * amplitude;
        const t = Math.max(0, Math.min(1, (irregular - radius + front.softness) / front.softness));
        return t * t * (3 - 2 * t);
    }

    private prepareFront(member: MaskMember): MemberFront {
        const { item } = this.baked;
        const points = this.getRevealPoints(member.definition);
        const xs = points.map(point => point.x),
            ys = points.map(point => point.y);
        const minX = Math.min.apply(null, xs),
            maxX = Math.max.apply(null, xs);
        const minY = Math.min.apply(null, ys),
            maxY = Math.max.apply(null, ys);
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        const size = Math.max(item.width, item.height);
        const u = 0.5 + (centerX - item.x) / item.width,
            v = 0.5 - (centerY - item.y) / item.height;
        // Keep pixel coordinates in the shared texture's space, but size each
        // reveal front from its own region. Using the union canvas here lets a
        // large neighbour make a smaller cloud clear before its center-out front arrives.
        const halfWidth = (maxX - minX) / (2 * size);
        const halfHeight = (maxY - minY) / (2 * size);
        const radius = Math.max(0.0001, Math.sqrt(halfWidth * halfWidth + halfHeight * halfHeight));
        const count = this.maskWidth * this.maskHeight;
        const front = {
            distance: new Uint16Array(count),
            noise: new Uint8Array(count),
            radius,
            softness: Math.max(1, member.definition.softness) / size,
        };
        for (let y = 0; y < this.maskHeight; y++)
            for (let x = 0; x < this.maskWidth; x++) {
                const offsetX = (((x + 0.5) / this.maskWidth - u) * item.width) / size;
                const offsetY = (((y + 0.5) / this.maskHeight - v) * item.height) / size;
                const index = y * this.maskWidth + x;
                front.distance[index] = Math.round(Math.min(1, Math.hypot(offsetX, offsetY) / radius) * 65535);
                const noise =
                    this.noise(offsetX * 8, offsetY * 8) * 0.68 + this.noise(offsetX * 16, offsetY * 16) * 0.32;
                front.noise[index] = Math.round(noise * 255);
            }
        return front;
    }

    private noise(x: number, y: number): number {
        const ix = Math.floor(x),
            iy = Math.floor(y);
        let fx = x - ix,
            fy = y - iy;
        fx = fx * fx * (3 - 2 * fx);
        fy = fy * fy * (3 - 2 * fy);
        const hash = (a: number, b: number) => {
            const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
            return value - Math.floor(value);
        };
        const lower = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx;
        const upper = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx;
        return lower * (1 - fy) + upper * fy;
    }

    public destroy(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.texture.destroy();
        this.fronts.length = 0;
        this.bytes = new Uint8Array(0);
        this.members = [];
        this.baked = null as unknown as BakedCloud;
    }

    public getMemoryBytes(): number {
        if (this.disposed) return 0;
        return (
            this.bytes.byteLength +
            this.sourceXIndices.byteLength +
            this.sourceYIndices.byteLength +
            (this.texture.width || 0) * (this.texture.height || 0) * 4 +
            this.fronts.reduce(
                (sum, front) => sum + (front ? front.distance.byteLength + front.noise.byteLength : 0),
                0,
            )
        );
    }
}
