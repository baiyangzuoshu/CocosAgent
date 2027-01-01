import { ResManager } from '../../FrameWork/manager/ResManager';
import ErrorMessage from '../ErrorMessage';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    ServiceName,
    BuildScale,
    BundleName,
    GridHeight,
    GridWidth,
    LayerZIndex,
    MainLayerName,
    MainMapBg,
    MapScaleConfig,
    GuideTriggerGeneratorUpgradeIDs,
    ModelName,
    MainPrefabPath,
    MainTaskType,
    MainTaskEventName,
    TitleDiffX,
    TitleDiffY,
} from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { ArtPath } from '../Config/ArtPath';
import type MapDataModel from '../DataModel/MapDataModel';
import type GuideDataModel from '../DataModel/GuideDataModel';
import type TaskDataModel from '../DataModel/TaskDataModel';
import DataManager from '../Manager/DataManager';
import type { IMapService } from '../Service/MapService';
import {
    AreaData,
    BuildData,
    type MapData,
    type PendingGeneratorUpgradePresentation,
    OrnamentData,
    PathData,
} from '../Config/types';
import MapArea from './MapArea';
import MainAsset from './MainAsset';
import MapBuild from './MapBuild';
import MapLoad from './MapLoad';
import MapPath from './MapPath';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import { GuideIDs } from '../Guide/MainLineTask';
import MainTouch from './MainTouch';
import MapCursor from './MapCursor';
import MapCloud from './MapCloud';
import MainTaskGuide from './MainTaskGuide';
import type { TBBuilding, TBLineTask } from '../Config/JsonTypes';

type CreateBuildNodeOptions = {
    parent: cc.Node;
    buildData: BuildData;
    decorationName?: string;
    staticItemID?: string;
    staticFrame?: cc.SpriteFrame | null;
    staticLotx?: number;
    staticLoty?: number;
};

type MainTaskHintOptions = {
    task: TBLineTask;
    taskModel: TaskDataModel;
    buildID: number;
    gridX: number;
    gridY: number;
    buildData?: BuildData;
};

type MainTaskBuildFocusOptions = {
    buildID: number;
    gridX: number;
    gridY: number;
    buildData?: BuildData;
};

type MainTaskHintTextLabel = cc.Component & {
    string: string;
    fontSize?: number;
    spacingX?: number;
    font?: cc.Font;
};

type MainTaskHintFontDictionary = {
    getLetterDefinitionForChar: (character: string) => { xAdvance: number } | null;
};

type MainTaskHintPercentLayout = {
    percentNode: cc.Node;
    goldNode: cc.Node;
    numNode: cc.Node;
    goldWidth: number;
    horizontalGap: number;
    horizontalPadding: number;
    groupCenterX: number;
};

type RenderBuildingsOptions = {
    mapData: MapData;
    mapModel: MapDataModel;
    buildLayer: cc.Node;
    renderVersion: number;
};

type EntryMapResource = {
    kind: 'build' | 'decoration';
    path: string;
    itemID: string;
    buildID?: number;
    startedAt: number;
    getState?: () => { attempt: number; state: string };
};

type DecorationRenderData = {
    buildData: BuildData;
    itemID: string;
    frame: cc.SpriteFrame | null;
    lotx: number;
    loty: number;
    nodeName: string;
    visibleAtStartup: boolean;
};

type BuildFrameSize = { width: number; height: number };

type BuildBoundsOptions = {
    parent: cc.Node;
    buildData: BuildData;
    frame: cc.SpriteFrame | null;
    frameSize?: BuildFrameSize;
    lotx?: number;
    loty?: number;
};

type BuildVisibilityOptions = BuildBoundsOptions & { renderBounds: cc.Rect | null };

type BuildViewport = {
    world: cc.Rect;
    local: cc.Rect;
    axisAligned: boolean;
};

type InitialVisibleBuildOptions = {
    builds: BuildData[];
    buildLayer: cc.Node;
    renderVersion: number;
    currentArea: number;
};

type VisibleBuildNodeRequest = {
    key: number | string;
    areaID: number;
    sourceOrder: number;
    framePath: string | null;
    fallbackBounds?: cc.Rect;
    frameBounds?: cc.Rect;
    options: CreateBuildNodeOptions;
};

type BuildRequestFrameGroup = {
    requests: VisibleBuildNodeRequest[];
    size?: BuildFrameSize;
};

type BuildCullEntry = {
    keys: string[];
    bounds: cc.Rect;
    mapBuild: MapBuild;
    areaID: number;
};

type BuildNodeRecycleCandidate = {
    node: cc.Node;
    mapBuild: MapBuild;
    distanceSquared: number;
};

interface BuildProgressRestoreRequest {
    taskID: number;
    onRewardReady: () => void;
    onRestore: () => void;
}

interface BuildProgressRestoreState extends BuildProgressRestoreRequest {
    phase: 'waitingTask' | 'waitingReward' | 'waitingCamera';
    rewardPresentationFinished: boolean;
    cameraFinished: boolean;
    miniAreaRevealStarted: boolean;
    miniAreaRevealFinished: boolean;
}

export default class MainMap extends UIComponent {
    public scrollView!: cc.ScrollView;
    private mapContent!: cc.Node;
    private mapRoot!: cc.Node;
    private renderRect!: cc.Node;
    private buildTemplate: cc.Prefab | null = null;
    private mapLoad!: MapLoad;
    private mapCloud!: MapCloud;
    private mainTaskHintLayer: cc.Node | null = null;
    private mainTaskHintNode: cc.Node | null = null;
    private mainTaskHintPercentLayout: MainTaskHintPercentLayout | null = null;
    private mainTaskHintRequestedVisible = false;
    private buildModeActive = false;
    private mainTaskHintFrameLoadPath: string | null = null;
    private mainTaskHintFrameLoadVersion = 0;
    private mainTaskHintFxLoading = false;
    private mainTaskHintFxLoadVersion = 0;
    private readonly activeBuildUpgradeFxGitemids = new Set<number>();
    private focusedMainTaskID = 0;
    private focusedMainTaskGrid = '';
    private hasFocusedInitialMainTask = false;
    private isBuildProgressActive = false;
    private hasPendingMainTaskRefresh = false;
    private pendingBuildProgressRestore: BuildProgressRestoreState | null = null;
    private mainTaskFocusRequestVersion = 0;
    private mainTaskCameraFocusActive = false;
    private mainTaskFocusPopupSleepOwned = false;
    private areaUnlockSequenceActive = false;
    private areaUnlockPopupSleepOwned = false;
    private pendingAreaUnlockTaskFocus = false;
    private areaUnlockRequestedTaskID = 0;
    private mapRenderVersion = 0;
    private skipNextMainTaskFocus = false;
    private pendingMainOrderReturnGitemid = 0;
    private pendingGeneratorUpgradeReturnGitemid = 0;
    private pendingGeneratorUpgradeGuide = false;
    private pendingGeneratorUpgradeGuideTriggerID = 0;
    private deferredGeneratorUpgradePresentation: PendingGeneratorUpgradePresentation | null = null;
    private generatorUpgradeGuideShownDuringFx = false;
    private mainSceneLoaded = false;
    private initialBuildingsLoaded = false;
    private entryMapPhase = 'not_started';
    private entryMapPhaseStartedAt = 0;
    private entryMapLoadedEmitted = false;
    private entryMapResources = new Set<EntryMapResource>();
    private entryMapBuildTotal = 0;
    private entryMapBuildCompleted = 0;
    private entryMapDecorationTotal = 0;
    private entryMapDecorationCompleted = 0;
    private entryMapMissingFrames = 0;

    public getEntryMapDiagnostics(): Record<string, string | number | boolean> {
        const pending = Array.from(this.entryMapResources).sort((a, b) => a.startedAt - b.startedAt);
        return {
            'map_phase': this.entryMapPhase,
            'map_phase_elapsed_ms': this.entryMapPhaseStartedAt
                ? Math.max(0, Date.now() - this.entryMapPhaseStartedAt)
                : 0,
            'map_loaded_emitted': this.entryMapLoadedEmitted,
            'visible_build_total': this.entryMapBuildTotal,
            'visible_build_completed': this.entryMapBuildCompleted,
            'visible_decoration_total': this.entryMapDecorationTotal,
            'visible_decoration_completed': this.entryMapDecorationCompleted,
            'map_missing_frames': this.entryMapMissingFrames,
            'map_pending_count': pending.length,
            'map_pending_resources': JSON.stringify(
                pending.slice(0, 3).map(item => {
                    const state = item.getState?.();
                    return {
                        'kind': item.kind,
                        'path': item.path.slice(0, 160),
                        'item_id': item.itemID,
                        'build_id': item.buildID ?? 0,
                        'elapsed_ms': Math.max(0, Date.now() - item.startedAt),
                        'state': state?.state ?? 'loading',
                        'attempt': state?.attempt ?? 1,
                    };
                }),
            ),
            ...(this.mapLoad ? this.mapLoad.getEntryTileDiagnostics() : { 'tile_status': 'not_started' }),
        };
    }

    private setEntryMapPhase(phase: string): void {
        if (this.entryMapPhase === phase) return;
        this.entryMapPhase = phase;
        this.entryMapPhaseStartedAt = Date.now();
    }

    private async trackEntryMapFrame(options: {
        kind: 'build' | 'decoration';
        path: string | null;
        itemID: string;
        promise: Promise<cc.SpriteFrame | null>;
        buildID?: number;
        countCompletion?: boolean;
        getState?: () => { attempt: number; state: string };
    }): Promise<cc.SpriteFrame | null> {
        const item: EntryMapResource = {
            kind: options.kind,
            path: options.path || '',
            itemID: options.itemID,
            startedAt: Date.now(),
            buildID: options.buildID,
            getState: options.getState,
        };
        const renderVersion = this.mapRenderVersion;
        this.entryMapResources.add(item);
        try {
            const frame = await options.promise;
            if (!frame && this.isCurrentMapRender(renderVersion)) this.entryMapMissingFrames++;
            return frame;
        } catch (error) {
            if (this.isCurrentMapRender(renderVersion)) this.entryMapMissingFrames++;
            throw error;
        } finally {
            this.entryMapResources.delete(item);
            if (this.isCurrentMapRender(renderVersion) && options.countCompletion !== false) {
                if (options.kind === 'build') this.entryMapBuildCompleted++;
                else this.entryMapDecorationCompleted++;
            }
        }
    }
    private initialBuildingsResolvers = new Set<() => void>();
    private pendingMapRenderFrameResolvers = new Set<() => void>();
    private creatingInitialBuildBatch = false;
    private visibleBuildCreationPending = false;
    private visibleBuildQueueNeedsViewPriority = false;
    private visibleBuildCreationQueue: VisibleBuildNodeRequest[] = [];
    private visibleBuildQueueViewport: BuildViewport | null = null;
    private visibleBuildQueueSource: BuildData[] | null = null;
    private visibleBuildQueueArea = 0;
    private readonly buildRequestBuckets = new Map<string, Set<VisibleBuildNodeRequest>>();
    private buildRequestCandidates: { bounds: cc.Rect; requests: Set<VisibleBuildNodeRequest> } | null = null;
    private readonly buildRequestFrameGroups = new Map<string, BuildRequestFrameGroup>();
    private readonly createdBuilds = new Map<number | string, MapBuild>();
    private zoomBuildCreationPending = false;
    private zoomCompletionFrame = -1;
    private visibleBuildCreationFrame = -1;
    private buildNodeRecyclePending = false;
    private buildNodeRecycleProtectedTaskId = -1;
    private buildNodeRecycleProtectedTaskStatus = -1;
    private buildNodeRecycleProtectedTaskGitemids = new Set<number>();
    private exitStarted = false;

    currentMapData!: MapData;
    private realHeight = 1624;
    private static readonly BuildCullBucketSize = 512;
    private static readonly MaxRetainedBuildNodeCount = 50;
    private static readonly BuildNodeRecycleBatchSize = 6;
    private buildCullBuckets = new Map<string, Set<cc.Node>>();
    private readonly buildCullEntries = new Map<cc.Node, BuildCullEntry>();
    private readonly buildAreaCounts = new Map<number, number>();
    private buildCullCandidates: { bounds: cc.Rect; nodes: Set<cc.Node> } | null = null;
    private visibleBuildNodes = new Set<cc.Node>();
    private visibleResourceAreas = new Set<number>();
    private areaResourceReleaseCallbacks = new Map<number, (dt?: number) => void>();
    private movingBuilds = new Set<MapBuild>();
    private viewRefreshPending = false;
    private lastWarnedMapScale: number | null = null;
    private mapScaleGestureActive = false;
    private wasMapZooming = false;

    update(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        this.updateMainTaskHintVisibility();
        this.warnMapScaleAfterInput();
    }

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.scrollView = this.node.getChildByName('map').getComponent(cc.ScrollView);
        this.mapContent = this.node.getChildByName('map').getChildByName('view').getChildByName('content');
        this.mapRoot = this.mapContent.getChildByName('map') || this.createMapRoot();
        this.mapContent.setAnchorPoint(0.5, 1);
        this.resetMapLayoutSize();
        this.positionMapEdgeNodes();
        this.renderRect = this.node.getChildByName('renderRect');

        this.addUIEventListener(UIEventName.Map_DeleteBuild, this.deleteBuild, this);
        this.addUIEventListener(UIEventName.Map_UpdateBuild, this.updateBuild, this);
        this.addUIEventListener(UIEventName.Map_UpdateBuildPosition, this.updateBuildPosition, this);
        this.addUIEventListener(UIEventName.Map_AddBuilding, this.addBuild, this);
        this.addUIEventListener(UIEventName.Map_ViewChanged, this.onMapViewChanged, this);
        this.addUIEventListener(UIEventName.Map_ScaleChanged, this.onMapScaleChanged, this);
        this.addUIEventListener(UIEventName.Map_BuildMoveStart, this.trackMovingBuild, this);
        this.addUIEventListener(UIEventName.Map_MoveBuildFailed, this.trackMovingBuild, this);
        this.addUIEventListener(UIEventName.Map_CloudRevealFinished, this.onCloudRevealFinished, this);
        this.addUIEventListener(UIEventName.AreaLock_Click, this.onAreaUnlockRequested, this);
        this.addUIEventListener(UIEventName.AreaLock_BuyFailed, this.onAreaUnlockBuyFailed, this);
        this.addUIEventListener(UIEventName.Map_AreaUnlockFxStarted, this.onAreaUnlockFxStarted, this);
        this.addUIEventListener(UIEventName.Map_AreaUnlockFxFinished, this.onAreaUnlockFxFinished, this);
        this.addUIEventListener(UIEventName.UIMainTaskUICtrl_refreshUI, this.refreshMainTaskTarget, this);
        this.addUIEventListener(UIControllerName.UIController_UIMainTask, this.prepareCurrentTaskTargetForPanel, this);
        this.addUIEventListener(MainTaskEventName.UIMain_refreshUI, this.refreshMainTaskTarget, this);
        this.addUIEventListener(UIEventName.coinChange, this.refreshMainTaskTarget, this);
        this.addUIEventListener(UIEventName.UIMain_FreeBuildModeChanged, this.onBuildModeChanged, this);
        this.addUIEventListener(UIEventName.UIMain_Loaded, this.focusCurrentMainTask, this);
        this.addUIEventListener(UIEventName.UIMain_Loaded, this.onMainLoadedForGeneratorUpgradeGuide, this);
        this.addUIEventListener(UIEventName.Map_BuildProgressStarted, this.onBuildProgressStarted, this);
        this.addUIEventListener(
            UIEventName.Map_BuildProgressRestoreRequested,
            this.onBuildProgressRestoreRequested,
            this,
        );
        this.addUIEventListener(UIEventName.Map_BuildProgressFinished, this.onBuildProgressFinished, this);
        this.addUIEventListener(UIEventName.UIMainTaskUICtrl_rewardSuccess, this.onBuildTaskRewardSuccess, this);
        this.addUIEventListener(UIEventName.UIMainTaskUICtrl_rewardFailed, this.onBuildTaskRewardFailed, this);
        this.addUIEventListener(
            UIEventName.MainTaskGuide_RewardPresentationFinished,
            this.onBuildTaskRewardPresentationFinished,
            this,
        );
        this.addUIEventListener(UIEventName.Map_BuildUpgradeFxStarted, this.onBuildUpgradeFxStarted, this);
        this.addUIEventListener(UIEventName.Map_BuildUpgradeFxFinished, this.onGeneratorUpgradeFxFinished, this);
        this.addUIEventListener(UIEventName.Map_BuildUpgradeFxFinished, this.onMainOrderBuildFxFinished, this);
        this.addUIEventListener(UIEventName.Map_BuildUpgradeFxFinished, this.onBuildUpgradeFxFinished, this);
        this.addUIEventListener(MainTaskEventName.MainTaskGuide_Start, this.hideMainTaskHint, this);
        this.addUIEventListener(MainTaskEventName.MainTaskGuide_Cancel, this.refreshMainTaskTarget, this);
        this.mapLoad = this.addComponent(MapLoad);
        this.mapCloud = this.addComponent(MapCloud);

        this.addComponent(MapArea); //画区域
        this.addComponent(MapPath); //画路
    }

    protected onDestroy(): void {
        this.prepareSDKExit();
        super.onDestroy();
    }

    private prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.cancelMainTaskCameraFocus();
        this.unscheduleAllCallbacks();
        this.resolveInitialBuildingsLoaded();
        this.pendingMapRenderFrameResolvers.forEach(resolve => resolve());
        this.pendingMapRenderFrameResolvers.clear();
        this.pendingMainOrderReturnGitemid = 0;
        this.activeBuildUpgradeFxGitemids.clear();
        this.pendingBuildProgressRestore = null;
        this.mapRenderVersion++;
        this.clearAreaResourceReleaseTimers();
        this.clearBuildNodeRecycleState();
        this.clearBuildCullIndex();
        this.mainTaskHintFxLoadVersion++;
        this.mainTaskHintFrameLoadVersion++;
        this.mainTaskHintFrameLoadPath = null;
        this.mainTaskFocusRequestVersion++;
        this.mainTaskCameraFocusActive = false;
        this.endMainTaskFocusPopupSleep();
        this.endAreaUnlockPopupSleep();
        this.node.getComponent(MainTouch)?.setMainTaskCameraFocusLocked(false);
        this.releaseMapTiles();
        this.releaseMapPrefabs();
        this.mapCloud?.prepareSDKExit();
    }

    addBuild(data: BuildData): void {
        this.invalidateVisibleBuildQueue();
        const renderVersion = this.mapRenderVersion;
        const createBuild = (): void => {
            if (!this.isCurrentMapRender(renderVersion)) {
                return;
            }

            const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
            const currentBuild = mapModel?.getBuildDataByUid(data.gitemid);
            if (!currentBuild) return;
            const renderBounds = this.getCurrentRenderBounds();
            const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
            if (
                !buildLayer ||
                !renderBounds ||
                !this.isBuildVisible({
                    parent: buildLayer,
                    buildData: currentBuild,
                    frame: ServiceLocator.get<IMapService>(ServiceName.Map).getBuildFrame(currentBuild),
                    renderBounds,
                })
            ) {
                return;
            }

            const mapBuild = this.createBuildNode({
                parent: buildLayer,
                buildData: currentBuild,
            });
            if (mapBuild) {
                void mapBuild.prepareSpriteFrameForDisplay().then(() => {
                    if (
                        !this.isCurrentMapRender(renderVersion) ||
                        !cc.isValid(mapBuild.node, true) ||
                        mapBuild.node.parent !== buildLayer
                    ) {
                        return;
                    }

                    mapBuild.setRenderVisible(true);
                    this.updateRenderVisibility();
                    mapBuild.playBuildCreateFx();
                });
            }
        };
        const mainTouch = this.node.getComponent(MainTouch);
        if (mainTouch) {
            mainTouch.runAfterBuildZoomCompleted(createBuild);
            return;
        }

        createBuild();
    }

    updateBuild(data: BuildData) {
        this.invalidateVisibleBuildQueue();
        const mapBuild = this.getCreatedBuild(data.gitemid);
        if (mapBuild) {
            if (this.isLinearTaskZoomActive() && this.getProtectedMainTaskBuildGitemids().has(data.gitemid)) {
                mapBuild.setRenderVisible(true, false, true);
            }
            mapBuild.updateData(data);
            this.indexBuildNode(mapBuild.node);
            this.updateRenderVisibility();
        }
    }

    updateBuildPosition(data: BuildData) {
        this.invalidateVisibleBuildQueue();
        const mapBuild = this.getCreatedBuild(data.gitemid);
        if (!mapBuild) {
            return;
        }

        mapBuild.updatePosition(data);
        this.indexBuildNode(mapBuild.node);
        this.updateRenderVisibility();
    }

    deleteBuild(data: BuildData) {
        this.invalidateVisibleBuildQueue();
        const mapBuild = this.getCreatedBuild(data.gitemid);
        if (mapBuild) {
            const buildNode = mapBuild.node;
            this.createdBuilds.delete(data.gitemid);
            this.removeBuildCullEntry(buildNode);
            this.visibleBuildNodes.delete(buildNode);
            this.movingBuilds.delete(mapBuild);
            buildNode.destroy();
            this.updateRenderVisibility();
        }
        if (this.activeBuildUpgradeFxGitemids.delete(data.gitemid) && this.activeBuildUpgradeFxGitemids.size === 0) {
            this.refreshMainTaskTargetWithoutCameraFocus();
        }
    }

    public releaseMapTiles(): void {
        if (this.mapLoad) {
            this.mapLoad.releaseAllTiles();
        }
    }

    initData(h: number, w = 0) {
        this.realHeight = h;
        const mapNode = this.node.getChildByName('map');
        const viewNode = mapNode.getChildByName('view');
        const viewWidth = w > 0 ? w : mapNode.width || viewNode.width || this.node.width;
        viewNode.setContentSize(cc.size(viewWidth, this.realHeight));
        mapNode.setContentSize(cc.size(viewWidth, this.realHeight));
        this.loadMap();
    }

    async loadMap() {
        this.entryMapPhase = 'not_started';
        this.entryMapResources.clear();
        this.entryMapLoadedEmitted = false;
        this.entryMapBuildTotal = 0;
        this.entryMapBuildCompleted = 0;
        this.entryMapDecorationTotal = 0;
        this.entryMapDecorationCompleted = 0;
        this.entryMapMissingFrames = 0;
        this.setEntryMapPhase('map_json');
        this.pendingMainOrderReturnGitemid = 0;
        this.unschedule(this.focusNextLongOrder);
        this.activeBuildUpgradeFxGitemids.clear();
        const renderVersion = ++this.mapRenderVersion;
        this.initialBuildingsLoaded = false;
        this.emitUI(UIEventName.Map_BuildingsLoading);
        const mapJson = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Table/Map/1',
            cc.JsonAsset,
        )) as cc.JsonAsset | null;
        if (!mapJson) {
            this.setEntryMapPhase('map_json_missing');
            return;
        }
        let data: MapData;
        // Web 分包的 get/load 返回共享目录中的资源，解析结束时只释放本次读取持有的引用。
        mapJson.addRef();
        try {
            data = this.normalizeMapData(mapJson.json as Record<string, unknown>);
        } finally {
            mapJson.decRef();
        }
        if (!this.isCurrentMapRender(renderVersion)) {
            return;
        }
        await this.renderMap(data, renderVersion);
    }

    private normalizeMapData(raw: Record<string, unknown>): MapData {
        return {
            'id': this.readMapNumber(raw, 'id', 0),
            'version': String(raw['version'] ?? ''),
            'width': this.readMapNumber(raw, 'width', 1),
            'height': this.readMapNumber(raw, 'height', 1),
            'builds': [],
            'paths': this.parseMapPathData(raw['paths']),
            'pathPoints': this.parseMapPathData(raw['pathPoints']),
            'ornaments': this.parseMapOrnaments(raw['ornaments']),
            'areaArr': Array.isArray(raw['areaArr']) ? raw['areaArr'].map(value => Number(value)) : [],
        };
    }

    private readMapNumber(raw: Record<string, unknown>, key: string, fallback: number): number {
        const value = Number(raw[key]);
        return Number.isFinite(value) ? value : fallback;
    }

    private parseMapPathData(raw: unknown): PathData[] {
        if (!Array.isArray(raw)) {
            return [];
        }

        return raw.map(value => {
            const source = value as Record<string, unknown>;
            const path = new PathData();
            path.id = this.readMapNumber(source, 'id', path.id);
            path.sort = this.readMapNumber(source, 'sort', path.sort);
            path.x = this.readMapNumber(source, 'x', path.x);
            path.y = this.readMapNumber(source, 'y', path.y);
            return path;
        });
    }

    private parseMapOrnaments(raw: unknown): OrnamentData[] {
        if (!Array.isArray(raw)) {
            return [];
        }

        return raw.map(value => {
            const source = value as Record<string, unknown>;
            const ornament = new OrnamentData();
            ornament.uid = this.readMapNumber(source, 'uid', ornament.uid);
            ornament.itemid = String(source['itemid'] ?? ornament.itemid);
            ornament.x = this.readMapNumber(source, 'x', ornament.x);
            ornament.y = this.readMapNumber(source, 'y', ornament.y);
            return ornament;
        });
    }

    private async renderMap(mapData: MapData, renderVersion: number): Promise<void> {
        this.currentMapData = mapData;
        this.visibleBuildCreationQueue = [];
        this.visibleBuildCreationPending = false;
        this.visibleBuildQueueNeedsViewPriority = false;
        this.clearAreaResourceReleaseTimers();
        this.clearBuildNodeRecycleState();
        this.buildTemplate = null;
        this.syncMainTaskCursor();
        this.mainTaskHintLayer = null;
        this.mainTaskHintNode = null;
        this.mainTaskHintRequestedVisible = false;
        this.mainTaskHintFrameLoadVersion++;
        this.mainTaskHintFrameLoadPath = null;
        this.mainTaskHintFxLoading = false;
        this.mainTaskHintFxLoadVersion++;
        const previousBuildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (previousBuildLayer && cc.isValid(previousBuildLayer)) {
            previousBuildLayer.children.forEach(node => node.getComponent(MapBuild)?.releaseSpriteFrame());
        }
        // `content` is the outer scroll/camera container. It may contain the
        // expanded left/right/top/bottom edge nodes, so only clear the inner
        // logical map root before rebuilding runtime layers.
        this.mapRoot.removeAllChildren();
        this.clearBuildCullIndex();
        this.resetMapLayoutSize();

        const width = Math.max(1, Math.floor(Number(mapData['width'])));
        const height = Math.max(1, Math.floor(Number(mapData['height'])));
        ServiceLocator.get<IMapService>(ServiceName.Map).setMapSize(width, height);
        const areas = this.createAreasFromStorage(mapData['areaArr'], width, height);
        ServiceLocator.get<IMapService>(ServiceName.Map).setAreas(areas);
        ServiceLocator.get<IMapService>(ServiceName.Map).stepX = GridWidth * BuildScale * 0.5;
        ServiceLocator.get<IMapService>(ServiceName.Map).stepY = GridHeight * BuildScale * 0.5;
        ServiceLocator.get<IMapService>(ServiceName.Map).startY = -GridHeight * BuildScale * 0.5;
        const contentWidth = (width + height) * ServiceLocator.get<IMapService>(ServiceName.Map).stepX + GridWidth;
        const contentHeight = (width + height) * ServiceLocator.get<IMapService>(ServiceName.Map).stepY + GridHeight;
        this.mapContent.setAnchorPoint(0.5, 1);
        this.positionMapEdgeNodes();

        const buildLayer = new cc.Node(MainLayerName.BuildLayer);
        buildLayer.parent = this.mapRoot;
        buildLayer.setAnchorPoint(0.5, 1);
        buildLayer.setPosition(TitleDiffX, TitleDiffY);
        buildLayer.setContentSize(contentWidth, contentHeight);
        buildLayer.zIndex = LayerZIndex.BuildLayer;

        ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer = buildLayer;

        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        this.createMainTaskHintLayer();
        this.setEntryMapPhase('task_info');
        const taskInfoLoaded = taskModel ? await taskModel.waitForMainTaskInfo() : false;
        if (!this.isCurrentMapRender(renderVersion)) {
            return;
        }
        if (!taskInfoLoaded || !cc.isValid(this.node)) {
            if (!taskInfoLoaded && cc.isValid(this.node)) this.setEntryMapPhase('task_info_failed');
            return;
        }

        const mainTouch = this.node.getComponent(MainTouch);
        this.mapContent.scale = mainTouch?.getInitialMapScale() ?? MapScaleConfig.InitialScale;
        this.lastWarnedMapScale = this.mapContent.scale;
        const generator = mapModel.getPendingGeneratorUpgradeTarget();
        const generatorConfig = generator
            ? ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(generator.id)
            : null;
        if (generator && generatorConfig && mainTouch) {
            // 首屏切片和 UIMain_Loaded 都早于部分引导的升级动画。
            this.hasFocusedInitialMainTask = true;
            this.skipNextMainTaskFocus = true;
            mainTouch.focusGuideBuild(generatorConfig, generator.x, generator.y);
        } else {
            this.focusInitialMainTask(mapModel);
            if (!this.hasFocusedInitialMainTask) {
                this.centerMapContent();
            }
        }
        this.mapLoad.initData(this.node.getChildByName('map').getChildByName('view'), this.mapRoot);

        this.getComponent(MapPath).initData(buildLayer, mapData);
        this.mapCloud.initData(this.mapRoot, mapModel.area, taskModel?.getOpenedMiniAreaIds() || []);
        const mapArea = this.getComponent(MapArea);
        if (mapArea) void mapArea.initData();
        void this.mapCloud.syncOpenedAreas(mapModel.area);
        this.updateRenderVisibility();
        void this.loadAndRenderBuildings({ mapData, mapModel, buildLayer, renderVersion }).catch(error => {
            if (!this.isCurrentMapRender(renderVersion) || !cc.isValid(this.node, true)) return;
            ErrorMessage.reportMainEntryError(error, 'main_map');
            console.error('[MainMap] building render failed', error);
            if (this.entryMapLoadedEmitted) return;
            this.resolveInitialBuildingsLoaded();
            this.reportInitialMainEntryProgress(1);
            this.setEntryMapPhase('failed');
            this.entryMapLoadedEmitted = true;
            this.emitUI(UIEventName.UIMain_MapLoaded);
        });
    }

    private async loadAndRenderBuildings(options: RenderBuildingsOptions): Promise<void> {
        this.reportInitialMainEntryProgress(0);
        this.setEntryMapPhase('build_prefab');
        const buildTemplate = await this.loadMapPrefab(MainPrefabPath.MainBuild);
        if (!this.isCurrentMapRender(options.renderVersion) || !cc.isValid(options.buildLayer)) {
            return;
        }

        this.buildTemplate = buildTemplate;
        if (!buildTemplate) {
            this.resolveInitialBuildingsLoaded();
            this.reportInitialMainEntryProgress(1);
            ErrorMessage.reportMainEntryError(new Error('Main building prefab unavailable'), 'main_map');
            this.setEntryMapPhase('failed');
            this.entryMapLoadedEmitted = true;
            this.emitUI(UIEventName.UIMain_MapLoaded);
            return;
        }

        const renderBounds = this.getCurrentRenderBounds();
        const visibleBuilds: BuildData[] = [];
        options.mapModel.builds.forEach(build => {
            const visible = this.isBuildVisible({
                parent: options.buildLayer,
                buildData: build,
                frame: ServiceLocator.get<IMapService>(ServiceName.Map).getBuildFrame(build),
                renderBounds,
            });
            if (visible) {
                visibleBuilds.push(build);
            }
        });
        let totalVisibleSpriteFrameLoads = visibleBuilds.length;
        let completedVisibleSpriteFrameLoads = 0;
        const updateVisibleFrameProgress = (): void => {
            const progress =
                totalVisibleSpriteFrameLoads > 0 ? completedVisibleSpriteFrameLoads / totalVisibleSpriteFrameLoads : 1;
            this.reportInitialMainEntryProgress(0.05 + progress * 0.9);
        };

        this.setEntryMapPhase('decoration_frames');
        const decorations = await this.createDecorationRenderData({
            ornaments: options.mapData['ornaments'] || [],
            buildLayer: options.buildLayer,
            renderBounds,
            renderVersion: options.renderVersion,
            onVisibleFrameCount: count => {
                totalVisibleSpriteFrameLoads += count;
                updateVisibleFrameProgress();
            },
            onVisibleFrameLoaded: () => {
                completedVisibleSpriteFrameLoads++;
                updateVisibleFrameProgress();
            },
        });
        if (!this.isCurrentMapRender(options.renderVersion) || !cc.isValid(options.buildLayer)) {
            return;
        }
        const visibleDecorations = decorations.filter(decoration => decoration.visibleAtStartup);
        const backgroundDecorations = decorations.filter(decoration => !decoration.visibleAtStartup);
        this.setEntryMapPhase('create_build_nodes');
        const visibleMapBuilds = await this.createInitialVisibleBuilds({
            builds: visibleBuilds,
            buildLayer: options.buildLayer,
            renderVersion: options.renderVersion,
            currentArea: options.mapModel.area,
        });
        if (!this.isCurrentMapRender(options.renderVersion) || !cc.isValid(options.buildLayer)) {
            return;
        }
        const visibleDecorationBuilds = this.renderDecorations(options.buildLayer, visibleDecorations);
        const decorationsNeedingFrameLoad = visibleDecorationBuilds.filter(mapBuild => !mapBuild.hasOwnedSpriteFrame());
        this.entryMapBuildTotal = visibleMapBuilds.length;
        totalVisibleSpriteFrameLoads += decorationsNeedingFrameLoad.length;
        this.updateRenderVisibility();
        updateVisibleFrameProgress();
        this.setEntryMapPhase('visible_frames');
        await Promise.all([
            ...visibleMapBuilds.map(async mapBuild => {
                await this.trackEntryMapFrame({
                    kind: 'build',
                    path: mapBuild.getEntrySpriteFramePath(),
                    itemID: '',
                    buildID: mapBuild.getEntryBuildID(),
                    promise: mapBuild.ensureSpriteFrameLoaded(),
                    getState: () => mapBuild.getEntryFrameDiagnostics(),
                });
                if (!this.isCurrentMapRender(options.renderVersion)) return;
                completedVisibleSpriteFrameLoads++;
                updateVisibleFrameProgress();
            }),
            ...visibleDecorationBuilds.map(async mapBuild => {
                const needsFrameLoad = !mapBuild.hasOwnedSpriteFrame();
                await this.trackEntryMapFrame({
                    kind: 'decoration',
                    path: mapBuild.getEntrySpriteFramePath(),
                    itemID: '',
                    promise: mapBuild.ensureSpriteFrameLoaded(),
                    countCompletion: false,
                    getState: () => mapBuild.getEntryFrameDiagnostics(),
                });
                if (!this.isCurrentMapRender(options.renderVersion)) return;
                if (needsFrameLoad) {
                    completedVisibleSpriteFrameLoads++;
                    updateVisibleFrameProgress();
                }
            }),
        ]);
        if (!this.isCurrentMapRender(options.renderVersion) || !cc.isValid(options.buildLayer)) {
            return;
        }
        this.resolveInitialBuildingsLoaded();
        this.reportInitialMainEntryProgress(1);

        void this.playPendingMainOrderBuildFx(options.mapModel);
        void this.playPendingGeneratorUpgradeFx(options.mapModel);
        this.refreshMainTaskTarget();
        if (!this.isCurrentMapRender(options.renderVersion)) {
            return;
        }

        this.setEntryMapPhase('map_loaded');
        this.entryMapLoadedEmitted = true;
        this.emitUI(UIEventName.UIMain_MapLoaded);
        if (this.isCurrentMapRender(options.renderVersion)) {
            await this.renderBackgroundDecorations(backgroundDecorations, options.buildLayer, options.renderVersion);
        }
    }

    public waitForInitialBuildingsReady(): Promise<void> {
        if (this.initialBuildingsLoaded || !cc.isValid(this.node)) {
            return Promise.resolve();
        }
        return new Promise<void>(resolve => this.initialBuildingsResolvers.add(resolve));
    }

    public async waitForInitialViewportReady(onTileProgress?: (progress: number) => void): Promise<void> {
        await this.waitForInitialBuildingsReady();
        if (!this.mapLoad || !cc.isValid(this.mapLoad.node, true)) {
            onTileProgress?.(1);
            return;
        }
        await this.mapLoad.waitForVisibleTilesReady(onTileProgress);
    }

    private resolveInitialBuildingsLoaded(): void {
        this.initialBuildingsLoaded = true;
        this.initialBuildingsResolvers.forEach(resolve => resolve());
        this.initialBuildingsResolvers.clear();
    }

    private async createInitialVisibleBuilds(options: InitialVisibleBuildOptions): Promise<MapBuild[]> {
        const batchSize = 6;
        const sortedBuilds = options.builds.slice().sort((left, right) => {
            const leftArea =
                left.area || ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(left.x, left.y);
            const rightArea =
                right.area || ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(right.x, right.y);
            const leftCurrent = leftArea === options.currentArea ? 0 : 1;
            const rightCurrent = rightArea === options.currentArea ? 0 : 1;
            return leftCurrent - rightCurrent;
        });
        const mapBuilds: MapBuild[] = [];
        this.creatingInitialBuildBatch = true;
        try {
            for (let index = 0; index < sortedBuilds.length; index += batchSize) {
                if (!this.isCurrentMapRender(options.renderVersion) || !cc.isValid(options.buildLayer)) {
                    break;
                }
                const batchEnd = Math.min(index + batchSize, sortedBuilds.length);
                for (let batchIndex = index; batchIndex < batchEnd; batchIndex++) {
                    const mapBuild = this.createBuildNode({
                        parent: options.buildLayer,
                        buildData: sortedBuilds[batchIndex],
                    });
                    if (mapBuild) {
                        mapBuilds.push(mapBuild);
                    }
                }
                this.updateRenderVisibility();
                if (batchEnd < sortedBuilds.length) {
                    await this.waitForNextMapRenderFrame();
                }
            }
        } finally {
            this.creatingInitialBuildBatch = false;
        }
        return mapBuilds;
    }

    private async renderBackgroundDecorations(
        decorations: DecorationRenderData[],
        buildLayer: cc.Node,
        renderVersion: number,
    ): Promise<void> {
        const batchSize = 6;
        for (let index = 0; index < decorations.length;) {
            await this.waitForNextMapRenderFrame();
            if (!this.isCurrentMapRender(renderVersion) || !cc.isValid(buildLayer)) {
                return;
            }
            if (
                this.viewRefreshPending ||
                this.visibleBuildCreationPending ||
                this.isMapZooming() ||
                this.isBuildLayerRefreshPaused()
            ) {
                continue;
            }

            const batchEnd = Math.min(index + batchSize, decorations.length);
            this.renderDecorations(buildLayer, decorations.slice(index, batchEnd));
            index = batchEnd;
            this.updateRenderVisibility();
        }
    }

    private waitForNextMapRenderFrame(): Promise<void> {
        return new Promise<void>(resolve => {
            const finish = (): void => {
                this.pendingMapRenderFrameResolvers.delete(finish);
                resolve();
            };
            this.pendingMapRenderFrameResolvers.add(finish);
            this.scheduleOnce(finish, 0);
        });
    }

    private async createDecorationRenderData(options: {
        ornaments: OrnamentData[];
        buildLayer: cc.Node;
        renderBounds: cc.Rect | null;
        renderVersion: number;
        onVisibleFrameCount?: (count: number) => void;
        onVisibleFrameLoaded?: () => void;
    }): Promise<DecorationRenderData[]> {
        const candidates: Array<Omit<DecorationRenderData, 'frame'>> = [];
        options.ornaments.forEach(ornament => {
            const decoration = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbDecorationByItemId(
                ornament.itemid,
            );
            if (!decoration) {
                return;
            }

            const buildData = new BuildData();
            buildData.id = 0;
            buildData.level = 1;
            buildData.x = ornament.x;
            buildData.y = ornament.y;
            buildData.area = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(ornament.x, ornament.y);
            const visibleAtStartup = this.isBuildVisible({
                parent: options.buildLayer,
                buildData,
                frame: null,
                renderBounds: options.renderBounds,
                lotx: decoration.lotx,
                loty: decoration.loty,
            });
            candidates.push({
                buildData,
                itemID: String(decoration.itemid),
                lotx: decoration.lotx,
                loty: decoration.loty,
                nodeName: `decoration_${ornament.uid}_${ornament.itemid}`,
                visibleAtStartup,
            });
        });

        const visibleCandidates = candidates.filter(candidate => candidate.visibleAtStartup);
        this.entryMapDecorationTotal += visibleCandidates.length;
        options.onVisibleFrameCount?.(visibleCandidates.length);

        return Promise.all(
            candidates.map(async candidate => {
                if (!candidate.visibleAtStartup) {
                    return { ...candidate, frame: null };
                }
                try {
                    const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
                    const frame = await this.trackEntryMapFrame({
                        kind: 'decoration',
                        path: mapService.getDecorationSpriteFramePath(candidate.itemID),
                        itemID: candidate.itemID,
                        promise: mapService.loadDecorationSpriteFrame(candidate.itemID),
                    });
                    if (!this.isCurrentMapRender(options.renderVersion)) {
                        if (frame) frame.decRef();
                        return null;
                    }
                    return { ...candidate, frame };
                } finally {
                    if (this.isCurrentMapRender(options.renderVersion)) {
                        options.onVisibleFrameLoaded?.();
                    }
                }
            }),
        ).then(decorations => decorations.filter((decoration): decoration is DecorationRenderData => !!decoration));
    }

    private reportInitialMainEntryProgress(progress: number): void {
        this.emitUI(UIEventName.UIRoot_MainEntryProgress, {
            source: 'map',
            progress: Math.max(0, Math.min(1, progress)),
        });
    }

    private isBuildVisible(options: BuildVisibilityOptions): boolean {
        if (!options.renderBounds) {
            return false;
        }

        return this.intersectsBounds(this.getBuildBounds(options, true), options.renderBounds);
    }

    private getBuildBounds(options: BuildBoundsOptions, worldSpace: boolean): cc.Rect {
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        const position = mapService.getBuildPosition(options.buildData, options.lotx, options.loty);
        const size = options.frameSize ?? options.frame?.getOriginalSize() ?? this.getBuildFallbackSize(options);
        const templateNode = this.buildTemplate ? this.buildTemplate.data : null;
        const scaleX = templateNode ? templateNode.scaleX : 1;
        const scaleY = templateNode ? templateNode.scaleY : 1;
        const angle = templateNode ? (templateNode.angle * Math.PI) / 180 : 0;
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        const localCorners = [
            cc.v2(-size.width * 0.5 * scaleX, 0),
            cc.v2(size.width * 0.5 * scaleX, 0),
            cc.v2(-size.width * 0.5 * scaleX, size.height * scaleY),
            cc.v2(size.width * 0.5 * scaleX, size.height * scaleY),
        ];
        const corners = localCorners.map(corner => {
            const rotatedX = corner.x * cosine - corner.y * sine;
            const rotatedY = corner.x * sine + corner.y * cosine;
            const point = cc.v2(position.x + rotatedX, position.y + rotatedY);
            return worldSpace ? options.parent.convertToWorldSpaceAR(point) : point;
        });
        const minX = Math.min(...corners.map(point => point.x));
        const minY = Math.min(...corners.map(point => point.y));
        const maxX = Math.max(...corners.map(point => point.x));
        const maxY = Math.max(...corners.map(point => point.y));
        return cc.rect(minX, minY, maxX - minX, maxY - minY);
    }

    private getBuildFallbackSize(options: Pick<BuildBoundsOptions, 'buildData' | 'lotx' | 'loty'>): cc.Size {
        const templateSize = this.buildTemplate?.data.getChildByName('sp')?.getContentSize() || cc.size(552, 424);
        const building = options.buildData.id
            ? (ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(options.buildData.id) as {
                  lotx?: number;
                  loty?: number;
              } | null)
            : null;
        const lotx = options.lotx || building?.lotx || 1;
        const loty = options.loty || building?.loty || 1;
        return cc.size(
            Math.max(templateSize.width, (lotx + loty) * BuildScale * GridWidth),
            Math.max(templateSize.height, (lotx + loty) * BuildScale * GridHeight + 250),
        );
    }

    private intersectsBounds(bounds: cc.Rect, target: cc.Rect): boolean {
        return (
            bounds.x <= target.x + target.width &&
            bounds.x + bounds.width >= target.x &&
            bounds.y <= target.y + target.height &&
            bounds.y + bounds.height >= target.y
        );
    }

    private isCurrentMapRender(renderVersion: number): boolean {
        return (
            !this.exitStarted &&
            !ResManager.Instance?.isExiting &&
            this.mapRenderVersion === renderVersion &&
            cc.isValid(this.node)
        );
    }

    private createMapRoot(): cc.Node {
        const mapRoot = new cc.Node('map');
        mapRoot.parent = this.mapContent;
        mapRoot.setAnchorPoint(0.5, 1);
        mapRoot.setPosition(cc.v2(0, 0));
        return mapRoot;
    }

    private resetMapLayoutSize(): void {
        this.mapContent.setContentSize(MainMapBg.ContentWidth, MainMapBg.ContentHeight);
        this.mapRoot.setContentSize(cc.size(MainMapBg.Width, MainMapBg.Height));
        this.resetMapEdgeSize(
            this.mapContent.getChildByName('left'),
            MainMapBg.EdgeLeftWidth,
            MainMapBg.EdgeLeftHeight,
        );
        this.resetMapEdgeSize(
            this.mapContent.getChildByName('right'),
            MainMapBg.EdgeRightWidth,
            MainMapBg.EdgeRightHeight,
        );
        this.resetMapEdgeSize(this.mapContent.getChildByName('top'), MainMapBg.EdgeTopWidth, MainMapBg.EdgeTopHeight);
        this.resetMapEdgeSize(
            this.mapContent.getChildByName('bottom'),
            MainMapBg.EdgeBottomWidth,
            MainMapBg.EdgeBottomHeight,
        );
    }

    private resetMapEdgeSize(node: cc.Node | null, width: number, height: number): void {
        if (node) {
            node.setContentSize(width, height);
            node.zIndex = LayerZIndex.MapBgLayer;
            const backgroundSprite = node.getComponent(cc.Sprite);
            if (backgroundSprite) {
                backgroundSprite.enabled = false;
            }
        }
    }

    private positionMapEdgeNodes(): void {
        const left = this.mapContent.getChildByName('left');
        const right = this.mapContent.getChildByName('right');
        const top = this.mapContent.getChildByName('top');
        const bottom = this.mapContent.getChildByName('bottom');

        this.mapRoot.setPosition(MainMapBg.MapX, MainMapBg.MapY);

        if (left) {
            left.setPosition(MainMapBg.EdgeLeftX, MainMapBg.EdgeLeftY);
        }
        if (right) {
            right.setPosition(MainMapBg.EdgeRightX, MainMapBg.EdgeRightY);
        }
        if (top) {
            top.setPosition(MainMapBg.EdgeTopX, MainMapBg.EdgeTopY);
        }
        if (bottom) {
            bottom.setPosition(MainMapBg.EdgeBottomX, MainMapBg.EdgeBottomY);
        }
    }

    private createAreasFromStorage(sourceAreas: unknown, widthValue: unknown, heightValue: unknown): AreaData[] {
        const width = Math.max(1, Math.floor(Number(widthValue)) || 1);
        const height = Math.max(1, Math.floor(Number(heightValue)) || 1);
        const total = width * height;
        const areas: AreaData[] = [];

        if (!Array.isArray(sourceAreas)) {
            return areas;
        }

        for (let index = 0; index < total; index++) {
            const area = new AreaData();
            area.id = this.normalizeAreaId(sourceAreas[index]);
            area.x = index % width;
            area.y = Math.floor(index / width);
            areas.push(area);
        }

        return areas;
    }

    private normalizeAreaId(value: unknown): number {
        const id = Math.floor(Number(value));
        if (!Number.isFinite(id)) {
            return 1;
        }
        return Math.floor(cc.misc.clampf(id, 1, 100));
    }

    private createBuildNode(options: CreateBuildNodeOptions): MapBuild | null {
        const {
            parent,
            buildData,
            decorationName,
            staticFrame = null,
            staticLotx = 1,
            staticLoty = 1,
        } = options;
        if (!this.buildTemplate) {
            return null;
        }

        const key = decorationName ?? buildData.gitemid;
        const existing = this.getCreatedBuild(key);
        if (existing) {
            staticFrame?.decRef();
            return existing;
        }
        const buildNode = cc.instantiate(this.buildTemplate);
        buildNode.parent = parent;

        const mapBuild = buildNode.addComponent(MapBuild);
        this.createdBuilds.set(key, mapBuild);
        mapBuild.setRenderVisible(false);
        if (decorationName) {
            buildNode.name = decorationName;
            mapBuild.initStaticDecoration({
                buildData,
                itemID: options.staticItemID || '',
                frame: staticFrame,
                lotx: staticLotx,
                loty: staticLoty,
            });
        } else {
            void mapBuild.updateData(buildData);
        }
        this.indexBuildNode(buildNode);
        const renderVersion = this.mapRenderVersion;
        mapBuild.setSpriteFrameReadyCallback(() => {
            if (!this.isCurrentMapRender(renderVersion) || !cc.isValid(buildNode, true) || buildNode.parent !== parent) {
                return;
            }
            this.indexBuildNode(buildNode);
            const path = mapBuild.getEntrySpriteFramePath();
            const group = path ? this.buildRequestFrameGroups.get(path) : undefined;
            if (
                group &&
                (!group.size || group.size.width !== buildNode.width || group.size.height !== buildNode.height)
            ) {
                // MapBuild 在回调前已按图片原始尺寸更新节点，共用同尺寸图片时无需重排。
                this.visibleBuildQueueViewport = null;
            }
            this.viewRefreshPending = true;
            this.refreshMainTaskHintForLoadedBuild(mapBuild);
        });
        if (parent === ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer) {
            this.requestBuildNodeRecycling(parent);
        }
        return mapBuild;
    }

    private renderDecorations(parent: cc.Node, decorations: DecorationRenderData[]): MapBuild[] {
        return decorations.reduce((mapBuilds: MapBuild[], decoration) => {
            const mapBuild = this.createBuildNode({
                parent,
                buildData: decoration.buildData,
                decorationName: decoration.nodeName,
                staticItemID: decoration.itemID,
                staticFrame: decoration.frame,
                staticLotx: decoration.lotx,
                staticLoty: decoration.loty,
            });
            if (mapBuild) {
                mapBuilds.push(mapBuild);
            } else if (decoration.frame) {
                decoration.frame.decRef();
            }
            return mapBuilds;
        }, []);
    }

    private centerMapContent(): void {
        const scale = this.mapContent.scale;
        const targetY = -(MainMapBg.MapY + MainMapBg.CenterY) * scale;
        this.mapContent.setPosition(cc.v2(0, targetY));
    }

    private focusInitialMainTask(mapModel: MapDataModel, onComplete?: () => void): boolean {
        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        const current = taskModel?.curLineTask;
        const task =
            !taskModel?.isLineTaskFinished() && current?.status === 1 && current.task_id > 0
                ? ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(current.task_id)
                : null;
        const mainTouch = this.node.getComponent(MainTouch);
        const mainTaskGuide = this.node.getComponent(MainTaskGuide);
        if (!task || !mainTouch) {
            return false;
        }

        if (task.cate === MainTaskType.BuyBuild) {
            const target = mainTaskGuide?.resolveTarget(task);
            const build = target
                ? ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(target.buildID)
                : null;
            if (target && build) {
                this.focusedMainTaskID = task.id;
                this.focusedMainTaskGrid = `${target.gridX},${target.gridY}`;
                this.hasFocusedInitialMainTask = true;
                return this.focusMainTaskBuild(
                    {
                        buildID: target.buildID,
                        gridX: target.gridX,
                        gridY: target.gridY,
                    },
                    onComplete,
                );
            }
        }

        if (task.cate === MainTaskType.UpgradeBuild) {
            const target = mainTaskGuide?.resolveUpgradeTarget(task);
            const build = target ? ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(target.id) : null;
            if (target && build) {
                this.focusedMainTaskID = task.id;
                this.focusedMainTaskGrid = `${target.x},${target.y}`;
                this.hasFocusedInitialMainTask = true;
                return this.focusMainTaskBuild(
                    {
                        buildID: target.id,
                        gridX: target.x,
                        gridY: target.y,
                        buildData: target,
                    },
                    onComplete,
                );
            }
        }

        const targetGrid = this.getInitialMainTaskGrid(task, mapModel);
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (!targetGrid || !buildLayer) {
            return false;
        }

        const localPoint = ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(targetGrid.x, targetGrid.y);
        this.focusedMainTaskID = task.id;
        this.focusedMainTaskGrid = `${targetGrid.x},${targetGrid.y}`;
        this.hasFocusedInitialMainTask = true;
        if (onComplete) {
            mainTouch.focusGuideLayerPointAnimated(buildLayer, localPoint, onComplete);
        } else {
            mainTouch.focusGuideLayerPoint(buildLayer, localPoint);
        }
        return true;
    }

    private focusMainTaskBuild(options: MainTaskBuildFocusOptions, onComplete?: () => void): boolean {
        const mainTouch = this.node.getComponent(MainTouch);
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (!mainTouch || !buildLayer) {
            return false;
        }

        const focusPoint = this.getMainTaskBuildFocusPoint(options, buildLayer);
        if (onComplete) {
            mainTouch.focusGuideLayerPointAnimated(buildLayer, focusPoint, onComplete);
        } else {
            mainTouch.focusGuideLayerPoint(buildLayer, focusPoint);
        }
        return true;
    }

    private getMainTaskBuildFocusPoint(options: MainTaskBuildFocusOptions, buildLayer: cc.Node): cc.Vec2 {
        this.wakeMainTaskTargetBuild(options, buildLayer);

        const buildData = options.buildData || new BuildData();
        if (!options.buildData) {
            buildData.id = options.buildID;
            buildData.level = 1;
            buildData.x = options.gridX;
            buildData.y = options.gridY;
        }
        const frame = ServiceLocator.get<IMapService>(ServiceName.Map).getBuildFrame(buildData);
        const buildPosition = ServiceLocator.get<IMapService>(ServiceName.Map).getBuildPosition(buildData);
        const frameHeight = frame
            ? frame.getOriginalSize().height
            : this.getBuildFallbackSize({ buildData }).height;
        const focusPoint = cc.v2(buildPosition.x, buildPosition.y + frameHeight * 0.5);
        return focusPoint;
    }

    private wakeMainTaskTargetBuild(options: MainTaskBuildFocusOptions, buildLayer: cc.Node): void {
        const targetGitemid = options.buildData?.gitemid || 0;
        const targetNode =
            (targetGitemid > 0 ? MapBuild.findNodeByUid(buildLayer, targetGitemid) : undefined) ||
            buildLayer.children.find(node => {
                const buildData = node.getComponent(MapBuild)?.getData();
                return (
                    buildData?.id === options.buildID && buildData.x === options.gridX && buildData.y === options.gridY
                );
            });
        targetNode?.getComponent(MapBuild)?.setRenderVisible(true);
    }

    private focusCurrentMainTask(): void {
        if (this.areaUnlockSequenceActive) {
            return;
        }
        if (this.pendingAreaUnlockTaskFocus) {
            this.refreshMainTaskTarget();
            return;
        }

        if (this.skipNextMainTaskFocus) {
            this.skipNextMainTaskFocus = false;
            return;
        }

        if (this.deferMainTaskRefreshDuringBuildProgress()) {
            return;
        }

        if (this.activeBuildUpgradeFxGitemids.size > 0) {
            this.hideMainTaskHint();
            return;
        }

        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (!mapModel) {
            return;
        }

        if (this.focusInitialMainTask(mapModel)) {
            this.mapLoad.releaseOffscreenPreloadedTiles();
        }
    }

    private getInitialMainTaskGrid(task: TBLineTask, mapModel: MapDataModel): cc.Vec2 | null {
        if (task.cate === MainTaskType.BuyArea) {
            return ServiceLocator.get<IMapService>(ServiceName.Map).getAreaCenterGrid(task.value);
        }

        for (const position of task.pos.split(';')) {
            const [rawX, rawY] = position.split(',');
            const x = Number(rawX);
            const y = Number(rawY);
            if (!Number.isFinite(x) || !Number.isFinite(y)) {
                continue;
            }

            const areaID = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(x, y);
            if (areaID > 0 && areaID !== 99) {
                return cc.v2(x, y);
            }
        }

        const taskBuildIds = task.Building || [];
        const existingBuild = mapModel.builds.find(build => taskBuildIds.indexOf(build.id) >= 0);
        return existingBuild ? cc.v2(existingBuild.x, existingBuild.y) : null;
    }

    private createMainTaskHintLayer(): void {
        const layer = new cc.Node('mainTaskHintLayer');
        layer.parent = this.mapRoot;
        layer.setAnchorPoint(0.5, 1);
        layer.setPosition(TitleDiffX, TitleDiffY);
        layer.setContentSize(cc.size(MainMapBg.Width, MainMapBg.Height));
        layer.zIndex = LayerZIndex.MapWorldLayer + 1;
        this.mainTaskHintLayer = layer;
    }

    private refreshMainTaskTarget(): void {
        this.refreshMainTaskTargetInternal(true);
    }

    private refreshMainTaskTargetWithoutCameraFocus(): void {
        this.refreshMainTaskTargetInternal(false);
    }

    private refreshMainTaskTargetInternal(allowCameraFocus: boolean): void {
        if (this.areaUnlockSequenceActive) {
            return;
        }

        if (
            this.pendingBuildProgressRestore?.phase === 'waitingReward' ||
            this.pendingBuildProgressRestore?.phase === 'waitingCamera'
        ) {
            return;
        }
        if (this.deferMainTaskRefreshDuringBuildProgress()) {
            return;
        }

        if (this.activeBuildUpgradeFxGitemids.size > 0) {
            this.hideMainTaskHint();
            return;
        }

        if (!this.mainTaskHintLayer || !this.buildTemplate) {
            if (this.pendingAreaUnlockTaskFocus) {
                return;
            }
            this.restorePendingBuildProgress();
            return;
        }

        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        const current = taskModel?.curLineTask;
        const lineTaskFinished = taskModel?.isLineTaskFinished() || false;
        const task =
            !lineTaskFinished && current?.status === 1 && current.task_id > 0
                ? ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(current.task_id)
                : null;
        if (!allowCameraFocus && task) {
            const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel | null;
            const grid = mapModel ? this.getInitialMainTaskGrid(task, mapModel) : null;
            this.focusedMainTaskID = task.id;
            this.focusedMainTaskGrid = grid ? `${grid.x},${grid.y}` : '';
            this.hasFocusedInitialMainTask = true;
        }
        if (this.pendingAreaUnlockTaskFocus && this.areaUnlockRequestedTaskID > 0) {
            const hasNextActiveTask =
                !lineTaskFinished && current?.status === 1 && current.task_id !== this.areaUnlockRequestedTaskID;
            if (!hasNextActiveTask) {
                if (taskModel?.isLineTaskFinished()) {
                    this.pendingAreaUnlockTaskFocus = false;
                    this.areaUnlockRequestedTaskID = 0;
                    this.endAreaUnlockPopupSleep();
                } else {
                    return;
                }
            }
        } else if (this.pendingAreaUnlockTaskFocus && !task && taskModel?.isLineTaskFinished()) {
            this.pendingAreaUnlockTaskFocus = false;
            this.areaUnlockRequestedTaskID = 0;
            this.endAreaUnlockPopupSleep();
        }
        if (allowCameraFocus && task && this.pendingAreaUnlockTaskFocus) {
            this.pendingAreaUnlockTaskFocus = false;
            this.areaUnlockRequestedTaskID = 0;
            this.clearMainTaskHint();
            const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
            this.playMainTaskCameraFocus(
                onCameraComplete => this.focusInitialMainTask(mapModel, onCameraComplete),
                () => {
                    this.endAreaUnlockPopupSleep();
                    if (this.pendingBuildProgressRestore) {
                        this.hasPendingMainTaskRefresh = true;
                        return;
                    }
                    this.refreshMainTaskTarget();
                },
            );
            return;
        }
        if (allowCameraFocus && !this.hasFocusedInitialMainTask && task) {
            const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
            this.playMainTaskCameraFocus(
                onCameraComplete => this.focusInitialMainTask(mapModel, onCameraComplete),
                () => this.refreshMainTaskTarget(),
            );
            return;
        }
        this.restorePendingBuildProgress();
        const guide = this.node.getComponent(MainTaskGuide);
        if (
            !task ||
            this.shouldHideMainTaskHintForNewPlayerGuide(task) ||
            (task.cate !== MainTaskType.BuyBuild && task.cate !== MainTaskType.UpgradeBuild) ||
            guide?.isBuyBuildStrongGuideActive() ||
            guide?.isUpgradeGuideActive()
        ) {
            this.clearMainTaskHint();
            return;
        }

        if (task.cate === MainTaskType.BuyBuild) {
            const target = guide?.resolveTarget(task);
            if (!target || !taskModel) {
                this.clearMainTaskHint();
                return;
            }

            this.focusAndShowMainTaskHint({
                task,
                taskModel,
                buildID: target.buildID,
                gridX: target.gridX,
                gridY: target.gridY,
            });
            return;
        }

        const targetBuild = guide?.resolveUpgradeTarget(task);
        if (!targetBuild || !taskModel) {
            this.clearMainTaskHint();
            return;
        }

        this.focusAndShowMainTaskHint({
            task,
            taskModel,
            buildID: targetBuild.id,
            gridX: targetBuild.x,
            gridY: targetBuild.y,
            buildData: targetBuild,
        });
    }

    private onBuildProgressStarted(): void {
        this.pendingBuildProgressRestore = null;
        this.isBuildProgressActive = true;
    }

    private onBuildProgressRestoreRequested(request: BuildProgressRestoreRequest): void {
        if (!this.isBuildProgressActive || this.pendingBuildProgressRestore) {
            return;
        }

        const state: BuildProgressRestoreState = {
            ...request,
            phase: 'waitingTask',
            rewardPresentationFinished: false,
            cameraFinished: false,
            miniAreaRevealStarted: false,
            miniAreaRevealFinished: false,
        };
        this.pendingBuildProgressRestore = state;
        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        if (!taskModel) {
            this.restorePendingBuildProgress();
            return;
        }
        if (taskModel.curLineTask.task_id !== request.taskID) {
            this.onBuildTaskRewardSuccess();
            return;
        }
        void taskModel.waitForMainTaskInfo().then(succeeded => {
            if (!cc.isValid(this.node) || this.pendingBuildProgressRestore !== state || state.phase !== 'waitingTask') {
                return;
            }
            if (!succeeded) {
                this.restorePendingBuildProgress();
                return;
            }
            if (taskModel.curLineTask.task_id === request.taskID) {
                if (taskModel.curLineTask.status !== 2) {
                    this.restorePendingBuildProgress();
                }
                return;
            }
            this.onBuildTaskRewardSuccess();
        });
    }

    private onBuildTaskRewardSuccess(): void {
        const state = this.pendingBuildProgressRestore;
        if (!state) {
            this.revealCompletedMiniAreasWhenReady();
            return;
        }
        if (state.phase !== 'waitingTask') {
            return;
        }

        state.phase = 'waitingReward';
        this.node.getComponent(MainTouch)?.setMainTaskCameraFocusLocked(true);
        this.hasPendingMainTaskRefresh = false;
        state.onRewardReady();
        if (state.rewardPresentationFinished) {
            this.onBuildTaskRewardPresentationFinished();
        }
    }

    private onBuildTaskRewardPresentationFinished(): void {
        const state = this.pendingBuildProgressRestore;
        if (!state) {
            this.revealCompletedMiniAreasWhenReady();
            return;
        }
        if (state.phase === 'waitingTask') {
            state.rewardPresentationFinished = true;
            return;
        }
        if (state.phase !== 'waitingReward') {
            return;
        }

        state.phase = 'waitingCamera';
        this.hasPendingMainTaskRefresh = true;
        state.onRestore();
    }

    private startBuildProgressMiniAreaReveal(state: BuildProgressRestoreState): void {
        if (state.miniAreaRevealStarted) {
            return;
        }

        state.miniAreaRevealStarted = true;
        const mapArea = this.node.getComponent(MapArea);
        const revealPromise = mapArea ? mapArea.playCompletedMiniAreaReveal() : Promise.resolve();
        void revealPromise.then(
            () => {
                if (!cc.isValid(this.node) || this.pendingBuildProgressRestore !== state) {
                    return;
                }
                state.miniAreaRevealFinished = true;
                this.completeBuildProgressRestoreIfReady(state);
            },
            () => {
                if (!cc.isValid(this.node) || this.pendingBuildProgressRestore !== state) {
                    return;
                }
                state.miniAreaRevealFinished = true;
                this.completeBuildProgressRestoreIfReady(state);
            },
        );
    }

    private completeBuildProgressRestoreIfReady(state: BuildProgressRestoreState): void {
        if (
            this.pendingBuildProgressRestore !== state ||
            state.phase !== 'waitingCamera' ||
            !state.cameraFinished ||
            !state.miniAreaRevealFinished
        ) {
            return;
        }

        this.pendingBuildProgressRestore = null;
        this.isBuildProgressActive = false;
        this.visibleBuildCreationPending = true;
        this.node.getComponent(MainTouch)?.setMainTaskCameraFocusLocked(false);
        this.hasPendingMainTaskRefresh = false;
        this.refreshMainTaskTargetWithoutCameraFocus();
        this.endMainTaskFocusPopupSleep();
    }

    private onBuildTaskRewardFailed(): void {
        this.restorePendingBuildProgress();
    }

    private restorePendingBuildProgress(): void {
        const request = this.pendingBuildProgressRestore;
        this.pendingBuildProgressRestore = null;
        request?.onRestore();
    }

    private onBuildProgressFinished(): void {
        const state = this.pendingBuildProgressRestore;
        if (state?.phase === 'waitingCamera') {
            state.cameraFinished = true;
            this.node.getComponent(MainTouch)?.setMainTaskCameraFocusLocked(true);
            this.startMainTaskFocusPopupSleep();
            this.startBuildProgressMiniAreaReveal(state);
            this.completeBuildProgressRestoreIfReady(state);
            return;
        }

        this.pendingBuildProgressRestore = null;
        this.isBuildProgressActive = false;
        this.visibleBuildCreationPending = true;
        this.node.getComponent(MainTouch)?.setMainTaskCameraFocusLocked(false);
        if (!this.hasPendingMainTaskRefresh) {
            this.revealCompletedMiniAreasWhenReady();
            return;
        }

        this.hasPendingMainTaskRefresh = false;
        this.refreshMainTaskTarget();
        this.revealCompletedMiniAreasWhenReady();
    }

    private revealCompletedMiniAreasWhenReady(): void {
        if (this.isBuildProgressActive || this.mainTaskFocusPopupSleepOwned) return;
        const mapArea = this.node.getComponent(MapArea);
        if (mapArea) void mapArea.playCompletedMiniAreaReveal();
    }

    private deferMainTaskRefreshDuringBuildProgress(): boolean {
        if (!this.isBuildProgressActive) {
            return false;
        }

        this.hasPendingMainTaskRefresh = true;
        return true;
    }

    private focusAndShowMainTaskHint(options: MainTaskHintOptions): void {
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(options.buildID);
        if (!build) {
            this.clearMainTaskHint();
            return;
        }

        const gridKey = `${options.gridX},${options.gridY}`;
        if (this.focusedMainTaskID !== options.task.id || this.focusedMainTaskGrid !== gridKey) {
            this.clearMainTaskHint();
            this.focusedMainTaskID = options.task.id;
            this.focusedMainTaskGrid = gridKey;
            this.hasFocusedInitialMainTask = true;
            this.showMainTaskHint(options);
            return;
        }

        if (this.mainTaskCameraFocusActive) {
            return;
        }
        this.showMainTaskHint(options);
    }

    private playMainTaskCameraFocus(startFocus: (onComplete: () => void) => boolean, onComplete: () => void): void {
        this.cancelMainTaskCameraFocus(true);
        const requestVersion = ++this.mainTaskFocusRequestVersion;
        this.startMainTaskCameraFocus(startFocus, onComplete, requestVersion);
    }

    private startMainTaskCameraFocus(
        startFocus: (onComplete: () => void) => boolean,
        onComplete: () => void,
        requestVersion: number,
    ): void {
        if (requestVersion !== this.mainTaskFocusRequestVersion || !cc.isValid(this.node)) {
            return;
        }

        this.startMainTaskFocusPopupSleep();
        this.mainTaskCameraFocusActive = true;
        this.node.getComponent(MainTouch)?.setMainTaskCameraFocusLocked(true);
        let focusStartResolved = false;
        let focusAccepted = false;
        let cameraFinished = false;
        let miniAreaRevealStarted = false;
        let miniAreaRevealComplete = false;
        let completionSent = false;
        const completeAfterFocusAndReveal = (): void => {
            if (
                !focusStartResolved ||
                !cameraFinished ||
                !miniAreaRevealComplete ||
                completionSent ||
                requestVersion !== this.mainTaskFocusRequestVersion ||
                !cc.isValid(this.node)
            ) {
                return;
            }
            completionSent = true;
            this.mainTaskCameraFocusActive = false;
            try {
                if (focusAccepted) onComplete();
            } finally {
                if (!this.mainTaskCameraFocusActive) {
                    this.node.getComponent(MainTouch)?.setMainTaskCameraFocusLocked(false);
                    this.endMainTaskFocusPopupSleep();
                }
            }
        };
        const onMiniAreaRevealFinished = (): void => {
            if (requestVersion !== this.mainTaskFocusRequestVersion || !cc.isValid(this.node)) {
                return;
            }
            miniAreaRevealComplete = true;
            completeAfterFocusAndReveal();
        };
        const startMiniAreaRevealAfterFocus = (): void => {
            if (
                !focusStartResolved ||
                !cameraFinished ||
                miniAreaRevealStarted ||
                requestVersion !== this.mainTaskFocusRequestVersion ||
                !cc.isValid(this.node)
            ) {
                return;
            }

            miniAreaRevealStarted = true;
            const mapArea = this.node.getComponent(MapArea);
            const revealPromise = mapArea ? mapArea.playCompletedMiniAreaReveal() : Promise.resolve();
            void revealPromise.then(onMiniAreaRevealFinished, onMiniAreaRevealFinished);
        };

        const beginCameraFocus = (): void => {
            if (requestVersion !== this.mainTaskFocusRequestVersion || !cc.isValid(this.node)) {
                return;
            }

            focusAccepted = startFocus(() => {
                cameraFinished = true;
                this.mapLoad?.releaseOffscreenPreloadedTiles();
                startMiniAreaRevealAfterFocus();
            });
            focusStartResolved = true;
            if (!focusAccepted) {
                cameraFinished = true;
            }
            startMiniAreaRevealAfterFocus();
            completeAfterFocusAndReveal();
        };
        const mapArea = this.node.getComponent(MapArea);
        const pendingMiniAreaReveal = mapArea ? mapArea.waitForPendingMiniAreaReveal() : Promise.resolve();
        void pendingMiniAreaReveal.then(beginCameraFocus, beginCameraFocus);
    }

    private cancelMainTaskCameraFocus(keepPopupSleep = false): void {
        this.mainTaskFocusRequestVersion++;
        this.mainTaskCameraFocusActive = false;
        this.node.getComponent(MainTouch)?.cancelGuideCameraAnimation();
        this.node.getComponent(MainTouch)?.setMainTaskCameraFocusLocked(false);
        if (!keepPopupSleep) {
            this.endMainTaskFocusPopupSleep();
        }
    }

    private startMainTaskFocusPopupSleep(): void {
        if (this.mainTaskFocusPopupSleepOwned || !UIManager.Instance) {
            return;
        }

        UIManager.Instance.startPopSleep();
        this.mainTaskFocusPopupSleepOwned = true;
    }

    private endMainTaskFocusPopupSleep(): void {
        if (!this.mainTaskFocusPopupSleepOwned) {
            return;
        }

        this.mainTaskFocusPopupSleepOwned = false;
        UIManager.Instance?.endPopSleep();
    }

    private onAreaUnlockRequested(): void {
        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        this.beginAreaUnlockSequence(taskModel?.curLineTask.task_id || 0);
    }

    private onAreaUnlockFxStarted(): void {
        this.beginAreaUnlockSequence();
    }

    private beginAreaUnlockSequence(taskID = 0): void {
        if (this.areaUnlockSequenceActive) {
            return;
        }

        this.areaUnlockSequenceActive = true;
        this.areaUnlockRequestedTaskID = taskID;
        this.startAreaUnlockPopupSleep();
        this.cancelMainTaskCameraFocus();
        this.hasFocusedInitialMainTask = false;
        this.focusedMainTaskID = 0;
        this.focusedMainTaskGrid = '';
        this.pendingAreaUnlockTaskFocus = true;
    }

    private onAreaUnlockFxFinished(): void {
        this.finishAreaUnlockSequence();
    }

    private onAreaUnlockBuyFailed(): void {
        this.areaUnlockRequestedTaskID = 0;
        this.finishAreaUnlockSequence(true);
    }

    private finishAreaUnlockSequence(focusCurrentTask = false): void {
        if (!this.areaUnlockSequenceActive) {
            return;
        }

        this.areaUnlockSequenceActive = false;
        if (focusCurrentTask) {
            this.refreshMainTaskTarget();
            return;
        }

        this.waitForAreaUnlockTaskRefresh();
    }

    private waitForAreaUnlockTaskRefresh(): void {
        const taskID = this.areaUnlockRequestedTaskID;
        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        if (!this.pendingAreaUnlockTaskFocus) {
            return;
        }

        const refreshTaskWithoutCameraFocus = (): void => {
            if (
                !cc.isValid(this.node) ||
                this.areaUnlockSequenceActive ||
                !this.pendingAreaUnlockTaskFocus ||
                this.areaUnlockRequestedTaskID !== taskID
            ) {
                return;
            }

            this.pendingAreaUnlockTaskFocus = false;
            this.areaUnlockRequestedTaskID = 0;
            this.refreshMainTaskTargetWithoutCameraFocus();
            const mapArea = this.node.getComponent(MapArea);
            const revealPromise = mapArea ? mapArea.playCompletedMiniAreaReveal() : Promise.resolve();
            void revealPromise.then(
                () => this.endAreaUnlockPopupSleep(),
                () => this.endAreaUnlockPopupSleep(),
            );
        };

        if (taskID <= 0 || !taskModel) {
            refreshTaskWithoutCameraFocus();
            return;
        }

        void taskModel.waitForMainTaskInfo().then(refreshTaskWithoutCameraFocus);
    }

    private startAreaUnlockPopupSleep(): void {
        if (this.areaUnlockPopupSleepOwned || !UIManager.Instance) {
            return;
        }

        UIManager.Instance.startPopSleep();
        this.areaUnlockPopupSleepOwned = true;
    }

    private endAreaUnlockPopupSleep(): void {
        if (!this.areaUnlockPopupSleepOwned) {
            return;
        }

        this.areaUnlockPopupSleepOwned = false;
        UIManager.Instance?.endPopSleep();
    }

    private showMainTaskHint(options: MainTaskHintOptions): void {
        if (this.activeBuildUpgradeFxGitemids.size > 0) {
            this.hideMainTaskHint();
            return;
        }

        if (options.taskModel.isLineTaskFinished()) {
            this.clearMainTaskHint();
            return;
        }

        if (this.shouldHideMainTaskHintForNewPlayerGuide(options.task)) {
            this.hideMainTaskHint();
            return;
        }

        const { task, taskModel, buildID, gridX, gridY } = options;
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        const hintLayer = this.mainTaskHintLayer;
        const loadingTemplate = this.buildTemplate?.data?.getChildByName('loading');
        if (!buildLayer || !hintLayer || !loadingTemplate) {
            return;
        }

        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        const shouldShowQuan = task.cate === MainTaskType.BuyBuild;
        const buildData = options.buildData || new BuildData();
        if (!options.buildData) {
            buildData.id = buildID;
            buildData.level = 1;
            buildData.x = gridX;
            buildData.y = gridY;
            buildData.area = mapService.getAreaByGrid(gridX, gridY);
        }
        const resourcePath = mapService.getBuildSpriteFramePath(buildData);
        const loadedFrame = mapService.getBuildFrame(buildData);
        const taskTargetFrame =
            !loadedFrame && resourcePath ? mapService.acquireTaskTargetSpriteFrame(resourcePath) : null;
        const frame = loadedFrame || taskTargetFrame;
        if (!frame && resourcePath) {
            this.waitForMainTaskHintFrame(options, resourcePath);
            return;
        }
        if (this.mainTaskHintFrameLoadPath) {
            this.mainTaskHintFrameLoadVersion++;
            this.mainTaskHintFrameLoadPath = null;
        }
        const frameHeight = frame
            ? frame.getOriginalSize().height
            : this.getBuildFallbackSize({ buildData }).height;
        if (taskTargetFrame) {
            taskTargetFrame.decRef();
        }

        if (!this.mainTaskHintNode || !cc.isValid(this.mainTaskHintNode)) {
            this.mainTaskHintNode = cc.instantiate(loadingTemplate);
            this.mainTaskHintNode.parent = hintLayer;
            this.mainTaskHintPercentLayout = this.createMainTaskHintPercentLayout(this.mainTaskHintNode);
            const hintScaleRatio = MapScaleConfig.MainTaskHintScaleRatio;
            this.mainTaskHintNode.setScale(
                this.mainTaskHintNode.scaleX * hintScaleRatio,
                this.mainTaskHintNode.scaleY * hintScaleRatio,
            );
            const eventNode = this.mainTaskHintNode.getChildByName('event');
            if (eventNode) {
                if (!eventNode.getComponent(cc.BlockInputEvents)) {
                    eventNode.addComponent(cc.BlockInputEvents);
                }
                eventNode.on('click', this.onMainTaskHintClick, this);
            }
        }
        const shouldPlayHintFx = !this.mainTaskHintRequestedVisible;
        const position = mapService.getBuildPosition(buildData);
        const buildCenterWorldPosition = buildLayer.convertToWorldSpaceAR(
            cc.v2(position.x, position.y + frameHeight * 0.5),
        );
        const buildCenterHintPosition = hintLayer.convertToNodeSpaceAR(buildCenterWorldPosition);
        const quanNode = this.mainTaskHintNode.getChildByName('quan');
        if (quanNode) {
            quanNode.active = shouldShowQuan;
        }
        if (shouldShowQuan && quanNode) {
            const hintWorldPosition = this.mainTaskHintNode.convertToWorldSpaceAR(cc.v2(0, 0));
            const quanWorldPosition = quanNode.convertToWorldSpaceAR(cc.v2(0, 0));
            const rootWorldPosition = cc.v2(
                buildCenterWorldPosition.x - (quanWorldPosition.x - hintWorldPosition.x),
                buildCenterWorldPosition.y - (quanWorldPosition.y - hintWorldPosition.y),
            );
            this.mainTaskHintNode.setPosition(hintLayer.convertToNodeSpaceAR(rootWorldPosition));
        } else {
            this.mainTaskHintNode.setPosition(buildCenterHintPosition.x, buildCenterHintPosition.y + frameHeight * 0.5);
        }
        this.mainTaskHintRequestedVisible = true;
        this.updateMainTaskHintVisibility();
        this.syncMainTaskCursor(true);
        if (shouldPlayHintFx && shouldShowQuan && this.mainTaskHintNode.active) {
            this.showMainTaskHintFx();
        }

        const numNode = this.mainTaskHintPercentLayout?.numNode;
        const label = numNode
            ?.getComponents(cc.Component)
            .find(component => typeof (component as cc.Component & { string?: unknown }).string === 'string') as
            | MainTaskHintTextLabel
            | undefined;
        if (label) {
            const needGold = taskModel.getLineTaskNeedGold(task);
            if (!Number.isFinite(needGold)) {
                console.error('[MainTaskHint] invalid need gold', task.id, needGold);
            }
            const currentGold = taskModel.getCurrentLineTaskGold();
            label.string = `${util.formatToWan(Math.max(0, Math.round(currentGold)))}/${util.formatToWan(
                Math.max(0, Math.round(needGold)),
            )}`;
            this.updateMainTaskHintPercentLayout(label);
        }
    }

    private waitForMainTaskHintFrame(options: MainTaskHintOptions, resourcePath: string): void {
        if (this.mainTaskHintFrameLoadPath === resourcePath) {
            return;
        }

        const loadVersion = ++this.mainTaskHintFrameLoadVersion;
        this.mainTaskHintFrameLoadPath = resourcePath;
        this.hideMainTaskHint();
        const gridKey = `${options.gridX},${options.gridY}`;
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        void mapService.preloadTaskTargetSpriteFrame(resourcePath).then(() => {
            if (loadVersion !== this.mainTaskHintFrameLoadVersion || this.mainTaskHintFrameLoadPath !== resourcePath) {
                return;
            }

            this.mainTaskHintFrameLoadPath = null;
            if (
                this.exitStarted ||
                !cc.isValid(this.node, true) ||
                this.focusedMainTaskID !== options.task.id ||
                this.focusedMainTaskGrid !== gridKey
            ) {
                return;
            }

            const spriteFrame = mapService.acquireTaskTargetSpriteFrame(resourcePath);
            if (!spriteFrame) {
                return;
            }
            spriteFrame.decRef();
            this.showMainTaskHint(options);
        });
    }

    private createMainTaskHintPercentLayout(hintNode: cc.Node): MainTaskHintPercentLayout | null {
        const percentNode = hintNode.getChildByName('percent');
        const goldNode = percentNode?.getChildByName('gold');
        const numNode = percentNode?.getChildByName('num');
        if (!percentNode || !goldNode || !numNode) {
            return null;
        }

        const goldLeft = goldNode.x - goldNode.width * goldNode.anchorX;
        const goldRight = goldNode.x + goldNode.width * (1 - goldNode.anchorX);
        const numLeft = numNode.x - numNode.width * numNode.anchorX;
        const numRight = numNode.x + numNode.width * (1 - numNode.anchorX);
        const groupLeft = Math.min(goldLeft, numLeft);
        const groupRight = Math.max(goldRight, numRight);
        const groupWidth = groupRight - groupLeft;

        return {
            percentNode,
            goldNode,
            numNode,
            goldWidth: goldNode.width,
            horizontalGap: Math.max(0, numLeft - goldRight),
            horizontalPadding: Math.max(0, percentNode.width - groupWidth),
            groupCenterX: (groupLeft + groupRight) * 0.5,
        };
    }

    private updateMainTaskHintPercentLayout(label: MainTaskHintTextLabel): void {
        const layout = this.mainTaskHintPercentLayout;
        if (!layout || !cc.isValid(layout.percentNode) || !cc.isValid(layout.goldNode) || !cc.isValid(layout.numNode)) {
            return;
        }

        const font = label.font as
            | (cc.BitmapFont & { fontSize?: number; _fontDefDictionary?: MainTaskHintFontDictionary })
            | undefined;
        const fontDictionary = font?._fontDefDictionary;
        let textWidth = 0;
        if (fontDictionary && label.fontSize) {
            const sourceFontSize = font.fontSize && font.fontSize > 0 ? font.fontSize : label.fontSize;
            const fontScale = label.fontSize / sourceFontSize;
            for (let index = 0; index < label.string.length; index++) {
                const letter = fontDictionary.getLetterDefinitionForChar(label.string.charAt(index));
                if (!letter) {
                    textWidth = layout.numNode.width;
                    break;
                }
                textWidth += letter.xAdvance * fontScale;
            }
            textWidth += Math.max(0, label.string.length - 1) * (label.spacingX || 0);
        } else {
            textWidth = layout.numNode.width;
        }

        const totalWidth = layout.goldWidth + layout.horizontalGap + textWidth;
        const groupLeft = layout.groupCenterX - totalWidth * 0.5;
        layout.numNode.width = textWidth;
        layout.goldNode.x = groupLeft + layout.goldWidth * layout.goldNode.anchorX;
        layout.numNode.x = groupLeft + layout.goldWidth + layout.horizontalGap + textWidth * layout.numNode.anchorX;
        layout.percentNode.width = totalWidth + layout.horizontalPadding;
    }

    private hideMainTaskHint(): void {
        this.mainTaskHintRequestedVisible = false;
        if (this.mainTaskHintNode && cc.isValid(this.mainTaskHintNode)) {
            this.mainTaskHintNode.active = false;
        }
        this.syncMainTaskCursor();
    }

    private onBuildModeChanged(active: boolean): void {
        this.buildModeActive = active;
        this.updateMainTaskHintVisibility();
    }

    public isBuildUpgradeFxPlaying(): boolean {
        return this.activeBuildUpgradeFxGitemids.size > 0;
    }

    private onBuildUpgradeFxStarted(data: { gitemid?: number } | null): void {
        const gitemid = Number(data?.gitemid) || 0;
        if (gitemid <= 0) {
            return;
        }

        this.activeBuildUpgradeFxGitemids.add(gitemid);
        this.hideMainTaskHint();
    }

    private onBuildUpgradeFxFinished(data: { gitemid?: number } | null): void {
        const gitemid = Number(data?.gitemid) || 0;
        if (gitemid <= 0 || !this.activeBuildUpgradeFxGitemids.delete(gitemid)) {
            return;
        }

        // 换图时建筑可能仍在特效层，回到建筑层后再按最终尺寸入桶。
        const build = this.getCreatedBuild(gitemid);
        if (build && !this.exitStarted) {
            this.indexBuildNode(build.node);
            this.viewRefreshPending = true;
        }
        if (this.activeBuildUpgradeFxGitemids.size === 0 && !this.exitStarted) {
            this.refreshMainTaskTargetWithoutCameraFocus();
        }
    }

    private updateMainTaskHintVisibility(): void {
        const hintNode = this.mainTaskHintNode;
        if (!hintNode || !cc.isValid(hintNode)) {
            return;
        }

        const shouldBeVisible = this.mainTaskHintRequestedVisible && !this.buildModeActive;
        if (hintNode.active !== shouldBeVisible) {
            hintNode.active = shouldBeVisible;
            this.syncMainTaskCursor();
        }
    }

    private syncMainTaskCursor(forceRefresh: boolean = false): void {
        const hintNode = this.mainTaskHintNode;
        const targetNode = hintNode && cc.isValid(hintNode) && hintNode.activeInHierarchy ? hintNode : null;
        this.node.getComponent(MapCursor)?.setTaskHintNode(targetNode, forceRefresh);
    }

    private showMainTaskHintFx(): void {
        const hintNode = this.mainTaskHintNode;
        const quanNode = hintNode?.getChildByName('quan');
        if (!hintNode || !cc.isValid(hintNode) || !quanNode || !cc.isValid(quanNode)) {
            return;
        }

        const effectNode = quanNode.getChildByName('FX_biaojiquan');
        if (effectNode) {
            effectNode.getComponent(cc.Animation)?.play(ArtPath['FX_biaojiquan'].clip);
            return;
        }
        if (this.mainTaskHintFxLoading) {
            return;
        }

        const loadVersion = this.mainTaskHintFxLoadVersion;
        this.mainTaskHintFxLoading = true;
        void this.loadMapPrefab(ArtPath['FX_biaojiquan'].path)
            .then(prefab => {
                if (
                    !prefab ||
                    loadVersion !== this.mainTaskHintFxLoadVersion ||
                    this.mainTaskHintNode !== hintNode ||
                    !cc.isValid(hintNode) ||
                    !hintNode.active ||
                    !cc.isValid(quanNode)
                ) {
                    return;
                }

                const fxNode = cc.instantiate(prefab);
                fxNode.name = 'FX_biaojiquan';
                fxNode.parent = quanNode;
                fxNode.setPosition(cc.v2(0, 0));
                fxNode.getComponent(cc.Animation)?.play(ArtPath['FX_biaojiquan'].clip);
            })
            .finally(() => {
                if (loadVersion === this.mainTaskHintFxLoadVersion) {
                    this.mainTaskHintFxLoading = false;
                }
            });
    }

    private onMainTaskHintClick(): void {
        this.emitUI(UIControllerName.UIController_UIMainTask);
    }

    private prepareCurrentTaskTargetForPanel(): void {
        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        const currentTask = taskModel?.curLineTask;
        if (!currentTask || currentTask.status !== 1 || currentTask.task_id <= 0) {
            return;
        }

        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
            currentTask.task_id,
        ) as TBLineTask | null;
        if (!task) {
            return;
        }

        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        if (task.cate === MainTaskType.BuyBuild) {
            const buildID = (task.Building || []).find(id => id > 0) || 0;
            const building = buildID
                ? (ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildID) as TBBuilding | null)
                : null;
            const resourcePaths: Array<string | null> = [];
            if (building) {
                resourcePaths.push(mapService.getBuildSpriteFramePathForBuilding(building, building.itemid));
                const firstLevelBuild = new BuildData();
                firstLevelBuild.id = building.id;
                firstLevelBuild.level = 1;
                resourcePaths.push(mapService.getBuildSpriteFramePath(firstLevelBuild));
            }
            void mapService.preloadTaskTargetSpriteFrames(resourcePaths);
            return;
        }

        if (task.cate !== MainTaskType.UpgradeBuild) {
            return;
        }

        const targetBuild = this.node.getComponent(MainTaskGuide)?.resolveUpgradeTarget(task);
        const buildLayer = mapService.buildLayer;
        if (!targetBuild || !buildLayer) {
            return;
        }

        const upgradedBuild = mapService.cloneBuildData(targetBuild);
        upgradedBuild.level = task.value || targetBuild.level + 1;
        const currentFramePath = mapService.getBuildSpriteFramePath(targetBuild);
        const upgradedFramePath = mapService.getBuildSpriteFramePath(upgradedBuild);
        void mapService.preloadTaskTargetSpriteFrames([currentFramePath, upgradedFramePath]);

        const targetNode =
            MapBuild.findNodeByUid(buildLayer, targetBuild.gitemid) ||
            this.createBuildNode({ parent: buildLayer, buildData: targetBuild })?.node;
        const targetMapBuild = targetNode?.getComponent(MapBuild);
        if (targetMapBuild) {
            void targetMapBuild.prepareSpriteFrameForDisplay().then(() => {
                if (this.exitStarted || !cc.isValid(targetMapBuild.node) || targetMapBuild.node.parent !== buildLayer) {
                    return;
                }

                targetMapBuild.setRenderVisible(true);
                this.updateRenderVisibility();
            });
        }
    }

    private clearMainTaskHint(): void {
        this.mainTaskHintFrameLoadVersion++;
        this.mainTaskHintFrameLoadPath = null;
        this.hideMainTaskHint();
        this.focusedMainTaskID = 0;
        this.focusedMainTaskGrid = '';
    }

    private shouldHideMainTaskHintForNewPlayerGuide(task: TBLineTask): boolean {
        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        const guideID = Number(guideModel?.getGuideValue()) || 0;
        const guideData =
            guideID > 0 ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(guideID) : null;
        return !!guideData && guideData.cate === 3 && guideData.value === task.id;
    }

    private async loadMapPrefab(path: string): Promise<cc.Prefab | null> {
        const mainAsset = this.node.getComponent(MainAsset) as MainAsset | null;
        if (!mainAsset) {
            return null;
        }

        return mainAsset.getPrefab(path);
    }

    private releaseMapPrefabs(): void {
        this.buildTemplate = null;
    }

    private updateRenderVisibility(): void {
        this.refreshRenderVisibility();
    }

    private refreshMainTaskHintForLoadedBuild(mapBuild: MapBuild): void {
        if (!this.mainTaskHintRequestedVisible) {
            return;
        }
        const buildData = mapBuild.getData();
        if (!buildData || buildData.id <= 0 || `${buildData.x},${buildData.y}` !== this.focusedMainTaskGrid) {
            return;
        }
        this.refreshMainTaskTargetWithoutCameraFocus();
    }

    private onMapViewChanged(data?: { defer?: boolean }): void {
        this.visibleBuildQueueNeedsViewPriority = true;
        const scaleChanged =
            this.lastWarnedMapScale !== null && Math.abs(this.mapContent.scale - this.lastWarnedMapScale) >= 0.001;
        if (scaleChanged) {
            this.zoomBuildCreationPending = true;
        }
        // 缩放后的队列可能持续多帧，普通平移不能反复推迟首个可创建帧。
        if ((scaleChanged || this.wasMapZooming) && !this.isMapZooming()) {
            this.zoomCompletionFrame = cc.director.getTotalFrames();
        }
        if (data?.defer) {
            this.viewRefreshPending = true;
            return;
        }
        this.viewRefreshPending = false;
        this.refreshRenderVisibility();
    }

    private onMapScaleChanged(data?: { fromScale?: number; targetScale?: number }): void {
        if (Math.abs(Number(data?.targetScale) - Number(data?.fromScale)) >= 0.001) {
            this.zoomBuildCreationPending = true;
        }
    }

    private warnMapScaleAfterInput(): void {
        if (this.lastWarnedMapScale === null) return;
        const mainTouch = this.node.getComponent(MainTouch);
        if (mainTouch?.isMapPinching()) {
            this.mapScaleGestureActive = true;
            return;
        }
        if (mainTouch?.isMapScaleAnimating()) return;

        const currentScale = this.mapContent.scale;
        if (!this.mapScaleGestureActive && Math.abs(currentScale - this.lastWarnedMapScale) < 0.001) return;
        this.mapScaleGestureActive = false;
        this.lastWarnedMapScale = currentScale;
    }

    lateUpdate(): void {
        this.refreshMovingBuildIndexes();
        const mainTouch = this.node.getComponent(MainTouch);
        const isZooming = !!mainTouch?.isMapPinching() || !!mainTouch?.isMapScaleAnimating();
        const isNewZoomCompletionFrame = this.wasMapZooming && !isZooming;
        if (isNewZoomCompletionFrame && this.zoomBuildCreationPending) {
            this.zoomCompletionFrame = cc.director.getTotalFrames();
        }
        this.wasMapZooming = isZooming;
        if (this.isBuildLayerRefreshPaused()) {
            this.viewRefreshPending = true;
            this.visibleBuildCreationPending = true;
            return;
        }
        if (this.buildNodeRecyclePending) {
            this.recycleBuildNodeBatch();
        }
        if (
            !this.viewRefreshPending &&
            (!this.visibleBuildCreationPending || this.isBuildProgressActive) &&
            !isZooming
        ) {
            return;
        }
        if (isZooming) {
            this.zoomBuildCreationPending = true;
        }
        this.viewRefreshPending = false;
        this.visibleBuildCreationPending = false;
        const allowZoomCompletionCreation =
            !isZooming && this.zoomBuildCreationPending && cc.director.getTotalFrames() > this.zoomCompletionFrame;
        this.refreshRenderVisibility(allowZoomCompletionCreation);
    }

    private refreshRenderVisibility(allowZoomCompletionCreation = false): void {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        if (this.isBuildLayerRefreshPaused()) {
            this.viewRefreshPending = true;
            this.visibleBuildCreationPending = true;
            return;
        }
        this.viewRefreshPending = false;
        this.updateMainTaskHintVisibility();
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (!buildLayer || !cc.isValid(buildLayer)) {
            return;
        }

        const renderBounds = this.getCurrentRenderBounds();
        if (!renderBounds) {
            return;
        }
        const mainTouch = this.node.getComponent(MainTouch);
        const isZooming = !!mainTouch?.isMapPinching() || !!mainTouch?.isMapScaleAnimating();
        const isWaitingForZoomCompletionFrame =
            this.zoomBuildCreationPending && !isZooming && !allowZoomCompletionCreation;
        const shouldDeferVisibleBuildCreation =
            this.isBuildProgressActive || isZooming || isWaitingForZoomCompletionFrame;
        const viewport = this.getBuildViewport(buildLayer, renderBounds);
        if (!this.creatingInitialBuildBatch && !shouldDeferVisibleBuildCreation) {
            this.visibleBuildCreationPending = false;
            this.createVisibleBuildNodes(buildLayer, viewport);
        } else if (shouldDeferVisibleBuildCreation) {
            this.visibleBuildCreationPending = true;
            if (isZooming) {
                this.zoomBuildCreationPending = true;
            }
        }
        const preserveTaskTargetLoads = this.isLinearTaskZoomActive();
        const protectedTaskGitemids = preserveTaskTargetLoads ? this.getProtectedMainTaskBuildGitemids() : null;
        const indexed = this.getBuildCullCandidates(viewport.local);
        const candidates = protectedTaskGitemids?.size ? new Set(indexed) : indexed;
        protectedTaskGitemids?.forEach(gitemid => {
            const targetNode = this.getCreatedBuild(gitemid)?.node;
            if (targetNode && targetNode.parent === buildLayer) {
                candidates.add(targetNode);
            }
        });
        const nextVisibleBuildNodes = new Set<cc.Node>();
        const visibleBuilds: MapBuild[] = [];
        candidates.forEach(node => {
            if (!cc.isValid(node) || node.parent !== buildLayer) return;
            const entry = this.buildCullEntries.get(node);
            const mapBuild = entry?.mapBuild ?? node.getComponent(MapBuild);
            if (!mapBuild) return;
            const visible =
                entry && viewport.axisAligned && this.canUseLocalBuildBounds(entry)
                    ? this.intersectsBounds(entry.bounds, viewport.local)
                    : this.intersectsBounds(node.getBoundingBoxToWorld(), renderBounds);
            const preserveTaskTargetLoad = !!protectedTaskGitemids?.has(mapBuild.gitemid);
            const shouldLoadSpriteFrame =
                (!isZooming && !isWaitingForZoomCompletionFrame) ||
                (preserveTaskTargetLoad && !mapBuild.hasOwnedSpriteFrame());
            const shouldRenderVisible = visible || preserveTaskTargetLoad;
            mapBuild.setRenderVisible(shouldRenderVisible, shouldLoadSpriteFrame, preserveTaskTargetLoad);
            if (shouldRenderVisible && node.active) {
                nextVisibleBuildNodes.add(node);
                if (visible) {
                    visibleBuilds.push(mapBuild);
                }
            }
        });
        this.visibleBuildNodes.forEach(node => {
            if (!candidates.has(node) && cc.isValid(node) && node.parent === buildLayer) {
                const mapBuild = this.buildCullEntries.get(node)?.mapBuild ?? node.getComponent(MapBuild);
                mapBuild?.setRenderVisible(false);
            }
        });
        this.visibleBuildNodes = nextVisibleBuildNodes;
        this.updateAreaResourceRetention(visibleBuilds);

        const mapPath = this.getComponent(MapPath);
        if (mapPath) {
            mapPath.updateRenderVisibility(renderBounds, visibleBuilds);
        }
        this.requestBuildNodeRecycling(buildLayer);
    }

    private invalidateVisibleBuildQueue(): void {
        this.visibleBuildQueueSource = null;
        this.visibleBuildQueueViewport = null;
        this.visibleBuildCreationPending = true;
    }

    private getCreatedBuild(key: number | string): MapBuild | undefined {
        const build = this.createdBuilds.get(key);
        if (build && !cc.isValid(build.node, true)) {
            this.createdBuilds.delete(key);
            this.removeBuildCullEntry(build.node);
            this.visibleBuildNodes.delete(build.node);
            this.movingBuilds.delete(build);
            return undefined;
        }
        return build;
    }

    private forgetCreatedBuild(build: MapBuild): void {
        const key = build.isStaticDecoration() ? build.node.name : build.gitemid;
        if (this.createdBuilds.get(key) === build) {
            this.createdBuilds.delete(key);
            this.visibleBuildQueueViewport = null;
        }
    }

    private createVisibleBuildNodes(buildLayer: cc.Node, viewport: BuildViewport): void {
        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        if (!mapModel || !this.buildTemplate) {
            this.visibleBuildCreationQueue = [];
            this.visibleBuildQueueViewport = null;
            this.visibleBuildQueueSource = null;
            this.visibleBuildQueueNeedsViewPriority = false;
            this.visibleBuildCreationPending = false;
            this.zoomBuildCreationPending = false;
            return;
        }

        const currentArea = Number(mapModel.area) || 0;
        if (this.visibleBuildQueueSource !== mapModel.builds) {
            this.indexBuildRequests(buildLayer, mapModel);
            this.visibleBuildQueueSource = mapModel.builds;
            this.visibleBuildQueueViewport = null;
        }
        if (
            !viewport.axisAligned ||
            this.visibleBuildQueueArea !== currentArea ||
            !this.visibleBuildQueueViewport?.axisAligned ||
            !this.visibleBuildQueueViewport.local.equals(viewport.local)
        ) {
            this.visibleBuildQueueArea = currentArea;
            this.visibleBuildQueueViewport = viewport;
            this.rebuildVisibleBuildQueue(viewport);
        }
        this.visibleBuildQueueNeedsViewPriority = false;
        this.consumeVisibleBuildQueue(viewport.world);
    }

    private indexBuildRequests(buildLayer: cc.Node, mapModel: MapDataModel): void {
        this.buildRequestBuckets.clear();
        this.buildRequestCandidates = null;
        this.buildRequestFrameGroups.clear();
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        mapModel.builds.forEach((buildData, sourceOrder) => {
            const framePath = mapService.getBuildSpriteFramePath(buildData);
            const request: VisibleBuildNodeRequest = {
                key: buildData.gitemid,
                areaID: buildData.area || mapService.getAreaByGrid(buildData.x, buildData.y),
                sourceOrder,
                framePath,
                options: { parent: buildLayer, buildData },
            };
            this.indexBuildRequestBounds(request);
            if (framePath) {
                const group = this.buildRequestFrameGroups.get(framePath);
                if (group) group.requests.push(request);
                else this.buildRequestFrameGroups.set(framePath, { requests: [request] });
            }
        });
        (this.currentMapData?.ornaments || []).forEach((ornament, index) => {
            const nodeName = `decoration_${ornament.uid}_${ornament.itemid}`;
            const decoration = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbDecorationByItemId(
                ornament.itemid,
            );
            if (!decoration) {
                return;
            }
            const buildData = new BuildData();
            buildData.id = 0;
            buildData.level = 1;
            buildData.x = ornament.x;
            buildData.y = ornament.y;
            buildData.area = mapService.getAreaByGrid(ornament.x, ornament.y);
            this.indexBuildRequestBounds({
                key: nodeName,
                areaID: buildData.area,
                sourceOrder: mapModel.builds.length + index,
                framePath: null,
                options: {
                    parent: buildLayer,
                    buildData,
                    decorationName: nodeName,
                    staticItemID: String(decoration.itemid),
                    staticLotx: decoration.lotx,
                    staticLoty: decoration.loty,
                },
            });
        });
    }

    private indexBuildRequestBounds(request: VisibleBuildNodeRequest, frameSize?: BuildFrameSize): void {
        const { parent, buildData, staticLotx, staticLoty } = request.options;
        const bounds = this.getBuildBounds(
            { parent, buildData, frame: null, frameSize, lotx: staticLotx, loty: staticLoty },
            false,
        );
        if (frameSize) request.frameBounds = bounds;
        else request.fallbackBounds = bounds;
        this.forEachBuildBucket(bounds, key => {
            let bucket = this.buildRequestBuckets.get(key);
            if (!bucket) {
                bucket = new Set<VisibleBuildNodeRequest>();
                this.buildRequestBuckets.set(key, bucket);
            }
            bucket.add(request);
        });
    }

    private getBuildRequestCandidates(localBounds: cc.Rect): Set<VisibleBuildNodeRequest> {
        const cached = this.buildRequestCandidates;
        if (cached && this.sameBuildBucketRange(cached.bounds, localBounds)) {
            return cached.requests;
        }
        const requests = new Set<VisibleBuildNodeRequest>();
        this.forEachBuildBucket(localBounds, key => {
            this.buildRequestBuckets.get(key)?.forEach(request => requests.add(request));
        });
        this.buildRequestCandidates = { bounds: localBounds, requests };
        return requests;
    }

    private rebuildVisibleBuildQueue(viewport: BuildViewport): void {
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        // 同路径换图可能跨桶，先按路径采样尺寸并扩桶。仅保存数值，图片释放后沿用占地估算。
        this.buildRequestFrameGroups.forEach((group, path) => {
            const size = mapService.getLoadedSpriteFrame(path)?.getOriginalSize();
            if (!size) {
                group.size = undefined;
                return;
            }
            if (group.size && group.size.width === size.width && group.size.height === size.height) return;
            group.size = { width: size.width, height: size.height };
            group.requests.forEach(request => this.indexBuildRequestBounds(request, size));
            this.buildRequestCandidates = null;
        });
        // 同一组分桶内仍可能有建筑进入或离开视野，且共享图片可能已释放。
        const candidates = this.getBuildRequestCandidates(viewport.local);
        const requestsByKey = new Map<number | string, VisibleBuildNodeRequest>();
        candidates.forEach(request => {
            if (this.getCreatedBuild(request.key)) return;
            const frameSize = request.framePath ? this.buildRequestFrameGroups.get(request.framePath)?.size : undefined;
            if (this.isBuildRequestVisible(request, frameSize, viewport)) {
                requestsByKey.set(request.key, request);
            }
        });
        const currentArea = this.visibleBuildQueueArea;
        const prioritizeCurrentArea = (left: VisibleBuildNodeRequest, right: VisibleBuildNodeRequest): number =>
            Number(right.areaID === currentArea) - Number(left.areaID === currentArea);
        // 原地保留仍可见的请求。上次插队的非当前区域建筑可能排在当前区域之前。
        const retainedRequests = this.visibleBuildCreationQueue;
        let retainedCount = 0;
        let hasOtherArea = false;
        let needsAreaSort = false;
        for (const request of retainedRequests) {
            const latestRequest = requestsByKey.get(request.key);
            if (!latestRequest) continue;
            if (latestRequest.areaID !== currentArea) hasOtherArea = true;
            else if (hasOtherArea) needsAreaSort = true;
            retainedRequests[retainedCount++] = latestRequest;
            requestsByKey.delete(request.key);
        }
        retainedRequests.length = retainedCount;
        if (needsAreaSort) retainedRequests.sort(prioritizeCurrentArea);
        if (requestsByKey.size === 0) return;
        const newlyQueuedRequests = Array.from(requestsByKey.values());
        newlyQueuedRequests.sort((left, right) =>
            prioritizeCurrentArea(left, right) || left.sourceOrder - right.sourceOrder,
        );
        this.visibleBuildCreationQueue = this.visibleBuildQueueNeedsViewPriority
            ? newlyQueuedRequests.concat(retainedRequests)
            : retainedRequests.concat(newlyQueuedRequests);
    }

    private isBuildRequestVisible(
        request: VisibleBuildNodeRequest,
        frameSize: BuildFrameSize | undefined,
        viewport: BuildViewport,
    ): boolean {
        const bounds = frameSize ? request.frameBounds : request.fallbackBounds;
        if (viewport.axisAligned && bounds) return this.intersectsBounds(bounds, viewport.local);
        const { parent, buildData, staticLotx, staticLoty } = request.options;
        return this.isBuildVisible({
            parent, buildData, frame: null, frameSize, renderBounds: viewport.world, lotx: staticLotx, loty: staticLoty,
        });
    }

    private consumeVisibleBuildQueue(renderBounds: cc.Rect): void {
        const currentFrame = cc.director.getTotalFrames();
        while (this.visibleBuildCreationFrame !== currentFrame && this.visibleBuildCreationQueue.length > 0) {
            const request = this.visibleBuildCreationQueue.shift();
            if (!request || this.getCreatedBuild(request.key)) continue;
            const { parent, buildData, decorationName } = request.options;
            if (!decorationName) {
                const frame = ServiceLocator.get<IMapService>(ServiceName.Map).getBuildFrame(buildData);
                if (!this.isBuildVisible({ parent, buildData, frame, renderBounds })) continue;
            }
            // Reserve the frame before creation: a ready sprite can refresh visibility synchronously.
            this.visibleBuildCreationFrame = currentFrame;
            this.createBuildNode(request.options)?.setRenderVisible(true);
        }
        this.visibleBuildCreationPending = this.visibleBuildCreationQueue.length > 0 || !this.visibleBuildQueueViewport;
        if (!this.visibleBuildCreationPending) {
            this.zoomBuildCreationPending = false;
        }
    }

    private requestBuildNodeRecycling(buildLayer: cc.Node): void {
        if (!cc.isValid(buildLayer) || buildLayer.childrenCount <= MainMap.MaxRetainedBuildNodeCount) return;
        this.buildNodeRecyclePending = true;
    }

    private recycleBuildNodeBatch(): void {
        if (this.isMapZooming() || this.isBuildLayerRefreshPaused()) {
            this.buildNodeRecyclePending = true;
            return;
        }
        this.buildNodeRecyclePending = false;
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (!buildLayer || !cc.isValid(buildLayer)) {
            return;
        }
        if (buildLayer.childrenCount <= MainMap.MaxRetainedBuildNodeCount) {
            this.requestBuildNodeRecycling(buildLayer);
            return;
        }

        const renderBounds = this.getCurrentRenderBounds();
        if (!renderBounds) return;

        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        const currentArea = Number(mapModel?.area) || 0;
        const protectedTaskGitemids = this.getProtectedMainTaskBuildGitemids();
        const candidates: BuildNodeRecycleCandidate[] = [];
        buildLayer.children.slice().forEach(node => {
            if (!cc.isValid(node)) {
                return;
            }
            if (this.visibleBuildNodes.has(node)) return;
            const entry = this.buildCullEntries.get(node);
            const mapBuild = entry?.mapBuild ?? node.getComponent(MapBuild);
            if (!mapBuild) return;
            const areaID = entry?.areaID ?? mapBuild.getAreaID();
            if (
                areaID === currentArea ||
                mapBuild.isMoveMode() ||
                this.movingBuilds.has(mapBuild) ||
                mapBuild.isUpgradeFxPresentationActive() ||
                this.activeBuildUpgradeFxGitemids.has(mapBuild.gitemid) ||
                this.pendingMainOrderReturnGitemid === mapBuild.gitemid ||
                this.pendingGeneratorUpgradeReturnGitemid === mapBuild.gitemid ||
                protectedTaskGitemids.has(mapBuild.gitemid)
            ) {
                return;
            }

            const bounds = node.getBoundingBoxToWorld();
            if (this.intersectsBounds(bounds, renderBounds)) return;
            candidates.push({
                node,
                mapBuild,
                distanceSquared: this.getBoundsDistanceSquared(bounds, renderBounds),
            });
        });
        candidates.sort((left, right) => right.distanceSquared - left.distanceSquared);

        const excessNodeCount = buildLayer.childrenCount - MainMap.MaxRetainedBuildNodeCount;
        const recycleCount = Math.min(excessNodeCount, MainMap.BuildNodeRecycleBatchSize, candidates.length);
        for (let index = 0; index < recycleCount; index++) {
            const candidate = candidates[index];
            this.forgetCreatedBuild(candidate.mapBuild);
            this.removeBuildCullEntry(candidate.node);
            this.visibleBuildNodes.delete(candidate.node);
            this.movingBuilds.delete(candidate.mapBuild);
            candidate.mapBuild.releaseSpriteFrame();
            candidate.node.destroy();
        }

        if (buildLayer.childrenCount <= MainMap.MaxRetainedBuildNodeCount) {
            this.requestBuildNodeRecycling(buildLayer);
            return;
        }

        if (recycleCount === 0) {
            return;
        }

        this.buildNodeRecyclePending = true;
    }

    private getProtectedMainTaskBuildGitemids(): Set<number> {
        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        const currentTask = taskModel?.curLineTask;
        const taskId = currentTask?.task_id || 0;
        const taskStatus = currentTask?.status || 0;
        if (
            taskId === this.buildNodeRecycleProtectedTaskId &&
            taskStatus === this.buildNodeRecycleProtectedTaskStatus
        ) {
            return this.buildNodeRecycleProtectedTaskGitemids;
        }

        this.buildNodeRecycleProtectedTaskId = taskId;
        this.buildNodeRecycleProtectedTaskStatus = taskStatus;
        this.buildNodeRecycleProtectedTaskGitemids.clear();
        if (!currentTask || currentTask.status !== 1 || currentTask.task_id <= 0) {
            return this.buildNodeRecycleProtectedTaskGitemids;
        }

        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
            currentTask.task_id,
        ) as TBLineTask | null;
        if (!task) {
            return this.buildNodeRecycleProtectedTaskGitemids;
        }

        const mainTaskGuide = this.node.getComponent(MainTaskGuide);
        if (task.cate === MainTaskType.UpgradeBuild) {
            const target = mainTaskGuide?.resolveUpgradeTarget(task);
            if (target && target.gitemid > 0) {
                this.buildNodeRecycleProtectedTaskGitemids.add(target.gitemid);
            }
        } else if (task.cate === MainTaskType.BuyBuild) {
            const target = mainTaskGuide?.resolveTarget(task);
            if (target) {
                const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
                mapModel?.builds.forEach(buildData => {
                    if (
                        buildData.id === target.buildID &&
                        buildData.x === target.gridX &&
                        buildData.y === target.gridY &&
                        buildData.gitemid > 0
                    ) {
                        this.buildNodeRecycleProtectedTaskGitemids.add(buildData.gitemid);
                    }
                });
            }
        }
        return this.buildNodeRecycleProtectedTaskGitemids;
    }

    private getBoundsDistanceSquared(bounds: cc.Rect, target: cc.Rect): number {
        const horizontalGap = Math.max(target.xMin - bounds.xMax, bounds.xMin - target.xMax, 0);
        const verticalGap = Math.max(target.yMin - bounds.yMax, bounds.yMin - target.yMax, 0);
        return horizontalGap * horizontalGap + verticalGap * verticalGap;
    }

    private clearBuildNodeRecycleState(): void {
        this.buildNodeRecyclePending = false;
        this.buildNodeRecycleProtectedTaskId = -1;
        this.buildNodeRecycleProtectedTaskStatus = -1;
        this.buildNodeRecycleProtectedTaskGitemids.clear();
    }

    private updateAreaResourceRetention(visibleBuilds: MapBuild[]): void {
        const activeAreas = this.visibleResourceAreas;
        activeAreas.clear();
        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        const currentArea = Number(mapModel?.area) || 0;
        if (currentArea > 0) {
            activeAreas.add(currentArea);
        }
        visibleBuilds.forEach(mapBuild => {
            const areaID = this.buildCullEntries.get(mapBuild.node)?.areaID ?? mapBuild.getAreaID();
            if (areaID > 0) {
                activeAreas.add(areaID);
            }
        });

        this.areaResourceReleaseCallbacks.forEach((callback, areaID) => {
            if (activeAreas.has(areaID)) {
                this.unschedule(callback);
                this.areaResourceReleaseCallbacks.delete(areaID);
            }
        });

        this.buildAreaCounts.forEach((_count, areaID) => {
            if (!activeAreas.has(areaID)) {
                this.scheduleAreaResourceRelease(areaID);
            }
        });
    }

    private scheduleAreaResourceRelease(areaID: number): void {
        if (this.areaResourceReleaseCallbacks.has(areaID)) {
            return;
        }
        const callback = (): void => {
            this.areaResourceReleaseCallbacks.delete(areaID);
            if (this.exitStarted || ResManager.Instance?.isExiting) {
                return;
            }
            if (this.isBuildLayerRefreshPaused()) {
                this.scheduleAreaResourceRelease(areaID);
                return;
            }
            if (this.visibleResourceAreas.has(areaID)) {
                return;
            }
            const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
            if ((Number(mapModel?.area) || 0) === areaID) {
                return;
            }

            const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
            if (!buildLayer || !cc.isValid(buildLayer)) {
                return;
            }
            let hasProtectedBuild = false;
            buildLayer.children.slice().forEach(node => {
                const mapBuild = node.getComponent(MapBuild);
                if (!mapBuild || mapBuild.getAreaID() !== areaID) {
                    return;
                }
                if (mapBuild.isMoveMode() || this.activeBuildUpgradeFxGitemids.has(mapBuild.gitemid)) {
                    hasProtectedBuild = true;
                    return;
                }
                this.removeBuildCullEntry(node);
                this.forgetCreatedBuild(mapBuild);
                this.visibleBuildNodes.delete(node);
                this.movingBuilds.delete(mapBuild);
                mapBuild.releaseSpriteFrame();
                node.destroy();
            });
            if (hasProtectedBuild) {
                this.scheduleAreaResourceRelease(areaID);
            }
        };
        this.areaResourceReleaseCallbacks.set(areaID, callback);
        this.scheduleOnce(callback, 10);
    }

    private isLinearTaskZoomActive(): boolean {
        const isZoomCompletionFrame =
            this.zoomBuildCreationPending && cc.director.getTotalFrames() <= this.zoomCompletionFrame;
        if (!this.isMapZooming() && !isZoomCompletionFrame) {
            return false;
        }

        return (
            this.isBuildProgressActive ||
            this.mainTaskCameraFocusActive ||
            !!this.node.getComponent(MainTaskGuide)?.isGuideActive()
        );
    }

    private isBuildLayerRefreshPaused(): boolean {
        return (
            this.isBuildProgressActive ||
            this.mainTaskCameraFocusActive ||
            this.activeBuildUpgradeFxGitemids.size > 0 ||
            this.isLinearTaskZoomActive()
        );
    }

    private isMapZooming(): boolean {
        const mainTouch = this.node.getComponent(MainTouch);
        return !!mainTouch?.isMapPinching() || !!mainTouch?.isMapScaleAnimating();
    }

    private clearAreaResourceReleaseTimers(): void {
        this.areaResourceReleaseCallbacks.forEach(callback => this.unschedule(callback));
        this.areaResourceReleaseCallbacks.clear();
        this.visibleResourceAreas.clear();
    }

    private getCurrentRenderBounds(): cc.Rect | null {
        if (this.renderRect && cc.isValid(this.renderRect) && this.renderRect.activeInHierarchy) {
            return this.renderRect.getBoundingBoxToWorld();
        }

        return this.getViewportBounds();
    }

    private getViewportBounds(): cc.Rect | null {
        const viewport = this.node.getChildByName('map')?.getChildByName('view');
        if (!viewport || !cc.isValid(viewport) || !viewport.activeInHierarchy) {
            return null;
        }
        return viewport.getBoundingBoxToWorld();
    }

    private onCloudRevealFinished(): void {
        this.scheduleOnce(() => this.updateRenderVisibility(), 0);
    }

    private trackMovingBuild(data?: { gitemid?: number }): void {
        const mapBuild = this.getCreatedBuild(Number(data?.gitemid || 0));
        if (!mapBuild) return;
        // 移动失败时 MapBuild 在同一事件中还原坐标，等 lateUpdate 再重建索引。
        this.removeBuildCullEntry(mapBuild.node);
        this.movingBuilds.add(mapBuild);
    }

    private refreshMovingBuildIndexes(): void {
        let refreshVisibility = false;
        this.movingBuilds.forEach(mapBuild => {
            if (!cc.isValid(mapBuild) || !cc.isValid(mapBuild.node)) {
                this.movingBuilds.delete(mapBuild);
                return;
            }
            if (mapBuild.node.parent !== ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer) return;
            if (!mapBuild.isMoveMode()) {
                this.indexBuildNode(mapBuild.node);
                this.movingBuilds.delete(mapBuild);
                refreshVisibility = true;
            }
        });
        if (refreshVisibility) {
            this.updateRenderVisibility();
        }
    }

    private clearBuildCullIndex(): void {
        this.createdBuilds.clear();
        this.buildRequestBuckets.clear();
        this.buildRequestCandidates = null;
        this.buildRequestFrameGroups.clear();
        this.visibleBuildQueueViewport = null;
        this.visibleBuildQueueSource = null;
        this.buildCullBuckets.clear();
        this.buildCullEntries.clear();
        this.buildAreaCounts.clear();
        this.buildCullCandidates = null;
        this.visibleBuildNodes.clear();
        this.movingBuilds.clear();
        this.viewRefreshPending = false;
        this.visibleBuildCreationPending = false;
        this.visibleBuildQueueNeedsViewPriority = false;
        this.visibleBuildCreationQueue = [];
        this.zoomBuildCreationPending = false;
        this.zoomCompletionFrame = -1;
        this.visibleBuildCreationFrame = -1;
    }

    private indexBuildNode(node: cc.Node): void {
        if (node.parent !== ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer) return;
        this.removeBuildCullEntry(node);
        const mapBuild = node.getComponent(MapBuild);
        if (!mapBuild) return;
        const bounds = node.getBoundingBox();
        const keys: string[] = [];
        this.forEachBuildBucket(bounds, key => {
            let bucket = this.buildCullBuckets.get(key);
            if (!bucket) {
                bucket = new Set<cc.Node>();
                this.buildCullBuckets.set(key, bucket);
            }
            bucket.add(node);
            keys.push(key);
        });
        const areaID = mapBuild.getAreaID();
        if (areaID > 0) this.buildAreaCounts.set(areaID, (this.buildAreaCounts.get(areaID) || 0) + 1);
        this.buildCullEntries.set(node, { keys, bounds, mapBuild, areaID });
        this.buildCullCandidates = null;
    }

    private removeBuildCullEntry(node: cc.Node): void {
        const entry = this.buildCullEntries.get(node);
        if (!entry) return;
        entry.keys.forEach(key => {
            const bucket = this.buildCullBuckets.get(key);
            bucket?.delete(node);
            if (bucket?.size === 0) this.buildCullBuckets.delete(key);
        });
        const count = this.buildAreaCounts.get(entry.areaID) || 0;
        if (count > 1) this.buildAreaCounts.set(entry.areaID, count - 1);
        else this.buildAreaCounts.delete(entry.areaID);
        this.buildCullEntries.delete(node);
        this.buildCullCandidates = null;
    }

    private canUseLocalBuildBounds(entry: BuildCullEntry): boolean {
        const { mapBuild, bounds } = entry;
        const node = mapBuild.node;
        if (
            node.scaleX !== 1 || node.scaleY !== 1 || node.angle || node.skewX || node.skewY ||
            node.width !== bounds.width || node.height !== bounds.height ||
            node.x - node.anchorX * node.width !== bounds.x || node.y - node.anchorY * node.height !== bounds.y
        ) {
            return false;
        }

        // 世界包围盒包含激活的子树。仅复用与根重合的贴图及位于原点的空节点。
        for (const child of node.children) {
            if (!child.active) continue;
            if (child.childrenCount || child.x || child.y) return false;
            if (!child.width && !child.height) continue;
            if (
                child.scaleX !== 1 || child.scaleY !== 1 || child.angle || child.skewX || child.skewY ||
                child.width !== node.width || child.height !== node.height ||
                child.anchorX !== node.anchorX || child.anchorY !== node.anchorY
            ) {
                return false;
            }
        }
        return true;
    }

    private sameBuildBucketRange(a: cc.Rect, b: cc.Rect): boolean {
        const size = MainMap.BuildCullBucketSize;
        return (
            Math.floor(a.x / size) === Math.floor(b.x / size) &&
            Math.floor(a.y / size) === Math.floor(b.y / size) &&
            Math.floor((a.x + a.width) / size) === Math.floor((b.x + b.width) / size) &&
            Math.floor((a.y + a.height) / size) === Math.floor((b.y + b.height) / size)
        );
    }

    private forEachBuildBucket(bounds: cc.Rect, visit: (key: string) => void): void {
        const bucketSize = MainMap.BuildCullBucketSize;
        const minColumn = Math.floor(bounds.x / bucketSize);
        const maxColumn = Math.floor((bounds.x + bounds.width) / bucketSize);
        const minRow = Math.floor(bounds.y / bucketSize);
        const maxRow = Math.floor((bounds.y + bounds.height) / bucketSize);
        for (let row = minRow; row <= maxRow; row++) {
            for (let column = minColumn; column <= maxColumn; column++) {
                visit(`${column}:${row}`);
            }
        }
    }

    private getBuildCullCandidates(bounds: cc.Rect): Set<cc.Node> {
        if (!this.buildCullCandidates || !this.sameBuildBucketRange(this.buildCullCandidates.bounds, bounds)) {
            const nodes = new Set<cc.Node>();
            this.forEachBuildBucket(bounds, key => {
                this.buildCullBuckets.get(key)?.forEach(node => nodes.add(node));
            });
            this.buildCullCandidates = { bounds, nodes };
        }
        if (!this.movingBuilds.size) return this.buildCullCandidates.nodes;
        const candidates = new Set(this.buildCullCandidates.nodes);
        this.movingBuilds.forEach(mapBuild => {
            if (cc.isValid(mapBuild) && cc.isValid(mapBuild.node)) candidates.add(mapBuild.node);
        });
        return candidates;
    }

    private getBuildViewport(parent: cc.Node, bounds: cc.Rect): BuildViewport {
        const points = [
            cc.v2(bounds.x, bounds.y),
            cc.v2(bounds.x + bounds.width, bounds.y),
            cc.v2(bounds.x, bounds.y + bounds.height),
            cc.v2(bounds.x + bounds.width, bounds.y + bounds.height),
        ].map(point => parent.convertToNodeSpaceAR(point));
        const minX = Math.min(...points.map(point => point.x));
        const maxX = Math.max(...points.map(point => point.x));
        const minY = Math.min(...points.map(point => point.y));
        const maxY = Math.max(...points.map(point => point.y));
        return {
            world: bounds,
            local: cc.rect(minX, minY, maxX - minX, maxY - minY),
            axisAligned: points[0].x === points[2].x && points[0].y === points[1].y,
        };
    }

    private async playPendingMainOrderBuildFx(mapModel: MapDataModel): Promise<void> {
        const pendingBuild = mapModel.consumePendingMainOrderBuild();
        if (!pendingBuild) {
            return;
        }
        const renderVersion = this.mapRenderVersion;

        const buildConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(pendingBuild.id);
        const mainTouch = this.node.getComponent(MainTouch);
        if (buildConfig && mainTouch) {
            mainTouch.focusGuideBuild(buildConfig, pendingBuild.x, pendingBuild.y);
        }

        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        const buildLayer = mapService.buildLayer;
        const buildNode = MapBuild.findNodeByUid(buildLayer, pendingBuild.gitemid);
        let mapBuild = buildNode ? buildNode.getComponent(MapBuild) : null;
        if (!mapBuild && buildLayer && this.buildTemplate) {
            mapBuild = this.createBuildNode({ parent: buildLayer, buildData: pendingBuild });
        }
        if (!mapBuild || !buildLayer) {
            return;
        }

        // UIMain_Loaded 可能在建筑帧加载期间触发；先锁定长线订单建筑焦点。
        this.skipNextMainTaskFocus = true;
        mapBuild.setRenderVisible(true);
        if (!buildConfig?.itemid) {
            return;
        }

        const [loadedFrame, previewFrame] = await Promise.all([
            mapBuild.ensureSpriteFrameLoaded().catch(() => null),
            mapService.loadBuildSpriteFrame(pendingBuild, `${buildConfig.itemid}_1`).catch(() => null),
        ]);
        if (!previewFrame) {
            return;
        }
        if (
            !this.isCurrentMapRender(renderVersion) ||
            !cc.isValid(mapBuild, true) ||
            !cc.isValid(mapBuild.node, true) ||
            mapBuild.node.parent !== buildLayer ||
            mapBuild.gitemid !== pendingBuild.gitemid ||
            !cc.isValid(loadedFrame, true) ||
            mapBuild.node.getComponent(cc.Sprite)?.spriteFrame !== loadedFrame
        ) {
            previewFrame.decRef();
            return;
        }

        this.pendingMainOrderReturnGitemid = pendingBuild.gitemid;
        if (!mapBuild.playOrderCompleteFx(previewFrame, true)) {
            previewFrame.decRef();
            this.pendingMainOrderReturnGitemid = 0;
        }
    }

    private onMainOrderBuildFxFinished(data: { gitemid?: number } | null): void {
        if (!this.pendingMainOrderReturnGitemid || data?.gitemid !== this.pendingMainOrderReturnGitemid) {
            return;
        }

        this.pendingMainOrderReturnGitemid = 0;
        this.scheduleOnce(this.focusNextLongOrder, 1);
    }

    private focusNextLongOrder(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting || !cc.isValid(this.node, true)) {
            return;
        }

        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        if (!mapModel || mapModel.buildOrder <= 0 || mapModel.buildOrderState === 2) {
            return;
        }

        const jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const area = jsonService.getAreaData().find(item => item.lot === mapModel.buildOrder);
        if (!area || area.id > mapModel.area || area.building <= 0 || !area.pos) {
            return;
        }

        const [gridX, gridY] = area.pos;
        const build = jsonService.getBuildingById(area.building);
        if (build && Number.isFinite(gridX) && Number.isFinite(gridY)) {
            this.node.getComponent(MainTouch)?.focusGuideBuildAnimated({ build, gridX, gridY });
        }
    }

    private async playPendingGeneratorUpgradeFx(
        mapModel: MapDataModel,
        deferredPresentation?: PendingGeneratorUpgradePresentation,
    ): Promise<void> {
        const renderVersion = this.mapRenderVersion;
        const isDeferredResume = !!deferredPresentation;
        if (!isDeferredResume) {
            this.pendingGeneratorUpgradeGuide = mapModel.consumePendingGeneratorUpgradeGuide();
            this.pendingGeneratorUpgradeGuideTriggerID = mapModel.consumePendingGeneratorUpgradeGuideTriggerID();
        }
        const pendingPresentation = deferredPresentation || mapModel.consumePendingGeneratorUpgradeBuild();
        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        const guideValue = Number(guideModel?.getGuideValue()) || 0;
        const isGeneratorUpgradeDialogue =
            guideValue === GuideIDs.GeneratorUpgradeDialogue && !guideModel?.isLinearGuideDisabled();
        const isGeneratorUpgradeTrigger = this.hasPendingGeneratorUpgradeGuideTrigger(guideModel);
        if (!pendingPresentation) {
            if (this.mainSceneLoaded && isGeneratorUpgradeTrigger) {
                this.showGeneratorUpgradeTrigger();
            }
            return;
        }
        if (!isDeferredResume && (isGeneratorUpgradeDialogue || isGeneratorUpgradeTrigger) && !this.mainSceneLoaded) {
            this.deferredGeneratorUpgradePresentation = pendingPresentation;
            return;
        }
        if (isDeferredResume) {
            this.deferredGeneratorUpgradePresentation = null;
        }
        const pendingBuild = pendingPresentation.buildData;
        if (!isGeneratorUpgradeDialogue && !isGeneratorUpgradeTrigger && this.isLinearGuideInProgress()) {
            const buildNode = MapBuild.findNodeByUid(
                ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer,
                pendingBuild.gitemid,
            );
            const mapBuild = buildNode ? buildNode.getComponent(MapBuild) : null;
            if (mapBuild) {
                mapBuild.setRenderVisible(true);
                await mapBuild.updateData(pendingBuild, undefined, false);
            }
            return;
        }

        this.pendingGeneratorUpgradeReturnGitemid = pendingBuild.gitemid;
        this.generatorUpgradeGuideShownDuringFx = false;
        const mapService = ServiceLocator.get<IMapService>(ServiceName.Map);
        const buildLayer = mapService.buildLayer;
        const buildNode = MapBuild.findNodeByUid(buildLayer, pendingBuild.gitemid);
        let mapBuild = buildNode ? buildNode.getComponent(MapBuild) : null;
        if (!mapBuild && buildLayer && this.buildTemplate) {
            mapBuild = this.createBuildNode({ parent: buildLayer, buildData: pendingBuild });
        }
        if (!mapBuild || !buildLayer) {
            this.finishGeneratorUpgradeReturn();
            return;
        }
        mapBuild.setRenderVisible(true);
        const loadedFrame = await mapBuild.updateData(pendingBuild, undefined, false);
        if (
            !this.isCurrentMapRender(renderVersion) ||
            this.pendingGeneratorUpgradeReturnGitemid !== pendingBuild.gitemid
        ) {
            return;
        }
        if (!loadedFrame || !cc.isValid(mapBuild, true) || mapBuild.node.parent !== buildLayer) {
            this.finishGeneratorUpgradeReturn();
            return;
        }
        const buildSprite = mapBuild.node.getComponent(cc.Sprite);
        if (!buildSprite || buildSprite.spriteFrame !== loadedFrame) {
            this.finishGeneratorUpgradeReturn();
            return;
        }

        const mainTouch = this.node.getComponent(MainTouch);
        if (mainTouch) {
            const buildCenterLocal = cc.v2(
                mapBuild.node.width * (0.5 - mapBuild.node.anchorX),
                mapBuild.node.height * (0.5 - mapBuild.node.anchorY),
            );
            mainTouch.focusGuideLayerPoint(
                buildLayer,
                cc.v2(mapBuild.node.x + buildCenterLocal.x, mapBuild.node.y + buildCenterLocal.y),
            );
        }

        let beforeFrame: cc.SpriteFrame | null = null;
        const { previousLevel } = pendingPresentation;
        if (previousLevel !== undefined) {
            const previousBuild = mapService.cloneBuildData(pendingBuild);
            previousBuild.level = previousLevel;
            beforeFrame = await mapService.loadBuildSpriteFrame(previousBuild).catch(() => null);
        }

        const isCurrentPresentation =
            this.isCurrentMapRender(renderVersion) &&
            this.pendingGeneratorUpgradeReturnGitemid === pendingBuild.gitemid;
        if (
            !isCurrentPresentation ||
            !cc.isValid(mapBuild, true) ||
            mapBuild.node.parent !== buildLayer ||
            !cc.isValid(loadedFrame, true) ||
            !cc.isValid(buildSprite, true) ||
            buildSprite.spriteFrame !== loadedFrame
        ) {
            beforeFrame?.decRef();
            if (isCurrentPresentation) this.finishGeneratorUpgradeReturn();
            return;
        }

        if (!beforeFrame) {
            this.finishGeneratorUpgradeReturn();
            return;
        }
        const started = mapBuild.playOrderCompleteFx(beforeFrame, true, {
            playUpgradeSound: true,
            renderAboveClouds: isGeneratorUpgradeTrigger,
        });
        if (!started) {
            beforeFrame.decRef();
            this.finishGeneratorUpgradeReturn();
            return;
        }

        if (isGeneratorUpgradeTrigger && this.mainSceneLoaded) {
            this.generatorUpgradeGuideShownDuringFx = this.showGeneratorUpgradeTrigger();
        } else if (isGeneratorUpgradeDialogue && this.mainSceneLoaded) {
            this.showGeneratorUpgradeGuide();
            this.generatorUpgradeGuideShownDuringFx = true;
        }
    }

    private isLinearGuideInProgress(): boolean {
        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        if (!guideModel || guideModel.isLinearGuideDisabled()) {
            return false;
        }

        const guideValue = Number(guideModel.getGuideValue()) || 0;
        return (
            guideValue > 0 &&
            guideValue < ServiceLocator.get<IJsonService>(ServiceName.Json).getLinearGuideCompletedValue()
        );
    }

    private onGeneratorUpgradeFxFinished(data: { gitemid?: number } | null): void {
        if (!data || data.gitemid !== this.pendingGeneratorUpgradeReturnGitemid) {
            return;
        }

        this.finishGeneratorUpgradeReturn();
    }

    private finishGeneratorUpgradeReturn(): void {
        if (this.pendingGeneratorUpgradeReturnGitemid <= 0) {
            return;
        }

        const guideAlreadyShown = this.generatorUpgradeGuideShownDuringFx;
        this.generatorUpgradeGuideShownDuringFx = false;

        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        const shouldShowLinearGuide =
            this.pendingGeneratorUpgradeGuide &&
            Number(guideModel?.getGuideValue()) === GuideIDs.GeneratorUpgradeDialogue &&
            !guideModel?.isLinearGuideDisabled();
        const shouldShowGeneratorUpgradeTrigger = this.hasPendingGeneratorUpgradeGuideTrigger(guideModel);
        this.pendingGeneratorUpgradeReturnGitemid = 0;
        if (guideAlreadyShown) {
            return;
        }
        if (shouldShowLinearGuide || shouldShowGeneratorUpgradeTrigger) {
            if (this.mainSceneLoaded) {
                if (shouldShowGeneratorUpgradeTrigger) {
                    this.showGeneratorUpgradeTrigger();
                } else {
                    this.showGeneratorUpgradeGuide();
                }
            }
            return;
        }

        this.emitUI(UIEventName.UIMain_showUpgradeTip);
    }

    private onMainLoadedForGeneratorUpgradeGuide(): void {
        this.mainSceneLoaded = true;
        if (this.deferredGeneratorUpgradePresentation) {
            const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
            if (mapModel) {
                this.playPendingGeneratorUpgradeFx(mapModel, this.deferredGeneratorUpgradePresentation);
                return;
            }
        }

        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        if (this.hasPendingGeneratorUpgradeGuideTrigger(guideModel)) {
            const shown = this.showGeneratorUpgradeTrigger();
            if (shown && this.pendingGeneratorUpgradeReturnGitemid > 0) {
                this.generatorUpgradeGuideShownDuringFx = true;
            }
            return;
        }
        if (
            Number(guideModel?.getGuideValue()) !== GuideIDs.GeneratorUpgradeDialogue ||
            guideModel?.isLinearGuideDisabled()
        ) {
            if (this.pendingGeneratorUpgradeGuide) {
                this.pendingGeneratorUpgradeGuide = false;
            }
            return;
        }

        if (this.pendingGeneratorUpgradeReturnGitemid > 0) {
            this.generatorUpgradeGuideShownDuringFx = true;
        }
        this.showGeneratorUpgradeGuide();
    }

    private showGeneratorUpgradeGuide(): void {
        this.pendingGeneratorUpgradeGuide = false;
        this.emitUI(UIControllerName.UIController_UIMainGuide);
    }

    private showGeneratorUpgradeTrigger(): boolean {
        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        const guideTriggerID = this.pendingGeneratorUpgradeGuideTriggerID;
        const shown =
            GuideTriggerGeneratorUpgradeIDs.includes(guideTriggerID) &&
            (guideModel?.showGuideTrigger(guideTriggerID) || false);
        if (shown) {
            this.pendingGeneratorUpgradeGuide = false;
            this.pendingGeneratorUpgradeGuideTriggerID = 0;
        }
        return shown;
    }

    private hasPendingGeneratorUpgradeGuideTrigger(guideModel?: GuideDataModel): boolean {
        const guideTriggerID = this.pendingGeneratorUpgradeGuideTriggerID;
        return (
            this.pendingGeneratorUpgradeGuide &&
            GuideTriggerGeneratorUpgradeIDs.includes(guideTriggerID) &&
            !!guideModel?.hasGuideTrigger(guideTriggerID)
        );
    }
}
