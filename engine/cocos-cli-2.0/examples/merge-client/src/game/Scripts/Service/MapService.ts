import { ResManager } from '../../FrameWork/manager/ResManager';
import {
    ServiceName,
    BundleName,
    BuildType,
    BuildScale,
    GridHeight,
    GridScale,
    GridWidth,
    MainMapBg,
    ModelName,
    TitleDiffX,
    TitleDiffY,
} from '../Config/Constant';
import type { TBBuilding, TBBuildingLevel } from '../Config/JsonTypes';
import type { AreaData } from '../Config/types';
import { BuildData } from '../Config/types';
import type { IDataModel } from '../../FrameWork/IDataModel';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import { EventManager } from '../../FrameWork/manager/EventManager';
import { UIControllerName } from '../Config/UIEventName';

export interface BuildPlacementResult {
    ok: boolean;
    reason?:
        | 'outOfMap'
        | 'overlap'
        | 'noArea'
        | 'mapDataUnavailable'
        | 'areaNotEditable'
        | 'noActiveMainTask'
        | 'taskConfigMissing'
        | 'taskDoesNotAllowBuild'
        | 'taskPositionMismatch';
    reasonDetail?: string;
    build: BuildData;
    cells: Array<{ x: number; y: number }>;
    overlapBuild?: BuildData;
}

interface MapRuntimeData extends IDataModel {
    area: number;
    builds: BuildData[];
    buildRevision: number;
}

interface BuildCellAvailableData {
    target: BuildData;
    gridX: number;
    gridY: number;
    ignoreGitemid?: number;
}

export default class MapService {
    buildLayer!: cc.Node;
    public stepX = 0;
    public stepY = 0;
    public startY = 0;
    public mapWidth = 0;
    public mapHeight = 0;
    public areaMap = new Map<string, number>();
    public areaRevision = 0;
    private readonly buildIndicesByCell = new Map<string, number[]>();
    private indexedBuilds: BuildData[] | null = null;
    private indexedBuildRevision = -1;
    private preloadedMapTiles: { [path: string]: cc.SpriteFrame } = {};
    private preloadingMapTiles: { [path: string]: Promise<cc.SpriteFrame | null> } = {};
    private preloadPromise: Promise<void> = Promise.resolve();
    private preloadCacheReleaseVersion = 0;
    private readonly spriteFrameLoadingMap = new Map<string, Promise<cc.SpriteFrame | null>>();
    private readonly taskTargetSpriteFramePaths = new Set<string>();
    private readonly taskTargetSpriteFrames = new Map<string, cc.SpriteFrame>();
    private readonly taskTargetSpriteFrameLoadPromises = new Map<string, Promise<void>>();
    private exitStarted = false;

    constructor() {
        const eventManager = EventManager.getInstance();
        eventManager.off(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        eventManager.on(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
    }

    public dispose(): void {
        EventManager.getInstance().off(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.prepareSDKExit();
    }

    public isExitStarted(): boolean {
        return this.exitStarted;
    }

    public setMapSize(width: number, height: number): void {
        this.mapWidth = Math.max(1, Math.floor(width));
        this.mapHeight = Math.max(1, Math.floor(height));
    }

    public getPreloadedMapTile(path: string): cc.SpriteFrame | null {
        if (this.exitStarted || ResManager.Instance?.isExiting) return null;
        return this.preloadedMapTiles[path] || null;
    }

    public prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.releaseTaskTargetSpriteFrame();
        this.preloadCacheReleaseVersion++;
        this.releaseUnusedPreloadedMapTiles([]);
        this.preloadingMapTiles = {};
        this.preloadPromise = Promise.resolve();
        this.spriteFrameLoadingMap.clear();
        this.buildLayer = null as unknown as cc.Node;
        this.setAreas();
        this.buildIndicesByCell.clear();
        this.indexedBuilds = null;
        this.indexedBuildRevision = -1;
        this.mapWidth = 0;
        this.mapHeight = 0;
        this.stepX = 0;
        this.stepY = 0;
        this.startY = 0;
    }

    public preloadMainMapCenterTiles(): Promise<void> {
        return this.enqueueMainMapTilePreload(this.getMainMapCenterTilePaths());
    }

    public preloadMainMapTilesForGridPoints(points: ReadonlyArray<{ x: number; y: number }>): Promise<void> {
        const paths = this.getMainMapTilePathsForGridPoints(points);
        if (paths.length <= 0) {
            return Promise.resolve();
        }

        return this.enqueueMainMapTilePreload(paths);
    }

    public releasePreloadedMapTilesOutside(paths: ReadonlyArray<string>): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return Promise.resolve();
        const releaseVersion = ++this.preloadCacheReleaseVersion;
        this.preloadPromise = this.preloadPromise.then(() => {
            if (releaseVersion !== this.preloadCacheReleaseVersion) return;
            this.releaseUnusedPreloadedMapTiles(paths);
        });
        return this.preloadPromise;
    }

    public setAreas(areas: AreaData[] = []): void {
        this.areaMap.clear();
        for (const area of areas) {
            this.areaMap.set(this.getAreaKey(area.x, area.y), area.id);
        }
        this.areaRevision++;
    }

    public getAreaByGrid(gridX: number, gridY: number): number {
        return this.areaMap.get(this.getAreaKey(gridX, gridY)) || 0;
    }

    public getAreaCenterGrid(areaID: number): cc.Vec2 | null {
        let sumX = 0;
        let sumY = 0;
        let count = 0;

        for (let y = 0; y < this.mapHeight; y++) {
            for (let x = 0; x < this.mapWidth; x++) {
                if (this.getAreaByGrid(x, y) !== areaID) continue;

                sumX += x;
                sumY += y;
                count++;
            }
        }

        if (count <= 0) return null;
        return cc.v2(sumX / count, sumY / count);
    }

    public cloneBuildData(source: BuildData): BuildData {
        const data = new BuildData();
        data.area = source.area;
        data.gitemid = source.gitemid;
        data.id = source.id;
        data.level = source.level;
        data.upgrade_end_time = source.upgrade_end_time;
        data.x = source.x;
        data.y = source.y;
        return data;
    }

    public getGridPosition(gridX: number, gridY: number): cc.Vec2 {
        const posX = (gridX - gridY) * this.stepX;
        const posY = -((gridX + gridY) * this.stepY) + this.startY;
        return cc.v2(posX, posY);
    }

    public getBuildPosition(buildData: BuildData, lotx?: number, loty?: number): cc.Vec2 {
        const gridPos = this.getGridPosition(buildData.x, buildData.y);
        const renderOffset = this.getBuildRenderOffset(buildData, lotx, loty);
        return cc.v2(gridPos.x + renderOffset.x, gridPos.y + renderOffset.y);
    }

    public mapPositionToGrid(localPosition: cc.Vec2): cc.Vec2 {
        if (this.stepX === 0 || this.stepY === 0) {
            return cc.v2(0, 0);
        }

        const diff = localPosition.x / this.stepX;
        const sum = (this.startY - localPosition.y) / this.stepY;
        return cc.v2(Math.round((diff + sum) / 2), Math.round((sum - diff) / 2));
    }

    public getBuildRenderOffset(buildData: BuildData, lotxOverride?: number, lotyOverride?: number): cc.Vec2 {
        const config = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildData.id) as TBBuilding;
        const itemWidth = GridWidth * GridScale;
        const itemHeight = GridHeight * GridScale;
        let sizeOffsetX = 0;
        const lotx = lotxOverride && lotxOverride > 0 ? lotxOverride : config && config.lotx ? config.lotx : 1;
        const loty = lotyOverride && lotyOverride > 0 ? lotyOverride : config && config.loty ? config.loty : 1;
        const sizeOffsetY = (-(lotx + loty - 1) / 2) * itemHeight;

        if (lotx > loty) {
            sizeOffsetX += (lotx - loty) * itemWidth * 0.25;
        } else if (lotx < loty) {
            sizeOffsetX -= (loty - lotx) * itemWidth * 0.25;
        }

        return cc.v2(sizeOffsetX, sizeOffsetY);
    }

    public getBuildSpriteFramePath(buildData: BuildData, spriteFrameName?: string): string | null {
        const building = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(
            buildData.id,
        ) as TBBuilding | null;
        if (!building) {
            return null;
        }

        if (spriteFrameName) {
            const previewItemID = this.normalizeSpriteFrameName(spriteFrameName);
            if (previewItemID === `${building.itemid}_1`) {
                return building.type === BuildType.Speical
                    ? `build/7teshujianzhupre/${previewItemID}`
                    : this.getBuildSpriteFramePathForBuilding(building, previewItemID);
            }
        }

        const levelData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(
            buildData.id,
            buildData.level,
        ) as TBBuildingLevel | undefined;
        return this.getBuildSpriteFramePathForBuilding(building, levelData?.itemid || building.itemid);
    }

    public getBuildSpriteFramePathForBuilding(building: TBBuilding, itemID = building.itemid): string | null {
        return this.getBuildSpriteFramePathByConfig(building, itemID);
    }

    public getBuildSpriteFramePathByItemID(itemID: string | number): string | null {
        const normalizedItemID = this.normalizeSpriteFrameName(String(itemID));
        if (!normalizedItemID) {
            return null;
        }

        const jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const paths = new Set<string>();
        const buildTypes = [
            BuildType.Generator,
            BuildType.Normal,
            BuildType.Speical,
            BuildType.Upgrade,
            BuildType.Load,
        ];
        buildTypes.forEach(type => {
            jsonService.getBuildingByType(type).forEach(building => {
                if (this.normalizeSpriteFrameName(building.itemid) === normalizedItemID) {
                    const path = this.getBuildSpriteFramePathForBuilding(building, building.itemid);
                    if (path) paths.add(path);
                }
            });
        });

        jsonService.getTbBuildingLevel().forEach(level => {
            if (this.normalizeSpriteFrameName(level.itemid) !== normalizedItemID) {
                return;
            }
            const building = jsonService.getBuildingById(level.build_id) as TBBuilding | null;
            const path = building ? this.getBuildSpriteFramePathForBuilding(building, level.itemid) : null;
            if (path) paths.add(path);
        });

        return paths.size === 1 ? Array.from(paths)[0] : null;
    }

    public getDecorationSpriteFramePath(itemID: string | number): string | null {
        const normalizedItemID = this.normalizeSpriteFrameName(String(itemID));
        return normalizedItemID ? `build/6zhuangshi/${normalizedItemID}` : null;
    }

    public async loadBuildSpriteFrame(buildData: BuildData, spriteFrameName?: string): Promise<cc.SpriteFrame | null> {
        return this.loadSpriteFrame(this.getBuildSpriteFramePath(buildData, spriteFrameName));
    }

    public async loadBuildSpriteFrameByItemID(itemID: string | number): Promise<cc.SpriteFrame | null> {
        return this.loadSpriteFrame(this.getBuildSpriteFramePathByItemID(itemID));
    }

    public async loadDecorationSpriteFrame(itemID: string | number): Promise<cc.SpriteFrame | null> {
        return this.loadSpriteFrame(this.getDecorationSpriteFramePath(itemID));
    }

    public getBuildFrame(buildData: BuildData, spriteFrameName?: string): cc.SpriteFrame | null {
        return this.getLoadedSpriteFrame(this.getBuildSpriteFramePath(buildData, spriteFrameName));
    }

    public getLoadedSpriteFrame(resourcePath: string | null): cc.SpriteFrame | null {
        if (!resourcePath || this.exitStarted || ResManager.Instance?.isExiting) {
            return null;
        }
        const bundle = cc.assetManager.getBundle(BundleName.BundleMain);
        const spriteFrame = bundle ? (bundle.get(resourcePath, cc.SpriteFrame) as cc.SpriteFrame | null) : null;
        return spriteFrame && cc.isValid(spriteFrame) ? spriteFrame : null;
    }

    public async loadSpriteFrame(resourcePath: string | null): Promise<cc.SpriteFrame | null> {
        if (!resourcePath || this.exitStarted || ResManager.Instance?.isExiting) {
            return null;
        }

        const taskTargetFrame = this.acquireTaskTargetSpriteFrame(resourcePath);
        if (taskTargetFrame) {
            return taskTargetFrame;
        }

        const loadedFrame = this.getLoadedSpriteFrame(resourcePath);
        if (loadedFrame) {
            return loadedFrame.addRef() as cc.SpriteFrame;
        }

        const loading = this.spriteFrameLoadingMap.get(resourcePath);
        if (loading) {
            return loading.then(spriteFrame =>
                spriteFrame && cc.isValid(spriteFrame) ? (spriteFrame.addRef() as cc.SpriteFrame) : null,
            );
        }

        let promise: Promise<cc.SpriteFrame | null>;
        promise = ResManager.Instance.IE_GetAsset(BundleName.BundleMain, resourcePath, cc.SpriteFrame)
            .then(asset => {
                const spriteFrame = asset as cc.SpriteFrame | null;
                if (this.exitStarted || ResManager.Instance?.isExiting) {
                    return null;
                }
                return spriteFrame && cc.isValid(spriteFrame) ? (spriteFrame.addRef() as cc.SpriteFrame) : null;
            })
            .catch(error => {
                if (!this.exitStarted && !ResManager.Instance?.isExiting) {
                    console.error('[MapService] sprite frame load failed', { path: resourcePath, error });
                }
                return null;
            })
            .then(spriteFrame => {
                if (this.spriteFrameLoadingMap.get(resourcePath) === promise) {
                    this.spriteFrameLoadingMap.delete(resourcePath);
                }
                return spriteFrame;
            });
        this.spriteFrameLoadingMap.set(resourcePath, promise);
        return promise;
    }

    public preloadTaskTargetSpriteFrame(resourcePath: string | null): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) {
            return Promise.resolve();
        }

        if (!resourcePath) {
            this.releaseTaskTargetSpriteFrame();
            return Promise.resolve();
        }

        return this.preloadTaskTargetSpriteFrames(Array.from(this.taskTargetSpriteFramePaths).concat(resourcePath));
    }

    public preloadTaskTargetSpriteFrames(resourcePaths: Array<string | null>): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) {
            return Promise.resolve();
        }

        const nextPaths = new Set(resourcePaths.filter((path): path is string => path !== null && path !== ''));
        this.taskTargetSpriteFramePaths.clear();
        nextPaths.forEach(path => this.taskTargetSpriteFramePaths.add(path));
        this.taskTargetSpriteFrames.forEach((spriteFrame, path) => {
            if (!nextPaths.has(path)) {
                this.releaseTaskTargetSpriteFrameEntry(path, spriteFrame);
            }
        });

        const loads = Array.from(nextPaths).map(path => this.loadTaskTargetSpriteFrame(path));
        return Promise.all(loads).then(() => undefined);
    }

    public acquireTaskTargetSpriteFrame(resourcePath: string): cc.SpriteFrame | null {
        if (!resourcePath || this.exitStarted || ResManager.Instance?.isExiting) {
            return null;
        }

        const spriteFrame = this.taskTargetSpriteFrames.get(resourcePath);
        return spriteFrame && cc.isValid(spriteFrame) ? (spriteFrame.addRef() as cc.SpriteFrame) : null;
    }

    private loadTaskTargetSpriteFrame(resourcePath: string): Promise<void> {
        const cachedFrame = this.taskTargetSpriteFrames.get(resourcePath);
        if (cachedFrame && cc.isValid(cachedFrame)) {
            return Promise.resolve();
        }

        const existingPromise = this.taskTargetSpriteFrameLoadPromises.get(resourcePath);
        if (existingPromise) {
            return existingPromise;
        }

        let loadPromise: Promise<void>;
        loadPromise = this.loadSpriteFrame(resourcePath).then(spriteFrame => {
            if (spriteFrame) {
                if (
                    !this.taskTargetSpriteFramePaths.has(resourcePath) ||
                    this.exitStarted ||
                    ResManager.Instance?.isExiting
                ) {
                    spriteFrame.decRef();
                } else {
                    const previousFrame = this.taskTargetSpriteFrames.get(resourcePath);
                    if (previousFrame && cc.isValid(previousFrame)) {
                        spriteFrame.decRef();
                    } else {
                        this.taskTargetSpriteFrames.set(resourcePath, spriteFrame);
                    }
                }
            }
            if (this.taskTargetSpriteFrameLoadPromises.get(resourcePath) === loadPromise) {
                this.taskTargetSpriteFrameLoadPromises.delete(resourcePath);
            }
        });
        this.taskTargetSpriteFrameLoadPromises.set(resourcePath, loadPromise);
        return loadPromise;
    }

    private releaseTaskTargetSpriteFrame(): void {
        this.taskTargetSpriteFramePaths.clear();
        this.taskTargetSpriteFrames.forEach((spriteFrame, path) =>
            this.releaseTaskTargetSpriteFrameEntry(path, spriteFrame),
        );
        this.taskTargetSpriteFrameLoadPromises.clear();
    }

    private releaseTaskTargetSpriteFrameEntry(resourcePath: string, spriteFrame: cc.SpriteFrame): void {
        this.taskTargetSpriteFrames.delete(resourcePath);
        if (spriteFrame && cc.isValid(spriteFrame)) {
            spriteFrame.decRef();
        }
    }

    private getBuildSpriteFramePathByConfig(building: TBBuilding, itemID: string): string | null {
        const normalizedItemID = this.normalizeSpriteFrameName(itemID);
        if (!normalizedItemID) {
            return null;
        }

        switch (building.type) {
            case BuildType.Generator:
                return `build/1shengchengqi/${normalizedItemID}`;
            case BuildType.Normal:
            case BuildType.Load:
                return `build/2meihua/${normalizedItemID}`;
            case BuildType.Speical:
                return `build/3teshujianzhu/${normalizedItemID}`;
            case BuildType.Upgrade:
                return `build/4shengjibuild/${normalizedItemID}`;
            default:
                return null;
        }
    }

    private normalizeSpriteFrameName(name: string): string {
        return String(name || '')
            .trim()
            .replace(/\.png$/i, '');
    }

    public findBuildDataAtGrid(gridX: number, gridY: number): BuildData | null {
        const mapModel = DataManager.getInstance().getModel<MapRuntimeData>(ModelName.MapData);
        if (!mapModel) return null;

        const indices = this.getBuildIndex(mapModel).get(this.getAreaKey(gridX, gridY));
        if (!indices) return null;

        let topBuild = mapModel.builds[indices[0]];
        for (let i = 1; i < indices.length; i++) {
            const build = mapModel.builds[indices[i]];
            if (build.x + build.y > topBuild.x + topBuild.y) {
                topBuild = build;
            }
        }
        return topBuild;
    }

    public isGridOccupiedByBuild(gridX: number, gridY: number): boolean {
        const mapModel = DataManager.getInstance().getModel<MapRuntimeData>(ModelName.MapData);
        return !!mapModel && this.getBuildIndex(mapModel).has(this.getAreaKey(gridX, gridY));
    }

    public isGridAvailable(gridX: number, gridY: number, ignoreGitemid = 0): boolean {
        const mapModel = DataManager.getInstance().getModel<MapRuntimeData>(ModelName.MapData);
        if (
            !mapModel ||
            gridX < 0 ||
            gridY < 0 ||
            gridX >= this.mapWidth ||
            gridY >= this.mapHeight ||
            !this.isBuildableArea(this.getAreaByGrid(gridX, gridY), mapModel.area)
        ) {
            return false;
        }

        const indices = this.getBuildIndex(mapModel).get(this.getAreaKey(gridX, gridY));
        if (!indices) return true;
        for (const index of indices) {
            if (mapModel.builds[index].gitemid !== ignoreGitemid) return false;
        }
        return true;
    }

    public placeBuildByGrid(gridX: number, gridY: number, build: TBBuilding): boolean {
        const previewBuild = new BuildData();
        previewBuild.id = build.id;
        previewBuild.x = gridX;
        previewBuild.y = gridY;

        return this.checkBuildPlacement(previewBuild).ok;
    }

    public checkBuildPlacement(target: BuildData, ignoreGitemid = target.gitemid): BuildPlacementResult {
        const cells = this.getBuildCells(target);
        const outOfMap = cells.some(
            cell => cell.x < 0 || cell.y < 0 || cell.x >= this.mapWidth || cell.y >= this.mapHeight,
        );
        if (outOfMap) {
            return { ok: false, reason: 'outOfMap', build: target, cells };
        }

        const mapModel = DataManager.getInstance().getModel<MapRuntimeData>(ModelName.MapData);
        if (!mapModel) {
            return { ok: false, reason: 'mapDataUnavailable', build: target, cells };
        }
        const invalidArea = cells.some(
            cell => !this.isBuildableArea(this.getAreaByGrid(cell.x, cell.y), mapModel.area),
        );
        if (invalidArea) {
            return { ok: false, reason: 'noArea', build: target, cells };
        }

        const overlapBuild = this.findOverlapBuild(mapModel, cells, ignoreGitemid);
        if (overlapBuild) {
            return { ok: false, reason: 'overlap', build: target, cells, overlapBuild };
        }

        return { ok: true, build: target, cells };
    }

    public isBuildCellAvailable(data: BuildCellAvailableData): boolean {
        const { target, gridX, gridY, ignoreGitemid = target.gitemid } = data;
        return this.isGridAvailable(gridX, gridY, ignoreGitemid);
    }

    public buildPreviewAt(source: BuildData, gridX: number, gridY: number): BuildData {
        const target = this.cloneBuildData(source);
        target.x = gridX;
        target.y = gridY;
        return target;
    }

    private getBuildSize(build: BuildData): { w: number; h: number } {
        const config = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(build.id);
        return { w: config?.lotx || 1, h: config?.loty || 1 };
    }

    private getBuildIndex(mapModel: MapRuntimeData): Map<string, number[]> {
        if (this.exitStarted) return this.buildIndicesByCell;
        const { builds, buildRevision } = mapModel;
        if (this.indexedBuilds === builds && this.indexedBuildRevision === buildRevision) {
            return this.buildIndicesByCell;
        }

        this.buildIndicesByCell.clear();
        for (let i = 0; i < builds.length; i++) {
            for (const cell of this.getBuildCells(builds[i])) {
                const key = this.getAreaKey(cell.x, cell.y);
                const indices = this.buildIndicesByCell.get(key);
                if (indices) {
                    indices.push(i);
                } else {
                    this.buildIndicesByCell.set(key, [i]);
                }
            }
        }
        this.indexedBuilds = builds;
        this.indexedBuildRevision = buildRevision;
        return this.buildIndicesByCell;
    }

    private findOverlapBuild(
        mapModel: MapRuntimeData,
        targetCells: BuildPlacementResult['cells'],
        ignoreGitemid: number,
    ): BuildData | null {
        const buildIndex = this.getBuildIndex(mapModel);
        // 多格同时冲突时，沿用原建筑列表顺序选择引导需要移开的建筑。
        let firstIndex = mapModel.builds.length;
        for (const cell of targetCells) {
            const indices = buildIndex.get(this.getAreaKey(cell.x, cell.y));
            if (!indices) continue;
            for (const index of indices) {
                if (index >= firstIndex) break;
                if (mapModel.builds[index].gitemid === ignoreGitemid) continue;
                firstIndex = index;
                break;
            }
        }
        return mapModel.builds[firstIndex] || null;
    }

    private getBuildCells(build: BuildData): Array<{ x: number; y: number }> {
        const size = this.getBuildSize(build);
        const cells: Array<{ x: number; y: number }> = [];
        for (let dy = 0; dy < size.h; dy++) {
            for (let dx = 0; dx < size.w; dx++) {
                cells.push({ x: build.x + dx, y: build.y + dy });
            }
        }
        return cells;
    }

    private isBuildableArea(areaID: number, unlockedArea: number): boolean {
        return areaID <= unlockedArea && areaID !== 99;
    }

    private getAreaKey(gridX: number, gridY: number): string {
        return `${gridX}_${gridY}`;
    }

    private async doPreloadMainMapTiles(paths: string[]): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        this.releaseUnusedPreloadedMapTiles(paths);

        try {
            await Promise.all(paths.map(path => this.preloadMapTile(path)));
        } catch (error) {
            console.error('[MapService] preload main map tiles failed', error);
        }
    }

    private enqueueMainMapTilePreload(paths: string[]): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return Promise.resolve();
        this.preloadPromise = this.preloadPromise.then(() => this.doPreloadMainMapTiles(paths));
        return this.preloadPromise;
    }

    private preloadMapTile(path: string): Promise<cc.SpriteFrame | null> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return Promise.resolve(null);
        const cached = this.preloadedMapTiles[path];
        if (cached) {
            return Promise.resolve(cached);
        }

        const loading = this.preloadingMapTiles[path];
        if (loading) {
            return loading;
        }

        const promise = this.loadMapTile(path);
        this.preloadingMapTiles[path] = promise;
        return promise;
    }

    private async loadMapTile(path: string): Promise<cc.SpriteFrame | null> {
        let spriteFrame!: cc.SpriteFrame;
        try {
            spriteFrame = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                path,
                cc.SpriteFrame,
            )) as cc.SpriteFrame;
        } catch (error) {
            console.error('[MapService] preload map tile failed', path, error);
        }

        delete this.preloadingMapTiles[path];

        if (this.exitStarted || ResManager.Instance?.isExiting || !spriteFrame) {
            return null;
        }

        if (!this.preloadedMapTiles[path]) {
            spriteFrame.addRef();
            this.preloadedMapTiles[path] = spriteFrame;
        }

        return spriteFrame;
    }

    private releaseUnusedPreloadedMapTiles(paths: ReadonlyArray<string>): void {
        const keepPaths: { [path: string]: boolean } = {};
        for (const path of paths) {
            keepPaths[path] = true;
        }

        for (const key of Object.keys(this.preloadedMapTiles)) {
            if (keepPaths[key]) continue;

            const spriteFrame = this.preloadedMapTiles[key];
            if (spriteFrame) {
                spriteFrame.decRef();
            }

            delete this.preloadedMapTiles[key];
        }
    }

    private getMainMapCenterTilePaths(): string[] {
        return MainMapBg.DefaultTileKeys.map(key => this.getMainMapTilePathByKey(key));
    }

    private getMainMapTilePathsForGridPoints(points: ReadonlyArray<{ x: number; y: number }>): string[] {
        const stepX = this.stepX || GridWidth * BuildScale * 0.5;
        const stepY = this.stepY || GridHeight * BuildScale * 0.5;
        const startY = this.stepY ? this.startY : -GridHeight * BuildScale * 0.5;

        const tileKeys = new Set<string>();
        const left = -MainMapBg.Width * 0.5;
        const top = MainMapBg.CenterY + MainMapBg.Height * 0.5;
        const halfViewWidth = MainMapBg.PreloadViewWidth * 0.5;
        const halfViewHeight = MainMapBg.PreloadViewHeight * 0.5;

        for (const point of points) {
            const gridPoint = cc.v2((point.x - point.y) * stepX, -((point.x + point.y) * stepY) + startY);
            const contentPoint = cc.v2(gridPoint.x + TitleDiffX, gridPoint.y + TitleDiffY);
            let startCol = Math.floor((contentPoint.x - halfViewWidth - left) / MainMapBg.TileSize) - MainMapBg.Buffer;
            let endCol = Math.floor((contentPoint.x + halfViewWidth - left) / MainMapBg.TileSize) + MainMapBg.Buffer;
            let startRow = Math.floor((top - contentPoint.y - halfViewHeight) / MainMapBg.TileSize) - MainMapBg.Buffer;
            let endRow = Math.floor((top - contentPoint.y + halfViewHeight) / MainMapBg.TileSize) + MainMapBg.Buffer;

            startCol = this.clamp(startCol, 0, MainMapBg.Col - 1);
            endCol = this.clamp(endCol, 0, MainMapBg.Col - 1);
            startRow = this.clamp(startRow, 0, MainMapBg.Row - 1);
            endRow = this.clamp(endRow, 0, MainMapBg.Row - 1);

            for (let row = startRow; row <= endRow; row++) {
                for (let col = startCol; col <= endCol; col++) {
                    tileKeys.add(`${row}_${col}`);
                }
            }
        }

        return Array.from(tileKeys).map(key => this.getMainMapTilePathByKey(key));
    }

    private getMainMapTilePathByKey(key: string): string {
        const parts = key.split('_');
        if (parts.length !== 2) {
            return `${MainMapBg.Path}/${key}`;
        }

        const row = parseInt(parts[0], 10);
        const col = parseInt(parts[1], 10);
        if (isNaN(row) || isNaN(col)) {
            return `${MainMapBg.Path}/${key}`;
        }

        return `${MainMapBg.Path}/${row + 1}_${col + 1}`;
    }

    private clamp(value: number, min: number, max: number): number {
        return Math.min(Math.max(value, min), max);
    }
}

export interface IMapService extends Pick<MapService, keyof MapService> {}
