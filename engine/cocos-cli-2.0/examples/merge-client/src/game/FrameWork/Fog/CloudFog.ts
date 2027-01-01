import CloudFogBaker, { CloudBakeJob, type BakedCloud, type CloudBakeSteps } from './CloudFogBaker';
import CloudFogMask from './CloudFogMask';
import { FogRuntimeConfig } from './FogConfig';
import { getBakedFogPoints } from './FogRegion';
import type { FogDefinition } from './FogRegion';
import type CloudFogResources from './CloudFogResources';
import type { CloudBakeLease, CloudBakeRequest, CloudResourceClient } from './CloudFogResources';
import { ServiceLocator } from '../ServiceLocator';
import { ServiceName } from '../../Scripts/Config/Constant';

interface RegionCloud {
    definition: FogDefinition;
    unlocked: boolean;
    progress: number;
    duration: number;
    clouds: RenderCloud[];
}
interface RenderCloud {
    node: cc.Node;
    frame: cc.SpriteFrame;
    baked: BakedCloud;
    lease: CloudBakeLease;
    material: cc.Material | null;
    revealParams: cc.Vec4;
    members: RegionCloud[];
    mask: CloudFogMask | null;
    ready: boolean;
}

/** Reveal Source FogTool textures from the center with an irregular cloud edge. */
export default class CloudFog extends cc.Component {
    public effectAsset: cc.EffectAsset = null as unknown as cc.EffectAsset;
    public density = FogRuntimeConfig.mapFog.density;
    public cloudScale = FogRuntimeConfig.mapFog.cloudScale;
    public textureSize = FogRuntimeConfig.mapFog.textureSize;
    public paused = false;
    public deferredBakePaused = false;
    public incrementalBaking = false;
    private regions: RegionCloud[] = [];
    private deferredBakeRegions: RegionCloud[] = [];
    private initiallyOpenedRegionIds = new Set<string>();
    private initialBakePriorityRegionIds: string[] = [];
    private fading = new Set<RegionCloud>();
    private initialCloudReadyResolvers = new Set<(ready: boolean) => void>();
    private initialLargeCloudReadyResolvers = new Set<(ready: boolean) => void>();
    private resourceClient: CloudResourceClient | null = null;
    private bakeJob: CloudBakeJob<void> | null = null;
    private awaitingSharedBake = false;
    private material: cc.Material | null = null;
    private disposed = false;
    private failed = false;
    private renderReady = false;
    private renderedDensity = -1;
    private renderedScale = -1;
    private renderedSize = -1;

    public onLoad(): void {
        void this.loadArtwork();
    }

    private async loadArtwork(): Promise<void> {
        try {
            const resources = ServiceLocator.get<CloudFogResources>(ServiceName.FogResources);
            const client = await resources.acquire();
            if (this.disposed || this.failed || !cc.isValid(this, true)) {
                client.release();
                return;
            }
            this.resourceClient = client;
            this.effectAsset = client.effect;
            if (cc.game.renderType === cc.game.RENDER_TYPE_WEBGL) this.material = cc.Material.create(client.effect);
            this.rebuildClouds();
            this.renderReady = true;
        } catch (error) {
            if (!this.disposed) this.fail(error);
        }
    }

    private fail(error: unknown): void {
        this.failed = true;
        this.renderReady = false;
        this.settleInitialCloudReadyWaiters(false);
        this.settleInitialLargeCloudReadyWaiters(false);
        this.deferredBakeRegions = [];
        this.cancelBake();
        this.releaseClouds();
        this.releaseMaterial();
        this.releaseArtwork();
        this.node.emit('fog-render-error', error);
    }

    public hasMaterial(): boolean {
        return this.renderReady && !this.failed && !this.disposed;
    }

    public waitForInitialMiniCloudsReady(): Promise<boolean> {
        if (this.failed || this.disposed || !this.resourceClient) return Promise.resolve(false);
        if (this.areInitialMiniCloudsReady()) return Promise.resolve(true);
        return new Promise<boolean>(resolve => this.initialCloudReadyResolvers.add(resolve));
    }

    public waitForInitialLargeCloudsReady(): Promise<boolean> {
        if (this.failed || this.disposed || !this.resourceClient) return Promise.resolve(false);
        if (this.areInitialLargeCloudsReady()) return Promise.resolve(true);
        return new Promise<boolean>(resolve => this.initialLargeCloudReadyResolvers.add(resolve));
    }

    public isLightweight(): boolean {
        return true;
    }
    public getRuntimeTextures(): cc.Texture2D[] {
        const textures = this.resourceClient ? this.resourceClient.textures() : [];
        this.getRenderClouds().forEach(cloud => {
            if (cloud.mask) textures.push(cloud.mask.texture);
        });
        return textures;
    }

    public setRegions(
        definitions: FogDefinition[],
        initiallyOpenedRegionIds: string[] = [],
        initialBakePriorityRegionIds: string[] = [],
    ): void {
        const ids = new Set<string>();
        definitions.forEach(definition => {
            if (
                !definition.id ||
                ids.has(definition.id) ||
                !definition.points ||
                definition.points.length < 3 ||
                definition.points.some(point => !Number.isFinite(point.x) || !Number.isFinite(point.y))
            )
                throw new Error(`Invalid or duplicate fog region: ${definition.id}`);
            ids.add(definition.id);
        });
        this.cancelBake();
        this.releaseClouds();
        this.fading.clear();
        this.deferredBakeRegions = [];
        this.initiallyOpenedRegionIds = new Set(initiallyOpenedRegionIds);
        this.initialBakePriorityRegionIds = initialBakePriorityRegionIds.slice();
        this.regions = definitions.map(definition => this.createRegion(definition));
        if (this.resourceClient) this.rebuildClouds();
    }

    public requestRegionBakes(regionIds: string[]): void {
        if (this.disposed || this.failed) return;
        regionIds.forEach(id => {
            const region = this.regions.find(item => item.definition.id === id);
            if (
                !region ||
                region.unlocked ||
                region.clouds.length > 0 ||
                this.initiallyOpenedRegionIds.has(id) ||
                this.deferredBakeRegions.indexOf(region) !== -1
            ) {
                return;
            }
            if (id.indexOf('region-') === 0 && this.initialBakePriorityRegionIds.indexOf(id) === -1) {
                this.initialBakePriorityRegionIds.push(id);
            }
            this.deferredBakeRegions.push(region);
        });
    }

    public prewarmDeferredRegions(): void {
        if (!this.resourceClient) return;
        const queued = this.deferredBakeRegions.filter(region => !region.unlocked && !region.clouds.length);
        const minis = queued.filter(region => region.definition.id.indexOf('mini-') === 0);
        const largeRegions = queued.filter(region => region.definition.id.indexOf('region-') === 0);
        this.resourceClient.prewarm(
            minis.map(region => this.createBakeRequest(region)),
            1,
        );
        this.resourceClient.prewarm(
            largeRegions.map(region => this.createBakeRequest(region)),
            2,
        );
    }

    private createRegion(definition: FogDefinition): RegionCloud {
        const unlocked = definition.initiallyUnlocked || this.initiallyOpenedRegionIds.has(definition.id);
        return {
            definition,
            unlocked,
            progress: unlocked ? 1 : 0,
            duration: FogRuntimeConfig.mapFog.unlockDuration,
            clouds: [],
        };
    }

    private rebuildClouds(): void {
        this.cancelBake();
        this.releaseClouds();
        this.deferredBakeRegions = [];
        if (!this.resourceClient) return;
        const bakeable = this.getBakeableRegions();
        const bakeableById = new Map<string, RegionCloud>(
            bakeable.map(region => [region.definition.id, region] as [string, RegionCloud]),
        );
        const priorityRegions = this.initialBakePriorityRegionIds
            .map(id => bakeableById.get(id))
            .filter((region): region is RegionCloud => !!region);
        const firstPriority = priorityRegions.shift();
        if (firstPriority && !this.deferredBakePaused && !this.incrementalBaking) this.renderRegion(firstPriority);

        const deferredPriorityRegions =
            firstPriority && (this.deferredBakePaused || this.incrementalBaking)
                ? [firstPriority, ...priorityRegions]
                : priorityRegions;
        const prioritizedIds = new Set(deferredPriorityRegions.map(region => region.definition.id));
        const bakeQueue = [
            ...deferredPriorityRegions,
            ...bakeable.filter(region => region !== firstPriority && !prioritizedIds.has(region.definition.id)),
        ];
        this.deferredBakeRegions = bakeQueue;
        this.renderedSize = this.textureSize;
        this.renderedScale = this.cloudScale;
        this.syncOpacity();
    }

    private getBakeableRegions(): RegionCloud[] {
        const requestedLargeRegionIds = new Set(
            this.initialBakePriorityRegionIds.filter(id => id.indexOf('region-') === 0),
        );
        return this.regions.filter(
            region =>
                (!region.unlocked || region.progress < 1) &&
                !this.initiallyOpenedRegionIds.has(region.definition.id) &&
                (region.definition.id.indexOf('mini-') === 0 || requestedLargeRegionIds.has(region.definition.id)),
        );
    }

    private areInitialMiniCloudsReady(): boolean {
        return this.getBakeableRegions()
            .filter(region => region.definition.id.indexOf('mini-') === 0)
            .every(region => region.clouds.length > 0 && region.clouds.every(cloud => cloud.ready));
    }

    private areInitialLargeCloudsReady(): boolean {
        return this.getBakeableRegions()
            .filter(region => region.definition.id.indexOf('region-') === 0)
            .every(region => region.clouds.length > 0 && region.clouds.every(cloud => cloud.ready));
    }

    private settleInitialCloudReadyWaiters(ready: boolean): void {
        this.initialCloudReadyResolvers.forEach(resolve => resolve(ready));
        this.initialCloudReadyResolvers.clear();
    }

    private settleInitialLargeCloudReadyWaiters(ready: boolean): void {
        this.initialLargeCloudReadyResolvers.forEach(resolve => resolve(ready));
        this.initialLargeCloudReadyResolvers.clear();
    }

    private bakeNextDeferredRegion(): void {
        if (this.bakeJob) {
            this.advanceBake();
            return;
        }
        while (this.deferredBakeRegions.length > 0) {
            const region = this.deferredBakeRegions.shift();
            if (!region || (region.unlocked && region.progress >= 1) || region.clouds.length > 0) continue;
            if (this.incrementalBaking) {
                this.bakeJob = new CloudBakeJob(this.renderRegionSteps(region));
                this.advanceBake();
            } else this.renderRegion(region);
            this.syncOpacity();
            return;
        }
    }

    private renderRegion(region: RegionCloud): void {
        CloudFogBaker.finish(this.renderRegionSteps(region));
    }

    private *renderRegionSteps(region: RegionCloud): CloudBakeSteps<void> {
        if (!this.resourceClient) return;
        const request = this.createBakeRequest(region);
        const members = this.getRenderMembers(region);
        const oldClouds = new Set(members.reduce((all, member) => all.concat(member.clouds), [] as RenderCloud[]));
        oldClouds.forEach(cloud => this.releaseCloud(cloud));
        let lease: CloudBakeLease;
        if (this.incrementalBaking) {
            this.awaitingSharedBake = true;
            try {
                lease = (yield this.resourceClient.bakeSteps(request)) as CloudBakeLease;
            } finally {
                this.awaitingSharedBake = false;
            }
        } else lease = this.resourceClient.bake(request);
        const baked = lease.baked;
        const node = new cc.Node(`Cloud-${region.definition.id}-0`);
        node.active = false;
        node.group = this.node.group;
        this.node.addChild(node);
        node.setPosition(baked.item.x, baked.item.y);
        const frame = new cc.SpriteFrame(baked.texture);
        const cloud: RenderCloud = {
            node,
            frame,
            baked,
            lease,
            material: null,
            revealParams: new cc.Vec4(),
            members,
            mask: null,
            ready: false,
        };
        members.forEach(member => member.clouds.push(cloud));
        const sprite = node.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
        node.setContentSize(baked.item.width, baked.item.height);
        // Keep the authored cloud texture at its original size; its material erases
        // pixels from the center out using an irregular, noise-shaped reveal front.
        if (this.material) {
            cloud.material = sprite.setMaterial(0, this.material);
            cloud.revealParams = this.configureReveal(region.definition, baked, cloud.material);
        }
        if (cloud.material && members.length > 1) {
            cloud.mask = new CloudFogMask(baked, members, getBakedFogPoints);
            if (this.incrementalBaking) {
                do {
                    yield cloud.mask.updateSteps();
                } while (!cloud.mask.isCurrent());
            } else cloud.mask.update();
            cloud.material.setProperty('fogMask', cloud.mask.texture);
            cloud.revealParams.w = 1;
        }
        // An explicit reveal can render outside update(); bind the current mask
        // immediately so a regrouped, already-open member cannot flash back in.
        cloud.ready = true;
        this.syncOpacity();
    }

    private advanceBake(): void {
        if (!this.bakeJob) return;
        const startedAt = Date.now();
        do {
            if (this.bakeJob.next().done) this.bakeJob = null;
            // A shared bake is advanced by the Root, so poll it only once.
            // Local mask preparation can consume multiple chunks in its own
            // small budget instead of waiting a whole frame per 4096 pixels.
        } while (
            this.bakeJob &&
            !this.awaitingSharedBake &&
            Date.now() - startedAt < FogRuntimeConfig.cache.displayFrameBudgetMs
        );
    }

    private cancelBake(): void {
        if (!this.bakeJob) return;
        this.bakeJob.cancel();
        this.bakeJob = null;
    }

    private getRenderMembers(region: RegionCloud): RegionCloud[] {
        const candidates = this.regions.filter(
            member =>
                member === region ||
                ((!member.unlocked || member.progress < 1 || member.clouds.length > 0) &&
                    !this.initiallyOpenedRegionIds.has(member.definition.id) &&
                    (member.clouds.length > 0 ||
                        member.definition.id.indexOf('mini-') === 0 ||
                        this.initialBakePriorityRegionIds.indexOf(member.definition.id) !== -1)),
        );
        const polygons = new Map(candidates.map(member => [member, getBakedFogPoints(member.definition)] as const));
        const connected = new Set([region]);
        // Expand the component transitively while preserving original ID order for the baker.
        const pending = [region];
        while (pending.length) {
            const current = pending.shift();
            if (!current) continue;
            const currentPolygon = polygons.get(current);
            if (!currentPolygon) continue;
            candidates.forEach(member => {
                const memberPolygon = polygons.get(member);
                if (
                    !connected.has(member) &&
                    memberPolygon &&
                    CloudFogBaker.regionsOverlap(currentPolygon, memberPolygon)
                ) {
                    connected.add(member);
                    pending.push(member);
                }
            });
        }
        return this.regions.filter(member => connected.has(member));
    }

    private getRenderClouds(): Set<RenderCloud> {
        return new Set(this.regions.reduce((all, region) => all.concat(region.clouds), [] as RenderCloud[]));
    }

    private getRegionTextureSize(points: cc.Vec2[]): number {
        if (!points.length) return this.textureSize;
        const xs = points.map(point => point.x);
        const ys = points.map(point => point.y);
        const span = Math.max(
            Math.max.apply(null, xs) - Math.min.apply(null, xs),
            Math.max.apply(null, ys) - Math.min.apply(null, ys),
        );
        const desired = Math.ceil(span / Math.max(1, FogRuntimeConfig.mapFog.worldUnitsPerTexel));
        return Math.max(this.textureSize, Math.min(1024, desired));
    }

    private configureReveal(definition: FogDefinition, baked: BakedCloud, material: cc.Material): cc.Vec4 {
        const xs = definition.points.map(point => point.x);
        const ys = definition.points.map(point => point.y);
        const centerX = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) * 0.5;
        const centerY = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) * 0.5;
        const item = baked.item;
        const size = Math.max(item.width, item.height);
        const u = 0.5 + (centerX - item.x) / item.width;
        const v = 0.5 - (centerY - item.y) / item.height;
        const width = item.width / size;
        const height = item.height / size;
        const dx = Math.max(Math.abs(u), Math.abs(1 - u)) * width;
        const dy = Math.max(Math.abs(v), Math.abs(1 - v)) * height;
        const geometry = new cc.Vec4();
        geometry.x = u;
        geometry.y = v;
        geometry.z = width;
        geometry.w = height;
        material.setProperty('revealGeometry', geometry);
        const params = new cc.Vec4();
        params.y = Math.sqrt(dx * dx + dy * dy);
        params.z = Math.max(1, definition.softness) / size;
        return params;
    }

    private syncOpacity(): void {
        this.renderedDensity = this.density;
        const concentration = this.density >= 0.95 ? 1 : Math.max(0, this.density);
        this.getRenderClouds().forEach(cloud => {
            if (!cloud.ready) return;
            const p = Math.min.apply(
                null,
                cloud.members.map(member => member.progress),
            );
            if (p >= 1) {
                this.releaseCloud(cloud, true);
                return;
            }
            const reveal = p * p * (3 - 2 * p);
            const opacity = Math.round(concentration * 255);
            if (!cc.isValid(cloud.node, true)) return;
            if (cloud.mask) cloud.mask.update();
            cloud.revealParams.x = reveal;
            cloud.material?.setProperty('revealParams', cloud.revealParams);
            // Canvas 保留烘焙云纹理，以透明度过渡代替 shader 的局部擦除。
            cloud.node.opacity = cloud.material ? opacity : Math.round(opacity * (1 - reveal));
            cloud.node.active = p < 1 && opacity > 0;
        });
        if (this.resourceClient)
            this.resourceClient.discardUnlocked(
                this.regions
                    .filter(region => region.unlocked && region.progress >= 1)
                    .map(region => region.definition.id),
            );
    }

    public unlockRegion(id: string, duration = FogRuntimeConfig.mapFog.unlockDuration): boolean {
        const region = this.regions.find(item => item.definition.id === id);
        if (!region || region.unlocked || this.disposed || this.failed) return false;
        const revealDuration = Math.max(0, duration);
        this.deferredBakeRegions = this.deferredBakeRegions.filter(item => item !== region);
        this.initiallyOpenedRegionIds.delete(id);
        if (!region.clouds.length && revealDuration > 0) {
            try {
                if (this.initialBakePriorityRegionIds.indexOf(id) === -1) this.initialBakePriorityRegionIds.push(id);
                if (this.incrementalBaking) this.deferredBakeRegions.unshift(region);
                else this.renderRegion(region);
            } catch (error) {
                this.fail(error);
                return false;
            }
        }
        region.unlocked = true;
        region.duration = revealDuration;
        if (region.duration === 0) {
            region.progress = 1;
            this.syncOpacity();
            this.node.emit('region-unlock-finished', id);
        } else this.fading.add(region);
        return true;
    }

    public isRegionUnlocked(id: string): boolean {
        const region = this.regions.find(item => item.definition.id === id);
        return !!region && region.unlocked;
    }

    public isRegionFullyOpen(id: string): boolean {
        const region = this.regions.find(item => item.definition.id === id);
        return !!region && region.unlocked && region.progress >= 1;
    }

    public resetFog(): void {
        this.fading.clear();
        this.initiallyOpenedRegionIds.clear();
        this.regions.forEach(region => {
            region.unlocked = region.definition.initiallyUnlocked;
            region.progress = region.unlocked ? 1 : 0;
        });
        const requestedLargeRegionIds = new Set(
            this.initialBakePriorityRegionIds.filter(id => id.indexOf('region-') === 0),
        );
        const bakeable = this.regions.filter(
            region =>
                !region.unlocked &&
                !region.clouds.length &&
                (region.definition.id.indexOf('mini-') === 0 || requestedLargeRegionIds.has(region.definition.id)),
        );
        const bakeableById = new Map<string, RegionCloud>(
            bakeable.map(region => [region.definition.id, region] as [string, RegionCloud]),
        );
        const priorityRegions = this.initialBakePriorityRegionIds
            .map(id => bakeableById.get(id))
            .filter((region): region is RegionCloud => !!region);
        const prioritizedIds = new Set(priorityRegions.map(region => region.definition.id));
        this.deferredBakeRegions = [
            ...priorityRegions,
            ...bakeable.filter(region => !prioritizedIds.has(region.definition.id)),
        ];
        this.syncOpacity();
    }

    private createBakeRequest(region: RegionCloud): CloudBakeRequest {
        const members = this.getRenderMembers(region).map(member => ({
            points: getBakedFogPoints(member.definition),
            id: member.definition.id,
            patternId: member.definition.patternId || member.definition.id,
        }));
        const points = members.reduce((all, member) => all.concat(member.points), [] as cc.Vec2[]);
        return { members, textureSize: this.getRegionTextureSize(points), scale: this.cloudScale / 7 };
    }

    public update(dt: number): void {
        if (this.disposed || this.failed || !this.resourceClient) return;
        try {
            if (this.renderedSize !== this.textureSize || this.renderedScale !== this.cloudScale) this.rebuildClouds();
            if (!this.deferredBakePaused) this.bakeNextDeferredRegion();
            const completed: string[] = [];
            let dirty = this.renderedDensity !== this.density;
            if (!this.paused)
                this.fading.forEach(region => {
                    if (this.incrementalBaking && !region.clouds.some(cloud => cloud.ready)) return;
                    region.progress = Math.min(1, region.progress + dt / Math.max(0.001, region.duration));
                    dirty = true;
                    if (region.progress === 1) {
                        this.fading.delete(region);
                        completed.push(region.definition.id);
                    }
                });
            if (dirty) this.syncOpacity();
            completed.forEach(id => this.node.emit('region-unlock-finished', id));
            if (this.initialCloudReadyResolvers.size > 0 && this.areInitialMiniCloudsReady()) {
                this.settleInitialCloudReadyWaiters(true);
            }
            if (this.initialLargeCloudReadyResolvers.size > 0 && this.areInitialLargeCloudsReady()) {
                this.settleInitialLargeCloudReadyWaiters(true);
            }
        } catch (error) {
            this.fail(error);
        }
    }

    private releaseCloud(cloud: RenderCloud, discard = false): void {
        if (cc.isValid(cloud.node, true)) {
            cloud.node.active = false;
            cloud.node.destroy();
        }
        cloud.frame.destroy();
        if (cloud.mask) cloud.mask.destroy();
        cloud.lease.release(discard);
        cloud.members.forEach(member => {
            member.clouds = member.clouds.filter(item => item !== cloud);
        });
    }

    private releaseClouds(): void {
        this.getRenderClouds().forEach(cloud => this.releaseCloud(cloud));
    }

    private releaseArtwork(): void {
        if (this.resourceClient) this.resourceClient.release();
        this.resourceClient = null;
        this.effectAsset = null as unknown as cc.EffectAsset;
    }
    private releaseMaterial(): void {
        if (this.material) this.material.destroy();
        this.material = null;
    }
    public prepareSDKExit(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.settleInitialCloudReadyWaiters(false);
        this.settleInitialLargeCloudReadyWaiters(false);
        this.cancelBake();
        this.renderReady = false;
        this.fading.clear();
        this.releaseClouds();
        this.releaseMaterial();
        this.deferredBakeRegions = [];
        this.releaseArtwork();
        this.regions = [];
        this.deferredBakeRegions = [];
        this.initiallyOpenedRegionIds.clear();
        this.initialBakePriorityRegionIds = [];
    }

    public onDestroy(): void {
        this.prepareSDKExit();
    }
}
