import CloudFogBaker, { CloudBakeJob, type BakedCloud, type CloudBakeSteps } from './CloudFogBaker';
import { FogRuntimeConfig } from './FogConfig';
import { ResManager } from '../manager/ResManager';
import { BundleName, FogArtPath, FogEffectPath } from '../../Scripts/Config/Constant';

export interface CloudBakeRequest {
    members: Array<{ id: string; patternId: string; points: cc.Vec2[] }>;
    textureSize: number;
    scale: number;
}
export interface CloudBakeLease {
    baked: BakedCloud;
    release: (discard?: boolean) => void;
}
export interface CloudResourceClient {
    effect: cc.EffectAsset;
    bake: (request: CloudBakeRequest) => CloudBakeLease;
    bakeSteps: (request: CloudBakeRequest) => CloudBakeSteps<CloudBakeLease>;
    prewarm: (requests: CloudBakeRequest[], priority?: number) => void;
    discardUnlocked: (regionIds: string[]) => void;
    textures: () => cc.Texture2D[];
    release: () => void;
}
interface CacheEntry {
    key: string;
    ids: string[];
    baked: BakedCloud;
    bytes: number;
    users: number;
    usedAt: number;
    retired: boolean;
    retained: boolean;
}
interface PendingBake {
    key: string;
    ids: string[];
    scale: number;
    job: CloudBakeJob<BakedCloud | null>;
    users: number;
    done: boolean;
    baked: BakedCloud | null;
    error: unknown;
    priority: number;
    order: number;
    discardOnComplete: boolean;
}

/** ResHelpManager owns this cache for the root lifetime; clients borrow immutable bakes. */
export default class CloudFogResources {
    private assets: cc.Asset[] = [];
    private baker: CloudFogBaker | null = null;
    private effect: cc.EffectAsset | null = null;
    private preparing: Promise<void> | null = null;
    private cache = new Map<string, CacheEntry>();
    private entries = new Set<CacheEntry>();
    private pendingBakes = new Map<string, PendingBake>();
    private clients = 0;
    private clock = 0;
    private disposed = false;
    private bakeCount = 0;
    private hitCount = 0;
    private pendingOrder = 0;

    public constructor(private maxBytes = FogRuntimeConfig.cache.maxBakeBytes) {}

    public prepare(): Promise<void> {
        if (this.disposed) return Promise.reject(new Error('Cloud fog resources disposed'));
        if (this.baker) return Promise.resolve();
        if (!this.preparing) {
            const pending = this.load();
            this.preparing = pending;
            const finish = (): void => {
                if (this.preparing === pending) this.preparing = null;
            };
            void pending.then(finish, finish);
        }
        return this.preparing;
    }

    private async load(): Promise<void> {
        try {
            const specs = [
                { path: FogArtPath.BaseOval, type: cc.Texture2D },
                { path: FogArtPath.Interior, type: cc.Texture2D },
                { path: FogArtPath.Pixels, type: cc.JsonAsset },
                { path: FogEffectPath.CloudFog, type: cc.EffectAsset },
            ];
            const loaded: cc.Asset[] = [];
            for (const spec of specs) {
                const asset = (await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    spec.path,
                    spec.type,
                )) as cc.Asset;
                if (this.disposed) throw new Error('Cloud fog resources disposed during loading');
                if (!asset) throw new Error(`Cloud fog resource is unavailable: ${spec.path}`);
                asset.addRef();
                this.assets.push(asset);
                loaded.push(asset);
            }
            const data = (loaded[2] as cc.JsonAsset).json;
            this.baker = new CloudFogBaker({
                base: CloudFogBaker.decodePixels(data['base']),
                interior: CloudFogBaker.decodePixels(data['interior']),
            });
            this.effect = loaded[3] as cc.EffectAsset;
        } catch (error) {
            this.releaseShared();
            throw error;
        }
    }

    public getEffect(): cc.EffectAsset {
        if (this.disposed || !this.effect) throw new Error('Cloud fog resources are not ready');
        return this.effect;
    }

    public async acquire(): Promise<CloudResourceClient> {
        await this.prepare();
        if (this.disposed) throw new Error('Cloud fog resources disposed');
        this.clients++;
        let released = false;
        return {
            effect: this.getEffect(),
            bake: request => {
                if (released) throw new Error('Cloud fog client released');
                return this.borrowBake(request);
            },
            bakeSteps: request => {
                if (released) throw new Error('Cloud fog client released');
                return this.borrowBakeSteps(request, true);
            },
            prewarm: (requests, priority) => {
                if (!released) this.prewarm(requests, priority);
            },
            discardUnlocked: ids => {
                if (!released) this.discardUnlocked(ids);
            },
            textures: () => (released ? [] : Array.from(this.entries, entry => entry.baked.texture)),
            release: () => {
                if (released) return;
                released = true;
                this.clients--;
                this.finishDisposal();
            },
        };
    }

    private borrowBake(request: CloudBakeRequest): CloudBakeLease {
        const key = this.getBakeKey(request);
        return CloudFogBaker.finish(this.borrowBakeSteps(request, false, key));
    }

    private *borrowBakeSteps(
        request: CloudBakeRequest,
        incremental: boolean,
        key = this.getBakeKey(request),
    ): CloudBakeSteps<CloudBakeLease> {
        if (this.disposed || !this.baker) throw new Error('Cloud fog resources are not ready');
        let entry = this.cache.get(key);
        if (entry) {
            this.hitCount++;
        }
        if (!entry) {
            const ids = request.members.map(member => member.id);
            // Keep one current composition per region, rather than every historical union.
            Array.from(this.entries).forEach(previous => {
                if (previous.ids.some(id => ids.indexOf(id) !== -1)) this.retire(previous);
            });
            this.baker.scale = request.scale;
            const options = {
                members: request.members.map(member => ({ id: member.patternId, points: member.points })),
                textureSize: request.textureSize,
            };
            let baked: BakedCloud | null;
            if (incremental) {
                baked = (yield this.waitForBake(this.ensurePending(request, key, 1))) as BakedCloud | null;
            } else baked = this.baker.bakeGroup(options);
            if (this.disposed) {
                if (baked && !Array.from(this.entries).some(item => item.baked === baked)) baked.texture.destroy();
                throw new Error('Cloud fog resources disposed during baking');
            }
            if (!baked) throw new Error(`Cloud fog region has no renderable interior: ${ids.join(',')}`);
            // A second map may have completed the shared job while this caller yielded.
            entry = this.cache.get(key) || this.findEntry(baked);
            if (entry) {
                if (entry.baked !== baked) {
                    baked.texture.destroy();
                    this.hitCount++;
                }
            } else {
                entry = this.storeBake(key, ids, baked);
            }
        }
        const borrowed = entry;
        borrowed.users++;
        borrowed.usedAt = ++this.clock;
        this.trim();
        let released = false;
        return {
            baked: borrowed.baked,
            release: discard => {
                if (released) return;
                released = true;
                borrowed.users--;
                borrowed.usedAt = ++this.clock;
                if (discard || this.disposed) this.retire(borrowed);
                else if (borrowed.retired) this.destroyEntry(borrowed);
                this.trim();
                this.finishDisposal();
            },
        };
    }

    private ensurePending(request: CloudBakeRequest, key: string, priority: number): PendingBake {
        let pending = this.pendingBakes.get(key);
        if (!pending) {
            const ids = request.members.map(member => member.id);
            Array.from(this.entries).forEach(previous => {
                if (previous.ids.some(id => ids.indexOf(id) !== -1)) this.retire(previous);
            });
            const baker = this.baker;
            if (!baker) throw new Error('Cloud fog baker is not prepared');
            baker.scale = request.scale;
            pending = {
                key,
                ids,
                scale: request.scale,
                job: new CloudBakeJob(
                    baker.bakeGroupSteps({
                        members: request.members.map(member => ({ id: member.patternId, points: member.points })),
                        textureSize: request.textureSize,
                    }),
                ),
                users: 0,
                done: false,
                baked: null,
                error: null,
                priority,
                order: this.pendingOrder++,
                discardOnComplete: false,
            };
            this.pendingBakes.set(key, pending);
        } else if (priority < pending.priority) {
            pending.priority = priority;
            pending.order = this.pendingOrder++;
        }
        return pending;
    }

    private *waitForBake(pending: PendingBake): CloudBakeSteps<BakedCloud | null> {
        pending.users++;
        try {
            while (!pending.done) {
                if (this.disposed) throw new Error('Cloud fog resources disposed during baking');
                yield;
            }
            if (this.disposed) throw new Error('Cloud fog resources disposed during baking');
            if (pending.error) throw pending.error;
            return pending.baked;
        } finally {
            pending.users--;
            this.removeFinishedPending(pending);
        }
    }

    /** Queue map-independent warmups; ResHelpManager advances them once per frame. */
    public prewarm(requests: CloudBakeRequest[], priority = 1): void {
        if (this.disposed || !this.baker) return;
        requests.forEach(request => {
            const key = this.getBakeKey(request);
            if (this.cache.has(key)) return;
            this.ensurePending(request, key, priority);
        });
    }

    /** Advance queued work independently of any MapFog instance. */
    public update(frameBudgetMs = FogRuntimeConfig.cache.bakeFrameBudgetMs): void {
        if (this.disposed || !this.baker) return;
        const startedAt = Date.now();
        const budgetMs = Math.max(0, frameBudgetMs);
        let pending: PendingBake | undefined;
        while (Date.now() - startedAt < budgetMs) {
            // Keep the selected job for this frame. Sorting and allocating a
            // queue for every scanline adds overhead to hundreds of thousands
            // of tiny CPU steps without changing which job should run next.
            if (!pending || pending.done)
                pending = Array.from(this.pendingBakes.values())
                    .filter(item => !item.done)
                    .sort((left, right) => left.priority - right.priority || left.order - right.order)[0];
            if (!pending) return;
            this.baker.scale = pending.scale;
            try {
                const result = pending.job.next();
                if (result.done) {
                    if (!result.value)
                        throw new Error(`Cloud fog region has no renderable interior: ${pending.ids.join(',')}`);
                    pending.done = true;
                    const entry =
                        pending.discardOnComplete && !pending.users
                            ? null
                            : this.storeBake(pending.key, pending.ids, result.value);
                    if (!entry) {
                        result.value.texture.destroy();
                        pending.baked = null;
                    } else pending.baked = entry.baked;
                    this.removeFinishedPending(pending);
                }
            } catch (error) {
                pending.job.cancel();
                pending.error = error;
                pending.done = true;
                this.removeFinishedPending(pending);
            }
        }
    }

    private getBakeKey(request: CloudBakeRequest): string {
        // MapWorld can be recreated through a different node transform path.
        // Remove sub-pixel floating-point noise so unchanged authored regions
        // reuse their root-owned bake after returning from another UI.
        const stableCoordinate = (value: number): number => Math.round(value * 1024) / 1024;
        return JSON.stringify([
            request.textureSize,
            request.scale,
            request.members.map(member => [
                member.id,
                member.patternId,
                member.points.map(point => [stableCoordinate(point.x), stableCoordinate(point.y)]),
            ]),
        ]);
    }

    private storeBake(key: string, ids: string[], baked: BakedCloud): CacheEntry {
        const existing = this.cache.get(key);
        if (existing) {
            if (existing.baked !== baked) baked.texture.destroy();
            return existing;
        }
        const same = this.findEntry(baked);
        if (same) return same;
        this.bakeCount++;
        const bytes =
            baked.texture.width * baked.texture.height * 8 +
            (baked.memberFields || []).reduce((sum, field) => sum + field.byteLength, 0) +
            (baked.unionField ? baked.unionField.byteLength : 0);
        const entry: CacheEntry = {
            key,
            ids,
            baked,
            bytes,
            users: 0,
            usedAt: ++this.clock,
            retired: false,
            retained: false,
        };
        this.cache.set(key, entry);
        this.entries.add(entry);
        // A root-owned prewarm can finish just before the map's bake coroutine
        // joins it. Keep this newly completed result through that handoff;
        // otherwise an oversized large-region group is destroyed before any
        // map client can borrow it.
        this.trim(entry);
        return entry;
    }

    private findEntry(baked: BakedCloud): CacheEntry | undefined {
        return Array.from(this.entries).find(entry => entry.baked === baked);
    }

    private removeFinishedPending(pending: PendingBake): void {
        if (pending.done && !pending.users && this.pendingBakes.get(pending.key) === pending) {
            this.pendingBakes.delete(pending.key);
        }
    }

    private discardUnlocked(regionIds: string[]): void {
        const unlocked = new Set(regionIds);
        this.pendingBakes.forEach(pending => {
            if (pending.ids.every(id => unlocked.has(id))) pending.discardOnComplete = true;
        });
        Array.from(this.entries).forEach(entry => {
            if (entry.ids.every(id => unlocked.has(id))) this.retire(entry);
        });
    }

    private retire(entry: CacheEntry): void {
        entry.retired = true;
        if (this.cache.get(entry.key) === entry) this.cache.delete(entry.key);
        this.destroyEntry(entry);
    }

    private destroyEntry(entry: CacheEntry): void {
        if (
            entry.users ||
            Array.from(this.pendingBakes.values()).some(job => job.users > 0 && job.baked === entry.baked)
        )
            return;
        if (!this.entries.delete(entry)) return;
        if (this.cache.get(entry.key) === entry) this.cache.delete(entry.key);
        entry.baked.texture.destroy();
        entry.baked.memberFields = undefined;
        entry.baked.unionField = undefined;
    }

    private trim(protectedEntry?: CacheEntry): void {
        Array.from(this.entries)
            .filter(entry => entry.retired)
            .forEach(entry => this.destroyEntry(entry));
        let bytes = Array.from(this.entries).reduce((sum, entry) => sum + entry.bytes, 0);
        const unused = Array.from(this.entries)
            .filter(entry => !entry.users && !entry.retained && entry !== protectedEntry)
            .sort((a, b) => a.usedAt - b.usedAt);
        for (const entry of unused) {
            if (bytes <= this.maxBytes) break;
            bytes -= entry.bytes;
            this.retire(entry);
        }
    }

    /** Keep the current warmup results available for the real map to borrow. */
    public retainCachedBakes(): void {
        this.entries.forEach(entry => (entry.retained = true));
    }

    /** Replace a previous warmup snapshot when the unlocked map state changes. */
    public releaseRetainedBakes(): void {
        this.entries.forEach(entry => (entry.retained = false));
        this.trim();
    }

    public getStats(): {
        entries: number;
        borrowers: number;
        clients: number;
        bytes: number;
        retainedEntries: number;
        retainedBytes: number;
        pendingJobs: number;
        bakes: number;
        hits: number;
    } {
        const entries = Array.from(this.entries);
        return {
            entries: entries.length,
            borrowers: entries.reduce((sum, entry) => sum + entry.users, 0),
            clients: this.clients,
            bytes: entries.reduce((sum, entry) => sum + entry.bytes, 0),
            retainedEntries: entries.filter(entry => entry.retained).length,
            retainedBytes: entries.reduce((sum, entry) => sum + (entry.retained ? entry.bytes : 0), 0),
            pendingJobs: this.pendingBakes.size,
            bakes: this.bakeCount,
            hits: this.hitCount,
        };
    }

    public dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.pendingBakes.forEach(pending => pending.job.cancel());
        this.pendingBakes.clear();
        Array.from(this.entries).forEach(entry => this.retire(entry));
        this.finishDisposal();
    }

    private finishDisposal(): void {
        if (this.disposed && !this.clients && !this.entries.size) this.releaseShared();
    }

    private releaseShared(): void {
        this.baker = null;
        this.effect = null;
        this.assets.splice(0).forEach(asset => asset.decRef());
    }
}
