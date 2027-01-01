import type { TableViewItem } from '../../Scripts/Config/types';

class ItemCell extends cc.Component {
    private _itemId = 0;
    private clickCallback!: (itemId: number, node: cc.Node) => void;

    public bindData(index: number, data: unknown, bindCallback: (node: cc.Node, data: unknown) => void) {
        this._itemId = index;
        bindCallback(this.node, data);
    }

    public getItemId(): number {
        return this._itemId;
    }

    public registerClick(callback: (itemId: number, node: cc.Node) => void) {
        this.clickCallback = callback;
        const eventNode = this.node.getChildByName('event');
        if (eventNode) {
            eventNode.off('click', this.onClick, this);
            eventNode.on('click', this.onClick, this);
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

export default class HTableView extends cc.Component {
    private scrollView!: cc.ScrollView;
    private itemPrefab!: cc.Node;
    private itemWidth = 70;
    private spacingX = 10;
    private diffY = 0;
    private datas: unknown[] = [];
    private items: cc.Node[] = [];
    private visibleCount = 0;
    private bufferZone = 0;
    private totalCount = 0;
    private lastContentPosX = 0;

    private bindDataCallback!: (node: cc.Node, data: unknown) => void;
    private clickCallback!: (itemId: number, node: cc.Node) => void;
    private startFromLeft = true;

    public initialize(
        v1: TableViewItem,
        datas: unknown[],
        cb: {
            bindCallback: (node: cc.Node, data: unknown) => void;
            clickCallback: (itemId: number, node: cc.Node) => void;
        },
    ) {
        this.destroyEvent();

        this.scrollView = v1.scrollView;
        this.itemPrefab = v1.itemPrefab;
        this.itemWidth = v1.itemHeight;
        this.spacingX = v1.spacingX ?? v1.spacingY;
        this.diffY = v1.diffY;
        this.datas = datas || [];
        this.totalCount = this.datas.length;
        this.bindDataCallback = cb.bindCallback;
        this.clickCallback = cb.clickCallback;

        this.scrollView.content.setAnchorPoint(0, 0);
        this.scrollView.content.x = 0;
        this.scrollView.content.y = 0;

        const viewWidth = this.scrollView.node.width;
        this.visibleCount = Math.ceil(viewWidth / this.getStep()) + 2;
        this.bufferZone = viewWidth / 2;

        const contentWidth = Math.max(viewWidth, this.totalCount * this.getStep() - this.diffY);
        this.scrollView.content.width = contentWidth;

        this.items = [];
        for (let i = 0; i < this.visibleCount && i < this.totalCount; i++) {
            const itemNode = cc.instantiate(this.itemPrefab);
            itemNode.parent = this.scrollView.content;
            itemNode.setPosition(this.getItemPosX(i), this.getItemPosY());

            const itemCell = itemNode.addComponent(ItemCell);
            itemCell.bindData(i, this.datas[i], this.bindDataCallback);
            itemCell.registerClick(this.clickCallback);
            this.items.push(itemNode);
        }

        this.lastContentPosX = this.scrollView.content.x;
        if (this.startFromLeft) {
            this.scrollView.scrollToLeft();
        } else {
            this.scrollView.scrollToRight();
        }
        this.lastContentPosX = this.scrollView.content.x;

        this.scrollView.node.on('scrolling', this.onScrolling, this);
    }

    public scrollToPercentFromBottom(percent: number, timeInSecond?: number) {
        percent = Math.max(0, Math.min(1, percent));
        this.scrollView.scrollToPercentHorizontal(percent, timeInSecond);

        let startIndex = Math.floor(Math.max(0, this.totalCount - this.visibleCount) * percent);
        startIndex = Math.min(startIndex, Math.max(0, this.totalCount - this.visibleCount));

        for (let i = 0; i < this.items.length; i++) {
            const dataIndex = startIndex + i;
            const item = this.items[i];
            if (dataIndex >= this.totalCount) {
                item.active = false;
                continue;
            }

            item.active = true;
            const itemCell = item.getComponent(ItemCell);
            itemCell.bindData(dataIndex, this.datas[dataIndex], this.bindDataCallback);
            itemCell.registerClick(this.clickCallback);
            item.setPosition(this.getItemPosX(dataIndex), this.getItemPosY());
        }

        this.lastContentPosX = this.scrollView.content.x;
    }

    public destroyEvent() {
        if (this.scrollView) {
            this.scrollView.node.off('scrolling', this.onScrolling, this);
        }

        for (const item of this.items) {
            const itemCell = item.getComponent(ItemCell);
            if (itemCell) itemCell.unregisterClick();
        }
    }

    private onScrolling() {
        const currX = this.scrollView.content.x;
        const isScrollingTowardsRight = currX < this.lastContentPosX;
        const halfItemWidth = this.itemWidth / 2;
        const cycleStep = this.items.length * this.getStep();

        for (const item of this.items) {
            const itemCell = item.getComponent(ItemCell);
            const itemId = itemCell.getItemId();
            const viewPos = this.getPositionInView(item);

            if (isScrollingTowardsRight) {
                if (viewPos.x < -this.bufferZone - halfItemWidth) {
                    const newId = itemId + this.items.length;
                    if (newId < this.totalCount) {
                        item.setPosition(item.x + cycleStep, this.getItemPosY());
                        itemCell.bindData(newId, this.datas[newId], this.bindDataCallback);
                        itemCell.registerClick(this.clickCallback);
                    }
                }
            } else if (viewPos.x > this.bufferZone + halfItemWidth) {
                const newId = itemId - this.items.length;
                if (newId >= 0) {
                    item.setPosition(item.x - cycleStep, this.getItemPosY());
                    itemCell.bindData(newId, this.datas[newId], this.bindDataCallback);
                    itemCell.registerClick(this.clickCallback);
                }
            }
        }

        this.lastContentPosX = currX;
    }

    private getPositionInView(item: cc.Node): cc.Vec3 {
        const worldPos = item.parent.convertToWorldSpaceAR(item.position);
        return this.scrollView.node.convertToNodeSpaceAR(worldPos);
    }

    private getStep(): number {
        return this.itemWidth + this.spacingX;
    }

    private getItemPosX(index: number): number {
        return (index + 0.5) * this.getStep();
    }

    private getItemPosY(): number {
        return this.scrollView.content.height / 2;
    }
}
