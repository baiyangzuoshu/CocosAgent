import { ResManager } from '../../FrameWork/manager/ResManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { ArtPath } from '../Config/ArtPath';
import {
    ServiceName,
    BundleName,
    LayerZIndex,
    MainMapDepth,
    MainPrefabPath,
    MapResidentConfig,
    ModelName,
} from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { TBRole } from '../Config/JsonTypes';
import type TaskDataModel from '../DataModel/TaskDataModel';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { IMapService } from '../Service/MapService';
import PlayerManager from '../Manager/PlayerManager';
import type { PathData } from '../Config/types';
import { type MapData } from '../Config/types';
import MapCloud from './MapCloud';
import MapBuild from './MapBuild';
import MainAsset from './MainAsset';

interface RoleArtPathConfig {
    path: string;
    clipLeftDowm: string;
    clipRightTop: string;
    clipSitDown: string;
}

interface PathGroup {
    id: number;
    cellMap: Map<string, PathData>;
    components: PathComponent[];
    componentByCell: Map<string, PathComponent>;
}

interface PathComponent {
    id: number;
    cells: PathData[];
    cellKeys: Set<string>;
    entrancePoints: PathData[];
}

interface PathSearchOptions {
    component: PathComponent;
    targetPoints?: PathData[];
}

interface PathSearchResult {
    allowedTargetKeys: Set<string>;
    distanceByKey: Map<string, number>;
    previousByKey: Map<string, string | null>;
}

interface ResidentRoute {
    destination: PathData;
    path: PathData[];
}

interface StartWalkingOptions {
    leaving: boolean;
    destination?: PathData;
    preferredDestination?: PathData;
}

interface PathBounds {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
}

interface SelectDestinationOptions {
    resident: Resident;
    group: PathGroup;
    component: PathComponent;
    minDistance: number;
    maxDistance: number;
    enforceQuadrantBalance: boolean;
}

interface DestinationCandidateOptions {
    resident: Resident;
    point: PathData;
}

interface SpawnResidentOptions {
    group: PathGroup;
    component: PathComponent;
    entrance: PathData;
    areaId: number;
    destination?: PathData;
    speciesId?: number;
}

interface ResidentSpawnCandidate {
    group: PathGroup;
    component: PathComponent;
    point: PathData;
    areaId: number;
    position: cc.Vec2;
    nearestDistanceSquared: number;
}

interface ViewBounds {
    left: number;
    right: number;
    bottom: number;
    top: number;
}

interface RoleAnimationOptions {
    resident: Resident;
    clipName: string;
    mirrored: boolean;
    isLeftDown: boolean;
}

interface BuildDepthIndexEntry {
    mapBuild: MapBuild;
    baseY: number;
    zIndex: number;
    siblingIndex: number;
}

interface ResidentDialogueLayout {
    width: number;
    height: number;
}

type ResidentState = 'SPAWNING' | 'WALKING' | 'LEAVING';

interface Resident {
    id: number;
    node: cc.Node;
    speciesId: number;
    pathId: number;
    componentId: number;
    spawnAreaId: number;
    state: ResidentState;
    speed: number;
    currentCell: PathData;
    destination: PathData | null;
    walkPath: PathData[];
    pathIndex: number;
    offscreenRemaining: number;
    leaveRequested: boolean;
    hasBeenVisible: boolean;
    pendingRouteRefresh: boolean;
    baseScaleX: number;
    currentClipName: string;
    currentMirrored: boolean;
    isTalking: boolean;
    dialogueRemaining: number;
    dialogueText: string;
    dialogueBubble: cc.Node | null;
}

export default class MapPath extends UIComponent {
    private static readonly ResidentDialogueStorageKeyPrefix = 'MainMapResidentDialogue';

    private rolePrefabs: Map<string, cc.Prefab> = new Map();
    private rolePrefabLoading: Map<string, Promise<cc.Prefab | null>> = new Map();
    private roleConfigs: Map<number, TBRole> = new Map();
    private dialoguePrefab: cc.Prefab | null = null;
    private dialoguePrefabLoading: Promise<cc.Prefab | null> | null = null;
    private pathGroups: Map<number, PathGroup> = new Map();
    private residents: Resident[] = [];
    private nextResidentId = 1;
    private residentDialoguePlayerRoleId = 0;
    private autoDialogueRemaining = 0;
    private parentLayer!: cc.Node;
    private mapCloud: MapCloud | null = null;
    private mapView: cc.Node | null = null;
    private mapContent: cc.Node | null = null;
    private started = false;
    private isDestroyed = false;
    private setupVersion = 0;
    private cameraStableTime = 0;
    private viewSeedPending = false;
    private populationCheckRemaining = 0;
    private initialResidentSeedRetryRemaining = 0;
    private cameraPosition = cc.v2(0, 0);
    private cameraScale = 1;
    private renderBounds: cc.Rect | null = null;
    private visibleDepthBuilds: MapBuild[] = [];
    private buildDepthIndex: BuildDepthIndexEntry[] = [];
    private buildDepthByBuild: Map<MapBuild, BuildDepthIndexEntry> = new Map();
    private movingDepthBuild: MapBuild | null = null;
    private entranceCooldowns: Map<string, number> = new Map();
    private lastSpawnEntranceKey = '';
    private initialResidentsSeeded = false;
    private initialResidentsSeedInProgress = false;
    private residentSeedWaitFailureVersion = -1;

    onLoad() {
        super.onLoad();
        this.isDestroyed = false;
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        const map = this.node.getChildByName('map');
        const view = map ? map.getChildByName('view') : null;
        this.mapView = view;
        this.mapContent = view ? view.getChildByName('content') : null;
        this.addUIEventListener(UIEventName.Map_BuildMoveStart, this.onBuildMoveStart, this);
    }

    public initData(parentLayer: cc.Node, mapData: MapData): void {
        this.parentLayer = parentLayer;
        this.mapCloud = this.node.getComponent(MapCloud);
        this.clearPaths();
        const version = ++this.setupVersion;
        this.resetCameraSnapshot();
        this.resetAutoDialogueDelay();
        this.setupPaths(mapData['paths'] || [], mapData['pathPoints'] || [], version);
        void this.ensureDialoguePrefab();
    }

    public updateRenderVisibility(renderBounds: cc.Rect, visibleBuilds: MapBuild[]): void {
        if (this.isDestroyed || ResManager.Instance?.isExiting) return;
        this.syncMovingDepthBuild();
        this.renderBounds = new cc.Rect(renderBounds.x, renderBounds.y, renderBounds.width, renderBounds.height);
        this.refreshBuildDepthIndex(visibleBuilds);
        this.residents.forEach(resident => {
            this.updateResidentRenderVisibility(resident);
        });
    }

    protected onDestroy(): void {
        this.prepareSDKExit();
        super.onDestroy();
    }

    private prepareSDKExit(): void {
        if (this.isDestroyed) return;
        this.isDestroyed = true;
        this.setupVersion++;
        this.started = false;
        this.clearPaths();
        this.releaseRoleAssets();
        this.releaseDialogueAsset();
    }

    public handleResidentTap(worldPosition: cc.Vec2): boolean {
        const resident = this.getResidentAtWorldPosition(worldPosition);
        return !!resident && this.beginResidentDialogue(resident);
    }

    private setupPaths(paths: PathData[], pathPoints: PathData[], version: number): void {
        this.buildPathGroups(paths, pathPoints);
        if (this.pathGroups.size === 0) {
            console.warn('[MapPath] resident generation skipped: no valid path groups');
            return;
        }

        this.loadRoleConfigs();
        if (version !== this.setupVersion || !this.parentLayer || !this.parentLayer.isValid) {
            return;
        }

        this.started = true;
    }

    private buildPathGroups(paths: PathData[], pathPoints: PathData[]): void {
        const groupedPaths: Map<number, PathData[]> = new Map();
        paths.forEach(point => {
            const pathId = Number(point.id);
            if (!Number.isFinite(pathId)) {
                return;
            }

            if (!groupedPaths.has(pathId)) {
                groupedPaths.set(pathId, []);
            }
            const groupedPath = groupedPaths.get(pathId);
            if (groupedPath) {
                groupedPath.push(point);
            }
        });

        groupedPaths.forEach((rawCells, pathId) => {
            const cells = this.dedupePathPoints(rawCells);
            const cellMap = this.createCellMap(cells);
            const entrancePoints = this.dedupePathPoints(
                pathPoints.filter(
                    point => Number(point.id) === pathId && cellMap.has(this.getPointKey(point.x, point.y)),
                ),
            );
            if (entrancePoints.length === 0) {
                return;
            }

            const componentByCell: Map<string, PathComponent> = new Map();
            const components = this.buildPathComponents(cellMap, entrancePoints, componentByCell);
            if (components.length === 0) {
                return;
            }

            this.pathGroups.set(pathId, {
                id: pathId,
                cellMap,
                components,
                componentByCell,
            });
        });
    }

    private loadRoleConfigs(): void {
        this.residentDialoguePlayerRoleId = PlayerManager.getInstance().role_id;
        for (let speciesId = 1; speciesId <= MapResidentConfig.SpeciesCount; speciesId++) {
            const roleConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbRoleData(speciesId);
            if (roleConfig) {
                this.roleConfigs.set(speciesId, roleConfig);
            }
        }
    }

    private async ensureRolePrefab(speciesId: number): Promise<cc.Prefab | null> {
        if (this.isDestroyed || !cc.isValid(this.node)) {
            return null;
        }

        const roleArtConfig = this.getRoleArtPathConfig(speciesId);
        if (!roleArtConfig) {
            return null;
        }

        const cachedPrefab = this.rolePrefabs.get(roleArtConfig.path);
        if (cachedPrefab) {
            return cachedPrefab;
        }

        const loadingPrefab = this.rolePrefabLoading.get(roleArtConfig.path);
        if (loadingPrefab) {
            return loadingPrefab;
        }

        const version = this.setupVersion;
        const loadPromise = (async (): Promise<cc.Prefab | null> => {
            let prefab: cc.Prefab | null = null;
            let loadThrew = false;
            try {
                prefab = (await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    roleArtConfig.path,
                    cc.Prefab,
                )) as cc.Prefab;
            } catch (error) {
                loadThrew = true;
                // 离开主界面后，旧的异步加载可能因页面/资源生命周期结束而失败；
                // 这不是角色资源本身的错误，且当前页面已经没有可处理该结果的节点。
                if (version === this.setupVersion && cc.isValid(this.node)) {
                    console.error(
                        `[MapPath] failed to load resident prefab: species=${speciesId}, path=${roleArtConfig.path}`,
                        error,
                    );
                }
            }

            if (version !== this.setupVersion || this.isDestroyed || !cc.isValid(this.node)) {
                return null;
            }

            if (!prefab) {
                if (!loadThrew) {
                    console.warn(
                        `[MapPath] resident prefab load returned empty: species=${speciesId}, path=${roleArtConfig.path}`,
                    );
                }
                return null;
            }

            const currentPrefab = this.rolePrefabs.get(roleArtConfig.path);
            if (currentPrefab) {
                return currentPrefab;
            }

            prefab.addRef();
            this.rolePrefabs.set(roleArtConfig.path, prefab);
            return prefab;
        })();

        this.rolePrefabLoading.set(roleArtConfig.path, loadPromise);
        try {
            return await loadPromise;
        } finally {
            if (!this.isDestroyed && this.rolePrefabLoading.get(roleArtConfig.path) === loadPromise) {
                this.rolePrefabLoading.delete(roleArtConfig.path);
            }
        }
    }

    private releaseRoleAssets(): void {
        this.rolePrefabs.forEach(prefab => {
            if (prefab && cc.isValid(prefab)) {
                prefab.decRef();
            }
        });
        this.rolePrefabs.clear();
        this.rolePrefabLoading.clear();
    }

    update(dt: number) {
        if (this.isDestroyed || ResManager.Instance?.isExiting) return;
        this.syncMovingDepthBuild();
        if (!this.started) {
            return;
        }

        this.updateCameraStableTime(dt);
        this.updateEntranceCooldowns(dt);
        this.residents.slice().forEach(resident => {
            if (!resident.node || !cc.isValid(resident.node)) {
                this.updateResident(resident, dt);
                return;
            }

            const previousX = resident.node.x;
            const previousY = resident.node.y;
            this.updateResident(resident, dt);
            if (cc.isValid(resident.node) && (resident.node.x !== previousX || resident.node.y !== previousY)) {
                this.updateResidentRenderVisibility(resident);
            }
        });

        if (!this.initialResidentsSeeded && this.renderBounds) {
            this.initialResidentSeedRetryRemaining = Math.max(0, this.initialResidentSeedRetryRemaining - dt);
            if (!this.initialResidentsSeedInProgress && this.initialResidentSeedRetryRemaining <= 0) {
                void this.seedInitialResidents(this.setupVersion);
            }
            return;
        }

        const stableDelay = this.viewSeedPending
            ? MapResidentConfig.ViewSeedDelay
            : MapResidentConfig.CameraStableDelay;
        if (!this.initialResidentsSeeded || this.cameraStableTime < stableDelay) {
            return;
        }

        if (this.cameraStableTime >= MapResidentConfig.CameraStableDelay) {
            this.updateAutoDialogue(dt);
        }
        this.populationCheckRemaining -= dt;
        if (this.populationCheckRemaining <= 0) {
            this.populationCheckRemaining = MapResidentConfig.PopulationCheckInterval;
            this.updatePopulation();
        }
    }

    private updateResident(resident: Resident, dt: number): void {
        if (!cc.isValid(resident.node)) {
            this.removeResident(resident);
            return;
        }

        if (resident.isTalking) {
            resident.dialogueRemaining -= dt;
            if (resident.dialogueRemaining <= 0) {
                this.finishResidentDialogue(resident);
            }
            return;
        }

        if (this.isResidentVisible(resident)) {
            resident.hasBeenVisible = true;
            resident.offscreenRemaining = 0;
        } else if (this.cameraStableTime >= MapResidentConfig.CameraStableDelay) {
            resident.offscreenRemaining += dt;
        }

        if (
            !resident.leaveRequested &&
            resident.state !== 'LEAVING' &&
            resident.offscreenRemaining >= MapResidentConfig.OffscreenRecycleDelay
        ) {
            this.requestLeave(resident);
            return;
        }

        if (!this.isCellAllowed(resident.currentCell)) {
            this.removeResident(resident);
            return;
        }

        if (resident.state !== 'WALKING' && resident.state !== 'LEAVING') {
            return;
        }

        const target = resident.walkPath[resident.pathIndex];
        if (!target) {
            this.removeResident(resident);
            return;
        }

        // 路线刷新时需要先沿原线段退回已记录的格子；即使该格刚被建筑覆盖，
        // 也要先完成回退，再由格子失效恢复逻辑寻找最近的可行道路。
        if (
            !resident.pendingRouteRefresh &&
            (!this.isCellAllowed(target) || !this.isResidentPathSegmentAllowed(resident, target))
        ) {
            this.repathOrRetargetResident(resident);
            return;
        }
        const targetPosition = ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(target.x, target.y);
        const dx = targetPosition.x - resident.node.x;
        const dy = targetPosition.y - resident.node.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const step = resident.speed * dt;

        if (distance <= 1 || step >= distance) {
            resident.node.setPosition(targetPosition);
            resident.currentCell = this.clonePathPoint(target);
            this.updateRoleZIndex(resident.node);
            resident.pathIndex++;
            if (resident.pendingRouteRefresh) {
                resident.pendingRouteRefresh = false;
                this.repathOrRetargetResident(resident);
                return;
            }
            if (resident.leaveRequested && resident.state !== 'LEAVING') {
                this.requestLeave(resident);
                return;
            }
            if (resident.pathIndex >= resident.walkPath.length) {
                this.removeResident(resident);
            } else {
                this.updateRoleFacing(
                    resident,
                    resident.walkPath[resident.pathIndex - 1],
                    resident.walkPath[resident.pathIndex],
                );
            }
            return;
        }

        const ratio = step / distance;
        resident.node.setPosition(resident.node.x + dx * ratio, resident.node.y + dy * ratio);
        this.updateRoleZIndex(resident.node);
    }

    private isResidentAtCurrentCell(resident: Resident): boolean {
        const currentPosition = ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(
            resident.currentCell.x,
            resident.currentCell.y,
        );
        return Math.abs(resident.node.x - currentPosition.x) <= 1 && Math.abs(resident.node.y - currentPosition.y) <= 1;
    }

    private returnToCurrentCellBeforeRouteRefresh(resident: Resident): boolean {
        if (this.isResidentAtCurrentCell(resident)) {
            return false;
        }

        const interruptedTarget = resident.walkPath[resident.pathIndex];
        resident.walkPath = [this.clonePathPoint(resident.currentCell)];
        resident.pathIndex = 0;
        resident.pendingRouteRefresh = true;
        if (interruptedTarget) {
            this.updateRoleFacing(resident, interruptedTarget, resident.currentCell);
        }
        return true;
    }

    private repathOrRetargetResident(resident: Resident): void {
        if (this.returnToCurrentCellBeforeRouteRefresh(resident)) {
            return;
        }
        const preferredDestination = resident.leaveRequested ? undefined : resident.destination || undefined;
        if (!this.startWalking(resident, { leaving: resident.leaveRequested, preferredDestination })) {
            this.removeResident(resident);
        }
    }

    private startWalking(resident: Resident, options: StartWalkingOptions): boolean {
        const group = this.pathGroups.get(resident.pathId);
        if (!group) {
            return false;
        }

        const component = this.getResidentComponent(resident, group);
        if (!component) {
            return false;
        }

        const targetPoints = options.destination
            ? [options.destination]
            : options.preferredDestination
              ? component.entrancePoints.concat(options.preferredDestination)
              : undefined;
        const search = this.findReachablePaths(group, resident.currentCell, { component, targetPoints });
        if (!search) {
            return false;
        }

        let route: ResidentRoute | null = null;
        if (options.destination) {
            route = this.getResidentRoute(group, search, options.destination);
        } else {
            if (options.preferredDestination) {
                route = this.getResidentRoute(group, search, options.preferredDestination);
            }
            if (!route) {
                route = options.leaving
                    ? this.chooseLeaveEntrance(resident, group, search)
                    : this.chooseDestination(resident, group, search);
            }
        }
        if (!route || route.path.length < 2) {
            return false;
        }

        const walkPath = route.path;
        resident.destination = this.clonePathPoint(route.destination);
        resident.walkPath = walkPath;
        resident.pathIndex = 1;
        resident.state = options.leaving ? 'LEAVING' : 'WALKING';
        resident.leaveRequested = options.leaving;
        resident.pendingRouteRefresh = false;
        if (options.leaving) {
            resident.offscreenRemaining = 0;
        }

        this.updateRoleFacing(resident, walkPath[0], walkPath[1]);
        return true;
    }

    private requestLeave(resident: Resident): void {
        resident.leaveRequested = true;
        if (resident.state === 'LEAVING') {
            return;
        }

        const group = this.pathGroups.get(resident.pathId);
        const component = group ? this.getResidentComponent(resident, group) : null;
        const currentKey = this.getPointKey(resident.currentCell.x, resident.currentCell.y);
        const isAtCurrentCell = this.isResidentAtCurrentCell(resident);
        if (
            component &&
            !this.isResidentVisible(resident) &&
            isAtCurrentCell &&
            component.entrancePoints.some(point => this.getPointKey(point.x, point.y) === currentKey)
        ) {
            this.removeResident(resident);
            return;
        }
        if (!isAtCurrentCell) {
            return;
        }

        if (!this.startWalking(resident, { leaving: true })) {
            this.removeResident(resident);
        }
    }

    private chooseDestination(resident: Resident, group: PathGroup, search: PathSearchResult): ResidentRoute | null {
        const component = this.getResidentComponent(resident, group);
        if (!component) {
            return null;
        }

        const isLongDistance = Math.random() < MapResidentConfig.LongDistanceProbability;
        const preferredMin = isLongDistance ? MapResidentConfig.LongDistanceMin : MapResidentConfig.NormalDistanceMin;
        const preferredMax = isLongDistance ? MapResidentConfig.LongDistanceMax : MapResidentConfig.NormalDistanceMax;
        return (
            this.selectDestination(
                {
                    resident,
                    group,
                    component,
                    minDistance: preferredMin,
                    maxDistance: preferredMax,
                    enforceQuadrantBalance: true,
                },
                search,
            ) ||
            this.selectDestination(
                {
                    resident,
                    group,
                    component,
                    minDistance: preferredMin,
                    maxDistance: preferredMax,
                    enforceQuadrantBalance: true,
                },
                search,
            ) ||
            this.selectDestination(
                {
                    resident,
                    group,
                    component,
                    minDistance: MapResidentConfig.FallbackDistanceMin,
                    maxDistance: MapResidentConfig.LongDistanceMax,
                    enforceQuadrantBalance: true,
                },
                search,
            ) ||
            this.selectDestination(
                {
                    resident,
                    group,
                    component,
                    minDistance: 1,
                    maxDistance: Number.MAX_SAFE_INTEGER,
                    enforceQuadrantBalance: false,
                },
                search,
            )
        );
    }

    private selectDestination(options: SelectDestinationOptions, search: PathSearchResult): ResidentRoute | null {
        const { resident, group, component, minDistance, maxDistance, enforceQuadrantBalance } = options;
        let best: { point: PathData; score: number } | null = null;
        const candidateIndexes = component.entrancePoints.map((_point, index) => index);
        for (let index = candidateIndexes.length - 1; index > 0; index--) {
            const randomIndex = Math.floor(Math.random() * (index + 1));
            const temp = candidateIndexes[index];
            candidateIndexes[index] = candidateIndexes[randomIndex];
            candidateIndexes[randomIndex] = temp;
        }

        const candidateCount = Math.min(MapResidentConfig.DestinationRetryLimit, candidateIndexes.length);
        for (let attempt = 0; attempt < candidateCount; attempt++) {
            const point = component.entrancePoints[candidateIndexes[attempt]];
            if (
                !point ||
                !search.allowedTargetKeys.has(this.getPointKey(point.x, point.y)) ||
                !this.isDestinationCandidate({ resident, point })
            ) {
                continue;
            }
            if (enforceQuadrantBalance && this.isTargetQuadrantOverloaded(resident, point)) {
                continue;
            }

            const distance = search.distanceByKey.get(this.getPointKey(point.x, point.y));
            if (distance === undefined || distance < minDistance || distance > maxDistance) {
                continue;
            }

            const score = this.scoreDestination(resident, point);
            if (!best || score > best.score || (score === best.score && Math.random() > 0.5)) {
                best = { point, score };
            }
        }
        return best ? this.getResidentRoute(group, search, best.point) : null;
    }

    private chooseLeaveEntrance(resident: Resident, group: PathGroup, search: PathSearchResult): ResidentRoute | null {
        const component = this.getResidentComponent(resident, group);
        if (!component) {
            return null;
        }

        const candidates: { point: PathData; distance: number; nearbyCount: number }[] = [];
        component.entrancePoints.forEach(point => {
            const key = this.getPointKey(point.x, point.y);
            const distance = search.distanceByKey.get(key);
            if (
                !search.allowedTargetKeys.has(key) ||
                distance === undefined ||
                distance < 1 ||
                this.isPointVisible(point)
            ) {
                return;
            }

            candidates.push({
                point,
                distance,
                nearbyCount: this.countNearbyResidents(point, resident),
            });
        });

        candidates.sort((a, b) => a.distance - b.distance || a.nearbyCount - b.nearbyCount);
        return candidates.length > 0 ? this.getResidentRoute(group, search, candidates[0].point) : null;
    }

    private isDestinationCandidate(options: DestinationCandidateOptions): boolean {
        const { resident, point } = options;
        const key = this.getPointKey(point.x, point.y);
        if (key === this.getPointKey(resident.currentCell.x, resident.currentCell.y)) {
            return false;
        }
        return true;
    }

    private scoreDestination(resident: Resident, point: PathData): number {
        let score = Math.random() * 100;

        const quadrantCounts = this.getVisibleQuadrantCounts(resident);
        const targetQuadrant = this.getPointQuadrant(point);
        const minQuadrantCount = Math.min(...quadrantCounts);
        if (targetQuadrant >= 0 && quadrantCounts[targetQuadrant] === minQuadrantCount) {
            score += 40;
        }
        return score;
    }

    private countNearbyResidents(point: PathData, ignoredResident: Resident | null = null): number {
        return this.residents.filter(resident => {
            if (resident === ignoredResident) {
                return false;
            }
            const cell = resident.currentCell;
            return (
                Math.abs(cell.x - point.x) <= MapResidentConfig.DestinationCheckRadius &&
                Math.abs(cell.y - point.y) <= MapResidentConfig.DestinationCheckRadius
            );
        }).length;
    }

    private updatePopulation(): void {
        const areaIds = new Set<number>();
        this.pathGroups.forEach(group => {
            const fallbackPoint = group.components[0] && group.components[0].entrancePoints[0];
            if (fallbackPoint) {
                areaIds.add(this.getPathGroupAreaId(group, fallbackPoint));
            }
        });

        for (const areaId of Array.from(areaIds)) {
            const limit = this.getAreaResidentLimit(areaId);
            const visibleResidents = this.getAreaVisibleResidents(areaId);
            if (limit > 0 && visibleResidents.length > limit) {
                const resident = this.getFarthestVisibleResident(visibleResidents);
                if (resident) {
                    this.requestLeave(resident);
                }
                return;
            }
        }

        const pendingEntries = this.getPendingVisibleEntries();
        const remaining =
            MapResidentConfig.InitialResidentCountMin - this.getVisibleResidentCount() - pendingEntries.length;
        if (remaining <= 0) {
            this.viewSeedPending = false;
            return;
        }
        if (this.viewSeedPending) {
            // 镜头稳定不代表揭云已完成；道路未开放时，下一轮仍需按当前视野分散补人。
            this.viewSeedPending = this.spawnVisibleResidents(remaining, pendingEntries) < remaining;
            return;
        }
        if (pendingEntries.length > 0) {
            this.spawnVisibleResidents(1, pendingEntries);
            return;
        }
        const needsVisibleResidents = true;

        const entranceCandidates: {
            group: PathGroup;
            component: PathComponent;
            point: PathData;
            destination: PathData | undefined;
            areaId: number;
            effectiveCount: number;
            componentCount: number;
            areaQuadrant: number;
            areaQuadrantCount: number;
            entranceKey: string;
        }[] = [];
        const areaQuadrantCounts: Map<number, number[]> = new Map();
        const areaBounds: Map<number, PathBounds | null> = new Map();
        const visibleDestinationsByComponent = new Map<PathComponent, Map<string, PathData>>();
        this.pathGroups.forEach(group => {
            group.components.forEach(component => {
                component.entrancePoints.forEach(point => {
                    const areaId = this.getPathGroupAreaId(group, point);
                    const limit = this.getAreaResidentLimit(areaId);
                    const effectiveCount =
                        this.getAreaVisibleResidents(areaId).length + this.getAreaPendingResidentCount(areaId);
                    if (
                        !this.isPathGroupAllowed(group, point) ||
                        !this.isCellAllowed(point) ||
                        limit <= 0 ||
                        effectiveCount >= limit ||
                        this.isPointVisible(point) ||
                        this.isEntranceCoolingDown(group, component, point)
                    ) {
                        return;
                    }
                    let visibleDestination: PathData | null = null;
                    if (needsVisibleResidents) {
                        let destinationByCellKey = visibleDestinationsByComponent.get(component);
                        if (!destinationByCellKey) {
                            destinationByCellKey = this.getNearestVisibleEntranceByCell(group, component);
                            visibleDestinationsByComponent.set(component, destinationByCellKey);
                        }
                        visibleDestination = destinationByCellKey.get(this.getPointKey(point.x, point.y)) || null;
                    }
                    if (needsVisibleResidents && !visibleDestination) {
                        return;
                    }
                    if (!areaBounds.has(areaId)) {
                        areaBounds.set(areaId, this.getAreaPathBounds(areaId));
                    }
                    if (!areaQuadrantCounts.has(areaId)) {
                        areaQuadrantCounts.set(
                            areaId,
                            this.getAreaResidentQuadrantCounts(areaId, areaBounds.get(areaId) ?? null),
                        );
                    }
                    const bounds = areaBounds.get(areaId);
                    const areaQuadrant = this.getPathQuadrant(point, bounds ?? null);
                    const quadrantCounts = areaQuadrantCounts.get(areaId);
                    if (!quadrantCounts) {
                        return;
                    }
                    entranceCandidates.push({
                        group,
                        component,
                        point,
                        destination: visibleDestination || undefined,
                        areaId,
                        effectiveCount,
                        componentCount: this.getComponentEffectiveResidentCount(group, component),
                        areaQuadrant,
                        areaQuadrantCount:
                            areaQuadrant >= 0
                                ? (quadrantCounts?.[areaQuadrant] ?? Number.MAX_SAFE_INTEGER)
                                : Number.MAX_SAFE_INTEGER,
                        entranceKey: this.getEntranceKey(group, component, point),
                    });
                });
            });
        });

        if (entranceCandidates.length === 0) {
            if (needsVisibleResidents) {
                this.spawnVisibleResidents(1, pendingEntries);
            }
            return;
        }

        entranceCandidates.sort((a, b) => {
            if (a.effectiveCount !== b.effectiveCount) {
                return a.effectiveCount - b.effectiveCount;
            }
            if (a.areaQuadrantCount !== b.areaQuadrantCount) {
                return a.areaQuadrantCount - b.areaQuadrantCount;
            }
            if (a.componentCount !== b.componentCount) {
                return a.componentCount - b.componentCount;
            }
            const aRepeated = a.entranceKey === this.lastSpawnEntranceKey ? 1 : 0;
            const bRepeated = b.entranceKey === this.lastSpawnEntranceKey ? 1 : 0;
            if (aRepeated !== bRepeated) {
                return aRepeated - bRepeated;
            }
            return this.countNearbyResidents(a.point) - this.countNearbyResidents(b.point);
        });

        for (const candidate of entranceCandidates) {
            const spawned = this.spawnResident({
                group: candidate.group,
                component: candidate.component,
                entrance: candidate.point,
                areaId: candidate.areaId,
                destination: candidate.destination,
            });
            if (!spawned) {
                if (this.rolePrefabLoading.size > 0) {
                    return;
                }
                continue;
            }
            this.entranceCooldowns.set(candidate.entranceKey, MapResidentConfig.EntranceSpawnCooldown);
            this.lastSpawnEntranceKey = candidate.entranceKey;
            return;
        }

        if (needsVisibleResidents) {
            this.spawnVisibleResidents(1, pendingEntries);
        }
    }

    private getVisibleResidentCount(): number {
        return this.residents.filter(
            resident => resident.state !== 'LEAVING' && !resident.leaveRequested && this.isResidentVisible(resident),
        ).length;
    }

    private getPendingVisibleEntries(): PathData[] {
        const entries: PathData[] = [];
        for (const resident of this.residents) {
            if (
                resident.state !== 'LEAVING' &&
                !resident.leaveRequested &&
                !resident.hasBeenVisible &&
                !this.isResidentVisible(resident) &&
                resident.destination &&
                this.isPointVisible(resident.destination)
            ) {
                entries.push(resident.destination);
            }
        }
        return entries;
    }

    private getNearestVisibleEntranceByCell(group: PathGroup, component: PathComponent): Map<string, PathData> {
        const destinationByCellKey = new Map<string, PathData>();
        const distanceByKey = new Map<string, number>();
        const queue: string[] = [];
        const cellAllowedByKey = new Map<string, boolean>();
        const isCellAllowed = (point: PathData): boolean => {
            const key = this.getPointKey(point.x, point.y);
            if (!cellAllowedByKey.has(key)) {
                cellAllowedByKey.set(key, this.isCellAllowed(point));
            }
            return cellAllowedByKey.get(key) === true;
        };

        // Seed in entrance order so equal-distance destinations keep the existing selection order.
        for (const point of component.entrancePoints) {
            const key = this.getPointKey(point.x, point.y);
            if (
                group.componentByCell.get(key)?.id !== component.id ||
                !isCellAllowed(point) ||
                !this.isPointVisible(point)
            ) {
                continue;
            }
            if (!distanceByKey.has(key)) {
                distanceByKey.set(key, 0);
                destinationByCellKey.set(key, point);
                queue.push(key);
            }
        }
        if (queue.length === 0) {
            return destinationByCellKey;
        }

        const segmentAllowedByKey = new Map<string, boolean>();
        let queueIndex = 0;
        while (queueIndex < queue.length) {
            const currentKey = queue[queueIndex++];
            const current = group.cellMap.get(currentKey);
            if (!current) {
                continue;
            }
            const currentDistance = distanceByKey.get(currentKey) || 0;
            const destination = destinationByCellKey.get(currentKey);
            if (!destination) {
                continue;
            }

            const neighborKeys = this.getNeighborKeys(current, group.cellMap);
            for (let index = 0; index < neighborKeys.length; index++) {
                const neighborKey = neighborKeys[index];
                if (distanceByKey.has(neighborKey)) {
                    continue;
                }
                const neighbor = group.cellMap.get(neighborKey);
                if (!neighbor || !component.cellKeys.has(neighborKey) || !isCellAllowed(neighbor)) {
                    continue;
                }

                const segmentKey =
                    currentKey < neighborKey ? `${currentKey}|${neighborKey}` : `${neighborKey}|${currentKey}`;
                let isSegmentAllowed = segmentAllowedByKey.get(segmentKey);
                if (isSegmentAllowed === undefined) {
                    isSegmentAllowed = this.isPathSegmentUncovered(current, neighbor);
                    segmentAllowedByKey.set(segmentKey, isSegmentAllowed);
                }
                if (!isSegmentAllowed) {
                    continue;
                }

                distanceByKey.set(neighborKey, currentDistance + 1);
                destinationByCellKey.set(neighborKey, destination);
                queue.push(neighborKey);
            }
        }

        return destinationByCellKey;
    }

    private spawnVisibleResidents(
        targetCount: number,
        pendingEntries: PathData[],
        preparedSpeciesIds?: number[],
    ): number {
        let candidates = this.getVisibleResidentCandidates();
        if (candidates.length === 0) return 0;
        const occupiedAreas = new Set<number>();
        const reservePosition = (position: cc.Vec2, areaId: number): void => {
            occupiedAreas.add(areaId);
            for (const candidate of candidates) {
                const dx = candidate.position.x - position.x;
                const dy = candidate.position.y - position.y;
                candidate.nearestDistanceSquared = Math.min(candidate.nearestDistanceSquared, dx * dx + dy * dy);
            }
        };
        for (const resident of this.residents) {
            if (this.isResidentVisible(resident)) {
                reservePosition(resident.node.getPosition(), resident.spawnAreaId);
            }
        }
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        for (const entry of pendingEntries) {
            reservePosition(mapService.getGridPosition(entry.x, entry.y), entry.id);
        }

        let spawned = 0;
        while (spawned < targetCount && candidates.length > 0) {
            const candidate = this.takeSpreadCandidate(candidates, occupiedAreas);
            if (!candidate) break;
            const { group, component, point, areaId } = candidate;
            const count = this.getAreaVisibleResidents(areaId).length + this.getAreaPendingResidentCount(areaId);
            if (count >= this.getAreaResidentLimit(areaId)) {
                candidates = candidates.filter(other => other.areaId !== areaId);
                continue;
            }
            const speciesId = preparedSpeciesIds
                ? preparedSpeciesIds[spawned % preparedSpeciesIds.length]
                : this.chooseSpeciesId(this.viewSeedPending);
            if (!speciesId) break;
            if (!this.spawnResident({ group, component, entrance: point, areaId, speciesId })) {
                const art = this.getRoleArtPathConfig(speciesId);
                if (!art || this.rolePrefabLoading.has(art.path)) break;
                continue;
            }
            reservePosition(candidate.position, areaId);
            spawned++;
        }
        return spawned;
    }

    private spawnResident(options: SpawnResidentOptions): boolean {
        const { group, component, entrance, areaId, speciesId: requestedSpeciesId } = options;
        const speciesId = requestedSpeciesId ?? this.chooseSpeciesId();
        const roleArtConfig = this.getRoleArtPathConfig(speciesId);
        const rolePrefab = roleArtConfig ? this.rolePrefabs.get(roleArtConfig.path) : null;
        if (!roleArtConfig || !rolePrefab) {
            if (speciesId > 0) {
                void this.ensureRolePrefab(speciesId);
            }
            return false;
        }
        const roleConfig = this.roleConfigs.get(speciesId);
        if (!roleConfig || roleConfig.speed.length === 0) {
            return false;
        }

        const roleNode = cc.instantiate(rolePrefab);
        roleNode.parent = this.parentLayer;
        roleNode.name = `resident_${this.nextResidentId}`;
        roleNode.setAnchorPoint(0.5, 0);
        roleNode.setPosition(ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(entrance.x, entrance.y));
        const baseScaleX = Math.abs(roleNode.scaleX) || 1;

        const resident: Resident = {
            id: this.nextResidentId++,
            node: roleNode,
            speciesId,
            pathId: group.id,
            componentId: component.id,
            spawnAreaId: areaId,
            state: 'SPAWNING',
            speed: this.getRandomRoleSpeed(roleConfig),
            currentCell: this.clonePathPoint(entrance),
            destination: null,
            walkPath: [],
            pathIndex: 0,
            offscreenRemaining: 0,
            leaveRequested: false,
            hasBeenVisible: false,
            pendingRouteRefresh: false,
            baseScaleX,
            currentClipName: '',
            currentMirrored: false,
            isTalking: false,
            dialogueRemaining: 0,
            dialogueText: '',
            dialogueBubble: null,
        };
        // 同一批次的下一次选点早于 updateResident，屏内出生不能同时占用待入场名额。
        resident.hasBeenVisible = this.isResidentVisible(resident);
        this.residents.push(resident);

        if (!this.startWalking(resident, { leaving: false, destination: options.destination })) {
            this.removeResident(resident);
            return false;
        }

        this.updateRoleZIndex(roleNode);
        this.updateResidentRenderVisibility(resident);
        return true;
    }

    private updateResidentRenderVisibility(resident: Resident): void {
        if (!this.renderBounds || !resident.node || !cc.isValid(resident.node)) {
            return;
        }

        const bounds = this.getResidentWorldBounds(resident);
        resident.node.active =
            bounds.x <= this.renderBounds.x + this.renderBounds.width &&
            bounds.x + bounds.width >= this.renderBounds.x &&
            bounds.y <= this.renderBounds.y + this.renderBounds.height &&
            bounds.y + bounds.height >= this.renderBounds.y;
        if (resident.dialogueBubble && cc.isValid(resident.dialogueBubble)) {
            resident.dialogueBubble.active = resident.node.active;
        }
    }

    private getResidentWorldBounds(resident: Resident): cc.Rect {
        const bounds = resident.node.getBoundingBoxToWorld();
        if (resident.dialogueBubble && cc.isValid(resident.dialogueBubble)) {
            bounds.union(bounds, resident.dialogueBubble.getBoundingBoxToWorld());
        }
        return bounds;
    }

    private getResidentAtWorldPosition(worldPosition: cc.Vec2): Resident | null {
        return (
            this.residents
                .filter(resident => {
                    if (!resident.node || !cc.isValid(resident.node) || !resident.node.activeInHierarchy) {
                        return false;
                    }
                    return this.getResidentWorldBounds(resident).contains(worldPosition);
                })
                .sort((left, right) => {
                    if (left.node.zIndex !== right.node.zIndex) {
                        return right.node.zIndex - left.node.zIndex;
                    }
                    return right.node.getSiblingIndex() - left.node.getSiblingIndex();
                })[0] || null
        );
    }

    private resetAutoDialogueDelay(): void {
        this.autoDialogueRemaining = this.randomBetween(
            MapResidentConfig.AutoDialogueIntervalMin,
            MapResidentConfig.AutoDialogueIntervalMax,
        );
    }

    private updateAutoDialogue(dt: number): void {
        if (this.residents.length === 0 || this.residents.some(resident => resident.isTalking)) return;
        this.autoDialogueRemaining -= dt;
        if (this.autoDialogueRemaining > 0) return;

        if (!this.dialoguePrefab) {
            void this.ensureDialoguePrefab();
            this.resetAutoDialogueDelay();
            return;
        }
        const walkers = this.residents.filter(
            resident =>
                resident.state === 'WALKING' &&
                resident.pathIndex > 1 &&
                !resident.pendingRouteRefresh &&
                !resident.leaveRequested &&
                resident.node.activeInHierarchy &&
                this.isResidentVisible(resident) &&
                this.roleConfigs.get(resident.speciesId)?.roletext.some(line => line.desc.trim()),
        );
        if (walkers.length === 0) {
            this.autoDialogueRemaining = MapResidentConfig.PopulationCheckInterval;
            return;
        }
        const speaker = walkers[Math.floor(Math.random() * walkers.length)];
        this.beginResidentDialogue(speaker, 'auto');
    }

    private beginResidentDialogue(resident: Resident, source: 'tap' | 'auto' = 'tap'): boolean {
        const roleConfig = this.roleConfigs.get(resident.speciesId);
        const lines = roleConfig ? roleConfig.roletext.filter(item => item.desc.trim()) : [];
        if (!cc.isValid(resident.node) || lines.length === 0) {
            return false;
        }

        if (!resident.isTalking) {
            resident.isTalking = true;
            const animation = resident.node.getComponent(cc.Animation);
            const roleArtConfig = this.getRoleArtPathConfig(resident.speciesId);
            if (animation && roleArtConfig) {
                const frontNode = this.findRoleDirectionNode(resident.node, 'zm');
                const backNode = this.findRoleDirectionNode(resident.node, 'bm');
                if (frontNode) {
                    frontNode.opacity = 255;
                }
                if (backNode) {
                    backNode.opacity = 0;
                }
                resident.currentClipName = roleArtConfig.clipSitDown;
                animation.play(roleArtConfig.clipSitDown);
            }
        }
        this.bringResidentToDialogueFront(resident);
        resident.dialogueRemaining = MapResidentConfig.DialogueDuration;
        this.resetAutoDialogueDelay();
        const lineIndex =
            source === 'auto'
                ? Math.floor(Math.random() * lines.length)
                : this.getAndAdvanceResidentDialogueIndex(resident.speciesId, lines.length);
        resident.dialogueText = lines[lineIndex].desc;
        void this.showResidentDialogue(resident);
        return true;
    }

    private getAndAdvanceResidentDialogueIndex(speciesId: number, lineCount: number): number {
        if (lineCount <= 0) {
            return 0;
        }

        const storageKey = this.getResidentDialogueStorageKey(speciesId);
        if (!storageKey) {
            return 0;
        }

        const rawIndex = localStorage.getItem(storageKey);
        const savedIndex = rawIndex === null ? 0 : Number(rawIndex);
        const lineIndex = Number.isInteger(savedIndex) && savedIndex >= 0 ? savedIndex % lineCount : 0;
        const nextIndex = (lineIndex + 1) % lineCount;
        localStorage.setItem(storageKey, nextIndex.toString());
        return lineIndex;
    }

    private getResidentDialogueStorageKey(speciesId: number): string | null {
        if (
            !Number.isFinite(this.residentDialoguePlayerRoleId) ||
            this.residentDialoguePlayerRoleId <= 0 ||
            speciesId <= 0
        ) {
            return null;
        }
        return `${MapPath.ResidentDialogueStorageKeyPrefix}_${this.residentDialoguePlayerRoleId}_${speciesId}`;
    }

    private async showResidentDialogue(resident: Resident): Promise<void> {
        const prefab = await this.ensureDialoguePrefab();
        if (
            this.isDestroyed ||
            ResManager.Instance?.isExiting ||
            !prefab ||
            !resident.isTalking ||
            !cc.isValid(resident.node, true)
        ) {
            return;
        }

        const mapRoot = this.parentLayer.parent;
        if (!mapRoot || !cc.isValid(mapRoot, true)) return;

        if (!resident.dialogueBubble || !cc.isValid(resident.dialogueBubble)) {
            resident.dialogueBubble = cc.instantiate(prefab);
            resident.dialogueBubble.name = 'resident_dialogue';
            resident.dialogueBubble.parent = mapRoot;
            resident.dialogueBubble.zIndex = LayerZIndex.ResidentDialogue;
        }
        // 对话期间居民停步。气泡与建筑、云雾共用地图根节点，拖动和缩放会一起生效。
        const worldPosition = this.parentLayer.convertToWorldSpaceAR(resident.node.getPosition());
        resident.dialogueBubble.setPosition(mapRoot.convertToNodeSpaceAR(worldPosition));
        resident.dialogueBubble.setScale(resident.node.scaleX, resident.node.scaleY);
        resident.dialogueBubble.active = resident.node.active;
        resident.dialogueBubble.setSiblingIndex(-1);

        const textNode = resident.dialogueBubble.getChildByName('text');
        const label = textNode
            ? ((textNode.getComponent(cc.Label) || textNode.getComponent('cc.LabelSDF')) as cc.Label | null)
            : null;
        const bubbleBackground = resident.dialogueBubble.getChildByName('jn_pic_qp01');
        if (label && textNode && bubbleBackground) {
            const layout = this.getResidentDialogueLayout(resident.dialogueText, label);
            const bubbleSprite = bubbleBackground.getComponent(cc.Sprite);
            const originalSize =
                bubbleSprite && bubbleSprite.spriteFrame
                    ? bubbleSprite.spriteFrame.getOriginalSize()
                    : bubbleBackground.getContentSize();
            // 气泡背景沿用 prefab 朝向；角色水平镜像时只反向镜像文字，保证文字正向。
            textNode.scaleX = resident.node.scaleX < 0 ? -1 : 1;
            label.enableWrapText = true;
            textNode.width = layout.width;
            textNode.height = layout.height;
            label.string = resident.dialogueText;
            bubbleBackground.setContentSize(
                Math.max(originalSize.width, layout.width + 24),
                Math.max(originalSize.height, layout.height + 32),
            );
        }
    }

    private getResidentDialogueLayout(text: string, label: cc.Label): ResidentDialogueLayout {
        const fontSize = label.fontSize || 20;
        const lineHeight = label.lineHeight || fontSize;
        const maxTextWidth = 280;
        const widths: number[] = [];
        let currentWidth = 0;

        Array.from(text).forEach(character => {
            if (character === '\n') {
                widths.push(currentWidth);
                currentWidth = 0;
                return;
            }

            const isNarrowCharacter = character.charCodeAt(0) <= 0xff;
            const characterWidth = fontSize * (isNarrowCharacter ? 0.55 : 1);
            if (currentWidth > 0 && currentWidth + characterWidth > maxTextWidth) {
                widths.push(currentWidth);
                currentWidth = 0;
            }
            currentWidth += characterWidth;
        });
        widths.push(currentWidth);

        return {
            width: Math.max(180, Math.min(maxTextWidth, Math.ceil(Math.max(...widths)))),
            height: Math.max(1, widths.length) * lineHeight,
        };
    }

    private async ensureDialoguePrefab(): Promise<cc.Prefab | null> {
        if (this.isDestroyed || ResManager.Instance?.isExiting) return null;
        if (this.dialoguePrefab) {
            return this.dialoguePrefab;
        }
        if (this.dialoguePrefabLoading) {
            return this.dialoguePrefabLoading;
        }

        const version = this.setupVersion;
        const loading = (async (): Promise<cc.Prefab | null> => {
            let prefab: cc.Prefab | null = null;
            try {
                const mainAsset = this.node.getComponent(MainAsset);
                prefab = mainAsset
                    ? await mainAsset.getPrefab(MainPrefabPath.MainRoleDialogue)
                    : ((await ResManager.Instance.IE_GetAsset(
                          BundleName.BundleMain,
                          MainPrefabPath.MainRoleDialogue,
                          cc.Prefab,
                      )) as cc.Prefab);
            } catch (error) {
                if (version === this.setupVersion && !this.isDestroyed && cc.isValid(this.node)) {
                    console.error('[MapPath] failed to load resident dialogue prefab', error);
                }
            }

            if (!prefab || version !== this.setupVersion || this.isDestroyed || !cc.isValid(this.node)) {
                return null;
            }
            prefab.addRef();
            this.dialoguePrefab = prefab;
            return prefab;
        })();
        this.dialoguePrefabLoading = loading;
        try {
            return await loading;
        } finally {
            if (this.dialoguePrefabLoading === loading) {
                this.dialoguePrefabLoading = null;
            }
        }
    }

    private finishResidentDialogue(resident: Resident, resumeWalking = true): void {
        const wasTalking = resident.isTalking;
        resident.isTalking = false;
        resident.dialogueRemaining = 0;
        if (resident.dialogueBubble && cc.isValid(resident.dialogueBubble)) {
            resident.dialogueBubble.destroy();
        }
        resident.dialogueBubble = null;
        if (wasTalking && resumeWalking && cc.isValid(resident.node, true)) {
            const nextCell = resident.walkPath[resident.pathIndex];
            if (nextCell) {
                this.updateRoleFacing(resident, resident.currentCell, nextCell);
            } else {
                resident.node.getComponent(cc.Animation)?.resume();
            }
            this.updateRoleZIndex(resident.node);
        }
    }

    private bringResidentToDialogueFront(resident: Resident): void {
        if (!this.parentLayer || !this.parentLayer.isValid || !cc.isValid(resident.node)) {
            return;
        }

        const maxSiblingZIndex = this.parentLayer.children.reduce((maxZIndex, child) => {
            return child === resident.node ? maxZIndex : Math.max(maxZIndex, child.zIndex);
        }, Number.MIN_SAFE_INTEGER);
        resident.node.zIndex = Math.max(resident.node.zIndex, maxSiblingZIndex + 1);
    }

    private releaseDialogueAsset(): void {
        if (this.dialoguePrefab && cc.isValid(this.dialoguePrefab)) {
            this.dialoguePrefab.decRef();
        }
        this.dialoguePrefab = null;
        this.dialoguePrefabLoading = null;
    }

    private async seedInitialResidents(version: number): Promise<void> {
        this.initialResidentsSeedInProgress = true;
        let seedSucceeded = false;
        try {
            if (!this.mapCloud) {
                if (this.residentSeedWaitFailureVersion !== version) {
                    this.residentSeedWaitFailureVersion = version;
                    console.warn('[MapPath] initial resident seed skipped: MapCloud component is missing');
                }
                return;
            }

            const initialCountRange =
                MapResidentConfig.InitialResidentCountMax - MapResidentConfig.InitialResidentCountMin + 1;
            const requestedCount =
                MapResidentConfig.InitialResidentCountMin + Math.floor(Math.random() * initialCountRange);
            const totalResidentLimit = this.getTotalResidentLimit();
            const speciesIds = this.getInitialResidentSpeciesIds();
            const preloadCount = Math.min(requestedCount, totalResidentLimit, speciesIds.length);
            const [mapWorld, preparedSpeciesIds] = await Promise.all([
                this.mapCloud.waitForMapWorldGeometry(),
                this.ensureInitialResidentPrefabs(speciesIds, preloadCount),
            ]);
            if (version !== this.setupVersion || !cc.isValid(this.node)) {
                return;
            }
            if (!mapWorld) {
                if (this.residentSeedWaitFailureVersion !== version) {
                    this.residentSeedWaitFailureVersion = version;
                    console.warn(
                        `[MapPath] initial resident seed skipped: MapWorld geometry is unavailable, version=${version}`,
                    );
                }
                return;
            }

            if (preparedSpeciesIds.length > 0) {
                seedSucceeded = this.spawnVisibleResidents(requestedCount, [], preparedSpeciesIds) > 0;
            }
        } finally {
            if (version === this.setupVersion) {
                this.initialResidentsSeedInProgress = false;
                this.initialResidentsSeeded = seedSucceeded;
                this.initialResidentSeedRetryRemaining = seedSucceeded ? 0 : MapResidentConfig.PopulationCheckInterval;
            }
        }
    }

    private async ensureInitialResidentPrefabs(speciesIds: number[], targetCount: number): Promise<number[]> {
        const loadedSpeciesIds: number[] = [];
        let nextSpeciesIndex = 0;
        while (nextSpeciesIndex < speciesIds.length && loadedSpeciesIds.length < targetCount) {
            const batchSize = targetCount - loadedSpeciesIds.length;
            const batch = speciesIds.slice(nextSpeciesIndex, nextSpeciesIndex + batchSize);
            nextSpeciesIndex += batch.length;
            const prefabs = await Promise.all(batch.map(speciesId => this.ensureRolePrefab(speciesId)));
            prefabs.forEach((prefab, index) => {
                if (prefab) {
                    loadedSpeciesIds.push(batch[index]);
                }
            });
        }
        return loadedSpeciesIds;
    }

    private getVisibleResidentCandidates(): ResidentSpawnCandidate[] {
        const candidates: ResidentSpawnCandidate[] = [];
        this.pathGroups.forEach(group => {
            group.components.forEach(component => {
                if (component.entrancePoints.length < 2) {
                    return;
                }
                const fallbackPoint = component.cells[0] || component.entrancePoints[0];
                if (!fallbackPoint || !this.isPathGroupAllowed(group, fallbackPoint)) {
                    return;
                }

                const areaId = this.getPathGroupAreaId(group, fallbackPoint);
                const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
                component.cells.forEach(point => {
                    const position = mapService.getGridPosition(point.x, point.y);
                    const worldPosition = this.parentLayer.convertToWorldSpaceAR(position);
                    if (!this.isWorldPositionVisible(worldPosition, false) || !this.isCellAllowed(point)) {
                        return;
                    }
                    candidates.push({ group, component, point, areaId, position, nearestDistanceSquared: Infinity });
                });
            });
        });
        return candidates;
    }

    private takeSpreadCandidate(
        candidates: ResidentSpawnCandidate[],
        occupiedAreas: Set<number>,
    ): ResidentSpawnCandidate | null {
        const minDistanceSquared = MapResidentConfig.MinSpawnSpacing ** 2;
        const start = Math.floor(Math.random() * candidates.length);
        let best = -1;
        for (let offset = 0; offset < candidates.length; offset++) {
            const index = (start + offset) % candidates.length;
            const candidate = candidates[index];
            if (candidate.nearestDistanceSquared < minDistanceSquared) continue;
            const current = candidates[best];
            if (!current) {
                best = index;
                continue;
            }
            const occupied = occupiedAreas.has(candidate.areaId);
            if (occupied !== occupiedAreas.has(current.areaId)) {
                if (!occupied) best = index;
            } else if (candidate.nearestDistanceSquared > current.nearestDistanceSquared) {
                best = index;
            }
        }
        return best < 0 ? null : candidates.splice(best, 1)[0];
    }

    private getInitialResidentSpeciesIds(): number[] {
        const speciesIds: number[] = [];
        for (let speciesId = 1; speciesId <= MapResidentConfig.SpeciesCount; speciesId++) {
            const roleConfig = this.roleConfigs.get(speciesId);
            if (this.getRoleArtPathConfig(speciesId) && roleConfig && roleConfig.speed.length > 0) {
                speciesIds.push(speciesId);
            }
        }
        for (let index = speciesIds.length - 1; index > 0; index--) {
            const randomIndex = Math.floor(Math.random() * (index + 1));
            const temp = speciesIds[index];
            speciesIds[index] = speciesIds[randomIndex];
            speciesIds[randomIndex] = temp;
        }
        return speciesIds;
    }

    private chooseSpeciesId(preferLoaded = false): number {
        const visibleCounts: Map<number, number> = new Map();
        this.residents.forEach(resident => {
            const isPending = !resident.hasBeenVisible && resident.state !== 'LEAVING' && !resident.leaveRequested;
            if (!isPending && !this.isResidentVisible(resident)) {
                return;
            }
            visibleCounts.set(resident.speciesId, (visibleCounts.get(resident.speciesId) || 0) + 1);
        });

        const available: number[] = [];
        for (let speciesId = 1; speciesId <= MapResidentConfig.SpeciesCount; speciesId++) {
            const artConfig = this.getRoleArtPathConfig(speciesId);
            if (
                artConfig &&
                this.roleConfigs.has(speciesId) &&
                (visibleCounts.get(speciesId) || 0) < MapResidentConfig.SameSpeciesVisibleLimit
            ) {
                available.push(speciesId);
            }
        }
        if (available.length === 0) {
            return 0;
        }

        let minCount = Number.MAX_SAFE_INTEGER;
        available.forEach(speciesId => {
            minCount = Math.min(minCount, visibleCounts.get(speciesId) || 0);
        });
        const preferred = available.filter(speciesId => (visibleCounts.get(speciesId) || 0) === minCount);
        if (preferLoaded) {
            const loaded = preferred.filter(id => {
                const art = this.getRoleArtPathConfig(id);
                return art && this.rolePrefabs.has(art.path);
            });
            if (loaded.length > 0) return loaded[Math.floor(Math.random() * loaded.length)];
        }
        return preferred[Math.floor(Math.random() * preferred.length)];
    }

    private getAreaVisibleResidents(areaId: number): Resident[] {
        return this.residents.filter(
            resident =>
                resident.spawnAreaId === areaId &&
                resident.state !== 'LEAVING' &&
                !resident.leaveRequested &&
                this.isResidentVisible(resident),
        );
    }

    private getAreaPendingResidentCount(areaId: number): number {
        return this.residents.filter(
            resident =>
                resident.spawnAreaId === areaId &&
                resident.state !== 'LEAVING' &&
                !resident.leaveRequested &&
                !resident.hasBeenVisible,
        ).length;
    }

    private getComponentEffectiveResidentCount(group: PathGroup, component: PathComponent): number {
        return this.residents.filter(
            resident =>
                resident.pathId === group.id &&
                resident.componentId === component.id &&
                resident.state !== 'LEAVING' &&
                !resident.leaveRequested &&
                (resident.hasBeenVisible ? this.isResidentVisible(resident) : true),
        ).length;
    }

    private getAreaResidentLimit(areaId: number): number {
        return this.getConfiguredAreaResidentLimit(areaId);
    }

    private getConfiguredAreaResidentLimit(areaId: number): number {
        if (areaId <= 0 || areaId === 99) {
            return 0;
        }
        const area = ServiceLocator.get<IJsonService>(ServiceName.Json).getAreaById(areaId);
        return area ? Math.max(0, Number(area.juese) || 0) : 0;
    }

    private getTotalResidentLimit(): number {
        const areaIds = new Set<number>();
        this.pathGroups.forEach(group => {
            const fallbackPoint = group.components[0] && group.components[0].entrancePoints[0];
            if (fallbackPoint) {
                areaIds.add(this.getPathGroupAreaId(group, fallbackPoint));
            }
        });
        return Array.from(areaIds).reduce((total, areaId) => total + this.getAreaResidentLimit(areaId), 0);
    }

    private getPathGroupAreaId(group: PathGroup, fallbackPoint: PathData): number {
        return ServiceLocator.get<IJsonService>(ServiceName.Json).getAreaById(group.id)
            ? group.id
            : ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(fallbackPoint.x, fallbackPoint.y);
    }

    private isPathGroupAllowed(group: PathGroup, fallbackPoint: PathData): boolean {
        const areaId = this.getPathGroupAreaId(group, fallbackPoint);
        if (areaId <= 0 || areaId === 99 || this.getConfiguredAreaResidentLimit(areaId) <= 0) {
            return false;
        }

        return this.isAreaUnlockedForResidents(areaId);
    }

    private isCellAllowed(point: PathData): boolean {
        const localPosition = ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(point.x, point.y);
        const worldPosition = this.parentLayer.convertToWorldSpaceAR(localPosition);
        if (!this.mapCloud || !this.mapCloud.isWorldPositionUncoveredForResidentSpawn(worldPosition)) {
            return false;
        }

        const areaId = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(point.x, point.y);
        if (areaId === 99) {
            return true;
        }
        if (areaId <= 0 || this.getConfiguredAreaResidentLimit(areaId) <= 0) {
            return false;
        }

        return this.isAreaUnlockedForResidents(areaId);
    }

    private isAreaUnlockedForResidents(areaId: number): boolean {
        const area = ServiceLocator.get<IJsonService>(ServiceName.Json).getAreaById(areaId);
        if (!area) {
            return false;
        }
        if (area.last_task <= 0) {
            return true;
        }

        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        return !!taskModel && taskModel.isLineTaskCompleted(area.last_task);
    }

    private isPathSegmentUncovered(start: PathData, end: PathData): boolean {
        if (!this.mapCloud) {
            return false;
        }
        return this.mapCloud.isWorldSegmentUncoveredForResidentSpawn(
            this.getPathWorldPosition(start),
            this.getPathWorldPosition(end),
        );
    }

    private isResidentPathSegmentAllowed(resident: Resident, target: PathData): boolean {
        if (!this.isCellAllowed(resident.currentCell) || !this.mapCloud) {
            return false;
        }
        const startWorldPosition = resident.node.convertToWorldSpaceAR(cc.v2());
        const endWorldPosition = this.getPathWorldPosition(target);
        return this.mapCloud.isWorldSegmentUncoveredForResidentSpawn(startWorldPosition, endWorldPosition);
    }

    private findReachablePaths(group: PathGroup, start: PathData, options: PathSearchOptions): PathSearchResult | null {
        const startKey = this.getPointKey(start.x, start.y);
        const startComponent = group.componentByCell.get(startKey);
        if (!startComponent || startComponent.id !== options.component.id || !this.isPathGroupAllowed(group, start)) {
            return null;
        }

        const cellAllowedByKey: Map<string, boolean> = new Map();
        const isCellAllowed = (point: PathData): boolean => {
            const key = this.getPointKey(point.x, point.y);
            if (!cellAllowedByKey.has(key)) {
                cellAllowedByKey.set(key, this.isCellAllowed(point));
            }
            return cellAllowedByKey.get(key) === true;
        };
        if (!isCellAllowed(start)) {
            return null;
        }

        const allowedTargetKeys: Set<string> = new Set();
        const targetPoints = options.targetPoints || options.component.entrancePoints;
        targetPoints.forEach(point => {
            const key = this.getPointKey(point.x, point.y);
            if (group.componentByCell.get(key)?.id === options.component.id && isCellAllowed(point)) {
                allowedTargetKeys.add(key);
            }
        });

        const remainingTargetKeys: Set<string> = new Set(allowedTargetKeys);
        remainingTargetKeys.delete(startKey);
        const queue: string[] = [startKey];
        const previousByKey: Map<string, string | null> = new Map();
        const distanceByKey: Map<string, number> = new Map();
        const segmentAllowedByKey: Map<string, boolean> = new Map();
        previousByKey.set(startKey, null);
        distanceByKey.set(startKey, 0);
        let queueIndex = 0;
        while (queueIndex < queue.length && remainingTargetKeys.size > 0) {
            const currentKey = queue[queueIndex++];
            const current = group.cellMap.get(currentKey);
            if (!current) {
                continue;
            }
            const neighborKeys = this.getNeighborKeys(current, group.cellMap);
            for (let index = 0; index < neighborKeys.length; index++) {
                const neighborKey = neighborKeys[index];
                if (distanceByKey.has(neighborKey)) {
                    continue;
                }
                const neighbor = group.cellMap.get(neighborKey);
                if (!neighbor || !options.component.cellKeys.has(neighborKey) || !isCellAllowed(neighbor)) {
                    continue;
                }

                const segmentKey =
                    currentKey < neighborKey ? `${currentKey}|${neighborKey}` : `${neighborKey}|${currentKey}`;
                let isSegmentAllowed = segmentAllowedByKey.get(segmentKey);
                if (isSegmentAllowed === undefined) {
                    isSegmentAllowed = this.isPathSegmentUncovered(current, neighbor);
                    segmentAllowedByKey.set(segmentKey, isSegmentAllowed);
                }
                if (!isSegmentAllowed) {
                    continue;
                }

                const nextDistance = (distanceByKey.get(currentKey) || 0) + 1;
                distanceByKey.set(neighborKey, nextDistance);
                previousByKey.set(neighborKey, currentKey);
                queue.push(neighborKey);
                remainingTargetKeys.delete(neighborKey);
                if (remainingTargetKeys.size === 0) {
                    break;
                }
            }
        }

        return { allowedTargetKeys, distanceByKey, previousByKey };
    }

    private getResidentRoute(group: PathGroup, search: PathSearchResult, destination: PathData): ResidentRoute | null {
        const targetKey = this.getPointKey(destination.x, destination.y);
        const distance = search.distanceByKey.get(targetKey);
        if (distance === undefined || distance < 1) {
            return null;
        }

        const result: PathData[] = [];
        let currentKey: string | null = targetKey;
        while (currentKey) {
            const point = group.cellMap.get(currentKey);
            if (!point || !search.previousByKey.has(currentKey)) {
                return null;
            }
            result.push(this.clonePathPoint(point));
            currentKey = search.previousByKey.get(currentKey) || null;
        }
        result.reverse();
        return { destination: this.clonePathPoint(destination), path: result };
    }

    private buildPathComponents(
        cellMap: Map<string, PathData>,
        entrances: PathData[],
        componentByCell: Map<string, PathComponent>,
    ): PathComponent[] {
        const visited = new Set<string>();
        const components: PathComponent[] = [];
        cellMap.forEach((_point, startKey) => {
            if (visited.has(startKey)) {
                return;
            }

            const cellKeys = new Set<string>();
            const queue: string[] = [startKey];
            visited.add(startKey);
            while (queue.length > 0) {
                const key = queue.shift();
                if (!key) {
                    continue;
                }
                const point = cellMap.get(key);
                if (!point) {
                    continue;
                }
                cellKeys.add(key);
                this.getNeighborKeys(point, cellMap).forEach(neighborKey => {
                    if (!visited.has(neighborKey)) {
                        visited.add(neighborKey);
                        queue.push(neighborKey);
                    }
                });
            }

            const componentEntrances = entrances.filter(point => cellKeys.has(this.getPointKey(point.x, point.y)));
            if (componentEntrances.length === 0) {
                return;
            }

            const componentCells: PathData[] = [];
            cellKeys.forEach(key => {
                const point = cellMap.get(key);
                if (point) {
                    componentCells.push(point);
                }
            });
            const component: PathComponent = {
                id: components.length,
                cells: componentCells,
                cellKeys,
                entrancePoints: componentEntrances,
            };
            components.push(component);
            cellKeys.forEach(key => componentByCell.set(key, component));
        });
        return components;
    }

    private getResidentComponent(resident: Resident, group: PathGroup): PathComponent | null {
        return group.components.find(component => component.id === resident.componentId) || null;
    }

    private getNeighborKeys(point: PathData, cellMap: Map<string, PathData>): string[] {
        const offsets = [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
        ];
        const result: string[] = [];
        offsets.forEach(offset => {
            const key = this.getPointKey(point.x + offset[0], point.y + offset[1]);
            if (cellMap.has(key)) {
                result.push(key);
            }
        });
        return result;
    }

    private updateRoleFacing(resident: Resident, from: PathData, to: PathData): void {
        const roleArtConfig = this.getRoleArtPathConfig(resident.speciesId);
        if (!roleArtConfig) {
            return;
        }

        const deltaX = to.x - from.x;
        const deltaY = to.y - from.y;
        if (deltaY > 0) {
            this.playRoleAnimation({
                resident,
                clipName: roleArtConfig.clipLeftDowm,
                mirrored: false,
                isLeftDown: true,
            });
        } else if (deltaX > 0) {
            this.playRoleAnimation({
                resident,
                clipName: roleArtConfig.clipLeftDowm,
                mirrored: true,
                isLeftDown: true,
            });
        } else if (deltaY < 0) {
            this.playRoleAnimation({
                resident,
                clipName: roleArtConfig.clipRightTop,
                mirrored: false,
                isLeftDown: false,
            });
        } else if (deltaX < 0) {
            this.playRoleAnimation({
                resident,
                clipName: roleArtConfig.clipRightTop,
                mirrored: true,
                isLeftDown: false,
            });
        }
    }

    private playRoleAnimation(options: RoleAnimationOptions): void {
        const { resident, clipName, mirrored, isLeftDown } = options;
        const roleNode = resident.node;
        if (resident.currentClipName === clipName && resident.currentMirrored === mirrored) {
            return;
        }

        const leftDownNode = this.findRoleDirectionNode(roleNode, 'zm');
        const rightTopNode = this.findRoleDirectionNode(roleNode, 'bm');
        if (leftDownNode) {
            leftDownNode.opacity = isLeftDown ? 255 : 0;
        }
        if (rightTopNode) {
            rightTopNode.opacity = isLeftDown ? 0 : 255;
        }

        const animation = roleNode.getComponent(cc.Animation);
        if (!animation || !clipName) {
            return;
        }
        roleNode.scaleX = resident.baseScaleX * (mirrored ? -1 : 1);
        animation.play(clipName);
        resident.currentClipName = clipName;
        resident.currentMirrored = mirrored;
    }

    private findRoleDirectionNode(node: cc.Node, marker: string): cc.Node | null {
        for (const child of node.children) {
            if (child.name.toLowerCase().indexOf(marker) >= 0) {
                return child;
            }
            const nested = this.findRoleDirectionNode(child, marker);
            if (nested) {
                return nested;
            }
        }
        return null;
    }

    private getRoleArtPathConfig(speciesId: number): RoleArtPathConfig | null {
        const prefabName = `CSDW_${speciesId}` as keyof typeof ArtPath;
        const config = ArtPath[prefabName] as Partial<RoleArtPathConfig> | undefined;
        if (!config || !config.path || !config.clipLeftDowm || !config.clipRightTop || !config.clipSitDown) {
            return null;
        }
        return config as RoleArtPathConfig;
    }

    private getRandomRoleSpeed(roleConfig: TBRole): number {
        const min = roleConfig.speed[0];
        const max = roleConfig.speed.length > 1 ? roleConfig.speed[1] : min;
        return this.randomBetween(Math.min(min, max), Math.max(min, max));
    }

    private updateRoleZIndex(roleNode: cc.Node): void {
        if (!roleNode || !cc.isValid(roleNode)) {
            return;
        }

        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        if (mapService.stepX === 0 || mapService.stepY === 0) {
            return;
        }

        const depth = (mapService.startY - roleNode.y) / mapService.stepY;
        const gridY = (depth - roleNode.x / mapService.stepX) * 0.5;
        let zIndex = Math.floor(depth * MainMapDepth.DepthScale + gridY * MainMapDepth.DepthYScale);
        let matchedBuild = this.findNearestDepthBuild(roleNode.y);
        if (matchedBuild && (!cc.isValid(matchedBuild) || !cc.isValid(matchedBuild.node))) {
            this.refreshBuildDepthIndex(this.visibleDepthBuilds);
            matchedBuild = this.findNearestDepthBuild(roleNode.y);
        }

        if (matchedBuild && cc.isValid(matchedBuild) && cc.isValid(matchedBuild.node)) {
            // 角色与建筑/装饰始终按脚底 y 决定前后，不判断矩形重叠。
            const isRoleInFront = roleNode.y < matchedBuild.getMapDepthBaseY();
            zIndex =
                matchedBuild.getMapDepthZIndex() +
                (isRoleInFront ? MainMapDepth.RoleObjectDepthOffset : -MainMapDepth.RoleObjectDepthOffset);
        }

        if (roleNode.zIndex !== zIndex) {
            roleNode.zIndex = zIndex;
        }
    }

    private onBuildMoveStart(data: { gitemid: number } | null): void {
        if (!data || !this.parentLayer || !this.parentLayer.isValid) {
            return;
        }

        const buildNode = MapBuild.findNodeByUid(this.parentLayer, data.gitemid);
        const mapBuild = buildNode ? buildNode.getComponent(MapBuild) : null;
        if (!mapBuild) {
            return;
        }

        this.movingDepthBuild = mapBuild;
        this.refreshBuildDepthIndex(this.visibleDepthBuilds);
    }

    private syncMovingDepthBuild(): void {
        if (!this.movingDepthBuild) {
            return;
        }

        if (
            cc.isValid(this.movingDepthBuild) &&
            cc.isValid(this.movingDepthBuild.node) &&
            this.movingDepthBuild.isMoveMode()
        ) {
            return;
        }

        this.movingDepthBuild = null;
        this.refreshBuildDepthIndex(this.visibleDepthBuilds);
    }

    private refreshBuildDepthIndex(visibleBuilds: MapBuild[]): void {
        this.visibleDepthBuilds = visibleBuilds.slice();
        const candidates = visibleBuilds.filter(
            mapBuild =>
                mapBuild !== this.movingDepthBuild &&
                cc.isValid(mapBuild) &&
                cc.isValid(mapBuild.node) &&
                mapBuild.node.active,
        );
        let hasChanged = this.buildDepthByBuild.size !== candidates.length;

        if (!hasChanged) {
            for (const mapBuild of candidates) {
                const cached = this.buildDepthByBuild.get(mapBuild);
                if (
                    !cached ||
                    cached.baseY !== mapBuild.node.y ||
                    cached.zIndex !== mapBuild.node.zIndex ||
                    cached.siblingIndex !== mapBuild.node.getSiblingIndex()
                ) {
                    hasChanged = true;
                    break;
                }
            }
        }

        if (!hasChanged) {
            return;
        }

        const nextByBuild: Map<MapBuild, BuildDepthIndexEntry> = new Map();
        const firstBuildByY: Map<number, BuildDepthIndexEntry> = new Map();
        candidates.forEach(mapBuild => {
            const entry: BuildDepthIndexEntry = {
                mapBuild,
                baseY: mapBuild.node.y,
                zIndex: mapBuild.node.zIndex,
                siblingIndex: mapBuild.node.getSiblingIndex(),
            };
            nextByBuild.set(mapBuild, entry);
            const firstAtY = firstBuildByY.get(entry.baseY);
            if (!firstAtY || entry.siblingIndex < firstAtY.siblingIndex) {
                firstBuildByY.set(entry.baseY, entry);
            }
        });

        this.buildDepthByBuild = nextByBuild;
        this.buildDepthIndex = Array.from(firstBuildByY.values()).sort((left, right) => left.baseY - right.baseY);
    }

    private findNearestDepthBuild(roleBaseY: number): MapBuild | null {
        let low = 0;
        let high = this.buildDepthIndex.length;
        while (low < high) {
            const middle = (low + high) >> 1;
            if (this.buildDepthIndex[middle].baseY < roleBaseY) {
                low = middle + 1;
            } else {
                high = middle;
            }
        }

        let nearest: BuildDepthIndexEntry | null = null;
        if (low > 0) {
            nearest = this.buildDepthIndex[low - 1];
        }
        if (low < this.buildDepthIndex.length) {
            nearest = this.getCloserDepthBuild(nearest, this.buildDepthIndex[low], roleBaseY);
        }

        const movingBuild = this.movingDepthBuild;
        if (movingBuild && cc.isValid(movingBuild) && cc.isValid(movingBuild.node) && movingBuild.node.active) {
            const movingDistance = Math.abs(roleBaseY - movingBuild.getMapDepthBaseY());
            const nearestDistance = nearest ? Math.abs(roleBaseY - nearest.baseY) : Number.POSITIVE_INFINITY;
            if (
                movingDistance < nearestDistance ||
                (movingDistance === nearestDistance &&
                    (!nearest || movingBuild.getMapDepthSiblingIndex() < nearest.siblingIndex))
            ) {
                return movingBuild;
            }
        }

        return nearest ? nearest.mapBuild : null;
    }

    private getCloserDepthBuild(
        current: BuildDepthIndexEntry | null,
        candidate: BuildDepthIndexEntry,
        roleBaseY: number,
    ): BuildDepthIndexEntry {
        if (!current) {
            return candidate;
        }

        const currentDistance = Math.abs(roleBaseY - current.baseY);
        const candidateDistance = Math.abs(roleBaseY - candidate.baseY);
        if (
            candidateDistance < currentDistance ||
            (candidateDistance === currentDistance && candidate.siblingIndex < current.siblingIndex)
        ) {
            return candidate;
        }
        return current;
    }

    private updateCameraStableTime(dt: number): void {
        if (!this.mapContent) {
            this.cameraStableTime += dt;
            return;
        }

        const position = this.mapContent.getPosition();
        const scale = this.mapContent.scale;
        const changed =
            Math.abs(position.x - this.cameraPosition.x) > 0.01 ||
            Math.abs(position.y - this.cameraPosition.y) > 0.01 ||
            Math.abs(scale - this.cameraScale) > 0.0001;
        if (changed) {
            this.cameraPosition = cc.v2(position.x, position.y);
            this.cameraScale = scale;
            this.cameraStableTime = 0;
            this.viewSeedPending = this.initialResidentsSeeded;
            this.populationCheckRemaining = 0;
        } else {
            this.cameraStableTime += dt;
        }
    }

    private resetCameraSnapshot(): void {
        if (this.mapContent) {
            const position = this.mapContent.getPosition();
            this.cameraPosition = cc.v2(position.x, position.y);
            this.cameraScale = this.mapContent.scale;
        } else {
            this.cameraPosition = cc.v2(0, 0);
            this.cameraScale = 1;
        }
        this.cameraStableTime = 0;
        this.populationCheckRemaining = 0;
    }

    private isResidentVisible(resident: Resident): boolean {
        if (!this.mapView || !resident.node.parent) {
            return true;
        }
        const worldPosition = resident.node.parent.convertToWorldSpaceAR(resident.node.getPosition());
        return this.isWorldPositionVisible(worldPosition, false);
    }

    private isPointVisible(point: PathData, includeGridPadding = true): boolean {
        if (!this.mapView || !this.parentLayer) {
            return true;
        }

        return this.isWorldPositionVisible(this.getPathWorldPosition(point), includeGridPadding);
    }

    private isWorldPositionVisible(worldPosition: cc.Vec2, includeGridPadding: boolean): boolean {
        if (!this.mapView) {
            return true;
        }
        const viewPosition = this.mapView.convertToNodeSpaceAR(worldPosition);
        const bounds = this.getViewBounds(includeGridPadding);
        return (
            !!bounds &&
            viewPosition.x >= bounds.left &&
            viewPosition.x <= bounds.right &&
            viewPosition.y >= bounds.bottom &&
            viewPosition.y <= bounds.top
        );
    }

    private getPathWorldPosition(point: PathData): cc.Vec2 {
        const localPosition = ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(point.x, point.y);
        return this.parentLayer.convertToWorldSpaceAR(localPosition);
    }

    private getViewBounds(includeGridPadding: boolean): ViewBounds | null {
        if (!this.mapView) {
            return null;
        }
        const width = this.mapView.width;
        const height = this.mapView.height;
        const scale = this.mapContent ? Math.abs(this.mapContent.scale) : 1;
        const padding = includeGridPadding
            ? Math.max(
                  Math.abs(ServiceLocator.get<IMapService>(ServiceName.Map).stepX),
                  Math.abs(ServiceLocator.get<IMapService>(ServiceName.Map).stepY),
              ) * scale
            : 0;
        return {
            left: -this.mapView.anchorX * width - padding,
            right: (1 - this.mapView.anchorX) * width + padding,
            bottom: -this.mapView.anchorY * height - padding,
            top: (1 - this.mapView.anchorY) * height + padding,
        };
    }

    private getPointQuadrant(point: PathData): number {
        if (!this.mapView || !this.parentLayer) {
            return -1;
        }
        const localPosition = ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(point.x, point.y);
        const worldPosition = this.parentLayer.convertToWorldSpaceAR(localPosition);
        const viewPosition = this.mapView.convertToNodeSpaceAR(worldPosition);
        return this.getViewPositionQuadrant(viewPosition);
    }

    private getAreaPathBounds(areaId: number): PathBounds | null {
        let bounds: PathBounds | null = null;
        this.pathGroups.forEach(group => {
            const fallbackPoint = group.components[0] && group.components[0].entrancePoints[0];
            if (!fallbackPoint || this.getPathGroupAreaId(group, fallbackPoint) !== areaId) {
                return;
            }

            group.components.forEach(component => {
                component.cells.forEach(point => {
                    if (!bounds) {
                        bounds = { minX: point.x, maxX: point.x, minY: point.y, maxY: point.y };
                        return;
                    }
                    bounds.minX = Math.min(bounds.minX, point.x);
                    bounds.maxX = Math.max(bounds.maxX, point.x);
                    bounds.minY = Math.min(bounds.minY, point.y);
                    bounds.maxY = Math.max(bounds.maxY, point.y);
                });
            });
        });
        return bounds;
    }

    private getPathQuadrant(point: PathData, bounds: PathBounds | null): number {
        if (!bounds) {
            return -1;
        }
        const isRight = point.x >= (bounds.minX + bounds.maxX) / 2;
        const isTop = point.y >= (bounds.minY + bounds.maxY) / 2;
        if (isTop) {
            return isRight ? 1 : 0;
        }
        return isRight ? 3 : 2;
    }

    private getAreaResidentQuadrantCounts(areaId: number, bounds: PathBounds | null): number[] {
        const counts = [0, 0, 0, 0];
        if (!bounds) {
            return counts;
        }

        this.residents.forEach(resident => {
            if (resident.spawnAreaId !== areaId || resident.state === 'LEAVING' || resident.leaveRequested) {
                return;
            }
            const quadrant = this.getPathQuadrant(resident.currentCell, bounds);
            if (quadrant >= 0) {
                counts[quadrant]++;
            }
        });
        return counts;
    }

    private getViewPositionQuadrant(viewPosition: cc.Vec2): number {
        const centerX = this.mapView ? (0.5 - this.mapView.anchorX) * this.mapView.width : 0;
        const centerY = this.mapView ? (0.5 - this.mapView.anchorY) * this.mapView.height : 0;
        const isRight = viewPosition.x >= centerX;
        const isTop = viewPosition.y >= centerY;
        if (isTop) {
            return isRight ? 1 : 0;
        }
        return isRight ? 3 : 2;
    }

    private getVisibleQuadrantCounts(ignoredResident: Resident | null = null): number[] {
        const counts = [0, 0, 0, 0];
        if (!this.mapView) {
            return counts;
        }
        this.residents.forEach(resident => {
            if (
                resident === ignoredResident ||
                resident.state === 'LEAVING' ||
                resident.leaveRequested ||
                !this.isResidentVisible(resident) ||
                !resident.node.parent
            ) {
                return;
            }
            const worldPosition = resident.node.parent.convertToWorldSpaceAR(resident.node.getPosition());
            const mapView = this.mapView;
            if (!mapView) {
                return;
            }
            const viewPosition = mapView.convertToNodeSpaceAR(worldPosition);
            counts[this.getViewPositionQuadrant(viewPosition)]++;
        });
        return counts;
    }

    private isTargetQuadrantOverloaded(resident: Resident, point: PathData): boolean {
        const quadrant = this.getPointQuadrant(point);
        if (quadrant < 0) {
            return false;
        }
        const counts = this.getVisibleQuadrantCounts(resident);
        const total = counts.reduce((sum, count) => sum + count, 0);
        return total > 0 && counts[quadrant] / total > MapResidentConfig.QuadrantHardRatio;
    }

    private getFarthestVisibleResident(residents: Resident[]): Resident | null {
        if (!this.mapView || residents.length === 0) {
            return residents[0] || null;
        }
        let farthest: Resident | null = null;
        let farthestDistance = -1;
        residents.forEach(resident => {
            if (!resident.node.parent) {
                return;
            }
            const worldPosition = resident.node.parent.convertToWorldSpaceAR(resident.node.getPosition());
            const mapView = this.mapView;
            if (!mapView) {
                return;
            }
            const viewPosition = mapView.convertToNodeSpaceAR(worldPosition);
            const centerX = (0.5 - mapView.anchorX) * mapView.width;
            const centerY = (0.5 - mapView.anchorY) * mapView.height;
            const dx = viewPosition.x - centerX;
            const dy = viewPosition.y - centerY;
            const distance = dx * dx + dy * dy;
            if (distance > farthestDistance) {
                farthestDistance = distance;
                farthest = resident;
            }
        });
        return farthest;
    }

    private isEntranceCoolingDown(group: PathGroup, component: PathComponent, point: PathData): boolean {
        return (this.entranceCooldowns.get(this.getEntranceKey(group, component, point)) || 0) > 0;
    }

    private getEntranceKey(group: PathGroup, component: PathComponent, point: PathData): string {
        return `${group.id}:${component.id}:${this.getPointKey(point.x, point.y)}`;
    }

    private updateEntranceCooldowns(dt: number): void {
        this.entranceCooldowns.forEach((remaining, key) => {
            const next = remaining - dt;
            if (next <= 0) {
                this.entranceCooldowns.delete(key);
            } else {
                this.entranceCooldowns.set(key, next);
            }
        });
    }

    private removeResident(resident: Resident): void {
        const index = this.residents.indexOf(resident);
        if (index >= 0) {
            this.residents.splice(index, 1);
        }
        this.finishResidentDialogue(resident, false);
        if (resident.node && cc.isValid(resident.node)) {
            resident.node.destroy();
        }
    }

    private clearPaths(): void {
        this.started = false;
        this.visibleDepthBuilds.length = 0;
        this.buildDepthIndex.length = 0;
        this.buildDepthByBuild.clear();
        this.movingDepthBuild = null;
        this.initialResidentsSeeded = false;
        this.viewSeedPending = false;
        this.initialResidentsSeedInProgress = false;
        this.initialResidentSeedRetryRemaining = 0;
        this.pathGroups.clear();
        this.roleConfigs.clear();
        this.rolePrefabLoading.clear();
        this.entranceCooldowns.clear();
        this.lastSpawnEntranceKey = '';
        this.residents.slice().forEach(resident => this.removeResident(resident));
    }

    private dedupePathPoints(pathPoints: PathData[]): PathData[] {
        const result: PathData[] = [];
        const exists: Set<string> = new Set();
        pathPoints.forEach(point => {
            const key = this.getPointKey(point.x, point.y);
            if (exists.has(key)) {
                return;
            }
            exists.add(key);
            result.push(this.clonePathPoint(point));
        });
        return result;
    }

    private createCellMap(pathPoints: PathData[]): Map<string, PathData> {
        const cellMap: Map<string, PathData> = new Map();
        pathPoints.forEach(point => cellMap.set(this.getPointKey(point.x, point.y), point));
        return cellMap;
    }

    private getPointKey(x: number, y: number): string {
        return `${x}_${y}`;
    }

    private clonePathPoint(point: PathData): PathData {
        return {
            id: point.id,
            sort: point.sort,
            x: point.x,
            y: point.y,
        };
    }

    private randomBetween(min: number, max: number): number {
        return min + Math.random() * (max - min);
    }
}
