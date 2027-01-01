import type { PageViewProItem } from '../../Scripts/Config/types';

class PageViewProCell extends cc.Component {
    private itemId = 0;
    private clickCallback?: (itemId: number, node: cc.Node) => void;

    public bindData(index: number, data: unknown, bindCallback: (node: cc.Node, data: unknown) => void): void {
        this.itemId = index;
        bindCallback(this.node, data);
    }

    public registerClick(callback?: (itemId: number, node: cc.Node) => void): void {
        this.clickCallback = callback;
        const eventNode = this.node.getChildByName('event');
        if (!eventNode) {
            return;
        }

        eventNode.off('click', this.onClick, this);
        if (callback) {
            eventNode.on('click', this.onClick, this);
        }
    }

    protected onDestroy(): void {
        const eventNode = this.node.getChildByName('event');
        if (eventNode) {
            eventNode.off('click', this.onClick, this);
        }
    }

    private onClick(): void {
        this.clickCallback?.(this.itemId, this.node);
    }
}

/** 支持网格内容高度按行计算的 PageView，逐步替换旧 PageView。 */
export default class PageViewPro extends cc.Component {
    private scrollView!: cc.ScrollView;
    private itemPrefab!: cc.Node;
    private itemParent!: cc.Node;
    private itemHeight = 70;
    private spacingY = 0;
    private diffY = 0;
    private columnCount = 1;
    private dynamicHeight = false;
    private datas: unknown[] = [];
    private items: cc.Node[] = [];
    private totalCount = 0;

    private bindDataCallback!: (node: cc.Node, data: unknown) => void;
    private initItemCallback?: (node: cc.Node, data: unknown) => void;
    private clickCallback?: (itemId: number, node: cc.Node) => void;

    public initialize(
        config: PageViewProItem,
        datas: unknown[],
        callbacks: {
            bindCallback: (node: cc.Node, data: unknown) => void;
            initCallback?: (node: cc.Node, data: unknown) => void;
            clickCallback?: (itemId: number, node: cc.Node) => void;
        },
    ): void {
        this.scrollView = config.scrollView;
        this.itemPrefab = config.itemPrefab;
        this.itemParent = config.itemParent || this.getDefaultItemParent();
        this.itemHeight = config.itemHeight;
        this.spacingY = config.spacingY;
        this.diffY = config.diffY;
        this.columnCount = Math.max(1, config.columnCount || 1);
        this.dynamicHeight = !!config.dynamicHeight;
        this.datas = datas || [];
        this.bindDataCallback = callbacks.bindCallback;
        this.initItemCallback = callbacks.initCallback;
        this.clickCallback = callbacks.clickCallback;

        const layout = this.itemParent.getComponent(cc.Layout);
        if (layout) {
            layout.cellSize = this.itemPrefab.getContentSize();
        }
        this.initItems();
    }

    public initItems(datas?: unknown[]): void {
        if (datas) {
            this.datas = datas;
        }
        if (!this.scrollView || !this.itemPrefab || !this.itemParent || !this.bindDataCallback) {
            return;
        }

        this.totalCount = this.datas.length;
        this.clearItems();
        this.refreshContentSize();

        for (let i = 0; i < this.totalCount; i++) {
            const itemNode = cc.instantiate(this.itemPrefab);
            itemNode.active = true;
            itemNode.parent = this.itemParent;

            const itemCell = itemNode.addComponent(PageViewProCell);
            this.initItemCallback?.(itemNode, this.datas[i]);
            itemCell.bindData(i, this.datas[i], this.bindDataCallback);
            itemCell.registerClick(this.clickCallback);
            this.items.push(itemNode);
        }

        if (this.dynamicHeight) {
            this.refreshContentSize();
        }
        this.refreshLayout();
        this.scrollView.scrollToTop();
    }

    public refreshItems(datas?: unknown[]): void {
        if (datas) {
            this.datas = datas;
        }
        if (!this.bindDataCallback) {
            return;
        }

        if (this.items.length !== this.datas.length) {
            this.initItems();
            return;
        }

        this.totalCount = this.datas.length;
        this.refreshContentSize();
        for (let i = 0; i < this.items.length; i++) {
            const itemNode = this.items[i];
            const itemCell = itemNode.getComponent(PageViewProCell);
            if (!itemCell) {
                continue;
            }

            itemNode.active = true;
            itemCell.bindData(i, this.datas[i], this.bindDataCallback);
            itemCell.registerClick(this.clickCallback);
        }

        if (this.dynamicHeight) {
            this.refreshContentSize();
        }
        this.refreshLayout();
    }

    private getDefaultItemParent(): cc.Node {
        return this.scrollView.content.getChildByName('items') || this.scrollView.content;
    }

    private clearItems(): void {
        this.items.length = 0;
        for (const child of this.itemParent.children.slice()) {
            child.removeFromParent(false);
            child.destroy();
        }
    }

    private refreshContentSize(): void {
        const layout = this.itemParent.getComponent(cc.Layout);
        const spacingY = layout ? layout.spacingY : this.spacingY;
        const paddingTop = layout ? layout.paddingTop : 0;
        const paddingBottom = layout ? layout.paddingBottom : 0;
        const rowCount = Math.ceil(this.totalCount / this.columnCount);
        let itemsHeight = rowCount * this.itemHeight;

        if (this.dynamicHeight && this.items.length === this.totalCount) {
            const rowHeights: number[] = [];
            for (let i = 0; i < this.items.length; i++) {
                const rowIndex = Math.floor(i / this.columnCount);
                rowHeights[rowIndex] = Math.max(rowHeights[rowIndex] || 0, this.items[i].height);
            }
            itemsHeight = rowHeights.reduce((height, rowHeight) => height + rowHeight, 0);
        }

        const height =
            rowCount > 0 ? itemsHeight + Math.max(0, rowCount - 1) * spacingY + paddingTop + paddingBottom : 0;
        this.itemParent.height = height;
        if (this.scrollView.content) {
            this.scrollView.content.height = Math.max(this.scrollView.node.height, height + this.diffY);
        }
    }

    private refreshLayout(): void {
        this.itemParent.getComponent(cc.Layout)?.updateLayout();
    }
}
