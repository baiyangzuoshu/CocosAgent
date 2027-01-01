type RuntimeNode = cc.Node & {
    _children?: cc.Node[];
    _reorderChildDirty?: boolean;
    _worldMatDirty?: boolean;
    _renderFlag?: number;
};

type CocosRuntime = typeof cc & {
    RenderFlow?: { FLAG_WORLD_TRANSFORM?: number };
    js?: { getClassName?: (value: object) => string };
};

type PlanRecord = {
    node: cc.Node;
    cullingIndex: number;
    opacityBarrier: boolean;
    clearChildren: boolean;
    children: cc.Node[];
    childrenCount: number;
    atomic: boolean;
    emptyChildren: cc.Node[];
};
type CollectPlanOptions = {
    node: cc.Node;
    cullingIndex: number;
    path: number[];
    layerMap: { [key: string]: LayerPlan };
    records: PlanRecord[];
};

type LayerPlan = {
    path: number[];
    records: PlanRecord[];
};

type ChildrenRestoreState = {
    node: RuntimeNode | null;
    children: cc.Node[] | null;
    hasReorderChildDirty: boolean;
    reorderChildDirty: boolean | undefined;
};

type CollectBatchItemsOptions = {
    node: cc.Node;
    cullingIndex: number;
    currentDepth: number;
    itemDepth: number;
    prefixPath: number[];
    prefixLayerMap: { [key: string]: LayerPlan };
    layerMap: { [key: string]: LayerPlan };
    records: PlanRecord[];
};
/**
 * Creator 2.x 列表渲染合批组件。
 *
 * 挂到列表 item 的直接父节点后，会在每帧绘制前按相同的子节点索引路径重排渲染遍历，
 * 绘制完成后立即恢复原始 children 数组。节点的 parent、siblingIndex、active 和 prefab
 * 结构都不会被修改。不同纹理、材质、混合模式仍会正常打断 DrawCall。
 *
 * 使用前提：列表项之间不应互相重叠，否则分层绘制会改变重叠区域的前后关系。
 */
export default class BatchItems2x extends cc.Component {
    /** 实际参与跨项合批的节点深度；content 的直接子节点深度为 1。 */
    public itemDepth = 1;

    /** Optional contiguous direct children to batch. Other siblings retain native traversal. */
    public batchRoots: cc.Node[] | null = null;

    /** 自动忽略 ScrollView 视口外的 item，不会修改 item.active。 */
    public viewportCulling = true;

    /** 可选。为空时自动查找最近 ScrollView 的 content.parent。 */
    public cullingNode: cc.Node | null = null;

    /** 视口四周额外保留的世界坐标范围，避免滚动边缘闪烁。 */
    public cullingPadding = 40;

    private cullingRoots: cc.Node[] = [];
    private prefixLayers: LayerPlan[] = [];
    private layers: LayerPlan[] = [];
    private planRecords: PlanRecord[] = [];
    private planDirty = true;
    private plannedItemDepth = 1;
    private restoreStates: ChildrenRestoreState[] = [];
    private restoreCount = 0;
    private selectedRoots: cc.Node[] = [];
    private visibleItems: boolean[] = [];
    private flattenedNodes: cc.Node[] = [];
    private visibleRecords: PlanRecord[] = [];
    private composedRoots: cc.Node[] = [];
    private emptyChildren: cc.Node[] = [];
    private worldMatrix = cc.mat4();

    protected onEnable(): void {
        this.planDirty = true;
        // Cocos 2.x runs deferred destruction after update and before draw.
        // Restore the native hierarchy at the start of every frame so a node
        // destroyed during the previous frame is never traversed through the
        // temporary flattened _children array.
        cc.director.on(cc.Director.EVENT_BEFORE_UPDATE, this.onBeforeUpdate, this);
        cc.director.on(cc.Director.EVENT_BEFORE_DRAW, this.onBeforeDraw, this);
        cc.director.on(cc.Director.EVENT_AFTER_DRAW, this.onAfterDraw, this);
    }

    protected onDisable(): void {
        cc.director.off(cc.Director.EVENT_BEFORE_UPDATE, this.onBeforeUpdate, this);
        cc.director.off(cc.Director.EVENT_BEFORE_DRAW, this.onBeforeDraw, this);
        cc.director.off(cc.Director.EVENT_AFTER_DRAW, this.onAfterDraw, this);
        this.restoreHierarchy();
        this.clearPlan();
        this.clearFrameBuffers();
    }

    protected onDestroy(): void {
        cc.director.off(cc.Director.EVENT_BEFORE_UPDATE, this.onBeforeUpdate, this);
        cc.director.off(cc.Director.EVENT_BEFORE_DRAW, this.onBeforeDraw, this);
        cc.director.off(cc.Director.EVENT_AFTER_DRAW, this.onAfterDraw, this);
        this.restoreHierarchy();
        this.clearPlan();
        this.clearFrameBuffers();
    }

    private onBeforeUpdate(): void {
        this.restoreHierarchy();
        this.clearFrameBuffers();
    }

    private clearFrameBuffers(): void {
        // These arrays may have been installed as _children until restoration.
        this.selectedRoots.length = 0;
        this.flattenedNodes.length = 0;
        this.visibleRecords.length = 0;
        this.composedRoots.length = 0;
    }

    /**
     * item 内动态增删组件但没有改变子节点结构时，可主动调用此方法重建安全边界。
     * 子节点的增删和排序变化会在绘制前自动识别，通常无需手动调用。
     */
    public refresh(): void {
        this.planDirty = true;
    }

    private onBeforeDraw(): void {
        // 上一帧如果因异常没有收到 AFTER_DRAW，先保证层级回到真实状态。
        this.restoreHierarchy();
        this.clearFrameBuffers();

        if (!this.enabledInHierarchy || !this.node.activeInHierarchy) {
            return;
        }

        const container = this.node as RuntimeNode;
        if (!Array.isArray(container._children)) {
            return;
        }

        try {
            this.sortChildrenIfNeeded(container);
            const allRoots = this.getRuntimeChildren(container);
            const batchRoots = this.batchRoots;
            if (batchRoots) {
                for (const root of allRoots) {
                    if (batchRoots.indexOf(root) >= 0) this.selectedRoots.push(root);
                }
            }
            const roots = batchRoots ? this.selectedRoots : allRoots;
            const start = batchRoots ? allRoots.indexOf(roots[0]) : 0;
            // Never move a selected subtree across an unselected sibling.
            if (
                batchRoots &&
                (roots.length < 2 || allRoots.indexOf(roots[roots.length - 1]) - start + 1 !== roots.length)
            ) {
                this.clearPlan();
                return;
            }
            this.ensurePlan(roots);
            if (this.cullingRoots.length === 0 || (this.prefixLayers.length === 0 && this.layers.length === 0)) {
                return;
            }

            this.updateVisibleCullingRoots();
            const flattenedNodes = this.flattenedNodes;
            const visibleRecords = this.visibleRecords;

            this.appendVisibleRecords(this.prefixLayers);
            this.appendVisibleRecords(this.layers);

            // 拆层会绕开引擎原本的世界变换脏标记下传；按真实 parent 链刷新后，
            // 把变脏的扁平节点重新标记给 RenderFlow，确保 Assembler2D 更新顶点。
            const worldTransformFlag = (cc as CocosRuntime).RenderFlow?.FLAG_WORLD_TRANSFORM;
            for (const renderNode of flattenedNodes) {
                const runtimeNode = renderNode as RuntimeNode;
                const worldMatrixDirty = runtimeNode._worldMatDirty === true;
                renderNode.getWorldMatrix(this.worldMatrix);
                if (
                    worldMatrixDirty &&
                    typeof runtimeNode._renderFlag === 'number' &&
                    typeof worldTransformFlag === 'number'
                ) {
                    runtimeNode._renderFlag |= worldTransformFlag;
                }
            }

            for (const record of visibleRecords) {
                if (record.clearChildren) {
                    this.replaceChildren(record.node as RuntimeNode, record.emptyChildren);
                }
            }
            if (batchRoots) {
                for (let index = 0; index < start; index++) this.composedRoots.push(allRoots[index]);
                for (const node of flattenedNodes) this.composedRoots.push(node);
                for (let index = start + roots.length; index < allRoots.length; index++) {
                    this.composedRoots.push(allRoots[index]);
                }
            }
            this.replaceChildren(container, batchRoots ? this.composedRoots : flattenedNodes);
        } catch (error) {
            this.restoreHierarchy();
            this.clearPlan();
            this.clearFrameBuffers();
            this.enabled = false;
            cc.error('[BatchItems2x] Render traversal optimization disabled after an unexpected error.', error);
        }
    }

    private onAfterDraw(): void {
        this.restoreHierarchy();
    }

    private ensurePlan(roots: cc.Node[]): void {
        if (this.plannedItemDepth !== this.getItemDepth()) {
            this.planDirty = true;
        }

        if (!this.planDirty && !this.hasStructureChanged(roots)) {
            return;
        }

        this.rebuildPlan(roots);
    }

    private hasStructureChanged(currentRoots: cc.Node[]): boolean {
        if (!this.isSameNodeArray(currentRoots, this.cullingRoots)) {
            return true;
        }

        for (const record of this.planRecords) {
            if (!cc.isValid(record.node)) {
                return true;
            }

            if (record.opacityBarrier !== (record.node.opacity !== 255)) {
                return true;
            }

            if (record.atomic) continue;
            this.sortChildrenIfNeeded(record.node as RuntimeNode);
            const children = this.getRuntimeChildren(record.node);
            // Engine child events cover mutations in place, including same-count
            // replacements and sorting already performed during AFTER_UPDATE.
            if (this.planDirty || children !== record.children || children.length !== record.childrenCount) {
                return true;
            }
        }

        return false;
    }

    private rebuildPlan(currentRoots: cc.Node[]): void {
        this.clearPlan();
        const roots = currentRoots.slice();
        const itemDepth = this.getItemDepth();
        const prefixLayerMap: { [key: string]: LayerPlan } = Object.create(null);
        const layerMap: { [key: string]: LayerPlan } = Object.create(null);
        const records: PlanRecord[] = [];

        for (let cullingIndex = 0; cullingIndex < roots.length; cullingIndex++) {
            const root = roots[cullingIndex];
            if (!root || !cc.isValid(root)) {
                continue;
            }
            this.collectBatchItems({
                node: root,
                cullingIndex,
                currentDepth: 1,
                itemDepth,
                prefixPath: [],
                prefixLayerMap,
                layerMap,
                records,
            });
        }

        const prefixLayers = Object.keys(prefixLayerMap).map(key => prefixLayerMap[key]);
        prefixLayers.sort((left, right) => this.comparePath(left.path, right.path));
        const layers = Object.keys(layerMap).map(key => layerMap[key]);
        layers.sort((left, right) => this.comparePath(left.path, right.path));

        this.cullingRoots = roots;
        this.prefixLayers = prefixLayers;
        this.layers = layers;
        this.planRecords = records;
        for (const record of records) {
            if (record.atomic) continue;
            record.node.on(cc.Node.EventType.CHILD_ADDED, this.refresh, this);
            record.node.on(cc.Node.EventType.CHILD_REMOVED, this.refresh, this);
            record.node.on(cc.Node.EventType.CHILD_REORDER, this.refresh, this);
        }
        this.plannedItemDepth = itemDepth;
        this.planDirty = false;
    }

    private collectBatchItems(options: CollectBatchItemsOptions): void {
        const { node, cullingIndex, currentDepth, itemDepth, prefixPath, prefixLayerMap, layerMap, records } = options;
        if (currentDepth >= itemDepth) {
            this.collectPlan({ node, cullingIndex, path: [], layerMap, records });
            return;
        }

        const plan = this.createPlanRecord(node, cullingIndex);
        this.addLayerRecord(prefixLayerMap, prefixPath, plan.record);
        records.push(plan.record);

        if (plan.atomic) {
            return;
        }

        for (let childIndex = 0; childIndex < plan.children.length; childIndex++) {
            const child = plan.children[childIndex];
            if (!child || !cc.isValid(child)) {
                continue;
            }
            this.collectBatchItems({
                node: child,
                cullingIndex,
                currentDepth: currentDepth + 1,
                itemDepth,
                prefixPath: prefixPath.concat(childIndex),
                prefixLayerMap,
                layerMap,
                records,
            });
        }
    }

    private collectPlan(options: CollectPlanOptions): void {
        const { node, cullingIndex, path, layerMap, records } = options;
        const plan = this.createPlanRecord(node, cullingIndex);
        this.addLayerRecord(layerMap, path, plan.record);
        records.push(plan.record);

        if (plan.atomic) {
            return;
        }

        for (let childIndex = 0; childIndex < plan.children.length; childIndex++) {
            const child = plan.children[childIndex];
            if (!child || !cc.isValid(child)) {
                continue;
            }
            this.collectPlan({
                node: child,
                cullingIndex,
                path: path.concat(childIndex),
                layerMap,
                records,
            });
        }
    }

    private createPlanRecord(
        node: cc.Node,
        cullingIndex: number,
    ): { record: PlanRecord; children: cc.Node[]; atomic: boolean } {
        this.sortChildrenIfNeeded(node as RuntimeNode);

        const children = this.getRuntimeChildren(node);
        const opacityBarrier = node.opacity !== 255;
        const atomic = opacityBarrier || this.hasAtomicComponent(node);
        return {
            record: {
                node,
                cullingIndex,
                opacityBarrier,
                clearChildren: !atomic && children.length > 0,
                children,
                childrenCount: children.length,
                atomic,
                emptyChildren: [],
            },
            children,
            atomic,
        };
    }

    private addLayerRecord(layerMap: { [key: string]: LayerPlan }, path: number[], record: PlanRecord): void {
        const key = path.length > 0 ? `p${path.join('_')}` : 'root';
        let layer = layerMap[key];
        if (!layer) {
            layer = layerMap[key] = { path: path.slice(), records: [] };
        }
        layer.records.push(record);
    }

    private appendVisibleRecords(layers: LayerPlan[]): void {
        const { visibleItems, flattenedNodes, visibleRecords } = this;
        for (const layer of layers) {
            for (const record of layer.records) {
                if (!visibleItems[record.cullingIndex]) {
                    continue;
                }

                const renderNode = record.node;
                if (!cc.isValid(renderNode) || !renderNode.activeInHierarchy) {
                    continue;
                }

                flattenedNodes.push(renderNode);
                visibleRecords.push(record);
            }
        }
    }

    /** Mask 和特殊渲染组件必须保持原来的深度优先遍历，不能拆开子树。 */
    private hasAtomicComponent(node: cc.Node): boolean {
        if (node.getComponent(cc.Mask)) {
            return true;
        }

        const components = node.getComponents(cc.Component);
        for (const component of components) {
            const className = this.getClassName(component);
            if (
                className === 'cc.RichText' ||
                className === 'cc.ScrollView' ||
                className === 'cc.PageView' ||
                className === 'cc.EditBox' ||
                className === 'cc.WebView' ||
                className === 'cc.VideoPlayer' ||
                className === 'cc.TiledMap'
            ) {
                return true;
            }

            if (
                component instanceof cc.RenderComponent &&
                !(component instanceof cc.Sprite) &&
                !(component instanceof cc.Label) &&
                className !== 'cc.Label' &&
                className !== 'LabelSDF'
            ) {
                return true;
            }
        }

        return false;
    }

    private getClassName(value: object): string {
        const ccJs = (cc as CocosRuntime).js;
        if (ccJs && typeof ccJs.getClassName === 'function') {
            return ccJs.getClassName(value) || '';
        }
        const ctor = Object.getPrototypeOf(value)?.constructor as { name?: string } | undefined;
        return ctor && ctor.name ? ctor.name : '';
    }

    private updateVisibleCullingRoots(): void {
        const visibleItems = this.visibleItems;
        visibleItems.length = this.cullingRoots.length;
        const viewport = this.viewportCulling ? this.resolveViewport() : null;
        const viewportRect = viewport && cc.isValid(viewport) ? viewport.getBoundingBoxToWorld() : null;
        const padding = Math.max(0, this.cullingPadding || 0);

        for (let index = 0; index < this.cullingRoots.length; index++) {
            const item = this.cullingRoots[index];
            visibleItems[index] =
                !!item &&
                cc.isValid(item) &&
                item.activeInHierarchy &&
                this.intersectsViewport(item, viewportRect, padding);
        }
    }

    private getItemDepth(): number {
        const depth = Math.floor(this.itemDepth || 1);
        return isFinite(depth) && depth > 0 ? depth : 1;
    }

    private resolveViewport(): cc.Node | null {
        if (this.cullingNode && cc.isValid(this.cullingNode)) {
            return this.cullingNode;
        }

        let current: cc.Node = this.node;
        while (current) {
            const scrollView = current.getComponent(cc.ScrollView);
            if (scrollView && scrollView.content) {
                return scrollView.content.parent || scrollView.node;
            }
            current = current.parent;
        }

        return null;
    }

    private intersectsViewport(item: cc.Node, viewportRect: cc.Rect | null, padding: number): boolean {
        if (!viewportRect) {
            return true;
        }

        const itemRect = item.getBoundingBoxToWorld();
        // 部分列表把尺寸放在子节点上，item 根节点为 0 时宁可保留，避免误裁剪。
        if (itemRect.width <= 0 || itemRect.height <= 0) {
            return true;
        }

        return (
            itemRect.xMax >= viewportRect.xMin - padding &&
            itemRect.xMin <= viewportRect.xMax + padding &&
            itemRect.yMax >= viewportRect.yMin - padding &&
            itemRect.yMin <= viewportRect.yMax + padding
        );
    }

    private replaceChildren(node: RuntimeNode, children: cc.Node[]): void {
        if (!Array.isArray(node._children)) {
            return;
        }

        const hasReorderChildDirty = '_reorderChildDirty' in node;
        let state = this.restoreStates[this.restoreCount];
        if (!state) {
            state = { node: null, children: null, hasReorderChildDirty: false, reorderChildDirty: undefined };
            this.restoreStates.push(state);
        }
        this.restoreCount++;
        state.node = node;
        state.children = node._children;
        state.hasReorderChildDirty = hasReorderChildDirty;
        state.reorderChildDirty = node._reorderChildDirty;

        node._children = children;
        if (hasReorderChildDirty) {
            node._reorderChildDirty = false;
        }
    }

    private restoreHierarchy(): void {
        for (let index = this.restoreCount - 1; index >= 0; index--) {
            const state = this.restoreStates[index];
            if (!state.node || !state.children) {
                continue;
            }
            state.node._children = state.children;
            if (state.hasReorderChildDirty) {
                state.node._reorderChildDirty = state.reorderChildDirty;
            }
            state.node = null;
            state.children = null;
        }
        this.restoreCount = 0;
    }

    private clearPlan(): void {
        for (const record of this.planRecords) {
            if (record.atomic) continue;
            record.node.off(cc.Node.EventType.CHILD_ADDED, this.refresh, this);
            record.node.off(cc.Node.EventType.CHILD_REMOVED, this.refresh, this);
            record.node.off(cc.Node.EventType.CHILD_REORDER, this.refresh, this);
        }
        this.cullingRoots.length = 0;
        this.prefixLayers.length = 0;
        this.layers.length = 0;
        this.planRecords.length = 0;
        this.planDirty = true;
    }

    private getRuntimeChildren(node: cc.Node): cc.Node[] {
        const children = (node as RuntimeNode)._children;
        return Array.isArray(children) ? children : this.emptyChildren;
    }

    private sortChildrenIfNeeded(node: RuntimeNode): void {
        if (node._reorderChildDirty) {
            node.sortAllChildren();
        }
    }

    private isSameNodeArray(left: cc.Node[], right: cc.Node[]): boolean {
        if (left.length !== right.length) {
            return false;
        }
        for (let index = 0; index < left.length; index++) {
            if (left[index] !== right[index]) {
                return false;
            }
        }
        return true;
    }

    private comparePath(left: number[], right: number[]): number {
        const count = Math.min(left.length, right.length);
        for (let index = 0; index < count; index++) {
            if (left[index] !== right[index]) {
                return left[index] - right[index];
            }
        }
        return left.length - right.length;
    }
}
