import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import TableView from '../../../FrameWork/ui/TableView';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, LayerZIndex, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName } from '../../Config/UIEventName';
import type { Item } from '../../Config/JsonTypes';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import {
    type httpItem,
    type TableViewItem,
    type CommonRewardFlyData,
    type CommonRewardFlyTarget,
} from '../../Config/types';
import UILabelText from '../Util/UILabelText';
import UIUtil from '../Util/UIUtil';
import UIBlankCloseGuard from '../Util/UIBlankCloseGuard';

interface RewardIconWorldSizeData {
    content: cc.Node;
    iconNode: cc.Node | null;
    parentScaleX: number;
    parentScaleY: number;
}

export default class UICommonRewardUICtrl extends UIComponent {
    private readonly rowCount = 3;
    private readonly rowSpacingY = 10;
    private tableView!: TableView;
    private itemTemplate!: cc.Node;
    private data: Item[] | httpItem[] = [];
    private preferredItemAtlas?: string;
    private flyTargets: CommonRewardFlyTarget[] = [];
    private callback!: string;
    private closeCallback!: string;
    private closeNode!: cc.Node;
    private scrollNode: cc.Node | null = null;
    private maxRewardViewHeight = 0;
    private title!: string;
    private scrollTouchId: number | null = null;
    private scrollTouchStartLocation: cc.Vec2 | null = null;
    private scrollTouchMoved = false;
    private scrollTapCloseScheduled = false;

    private titleSize!: cc.Size;
    public isPlayingEnterAnimation: boolean = false;
    private readonly rewardScaleDuration = 0.18;
    private readonly continueTextFadeDuration = 0.3;
    private readonly closeTouchMoveThreshold = 8;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.node.zIndex = LayerZIndex.Popup;

        this.closeNode = this.getChildByUrl('root/closeNode');
        this.closeNode.on(cc.Node.EventType.TOUCH_END, this.onClickCloseNode, this);

        this.scrollNode = this.getChildByUrl('root/ScrollView');
        if (this.scrollNode) {
            this.scrollNode.on(cc.Node.EventType.TOUCH_START, this.onScrollTouchStart, this, true);
            this.scrollNode.on(cc.Node.EventType.TOUCH_MOVE, this.onScrollTouchMove, this, true);
            this.scrollNode.on(cc.Node.EventType.TOUCH_END, this.onScrollTouchEnd, this, true);
            this.scrollNode.on(cc.Node.EventType.TOUCH_CANCEL, this.onScrollTouchCancel, this, true);
        }
    }

    initData(data: {
        rewards: Item[] | httpItem[];
        preferredItemAtlas?: string;
        callback?: string;
        closeCallback?: string;
        title?: string;
        flyTargets?: CommonRewardFlyTarget[];
        enterSound?: string;
    }) {
        this.data = data?.rewards ?? [];
        this.preferredItemAtlas = data?.preferredItemAtlas;
        this.flyTargets = data?.flyTargets ?? [];
        this.callback = data?.callback ?? '';
        this.closeCallback = data?.closeCallback ?? '';
        this.title = data?.title ?? '';
        this.updateUI();

        UIBlankCloseGuard.protect(this.node);
        this.playEnterAnimation(data?.enterSound ?? SoundID.reward);
    }

    // 播放入场动画
    private playEnterAnimation(enterSound: string) {
        if (enterSound) SoundManager.Instance.PlaySound(enterSound);
        this.isPlayingEnterAnimation = true;
        this.prepareRewardItemAnimation();
        this.prepareContinueTextAnimation();
        this.playTitleAnimation(() => {
            this.playRewardItemAnimation();
        });
    }

    // 播放标题动画
    private playTitleAnimation(onComplete?: () => void) {
        const titleNode = this.getChildByUrl('root/titleNode');
        if (!titleNode) {
            if (onComplete) {
                onComplete();
            }
            return;
        }

        if (!this.titleSize) {
            this.titleSize = titleNode.getContentSize();
        }

        cc.Tween.stopAllByTarget(titleNode);
        titleNode.width = 0;
        cc.tween(titleNode)
            .to(0.2, { width: this.titleSize.width })
            .call(() => {
                if (onComplete) {
                    onComplete();
                }
            })
            .start();
    }

    private prepareRewardItemAnimation(): void {
        const rewardNode = this.getRewardTableViewNode();
        if (!rewardNode) {
            return;
        }

        cc.Tween.stopAllByTarget(rewardNode);
        rewardNode.scale = 0;
    }

    private playRewardItemAnimation(): void {
        const rewardNode = this.getRewardTableViewNode();
        if (!rewardNode) {
            this.playContinueTextAnimation();
            return;
        }

        cc.Tween.stopAllByTarget(rewardNode);
        rewardNode.scale = 0.1;
        cc.tween(rewardNode)
            .to(this.rewardScaleDuration, { scale: 1 }, { easing: 'backOut' })
            .call(() => {
                this.playContinueTextAnimation();
            })
            .start();
    }

    private prepareContinueTextAnimation(): void {
        const continueTxt = this.getChildByUrl('root/continueTxt');
        if (!continueTxt) {
            return;
        }

        cc.Tween.stopAllByTarget(continueTxt);
        continueTxt.opacity = 0;
    }

    private playContinueTextAnimation(): void {
        const continueTxt = this.getChildByUrl('root/continueTxt');
        if (!continueTxt) {
            this.isPlayingEnterAnimation = false;
            return;
        }

        cc.Tween.stopAllByTarget(continueTxt);
        continueTxt.opacity = 0;
        continueTxt.active = true;
        cc.tween(continueTxt)
            .to(this.continueTextFadeDuration, { opacity: 255 })
            .call(() => {
                this.isPlayingEnterAnimation = false;
            })
            .start();
    }

    private getRewardTableViewNode(): cc.Node | null {
        return this.getChildByUrl('root/ScrollView');
    }

    private updateUI() {
        this.refreshCells();
        this.updateTitle();
    }

    private updateTitle() {
        const titleNode = this.getChildByUrl('root/titleNode/title');
        if (titleNode && this.title && this.title !== '') {
            UIUtil.setLabelString(titleNode, this.title);
        }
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

        const rows = this.splitRows(this.data);
        this.updateRewardViewport(scrollView, rows.length);
        this.tableView = this.tableView || scrollNode.getComponent(TableView) || scrollNode.addComponent(TableView);
        const tableViewItem: TableViewItem = {
            scrollView,
            itemPrefab: this.itemTemplate,
            itemHeight: this.itemTemplate.height,
            spacingY: this.rowSpacingY,
            diffY: 0,
        };
        this.tableView.initialize(tableViewItem, rows, {
            bindCallback: this.bindRewardRow.bind(this),
            clickCallback: () => {},
        });
    }

    private updateRewardViewport(scrollView: cc.ScrollView, totalRows: number): void {
        const content = scrollView.content;
        const view = content.parent;
        this.maxRewardViewHeight = this.maxRewardViewHeight || view.height;

        const widget = content.getComponent(cc.Widget);
        if (widget) {
            widget.enabled = false;
        }

        // 少量奖励让可视区域随内容收缩，使列表置顶与整体居中保持一致。
        const contentHeight = totalRows * (this.itemTemplate.height + this.rowSpacingY);
        const viewHeight = Math.min(contentHeight, this.maxRewardViewHeight);
        scrollView.stopAutoScroll();
        scrollView.node.height = viewHeight;
        view.height = viewHeight;
        content.setPosition(0, viewHeight / 2);
    }

    private clearContentItems(content: cc.Node, template: cc.Node): void {
        for (const child of content.children.slice()) {
            if (child === template) continue;
            child.destroy();
        }
    }

    private splitRows(data: Item[] | httpItem[]): (Item | httpItem)[][] {
        const rows: (Item | httpItem)[][] = [];
        for (let i = 0; i < data.length; i += this.rowCount) {
            rows.push(data.slice(i, i + this.rowCount));
        }
        return rows;
    }

    private getItemId(item: Item | httpItem): number {
        const source = item as unknown as Record<string, unknown>;
        return Number(source['id'] ?? source['Id'] ?? (item as Item).id ?? (item as httpItem).Id ?? 0) || 0;
    }

    private getItemNum(item: Item | httpItem): number {
        const source = item as unknown as Record<string, unknown>;
        return Number(source['num'] ?? source['Num'] ?? (item as Item).num ?? (item as httpItem).Num ?? 0) || 0;
    }

    private bindRewardRow(cell: cc.Node, rowData: unknown): void {
        const row = Array.isArray(rowData) ? (rowData as Item[] | httpItem[]) : [];
        cell.active = true;

        const layout = cell.getComponent(cc.Layout);
        if (layout) {
            const isGrid = this.data.length > 3;
            layout.resizeMode = isGrid ? cc.Layout.ResizeMode.NONE : cc.Layout.ResizeMode.CONTAINER;
        }

        for (let i = 0; i < this.rowCount; i++) {
            const slot = cell.getChildByName(`${i + 1}`);
            if (!slot) continue;

            const item = row[i];
            slot.active = !!item;
            if (!item) continue;
            slot.scale = 1;

            const id = this.getItemId(item);
            const icon = slot.getChildByName('icon');
            if (icon) {
                const sprite = icon.getComponent(cc.Sprite);
                const frame = this.getPreferredRewardFrame(id);
                if (sprite && frame) {
                    sprite.spriteFrame = frame;
                } else if (sprite) {
                    const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(id);
                    const itemFrame = itemData && ServiceLocator.get<ISpriteAtlasService>(
                        ServiceName.SpriteAtlas,
                    ).getSpriteFrame(itemData.res.toString(), itemData.document);
                    if (itemFrame) sprite.spriteFrame = itemFrame;
                }
            }

            const num = this.getItemNum(item);
            const numLabel = slot.getChildByName('num')?.getComponent(cc.Label);
            if (numLabel) {
                numLabel.string = UILabelText.formatQuantity(num);
            }
        }
    }

    private onClickCloseNode(event?: cc.Event.EventTouch) {
        if (event && !UIBlankCloseGuard.canDismiss(this.node, event)) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const commonRewardFlyData = this.getRewardFlyData();

        UIManager.Instance.DestroyUIView(UIName.UICommonReward);
        if (this.closeCallback) {
            this.emitUI(this.closeCallback);
        }

        this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
            'flyData': commonRewardFlyData,
            'callBack': this.callback,
        });
    }

    private onScrollTouchStart(event: cc.Event.EventTouch): void {
        if (this.scrollTouchId !== null) {
            return;
        }

        const location = event.getLocation();
        this.scrollTouchId = event.getID();
        this.scrollTouchStartLocation = cc.v2(location.x, location.y);
        this.scrollTouchMoved = false;
    }

    private onScrollTouchMove(event: cc.Event.EventTouch): void {
        if (this.scrollTouchId !== event.getID() || !this.scrollTouchStartLocation || this.scrollTouchMoved) {
            return;
        }

        this.scrollTouchMoved = this.getScrollTouchDistance(event) >= this.closeTouchMoveThreshold;
    }

    private onScrollTouchEnd(event: cc.Event.EventTouch): void {
        if (this.scrollTouchId !== event.getID()) {
            return;
        }

        const shouldClose =
            UIBlankCloseGuard.canDismiss(this.node, event) &&
            !this.scrollTouchMoved &&
            this.getScrollTouchDistance(event) < this.closeTouchMoveThreshold;
        this.resetScrollTouch();
        if (shouldClose && !this.scrollTapCloseScheduled) {
            this.scrollTapCloseScheduled = true;
            this.scheduleOnce(() => {
                this.scrollTapCloseScheduled = false;
                if (cc.isValid(this.node, true)) {
                    this.onClickCloseNode();
                }
            }, 0);
        }
    }

    private onScrollTouchCancel(event: cc.Event.EventTouch): void {
        if (this.scrollTouchId === event.getID()) {
            this.resetScrollTouch();
        }
    }

    private getScrollTouchDistance(event: cc.Event.EventTouch): number {
        if (!this.scrollTouchStartLocation) {
            return Number.MAX_VALUE;
        }

        const location = event.getLocation();
        const deltaX = location.x - this.scrollTouchStartLocation.x;
        const deltaY = location.y - this.scrollTouchStartLocation.y;
        return Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    }

    private resetScrollTouch(): void {
        this.scrollTouchId = null;
        this.scrollTouchStartLocation = null;
        this.scrollTouchMoved = false;
    }

    private getPreferredRewardFrame(id: number): cc.SpriteFrame | undefined {
        if (!this.preferredItemAtlas) return undefined;
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            String(id),
            this.preferredItemAtlas,
        );
    }

    private getRewardFlyData(): CommonRewardFlyData {
        const commonRewardFlyData: CommonRewardFlyData = {
            items: [],
        };

        for (let index = 0; index < this.data.length; index++) {
            const item = this.data[index];
            const iconInfo = this.getRewardItemIconInfo(index);
            const itemId = this.getItemId(item);
            let remainingNum = this.getItemNum(item);
            const target = this.flyTargets.find(entry => entry.itemId === itemId);
            const assignedCount = commonRewardFlyData.items.filter(
                entry => entry.id === itemId && entry.destNode,
            ).length;
            const destNodes = target?.destNodes.slice(assignedCount) || [];
            if (remainingNum > 0 && destNodes.length === 1) {
                commonRewardFlyData.items.push({
                    id: itemId,
                    num: remainingNum,
                    worldPos: iconInfo.worldPos,
                    size: iconInfo.size,
                    destNode: destNodes[0],
                });
                continue;
            }
            for (const destNode of destNodes) {
                if (remainingNum <= 0) {
                    break;
                }
                commonRewardFlyData.items.push({
                    id: itemId,
                    num: 1,
                    worldPos: iconInfo.worldPos,
                    size: iconInfo.size,
                    destNode,
                });
                remainingNum--;
            }
            if (remainingNum <= 0) {
                continue;
            }
            commonRewardFlyData.items.push({
                id: itemId,
                num: remainingNum,
                worldPos: iconInfo.worldPos,
                size: iconInfo.size,
            });
        }

        if (this.preferredItemAtlas) {
            commonRewardFlyData.items.forEach(item => {
                item.sourceSpriteFrame = this.getPreferredRewardFrame(item.id);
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
        if (this.closeNode) {
            this.closeNode.off(cc.Node.EventType.TOUCH_END, this.onClickCloseNode, this);
        }
        if (this.scrollNode && cc.isValid(this.scrollNode)) {
            this.scrollNode.off(cc.Node.EventType.TOUCH_START, this.onScrollTouchStart, this, true);
            this.scrollNode.off(cc.Node.EventType.TOUCH_MOVE, this.onScrollTouchMove, this, true);
            this.scrollNode.off(cc.Node.EventType.TOUCH_END, this.onScrollTouchEnd, this, true);
            this.scrollNode.off(cc.Node.EventType.TOUCH_CANCEL, this.onScrollTouchCancel, this, true);
        }
        this.resetScrollTouch();
        if (this.tableView) {
            this.tableView.destroyEvent();
        }
        super.onDestroy();
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }
}
