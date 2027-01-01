import type { PageViewItem } from '../../Scripts/Config/types';

class PageViewCell extends cc.Component {
    private _itemId = 0;
    private clickCallback?: (itemId: number, node: cc.Node) => void;

    public bindData(index: number, data: unknown, bindCallback: (node: cc.Node, data: unknown) => void) {
        this._itemId = index;
        bindCallback(this.node, data);
    }

    public getItemId(): number {
        return this._itemId;
    }

    public registerClick(callback?: (itemId: number, node: cc.Node) => void) {
        this.clickCallback = callback;
        const eventNode = this.node.getChildByName('event');
        if (eventNode) {
            eventNode.off('click', this.onClick, this);
            if (callback) {
                eventNode.on('click', this.onClick, this);
            }
        }
    }

    public unregisterClick() {
        const eventNode = this.node.getChildByName('event');
        if (eventNode) {
            eventNode.off('click', this.onClick, this);
        }
    }

    private onClick() {
        if (this.clickCallback) {
            this.clickCallback(this._itemId, this.node);
        }
    }

    protected onDestroy() {
        this.unregisterClick();
    }
}

export default class PageView extends cc.Component {
    private scrollView!: cc.ScrollView;
    private itemPrefab!: cc.Node;
    private itemParent!: cc.Node;
    private itemHeight = 70;
    private spacingY = 0;
    private diffY = 0;
    private dynamicHeight = false;
    private datas: unknown[] = [];
    private items: cc.Node[] = [];
    private totalCount = 0;

    private bindDataCallback!: (node: cc.Node, data: unknown) => void;
    private initItemCallback?: (node: cc.Node, data: unknown) => void;
    private clickCallback?: (itemId: number, node: cc.Node) => void;

    public initialize(
        v1: PageViewItem,
        datas: unknown[],
        cb: {
            bindCallback: (node: cc.Node, data: unknown) => void;
            initCallback?: (node: cc.Node, data: unknown) => void;
            clickCallback?: (itemId: number, node: cc.Node) => void;
        },
    ) {
        this.scrollView = v1.scrollView;
        this.itemPrefab = v1.itemPrefab;
        this.itemParent = v1.itemParent || this.getDefaultItemParent();
        this.itemHeight = v1.itemHeight;
        this.spacingY = v1.spacingY;
        this.diffY = v1.diffY;
        this.dynamicHeight = !!v1.dynamicHeight;
        this.datas = datas || [];
        this.bindDataCallback = cb.bindCallback;
        this.initItemCallback = cb.initCallback;
        this.clickCallback = cb.clickCallback;

        this.initItems();
    }

    public initItems(datas?: unknown[]) {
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

            const itemCell = itemNode.addComponent(PageViewCell);
            if (this.initItemCallback) {
                this.initItemCallback(itemNode, this.datas[i]);
            }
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

    public refreshItems(datas?: unknown[]) {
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
            const item = this.items[i];
            const itemCell = item.getComponent(PageViewCell);
            if (!itemCell) {
                continue;
            }

            item.active = true;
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
        const itemsHeight =
            this.dynamicHeight && this.items.length === this.totalCount
                ? this.items.reduce((height, item) => height + item.height, 0)
                : this.totalCount * this.itemHeight;
        const height =
            this.totalCount > 0
                ? itemsHeight + Math.max(0, this.totalCount - 1) * spacingY + paddingTop + paddingBottom
                : 0;
        this.itemParent.height = height;
        if (this.scrollView && this.scrollView.content) {
            this.scrollView.content.height = Math.max(this.scrollView.node.height, height + this.diffY);
        }
    }

    private refreshLayout(): void {
        const layout = this.itemParent.getComponent(cc.Layout);
        if (layout) {
            layout.updateLayout();
        }
    }
}
