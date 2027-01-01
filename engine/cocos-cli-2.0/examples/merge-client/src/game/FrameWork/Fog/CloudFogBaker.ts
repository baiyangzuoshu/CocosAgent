import { FogRuntimeConfig } from './FogConfig';

// Batch iteration checkpoints without changing the order or math of the bake.
const CLOUD_BAKE_ROW_BATCH_SIZE = 64;
const CLOUD_BAKE_PIXEL_BATCH_SIZE = 65536;
const CLOUD_BAKE_EDGE_BATCH_SIZE = 128;
const CLOUD_NOISE_HASH_CACHE_SIZE = 1 << 14;
const CLOUD_NOISE_HASH_CACHE_MASK = CLOUD_NOISE_HASH_CACHE_SIZE - 1;

/** Nested CPU steps use explicit iteration, compatible with the project's ES5 target. */
export type CloudBakeSteps<T> = Generator<CloudBakeChild | void, T, unknown>;
interface CloudBakeChild extends Generator<CloudBakeChild | void, unknown, unknown> {}

export class CloudBakeJob<T> {
    private stack: CloudBakeChild[];
    private input: unknown;
    private cancelled = false;
    public constructor(steps: CloudBakeSteps<T>) {
        this.stack = [steps];
    }
    public next(): IteratorResult<void, T> {
        if (this.cancelled) throw new Error('Cloud bake cancelled');
        while (this.stack.length) {
            const current = this.stack[this.stack.length - 1];
            const result = current.next(this.input);
            this.input = undefined;
            if (result.done) {
                this.stack.pop();
                if (!this.stack.length) return { done: true, value: result.value as T };
                this.input = result.value;
            } else {
                const child = result.value as CloudBakeChild | void;
                if (child) this.stack.push(child);
                else return { done: false, value: undefined };
            }
        }
        throw new Error('Cloud bake already finished');
    }
    public cancel(): void {
        this.cancelled = true;
        this.stack
            .splice(0)
            .reverse()
            .forEach(steps => steps.return(undefined));
        this.input = undefined;
    }
}

export interface CloudPixels {
    base: Uint8Array;
    interior: Uint8Array;
}
export interface CloudLayoutItem {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface BakedCloud {
    texture: cc.Texture2D;
    item: CloudLayoutItem;
    memberFields?: Uint8Array[];
    unionField?: Uint8Array;
}
interface CloudMember {
    points: cc.Vec2[];
    id: string;
}
interface CloudGroupBakeOptions {
    members: CloudMember[];
    textureSize: number;
}
interface CloudBounds {
    left: number;
    top: number;
    width: number;
    height: number;
}
interface CloudVariant {
    turn: number;
    cos: number;
    sin: number;
    mirror: number;
    spanX: number;
    spanY: number;
    centerX: number;
    centerY: number;
    phaseX: number;
    phaseY: number;
}
interface CloudRasterOptions {
    width: number;
    height: number;
}
interface CloudInteriorDistanceOptions extends CloudRasterOptions {
    alpha: Float32Array;
    bounds?: CloudBounds;
    maxDistance?: { value: number };
}
interface CloudLayoutOptions {
    points: cc.Vec2[];
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    scale?: number;
    regionId?: string;
}
interface CloudRegionBakeOptions {
    layout: CloudLayoutItem[];
    regionPoints: cc.Vec2[];
    regionId: string;
    textureSize: number;
    members?: CloudMember[];
}
interface CloudConnectionOptions extends CloudRasterOptions {
    alpha: Float32Array;
    fields: Uint8Array[];
    fieldBounds?: CloudBounds[];
    resolution: number;
    radius: number;
}
interface CloudBlurOptions extends CloudRasterOptions {
    field: Float32Array;
    radius: number;
}
interface CloudEdgeOptions {
    x: number;
    y: number;
    distance: number;
    band: number;
}
interface CloudRoundOptions extends CloudRasterOptions {
    alpha: Float32Array;
    radius: number;
    distance?: Float32Array;
    bounds?: CloudBounds;
    thresholdOutput?: boolean;
}
interface CloudNotchOptions extends CloudRasterOptions {
    alpha: Float32Array;
    resolution: number;
    regionId: string;
}
interface CloudShadeOptions extends CloudRasterOptions {
    alpha: Float32Array;
    worldLeft: number;
    worldTop: number;
    resolution: number;
    regionPoints: cc.Vec2[];
    regionId: string;
    contourReady: boolean;
}
interface CloudFillOptions extends CloudRasterOptions {
    points: cc.Vec2[];
    left: number;
    top: number;
    resolution: number;
}
interface CloudEnvelopeOptions extends CloudFillOptions {
    signed: Float32Array;
    inside: Float32Array;
    regionId: string;
    radius: number;
}
interface CloudContourOptions extends CloudFillOptions {
    inside: Float32Array;
    regionId: string;
    radius: number;
}
interface CloudSignedDistanceOptions extends CloudRasterOptions {
    field: Float32Array | Uint8Array;
    threshold: number;
    fieldOffset?: number;
    fieldStride?: number;
    distanceBuffer?: Float32Array;
    positiveBuffer?: Uint8Array;
    normalizeScale?: number;
    merge?: CloudDistanceMergeOptions;
}
interface CloudDistanceMergeOptions {
    combined: Float32Array;
    alpha: Float32Array;
    offset?: number;
    stride?: number;
    blendRadius: number;
    feather: number;
}
/** Region RGBA baker ported from merge_design/yun/yun, preserving its artwork and contour math. */
export default class CloudFogBaker {
    public textureSize = FogRuntimeConfig.mapFog.textureSize;
    public scale = 1;
    private _cloudPixels: Uint8Array;
    private _interiorPixels: Uint8Array;
    private _cloudAlpha: Float32Array = new Float32Array(0);
    private _cloudKernelDistance: Float32Array = new Float32Array(0);
    private _cloudKernelMaxDistance = 0;
    private _cloudKernelBounds: CloudBounds = { left: 0, top: 0, width: 0, height: 0 };
    private readonly noiseHashKeysA = new Int32Array(CLOUD_NOISE_HASH_CACHE_SIZE);
    private readonly noiseHashKeysB = new Int32Array(CLOUD_NOISE_HASH_CACHE_SIZE);
    private readonly noiseHashValues = new Float64Array(CLOUD_NOISE_HASH_CACHE_SIZE);
    private readonly cloudColorSample = [0, 0, 0];
    private readonly cloudEdgeOptions: CloudEdgeOptions = { x: 0, y: 0, distance: 0, band: 0 };
    public constructor(pixels: CloudPixels) {
        this._cloudPixels = pixels.base;
        this._interiorPixels = pixels.interior;
        this._readCloudAlpha();
    }
    /** Drain the same steps for tools and explicit synchronous callers. */
    public static finish<T>(steps: CloudBakeSteps<T>): T {
        const job = new CloudBakeJob(steps);
        let result = job.next();
        while (!result.done) result = job.next();
        return result.value;
    }
    public bake(points: cc.Vec2[], id: string, textureSize = this.textureSize): BakedCloud | null {
        return CloudFogBaker.finish(this.bakeSteps(points, id, textureSize));
    }
    public bakeGroup(options: CloudGroupBakeOptions): BakedCloud | null {
        return CloudFogBaker.finish(this.bakeGroupSteps(options));
    }
    private *bakeSteps(
        points: cc.Vec2[],
        id: string,
        textureSize = this.textureSize,
    ): CloudBakeSteps<BakedCloud | null> {
        const xs = points.map(point => point.x),
            ys = points.map(point => point.y);
        const layout = this._cloudLayout({
            points,
            minX: Math.min.apply(null, xs),
            minY: Math.min.apply(null, ys),
            maxX: Math.max.apply(null, xs),
            maxY: Math.max.apply(null, ys),
            scale: this.scale,
            regionId: id,
        });
        return (yield this._bakeCloudRegion({
            layout,
            regionPoints: points,
            regionId: id,
            textureSize,
        })) as BakedCloud | null;
    }
    public *bakeGroupSteps(options: CloudGroupBakeOptions): CloudBakeSteps<BakedCloud | null> {
        const { members, textureSize } = options;
        if (members.length === 1)
            return (yield this.bakeSteps(members[0].points, members[0].id, textureSize)) as BakedCloud | null;
        const points = members.reduce((all, member) => all.concat(member.points), [] as cc.Vec2[]);
        if (!points.length) return null;
        const xs = points.map(point => point.x),
            ys = points.map(point => point.y);
        const minX = Math.min.apply(null, xs),
            maxX = Math.max.apply(null, xs);
        const minY = Math.min.apply(null, ys),
            maxY = Math.max.apply(null, ys);
        return (yield this._bakeCloudRegion({
            layout: [{ x: (minX + maxX) / 2, y: (minY + maxY) / 2, width: maxX - minX, height: maxY - minY }],
            regionPoints: points,
            regionId: members[0].id,
            textureSize,
            members,
        })) as BakedCloud | null;
    }
    /** Positive-area intersection, including containment and collinear overlap; touching edges stay separate. */
    public static regionsOverlap(a: cc.Vec2[], b: cc.Vec2[]): boolean {
        const bounds = (points: cc.Vec2[]) => ({
            left: Math.min.apply(
                null,
                points.map(point => point.x),
            ),
            right: Math.max.apply(
                null,
                points.map(point => point.x),
            ),
            bottom: Math.min.apply(
                null,
                points.map(point => point.y),
            ),
            top: Math.max.apply(
                null,
                points.map(point => point.y),
            ),
        });
        const aa = bounds(a),
            bb = bounds(b);
        if (
            Math.min(aa.right, bb.right) <= Math.max(aa.left, bb.left) ||
            Math.min(aa.top, bb.top) <= Math.max(aa.bottom, bb.bottom)
        )
            return false;
        const cross = (p: cc.Vec2, q: cc.Vec2, r: cc.Vec2) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
        for (let i = 0; i < a.length; i++)
            for (let j = 0; j < b.length; j++) {
                const p = a[i],
                    q = a[(i + 1) % a.length],
                    r = b[j],
                    s = b[(j + 1) % b.length];
                if (cross(p, q, r) * cross(p, q, s) < 0 && cross(r, s, p) * cross(r, s, q) < 0) return true;
            }
        const levels = Array.from(new Set(a.concat(b).map(point => point.y))).sort((x, y) => x - y);
        const intervals = (points: cc.Vec2[], y: number) => {
            const xs: number[] = [];
            points.forEach((p, index) => {
                const q = points[(index + 1) % points.length];
                if (p.y > y !== q.y > y) xs.push(p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y));
            });
            return xs.sort((x, y) => x - y);
        };
        for (let k = 1; k < levels.length; k++) {
            const y = (levels[k - 1] + levels[k]) / 2;
            if (y <= Math.max(aa.bottom, bb.bottom) || y >= Math.min(aa.top, bb.top)) continue;
            const x = intervals(a, y),
                z = intervals(b, y);
            for (let i = 0; i + 1 < x.length; i += 2)
                for (let j = 0; j + 1 < z.length; j += 2)
                    if (Math.min(x[i + 1], z[j + 1]) > Math.max(x[i], z[j])) return true;
        }
        return false;
    }
    public static decodePixels(encoded: string): Uint8Array {
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        if (typeof encoded !== 'string' || encoded.length !== 349528) {
            throw new Error('CloudFog: invalid baked RGBA pixel data');
        }
        const pixels = new Uint8Array(256 * 256 * 4);
        let offset = 0;
        for (let i = 0; i < encoded.length; i += 4) {
            const a = alphabet.indexOf(encoded[i]),
                b = alphabet.indexOf(encoded[i + 1]);
            const c = encoded[i + 2] === '=' ? 0 : alphabet.indexOf(encoded[i + 2]);
            const d = encoded[i + 3] === '=' ? 0 : alphabet.indexOf(encoded[i + 3]);
            if (a < 0 || b < 0 || c < 0 || d < 0) throw new Error('CloudFog: invalid pixel encoding');
            const bits = (a << 18) | (b << 12) | (c << 6) | d;
            pixels[offset++] = (bits >>> 16) & 255;
            if (offset < pixels.length) pixels[offset++] = (bits >>> 8) & 255;
            if (offset < pixels.length) pixels[offset++] = bits & 255;
        }
        return pixels;
    }
    private _edgeNoise(x: number, y: number): number {
        const ix = Math.floor(x),
            iy = Math.floor(y);
        let fx = x - ix,
            fy = y - iy;
        fx = fx * fx * (3 - 2 * fx);
        fy = fy * fy * (3 - 2 * fy);
        const top = this._edgeNoiseHash(ix, iy) * (1 - fx) + this._edgeNoiseHash(ix + 1, iy) * fx;
        const bottom = this._edgeNoiseHash(ix, iy + 1) * (1 - fx) + this._edgeNoiseHash(ix + 1, iy + 1) * fx;
        return top * (1 - fy) + bottom * fy;
    }
    private _edgeNoiseHash(a: number, b: number): number {
        const slot = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) & CLOUD_NOISE_HASH_CACHE_MASK;
        if (this.noiseHashKeysA[slot] === a && this.noiseHashKeysB[slot] === b) return this.noiseHashValues[slot];

        const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
        const result = value - Math.floor(value);
        this.noiseHashKeysA[slot] = a;
        this.noiseHashKeysB[slot] = b;
        this.noiseHashValues[slot] = result;
        return result;
    }
    private _readCloudAlpha(): void {
        const pixels = this._cloudPixels;
        this._cloudPixels = pixels;
        this._cloudAlpha = new Float32Array(256 * 256);
        for (let i = 0; i < this._cloudAlpha.length; i++) this._cloudAlpha[i] = pixels[i * 4 + 3] / 255;
        const inside = new Float32Array(256 * 256),
            outside = new Float32Array(256 * 256);
        for (let y = 0; y < 256; y++)
            for (let x = 0; x < 256; x++) {
                const i = y * 256 + x;
                inside[i] = x > 0 && x < 255 && y > 0 && y < 255 && this._cloudAlpha[i] >= 0.5 ? 1 : 0;
            }
        const roundedKernel = CloudFogBaker.finish(
            this._roundCloudContour({ alpha: inside, width: 256, height: 256, radius: 12 }),
        );
        for (let i = 0; i < inside.length; i++) {
            inside[i] = roundedKernel[i] >= 0.5 ? 1 : 0;
            outside[i] = 1 - inside[i];
        }
        const inner = CloudFogBaker.finish(this._cloudInteriorDistance({ alpha: inside, width: 256, height: 256 })),
            outer = CloudFogBaker.finish(this._cloudInteriorDistance({ alpha: outside, width: 256, height: 256 }));
        this._cloudKernelDistance = new Float32Array(256 * 256);
        this._cloudKernelMaxDistance = 0;
        for (let i = 0; i < inner.length; i++) {
            const value = (this._cloudKernelDistance[i] = inner[i] - outer[i]);
            if (value > this._cloudKernelMaxDistance) this._cloudKernelMaxDistance = value;
        }
        // Remove sub-pixel alpha chatter from the generated source while
        // retaining its broad rounded crowns and shallow recesses.
        for (let pass = 0; pass < 2; pass++)
            this._cloudKernelDistance = CloudFogBaker.finish(
                this._blurCloudField({
                    field: this._cloudKernelDistance,
                    width: 256,
                    height: 256,
                    radius: 6,
                }),
            );
        this._cloudKernelBounds = CloudFogBaker.finish(this._cloudVisibleBounds(inside, 256, 256));
    }
    private _sampleCloudAlpha(u: number, v: number): number {
        if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
        if (this._cloudAlpha) {
            const x = Math.max(0, Math.min(255, u * 256 - 0.5)),
                y = Math.max(0, Math.min(255, v * 256 - 0.5));
            const ix = Math.floor(x),
                iy = Math.floor(y),
                fx = x - ix,
                fy = y - iy;
            const right = Math.min(255, ix + 1),
                bottom = Math.min(255, iy + 1),
                a = this._cloudAlpha;
            return (
                (a[iy * 256 + ix] * (1 - fx) + a[iy * 256 + right] * fx) * (1 - fy) +
                (a[bottom * 256 + ix] * (1 - fx) + a[bottom * 256 + right] * fx) * fy
            );
        }
        // Native fallback uses the same union/shading pipeline, with a soft
        // organic silhouette when source image pixels are unavailable.
        const angle = Math.atan2(v - 0.5, u - 0.5),
            radius = 0.39 + 0.025 * Math.sin(angle * 5) + 0.018 * Math.cos(angle * 7);
        return Math.max(0, Math.min(1, (radius - Math.hypot(u - 0.5, v - 0.5)) * 45));
    }
    private _sampleCloudColor(u: number, v: number): number[] | null {
        if (!this._interiorPixels && !this._cloudPixels) return null;
        const x = Math.max(0, Math.min(255, u * 256 - 0.5)),
            y = Math.max(0, Math.min(255, v * 256 - 0.5));
        const ix = Math.floor(x),
            iy = Math.floor(y),
            fx = x - ix,
            fy = y - iy;
        const right = Math.min(255, ix + 1),
            bottom = Math.min(255, iy + 1),
            p = this._interiorPixels || this._cloudPixels;
        for (let k = 0; k < 3; k++)
            this.cloudColorSample[k] =
                (p[(iy * 256 + ix) * 4 + k] * (1 - fx) + p[(iy * 256 + right) * 4 + k] * fx) * (1 - fy) +
                (p[(bottom * 256 + ix) * 4 + k] * (1 - fx) + p[(bottom * 256 + right) * 4 + k] * fx) * fy;
        return this.cloudColorSample;
    }
    private _sampleCloudKernel(u: number, v: number): number {
        const rawX = u * 256 - 0.5,
            rawY = v * 256 - 0.5;
        let x = rawX,
            y = rawY,
            correction = 0;
        if (rawX < 0 || rawX > 255 || rawY < 0 || rawY > 255) {
            x = Math.max(0, Math.min(255, rawX));
            y = Math.max(0, Math.min(255, rawY));
            correction = Math.hypot(rawX - x, rawY - y);
        }
        const ix = Math.floor(x),
            iy = Math.floor(y),
            fx = x - ix,
            fy = y - iy;
        const right = Math.min(255, ix + 1),
            bottom = Math.min(255, iy + 1),
            p = this._cloudKernelDistance;
        return (
            (p[iy * 256 + ix] * (1 - fx) + p[iy * 256 + right] * fx) * (1 - fy) +
            (p[bottom * 256 + ix] * (1 - fx) + p[bottom * 256 + right] * fx) * fy -
            correction
        );
    }
    private _cloudSilhouetteAlpha(u: number, v: number, variant: CloudVariant): number {
        // Orient and gently reshape the source silhouette, independently
        // from interior lighting. Every cloud gets different lobes/notches.
        let x = u - 0.5,
            y = v - 0.5;
        if (variant.mirror < 0) x = -x;
        for (let i = 0; i < variant.turn; i++) {
            const previous = x;
            x = -y;
            y = previous;
        }
        const warpX = 0.022 * Math.sin(y * 5 + variant.phaseX) + 0.008 * Math.sin(x * 3 + y * 2 + variant.phaseY);
        const warpY = 0.022 * Math.sin(x * 5 + variant.phaseY) + 0.008 * Math.sin(y * 3 - x * 2 + variant.phaseX);
        return this._sampleCloudAlpha(0.5 + x + warpX, 0.5 + y + warpY);
    }
    private _cloudLayout(options: CloudLayoutOptions): CloudLayoutItem[] {
        const { points, minX, minY, maxX, maxY, scale, regionId } = options;
        const width = maxX - minX,
            height = maxY - minY;
        if (width <= 0 || height <= 0) return [];
        const step = Math.max(width, height) / 56,
            cells: Array<{
                x: number;
                y: number;
                distance: number;
                alpha: number;
            }> = [];
        const inside = (x: number, y: number) => {
            let hit = false;
            for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
                const a = points[j],
                    b = points[i];
                if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
            }
            return hit;
        };
        for (let y = minY + step / 2; y < maxY; y += step)
            for (let x = minX + step / 2; x < maxX; x += step) {
                if (!inside(x, y)) continue;
                let distance = Infinity;
                points.forEach((a, i) => {
                    const b = points[(i + 1) % points.length],
                        dx = b.x - a.x,
                        dy = b.y - a.y;
                    const t = Math.max(
                        0,
                        Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / Math.max(0.001, dx * dx + dy * dy)),
                    );
                    distance = Math.min(distance, Math.hypot(x - a.x - t * dx, y - a.y - t * dy));
                });
                cells.push({ x, y, distance, alpha: 0 });
            }
        if (!cells.length) return [];
        const layout: CloudLayoutItem[] = [],
            main = (Math.min(width, height) / 0.82) * Math.max(0.5, Math.min(2, scale || 1));
        const add = (x: number, y: number, size: number) => {
            layout.push({ x, y, width: size, height: size });
            const silhouette = this._cloudTextureVariant(`${String(regionId || 'default')}-outline-${x},${y},${size}`);
            cells.forEach(cell => {
                const a = this._cloudSilhouetteAlpha(
                    (cell.x - x) / (size * 0.9) + 0.5,
                    0.5 - (cell.y - y) / (size * 0.9),
                    silhouette,
                );
                cell.alpha = 1 - (1 - cell.alpha) * (1 - a);
            });
        };
        // Start with one large cloud using the oval source at the deepest point in the region.
        const center = cells.reduce((best, c) => (c.distance > best.distance ? c : best), cells[0]);
        add(center.x, center.y, main);
        // Fill only uncovered samples, largest remaining interior gaps first.
        // Overlap the opaque cores so the region reads as a connected bank.
        for (let i = 0; i < 7; i++) {
            let next:
                    | {
                          x: number;
                          y: number;
                          distance: number;
                          alpha: number;
                      }
                    | undefined,
                priority = 0;
            cells.forEach(cell => {
                if (cell.alpha >= 0.88 || cell.distance < Math.min(width, height) * 0.12) return;
                const score = (1 - cell.alpha) * (cell.distance + step);
                if (score > priority) {
                    priority = score;
                    next = cell;
                }
            });
            if (!next) break;
            const size = Math.max(main * 0.6, Math.min(main, next.distance * 3.0));
            add(next.x, next.y, size);
        }
        return layout.sort((a, b) => a.width - b.width);
    }
    private *_blurCloudField(options: CloudBlurOptions): CloudBakeSteps<Float32Array> {
        const { field, width, height, radius } = options;
        const temporary = new Float32Array(field.length),
            result = new Float32Array(field.length);
        for (let y = 0; y < height; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;

            let sum = 0;
            for (let k = -radius; k <= radius; k++) sum += field[y * width + Math.max(0, Math.min(width - 1, k))];
            for (let x = 0; x < width; x++) {
                temporary[y * width + x] = sum / (radius * 2 + 1);
                sum +=
                    field[y * width + Math.min(width - 1, x + radius + 1)] - field[y * width + Math.max(0, x - radius)];
            }
        }
        const verticalSums = new Float64Array(width);
        for (let x = 0; x < width; x++) {
            let sum = 0;
            for (let k = -radius; k <= radius; k++) sum += temporary[Math.max(0, Math.min(height - 1, k)) * width + x];
            verticalSums[x] = sum;
        }
        for (let y = 0; y < height; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;

            const rowOffset = y * width,
                addOffset = Math.min(height - 1, y + radius + 1) * width,
                subtractOffset = Math.max(0, y - radius) * width;
            for (let x = 0; x < width; x++) {
                result[rowOffset + x] = verticalSums[x] / (radius * 2 + 1);
                verticalSums[x] += temporary[addOffset + x] - temporary[subtractOffset + x];
            }
        }
        return result;
    }
    private _cloudEdgeOpacity(options: CloudEdgeOptions): number {
        const { x, y, distance, band } = options;
        if (distance >= band) return 1;
        const patch =
            this._edgeNoise(x / 42 + 17.6, y / 42 + 8.3) * 0.7 + this._edgeNoise(x / 95 + 3.1, y / 95 + 24.8) * 0.3;
        const localBand = band * (0.28 + 0.72 * patch);
        const t = Math.max(0, Math.min(1, distance / localBand));
        // Fade from transparent to opaque across an inward-only band.
        // A gradual start avoids the opaque silhouette rim of the source.
        const transition = t * t * (3 - 2 * t);
        const haze = this._edgeNoise(x / 85 + 7.4, y / 85 + 33.2);
        let pocket = Math.max(0, Math.min(1, (haze - 0.52) / 0.2));
        pocket = pocket * pocket * (3 - 2 * pocket);
        const depth = Math.max(0, Math.min(1, distance / band)),
            inward = 1 - depth * depth * (3 - 2 * depth);
        return transition * (1 - (1 - transition) * (0.1 + 0.34 * patch)) * (1 - pocket * inward * 0.55);
    }
    private _cloudTextureVariant(id: string): CloudVariant {
        const key = String(id || 'default');
        let seed = 2166136261;
        for (let i = 0; i < key.length; i++) seed = Math.imul(seed ^ key.charCodeAt(i), 16777619) >>> 0;
        const random = () => {
            seed = (seed + 0x6d2b79f5) >>> 0;
            let t = seed;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        const turn = seed % 4;
        const angle = (random() - 0.5) * 0.22;
        const variant = {
            turn,
            cos: Math.cos(angle),
            sin: Math.sin(angle),
            mirror: random() < 0.5 ? -1 : 1,
            spanX: 0.58 + random() * 0.08,
            spanY: 0.26 + random() * 0.06,
            centerX: 0.44 + random() * 0.12,
            centerY: 0.44 + random() * 0.12,
            phaseX: random() * Math.PI * 2,
            phaseY: random() * Math.PI * 2,
        };
        return variant;
    }
    private *_cloudInteriorDistance(options: CloudInteriorDistanceOptions): CloudBakeSteps<Float32Array> {
        const { alpha, width, height, bounds, maxDistance } = options;
        const distance = new Float32Array(alpha.length),
            diagonal = Math.SQRT2;
        let left = width,
            top = height,
            right = -1,
            bottom = -1;
        for (let y = 0; y < height; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
            for (let x = 0; x < width; x++) {
                const i = y * width + x,
                    inside = alpha[i] >= 0.5;
                let nearest = inside ? width + height : 0;
                if (bounds && inside) {
                    if (x < left) left = x;
                    if (x > right) right = x;
                    if (y < top) top = y;
                    if (y > bottom) bottom = y;
                }
                if (x > 0) {
                    const candidate = distance[i - 1] + 1;
                    if (candidate < nearest) nearest = candidate;
                }
                if (y > 0) {
                    const above = distance[i - width] + 1;
                    if (above < nearest) nearest = above;
                    if (x > 0) {
                        const upperLeft = distance[i - width - 1] + diagonal;
                        if (upperLeft < nearest) nearest = upperLeft;
                    }
                    if (x + 1 < width) {
                        const upperRight = distance[i - width + 1] + diagonal;
                        if (upperRight < nearest) nearest = upperRight;
                    }
                }
                distance[i] = nearest;
            }
        }
        if (bounds) {
            bounds.left = right < left ? 0 : left;
            bounds.top = right < left ? 0 : top;
            bounds.width = right < left ? width : Math.max(1, right - left + 1);
            bounds.height = right < left ? height : Math.max(1, bottom - top + 1);
        }
        for (let y = height - 1; y >= 0; y--) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
            for (let x = width - 1; x >= 0; x--) {
                const i = y * width + x;
                let nearest = distance[i];
                if (x + 1 < width) {
                    const candidate = distance[i + 1] + 1;
                    if (candidate < nearest) nearest = candidate;
                }
                if (y + 1 < height) {
                    const below = distance[i + width] + 1;
                    if (below < nearest) nearest = below;
                    if (x > 0) {
                        const lowerLeft = distance[i + width - 1] + diagonal;
                        if (lowerLeft < nearest) nearest = lowerLeft;
                    }
                    if (x + 1 < width) {
                        const lowerRight = distance[i + width + 1] + diagonal;
                        if (lowerRight < nearest) nearest = lowerRight;
                    }
                }
                distance[i] = nearest;
                if (maxDistance && distance[i] > maxDistance.value) maxDistance.value = distance[i];
            }
        }
        return distance;
    }
    /** Both sides use the same chamfer metric; propagate them together. */
    private *_cloudSignedDistance(options: CloudSignedDistanceOptions): CloudBakeSteps<Float32Array> {
        const { field, width, height, threshold } = options;
        const distance = options.distanceBuffer || new Float32Array(field.length),
            positive = options.positiveBuffer || new Uint8Array(field.length),
            fieldOffset = options.fieldOffset || 0,
            fieldStride = options.fieldStride || width,
            normalizeScale = options.normalizeScale,
            merge = options.merge;
        const mergeOffset = merge ? merge.offset || 0 : 0,
            mergeStride = merge ? merge.stride || width : width;
        const diagonal = Math.SQRT2;
        for (let y = 0; y < height; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
            const rowOffset = y * width,
                aboveOffset = rowOffset - width,
                fieldRowOffset = options.fieldOffset !== undefined ? fieldOffset + y * fieldStride : rowOffset;
            for (let x = 0; x < width; x++) {
                const i = rowOffset + x,
                    sign = (positive[i] = field[fieldRowOffset + x] >= threshold ? 1 : 0);
                let nearest = width + height;
                if (x > 0) {
                    const candidate = (positive[i - 1] === sign ? distance[i - 1] : 0) + 1;
                    if (candidate < nearest) nearest = candidate;
                }
                if (y > 0) {
                    const above = (positive[aboveOffset + x] === sign ? distance[aboveOffset + x] : 0) + 1;
                    if (above < nearest) nearest = above;
                    if (x > 0) {
                        const upperLeft =
                            (positive[aboveOffset + x - 1] === sign ? distance[aboveOffset + x - 1] : 0) + diagonal;
                        if (upperLeft < nearest) nearest = upperLeft;
                    }
                    if (x + 1 < width) {
                        const upperRight =
                            (positive[aboveOffset + x + 1] === sign ? distance[aboveOffset + x + 1] : 0) + diagonal;
                        if (upperRight < nearest) nearest = upperRight;
                    }
                }
                distance[i] = nearest;
            }
        }
        for (let y = height - 1; y >= 0; y--) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
            const rowOffset = y * width,
                belowOffset = rowOffset + width;
            for (let x = width - 1; x >= 0; x--) {
                const i = rowOffset + x,
                    sign = positive[i];
                let nearest = distance[i];
                if (x + 1 < width) {
                    const candidate = (positive[i + 1] === sign ? distance[i + 1] : 0) + 1;
                    if (candidate < nearest) nearest = candidate;
                }
                if (y + 1 < height) {
                    const below = (positive[belowOffset + x] === sign ? distance[belowOffset + x] : 0) + 1;
                    if (below < nearest) nearest = below;
                    if (x > 0) {
                        const lowerLeft =
                            (positive[belowOffset + x - 1] === sign ? distance[belowOffset + x - 1] : 0) + diagonal;
                        if (lowerLeft < nearest) nearest = lowerLeft;
                    }
                    if (x + 1 < width) {
                        const lowerRight =
                            (positive[belowOffset + x + 1] === sign ? distance[belowOffset + x + 1] : 0) + diagonal;
                        if (lowerRight < nearest) nearest = lowerRight;
                    }
                }
                distance[i] = nearest;
            }
        }
        let processed = 0;
        for (let y = 0; y < height; y++) {
            const rowOffset = y * width,
                mergeRowOffset = mergeOffset + y * mergeStride;
            let x = 0;
            while (x < width) {
                if ((processed & (CLOUD_BAKE_PIXEL_BATCH_SIZE - 1)) === 0) yield;
                const batchEnd = Math.min(
                    width,
                    x + CLOUD_BAKE_PIXEL_BATCH_SIZE - (processed & (CLOUD_BAKE_PIXEL_BATCH_SIZE - 1)),
                );
                for (; x < batchEnd; x++, processed++) {
                    const i = rowOffset + x;
                    let signed = positive[i] ? distance[i] : -distance[i];
                    if (normalizeScale !== undefined) {
                        signed /= normalizeScale;
                        // Merging consumes each value immediately and discards this scratch field.
                        // Match the Float32Array rounding without writing every signed value back.
                        if (merge) signed = Math.fround(signed);
                    }
                    if (!merge) distance[i] = signed;
                    if (merge) {
                        const b = signed,
                            mergeIndex = mergeRowOffset + x,
                            a = merge.combined[mergeIndex];
                        const difference = Math.abs(a - b);
                        // Outside the smooth-union band, the exact result is max(a, b) and alpha is unchanged.
                        if (difference >= merge.blendRadius) {
                            if (b > a) merge.combined[mergeIndex] = b;
                            continue;
                        }
                        const blend = Math.max(0, 1 - difference / merge.blendRadius);
                        const joint = Math.max(a, b) + merge.blendRadius * 0.25 * blend * blend;
                        merge.combined[mergeIndex] = joint;
                        const t = Math.max(0, Math.min(1, joint / merge.feather));
                        merge.alpha[mergeIndex] = Math.max(
                            merge.alpha[mergeIndex],
                            t * t * (3 - 2 * t) * blend * blend,
                        );
                    }
                }
            }
        }
        return distance;
    }
    private *_roundCloudContour(options: CloudRoundOptions): CloudBakeSteps<Float32Array> {
        const { alpha, width, height, radius, distance, bounds, thresholdOutput } = options;
        const inside = distance || ((yield this._cloudInteriorDistance({ alpha, width, height })) as Float32Array);
        // Region-member masks are binary, so this padded bound contains every
        // nonzero pixel that the circular opening can affect.
        const margin = Math.ceil(radius + 0.5) + 2;
        const cropLeft = bounds ? Math.max(0, bounds.left - margin) : 0,
            cropTop = bounds ? Math.max(0, bounds.top - margin) : 0,
            cropRight = bounds ? Math.min(width, bounds.left + bounds.width + margin) : width,
            cropBottom = bounds ? Math.min(height, bounds.top + bounds.height + margin) : height,
            cropWidth = cropRight - cropLeft,
            cropHeight = cropBottom - cropTop,
            cropLength = cropWidth * cropHeight,
            useCrop = !!bounds && cropLength > 0 && cropLength < alpha.length * 0.85;
        const workLeft = useCrop ? cropLeft : 0,
            workTop = useCrop ? cropTop : 0,
            workWidth = useCrop ? cropWidth : width,
            workHeight = useCrop ? cropHeight : height,
            outsideCore = new Float32Array(workWidth * workHeight);
        for (let y = 0; y < workHeight; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
            const sourceRow = (workTop + y) * width + workLeft,
                targetRow = y * workWidth;
            for (let x = 0; x < workWidth; x++) outsideCore[targetRow + x] = inside[sourceRow + x] >= radius ? 0 : 1;
        }
        // Circular opening via Euclidean distance keeps rounded arcs. A
        // square max/min kernel would leave straight sides on the cloud.
        const toCore = (yield this._cloudInteriorDistance({
                alpha: outsideCore,
                width: workWidth,
                height: workHeight,
            })) as Float32Array,
            result = new Float32Array(alpha.length);
        for (let y = 0; y < workHeight; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
            const sourceRow = (workTop + y) * width + workLeft,
                distanceRow = y * workWidth;
            for (let x = 0; x < workWidth; x++) {
                const i = sourceRow + x,
                    t = Math.max(0, Math.min(1, (radius + 0.5 - toCore[distanceRow + x]) / 1.5));
                result[i] = Math.min(alpha[i], t * t * (3 - 2 * t));
                if (thresholdOutput) result[i] = result[i] >= 0.5 ? 1 : 0;
            }
        }
        return result;
    }
    private *_cloudVisibleBounds(alpha: Float32Array, width: number, height: number): CloudBakeSteps<CloudBounds> {
        let left = width,
            top = height,
            right = -1,
            bottom = -1;
        for (let y = 0; y < height; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
            for (let x = 0; x < width; x++)
                if (alpha[y * width + x] >= 0.5) {
                    left = Math.min(left, x);
                    right = Math.max(right, x);
                    top = Math.min(top, y);
                    bottom = Math.max(bottom, y);
                }
        }
        return right < left
            ? { left: 0, top: 0, width, height }
            : { left, top, width: Math.max(1, right - left + 1), height: Math.max(1, bottom - top + 1) };
    }
    private *_softCloudNotches(options: CloudNotchOptions): CloudBakeSteps<Float32Array> {
        const { alpha, width, height, resolution, regionId } = options;
        const distance = (yield this._cloudInteriorDistance({ alpha, width, height })) as Float32Array;
        let center = 0;
        for (let i = 1; i < distance.length; i++) {
            if ((i & (CLOUD_BAKE_PIXEL_BATCH_SIZE - 1)) === 0) yield;
            if (distance[i] > distance[center]) center = i;
        }
        const cx = center % width,
            cy = Math.floor(center / width),
            core = distance[center];
        if (core < 4) return alpha;
        const variant = this._cloudTextureVariant(`${String(regionId || 'default')}-notches`);
        const count = core / resolution > 60 ? 3 : 1;
        for (let n = 0; n < count; n++) {
            yield;

            const angle = variant.phaseX + n * 2.3999632297,
                dx = Math.cos(angle),
                dy = Math.sin(angle);
            let edgeX = cx,
                edgeY = cy;
            let travelIndex = 0;
            for (let travel = 0; travel < Math.hypot(width, height); travel += Math.max(1, resolution * 2)) {
                if ((travelIndex++ & (CLOUD_BAKE_EDGE_BATCH_SIZE - 1)) === 0) yield;

                const x = Math.round(cx + dx * travel),
                    y = Math.round(cy + dy * travel);
                if (x < 1 || x >= width - 1 || y < 1 || y >= height - 1) break;
                if (alpha[y * width + x] >= 0.5) {
                    edgeX = x;
                    edgeY = y;
                }
            }
            const radius = core * (0.12 + 0.1 * this._edgeNoise(n * 7.1 + variant.phaseY, variant.phaseX));
            edgeX += dx * radius * 0.35;
            edgeY += dy * radius * 0.35;
            const x0 = Math.max(0, Math.floor(edgeX - radius * 1.3)),
                x1 = Math.min(width, Math.ceil(edgeX + radius * 1.3));
            const y0 = Math.max(0, Math.floor(edgeY - radius * 1.3)),
                y1 = Math.min(height, Math.ceil(edgeY + radius * 1.3));
            for (let y = y0; y < y1; y++) {
                if (((y - y0) & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
                for (let x = x0; x < x1; x++) {
                    const d = Math.hypot(x - edgeX, y - edgeY);
                    const t = Math.max(0, Math.min(1, (d - radius * 0.25) / (radius * 0.95)));
                    alpha[y * width + x] *= t * t * (3 - 2 * t);
                }
            }
        }
        return alpha;
    }
    private *_shadeCloudUnion(options: CloudShadeOptions): CloudBakeSteps<Uint8Array> {
        const { alpha, width, height, worldLeft, worldTop, resolution, regionPoints, regionId, contourReady } = options;
        // Distance is measured from the OUTER union boundary. Overlap lines
        // never enter the lighting calculation.
        const variant = this._cloudTextureVariant(regionId);
        const bodyBounds = { left: 0, top: 0, width: 0, height: 0 };
        const distance = (yield this._cloudInteriorDistance({
            alpha,
            width,
            height,
            bounds: bodyBounds,
        })) as Float32Array;
        // Feather the merged outline once, so overlapping clouds cannot
        // build up several opaque rims. The dense center stays unchanged.
        let regionBand = 0;
        if (!contourReady && regionPoints && regionPoints.length >= 3) {
            const xs = regionPoints.map(p => p.x),
                ys = regionPoints.map(p => p.y);
            regionBand = Math.max(
                20,
                Math.min(
                    56,
                    Math.min(
                        Math.max.apply(null, xs) - Math.min.apply(null, xs),
                        Math.max.apply(null, ys) - Math.min.apply(null, ys),
                    ) * 0.1,
                ),
            );
        }
        const feather = Math.max(1, Math.round(3 * resolution));
        let edgeAlpha = alpha;
        if (!contourReady)
            for (let pass = 0; pass < 2; pass++) {
                yield;
                edgeAlpha = (yield this._blurCloudField({
                    field: edgeAlpha,
                    width,
                    height,
                    radius: feather,
                })) as Float32Array;
            }
        const bytes = new Uint8Array(width * height * 4),
            rim = Math.max(5, Math.min(width, height) * 0.055);
        const paleFloor: number[] = [223, 240, 248];
        const interiorUnit = Math.max(bodyBounds.width / 1.4, bodyBounds.height) / 0.84;
        const worldX = new Float64Array(width),
            worldY = new Float64Array(height),
            interiorTexX = this._interiorPixels ? new Float64Array(width) : null,
            interiorTexY = this._interiorPixels ? new Float64Array(height) : null;
        for (let x = 0; x < width; x++) {
            worldX[x] = worldLeft + x / resolution;
            if (interiorTexX)
                interiorTexX[x] =
                    ((x - bodyBounds.left - bodyBounds.width * 0.5) / interiorUnit / 1.4) * variant.mirror;
        }
        for (let y = 0; y < height; y++) {
            worldY[y] = worldTop - y / resolution;
            if (interiorTexY) interiorTexY[y] = (y - bodyBounds.top - bodyBounds.height * 0.5) / interiorUnit;
        }
        // Straight-alpha filtering interpolates invisible RGB too. Cloud-colored
        // padding prevents a dark fringe around the transparent texture border.
        const backgroundRow = new Uint8Array(width * 4);
        for (let x = 0; x < width; x++) {
            const i = x * 4;
            backgroundRow[i] = 236;
            backgroundRow[i + 1] = 247;
            backgroundRow[i + 2] = 252;
        }
        for (let y = 0; y < height; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
            bytes.set(backgroundRow, y * width * 4);
        }
        const radius = Math.max(2, Math.round(rim * 0.4));
        let smooth = distance;
        for (let pass = 0; pass < 3; pass++) {
            yield;
            smooth = (yield this._blurCloudField({ field: smooth, width, height, radius })) as Float32Array;
        }
        for (let y = 1; y < height - 1; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
            for (let x = 1; x < width - 1; x++) {
                const i = y * width + x;
                if (alpha[i] < (contourReady ? 0.004 : 0.025)) continue;
                const dx = (smooth[i + 1] - smooth[i - 1]) * 0.5,
                    dy = (smooth[i + width] - smooth[i - width]) * 0.5;
                const length = Math.max(0.001, Math.hypot(dx, dy));
                const lower = Math.max(0, -dy / length),
                    upper = Math.max(0, dy / length);
                const edge = Math.exp(-distance[i] / rim);
                // A neutral base with soft outer-rim lighting. Painted local
                // highlights and shadows are sampled independently below.
                const wx = worldX[x],
                    wy = worldY[y];
                const broad = this._edgeNoise(wx / 210 + 8.4, wy / 210 + 5.7);
                const shade = edge * (0.07 + 0.16 * lower - 0.05 * upper) * (contourReady ? alpha[i] : 1);
                let u: number, v: number;
                if (interiorTexX && interiorTexY) {
                    // Keep painted cloud proportions without allocating one
                    // temporary UV object for every covered output pixel.
                    const tx = interiorTexX[x],
                        ty = interiorTexY[y];
                    u = variant.centerX + tx * variant.cos - ty * variant.sin;
                    v = variant.centerY + tx * variant.sin + ty * variant.cos;
                } else {
                    const tx = (x / width - 0.5) * variant.mirror,
                        ty = y / height - 0.5;
                    u = variant.centerX + (tx * variant.cos - ty * variant.sin) * variant.spanX;
                    v = variant.centerY + (tx * variant.sin + ty * variant.cos) * variant.spanY;
                }
                const source = this._sampleCloudColor(
                    Math.max(0.04, Math.min(0.96, u)),
                    Math.max(0.04, Math.min(0.96, v)),
                );
                // The artwork already contains soft cloudlet slopes. Preserve
                // them with one linear blend; alpha feathering is independent.
                const detail = source ? (this._interiorPixels ? 0.62 : 0.58) * (1 - edge) : 0;
                const fringe = contourReady ? (1 - alpha[i]) * 0.8 : 0;
                for (let k = 0; k < 3; k++) {
                    const unified =
                        k === 0
                            ? 231 + 10 * broad - 145 * shade
                            : k === 1
                              ? 246 + 5 * broad - 65 * shade
                              : 252 + 2 * broad - 34 * shade;
                    const body = unified * (1 - detail) + (source ? source[k] : 0) * detail;
                    // Keep wisps pale; softness comes from alpha, not gray RGB.
                    const edgeColor = k === 0 ? 236 - 2 * lower : k === 1 ? 247 - lower : 252;
                    const tinted = body * (1 - fringe) + edgeColor * fringe;
                    bytes[i * 4 + k] = Math.round(
                        Math.max(this._interiorPixels ? 0 : edge < 0.3 ? paleFloor[k] : 0, Math.min(255, tinted)),
                    );
                }
                let regionOpacity = 1,
                    core = true;
                if (!contourReady) {
                    if (regionBand) {
                        this.cloudEdgeOptions.x = wx;
                        this.cloudEdgeOptions.y = wy;
                        this.cloudEdgeOptions.distance = distance[i] / resolution;
                        this.cloudEdgeOptions.band = regionBand;
                        regionOpacity = this._cloudEdgeOpacity(this.cloudEdgeOptions);
                    }
                    core = distance[i] > Math.max(feather * 2, regionBand * resolution);
                }
                // Authored regions already carry their complete feather profile.
                // Multiplying another edge fade would erase the thin blue layer.
                bytes[i * 4 + 3] = Math.round(
                    (contourReady ? alpha[i] : Math.min(alpha[i], core ? 1 : edgeAlpha[i]) * regionOpacity) * 255,
                );
            }
        }
        // Painted RGB is already soft. Only the analytic fallback needs
        // additional filtering; never blur the artwork a second time.
        if (this._interiorPixels) return bytes;
        const textureRadius = Math.max(2, Math.min(10, Math.round(Math.min(width, height) * 0.01)));
        for (let k = 0; k < 3; k++) {
            yield;

            let field: Float32Array = new Float32Array(alpha.length);
            for (let i = 0; i < field.length; i++) {
                if ((i & (CLOUD_BAKE_PIXEL_BATCH_SIZE - 1)) === 0) yield;
                field[i] = bytes[i * 4 + k];
            }
            for (let pass = 0; pass < 3; pass++) {
                yield;
                field = (yield this._blurCloudField({ field, width, height, radius: textureRadius })) as Float32Array;
            }
            for (let i = 0; i < field.length; i++) {
                if ((i & (CLOUD_BAKE_PIXEL_BATCH_SIZE - 1)) === 0) yield;

                if (!bytes[i * 4 + 3]) continue;
                const t = Math.max(0, Math.min(1, (distance[i] - textureRadius * 3) / (textureRadius * 3)));
                const blend = 0.7 * t * t * (3 - 2 * t);
                bytes[i * 4 + k] = Math.round(bytes[i * 4 + k] * (1 - blend) + field[i] * blend);
            }
        }
        return bytes;
    }
    private *_cloudRegionFill(options: CloudFillOptions): CloudBakeSteps<Float32Array> {
        const { points, width, height, left, top, resolution } = options;
        const alpha = new Float32Array(width * height);
        // Scanline fill keeps every authored part, including narrow arms
        // and concave corners, without relying on oval placement coverage.
        for (let y = 0; y < height; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;

            const py = top - (y + 0.5) / resolution,
                crossings = [];
            for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
                const a = points[j],
                    b = points[i];
                if (a.y > py !== b.y > py) crossings.push(a.x + ((b.x - a.x) * (py - a.y)) / (b.y - a.y));
            }
            crossings.sort((a, b) => a - b);
            for (let i = 0; i + 1 < crossings.length; i += 2) {
                const first = Math.max(0, Math.ceil((crossings[i] - left) * resolution - 0.5));
                const last = Math.min(width, Math.ceil((crossings[i + 1] - left) * resolution - 0.5));
                alpha.fill(1, y * width + first, y * width + last);
            }
        }
        return alpha;
    }
    private *_cloudRegionEnvelope(options: CloudEnvelopeOptions): CloudBakeSteps<Float32Array> {
        const { signed, inside, points, width, height, left, top, resolution, regionId, radius } = options;
        const field = new Float32Array(signed.length);
        for (let i = 0; i < field.length; i++) {
            if ((i & (CLOUD_BAKE_PIXEL_BATCH_SIZE - 1)) === 0) yield;
            field[i] = signed[i] + radius * 0.18 * resolution;
        }
        if (!points || points.length < 3) return field;
        const sample = (wx: number, wy: number) => {
            const x = Math.max(0, Math.min(width - 1, (wx - left) * resolution - 0.5));
            const y = Math.max(0, Math.min(height - 1, (top - wy) * resolution - 0.5));
            const ix = Math.floor(x),
                iy = Math.floor(y),
                fx = x - ix,
                fy = y - iy;
            const right = Math.min(width - 1, ix + 1),
                bottom = Math.min(height - 1, iy + 1);
            return (
                (signed[iy * width + ix] * (1 - fx) + signed[iy * width + right] * fx) * (1 - fy) +
                (signed[bottom * width + ix] * (1 - fx) + signed[bottom * width + right] * fx) * fy
            );
        };
        let area = 0,
            along = 0;
        points.forEach((a, i) => {
            const b = points[(i + 1) % points.length];
            area += a.x * b.y - b.x * a.y;
        });
        const direction = area >= 0 ? 1 : -1,
            variant = this._cloudTextureVariant(`${String(regionId)}-cloudlets`);
        const blend = radius * 0.3 * resolution;
        // Each cloudlet projects every pixel through the same horizontal axis.
        // Cache those two terms once per column instead of recomputing them for
        // every row in the cloudlet's candidate bounds.
        const projectedTangentX = new Float64Array(width),
            projectedNormalX = new Float64Array(width);
        for (let n = 0; n < points.length; n++) {
            if ((n & (CLOUD_BAKE_EDGE_BATCH_SIZE - 1)) === 0) yield;

            const a = points[n];
            const b = points[(n + 1) % points.length],
                dx = b.x - a.x,
                dy = b.y - a.y,
                len = Math.hypot(dx, dy);
            if (len < 0.001) continue;
            const count = Math.max(1, Math.ceil(len / (radius * 1.8)));
            for (let j = 0; j < count; j++) {
                // Batch edge cloudlets instead of yielding for each sample and
                // each of its four projection refinements. Tiny generator
                // slices dominate the large-region bake schedule.
                if ((j & (CLOUD_BAKE_EDGE_BATCH_SIZE - 1)) === 0) yield;

                const t = (j + 0.5) / count,
                    travel = along + t * len;
                const shape = this._edgeNoise(travel / (radius * 1.8) + variant.phaseX, variant.phaseY);
                const size = radius * (1.0 + 0.6 * shape);
                const inset = size * 0.45;
                let bx = a.x + dx * t,
                    by = a.y + dy * t,
                    nx = (direction * dy) / len,
                    ny = (-direction * dx) / len;
                // Lay cloudlets on the rounded contour, not on the original
                // polygon segments which could otherwise grow corners back.
                for (let step = 0; step < 4; step++) {
                    const d = sample(bx, by),
                        pixel = 1 / resolution;
                    const gx = sample(bx + pixel, by) - sample(bx - pixel, by);
                    const gy = sample(bx, by + pixel) - sample(bx, by - pixel);
                    const magnitude = Math.hypot(gx, gy);
                    if (magnitude < 0.001) break;
                    nx = -gx / magnitude;
                    ny = -gy / magnitude;
                    bx += (nx * d) / resolution;
                    by += (ny * d) / resolution;
                    if (Math.abs(d) < 0.25) break;
                }
                const cx = bx - nx * inset,
                    cy = by - ny * inset;
                const ix = Math.floor((cx - left) * resolution),
                    iy = Math.floor((top - cy) * resolution);
                // Rounded-off tips must not grow back as pointed offshoots.
                if (ix < 0 || iy < 0 || ix >= width || iy >= height || !inside[iy * width + ix]) continue;
                const rx = size * 1.18,
                    ry = size * 0.9;
                // Include both smooth joins and the translucent skirt.
                const margin = radius * 1.3;
                const tx = -ny,
                    ty = nx;
                const extentX = Math.abs(tx) * rx + Math.abs(nx) * ry,
                    extentY = Math.abs(ty) * rx + Math.abs(ny) * ry;
                const x0 = Math.max(0, Math.floor((cx - extentX - margin - left) * resolution)),
                    x1 = Math.min(width, Math.ceil((cx + extentX + margin - left) * resolution));
                const y0 = Math.max(0, Math.floor((top - cy - extentY - margin) * resolution)),
                    y1 = Math.min(height, Math.ceil((top - cy + extentY + margin) * resolution));
                for (let x = x0; x < x1; x++) {
                    const px = left + (x + 0.5) / resolution - cx;
                    projectedTangentX[x] = (px * tx) / rx;
                    projectedNormalX[x] = (px * nx) / ry;
                }
                const kernelDistance = this._cloudKernelDistance,
                    kernelBounds = this._cloudKernelBounds,
                    hasKernel = !!kernelDistance,
                    mirror = (n + j) % 2 ? -1 : 1,
                    kernelScale = Math.min((rx * 2) / kernelBounds.width, (ry * 2) / kernelBounds.height) * resolution,
                    kernelUOffset = (kernelBounds.left + kernelBounds.width * 0.5) / 256,
                    kernelUScale = (kernelBounds.width * mirror * 0.5) / 256,
                    kernelVOffset = (kernelBounds.top + kernelBounds.height * 0.5) / 256,
                    kernelVScale = (kernelBounds.height * 0.5) / 256,
                    // Bilinear sampling and the final fractional-pixel correction cannot exceed this source maximum.
                    noEffectField = this._cloudKernelMaxDistance * kernelScale + blend + 0.001;
                for (let y = y0; y < y1; y++) {
                    if (((y - y0) & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
                    const py = top - (y + 0.5) / resolution - cy,
                        tangentY = (py * ty) / rx,
                        normalY = (py * ny) / ry,
                        rowOffset = y * width;
                    for (let x = x0; x < x1; x++) {
                        const i = rowOffset + x;
                        if (hasKernel && field[i] >= noEffectField) continue;
                        const u = projectedTangentX[x] + tangentY,
                            v = -(projectedNormalX[x] + normalY);
                        let lobe: number;
                        if (hasKernel) {
                            const ku = kernelUOffset + u * kernelUScale,
                                kv = kernelVOffset + v * kernelVScale;
                            lobe = this._sampleCloudKernel(ku, kv) * kernelScale;
                        } else lobe = (1 - Math.hypot(u, v)) * Math.min(rx, ry) * resolution;
                        const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (field[i] - lobe)) / blend));
                        field[i] = lobe * (1 - h) + field[i] * h + blend * h * (1 - h);
                    }
                }
            }
            along += len;
        }
        return field;
    }
    private *_cloudRegionContour(options: CloudContourOptions): CloudBakeSteps<Float32Array> {
        const { inside, width, height, left, top, resolution, regionId, radius, points } = options;
        // An offset distance field rounds polygon corners without layering
        // individual oval sprites or leaving seams between them.
        const signedField = (yield this._cloudSignedDistance({
            field: inside,
            width,
            height,
            threshold: 0.5,
        })) as Float32Array;
        const inner = new Float32Array(inside.length);
        for (let i = 0; i < inside.length; i++) {
            if ((i & (CLOUD_BAKE_PIXEL_BATCH_SIZE - 1)) === 0) yield;
            inner[i] = Math.max(0, signedField[i]);
        }
        const roundedField = (yield this._blurCloudField({
            field: signedField,
            width,
            height,
            radius: Math.max(1, Math.round(2 * resolution)),
        })) as Float32Array;
        const envelope = (yield this._cloudRegionEnvelope({
            signed: roundedField,
            inside,
            points,
            width,
            height,
            left,
            top,
            resolution,
            regionId,
            radius,
        })) as Float32Array;
        const normals = (yield this._blurCloudField({
            field: envelope,
            width,
            height,
            radius: Math.max(1, Math.round(3 * resolution)),
        })) as Float32Array;
        const variant = this._cloudTextureVariant(`${String(regionId)}-contour`);
        const alpha = new Float32Array(inside.length);
        const maxSkirtReach = radius * 0.55 * resolution;
        for (let y = 0; y < height; y++) {
            if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
            for (let x = 0; x < width; x++) {
                const i = y * width + x;
                // Deep inside the cloud, the final core blend is exactly one.
                if (inner[i] >= radius * 0.9 * resolution) {
                    alpha[i] = 1;
                    continue;
                }
                // Both the core and the widest possible skirt are exactly zero
                // here. A member of a large union usually occupies only a small
                // part of this canvas; avoid shading the other members' space.
                if (inner[i] === 0 && envelope[i] <= -maxSkirtReach) continue;
                const wx = left + (x + 0.5) / resolution,
                    wy = top - (y + 0.5) / resolution;
                const local = this._edgeNoise(
                    wx / (radius * 1.2) + variant.phaseY,
                    wy / (radius * 1.2) + variant.phaseX,
                );
                const dent = Math.max(0, Math.min(1, (local - 0.56) / 0.28));
                const pocket = dent * dent * (3 - 2 * dent);
                const contour = envelope[i] - radius * 0.08 * pocket * resolution;
                const dx = normals[y * width + Math.min(width - 1, x + 1)] - normals[y * width + Math.max(0, x - 1)];
                const dy = normals[Math.min(height - 1, y + 1) * width + x] - normals[Math.max(0, y - 1) * width + x];
                const lower = Math.max(0, -dy / Math.max(0.001, Math.hypot(dx, dy)));
                const mist = this._edgeNoise(
                    wx / (radius * 1.35) + variant.phaseY + 8.1,
                    wy / (radius * 1.35) + variant.phaseX + 3.7,
                );
                // Dense cloudlets alternate with wide thin patches. The lower
                // face fades farther into the body, revealing the ground below.
                const band =
                    Math.max(14, Math.min(64, radius * (0.18 + 0.82 * mist * mist))) * (1 + 0.4 * lower) * resolution;
                const t = Math.max(0, Math.min(1, contour / band));
                const fade = t * t * (3 - 2 * t);
                let thin = fade * (1 - (0.18 + 0.28 * lower) * mist * (1 - fade));
                // Only selected soft patches carry a faint extended skirt. This
                // gives local wisps without surrounding every edge with a halo.
                const patchT = Math.max(0, Math.min(1, (mist - 0.45) / 0.3));
                const patch = patchT * patchT * (3 - 2 * patchT);
                const reach = radius * 0.55 * patch * (0.4 + 0.6 * lower) * resolution;
                const skirtT = Math.max(0, Math.min(1, (contour + reach) / (band + reach)));
                const skirtFade = skirtT * skirtT * (3 - 2 * skirtT);
                const skirt = 0.22 * patch * (0.55 + 0.45 * lower) * skirtFade * (1 - fade);
                thin = Math.max(thin, skirt);
                const depth = Math.max(0, Math.min(1, inner[i] / (radius * 0.9 * resolution)));
                const core = depth * depth * (3 - 2 * depth);
                // Restore dense crowns only in selected broad patches. Soft
                // sections retain low opacity, including the lower wisps.
                const crownT = Math.max(0, Math.min(1, (0.55 - mist) / 0.3));
                const crown = crownT * crownT * (3 - 2 * crownT);
                const edgeDensity = 0.27 + 0.64 * crown - 0.08 * lower * (1 - crown);
                alpha[i] = thin * edgeDensity * (1 - core) + core;
            }
        }
        return alpha;
    }
    private *_blendCloudConnection(options: CloudConnectionOptions): CloudBakeSteps<void> {
        const { alpha, fields, fieldBounds, width, height, resolution, radius } = options;
        let combined: Float32Array | null = null;
        let scratchDistance: Float32Array | null = null;
        let scratchPositive: Uint8Array | null = null;
        const blendRadius = radius * 4,
            feather = Math.max(4, radius * 0.22);
        for (let fieldIndex = 0; fieldIndex < fields.length; fieldIndex++) {
            const field = fields[fieldIndex];
            if (!combined) {
                combined = (yield this._cloudSignedDistance({
                    field,
                    width,
                    height,
                    threshold: 64,
                    normalizeScale: resolution,
                })) as Float32Array;
                continue;
            }
            const bounds = (fieldBounds && fieldBounds[fieldIndex]) || { left: 0, top: 0, width: 0, height: 0 },
                hasBounds = bounds.width > 0 && bounds.height > 0;
            // The visible alpha contribution is limited to blendRadius around
            // positive member pixels. Avoid full-canvas distance sweeps beyond it.
            const margin = Math.ceil(blendRadius * resolution) + 2,
                x0 = hasBounds ? Math.max(0, bounds.left - margin) : 0,
                y0 = hasBounds ? Math.max(0, bounds.top - margin) : 0,
                patchWidth = hasBounds ? Math.min(width, bounds.left + bounds.width + margin) - x0 : width,
                patchHeight = hasBounds ? Math.min(height, bounds.top + bounds.height + margin) - y0 : height,
                patchLength = patchWidth * patchHeight;
            if (!hasBounds || patchLength >= field.length * 0.85) {
                const distanceBuffer =
                        scratchDistance && scratchDistance.length >= field.length
                            ? scratchDistance.subarray(0, field.length)
                            : (scratchDistance = new Float32Array(field.length)),
                    positiveBuffer =
                        scratchPositive && scratchPositive.length >= field.length
                            ? scratchPositive.subarray(0, field.length)
                            : (scratchPositive = new Uint8Array(field.length));
                (yield this._cloudSignedDistance({
                    field,
                    width,
                    height,
                    threshold: 64,
                    distanceBuffer,
                    positiveBuffer,
                    normalizeScale: resolution,
                    merge: { combined, alpha, blendRadius, feather },
                })) as Float32Array;
                continue;
            }
            const distanceBuffer =
                    scratchDistance && scratchDistance.length >= patchLength
                        ? scratchDistance.subarray(0, patchLength)
                        : (scratchDistance = new Float32Array(patchLength)),
                positiveBuffer =
                    scratchPositive && scratchPositive.length >= patchLength
                        ? scratchPositive.subarray(0, patchLength)
                        : (scratchPositive = new Uint8Array(patchLength));
            // Read and merge the crop through offsets, avoiding three copied patch arrays and copyback.
            (yield this._cloudSignedDistance({
                field,
                fieldOffset: y0 * width + x0,
                fieldStride: width,
                width: patchWidth,
                height: patchHeight,
                threshold: 64,
                distanceBuffer,
                positiveBuffer,
                normalizeScale: resolution,
                merge: { combined, alpha, offset: y0 * width + x0, stride: width, blendRadius, feather },
            })) as Float32Array;
        }
    }
    private *_bakeCloudRegion(options: CloudRegionBakeOptions): CloudBakeSteps<BakedCloud | null> {
        const { layout, regionPoints, regionId, textureSize: requestedTextureSize } = options;
        if (!layout.length) return null;
        const hasRegion = regionPoints && regionPoints.length >= 3;
        const regionWidth = hasRegion
            ? Math.max.apply(
                  null,
                  regionPoints.map(p => p.x),
              ) -
              Math.min.apply(
                  null,
                  regionPoints.map(p => p.x),
              )
            : 0;
        const regionHeight = hasRegion
            ? Math.max.apply(
                  null,
                  regionPoints.map(p => p.y),
              ) -
              Math.min.apply(
                  null,
                  regionPoints.map(p => p.y),
              )
            : 0;
        const borderRadius = hasRegion ? Math.max(35, Math.min(90, Math.min(regionWidth, regionHeight) * 0.12)) : 0;
        const padding = 32 + borderRadius * 2.2;
        const left =
            (hasRegion
                ? Math.min.apply(
                      null,
                      regionPoints.map(p => p.x),
                  )
                : Math.min.apply(
                      null,
                      layout.map(c => c.x - c.width * 0.6),
                  )) - padding;
        const right =
            (hasRegion
                ? Math.max.apply(
                      null,
                      regionPoints.map(p => p.x),
                  )
                : Math.max.apply(
                      null,
                      layout.map(c => c.x + c.width * 0.6),
                  )) + padding;
        const bottom =
            (hasRegion
                ? Math.min.apply(
                      null,
                      regionPoints.map(p => p.y),
                  )
                : Math.min.apply(
                      null,
                      layout.map(c => c.y - c.height * 0.6),
                  )) - padding;
        const top =
            (hasRegion
                ? Math.max.apply(
                      null,
                      regionPoints.map(p => p.y),
                  )
                : Math.max.apply(
                      null,
                      layout.map(c => c.y + c.height * 0.6),
                  )) + padding;
        const textureSize = Math.max(128, Math.min(1024, requestedTextureSize || 512));
        const resolution = Math.min(1.5, textureSize / Math.max(right - left, top - bottom));
        const width = Math.max(1, Math.ceil((right - left) * resolution)),
            height = Math.max(1, Math.ceil((top - bottom) * resolution));
        let alpha: Float32Array = new Float32Array(width * height);
        const members = options.members;
        const memberFields: Uint8Array[] | undefined = members && members.length > 1 ? [] : undefined;
        const memberFieldBounds: CloudBounds[] = [];
        if (!hasRegion) {
            for (const c of layout) {
                const silhouette = this._cloudTextureVariant(
                    `${String(regionId || 'default')}-outline-${c.x},${c.y},${c.width}`,
                );
                const startX = Math.max(0, Math.floor((c.x - c.width * 0.6 - left) * resolution));
                const endX = Math.min(width, Math.ceil((c.x + c.width * 0.6 - left) * resolution));
                const startY = Math.max(0, Math.floor((top - c.y - c.height * 0.6) * resolution));
                const endY = Math.min(height, Math.ceil((top - c.y + c.height * 0.6) * resolution));
                for (let y = startY; y < endY; y++) {
                    if (((y - startY) & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
                    for (let x = startX; x < endX; x++) {
                        const u = (left + (x + 0.5) / resolution - c.x) / c.width + 0.5;
                        const v = (c.y - top + (y + 0.5) / resolution) / c.height + 0.5;
                        const a = this._cloudSilhouetteAlpha(u, v, silhouette);
                        // Max union keeps overlapping edge opacity from accumulating.
                        if (a >= 0.025) alpha[y * width + x] = Math.max(alpha[y * width + x], a);
                    }
                }
            }
        }
        if (hasRegion) {
            const parts = members || [{ points: regionPoints, id: regionId }];
            for (const member of parts) {
                const points = member.points;
                const xs = points.map(point => point.x),
                    ys = points.map(point => point.y);
                const radius = Math.max(
                    35,
                    Math.min(
                        90,
                        Math.min(
                            Math.max.apply(null, xs) - Math.min.apply(null, xs),
                            Math.max.apply(null, ys) - Math.min.apply(null, ys),
                        ) * 0.12,
                    ),
                );
                // Keep the union's pixel grid, but compute a member only in its
                // padded bounds. Six radii cover cloudlets, smoothing and wisps;
                // pixels beyond that rectangle have zero member coverage.
                const cropMember = !!memberFields;
                const margin = Math.ceil(radius * 6 * resolution) + 16;
                const x0 = cropMember
                    ? Math.max(0, Math.floor((Math.min.apply(null, xs) - left) * resolution) - margin)
                    : 0;
                const y0 = cropMember
                    ? Math.max(0, Math.floor((top - Math.max.apply(null, ys)) * resolution) - margin)
                    : 0;
                const x1 = cropMember
                    ? Math.min(width, Math.ceil((Math.max.apply(null, xs) - left) * resolution) + margin)
                    : width;
                const y1 = cropMember
                    ? Math.min(height, Math.ceil((top - Math.min.apply(null, ys)) * resolution) + margin)
                    : height;
                const partWidth = x1 - x0,
                    partHeight = y1 - y0;
                const partLeft = left + x0 / resolution,
                    partTop = top - y0 / resolution;
                let inside = (yield this._cloudRegionFill({
                    points,
                    width: partWidth,
                    height: partHeight,
                    left: partLeft,
                    top: partTop,
                    resolution,
                })) as Float32Array;
                // Circular opening clips narrow polygon tips before the cloud
                // expands into a soft contour; broad interior arms survive.
                const thicknessBounds: CloudBounds = { left: 0, top: 0, width: 0, height: 0 },
                    maxThickness = { value: 0 };
                const thickness = (yield this._cloudInteriorDistance({
                    alpha: inside,
                    width: partWidth,
                    height: partHeight,
                    bounds: thicknessBounds,
                    maxDistance: maxThickness,
                })) as Float32Array;
                const opening = Math.max(
                    1,
                    Math.round(Math.min(radius * 1.75 * resolution, maxThickness.value * 0.78)),
                );
                const rounded = (yield this._roundCloudContour({
                    alpha: inside,
                    width: partWidth,
                    height: partHeight,
                    radius: opening,
                    distance: thickness,
                    bounds: thicknessBounds,
                    thresholdOutput: true,
                })) as Float32Array;
                inside = rounded;
                const field = (yield this._cloudRegionContour({
                    inside,
                    width: partWidth,
                    height: partHeight,
                    left: partLeft,
                    top: partTop,
                    resolution,
                    regionId: member.id,
                    radius,
                    points,
                })) as Float32Array;
                if (memberFields) {
                    const bytes = new Uint8Array(alpha.length);
                    let fieldLeft = partWidth,
                        fieldTop = partHeight,
                        fieldRight = -1,
                        fieldBottom = -1;
                    for (let y = 0; y < partHeight; y++) {
                        if ((y & (CLOUD_BAKE_ROW_BATCH_SIZE - 1)) === 0) yield;
                        for (let x = 0; x < partWidth; x++) {
                            const i = (y0 + y) * width + x0 + x,
                                value = Math.round(field[y * partWidth + x] * 255);
                            bytes[i] = value;
                            if (value >= 64) {
                                if (x < fieldLeft) fieldLeft = x;
                                if (y < fieldTop) fieldTop = y;
                                if (x > fieldRight) fieldRight = x;
                                if (y > fieldBottom) fieldBottom = y;
                            }
                            alpha[i] = Math.max(alpha[i], bytes[i] / 255);
                        }
                    }
                    memberFields.push(bytes);
                    memberFieldBounds.push(
                        fieldRight < fieldLeft
                            ? { left: 0, top: 0, width: 0, height: 0 }
                            : {
                                  left: x0 + fieldLeft,
                                  top: y0 + fieldTop,
                                  width: fieldRight - fieldLeft + 1,
                                  height: fieldBottom - fieldTop + 1,
                              },
                    );
                } else alpha = field;
            }
            if (memberFields)
                (yield this._blendCloudConnection({
                    alpha,
                    fields: memberFields,
                    fieldBounds: memberFieldBounds,
                    width,
                    height,
                    resolution,
                    radius: borderRadius,
                })) as void;
        } else {
            // Opening removes long thin tails, then rounds the surviving wider
            // cloud perimeter. It cannot grow white haze outside the source.
            const thickness = (yield this._cloudInteriorDistance({ alpha, width, height })) as Float32Array;
            let coreRadius = 0;
            for (let i = 0; i < thickness.length; i++) {
                if ((i & (CLOUD_BAKE_PIXEL_BATCH_SIZE - 1)) === 0) yield;
                coreRadius = Math.max(coreRadius, thickness[i]);
            }
            const opening = Math.max(
                1,
                Math.round(Math.min(160 * resolution, coreRadius * 0.8, Math.min(width, height) * 0.2)),
            );
            alpha = (yield this._roundCloudContour({
                alpha,
                width,
                height,
                radius: opening,
                distance: thickness,
            })) as Float32Array;
            let rounded: Float32Array = alpha;
            const rounding = Math.max(1, Math.round(Math.min(12 * resolution, Math.min(width, height) * 0.025)));
            for (let pass = 0; pass < 2; pass++) {
                yield;
                rounded = (yield this._blurCloudField({
                    field: rounded,
                    width,
                    height,
                    radius: rounding,
                })) as Float32Array;
            }
            for (let i = 0; i < alpha.length; i++) {
                if ((i & (CLOUD_BAKE_PIXEL_BATCH_SIZE - 1)) === 0) yield;

                const t = Math.max(0, Math.min(1, (rounded[i] - 0.36) / 0.5));
                alpha[i] = Math.min(alpha[i], t * t * (3 - 2 * t));
            }
            alpha = (yield this._softCloudNotches({
                alpha,
                width,
                height,
                resolution,
                regionId,
            })) as Float32Array;
        }
        const bytes = (yield this._shadeCloudUnion({
            alpha,
            width,
            height,
            worldLeft: left,
            worldTop: top,
            resolution,
            regionPoints,
            regionId,
            contourReady: hasRegion,
        })) as Uint8Array;
        let unionField: Uint8Array | undefined;
        if (memberFields) {
            unionField = new Uint8Array(width * height);
            for (let i = 0; i < unionField.length; i++) {
                if ((i & (CLOUD_BAKE_PIXEL_BATCH_SIZE - 1)) === 0) yield;
                unionField[i] = bytes[i * 4 + 3];
            }
        }
        const texture = new cc.Texture2D();
        texture.packable = false;
        if (cc.game.renderType === cc.game.RENDER_TYPE_WEBGL) {
            texture.initWithData(bytes, cc.Texture2D.PixelFormat.RGBA8888, width, height);
        } else {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d')!;
            const rgba = ctx.createImageData(width, height);
            rgba.data.set(bytes);
            ctx.putImageData(rgba, 0, 0);
            texture.initWithElement(canvas);
        }
        texture.setFilters(cc.Texture2D.Filter.LINEAR, cc.Texture2D.Filter.LINEAR);
        texture.setWrapMode(cc.Texture2D.WrapMode.CLAMP_TO_EDGE, cc.Texture2D.WrapMode.CLAMP_TO_EDGE);
        return {
            texture,
            memberFields,
            unionField,
            item: { x: (left + right) / 2, y: (bottom + top) / 2, width: right - left, height: top - bottom },
        };
    }
}
