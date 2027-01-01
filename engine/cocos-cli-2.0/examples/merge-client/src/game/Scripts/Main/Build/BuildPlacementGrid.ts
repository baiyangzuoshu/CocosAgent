import { EventManager } from '../../../FrameWork/manager/EventManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { LayerZIndex, MainPrefabPath, ModelName, ServiceName } from '../../Config/Constant';
import { UIControllerName } from '../../Config/UIEventName';
import type MapDataModel from '../../DataModel/MapDataModel';
import DataManager from '../../Manager/DataManager';
import type { IMapService } from '../../Service/MapService';
import MainAsset from '../MainAsset';
import MainBuildAccess from '../MainBuildAccess';

type GridPreview = {
    x: number;
    y: number;
    lotx: number;
    loty: number;
    ignoreGitemid: number;
    showAllAvailable: boolean;
};

type GridStyles = {
    footprint: cc.Sprite;
    available: cc.Sprite;
    blocked: cc.Sprite;
};

type GridTile = {
    sprite: cc.Sprite;
    style: cc.Sprite | null;
};

type CellAvailability = {
    x: number;
    y: number;
    available: boolean;
};

const gridSize = 20;

// 新建与移动互斥，共用主界面的一套格子。只有当前预览可以收起它。
export default class BuildPlacementGrid extends cc.Component {
    private owner: object | null = null;
    private preview: GridPreview | null = null;
    private drawn: GridPreview | null = null;
    private loading = false;
    private exitStarted = false;
    private styles: GridStyles | null = null;
    private root: cc.Node | null = null;
    private readonly tiles: GridTile[] = [];
    private readonly availability: CellAvailability[] = [];
    private map: IMapService | null = null;
    private model: MapDataModel | undefined;
    private areaRevision = -1;
    private buildRevision = -1;
    private area = -1;
    private width = 0;
    private height = 0;

    public static getOrCreate(main: cc.Node): BuildPlacementGrid {
        return main.getComponent(BuildPlacementGrid) || main.addComponent(BuildPlacementGrid);
    }

    protected onLoad(): void {
        EventManager.getInstance().on(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
    }

    protected onDestroy(): void {
        EventManager.getInstance().off(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.prepareSDKExit();
    }

    private prepareSDKExit(): void {
        this.exitStarted = true;
        this.owner = null;
        this.preview = null;
        this.drawn = null;
        this.styles = null;
        this.map = null;
        this.model = undefined;
        this.availability.length = 0;
        this.tiles.length = 0;
        if (this.root && cc.isValid(this.root, true)) {
            this.root.active = false;
            this.root.destroy();
        }
        this.root = null;
    }

    public show(owner: object, preview: GridPreview): void {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        this.owner = owner;
        this.preview = preview;
        if (this.styles) {
            this.draw(this.styles, preview);
        } else if (!this.loading) {
            void this.loadStyles();
        }
    }

    public hide(owner: object): void {
        if (this.owner !== owner) return;
        this.owner = null;
        this.preview = null;
        if (this.root && cc.isValid(this.root, true)) this.root.active = false;
    }

    private async loadStyles(): Promise<void> {
        const mainAsset = this.node.getComponent(MainAsset);
        if (!mainAsset) {
            console.error('[BuildPlacementGrid] MainAsset unavailable');
            return;
        }

        this.loading = true;
        let prefab: cc.Prefab | null;
        try {
            prefab = await mainAsset.getPrefab(MainPrefabPath.MainPath);
        } catch (error) {
            console.error('[BuildPlacementGrid] load path failed', error);
            return;
        } finally {
            this.loading = false;
        }
        if (
            !prefab ||
            this.exitStarted ||
            ResManager.Instance?.isExiting ||
            !cc.isValid(this, true) ||
            !cc.isValid(this.node, true)
        ) {
            return;
        }

        // MainAsset 持有 prefab。只读取模板样式，每格只创建一个 Sprite。
        const footprint = prefab.data.getChildByName('grid')?.getComponent(cc.Sprite);
        const available = prefab.data.getChildByName('lv')?.getComponent(cc.Sprite);
        const blocked = prefab.data.getChildByName('hong')?.getComponent(cc.Sprite);
        if (!footprint?.spriteFrame || !available?.spriteFrame || !blocked?.spriteFrame) {
            console.error('[BuildPlacementGrid] missing grid/lv/hong sprite in', MainPrefabPath.MainPath);
            return;
        }
        this.styles = { footprint, available, blocked };
        // 加载期间可能换了建筑、移动到另一格或已取消。
        if (this.preview) this.draw(this.styles, this.preview);
    }

    private ensureRoot(map: IMapService, parent: cc.Node): cc.Node {
        if (this.root && cc.isValid(this.root, true)) {
            if (this.root.parent !== parent) this.root.parent = parent;
            return this.root;
        }
        const root = new cc.Node('buildPlaceTileRoot');
        root.active = false;
        root.zIndex = LayerZIndex.MapGridLayer;
        root.parent = parent;
        this.root = root;
        this.tiles.length = 0;
        this.drawn = null;
        const origin = map.getGridPosition(0, 0);
        for (let y = 0; y < gridSize; y++) {
            for (let x = 0; x < gridSize; x++) {
                const node = new cc.Node(`tile_${x}_${y}`);
                const pos = map.getGridPosition(x, y);
                node.setPosition(pos.x - origin.x, pos.y - origin.y);
                node.zIndex = x + y;
                node.parent = root;
                this.tiles.push({ sprite: node.addComponent(cc.Sprite), style: null });
            }
        }
        return root;
    }

    private needsRefresh(map: IMapService, preview: GridPreview): boolean {
        const model = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        const last = this.drawn;
        if (
            !last ||
            this.map !== map ||
            this.model !== model ||
            this.area !== (model?.area ?? -1) ||
            this.areaRevision !== map.areaRevision ||
            this.buildRevision !== (model?.buildRevision ?? -1) ||
            this.width !== map.mapWidth ||
            this.height !== map.mapHeight ||
            last.ignoreGitemid !== preview.ignoreGitemid
        ) {
            this.availability.length = 0;
            this.map = map;
            this.model = model;
            this.area = model?.area ?? -1;
            this.areaRevision = map.areaRevision;
            this.buildRevision = model?.buildRevision ?? -1;
            this.width = map.mapWidth;
            this.height = map.mapHeight;
            return true;
        }
        return (
            last.x !== preview.x ||
            last.y !== preview.y ||
            last.lotx !== preview.lotx ||
            last.loty !== preview.loty ||
            last.showAllAvailable !== preview.showAllAvailable
        );
    }

    private draw(styles: GridStyles, preview: GridPreview): void {
        const map = ServiceLocator.get<IMapService>(ServiceName.Map);
        const layer = map.buildLayer;
        if (!layer || !cc.isValid(layer, true) || !layer.parent || !cc.isValid(layer.parent, true)) {
            if (this.root && cc.isValid(this.root, true)) this.root.active = false;
            return;
        }

        const root = this.ensureRoot(map, layer.parent);
        const { x, y, lotx, loty, ignoreGitemid, showAllAvailable } = preview;
        const maxX = Math.max(0, map.mapWidth - gridSize);
        const maxY = Math.max(0, map.mapHeight - gridSize);
        const startX = Math.min(maxX, Math.max(0, x - Math.floor((gridSize - lotx) / 2)));
        const startY = Math.min(maxY, Math.max(0, y - Math.floor((gridSize - loty) / 2)));
        const pos = map.getGridPosition(startX, startY);
        if (root.x !== layer.x + pos.x || root.y !== layer.y + pos.y) {
            root.setPosition(layer.x + pos.x, layer.y + pos.y);
        }
        if (!this.needsRefresh(map, preview)) {
            if (!root.active) root.active = true;
            return;
        }

        for (let row = 0; row < gridSize; row++) {
            for (let col = 0; col < gridSize; col++) {
                const gridX = startX + col;
                const gridY = startY + row;
                const inside = gridX >= x && gridX < x + lotx && gridY >= y && gridY < y + loty;
                let style = styles.footprint;
                if (!inside) {
                    const available = showAllAvailable || this.isAvailable(gridX, gridY, ignoreGitemid);
                    style = available ? styles.available : styles.blocked;
                }
                const tile = this.tiles[row * gridSize + col];
                if (tile.style === style) continue;
                tile.sprite.sizeMode = style.sizeMode;
                tile.sprite.spriteFrame = style.spriteFrame;
                tile.sprite.node.color = style.node.color;
                tile.style = style;
            }
        }
        this.drawn = preview;
        root.active = true;
    }

    private isAvailable(x: number, y: number, ignoreGitemid: number): boolean {
        const map = this.map;
        if (!map || !this.model) return false;
        // 任一 20 × 20 窗口内的坐标取余后互不冲突。新行列只覆盖移出窗口的格子。
        const index = (y % gridSize) * gridSize + (x % gridSize);
        const cached = this.availability[index];
        if (cached && cached.x === x && cached.y === y) return cached.available;
        const areaID = map.getAreaByGrid(x, y);
        const available =
            areaID !== 1 &&
            MainBuildAccess.isAreaFreeEditable(this.model, areaID) &&
            map.isGridAvailable(x, y, ignoreGitemid);
        if (cached) {
            cached.x = x;
            cached.y = y;
            cached.available = available;
        } else {
            this.availability[index] = { x, y, available };
        }
        return available;
    }
}
