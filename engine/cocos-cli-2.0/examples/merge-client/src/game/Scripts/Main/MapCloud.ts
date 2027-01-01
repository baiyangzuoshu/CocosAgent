import { ResManager } from '../../FrameWork/manager/ResManager';
import { EventManager } from '../../FrameWork/manager/EventManager';
import FogRegion, { getBakedFogPoints } from '../../FrameWork/Fog/FogRegion';
import MapFog from '../../FrameWork/Fog/MapFog';
import PanoramaMap from '../../FrameWork/Fog/PanoramaMap';
import { FogRuntimeConfig } from '../../FrameWork/Fog/FogConfig';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { BundleName, LayerZIndex, MainMapBg, MainPrefabPath } from '../Config/Constant';
import MainAsset from './MainAsset';

/** Loads the map fog prefab and attaches all FogTool runtime components. */
export default class MapCloud extends cc.Component {
    public static readonly MiniCloudProgressEvent = 'mini-cloud-progress';

    private contentNode: cc.Node = null as unknown as cc.Node;
    private mapWorld: cc.Node = null as unknown as cc.Node;
    private loadVersion = 0;
    private destroyed = false;
    private loadPromise: Promise<void> = Promise.resolve();
    private mapWorldGeometryPromise: Promise<cc.Node | null> = Promise.resolve(null);
    private mapWorldGeometryVersion = 0;
    private mapWorldGeometryResolver: ((mapWorld: cc.Node | null) => void) | null = null;
    private miniAreaSyncPromise: Promise<void> = Promise.resolve();
    private warmupPromise: Promise<boolean> | null = null;
    private warmupMiniOnly = false;
    private mapInitResolvers = new Set<() => void>();
    private pendingOperations = new Set<(result: boolean) => void>();
    private initiallyOpenedRegionIds: string[] = [];
    private warmupRequested = false;
    private fogRegionPolygons: Array<{ regionId: string; points: cc.Vec2[] }> = [];
    private miniCloudProgressNode: cc.Node | null = null;
    private miniCloudProgressTotal = 0;
    private miniCloudProgressRegionIds = new Set<string>();
    private completedMiniCloudProgressIds = new Set<string>();
    private warmupDiagnosticPhase = 'not_started';
    private warmupDiagnosticError = '';
    private warmupDiagnosticStack = '';

    onLoad(): void {
        EventManager.getInstance().on(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
    }

    public prepareSDKExit(): void {
        if (this.destroyed) return;
        this.clearMiniCloudProgressTracking();
        const canDestroyMapWorld = cc.isValid(this.node, true);
        this.destroyed = true;
        this.loadVersion++;
        this.mapInitResolvers.forEach(resolve => resolve());
        this.mapInitResolvers.clear();
        this.loadPromise = Promise.resolve();
        if (canDestroyMapWorld) this.getMapFog()?.prepareSDKExit();
        this.destroyMapWorld(canDestroyMapWorld);
        this.contentNode = null as unknown as cc.Node;
        this.initiallyOpenedRegionIds = [];
        this.warmupRequested = false;
        this.warmupMiniOnly = false;
        this.miniAreaSyncPromise = Promise.resolve();
        this.warmupPromise = null;
    }

    public initData(contentNode: cc.Node, maxAreaId: number, openedMiniAreaIds: number[]): void {
        if (this.destroyed || ResManager.Instance?.isExiting) return;
        this.clearMiniCloudProgressTracking();
        const isFirstMapLoad = this.loadVersion === 0;
        this.contentNode = contentNode;
        this.initiallyOpenedRegionIds = this.getInitiallyOpenedRegionIds(maxAreaId, openedMiniAreaIds);
        this.loadVersion++;
        const version = this.loadVersion;
        if (!isFirstMapLoad) this.warmupPromise = null;
        this.destroyMapWorld();
        this.mapWorldGeometryVersion = version;
        this.mapWorldGeometryPromise = new Promise<cc.Node | null>(resolve => {
            this.mapWorldGeometryResolver = resolve;
        });
        this.miniAreaSyncPromise = Promise.resolve();
        this.loadPromise = this.loadMapWorld(version).catch(error => {
            this.captureWarmupError(error);
            this.settleMapWorldGeometry(version, null);
            console.error('[MapCloud] MapWorld setup failed', error);
        });
        this.mapInitResolvers.forEach(resolve => resolve());
        this.mapInitResolvers.clear();
    }

    public resumeDeferredBaking(): void {
        if (this.destroyed || ResManager.Instance?.isExiting) return;
        void this.requestWarmup();
    }

    public requestWarmup(miniOnly = false): Promise<boolean> {
        if (this.destroyed || ResManager.Instance?.isExiting) return Promise.resolve(false);
        this.warmupRequested = true;
        this.warmupMiniOnly = miniOnly;
        this.applyWarmupRequest();
        if (this.warmupPromise) return this.warmupPromise;
        const pending = this.waitForWarmup();
        this.warmupPromise = pending;
        void pending.then(
            () => {
                if (this.warmupPromise === pending) this.warmupPromise = null;
            },
            () => {
                if (this.warmupPromise === pending) this.warmupPromise = null;
            },
        );
        return pending;
    }

    update(): void {
        const progressNode = this.miniCloudProgressNode;
        if (!progressNode || this.miniCloudProgressTotal === 0) return;
        progressNode.children.forEach(child => {
            if (!child.active) return;
            const regionId = /^Cloud-(mini-\d+)-\d+$/.exec(child.name)?.[1];
            if (
                !regionId ||
                !this.miniCloudProgressRegionIds.has(regionId) ||
                this.completedMiniCloudProgressIds.has(regionId)
            ) {
                return;
            }
            this.completedMiniCloudProgressIds.add(regionId);
            this.node.emit(
                MapCloud.MiniCloudProgressEvent,
                this.completedMiniCloudProgressIds.size / this.miniCloudProgressTotal,
            );
        });
    }

    public getMiniCloudDiagnostic(): { [key: string]: string | number | boolean } {
        const fog = this.getMapFog();
        const expected = Array.from(this.miniCloudProgressRegionIds);
        const completed = Array.from(this.completedMiniCloudProgressIds);
        return {
            'map_phase': this.warmupDiagnosticPhase,
            'map_world_ready': !!this.getMapWorld(),
            'fog_ready': !!fog?.ready,
            'fog_failed': !!fog?.isFailed(),
            'mini_total': this.miniCloudProgressTotal,
            'mini_completed': completed.length,
            'mini_completed_ids': completed.join(','),
            'mini_pending_ids': expected.filter(id => !this.completedMiniCloudProgressIds.has(id)).join(','),
            'map_error': this.warmupDiagnosticError,
            'map_error_stack': this.warmupDiagnosticStack,
        };
    }

    private captureWarmupError(error: unknown): void {
        if (error instanceof Error) {
            this.warmupDiagnosticError = error.message.slice(0, 500);
            this.warmupDiagnosticStack = (error.stack || '').slice(0, 1800);
        } else if (typeof error === 'string') {
            this.warmupDiagnosticError = error.slice(0, 500);
        }
    }

    public async waitForLockedLargeCloudsReady(): Promise<boolean> {
        if (!this.loadVersion) {
            await new Promise<void>(resolve => this.mapInitResolvers.add(resolve));
        }
        if (this.destroyed) return false;
        const version = this.loadVersion;
        await this.loadPromise;
        if (this.destroyed || version !== this.loadVersion) return false;
        const world = this.getMapWorld();
        const fog = this.getMapFog();
        if (!world || !fog || !fog.ready) return false;

        const largeRegionIds = this.getPreloadRegionIds(world).filter(id => id.indexOf('region-') === 0);
        fog.resumeDeferredBaking(largeRegionIds);
        return fog.waitForInitialLargeCloudsReady();
    }

    private applyWarmupRequest(): void {
        const fog = this.getMapFog();
        const world = this.getMapWorld();
        if (fog && world) fog.resumeDeferredBaking(this.getWarmupRegionIds(world));
    }

    private async waitForWarmup(): Promise<boolean> {
        try {
            if (!this.loadVersion) {
                await new Promise<void>(resolve => this.mapInitResolvers.add(resolve));
            }
            if (this.destroyed) return false;
            const version = this.loadVersion;
            await this.loadPromise;
            if (this.destroyed || version !== this.loadVersion) return false;
            const world = this.getMapWorld();
            const fog = this.getMapFog();
            if (!world || !fog || !fog.ready) {
                return false;
            }
            const regionIds = this.getWarmupRegionIds(world);
            const miniRoot = world.getChildByName('Fog')?.getChildByName('zhuchengqu');
            const authoredMiniRegionCount = miniRoot
                ? miniRoot.children.filter(node => /^[1-9]\d*$/.test(node.name)).length
                : 0;
            if (this.warmupMiniOnly && (!authoredMiniRegionCount || regionIds.length !== authoredMiniRegionCount)) {
                console.error('[MapCloud] Mini-cloud warmup requires all authored mini regions', {
                    expected: authoredMiniRegionCount,
                    actual: regionIds.length,
                    regionIds,
                });
                return false;
            }
            const trackMiniCloudProgress = this.warmupMiniOnly;
            if (trackMiniCloudProgress) this.startMiniCloudProgressTracking(fog, regionIds);
            fog.resumeDeferredBaking(regionIds);
            this.warmupDiagnosticPhase = 'waiting_mini_clouds';
            try {
                const ready = await fog.waitForInitialMiniCloudsReady();
                if (this.destroyed || version !== this.loadVersion || !cc.isValid(this, true)) return false;
                if (ready && trackMiniCloudProgress) {
                    this.node.emit(MapCloud.MiniCloudProgressEvent, 1);
                }
                return ready;
            } finally {
                // 切图或销毁已清理本批次；旧异步请求不得再清理下一批或访问被引擎置空的集合。
                if (trackMiniCloudProgress && !this.destroyed && version === this.loadVersion && cc.isValid(this, true)) {
                    this.clearMiniCloudProgressTracking();
                }
            }
        } catch (error) {
            this.captureWarmupError(error);
            console.error('[MapCloud] Cloud warmup failed', error);
            return false;
        }
    }

    private startMiniCloudProgressTracking(fog: MapFog, regionIds: string[]): void {
        this.clearMiniCloudProgressTracking();
        const progressNode = fog.node.getChildByName('FogLayer');
        if (!progressNode) return;
        this.miniCloudProgressNode = progressNode;
        this.miniCloudProgressTotal = regionIds.length;
        regionIds.forEach(regionId => this.miniCloudProgressRegionIds.add(regionId));
    }

    private clearMiniCloudProgressTracking(): void {
        this.miniCloudProgressNode = null;
        this.miniCloudProgressTotal = 0;
        this.miniCloudProgressRegionIds.clear();
        this.completedMiniCloudProgressIds.clear();
    }

    public getMapWorld(): cc.Node | null {
        return this.mapWorld && cc.isValid(this.mapWorld, true) ? this.mapWorld : null;
    }

    public isMiniAreaOpenAtMapWorldPosition(position: cc.Vec2): boolean | null {
        const mapWorld = this.getMapWorld();
        const fog = this.getMapFog();
        if (!mapWorld || !fog || !fog.ready) {
            return false;
        }

        const fogPosition = fog.node.convertToNodeSpaceAR(mapWorld.convertToWorldSpaceAR(position));
        const miniRegions = mapWorld
            .getComponentsInChildren(FogRegion)
            .filter(region => region.regionId.indexOf('mini-') === 0);
        for (const region of miniRegions) {
            const polygon = region.toFogDefinition(fog.node).points;
            if (this.isPointInsidePolygon(fogPosition, polygon)) {
                return fog.isRegionUnlocked(region.regionId);
            }
        }

        return null;
    }

    public isWorldPositionUncovered(worldPosition: cc.Vec2): boolean {
        return this.getLockedCloudCoverageAtWorldPosition(worldPosition) === false;
    }

    public isWorldPositionUncoveredForResidentSpawn(worldPosition: cc.Vec2): boolean {
        return this.getLockedCloudCoverageAtWorldPosition(worldPosition, true) === false;
    }

    public isWorldSegmentUncoveredForResidentSpawn(startWorldPosition: cc.Vec2, endWorldPosition: cc.Vec2): boolean {
        const mapWorld = this.getMapWorld();
        const fog = this.getMapFog();
        if (!mapWorld || !fog || this.fogRegionPolygons.length === 0) {
            return false;
        }

        const start = fog.node.convertToNodeSpaceAR(startWorldPosition);
        const end = fog.node.convertToNodeSpaceAR(endWorldPosition);
        for (const region of this.fogRegionPolygons) {
            const isInitiallyOpen = this.initiallyOpenedRegionIds.indexOf(region.regionId) >= 0;
            const isFullyOpen = isInitiallyOpen || (fog.ready && fog.isRegionFullyOpen(region.regionId));
            if (!isFullyOpen && this.isSegmentIntersectingPolygon(start, end, region.points)) {
                return false;
            }
        }
        return true;
    }

    public isWorldPositionCoveredByLockedCloud(worldPosition: cc.Vec2): boolean {
        return this.getLockedCloudCoverageAtWorldPosition(worldPosition) === true;
    }

    private getLockedCloudCoverageAtWorldPosition(
        worldPosition: cc.Vec2,
        allowInitiallyOpenedRegions = false,
    ): boolean | null {
        const mapWorld = this.getMapWorld();
        const fog = this.getMapFog();
        if (!mapWorld || !fog || (!fog.ready && !allowInitiallyOpenedRegions) || this.fogRegionPolygons.length === 0) {
            return null;
        }

        const fogPosition = fog.node.convertToNodeSpaceAR(worldPosition);
        for (const region of this.fogRegionPolygons) {
            const isInitiallyOpen =
                allowInitiallyOpenedRegions && this.initiallyOpenedRegionIds.indexOf(region.regionId) >= 0;
            const isFullyOpen = isInitiallyOpen || (fog.ready && fog.isRegionFullyOpen(region.regionId));
            if (this.isPointInsidePolygon(fogPosition, region.points) && !isFullyOpen) {
                return true;
            }
        }
        return false;
    }

    public getMiniAreaFocusTarget(miniAreaId: number): {
        mapWorld: cc.Node;
        position: cc.Vec2;
        unlocked: boolean;
    } | null {
        const mapWorld = this.getMapWorld();
        if (!mapWorld || miniAreaId <= 0 || miniAreaId === 99) return null;

        const regionId = `mini-${miniAreaId}`;
        const region = mapWorld.getComponentsInChildren(FogRegion).find(item => item.regionId === regionId);
        if (!region) return null;

        const worldPosition = region.node.convertToWorldSpaceAR(cc.v2());
        const fog = this.getMapFog();
        return {
            mapWorld,
            position: mapWorld.convertToNodeSpaceAR(worldPosition),
            unlocked: !!fog && fog.isRegionUnlocked(regionId),
        };
    }

    public getAreaRegionHeight(areaId: number): number | null {
        if (!Number.isFinite(areaId) || areaId <= 0) {
            return null;
        }

        const region = this.fogRegionPolygons.find(item => item.regionId === `region-${areaId}`);
        if (!region || region.points.length < 3) {
            return null;
        }

        let minY = Number.POSITIVE_INFINITY;
        let maxY = Number.NEGATIVE_INFINITY;
        region.points.forEach(point => {
            minY = Math.min(minY, point.y);
            maxY = Math.max(maxY, point.y);
        });
        const height = maxY - minY;
        return Number.isFinite(height) && height > 0 ? height : null;
    }

    public getMiniAreaFogRegionCenter(miniAreaId: number): cc.Vec2 | null {
        if (!Number.isFinite(miniAreaId) || miniAreaId <= 0) {
            return null;
        }

        return this.getFogRegionCenter(`mini-${miniAreaId}`);
    }

    public getMiniAreaIds(): number[] {
        const miniAreaIds: number[] = [];
        this.fogRegionPolygons.forEach(region => {
            const match = /^mini-(\d+)$/.exec(region.regionId);
            if (!match) return;

            const miniAreaId = Number(match[1]);
            if (miniAreaId > 0 && miniAreaId !== 99 && !miniAreaIds.includes(miniAreaId)) {
                miniAreaIds.push(miniAreaId);
            }
        });
        return miniAreaIds.sort((left, right) => left - right);
    }

    private getFogRegionCenter(regionId: string): cc.Vec2 | null {
        const mapWorld = this.getMapWorld();
        if (!mapWorld) return null;

        const region = mapWorld.getComponentsInChildren(FogRegion).find(item => item.regionId === regionId);
        if (!region) return null;

        return this.getPolygonCentroid(region.toFogDefinition(mapWorld).points);
    }

    /** Computes the area centroid of a polygon in the coordinate space of its points. */
    private getPolygonCentroid(points: cc.Vec2[]): cc.Vec2 | null {
        if (points.length < 3) return null;

        let twiceArea = 0;
        let centroidX = 0;
        let centroidY = 0;
        for (let index = 0; index < points.length; index++) {
            const point = points[index];
            const next = points[(index + 1) % points.length];
            const cross = point.x * next.y - next.x * point.y;
            twiceArea += cross;
            centroidX += (point.x + next.x) * cross;
            centroidY += (point.y + next.y) * cross;
        }

        if (Math.abs(twiceArea) < 0.001) return null;
        return cc.v2(centroidX / (3 * twiceArea), centroidY / (3 * twiceArea));
    }

    public async waitForMapWorld(): Promise<cc.Node | null> {
        const version = this.loadVersion;
        if (!(await this.waitForLoad(version))) return null;
        if (this.destroyed || version !== this.loadVersion) {
            return null;
        }
        return this.getMapWorld();
    }

    /** Waits for map geometry and region polygons, without waiting for the fog material to become render-ready. */
    public async waitForMapWorldGeometry(): Promise<cc.Node | null> {
        const version = this.loadVersion;
        if (!version || version !== this.mapWorldGeometryVersion) return null;
        const mapWorld = await this.mapWorldGeometryPromise;
        if (this.destroyed || version !== this.loadVersion || mapWorld !== this.getMapWorld()) {
            return null;
        }
        return mapWorld;
    }

    /** Opens every region already unlocked by the server without animation. */
    public async syncOpenedAreas(maxAreaId: number): Promise<void> {
        const lastAreaId = Math.max(0, Math.floor(Number(maxAreaId) || 0));
        for (let areaId = 1; areaId <= lastAreaId; areaId++) {
            if (this.destroyed) {
                return;
            }
            await this.openCloud(areaId, 0);
        }
    }

    public syncOpenedMiniAreas(
        miniAreaIds: number[],
        animate: boolean,
        onMiniAreaOpened?: (miniAreaId: number) => void,
    ): Promise<void> {
        const version = this.loadVersion;
        const sync = async (): Promise<void> => {
            for (const miniAreaId of miniAreaIds) {
                if (this.destroyed || version !== this.loadVersion) {
                    return;
                }
                const id = Math.floor(Number(miniAreaId));
                if (id > 0 && id !== 99) {
                    const opened = await this.openCloud(`mini-${id}`, animate ? undefined : 0);
                    if (opened) {
                        onMiniAreaOpened?.(id);
                    }
                }
            }
        };
        this.miniAreaSyncPromise = this.miniAreaSyncPromise.then(sync, sync);
        return this.miniAreaSyncPromise;
    }

    /** Test controls reveal the first still-covered region in numeric order, without changing server progress. */
    public async openCurrentCloudForTest(miniArea: boolean): Promise<boolean> {
        const version = this.loadVersion;
        if (!(await this.waitForLoad(version))) return false;
        const fog = this.getMapFog();
        if (!fog || fog.isFailed()) return false;
        if (!fog.ready && !(await this.waitForFogReady(fog, version))) return false;
        if (this.destroyed || version !== this.loadVersion) return false;

        const prefix = miniArea ? 'mini-' : 'region-';
        const regions = this.mapWorld
            .getComponentsInChildren(FogRegion)
            .filter(region => region.regionId.indexOf(prefix) === 0 && !fog.isRegionUnlocked(region.regionId))
            .sort(
                (left, right) =>
                    Number(left.regionId.slice(prefix.length)) - Number(right.regionId.slice(prefix.length)),
            );
        if (regions.length === 0) return false;

        const regionId = regions[0].regionId;
        const opened = await this.openCloud(regionId);
        const areaID = Number(regionId.slice(prefix.length));
        if (opened && !miniArea && Number.isInteger(areaID) && areaID > 0 && areaID !== 99) {
            EventManager.getInstance().emit(UIEventName.Map_AreaUnlockFxFinished, { areaID });
        }
        return opened;
    }

    /**
     * Opens the fog region for an area and resolves after the reveal animation
     * has finished. Numeric values are area ids; string values may be either
     * `region-1` or `1`.
     */
    public async openCloud(areaIdOrRegionId: number | string, duration?: number): Promise<boolean> {
        const version = this.loadVersion;
        if (!(await this.waitForLoad(version))) return false;
        if (this.destroyed || version !== this.loadVersion) {
            return false;
        }

        const fog = this.getMapFog();
        if (!fog || fog.isFailed()) {
            return false;
        }

        const regionId = this.normalizeRegionId(areaIdOrRegionId);
        if (!regionId) {
            return false;
        }
        if (!fog.ready) {
            const ready = await this.waitForFogReady(fog, version);
            if (!ready || this.destroyed || version !== this.loadVersion) {
                return false;
            }
        }

        if (fog.isRegionUnlocked(regionId)) {
            return false;
        }

        const fogNode = fog.node;
        return new Promise<boolean>(resolve => {
            let settled = false;
            const finish = (opened: boolean): void => {
                if (settled) {
                    return;
                }
                settled = true;
                this.pendingOperations.delete(finish);
                fogNode.off('region-unlock-finished', onFinished, this);
                fogNode.off('fog-error', onError, this);
                resolve(opened);
                if (opened) {
                    EventManager.getInstance().emit(UIEventName.Map_CloudRevealFinished, { regionId });
                }
            };
            const onFinished = (finishedRegionId: string): void => {
                if (finishedRegionId === regionId) {
                    finish(true);
                }
            };
            const onError = (): void => finish(false);

            this.pendingOperations.add(finish);
            fogNode.on('region-unlock-finished', onFinished, this);
            fogNode.once('fog-error', onError, this);
            if (!fog.unlockRegion(regionId, duration)) {
                finish(false);
            }
        });
    }

    private normalizeRegionId(areaIdOrRegionId: number | string): string {
        if (typeof areaIdOrRegionId === 'number') {
            return Number.isFinite(areaIdOrRegionId) ? `region-${areaIdOrRegionId}` : '';
        }

        const value = String(areaIdOrRegionId || '').trim();
        if (!value) {
            return '';
        }
        return value.indexOf('region-') === 0 || value.indexOf('mini-') === 0 ? value : `region-${value}`;
    }

    private waitForLoad(version: number): Promise<boolean> {
        return new Promise<boolean>(resolve => {
            let settled = false;
            const finish = (loaded: boolean): void => {
                if (settled) return;
                settled = true;
                this.pendingOperations.delete(finish);
                resolve(loaded && !this.destroyed && version === this.loadVersion);
            };
            this.pendingOperations.add(finish);
            void this.loadPromise.then(
                () => finish(true),
                () => finish(false),
            );
        });
    }

    private getMapFog(): MapFog | null {
        const mapWorld = this.mapWorld;
        if (!mapWorld || !cc.isValid(mapWorld, true)) return null;
        const children = mapWorld.children;
        if (!children) return null;
        const fogNode = children.find(child => child && child.name === 'Fog');
        if (!fogNode || !cc.isValid(fogNode, true)) return null;
        return fogNode.getComponent(MapFog);
    }

    private isPointInsidePolygon(point: cc.Vec2, polygon: cc.Vec2[]): boolean {
        let isInside = false;
        for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
            const currentPoint = polygon[index];
            const previousPoint = polygon[previous];
            const cross =
                (point.x - previousPoint.x) * (currentPoint.y - previousPoint.y) -
                (point.y - previousPoint.y) * (currentPoint.x - previousPoint.x);
            if (
                Math.abs(cross) < 0.001 &&
                point.x >= Math.min(previousPoint.x, currentPoint.x) &&
                point.x <= Math.max(previousPoint.x, currentPoint.x) &&
                point.y >= Math.min(previousPoint.y, currentPoint.y) &&
                point.y <= Math.max(previousPoint.y, currentPoint.y)
            ) {
                return true;
            }

            const crossesRay =
                currentPoint.y > point.y !== previousPoint.y > point.y &&
                point.x <
                    ((previousPoint.x - currentPoint.x) * (point.y - currentPoint.y)) /
                        (previousPoint.y - currentPoint.y) +
                        currentPoint.x;
            if (crossesRay) {
                isInside = !isInside;
            }
        }

        return isInside;
    }

    private isSegmentIntersectingPolygon(start: cc.Vec2, end: cc.Vec2, polygon: cc.Vec2[]): boolean {
        if (this.isPointInsidePolygon(start, polygon) || this.isPointInsidePolygon(end, polygon)) {
            return true;
        }
        for (let index = 0; index < polygon.length; index++) {
            const edgeStart = polygon[index];
            const edgeEnd = polygon[(index + 1) % polygon.length];
            if (this.doSegmentsIntersect({ start, end }, { start: edgeStart, end: edgeEnd })) {
                return true;
            }
        }
        return false;
    }

    private doSegmentsIntersect(
        segmentA: { start: cc.Vec2; end: cc.Vec2 },
        segmentB: { start: cc.Vec2; end: cc.Vec2 },
    ): boolean {
        const { start: startA, end: endA } = segmentA;
        const { start: startB, end: endB } = segmentB;
        const orientationA1 = this.getSegmentOrientation(startA, endA, startB);
        const orientationA2 = this.getSegmentOrientation(startA, endA, endB);
        const orientationB1 = this.getSegmentOrientation(startB, endB, startA);
        const orientationB2 = this.getSegmentOrientation(startB, endB, endA);
        if (orientationA1 * orientationA2 < 0 && orientationB1 * orientationB2 < 0) {
            return true;
        }
        return (
            (orientationA1 === 0 && this.isPointOnSegment(startA, endA, startB)) ||
            (orientationA2 === 0 && this.isPointOnSegment(startA, endA, endB)) ||
            (orientationB1 === 0 && this.isPointOnSegment(startB, endB, startA)) ||
            (orientationB2 === 0 && this.isPointOnSegment(startB, endB, endA))
        );
    }

    private getSegmentOrientation(start: cc.Vec2, end: cc.Vec2, point: cc.Vec2): number {
        const cross = (end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x);
        if (Math.abs(cross) < 0.001) {
            return 0;
        }
        return cross > 0 ? 1 : -1;
    }

    private isPointOnSegment(start: cc.Vec2, end: cc.Vec2, point: cc.Vec2): boolean {
        return (
            point.x >= Math.min(start.x, end.x) - 0.001 &&
            point.x <= Math.max(start.x, end.x) + 0.001 &&
            point.y >= Math.min(start.y, end.y) - 0.001 &&
            point.y <= Math.max(start.y, end.y) + 0.001
        );
    }

    private waitForFogReady(fog: MapFog, version: number): Promise<boolean> {
        const fogNode = fog.node;
        return new Promise<boolean>(resolve => {
            let settled = false;
            const finish = (ready: boolean): void => {
                if (settled) {
                    return;
                }
                settled = true;
                this.pendingOperations.delete(finish);
                fogNode.off('fog-ready', onReady, this);
                fogNode.off('fog-error', onError, this);
                resolve(ready && !this.destroyed && version === this.loadVersion);
            };
            const onReady = (): void => finish(true);
            const onError = (error: unknown): void => {
                this.warmupDiagnosticPhase = 'fog_initialization_failed';
                this.captureWarmupError(error);
                finish(false);
            };

            this.pendingOperations.add(finish);
            fogNode.once('fog-ready', onReady, this);
            fogNode.once('fog-error', onError, this);
            if (fog.ready || fog.isFailed()) {
                finish(fog.ready);
            }
        });
    }

    private async loadMapWorld(version: number): Promise<void> {
        this.warmupDiagnosticPhase = 'loading_mapworld_prefab';
        const prefab = await this.loadPrefab();
        if (this.destroyed || version !== this.loadVersion || !cc.isValid(this.contentNode, true) || !prefab) {
            if (!prefab && !this.destroyed && version === this.loadVersion) {
                this.warmupDiagnosticPhase = 'mapworld_prefab_unavailable';
            }
            this.settleMapWorldGeometry(version, null);
            return;
        }

        this.warmupDiagnosticPhase = 'initializing_mapworld';
        const mapWorld = cc.instantiate(prefab);
        if (!mapWorld) {
            this.settleMapWorldGeometry(version, null);
            return;
        }
        mapWorld.name = 'MapWorld';
        mapWorld.active = false;
        mapWorld.setAnchorPoint(0.5, 0.5);
        mapWorld.setContentSize(MainMapBg.Width, MainMapBg.Height);
        // FogTool uses a centered map coordinate system. Its local origin is
        // the center of the 9216px-high map, while buildLayer uses the
        // top-origin editor offset.
        mapWorld.setPosition(0, -MainMapBg.Height * 0.5);
        mapWorld.zIndex = LayerZIndex.MapWorldLayer;
        mapWorld.parent = this.contentNode;

        this.configurePanorama(mapWorld);
        this.configureRegions(mapWorld);
        this.cacheFogRegionPolygons(mapWorld);
        this.configureFog(mapWorld);
        this.mapWorld = mapWorld;
        mapWorld.active = true;
        this.settleMapWorldGeometry(version, mapWorld);

        const fog = this.getMapFog();
        this.warmupDiagnosticPhase = 'waiting_fog_ready';
        if (fog && !fog.ready) await this.waitForFogReady(fog, version);
        if (version === this.loadVersion && !this.destroyed && fog?.ready)
            this.warmupDiagnosticPhase = 'mapworld_loaded';
    }

    private settleMapWorldGeometry(version: number, mapWorld: cc.Node | null): void {
        if (version !== this.mapWorldGeometryVersion || !this.mapWorldGeometryResolver) {
            return;
        }
        const resolve = this.mapWorldGeometryResolver;
        this.mapWorldGeometryResolver = null;
        resolve(mapWorld);
    }

    private async loadPrefab(): Promise<cc.Prefab | null> {
        const mainAsset = this.node.getComponent(MainAsset);
        if (mainAsset) {
            return mainAsset.getPrefab(MainPrefabPath.MainMapWorld);
        }

        try {
            return (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                MainPrefabPath.MainMapWorld,
                cc.Prefab,
            )) as cc.Prefab;
        } catch (error) {
            this.captureWarmupError(error);
            console.error('[MapCloud] load MapWorld failed', error);
            return null;
        }
    }

    private configurePanorama(mapWorld: cc.Node): void {
        const panoramaNode = mapWorld.getChildByName('PanoramaMap');
        if (!panoramaNode) {
            return;
        }

        panoramaNode.setContentSize(MainMapBg.Width, MainMapBg.Height);
        const panorama = panoramaNode.addComponent(PanoramaMap);
        panorama.fitGameCamera = FogRuntimeConfig.panorama.fitGameCamera;
        panorama.cameraAreaRatio = FogRuntimeConfig.panorama.cameraAreaRatio;
        panorama.cameraPadding = FogRuntimeConfig.panorama.cameraPadding;
        // MainMap already renders the 54 background tiles. PanoramaMap's
        // editor graphics must stay disabled when MapWorld is an overlay.
        panoramaNode.active = false;
    }

    private configureRegions(mapWorld: cc.Node): void {
        const fogNode = mapWorld.getChildByName('Fog');
        const regionsNode = fogNode && fogNode.getChildByName('FogRegions');
        if (!regionsNode) {
            return;
        }

        regionsNode.setContentSize(MainMapBg.ContentWidth, this.getFogContentHeight());
        const regionNodes = regionsNode.children
            .filter(node => /^Region\d+$/.test(node.name))
            .sort((left, right) => this.regionIndex(left) - this.regionIndex(right));
        regionNodes.forEach(regionNode => {
            const regionId = `region-${this.regionIndex(regionNode)}`;
            const region = this.configureRegionNode(regionNode, regionId);
            const bleedDirection = this.getOuterEdgeCloudBleedDirection(regionId);
            if (bleedDirection) {
                region.cloudBleed =
                    regionId === 'region-11' || regionId === 'region-12'
                        ? MainMapBg.FogPaddingY
                        : FogRuntimeConfig.region.outerEdgeCloudBleed;
                region.cloudBleedDirection = bleedDirection;
            }
        });
        const miniRoot = fogNode.getChildByName('zhuchengqu');
        miniRoot?.children
            .filter(node => /^[1-9]\d*$/.test(node.name))
            .forEach(regionNode => {
                const region = this.configureRegionNode(regionNode, `mini-${regionNode.name}`);
                region.patternId = FogRuntimeConfig.miniRegionPatternIds[regionNode.name] || region.regionId;
            });
    }

    private configureRegionNode(regionNode: cc.Node, regionId: string): FogRegion {
        const region = regionNode.addComponent(FogRegion);
        region.editVertices = FogRuntimeConfig.region.editVertices;
        region.regionId = regionId;
        region.initiallyUnlocked = FogRuntimeConfig.region.initiallyUnlocked;
        region.edgeSoftness = FogRuntimeConfig.region.edgeSoftness;
        region.contourSize = FogRuntimeConfig.region.contourSize;
        region.gapSize = FogRuntimeConfig.region.gapSize;
        return region;
    }

    private cacheFogRegionPolygons(mapWorld: cc.Node): void {
        const fogNode = mapWorld.getChildByName('Fog');
        this.fogRegionPolygons = fogNode
            ? fogNode.getComponentsInChildren(FogRegion).map(region => {
                  const definition = region.toFogDefinition(fogNode);
                  return {
                      regionId: definition.id,
                      points: getBakedFogPoints(definition),
                  };
              })
            : [];
    }

    private regionIndex(node: cc.Node): number {
        const value = Number(node.name.substring('Region'.length));
        return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
    }

    private getFogContentHeight(): number {
        return MainMapBg.Height + MainMapBg.FogPaddingY * 2;
    }

    private getOuterEdgeCloudBleedDirection(regionId: string): cc.Vec2 | null {
        const directions: Record<string, cc.Vec2> = {
            'region-11': cc.v2(0, 1),
            'region-12': cc.v2(0, -1),
            'region-13': cc.v2(-1, 0),
            'region-14': cc.v2(1, 0),
        };
        return directions[regionId] || null;
    }

    private configureFog(mapWorld: cc.Node): void {
        const fogNode = mapWorld.getChildByName('Fog');
        if (!fogNode) {
            return;
        }

        // Extend cloud coverage vertically without resizing or repositioning the supplement strips.
        fogNode.setContentSize(MainMapBg.ContentWidth, this.getFogContentHeight());
        const fog = fogNode.addComponent(MapFog);
        Object.assign(fog, FogRuntimeConfig.mapFog);
        fog.initiallyOpenedRegionIds = this.initiallyOpenedRegionIds.slice();
        fog.initialBakePriorityRegionIds = [];
        const regionIds = this.getWarmupRegionIds(mapWorld);
        fog.deferredBakePaused = !this.warmupRequested;
        fog.incrementalBaking = true;
        fog.effectAsset = null as unknown as cc.EffectAsset;
        if (this.warmupRequested) fog.resumeDeferredBaking(regionIds);
        fogNode.active = true;
    }

    private getInitiallyOpenedRegionIds(maxAreaId: number, openedMiniAreaIds: number[]): string[] {
        // Region 1 is the authored default-open area, even if a startup response
        // temporarily reports an empty or not-yet-hydrated area value.
        const ids: string[] = ['region-1'];
        const lastAreaId = Math.max(0, Math.floor(Number(maxAreaId) || 0));
        for (let areaId = 2; areaId <= lastAreaId; areaId++) {
            ids.push(`region-${areaId}`);
        }
        openedMiniAreaIds.forEach(miniAreaId => {
            const id = Math.floor(Number(miniAreaId));
            if (id > 0 && id !== 99) ids.push(`mini-${id}`);
        });
        return ids;
    }

    private getPreloadRegionIds(mapWorld: cc.Node): string[] {
        return mapWorld
            .getComponentsInChildren(FogRegion)
            .map(region => region.regionId)
            .filter(id => id.indexOf('mini-') === 0 || id.indexOf('region-') === 0)
            .sort((left, right) => {
                const leftIsMini = left.indexOf('mini-') === 0;
                const rightIsMini = right.indexOf('mini-') === 0;
                if (leftIsMini !== rightIsMini) return leftIsMini ? -1 : 1;
                return Number(left.substring(left.indexOf('-') + 1)) - Number(right.substring(right.indexOf('-') + 1));
            });
    }

    private getWarmupRegionIds(mapWorld: cc.Node): string[] {
        const regionIds = this.getPreloadRegionIds(mapWorld);
        return this.warmupMiniOnly ? regionIds.filter(id => id.indexOf('mini-') === 0) : regionIds;
    }

    private destroyMapWorld(destroyWorldNode = true): void {
        this.clearMiniCloudProgressTracking();
        this.settleMapWorldGeometry(this.mapWorldGeometryVersion, null);
        this.pendingOperations.forEach(finish => finish(false));
        this.pendingOperations.clear();
        if (destroyWorldNode && this.mapWorld && cc.isValid(this.mapWorld, true)) {
            const fog = this.getMapFog();
            if (fog) fog.node.emit('fog-error', new Error('MapWorld replaced or destroyed'));
            this.mapWorld.destroy();
        }
        this.mapWorld = null as unknown as cc.Node;
        this.fogRegionPolygons = [];
    }

    protected onDestroy(): void {
        EventManager.getInstance().off(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.prepareSDKExit();
    }
}
