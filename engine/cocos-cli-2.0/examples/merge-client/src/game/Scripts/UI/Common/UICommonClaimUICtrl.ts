import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import TableView from '../../../FrameWork/ui/TableView';
import { ServiceName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName } from '../../Config/UIEventName';
import type { Item } from '../../Config/JsonTypes';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import { type CommonRewardFlyData, type TableViewItem } from '../../Config/types';
import UILabelText from '../Util/UILabelText';

interface RewardIconWorldSizeData {
    content: cc.Node;
    iconNode: cc.Node | null;
    parentScaleX: number;
    parentScaleY: number;
}

export default class UICommonClaimUICtrl extends UIPop {
    private readonly rowCount = 3;
    private readonly rowSpacingY = 0;
    private tableView!: TableView;
    private itemTemplate!: cc.Node;
    private data: Item[] = [];
    private claimEventName = '';

    private _isViewReady = false;
    private _isDataReady = false;
    private isPlayingEnterAnimation = false;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.init(UIName.UICommonClaim);

        this.AddButtonListener('root/claimBtn', this.OnKeyCodeBackPop, this);

        this._isViewReady = true;
        this.refreshUI();
    }

    initData(data: { rewards: Item[]; claimEventName?: string; desc?: string }) {
        this.claimEventName = data.claimEventName || '';
        this.data = data.rewards || [];
        if (data.desc) {
            const descNd = this.getChildByUrl('root/textNode/descLabel');
            const lab = descNd.getComponent(cc.Label) as cc.Label;
            if (lab) lab.string = data.desc;
        }
        this.refreshCells();

        this._isDataReady = true;
        this.refreshUI();
    }

    private refreshUI() {
        if (!this._isViewReady || !this._isDataReady) {
            return;
        }

        this.playEnterAnimation();
    }

    // 播放入场动画
    private playEnterAnimation() {
        if (this.isPlayingEnterAnimation) {
            return;
        }

        this.isPlayingEnterAnimation = true;
    }

    private refreshCells() {
        const scrollNode = this.getChildByUrl('root/ScrollView');
        const scrollView = scrollNode ? scrollNode.getComponent(cc.ScrollView) : null;
        if (!scrollNode || !scrollView || !scrollView.content) {
            return;
        }

        this.itemTemplate = this.itemTemplate || scrollView.content.getChildByName('item');
        if (!this.itemTemplate) {
            return;
        }

        this.itemTemplate.active = false;
        this.clearContentItems(scrollView.content, this.itemTemplate);

        this.tableView = this.tableView || scrollNode.getComponent(TableView) || scrollNode.addComponent(TableView);
        const tableViewItem: TableViewItem = {
            scrollView,
            itemPrefab: this.itemTemplate,
            itemHeight: this.itemTemplate.height,
            spacingY: this.rowSpacingY,
            diffY: 0,
        };
        const rows = this.splitRows(this.data);
        this.tableView.initialize(tableViewItem, rows, {
            bindCallback: this.bindRewardRow.bind(this),
            clickCallback: () => {},
        });
    }

    private clearContentItems(content: cc.Node, template: cc.Node): void {
        for (const child of content.children.slice()) {
            if (child === template) continue;
            child.destroy();
        }
    }

    private splitRows(data: Item[]): Item[][] {
        const rows: Item[][] = [];
        for (let i = 0; i < data.length; i += this.rowCount) {
            rows.push(data.slice(i, i + this.rowCount));
        }
        return rows;
    }

    private bindRewardRow(cell: cc.Node, rowData: unknown): void {
        const row = Array.isArray(rowData) ? (rowData as Item[]) : [];
        cell.active = true;

        for (let i = 0; i < this.rowCount; i++) {
            const slot = cell.getChildByName(`${i + 1}`);
            if (!slot) continue;

            const item = row[i];
            slot.active = !!item;
            if (!item) continue;

            const iconNd = slot.getChildByName('icon');
            if (iconNd) {
                const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(item.id);
                const sp = iconNd.getComponent(cc.Sprite);
                if (itemData && sp) {
                    const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                        itemData.res.toString(),
                        itemData.document,
                    );
                    if (sf) {
                        sp.spriteFrame = sf;
                    }
                }
            }

            const numNd = slot.getChildByName('num');
            if (numNd) {
                const lab = numNd.getComponent(cc.Label) as cc.Label;
                if (lab) lab.string = UILabelText.formatNumber(item.num);
            }
        }
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const commonRewardFlyData = this.getRewardFlyData();

        this.closeSelf();

        const data = {
            'flyData': commonRewardFlyData,
            'callBack': this.claimEventName,
        };

        this.emitUI(UIControllerName.UIController_UICommonRewardFly, data);
    }

    private getRewardFlyData(): CommonRewardFlyData {
        const commonRewardFlyData: CommonRewardFlyData = {
            items: [],
        };

        for (let i = 0; i < this.data.length; i++) {
            const item = this.data[i];
            const iconInfo = this.getRewardItemIconInfo(i);
            commonRewardFlyData.items.push({
                id: item.id,
                num: item.num,
                worldPos: iconInfo.worldPos,
                size: iconInfo.size,
            });
        }

        return commonRewardFlyData;
    }

    private getRewardItemIconInfo(index: number): { worldPos: cc.Vec2; size?: cc.Size } {
        const scrollNode = this.getChildByUrl('root/ScrollView');
        const scrollView = scrollNode ? scrollNode.getComponent(cc.ScrollView) : null;
        const content = scrollView ? scrollView.content : null;
        if (!content || !this.itemTemplate) {
            return { worldPos: this.node.convertToWorldSpaceAR(cc.v2(0, 0)) };
        }

        const rowIndex = Math.floor(index / this.rowCount);
        const colIndex = index % this.rowCount;
        const renderedIconInfo = this.getRenderedRewardIconInfo(content, rowIndex, colIndex);
        if (renderedIconInfo) {
            return renderedIconInfo;
        }

        const slot = this.itemTemplate.getChildByName(`${colIndex + 1}`);
        const icon = slot ? slot.getChildByName('icon') : null;
        const slotPos = slot ? slot.getPosition() : cc.v3(0, 0, 0);
        const iconPos = icon ? icon.getPosition() : cc.v3(0, 0, 0);
        const slotScaleX = slot ? slot.scaleX : 1;
        const slotScaleY = slot ? slot.scaleY : 1;
        const rowY = -((rowIndex + 0.5) * (this.itemTemplate.height + this.rowSpacingY));
        const contentPos = cc.v2(
            (slotPos.x + iconPos.x * slotScaleX) * this.itemTemplate.scaleX,
            rowY + (slotPos.y + iconPos.y * slotScaleY) * this.itemTemplate.scaleY,
        );
        const size = this.getRewardIconWorldSize({
            content,
            iconNode: icon || slot,
            parentScaleX: icon ? slotScaleX : 1,
            parentScaleY: icon ? slotScaleY : 1,
        });

        return {
            worldPos: content.convertToWorldSpaceAR(contentPos),
            size,
        };
    }

    private getRenderedRewardIconInfo(
        content: cc.Node,
        rowIndex: number,
        colIndex: number,
    ): { worldPos: cc.Vec2; size?: cc.Size } | null {
        const rowNode = this.getRenderedRewardRowNode(content, rowIndex);
        if (!rowNode) {
            return null;
        }

        const layout = rowNode.getComponent(cc.Layout);
        if (layout) {
            layout.updateLayout();
        }

        const slot = rowNode.getChildByName(`${colIndex + 1}`);
        if (!slot || !slot.activeInHierarchy) {
            return null;
        }

        const icon = slot.getChildByName('icon');
        const iconNode = icon && icon.activeInHierarchy ? icon : slot;
        return {
            worldPos: iconNode.convertToWorldSpaceAR(cc.v2(0, 0)),
            size: this.getNodeWorldSize(iconNode),
        };
    }

    private getRenderedRewardRowNode(content: cc.Node, rowIndex: number): cc.Node | null {
        const rowY = -((rowIndex + 0.5) * (this.itemTemplate.height + this.rowSpacingY));
        let rowNode: cc.Node | null = null;
        let minDeltaY = Number.MAX_VALUE;

        for (const child of content.children) {
            if (child === this.itemTemplate || !child.active) {
                continue;
            }

            const deltaY = Math.abs(child.y - rowY);
            if (deltaY < minDeltaY) {
                rowNode = child;
                minDeltaY = deltaY;
            }
        }

        return minDeltaY <= 1 ? rowNode : null;
    }

    private getNodeWorldSize(node: cc.Node): cc.Size {
        const size = node.getContentSize();
        const origin = node.convertToWorldSpaceAR(cc.v2(0, 0));
        const widthPoint = node.convertToWorldSpaceAR(cc.v2(size.width, 0));
        const heightPoint = node.convertToWorldSpaceAR(cc.v2(0, size.height));

        return cc.size(widthPoint.sub(origin).mag(), heightPoint.sub(origin).mag());
    }

    private getRewardIconWorldSize(data: RewardIconWorldSizeData): cc.Size | undefined {
        const { content, iconNode, parentScaleX, parentScaleY } = data;
        if (!iconNode) {
            return undefined;
        }

        const size = iconNode.getContentSize();
        const contentSize = cc.size(
            size.width * Math.abs(iconNode.scaleX) * Math.abs(parentScaleX) * Math.abs(this.itemTemplate.scaleX),
            size.height * Math.abs(iconNode.scaleY) * Math.abs(parentScaleY) * Math.abs(this.itemTemplate.scaleY),
        );
        const origin = content.convertToWorldSpaceAR(cc.v2(0, 0));
        const widthPoint = content.convertToWorldSpaceAR(cc.v2(contentSize.width, 0));
        const heightPoint = content.convertToWorldSpaceAR(cc.v2(0, contentSize.height));

        return cc.size(widthPoint.sub(origin).mag(), heightPoint.sub(origin).mag());
    }

    protected onDestroy(): void {
        if (this.tableView) {
            this.tableView.destroyEvent();
        }
        super.onDestroy();
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }
}
