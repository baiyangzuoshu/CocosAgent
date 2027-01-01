import { EventManager } from '../../../FrameWork/manager/EventManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { util } from '../../../FrameWork/Utils/util';
import type { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { ServiceName, BundleName, ItemCate } from '../../Config/Constant';
import type { TBLineTask } from '../../Config/JsonTypes';
import NetConfig from '../../Config/NetConfig';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import GameBoardEffect from '../../Game/GameBoardEffect';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import { UIName } from '../../Config/UIName';

import type { HLDDZMenuButtonRect, HLDDZScreenInfo } from '../../SDKAdapter';

type NodeOpacityTweenValue = number | cc.Vec3;
type NodeOpacityTweenProgress = (
    ...values: [NodeOpacityTweenValue, NodeOpacityTweenValue, NodeOpacityTweenValue, number]
) => NodeOpacityTweenValue;

interface MenuButtonScreenRect {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
}

interface MenuButtonAvoidanceOptions {
    topNode: cc.Node;
    targetNode: cc.Node;
    moveNodes?: cc.Node[];
    moveUpNodes?: cc.Node[];
    horizontalNodes?: cc.Node[];
    horizontalClearance?: number;
    verticalClearance?: number;
    moveDirection?: 'up' | 'down' | 'left' | 'right';
    menuButtonRect: HLDDZMenuButtonRect | null;
    screenInfo: HLDDZScreenInfo | null;
    realHeight: number;
}

interface MenuButtonHorizontalShiftOptions {
    nodes: cc.Node[];
    screenRoot: cc.Node;
    screenSize: cc.Size;
    rightLimit: number;
}

interface MenuButtonRectConversionOptions {
    menuButtonRect: HLDDZMenuButtonRect;
    screenInfo: HLDDZScreenInfo | null;
    screenSize: cc.Size;
    frameSize: cc.Size;
}

interface MenuButtonRectConversion {
    rect: MenuButtonScreenRect;
    scaleX: number;
    scaleY: number;
}

const ignoreTopViews = new Set(['UIGuideTask', 'UIMainGuide', 'UIGameGuide']);

export interface HiddenUIViewHandle {
    pathName: string;
    node: cc.Node;
}

export interface TopUIViewInfo {
    pathName: string;
    node: cc.Node;
}

type RollingNumberState = {
    value: { num: number };
    target: number;
    onComplete?: () => void;
};

type RollNumberOptions = {
    duration?: number;
    onComplete?: () => void;
};

type RedJumpAnimationState = {
    tween: cc.Tween;
    scaleX: number;
    scaleY: number;
    y: number;
};

interface NodeColorSnapshot {
    node: cc.Node;
    color: cc.Color;
}

export default class UIUtil {
    private constructor() {}
    private static readonly pendingBackViews = new WeakMap<cc.Node, () => boolean>();
    private static shouzhiLightQuanBaseStates = new WeakMap<cc.Node, { scaleX: number; scaleY: number }>();
    private static rollingNumberStates = new WeakMap<cc.Label, RollingNumberState>();
    private static redJumpAnimationStates = new WeakMap<cc.Node, RedJumpAnimationState>();
    private static nodeColorSnapshots = new WeakMap<cc.Node, NodeColorSnapshot[]>();
    private static readonly rollingNumberDuration = 0.6;
    private static readonly menuButtonAvoidanceEnabled = true;
    private static readonly menuButtonVerticalClearance = 1;
    private static readonly menuButtonVerticalMoveReduction = 10;
    private static readonly menuButtonHorizontalClearance = 8;
    private static readonly menuButtonAvatarVerticalClearance = 1;
    private static readonly menuButtonAvatarTopClearance = 24;

    public static avoidMenuButtonOverlapByMovingTop(options: MenuButtonAvoidanceOptions): boolean {
        if (!UIUtil.menuButtonAvoidanceEnabled) {
            return false;
        }

        const { topNode, targetNode, menuButtonRect, screenInfo, realHeight, moveDirection = 'up' } = options;
        const horizontalClearance = options.horizontalClearance ?? UIUtil.menuButtonHorizontalClearance;
        if (
            !menuButtonRect ||
            !topNode ||
            !targetNode ||
            !cc.isValid(topNode, true) ||
            !cc.isValid(targetNode, true) ||
            !topNode.parent ||
            !targetNode.activeInHierarchy
        ) {
            return false;
        }

        const frameSize = cc.view.getFrameSize();
        const visibleRect = cc.visibleRect;
        const screenSize = cc.size(visibleRect.width, realHeight);
        if (
            !isFinite(realHeight) ||
            frameSize.width <= 0 ||
            frameSize.height <= 0 ||
            screenSize.width <= 0 ||
            screenSize.height <= 0
        ) {
            return false;
        }

        const capsuleConversion = UIUtil.getMenuButtonRectInScreenSpace({
            menuButtonRect,
            screenInfo,
            screenSize,
            frameSize,
        });
        const screenRoot = UIManager.Instance?.uiRoot?.parent;
        if (!capsuleConversion || !screenRoot || !cc.isValid(screenRoot, true)) {
            return false;
        }

        const capsuleRect = capsuleConversion.rect;
        const targetBeforeMove = UIUtil.getNodeScreenBounds(targetNode, screenRoot, screenSize);
        if (!targetBeforeMove) {
            return false;
        }

        const horizontalNodes = (options.horizontalNodes || []).filter(
            node => cc.isValid(node, true) && node.activeInHierarchy,
        );
        const overlapWidth = Math.max(
            0,
            Math.min(targetBeforeMove.right, capsuleRect.right) - Math.max(targetBeforeMove.left, capsuleRect.left),
        );
        const overlapHeight = Math.max(
            0,
            Math.min(targetBeforeMove.bottom, capsuleRect.bottom) - Math.max(targetBeforeMove.top, capsuleRect.top),
        );
        if (overlapWidth <= 0 || overlapHeight <= 0) {
            return false;
        }

        if (horizontalNodes.length > 0) {
            return UIUtil.shiftNodeGroupLeftOfMenuButton({
                nodes: horizontalNodes,
                screenRoot,
                screenSize,
                rightLimit: capsuleRect.left - horizontalClearance * capsuleConversion.scaleX,
            });
        }

        let offsetX = 0;
        let offsetY = 0;
        if (moveDirection === 'left' || moveDirection === 'right') {
            const horizontalOffset =
                (moveDirection === 'left'
                    ? targetBeforeMove.right - capsuleRect.left
                    : capsuleRect.right - targetBeforeMove.left) +
                horizontalClearance * capsuleConversion.scaleX;
            if (horizontalOffset <= 0) {
                return false;
            }
            offsetX = moveDirection === 'left' ? -horizontalOffset : horizontalOffset;
        } else {
            const verticalClearance =
                options.verticalClearance ?? UIUtil.menuButtonVerticalClearance - UIUtil.menuButtonVerticalMoveReduction;
            const verticalOffset =
                (moveDirection === 'down'
                    ? capsuleRect.bottom - targetBeforeMove.top
                    : targetBeforeMove.bottom - capsuleRect.top) +
                verticalClearance * capsuleConversion.scaleY;
            if (verticalOffset <= 0) {
                return false;
            }
            offsetY = moveDirection === 'up' ? verticalOffset : -verticalOffset;
        }

        const nodesToMove = options.moveNodes || [topNode];
        if (offsetX < 0 && options.moveUpNodes?.length) {
            const movingGroupBounds = UIUtil.getNodeGroupScreenBounds(nodesToMove, screenRoot, screenSize);
            const upGroupBounds = UIUtil.getNodeGroupScreenBounds(options.moveUpNodes, screenRoot, screenSize);
            if (movingGroupBounds && upGroupBounds) {
                const requestedOffsetUp =
                    upGroupBounds.bottom -
                    movingGroupBounds.top +
                    UIUtil.menuButtonAvatarVerticalClearance * capsuleConversion.scaleY;
                const maxOffsetUp = upGroupBounds.top - UIUtil.menuButtonAvatarTopClearance * capsuleConversion.scaleY;
                const offsetUp = Math.min(requestedOffsetUp, maxOffsetUp);
                if (offsetUp > 0) {
                    options.moveUpNodes.forEach(node => {
                        if (cc.isValid(node, true)) {
                            UIUtil.shiftNodeInScreenRootUnits(node, screenRoot, cc.v2(0, offsetUp));
                        }
                    });
                }
            }
        }

        nodesToMove.forEach(node => {
            if (cc.isValid(node, true)) {
                UIUtil.shiftNodeInScreenRootUnits(node, screenRoot, cc.v2(offsetX, offsetY));
            }
        });
        return offsetX !== 0 || offsetY !== 0;
    }

    private static getMenuButtonRectInScreenSpace(
        options: MenuButtonRectConversionOptions,
    ): MenuButtonRectConversion | null {
        const { menuButtonRect, screenInfo, screenSize, frameSize } = options;
        let sourceWidth = frameSize.width;
        let sourceHeight = frameSize.height;
        if (screenInfo) {
            sourceWidth = screenInfo.screenWidth;
            sourceHeight = screenInfo.screenHeight;

            const screenAspectRatio = screenSize.width / screenSize.height;
            const sourceAspectRatio = sourceWidth / sourceHeight;
            const swappedAspectRatio = sourceHeight / sourceWidth;
            const directAspectDifference = Math.abs(Math.log(sourceAspectRatio / screenAspectRatio));
            const swappedAspectDifference = Math.abs(Math.log(swappedAspectRatio / screenAspectRatio));
            if (swappedAspectDifference < directAspectDifference) {
                const originalSourceWidth = sourceWidth;
                sourceWidth = sourceHeight;
                sourceHeight = originalSourceWidth;
            }

            if (menuButtonRect.right > sourceWidth || menuButtonRect.bottom > sourceHeight) {
                sourceWidth *= screenInfo.pixelRatio;
                sourceHeight *= screenInfo.pixelRatio;
            }
        }

        const sourceWidthWithTolerance = sourceWidth * 1.02;
        const sourceHeightWithTolerance = sourceHeight * 1.02;
        if (menuButtonRect.right > sourceWidthWithTolerance || menuButtonRect.bottom > sourceHeightWithTolerance) {
            return null;
        }

        sourceWidth = Math.max(sourceWidth, menuButtonRect.right);
        sourceHeight = Math.max(sourceHeight, menuButtonRect.bottom);
        const scaleX = screenSize.width / sourceWidth;
        const scaleY = screenSize.height / sourceHeight;
        const left = menuButtonRect.left * scaleX;
        const top = menuButtonRect.top * scaleY;
        const right = menuButtonRect.right * scaleX;
        const bottom = menuButtonRect.bottom * scaleY;
        return {
            rect: { left, top, right, bottom, width: right - left, height: bottom - top },
            scaleX,
            scaleY,
        };
    }

    private static getNodeScreenBounds(
        node: cc.Node,
        screenRoot: cc.Node,
        screenSize: cc.Size,
    ): MenuButtonScreenRect | null {
        if (!node.activeInHierarchy) {
            return null;
        }

        const worldBounds = node.getBoundingBoxToWorld();
        if (worldBounds.width <= 0 || worldBounds.height <= 0) {
            return null;
        }

        const worldCorners = [
            cc.v2(worldBounds.x, worldBounds.y),
            cc.v2(worldBounds.x + worldBounds.width, worldBounds.y),
            cc.v2(worldBounds.x, worldBounds.y + worldBounds.height),
            cc.v2(worldBounds.x + worldBounds.width, worldBounds.y + worldBounds.height),
        ];
        let left = Number.POSITIVE_INFINITY;
        let right = Number.NEGATIVE_INFINITY;
        let top = Number.POSITIVE_INFINITY;
        let bottom = Number.NEGATIVE_INFINITY;
        for (const worldCorner of worldCorners) {
            const rootLocalPoint = screenRoot.convertToNodeSpaceAR(worldCorner);
            const screenLeft = screenSize.width * screenRoot.anchorX + rootLocalPoint.x;
            const screenTopLeftY = screenSize.height * (1 - screenRoot.anchorY) - rootLocalPoint.y;
            left = Math.min(left, screenLeft);
            right = Math.max(right, screenLeft);
            top = Math.min(top, screenTopLeftY);
            bottom = Math.max(bottom, screenTopLeftY);
        }

        return { left, top, right, bottom, width: right - left, height: bottom - top };
    }

    private static shiftNodeInScreenRootUnits(node: cc.Node, screenRoot: cc.Node, offset: cc.Vec2): void {
        const parent = node.parent;
        if (!parent || !isFinite(offset.x) || !isFinite(offset.y) || (offset.x === 0 && offset.y === 0)) {
            return;
        }

        const worldPosition = screenRoot.convertToWorldSpaceAR(cc.v2());
        const shiftedWorldPosition = screenRoot.convertToWorldSpaceAR(offset);
        const parentPosition = parent.convertToNodeSpaceAR(worldPosition);
        const shiftedParentPosition = parent.convertToNodeSpaceAR(shiftedWorldPosition);
        node.x += shiftedParentPosition.x - parentPosition.x;
        node.y += shiftedParentPosition.y - parentPosition.y;
    }

    private static shiftNodeGroupLeftOfMenuButton(options: MenuButtonHorizontalShiftOptions): boolean {
        const { nodes, screenRoot, screenSize, rightLimit } = options;
        const groupBounds = UIUtil.getNodeGroupScreenBounds(nodes, screenRoot, screenSize);
        if (!groupBounds || groupBounds.width <= 0 || groupBounds.right <= rightLimit) {
            return false;
        }

        UIUtil.shiftNodesLeftInScreenRootUnits(nodes, screenRoot, groupBounds.right - rightLimit);
        return true;
    }

    private static getNodeGroupScreenBounds(
        nodes: cc.Node[],
        screenRoot: cc.Node,
        screenSize: cc.Size,
    ): MenuButtonScreenRect | null {
        const nodeBounds = nodes
            .map(node => UIUtil.getNodeScreenBounds(node, screenRoot, screenSize))
            .filter((bounds): bounds is MenuButtonScreenRect => bounds !== null);
        if (nodeBounds.length === 0) {
            return null;
        }

        const left = Math.min(...nodeBounds.map(bounds => bounds.left));
        const top = Math.min(...nodeBounds.map(bounds => bounds.top));
        const right = Math.max(...nodeBounds.map(bounds => bounds.right));
        const bottom = Math.max(...nodeBounds.map(bounds => bounds.bottom));
        return { left, top, right, bottom, width: right - left, height: bottom - top };
    }

    private static shiftNodesLeftInScreenRootUnits(nodes: cc.Node[], screenRoot: cc.Node, offsetX: number): void {
        if (offsetX <= 0) {
            return;
        }

        const worldPosition = screenRoot.convertToWorldSpaceAR(cc.v2());
        const shiftedWorldPosition = screenRoot.convertToWorldSpaceAR(cc.v2(-offsetX, 0));
        for (const node of nodes) {
            const parent = node.parent;
            if (!parent || !cc.isValid(parent, true)) {
                continue;
            }

            const parentPosition = parent.convertToNodeSpaceAR(worldPosition);
            const shiftedParentPosition = parent.convertToNodeSpaceAR(shiftedWorldPosition);
            node.x += shiftedParentPosition.x - parentPosition.x;
        }
    }

    /** UI 根节点下只存在指定的一个或多个界面时返回 true。 */
    public static isOnlyUIView(viewNames: string | string[]): boolean {
        const uiManager = UIManager.Instance;
        if (!uiManager || !uiManager.uiRoot || !cc.isValid(uiManager.uiRoot, true)) {
            return false;
        }

        const uniqueViewNames = Array.from(new Set(Array.isArray(viewNames) ? viewNames : [viewNames]));
        const views = uniqueViewNames.map(viewName => uiManager.GetUIView(viewName));
        if (views.length === 0 || views.some(view => !view || !cc.isValid(view, true) || !view.activeInHierarchy)) {
            return false;
        }

        const activeViews = uiManager.uiRoot.children.filter(
            child => cc.isValid(child, true) && child.activeInHierarchy,
        );
        return activeViews.length === views.length && activeViews.every(child => views.indexOf(child) !== -1);
    }

    /** 指定界面是当前 UI 栈中最顶层的可处理界面时返回 true。 */
    public static isTopUIView(viewName: string, ignoreViewNames: string[] = []): boolean {
        const topView = UIUtil.getTopUIViewInfo(ignoreViewNames);
        return topView?.pathName === viewName;
    }

    public static hasActiveGuideUIView(): boolean {
        return [UIName.UIMainGuide, UIName.UIGameGuide, UIName.UIGuideCommon].some(pathName => {
            const guideView = UIManager.Instance?.GetUIView(pathName);
            return !!guideView && cc.isValid(guideView, true) && guideView.activeInHierarchy;
        });
    }

    public static canHandleKeyCodeBack(viewName: string, localGuideActive = false): boolean {
        if (localGuideActive || !UIUtil.isTopUIView(viewName)) {
            return false;
        }

        return !UIUtil.hasActiveGuideUIView();
    }

    /** 让隐藏等待中的界面保留返回入口；显示、取消或销毁时释放登记。 */
    public static registerPendingBackView(node: cc.Node, isPending: () => boolean): () => void {
        UIUtil.pendingBackViews.set(node, isPending);
        return (): void => {
            if (UIUtil.pendingBackViews.get(node) === isPending) {
                UIUtil.pendingBackViews.delete(node);
            }
        };
    }

    public static getTopUIViewInfo(ignoreViewNames: string[] = []): TopUIViewInfo | null {
        const uiManager = UIManager.Instance;
        if (!uiManager) {
            return null;
        }

        const ignoreSet = new Set(ignoreViewNames);
        const topView = uiManager
            .getUIViewStackSnapshot()
            .reduce<TopUIViewInfo | null>((maxView, { pathName, node }) => {
                if (!node || !node.isValid) {
                    return maxView;
                }
                if (!node.activeInHierarchy && UIUtil.pendingBackViews.get(node)?.() !== true) {
                    return maxView;
                }
                if (
                    ignoreTopViews.has(pathName) ||
                    ignoreTopViews.has(node.name) ||
                    ignoreSet.has(pathName) ||
                    ignoreSet.has(node.name)
                ) {
                    return maxView;
                }
                if (!maxView || node.zIndex > maxView.node.zIndex) {
                    return { pathName, node };
                }
                return maxView;
            }, null);
        return topView ?? null;
    }

    public static HideUIView(pathName: string): HiddenUIViewHandle | undefined {
        const view = UIManager.Instance?.GetUIView(pathName);
        if (!view || !cc.isValid(view, true) || !view.active) {
            return undefined;
        }

        view.active = false;
        return { pathName, node: view };
    }

    public static RestoreUIView(handle?: HiddenUIViewHandle): boolean {
        if (!handle || !UIManager.Instance?.setCurrentUIViewNode(handle.pathName, handle.node)) {
            return false;
        }

        handle.node.active = true;
        EventManager.getInstance().emit(UIEventName.UIView_Opened, { pathName: handle.pathName });
        return true;
    }

    public static hasUIViewAbove(viewName: string, ignoreViewNames: string[] = []): boolean {
        const uiManager = UIManager.Instance;
        const baseView = uiManager?.GetUIView(viewName);
        if (!uiManager || !baseView || !baseView.isValid || !baseView.activeInHierarchy) {
            return false;
        }

        const topView = UIUtil.getTopUIViewInfo([...ignoreViewNames, viewName]);
        return !!topView && topView.node.zIndex > baseView.zIndex;
    }

    public static fitSpriteFrameCover(sprite: cc.Sprite, maskNode: cc.Node): void {
        if (!sprite || !sprite.node || !cc.isValid(sprite.node) || !maskNode || !cc.isValid(maskNode)) {
            return;
        }

        const spriteFrame = sprite.spriteFrame;
        if (!spriteFrame) {
            return;
        }

        const originalSize = spriteFrame.getOriginalSize();
        const maskSize = maskNode.getContentSize();
        if (originalSize.width <= 0 || originalSize.height <= 0 || maskSize.width <= 0 || maskSize.height <= 0) {
            return;
        }

        const nodeScaleX = Math.abs(sprite.node.scaleX) || 1;
        const nodeScaleY = Math.abs(sprite.node.scaleY) || 1;
        const coverScale = Math.max(
            maskSize.width / (originalSize.width * nodeScaleX),
            maskSize.height / (originalSize.height * nodeScaleY),
        );

        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.trim = false;
        sprite.node.setContentSize(originalSize.width * coverScale, originalSize.height * coverScale);
    }

    /** 重建组件的节点路径缓存；仅在节点树发生变化、需要刷新时手动调用。 */
    public static refreshNodeCache(owner: UIComponent, url = ''): void {
        const prefix = url ? `${url}/` : '';
        if (url) {
            Object.keys(owner.view).forEach(key => {
                if (key === url || key.indexOf(prefix) === 0) {
                    delete owner.view[key];
                }
            });
        } else {
            owner.view = {};
        }

        const root = url ? cc.find(url, owner.node) : owner.node;
        if (!root || !cc.isValid(root, true)) {
            return;
        }
        if (url) {
            owner.view[url] = root;
        }
        UIUtil.traverseNodeCache(owner.view, root, prefix);
    }

    private static traverseNodeCache(cache: Record<string, cc.Node>, node: cc.Node, url: string): void {
        for (const child of node.children) {
            if (!cc.isValid(child, true)) {
                continue;
            }
            const name = child.name;
            cache[url + name] = child;
            UIUtil.traverseNodeCache(cache, child, `${url + name}/`);
        }
    }

    public static getAvatarLevelFillRange(level: number, taskId: number | undefined): number {
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const tasks: TBLineTask[] = json.getLineTaskDatasById(level);
        if (!tasks?.length) return 0;

        if (taskId === 0) {
            // 已领完开放任务时没有下一条任务，上限任务本身也计入本级进度。
            const config = NetConfig.getInstance();
            if (!config.isReady()) return 0;
            const lastClaimed = tasks.findIndex(task => task.id === config.lineTaskMax);
            return lastClaimed < 0 ? 0 : -(lastClaimed + 1) / tasks.length;
        }

        if (!taskId || !json.getLineTaskDataById(taskId)) return 0;
        let completed = 0;
        for (const task of tasks) {
            if (task.id === taskId) break;
            completed++;
        }
        return -completed / tasks.length;
    }

    /** 设置节点上 cc.Label 的文本，节点无 Label 组件时静默忽略。 */
    public static setLabelString(node: cc.Node, text: string): void {
        const label = node?.getComponent(cc.Label);
        if (label) {
            label.string = text;
        }
    }

    /** 设置节点上 cc.RichText 的文本，节点无 RichText 组件时静默忽略。 */
    public static setRichTextString(node: cc.Node, text: string): void {
        const richText = node?.getComponent(cc.RichText);
        if (richText) {
            richText.string = text;
        }
    }

    /** 递归设置节点及其子树的颜色。 */
    public static setNodeColor(node: cc.Node, color: cc.Color): void {
        node.color = color;
        for (const child of node.children) {
            UIUtil.setNodeColor(child, color);
        }
    }

    /** 递归设置节点及其子树的透明度。 */
    public static setNodeOpacity(node: cc.Node, opacity: number): void {
        node.opacity = opacity;
        for (const child of node.children) {
            UIUtil.setNodeOpacity(child, opacity);
        }
    }

    /** 与数值/位置 Tween 共用进度，递归淡入淡出并保留子节点原有的透明度比例；须在隐藏前创建。 */
    public static createNodeOpacityProgress(node: cc.Node, from: number, to: number): NodeOpacityTweenProgress {
        const children: { node: cc.Node; opacity: number }[] = [];
        const remember = (parent: cc.Node): void => {
            parent.children.forEach(child => {
                children.push({ node: child, opacity: child.opacity });
                remember(child);
            });
        };
        remember(node);
        return (
            ...values: [NodeOpacityTweenValue, NodeOpacityTweenValue, NodeOpacityTweenValue, number]
        ): NodeOpacityTweenValue => {
            const [start, end, current, ratio] = values;
            const opacity = from + (to - from) * ratio;
            if (cc.isValid(node, true)) {
                UIUtil.setNodeOpacity(node, opacity);
                const opacityRatio = opacity / Math.max(from, to, 1);
                children.forEach(child => {
                    if (cc.isValid(child.node, true)) child.node.opacity = Math.round(child.opacity * opacityRatio);
                });
            }
            if (typeof start === 'number' && typeof end === 'number') return start + (end - start) * ratio;
            if (typeof start !== 'number' && typeof end !== 'number' && typeof current !== 'number')
                return start.lerp(end, ratio, current);
            return current;
        };
    }

    /** 按 层级 → 节点数组 批量设置 zIndex。 */
    public static setNodesZIndex(zIndexMap: Map<number, cc.Node[]>): void {
        zIndexMap.forEach((nodes, zIndex) => {
            nodes.forEach(node => {
                if (node && cc.isValid(node)) {
                    node.zIndex = zIndex;
                }
            });
        });
    }

    /** 临时设置节点树颜色，首次设置时快照所有节点的原始颜色。 */
    public static setNodeTemporaryColor(node: cc.Node, color: cc.Color): void {
        if (!node || !cc.isValid(node)) {
            return;
        }

        if (!UIUtil.nodeColorSnapshots.has(node)) {
            const snapshots: NodeColorSnapshot[] = [];
            UIUtil.collectNodeColorSnapshots(node, snapshots);
            UIUtil.nodeColorSnapshots.set(node, snapshots);
        }

        UIUtil.setNodeColor(node, color);
    }

    /** 恢复 setNodeTemporaryColor 快照的节点树原始颜色。 */
    public static restoreNodeColor(node: cc.Node): void {
        const snapshots = UIUtil.nodeColorSnapshots.get(node);
        if (!snapshots) {
            return;
        }

        for (const snapshot of snapshots) {
            if (cc.isValid(snapshot.node)) {
                snapshot.node.color = snapshot.color;
            }
        }
        UIUtil.nodeColorSnapshots.delete(node);
    }

    private static collectNodeColorSnapshots(node: cc.Node, snapshots: NodeColorSnapshot[]): void {
        snapshots.push({
            node,
            color: node.color.clone(),
        });
        for (const child of node.children) {
            UIUtil.collectNodeColorSnapshots(child, snapshots);
        }
    }

    /** 显示气泡节点：停掉节点上既有补间并激活，回调在激活后同步触发。 */
    public static showBubble(node?: cc.Node | null, onComplete?: () => void): void {
        if (node && cc.isValid(node)) {
            cc.Tween.stopAllByTarget(node);
            node.active = true;
        }
        onComplete?.();
    }

    /** 隐藏气泡节点：停掉节点上既有补间并置为非激活，回调在隐藏后同步触发。 */
    public static hideBubble(node?: cc.Node | null, onComplete?: () => void): void {
        if (node && cc.isValid(node)) {
            cc.Tween.stopAllByTarget(node);
            node.active = false;
        }
        onComplete?.();
    }

    public static initRollingNumber(label: cc.Label, value: number): void {
        if (!label || !label.node || !label.node.isValid) {
            return;
        }

        const oldState = UIUtil.rollingNumberStates.get(label);
        if (oldState) {
            cc.Tween.stopAllByTarget(oldState.value);
            const onComplete = oldState.onComplete;
            oldState.onComplete = undefined;
            onComplete?.();
        }

        const numberValue = UIUtil.getRollingNumberValue(value);
        UIUtil.rollingNumberStates.set(label, {
            value: { num: numberValue },
            target: numberValue,
        });
        label.string = UIUtil.formatRollingNumber(numberValue);
    }

    public static rollNumber(label: cc.Label, targetValue: number, options?: RollNumberOptions): boolean {
        const { duration = UIUtil.rollingNumberDuration, onComplete } = options || {};
        if (!label || !label.node || !label.node.isValid || duration <= 0) {
            return false;
        }

        const state = UIUtil.rollingNumberStates.get(label);
        if (!state) {
            return false;
        }

        const target = UIUtil.getRollingNumberValue(targetValue);
        if (Math.round(state.target) === Math.round(target)) {
            return false;
        }

        cc.Tween.stopAllByTarget(state.value);
        const previousOnComplete = state.onComplete;
        state.onComplete = undefined;
        previousOnComplete?.();
        state.target = target;
        state.onComplete = onComplete;
        cc.tween(state.value)
            .to(
                duration,
                { num: target },
                {
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, current, ratio] = data;
                        if (!label.node || !label.node.isValid) {
                            cc.Tween.stopAllByTarget(state.value);
                            const complete = state.onComplete;
                            state.onComplete = undefined;
                            complete?.();
                            return current;
                        }
                        const value = start + (end - start) * ratio;
                        label.string = UIUtil.formatRollingNumber(value);
                        return value;
                    },
                },
            )
            .call(() => {
                if (label.node && label.node.isValid) {
                    label.string = UIUtil.formatRollingNumber(target);
                }
                const complete = state.onComplete;
                state.onComplete = undefined;
                complete?.();
            })
            .start();
        return true;
    }

    private static getRollingNumberValue(value: number): number {
        const numberValue = Number(value);
        return isFinite(numberValue) ? Math.max(0, numberValue) : 0;
    }

    private static formatRollingNumber(value: number): string {
        return util.formatToWan(Math.max(0, Math.round(value)));
    }

    public static async add_FX_zhizhendonghua(parent: cc.Node, scale: number) {
        if (!parent || !cc.isValid(parent, true)) {
            return;
        }
        const canAttach = () => cc.isValid(parent, true);
        const node = await GameBoardEffect.showPooledPrefabEffect({
            parent,
            prefabPath: ArtPath['FX_zhizhendonghua'].path,
            clipName: ArtPath['FX_zhizhendonghua'].clip,
            restart: true,
            canAttach,
        });
        if (!node || !canAttach()) return;
        node.setScale(scale, scale);
        node.setPosition(cc.v2(0, 0));
    }

    public static playShouzhiScaleTween(shouzhi?: cc.Node | null, onCycleFinished?: () => void): void {
        if (!shouzhi || !cc.isValid(shouzhi)) {
            return;
        }

        shouzhi.stopAllActions();
        cc.Tween.stopAllByTarget(shouzhi);
        shouzhi.setScale(0.85);
        const cycle = cc
            .tween()
            .to(0.22, { scale: 0.72 }, { easing: 'sineIn' })
            .to(0.22, { scale: 0.95 }, { easing: 'sineOut' })
            .to(0.16, { scale: 0.85 }, { easing: 'sineInOut' })
            .delay(0.6);
        if (onCycleFinished) cycle.call(onCycleFinished);
        cc.tween(shouzhi).repeatForever(cycle).start();
    }

    public static stopShouzhiScaleTween(shouzhi?: cc.Node | null): void {
        if (!shouzhi || !cc.isValid(shouzhi)) {
            return;
        }

        shouzhi.stopAllActions();
        cc.Tween.stopAllByTarget(shouzhi);
        shouzhi.setScale(0.85);
    }

    public static playShouzhiLightQuanTween(lightQuan?: cc.Node | null): void {
        if (!lightQuan || !cc.isValid(lightQuan)) {
            return;
        }

        const baseState = UIUtil.getShouzhiLightQuanBaseState(lightQuan);
        lightQuan.stopAllActions();
        cc.Tween.stopAllByTarget(lightQuan);
        lightQuan.active = true;
        lightQuan.opacity = 255;
        lightQuan.setScale(baseState.scaleX, baseState.scaleY);
        const minScaleX = baseState.scaleX * 0.75;
        const minScaleY = baseState.scaleY * 0.75;
        const maxScaleX = baseState.scaleX * 1.5;
        const maxScaleY = baseState.scaleY * 1.5;
        cc.tween(lightQuan)
            .repeatForever(
                cc
                    .tween()
                    .to(0.22, { scaleX: minScaleX, scaleY: minScaleY, opacity: 255 }, { easing: 'sineIn' })
                    .to(0.22, { scaleX: maxScaleX, scaleY: maxScaleY, opacity: 80 }, { easing: 'sineOut' })
                    .to(
                        0.16,
                        { scaleX: baseState.scaleX, scaleY: baseState.scaleY, opacity: 255 },
                        { easing: 'sineInOut' },
                    )
                    .delay(0.6),
            )
            .start();
    }

    public static stopShouzhiLightQuanTween(lightQuan?: cc.Node | null): void {
        if (!lightQuan || !cc.isValid(lightQuan)) {
            return;
        }

        lightQuan.stopAllActions();
        cc.Tween.stopAllByTarget(lightQuan);
        lightQuan.active = false;
        lightQuan.opacity = 255;
        const baseState = UIUtil.getShouzhiLightQuanBaseState(lightQuan);
        lightQuan.setScale(baseState.scaleX, baseState.scaleY);
    }

    private static getShouzhiLightQuanBaseState(lightQuan: cc.Node) {
        let baseState = UIUtil.shouzhiLightQuanBaseStates.get(lightQuan);
        if (!baseState) {
            baseState = {
                scaleX: lightQuan.scaleX,
                scaleY: lightQuan.scaleY,
            };
            UIUtil.shouzhiLightQuanBaseStates.set(lightQuan, baseState);
        }
        return baseState;
    }

    public static async addFXTongyongg(_parent: cc.Node, scale: number) {
        if (GameBoardEffect.isPrefabEffectDisabled() || !_parent || !cc.isValid(_parent)) {
            return;
        }
        const effectPrefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            ArtPath['FX_tongyongguang'].path,
            cc.Prefab,
        )) as cc.Prefab;
        if (GameBoardEffect.isPrefabEffectDisabled() || !effectPrefab || !cc.isValid(_parent)) {
            return;
        }
        const effect = cc.instantiate(effectPrefab);
        effect.parent = _parent;
        effect.scale = scale;
    }

    public static playRedJumpAnimation(newNode: cc.Node, scale: number): void {
        if (!newNode || !cc.isValid(newNode)) {
            return;
        }

        UIUtil.stopRedJumpAnimation(newNode);
        const baseY = newNode.y;
        newNode.setScale(scale);
        const tween = cc.tween(newNode).repeatForever(
            cc
                .tween()
                .to(0.1, { scaleX: 1.05 * scale, scaleY: 0.93 * scale }, { easing: 'sineIn' })
                .to(0.2, { scaleX: 0.93 * scale, scaleY: 1.12 * scale }, { easing: 'sineOut' })
                .to(0.15, { scaleX: 1.07 * scale, scaleY: 0.93 * scale, y: baseY - 5 }, { easing: 'sineIn' })
                .to(0.18, { scaleX: 0.9 * scale, scaleY: 1.12 * scale, y: baseY }, { easing: 'sineOut' })
                .to(0.17, { scaleX: scale, scaleY: scale }, { easing: 'sineInOut' })
                .delay(1.2),
        );
        UIUtil.redJumpAnimationStates.set(newNode, {
            tween,
            scaleX: scale,
            scaleY: scale,
            y: baseY,
        });
        tween.start();
    }

    public static stopRedJumpAnimation(node?: cc.Node | null): void {
        if (!node || !cc.isValid(node)) {
            return;
        }

        const state = UIUtil.redJumpAnimationStates.get(node);
        if (!state) {
            return;
        }

        state.tween.stop();
        node.setScale(state.scaleX, state.scaleY);
        node.y = state.y;
        UIUtil.redJumpAnimationStates.delete(node);
    }

    public static playItemInfo(id: number, is = true) {
        const jsonData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(id);
        if (!jsonData) return;
        if (ItemCate.Generator === jsonData.cate) {
            const jsonData2 = ServiceLocator.get<IJsonService>(ServiceName.Json).getGeneratorData(id);
            if (!jsonData2) {
                if (jsonData.cate > 1 && jsonData.cate < 10) {
                    EventManager.getInstance().emit(UIControllerName.UIopenDetailTip, { itemid: jsonData.id });
                }
                return;
            }

            if (is && (jsonData2?.series === 8 || (jsonData2?.series >= 17 && jsonData2?.series <= 41))) {
                EventManager.getInstance().emit(UIControllerName.UIController_UICommonBox, { id });
                return;
            }
        }
        //
        if (jsonData.cate > 1 && jsonData.cate < 10) {
            EventManager.getInstance().emit(UIControllerName.UIopenDetailTip, { itemid: jsonData.id });
        }
    }
}
