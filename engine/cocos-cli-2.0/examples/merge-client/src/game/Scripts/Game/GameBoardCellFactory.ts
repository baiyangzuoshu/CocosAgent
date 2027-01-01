import { ResManager } from '../../FrameWork/manager/ResManager';
import { BundleName, LayerZIndex, PieceHigh, PieceWidth } from '../Config/Constant';

type GameBoardCellFactoryOwner = {
    getChildByUrl(path: string): cc.Node;
};
type CreatePrefabCellOptions = {
    parentGroup: cc.Node | undefined;
    prefabPath: string;
    index: number;
    syncSiblingIndex?: boolean;
    rowIndex?: number;
};
type CreatePieceCellOptions = {
    mist2?: boolean;
    parentGroup: cc.Node | undefined;
    index: number;
    syncSiblingIndex?: boolean;
    rowIndex?: number;
};

export type GameBoardRowGroups = {
    items: cc.Node;
    bottom: cc.Node;
    top: cc.Node;
    topEffect: cc.Node;
};

const BoardCellZIndexRowStep = LayerZIndex.BoardCellRowStep;

type PieceSelectedNode = cc.Node & {
    __pieceSelectedScaleTween?: cc.Tween;
};

const PieceSelectedScale = {
    Initial: 0,
    InitialOpacity: 0,
    ExpandDuration: 0.1,
    FadeInDuration: 0.08,
    RecoverDuration: 0.03,
    ContractDuration: 0.03,
    SettleDuration: 0.07,
};

export default class GameBoardCellFactory {
    private constructor() {}
    private static prefabs: Map<string, cc.Prefab> = new Map();
    private static loadingPrefabs: Map<string, Promise<cc.Prefab | undefined>> = new Map();
    private static releaseVersion = 0;
    public static createPieceVisual(source: cc.Node, skipTransferredEffects = false): cc.Node {
        const simple = source
            .getComponents(cc.Component)
            .every(
                component =>
                    component instanceof cc.Sprite ||
                    component instanceof cc.Button ||
                    component instanceof cc.Widget ||
                    component instanceof cc.BlockInputEvents,
            );
        if (!simple) {
            return cc.instantiate(source);
        }
        const node = new cc.Node();
        node.name = source.name;
        node.active = source.active;
        const sourceSprite = source.getComponent(cc.Sprite);
        if (sourceSprite) {
            const sprite = node.addComponent(cc.Sprite);
            sprite.enabled = sourceSprite.enabled;
            sprite.type = sourceSprite.type;
            sprite.sizeMode = sourceSprite.sizeMode;
            sprite.trim = sourceSprite.trim;
            sprite.fillType = sourceSprite.fillType;
            sprite.fillCenter = sourceSprite.fillCenter;
            sprite.fillStart = sourceSprite.fillStart;
            sprite.fillRange = sourceSprite.fillRange;
            sprite.srcBlendFactor = sourceSprite.srcBlendFactor;
            sprite.dstBlendFactor = sourceSprite.dstBlendFactor;
            sprite.spriteFrame = sourceSprite.spriteFrame;
            sprite.setMaterial(0, sourceSprite.getMaterial(0));
        }
        node.setPosition(source.position);
        node.setScale(source.scaleX, source.scaleY, source.scaleZ);
        node.angle = source.angle;
        node.skewX = source.skewX;
        node.skewY = source.skewY;
        node.setAnchorPoint(source.anchorX, source.anchorY);
        node.setContentSize(source.width, source.height);
        node.opacity = source.opacity;
        node.color = source.color;
        node.group = source.group;
        node.zIndex = source.zIndex;
        source.children.forEach(child => {
            if (!cc.isValid(child, true) || (!child.active && child.name !== 'effect')) return;
            if (
                skipTransferredEffects &&
                ['FX_fsqsg', 'FX_bingxuedaiji', 'FX_wannengbaoshi', 'FX_manjijbbs'].indexOf(child.name) >= 0
            )
                return;
            node.addChild(GameBoardCellFactory.createPieceVisual(child, skipTransferredEffects));
        });
        return node;
    }

    public static getCellZIndex(rowIndex: number, columnIndex: number) {
        return rowIndex * BoardCellZIndexRowStep + columnIndex;
    }

    private static async loadPrefab(prefabPath: string) {
        const cachedPrefab = GameBoardCellFactory.prefabs.get(prefabPath);
        if (cachedPrefab) {
            return cachedPrefab;
        }

        const loadingPrefab = GameBoardCellFactory.loadingPrefabs.get(prefabPath);
        if (loadingPrefab) {
            return loadingPrefab;
        }

        const version = GameBoardCellFactory.releaseVersion;
        const loadingState: { promise?: Promise<cc.Prefab | undefined> } = {};
        const loading = ResManager.Instance.IE_GetAsset(BundleName.BundleMain, prefabPath, cc.Prefab)
            .then(asset => {
                const prefab = asset as cc.Prefab;
                if (GameBoardCellFactory.loadingPrefabs.get(prefabPath) === loadingState.promise) {
                    GameBoardCellFactory.loadingPrefabs.delete(prefabPath);
                }
                if (!prefab || version !== GameBoardCellFactory.releaseVersion) {
                    return undefined;
                }

                prefab.addRef();
                GameBoardCellFactory.prefabs.set(prefabPath, prefab);
                return prefab;
            })
            .catch(() => {
                if (GameBoardCellFactory.loadingPrefabs.get(prefabPath) === loadingState.promise) {
                    GameBoardCellFactory.loadingPrefabs.delete(prefabPath);
                }
                return undefined;
            });
        loadingState.promise = loading;
        GameBoardCellFactory.loadingPrefabs.set(prefabPath, loading);
        return loading;
    }

    private static async createPrefabCell(options: CreatePrefabCellOptions) {
        const { parentGroup, prefabPath, index, syncSiblingIndex = false, rowIndex = 0 } = options;
        if (!parentGroup || !cc.isValid(parentGroup, true)) return undefined;
        const prefab = await GameBoardCellFactory.loadPrefab(prefabPath);
        if (!parentGroup || !cc.isValid(parentGroup, true)) return undefined;
        if (!prefab) return undefined;
        const node = cc.instantiate(prefab);
        node.parent = parentGroup;
        node.name = `piece${index + 1}`;
        node.width = PieceWidth;
        node.height = PieceHigh;
        node.zIndex = GameBoardCellFactory.getCellZIndex(rowIndex, index);
        if (syncSiblingIndex) {
            node.setSiblingIndex(index);
        }
        return node;
    }

    private static createHorizontalRowGroup(parent: cc.Node, rowIndex: number) {
        const group = new cc.Node();
        parent.addChild(group);
        group.name = `group${rowIndex}`;
        group.height = PieceHigh;
        const parentLayout = parent.getComponent(cc.Layout);
        if (!parentLayout || !parentLayout.enabled) {
            group.position = new cc.Vec3(0, rowIndex * PieceHigh, 0);
        }
        group.zIndex = GameBoardCellFactory.getCellZIndex(rowIndex, 0);
        group.setSiblingIndex(rowIndex);
        const layout = group.addComponent(cc.Layout);
        layout.type = cc.Layout.Type.HORIZONTAL;
        layout.resizeMode = cc.Layout.ResizeMode.CONTAINER;
        return group;
    }

    private static getIndexedNodeValue(node: cc.Node, prefix: string) {
        const match = node.name.match(new RegExp(`^${prefix}(\\d+)$`));
        return match ? Number(match[1]) : Number.MAX_VALUE;
    }

    private static normalizeNamedChildren(parent: cc.Node | undefined, prefix: string) {
        if (!parent || !cc.isValid(parent)) {
            return;
        }

        const sortedChildren = parent.children
            .slice()
            .sort(
                (a, b) =>
                    GameBoardCellFactory.getIndexedNodeValue(a, prefix) -
                    GameBoardCellFactory.getIndexedNodeValue(b, prefix),
            );
        sortedChildren.forEach((node, index) => node.setSiblingIndex(index));
    }

    public static getRowGroup(root: cc.Node | undefined, rowIndex: number) {
        const expectedName = `group${rowIndex}`;
        const indexedGroup = root?.children[rowIndex];
        return indexedGroup?.name === expectedName ? indexedGroup : root?.getChildByName(expectedName);
    }

    public static getPieceCell(parentGroup: cc.Node | undefined, columnIndex: number) {
        const expectedName = `piece${columnIndex + 1}`;
        const indexedCell = parentGroup?.children[columnIndex];
        return indexedCell?.name === expectedName ? indexedCell : parentGroup?.getChildByName(expectedName);
    }

    public static normalizeBoardRows(owner: GameBoardCellFactoryOwner) {
        const roots = ['items', 'bottom', 'top', 'topEffect'].map(name => owner.getChildByUrl(`Root/Board/${name}`));
        roots.forEach(root => {
            if (!root || !cc.isValid(root)) {
                return;
            }

            GameBoardCellFactory.normalizeNamedChildren(root, 'group');
            root.children.forEach((group, rowIndex) => {
                GameBoardCellFactory.normalizeNamedChildren(group, 'piece');
                group.zIndex = GameBoardCellFactory.getCellZIndex(rowIndex, 0);
                group.getComponent(cc.Layout)?.updateLayout();
                if (root.name === 'items') {
                    group.children.forEach(cell => {
                        const itemNode = cell.children.find(
                            child => child.name.includes('itemC') || child.name.includes('ItemC'),
                        );
                        if (itemNode && cc.isValid(itemNode)) {
                            itemNode.setPosition(0, 0);
                        }
                    });
                }
            });
            const rootLayout = root.getComponent(cc.Layout);
            if (rootLayout?.enabled) {
                rootLayout.updateLayout();
            } else {
                root.children.forEach((group, rowIndex) => group.setPosition(0, rowIndex * PieceHigh));
            }
        });
    }

    public static createRowGroups(owner: GameBoardCellFactoryOwner, rowIndex: number): GameBoardRowGroups | undefined {
        const itemsRoot = owner.getChildByUrl('Root/Board/items');
        const bottomRoot = owner.getChildByUrl('Root/Board/bottom');
        const topRoot = owner.getChildByUrl('Root/Board/top');
        const topEffectRoot = owner.getChildByUrl('Root/Board/topEffect');
        if (!itemsRoot || !bottomRoot || !topRoot || !topEffectRoot) {
            return undefined;
        }

        return {
            items: GameBoardCellFactory.createHorizontalRowGroup(itemsRoot, rowIndex),
            bottom: GameBoardCellFactory.createHorizontalRowGroup(bottomRoot, rowIndex),
            top: GameBoardCellFactory.createHorizontalRowGroup(topRoot, rowIndex),
            topEffect: GameBoardCellFactory.createHorizontalRowGroup(topEffectRoot, rowIndex),
        };
    }

    public static createPieceItemCell(options: CreatePieceCellOptions) {
        return GameBoardCellFactory.createPrefabCell({
            ...options,
            prefabPath: options.mist2 ? 'GUI/Mist2/UIPieceItem' : 'GUI/Game/UIPieceItem',
        });
    }

    public static playPieceSelectedAnimation(selectedNode: cc.Node | undefined) {
        if (!selectedNode || !cc.isValid(selectedNode)) {
            return;
        }
        const node = selectedNode as PieceSelectedNode;
        GameBoardCellFactory.stopPieceSelectedAnimation(node);
        node.setScale(PieceSelectedScale.Initial, PieceSelectedScale.Initial);
        node.opacity = PieceSelectedScale.InitialOpacity;
        const expandTween = cc
            .tween()
            .to(PieceSelectedScale.ExpandDuration, { scaleX: 1.1, scaleY: 1.1 }, { easing: 'linear' });
        const fadeInTween = cc.tween().to(PieceSelectedScale.FadeInDuration, { opacity: 255 }, { easing: 'linear' });
        const tween = cc
            .tween(node)
            .parallel(expandTween, fadeInTween)
            .to(PieceSelectedScale.RecoverDuration, { scaleX: 1, scaleY: 1 }, { easing: 'linear' })
            .to(PieceSelectedScale.ContractDuration, { scaleX: 0.9, scaleY: 0.9 }, { easing: 'linear' })
            .to(PieceSelectedScale.SettleDuration, { scaleX: 1, scaleY: 1 }, { easing: 'linear' })
            .call(() => {
                if (node.__pieceSelectedScaleTween === tween) {
                    node.__pieceSelectedScaleTween = undefined;
                    GameBoardCellFactory.restorePieceSelectedTransform(node);
                }
            });
        node.__pieceSelectedScaleTween = tween;
        tween.start();
    }

    public static setPieceSelectedVisible(selectedNode: cc.Node | undefined, visible: boolean, playAnimation = true) {
        if (!selectedNode || !cc.isValid(selectedNode)) {
            return;
        }
        const node = selectedNode as PieceSelectedNode;
        if (!visible) {
            GameBoardCellFactory.stopPieceSelectedAnimation(node);
            GameBoardCellFactory.restorePieceSelectedTransform(node);
            node.active = false;
            return;
        }
        node.active = true;
        if (!playAnimation) {
            GameBoardCellFactory.stopPieceSelectedAnimation(node);
            GameBoardCellFactory.restorePieceSelectedTransform(node);
            return;
        }
        GameBoardCellFactory.playPieceSelectedAnimation(node);
    }

    private static stopPieceSelectedAnimation(node: PieceSelectedNode) {
        node.__pieceSelectedScaleTween?.stop();
        node.__pieceSelectedScaleTween = undefined;
    }

    private static restorePieceSelectedTransform(node: PieceSelectedNode) {
        if (!cc.isValid(node)) {
            return;
        }
        node.setScale(1, 1);
        node.opacity = 255;
    }

    public static createPieceBottomCell(options: CreatePieceCellOptions) {
        return GameBoardCellFactory.createPrefabCell({
            ...options,
            prefabPath: options.mist2 ? 'GUI/Mist2/UIPieceBottom' : 'GUI/Game/UIPieceBottom',
        });
    }

    public static createPieceTopCell(options: CreatePieceCellOptions) {
        return GameBoardCellFactory.createPrefabCell({
            ...options,
            prefabPath: 'GUI/Game/UIPieceTop',
        });
    }

    public static createMistPieceTopCell(options: CreatePieceCellOptions) {
        return GameBoardCellFactory.createPrefabCell({
            ...options,
            prefabPath: options.mist2 ? 'GUI/Mist2/UIPieceTopMist' : 'GUI/Game/UIPieceTopMist',
        });
    }

    public static releasePrefabs() {
        GameBoardCellFactory.releaseVersion++;
        GameBoardCellFactory.prefabs.forEach(prefab => {
            prefab.decRef();
        });
        GameBoardCellFactory.prefabs.clear();
        GameBoardCellFactory.loadingPrefabs.clear();
    }
}
