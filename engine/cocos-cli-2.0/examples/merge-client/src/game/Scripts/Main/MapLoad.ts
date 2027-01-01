import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { BundleName, LayerZIndex, MainLayerName, MainMapBg, ServiceName } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { IMapService } from '../Service/MapService';

interface MapTileItem {
    node: cc.Node;
    spriteFrame: cc.SpriteFrame;
}

interface EntryTileRequest {
    kind: 'tile' | 'edge';
    path: string;
    startedAt: number;
    attempt: number;
    state: 'loading' | 'retry_wait';
}

interface EntryTileSnapshot {
    total: number;
    completed: number;
    succeeded: number;
    failed: number;
    cancelled: number;
    pending: Map<string, EntryTileRequest>;
}

interface EntryTileTrackOptions {
    key: string;
    promise: Promise<void>;
    item: EntryTileRequest;
    isLoaded: () => boolean;
    isNeeded: () => boolean;
}

interface MapEdgeTileOptions {
    row: number;
    col: number;
    parent: cc.Node;
    position: cc.Vec2;
    width: number;
    height: number;
}

interface MapEdgeTileDefinition extends MapEdgeTileOptions {
    key: string;
    path: string;
    mapPosition: cc.Vec2;
}

interface MapEdgeTileItem {
    node: cc.Node;
    spriteFrame: cc.SpriteFrame;
}

interface MapVisibleRect {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
}

interface MapTileRange {
    startRow: number;
    endRow: number;
    startCol: number;
    endCol: number;
}

export default class MapLoad extends UIComponent {
    private static readonly MaxTileLoadRetries = 2;
    private static readonly TileLoadRetryDelayMs = 1000;

    private viewNode!: cc.Node;
    private contentNode!: cc.Node;
    private bgLayer!: cc.Node;
    private tiles: { [key: string]: MapTileItem } = {};
    private loadingTiles: { [key: string]: boolean } = {};
    private tileLoadPromises: { [key: string]: Promise<void> } = {};
    private needTiles: { [key: string]: boolean } = {};
    private edgeDefinitions: MapEdgeTileDefinition[] = [];
    private edgeTiles: { [key: string]: MapEdgeTileItem } = {};
    private loadingEdgeTiles: { [key: string]: number } = {};
    private edgeTileLoadPromises: { [key: string]: Promise<void> } = {};
    private needEdgeTiles: { [key: string]: boolean } = {};
    private loadVersion = 0;
    private isReleased = false;
    private tileRangeKey = '';
    private tileRangeTiles: string[] = [];
    private managerTileRangeKey = '';
    private edgeTileRangeKey = '';
    private tileRefreshPending = false;
    private entryTileSnapshot: EntryTileSnapshot | null = null;
    private entryTileAttempts = new Map<string, EntryTileRequest>();
    private entryTileLastError = '';

    public getEntryTileDiagnostics(): Record<string, string | number> {
        const snapshot = this.entryTileSnapshot;
        if (!snapshot) return { 'tile_status': 'not_started' };
        const pending = Array.from(snapshot.pending.values()).sort((a, b) => a.startedAt - b.startedAt);
        const samples = pending.slice(0, 3).map(item => {
            const attempt = this.entryTileAttempts.get(item.path);
            return {
                'kind': item.kind,
                'path': item.path.slice(0, 160),
                'elapsed_ms': Math.max(0, Date.now() - (attempt?.startedAt || item.startedAt)),
                'attempt': attempt?.attempt || 0,
                'state': attempt?.state || 'unknown',
            };
        });
        return {
            'tile_status': pending.length ? 'pending' : 'finished',
            'tile_total': snapshot.total,
            'tile_completed': snapshot.completed,
            'tile_succeeded': snapshot.succeeded,
            'tile_failed': snapshot.failed,
            'tile_cancelled': snapshot.cancelled,
            'tile_pending': pending.length,
            'tile_last_error': this.entryTileLastError,
            'tile_pending_resources': JSON.stringify(samples),
        };
    }

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.Map_ViewChanged, this.onMapViewChanged, this);
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.releaseAllTiles, this);
    }

    public initData(viewNode: cc.Node, contentNode: cc.Node): void {
        this.loadVersion++;
        this.isReleased = false;
        this.tileRangeKey = '';
        this.tileRangeTiles = [];
        this.managerTileRangeKey = '';
        this.edgeTileRangeKey = '';
        this.tileRefreshPending = false;
        this.entryTileSnapshot = null;
        this.entryTileAttempts.clear();
        this.entryTileLastError = '';
        this.viewNode = viewNode;
        this.contentNode = contentNode;
        this.clearAllTiles();
        this.createBgLayer();
        this.createEdgeTileDefinitions();
        this.refreshTiles();
    }

    public refreshTilesNow(): void {
        if (this.isReleased || ResManager.Instance?.isExiting || !this.viewNode || !this.contentNode || !this.bgLayer)
            return;

        this.refreshTiles();
    }

    public async waitForVisibleTilesReady(onProgress?: (progress: number) => void): Promise<void> {
        if (
            this.isReleased ||
            ResManager.Instance?.isExiting ||
            !this.viewNode ||
            !cc.isValid(this.viewNode, true) ||
            !this.contentNode ||
            !cc.isValid(this.contentNode, true) ||
            !this.bgLayer
        ) {
            onProgress?.(1);
            return;
        }

        const loadVersion = this.loadVersion;
        this.refreshTilesNow();
        const visibleRect = this.getVisibleRectInContent();
        const visibleRange = this.getTileRange(visibleRect, 0);
        const visibleTiles: Array<{ row: number; col: number; key: string }> = [];
        for (let row = visibleRange.startRow; row <= visibleRange.endRow; row++) {
            for (let col = visibleRange.startCol; col <= visibleRange.endCol; col++) {
                visibleTiles.push({ row, col, key: this.getTileKey(row, col) });
            }
        }

        const visibleEdgeTiles = this.getEdgeTilesInRect(visibleRect);
        const total = visibleTiles.length + visibleEdgeTiles.length;
        const snapshot: EntryTileSnapshot = {
            total,
            completed: 0,
            succeeded: 0,
            failed: 0,
            cancelled: 0,
            pending: new Map(),
        };
        this.entryTileSnapshot = snapshot;
        let completed = 0;
        const pendingLoads: Array<Promise<void>> = [];
        const reportProgress = (): void => {
            const progress = total > 0 ? Math.min(0.99, completed / total) : 0;
            onProgress?.(progress);
        };
        const trackLoad = (options: EntryTileTrackOptions): void => {
            snapshot.pending.set(options.key, options.item);
            const finish = (): void => {
                completed++;
                snapshot.completed++;
                if (options.isLoaded()) snapshot.succeeded++;
                else if (!options.isNeeded()) snapshot.cancelled++;
                else snapshot.failed++;
                snapshot.pending.delete(options.key);
                reportProgress();
            };
            pendingLoads.push(options.promise.then(finish, finish));
        };

        reportProgress();
        visibleTiles.forEach(tile => {
            if (this.tiles[tile.key]) {
                completed++;
                snapshot.completed++;
                snapshot.succeeded++;
                return;
            }
            const path = this.getTilePath(tile.row, tile.col);
            trackLoad({
                key: `tile:${tile.key}`,
                promise: this.requestTileLoad(tile.row, tile.col),
                item: { kind: 'tile', path, startedAt: Date.now(), attempt: 0, state: 'loading' },
                isLoaded: () => !!this.tiles[tile.key],
                isNeeded: () => !!this.needTiles[tile.key],
            });
        });
        visibleEdgeTiles.forEach(tile => {
            if (this.edgeTiles[tile.key]) {
                completed++;
                snapshot.completed++;
                snapshot.succeeded++;
                return;
            }
            trackLoad({
                key: `edge:${tile.key}`,
                promise: this.requestEdgeTileLoad(tile),
                item: { kind: 'edge', path: tile.path, startedAt: Date.now(), attempt: 0, state: 'loading' },
                isLoaded: () => !!this.edgeTiles[tile.key],
                isNeeded: () => !!this.needEdgeTiles[tile.key],
            });
        });
        reportProgress();

        await Promise.all(pendingLoads);
        if (
            loadVersion !== this.loadVersion ||
            this.isReleased ||
            ResManager.Instance?.isExiting ||
            !cc.isValid(this.viewNode, true) ||
            !cc.isValid(this.contentNode, true)
        ) {
            onProgress?.(1);
            return;
        }

        onProgress?.(1);
    }

    public releaseOffscreenPreloadedTiles(): void {
        if (this.isReleased || !this.viewNode || !this.contentNode || !this.bgLayer) return;
        const bufferedRange = this.getTileRange(this.getVisibleRectInContent());
        const visibleTilePaths = this.getTilePathsInRange(bufferedRange);
        void ServiceLocator.get<IMapService>(ServiceName.Map).releasePreloadedMapTilesOutside(visibleTilePaths);
    }

    public releaseAllTiles(): void {
        this.loadVersion++;
        this.isReleased = true;
        this.tileRangeKey = '';
        this.tileRangeTiles = [];
        this.managerTileRangeKey = '';
        this.edgeTileRangeKey = '';
        this.tileRefreshPending = false;
        this.clearAllTiles();
    }

    protected onDestroy(): void {
        this.loadVersion++;
        this.isReleased = true;
        this.clearAllTiles();
        super.onDestroy();
    }

    private onMapViewChanged(data?: { defer?: boolean }): void {
        if (data?.defer) {
            this.tileRefreshPending = true;
            return;
        }
        this.tileRefreshPending = false;
        this.refreshTilesNow();
    }

    lateUpdate(): void {
        if (!this.tileRefreshPending) return;
        this.tileRefreshPending = false;
        this.refreshTilesNow();
    }

    private createBgLayer(): void {
        const oldLayer = this.contentNode.getChildByName(MainLayerName.MapBgLayer);
        if (oldLayer) {
            oldLayer.destroy();
        }

        this.bgLayer = new cc.Node(MainLayerName.MapBgLayer);
        this.bgLayer.parent = this.contentNode;
        this.bgLayer.setAnchorPoint(0.5, 1);
        this.bgLayer.setPosition(0, 0);
        this.bgLayer.setContentSize(MainMapBg.Width, MainMapBg.Height);
        this.bgLayer.zIndex = LayerZIndex.MapBgLayer;
    }

    private refreshTiles(): void {
        if (!this.bgLayer) return;

        const rect = this.getVisibleRectInContent();
        const bufferedRange = this.getTileRange(rect);
        const bufferedRangeKey = this.getTileRangeKey(bufferedRange);
        const shouldPrunePreloadedTiles = bufferedRangeKey !== this.managerTileRangeKey;
        const nextNeedTiles: { [key: string]: boolean } = {};
        const loadTiles: Array<{ row: number; col: number }> = [];
        const tileRangeKey = this.getTileRangeKey(bufferedRange);
        const tileRangeChanged = tileRangeKey !== this.tileRangeKey;
        if (!tileRangeChanged && this.tileRangeTiles.every(key => !!this.tiles[key] || !!this.loadingTiles[key])) {
            if (shouldPrunePreloadedTiles) {
                this.managerTileRangeKey = bufferedRangeKey;
                this.releaseOffscreenPreloadedTiles();
            }
            this.refreshEdgeTiles(rect);
            return;
        }
        this.tileRangeKey = tileRangeKey;
        this.tileRangeTiles = [];

        for (let row = bufferedRange.startRow; row <= bufferedRange.endRow; row++) {
            for (let col = bufferedRange.startCol; col <= bufferedRange.endCol; col++) {
                const key = this.getTileKey(row, col);
                this.tileRangeTiles.push(key);
                nextNeedTiles[key] = true;

                if (!this.tiles[key] && !this.loadingTiles[key]) {
                    loadTiles.push({ row, col });
                }
            }
        }

        this.needTiles = nextNeedTiles;
        this.removeUnusedTiles();

        for (const tile of loadTiles) {
            const key = this.getTileKey(tile.row, tile.col);
            if (!this.tiles[key] && !this.loadingTiles[key]) {
                void this.requestTileLoad(tile.row, tile.col);
            }
        }

        if (shouldPrunePreloadedTiles) {
            this.managerTileRangeKey = bufferedRangeKey;
            this.releaseOffscreenPreloadedTiles();
        }
        this.refreshEdgeTiles(rect);
    }

    private getTileRange(rect: MapVisibleRect, buffer = MainMapBg.Buffer): MapTileRange {
        const left = -MainMapBg.Width * 0.5;
        const top = MainMapBg.CenterY + MainMapBg.Height * 0.5;
        const right = left + MainMapBg.Width;
        const bottom = top - MainMapBg.Height;
        const bufferSize = MainMapBg.TileSize * buffer;
        if (
            rect.maxX + bufferSize < left ||
            rect.minX - bufferSize > right ||
            rect.maxY + bufferSize < bottom ||
            rect.minY - bufferSize > top
        ) {
            return { startRow: 0, endRow: -1, startCol: 0, endCol: -1 };
        }

        return {
            startCol: this.clamp(Math.floor((rect.minX - left) / MainMapBg.TileSize) - buffer, 0, MainMapBg.Col - 1),
            endCol: this.clamp(Math.floor((rect.maxX - left) / MainMapBg.TileSize) + buffer, 0, MainMapBg.Col - 1),
            startRow: this.clamp(Math.floor((top - rect.maxY) / MainMapBg.TileSize) - buffer, 0, MainMapBg.Row - 1),
            endRow: this.clamp(Math.floor((top - rect.minY) / MainMapBg.TileSize) + buffer, 0, MainMapBg.Row - 1),
        };
    }

    private getTileRangeKey(range: MapTileRange): string {
        return `${range.startRow}:${range.endRow}:${range.startCol}:${range.endCol}`;
    }

    private getTilePathsInRange(range: MapTileRange): string[] {
        const paths: string[] = [];
        for (let row = range.startRow; row <= range.endRow; row++) {
            for (let col = range.startCol; col <= range.endCol; col++) {
                paths.push(this.getTilePath(row, col));
            }
        }
        return paths;
    }

    private async loadTileSpriteFrameWithRetries(
        path: string,
        shouldContinue: () => boolean,
        getPreloadedSpriteFrame?: () => cc.SpriteFrame | null,
    ): Promise<{ spriteFrame: cc.SpriteFrame | null; fromPreload: boolean }> {
        let spriteFrame: cc.SpriteFrame | null = null;
        let fromPreload = false;
        const diagnostic: EntryTileRequest = {
            kind: 'tile',
            path,
            startedAt: Date.now(),
            attempt: 0,
            state: 'loading',
        };
        this.entryTileAttempts.set(path, diagnostic);
        try {
            for (let attempt = 0; attempt <= MapLoad.MaxTileLoadRetries; attempt++) {
                // Stop retrying once this tile leaves the current needed range.
                if (!shouldContinue()) break;

                diagnostic.attempt = attempt + 1;
                diagnostic.state = 'loading';
                spriteFrame = getPreloadedSpriteFrame ? getPreloadedSpriteFrame() : null;
                fromPreload = !!spriteFrame;
                let loadError = '';
                try {
                    if (!spriteFrame) {
                        spriteFrame = (await ResManager.Instance.IE_GetAsset(
                            BundleName.BundleMain,
                            path,
                            cc.SpriteFrame,
                        )) as cc.SpriteFrame | null;
                    }
                } catch (error) {
                    loadError = error instanceof Error ? error.name.slice(0, 80) : 'load_error';
                }

                if (spriteFrame) break;
                if (this.entryTileAttempts.get(path) === diagnostic) {
                    this.entryTileLastError = loadError || 'asset_unavailable';
                }
                if (!shouldContinue()) break;
                if (attempt >= MapLoad.MaxTileLoadRetries) break;

                const delayMs = MapLoad.TileLoadRetryDelayMs * (attempt + 1);
                diagnostic.state = 'retry_wait';
                await new Promise<void>(resolve => setTimeout(resolve, delayMs));
            }
            return { spriteFrame, fromPreload };
        } finally {
            if (this.entryTileAttempts.get(path) === diagnostic) this.entryTileAttempts.delete(path);
        }
    }

    private requestTileLoad(row: number, col: number): Promise<void> {
        const key = this.getTileKey(row, col);
        if (this.tiles[key]) return Promise.resolve();

        const existingPromise = this.tileLoadPromises[key];
        if (existingPromise) return existingPromise;

        const tileLoadPromises = this.tileLoadPromises;
        const loadPromise = this.loadTile(row, col);
        tileLoadPromises[key] = loadPromise;
        const clearLoadPromise = (): void => {
            if (tileLoadPromises[key] === loadPromise) delete tileLoadPromises[key];
        };
        void loadPromise.then(clearLoadPromise, clearLoadPromise);
        return loadPromise;
    }

    private async loadTile(row: number, col: number): Promise<void> {
        if (this.isReleased || ResManager.Instance?.isExiting) return;
        const key = this.getTileKey(row, col);
        const path = this.getTilePath(row, col);
        const version = this.loadVersion;
        const loadingTiles = this.loadingTiles || (this.loadingTiles = {});
        loadingTiles[key] = true;

        let spriteFrame: cc.SpriteFrame | null = null;
        let fromPreload = false;
        try {
            const result = await this.loadTileSpriteFrameWithRetries(
                path,
                () =>
                    version === this.loadVersion &&
                    !this.isReleased &&
                    !ResManager.Instance?.isExiting &&
                    !!this.needTiles[key],
                () => ServiceLocator.get<IMapService>(ServiceName.Map).getPreloadedMapTile(path),
            );
            spriteFrame = result.spriteFrame;
            fromPreload = result.fromPreload;
        } finally {
            delete loadingTiles[key];
        }

        if (!spriteFrame) return;
        if (ResManager.Instance?.isExiting) {
            return;
        }

        const latestPreload = ServiceLocator.get<IMapService>(ServiceName.Map).getPreloadedMapTile(path);
        if (!fromPreload && latestPreload === spriteFrame) {
            fromPreload = true;
        }

        if (version !== this.loadVersion || this.isReleased || !this.bgLayer || !this.needTiles[key]) {
            if (!fromPreload) {
                ResManager.Instance.ReleaseAsset(spriteFrame);
            }
            return;
        }

        spriteFrame.addRef();

        if (version !== this.loadVersion || this.isReleased || !this.bgLayer || !this.needTiles[key]) {
            spriteFrame.decRef();
            return;
        }

        const tileNode = new cc.Node(key);
        tileNode.parent = this.bgLayer;
        tileNode.setAnchorPoint(0.5, 0.5);
        tileNode.setContentSize(MainMapBg.TileSize, MainMapBg.TileSize);
        tileNode.setPosition(this.getTilePosition(row, col));

        const sprite = tileNode.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = spriteFrame;

        this.tiles[key] = {
            node: tileNode,
            spriteFrame,
        };
    }

    private removeUnusedTiles(): void {
        const keys = Object.keys(this.tiles);
        for (const key of keys) {
            if (this.needTiles[key]) continue;

            this.removeTile(key);
        }
    }

    private clearAllTiles(): void {
        const keys = Object.keys(this.tiles);
        for (const key of keys) {
            this.removeTile(key);
        }

        const edgeKeys = Object.keys(this.edgeTiles);
        for (const key of edgeKeys) {
            this.removeEdgeTile(key);
        }

        this.tiles = {};
        this.loadingTiles = {};
        this.tileLoadPromises = {};
        this.needTiles = {};
        this.edgeDefinitions = [];
        this.edgeTiles = {};
        this.loadingEdgeTiles = {};
        this.edgeTileLoadPromises = {};
        this.needEdgeTiles = {};
    }

    private removeTile(key: string): void {
        const tile = this.tiles[key];
        if (!tile) return;

        if (tile.node && cc.isValid(tile.node)) {
            tile.node.destroy();
        }

        if (tile.spriteFrame) {
            tile.spriteFrame.decRef();
        }

        delete this.tiles[key];
    }

    private createEdgeTileDefinitions(): void {
        const outerContent = this.contentNode.parent;
        if (!outerContent) return;

        const left = outerContent.getChildByName('left');
        const right = outerContent.getChildByName('right');
        const top = outerContent.getChildByName('top');
        const bottom = outerContent.getChildByName('bottom');
        if (!left || !right || !top || !bottom) return;

        const tileSize = MainMapBg.TileSize;
        const halfTileSize = tileSize * 0.5;
        const lastCol = MainMapBg.Col + 1;
        const bottomRow = MainMapBg.Row + 1;
        let x = -MainMapBg.ContentWidth * 0.5;

        for (let col = 0; col <= lastCol; col++) {
            const width = col === 0 || col === lastCol ? halfTileSize : tileSize;
            this.addEdgeTileDefinition({
                row: 0,
                col,
                parent: top,
                position: cc.v2(x + width * 0.5, 0),
                width,
                height: halfTileSize,
            });
            this.addEdgeTileDefinition({
                row: bottomRow,
                col,
                parent: bottom,
                position: cc.v2(x + width * 0.5, 0),
                width,
                height: halfTileSize,
            });
            x += width;
        }

        for (let row = 1; row <= MainMapBg.Row; row++) {
            const y = MainMapBg.Height * 0.5 - halfTileSize - (row - 1) * tileSize;
            this.addEdgeTileDefinition({
                row,
                col: 0,
                parent: left,
                position: cc.v2(0, y),
                width: halfTileSize,
                height: tileSize,
            });
            this.addEdgeTileDefinition({
                row,
                col: lastCol,
                parent: right,
                position: cc.v2(0, y),
                width: halfTileSize,
                height: tileSize,
            });
        }
    }

    private addEdgeTileDefinition(options: MapEdgeTileOptions): void {
        const worldPosition = options.parent.convertToWorldSpaceAR(options.position);
        const mapPosition = this.contentNode.convertToNodeSpaceAR(worldPosition);
        const key = `${options.row}_${options.col}`;
        this.edgeDefinitions.push({
            ...options,
            key,
            path: `${MainMapBg.Path}/LRTB/${key}`,
            mapPosition,
        });
    }

    private refreshEdgeTiles(rect: MapVisibleRect): void {
        const buffer = MainMapBg.TileSize * MainMapBg.Buffer;
        const nextNeedEdgeTiles: { [key: string]: boolean } = {};
        const nextNeedEdgeTileKeys: string[] = [];

        this.getEdgeTilesInRect(rect, buffer).forEach(tile => {
            nextNeedEdgeTiles[tile.key] = true;
            nextNeedEdgeTileKeys.push(tile.key);
        });

        const edgeTileRangeKey = nextNeedEdgeTileKeys.join('|');
        if (
            edgeTileRangeKey === this.edgeTileRangeKey &&
            nextNeedEdgeTileKeys.every(key => !!this.edgeTiles[key] || this.loadingEdgeTiles[key] !== undefined)
        ) {
            return;
        }
        this.edgeTileRangeKey = edgeTileRangeKey;

        this.needEdgeTiles = nextNeedEdgeTiles;
        Object.keys(this.edgeTiles).forEach(key => {
            if (!nextNeedEdgeTiles[key]) this.removeEdgeTile(key);
        });

        this.edgeDefinitions.forEach(tile => {
            if (!nextNeedEdgeTiles[tile.key] || this.edgeTiles[tile.key] || this.loadingEdgeTiles[tile.key]) {
                return;
            }

            void this.requestEdgeTileLoad(tile);
        });
    }

    private getEdgeTilesInRect(rect: MapVisibleRect, buffer = 0): MapEdgeTileDefinition[] {
        const minX = rect.minX - buffer;
        const maxX = rect.maxX + buffer;
        const minY = rect.minY - buffer;
        const maxY = rect.maxY + buffer;
        return this.edgeDefinitions.filter(tile => {
            const tileMinX = tile.mapPosition.x - tile.width * 0.5;
            const tileMaxX = tile.mapPosition.x + tile.width * 0.5;
            const tileMinY = tile.mapPosition.y - tile.height * 0.5;
            const tileMaxY = tile.mapPosition.y + tile.height * 0.5;
            return !(tileMaxX < minX || tileMinX > maxX || tileMaxY < minY || tileMinY > maxY);
        });
    }

    private requestEdgeTileLoad(tile: MapEdgeTileDefinition): Promise<void> {
        if (this.edgeTiles[tile.key]) return Promise.resolve();

        const existingPromise = this.edgeTileLoadPromises[tile.key];
        if (existingPromise) return existingPromise;

        const edgeTileLoadPromises = this.edgeTileLoadPromises;
        const loadPromise = this.loadEdgeTile(tile);
        edgeTileLoadPromises[tile.key] = loadPromise;
        const clearLoadPromise = (): void => {
            if (edgeTileLoadPromises[tile.key] === loadPromise) delete edgeTileLoadPromises[tile.key];
        };
        void loadPromise.then(clearLoadPromise, clearLoadPromise);
        return loadPromise;
    }

    private async loadEdgeTile(tile: MapEdgeTileDefinition): Promise<void> {
        if (this.isReleased || ResManager.Instance?.isExiting) return;
        const version = this.loadVersion;
        const loadingEdgeTiles = this.loadingEdgeTiles || (this.loadingEdgeTiles = {});
        loadingEdgeTiles[tile.key] = version;
        let spriteFrame: cc.SpriteFrame | null = null;

        try {
            const result = await this.loadTileSpriteFrameWithRetries(
                tile.path,
                () =>
                    version === this.loadVersion &&
                    !this.isReleased &&
                    !ResManager.Instance?.isExiting &&
                    !!this.needEdgeTiles[tile.key],
            );
            spriteFrame = result.spriteFrame;
        } finally {
            if (loadingEdgeTiles[tile.key] === version) {
                delete loadingEdgeTiles[tile.key];
            }
        }

        if (!spriteFrame) return;
        if (ResManager.Instance?.isExiting) {
            return;
        }

        if (
            version !== this.loadVersion ||
            this.isReleased ||
            !this.needEdgeTiles[tile.key] ||
            !cc.isValid(tile.parent)
        ) {
            ResManager.Instance.ReleaseAsset(spriteFrame);
            return;
        }

        spriteFrame.addRef();
        if (version !== this.loadVersion || this.isReleased || !this.needEdgeTiles[tile.key]) {
            spriteFrame.decRef();
            return;
        }

        const tileNode = new cc.Node(tile.key);
        tileNode.parent = tile.parent;
        tileNode.setAnchorPoint(0.5, 0.5);
        tileNode.setContentSize(tile.width, tile.height);
        tileNode.setPosition(tile.position);

        const sprite = tileNode.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = spriteFrame;

        this.edgeTiles[tile.key] = { node: tileNode, spriteFrame };
    }

    private removeEdgeTile(key: string): void {
        const tile = this.edgeTiles[key];
        if (!tile) return;

        if (tile.node && cc.isValid(tile.node)) {
            tile.node.destroy();
        }

        tile.spriteFrame.decRef();
        delete this.edgeTiles[key];
    }

    private getVisibleRectInContent(): { minX: number; maxX: number; minY: number; maxY: number } {
        const width = this.viewNode.width;
        const height = this.viewNode.height;
        const left = -this.viewNode.anchorX * width;
        const right = (1 - this.viewNode.anchorX) * width;
        const bottom = -this.viewNode.anchorY * height;
        const top = (1 - this.viewNode.anchorY) * height;

        const points = [cc.v2(left, bottom), cc.v2(left, top), cc.v2(right, bottom), cc.v2(right, top)];

        let minX = Number.MAX_VALUE;
        let maxX = -Number.MAX_VALUE;
        let minY = Number.MAX_VALUE;
        let maxY = -Number.MAX_VALUE;

        for (const point of points) {
            const worldPos = this.viewNode.convertToWorldSpaceAR(point);
            const contentPos = this.contentNode.convertToNodeSpaceAR(worldPos);
            minX = Math.min(minX, contentPos.x);
            maxX = Math.max(maxX, contentPos.x);
            minY = Math.min(minY, contentPos.y);
            maxY = Math.max(maxY, contentPos.y);
        }

        return { minX, maxX, minY, maxY };
    }

    private getTilePosition(row: number, col: number): cc.Vec2 {
        const left = -MainMapBg.Width * 0.5;
        const top = MainMapBg.CenterY + MainMapBg.Height * 0.5;
        const x = left + col * MainMapBg.TileSize + MainMapBg.TileSize * 0.5;
        const y = top - row * MainMapBg.TileSize - MainMapBg.TileSize * 0.5;
        return cc.v2(x, y);
    }

    private getTileKey(row: number, col: number): string {
        return `${row}_${col}`;
    }

    private getTilePath(row: number, col: number): string {
        return `${MainMapBg.Path}/${row + 1}_${col + 1}`;
    }

    private clamp(value: number, min: number, max: number): number {
        return Math.min(Math.max(value, min), max);
    }
}
