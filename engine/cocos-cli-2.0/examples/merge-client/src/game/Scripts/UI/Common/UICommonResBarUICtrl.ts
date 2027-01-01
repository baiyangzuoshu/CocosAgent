import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { Items } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import MainAsset from '../../Main/MainAsset';
import {
    type CommonRewardFlyResourceFinishedData,
    type CommonRewardFlyResourceFirstArrivedData,
} from '../../Config/types';
import UICommonResItemUICtrl from './UICommonResItemUICtrl';

export interface UICommonResBarData {
    itemIds?: number[];
    interactive?: boolean;
}

type UICommonResBarItem = {
    itemId: number;
    node: cc.Node;
    ctrl: UICommonResItemUICtrl;
};

interface SetItemValueOptions {
    rolling?: boolean;
    duration?: number;
}

/**
 * 通用资源条组控制器。
 *
 * 负责创建、排列和查找资源项；单个资源项的图标、数量及表现由 UICommonResItemUICtrl 管理。
 */
export default class UICommonResBarUICtrl extends UIComponent {
    private static readonly DefaultItemIds = [Items.Power, Items.Coin, Items.Gem];

    private itemsRoot?: cc.Node;
    private mainAsset?: MainAsset;
    private readonly items: UICommonResBarItem[] = [];
    private pendingItemIds: number[] = [];
    private pendingInteractive = true;
    private buildVersion = 0;
    private initPromise?: Promise<void>;
    private readonly initializationWaiters: Array<() => void> = [];

    private _viewReady = false;
    private _dataReady = false;
    private _initUI = false;

    public static getOrAdd(node: cc.Node): UICommonResBarUICtrl {
        return node.getComponent(UICommonResBarUICtrl) || node.addComponent(UICommonResBarUICtrl);
    }

    onLoad(): void {
        super.onLoad();

        this.itemsRoot = this.getChildByUrl('root');
        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.addUIEventListener(
            UIEventName.UICommonRewardFly_resourceFirstArrived,
            this.onRewardFlyResourceFirstArrived,
            this,
        );
        this.addUIEventListener(UIEventName.UICommonRewardFly_resourceFinished, this.onRewardFlyResourceFinished, this);

        this._viewReady = !!this.itemsRoot && cc.isValid(this.itemsRoot) && !!this.mainAsset;
        void this.refreshUI();
    }

    public async initData(data: UICommonResBarData = {}): Promise<void> {
        const itemIds = this.normalizeItemIds(data.itemIds);
        if (this._initUI && !this.initPromise && !this.hasSameItems(itemIds)) {
            this._initUI = false;
        }
        this.pendingItemIds = itemIds;
        this.setInteractive(data.interactive !== false);
        this._dataReady = true;
        if (!this._viewReady) {
            await new Promise<void>(resolve => this.initializationWaiters.push(resolve));
            return;
        }
        await this.refreshUI();
    }

    private async refreshUI(): Promise<void> {
        if (!this._viewReady || !this._dataReady) {
            return;
        }

        if (!this._initUI) {
            this.initPromise = this.initUI();
        }
        if (this.initPromise) {
            await this.initPromise;
            this.initPromise = undefined;
        }
    }

    private async initUI(): Promise<void> {
        this._initUI = true;
        const version = ++this.buildVersion;
        const itemPrefab = await this.mainAsset?.getPrefab(UIName.UICommonResItem);
        if (version !== this.buildVersion) {
            return;
        }
        if (!itemPrefab || !this.itemsRoot || !cc.isValid(this.itemsRoot)) {
            this._initUI = false;
            this.resolveInitializationWaiters();
            return;
        }

        if (this.hasSameItems(this.pendingItemIds)) {
            for (let i = 0; i < this.items.length; i++) {
                this.items[i].ctrl.setItemId(this.pendingItemIds[i]);
                this.items[i].ctrl.setInteractive(this.pendingInteractive);
            }
            this.resolveInitializationWaiters();
            return;
        }

        this.rebuildItems(this.pendingItemIds, itemPrefab);
        this.resolveInitializationWaiters();
    }

    protected onDestroy(): void {
        this.buildVersion++;
        this._viewReady = false;
        this._dataReady = false;
        this._initUI = false;
        this.initPromise = undefined;
        this.items.length = 0;
        this.resolveInitializationWaiters();
        super.onDestroy();
    }

    public getItemCtrl(itemId: number): UICommonResItemUICtrl | undefined {
        return this.findItem(itemId)?.ctrl;
    }

    public getItemNode(itemId: number): cc.Node | undefined {
        return this.findItem(itemId)?.node;
    }

    public containsNode(node: cc.Node): boolean {
        if (!node || !cc.isValid(node)) {
            return false;
        }

        return !!this.findItemByNode(node);
    }

    public rollItemToLatestValue(itemId: number, duration?: number): boolean {
        return this.findItem(itemId)?.ctrl.rollToLatestValue(duration) || false;
    }

    public rollItemToValue(itemId: number, value: number, duration?: number): Promise<void> {
        const ctrl = this.findItem(itemId)?.ctrl;
        return ctrl ? ctrl.rollToValue(value, duration) : Promise.resolve();
    }

    public rollItemToLatestValueAsync(itemId: number, duration?: number): Promise<void> {
        const ctrl = this.findItem(itemId)?.ctrl;
        return ctrl ? ctrl.rollToLatestValueAsync(duration) : Promise.resolve();
    }

    public setItemValue(itemId: number, value: number, options?: SetItemValueOptions): boolean {
        const { rolling = false, duration } = options || {};
        return this.findItem(itemId)?.ctrl.setValue(value, rolling, duration) || false;
    }

    public rollAllToLatestValues(duration?: number): boolean {
        let started = false;
        for (const item of this.items) {
            if (item.ctrl.rollToLatestValue(duration)) {
                started = true;
            }
        }
        return started;
    }

    public setItemRecovering(itemId: number, recovering: boolean, remaining?: number): void {
        const ctrl = this.findItem(itemId)?.ctrl;
        if (!ctrl) {
            return;
        }

        ctrl.setRecovering(recovering);
        if (remaining !== undefined) {
            ctrl.setRemaining(remaining);
        }
    }

    public setItemRemaining(itemId: number, remaining: number): void {
        this.findItem(itemId)?.ctrl.setRemaining(remaining);
    }

    public setItemAddVisible(itemId: number, visible: boolean): void {
        this.findItem(itemId)?.ctrl.setAddVisible(visible);
    }

    public setInteractive(interactive: boolean): void {
        this.pendingInteractive = interactive;
        for (const item of this.items) {
            item.ctrl.setInteractive(interactive);
        }
    }

    private rebuildItems(itemIds: number[], itemPrefab: cc.Prefab): void {
        this.clearItems();
        if (!this.itemsRoot || !cc.isValid(this.itemsRoot)) {
            return;
        }

        for (const itemId of itemIds) {
            const node = cc.instantiate(itemPrefab);
            node.name = itemId.toString();
            node.parent = this.itemsRoot;

            const ctrl = UICommonResItemUICtrl.getOrAdd(node);
            ctrl.initData({ itemId });
            ctrl.setInteractive(this.pendingInteractive);
            this.items.push({ itemId, node, ctrl });
        }

        const layout = this.itemsRoot.getComponent(cc.Layout);
        if (layout) {
            layout.updateLayout();
        }
        if (this.items.length === 0) {
            this.itemsRoot.setContentSize(0, 0);
        }
        this.node.setContentSize(Math.max(0, this.itemsRoot.width), Math.max(0, this.itemsRoot.height));
    }

    private clearItems(): void {
        for (const item of this.items) {
            if (item.node && cc.isValid(item.node)) {
                item.node.removeFromParent(false);
                item.node.destroy();
            }
        }
        this.items.length = 0;
    }

    private findItem(itemId: number): UICommonResBarItem | undefined {
        const normalizedId = this.normalizeItemId(itemId);
        return this.items.find(item => item.itemId === normalizedId);
    }

    private findItemByNode(node?: cc.Node): UICommonResBarItem | undefined {
        if (!node || !cc.isValid(node)) {
            return undefined;
        }
        return this.items.find(item => item.node === node || node.isChildOf(item.node));
    }

    private hasSameItems(itemIds: number[]): boolean {
        if (this.items.length !== itemIds.length) {
            return false;
        }

        for (let i = 0; i < itemIds.length; i++) {
            if (this.items[i].itemId !== itemIds[i]) {
                return false;
            }
        }
        return true;
    }

    private normalizeItemIds(itemIds?: number[]): number[] {
        const source = itemIds === undefined ? UICommonResBarUICtrl.DefaultItemIds : itemIds;
        const result: number[] = [];
        for (const itemId of source) {
            const normalizedId = this.normalizeItemId(itemId);
            if (normalizedId > 0 && result.indexOf(normalizedId) < 0) {
                result.push(normalizedId);
            }
        }
        return result;
    }

    private normalizeItemId(itemId: number): number {
        const value = Number(itemId);
        return isFinite(value) ? Math.floor(value) : 0;
    }

    private onRewardFlyResourceFirstArrived(data: CommonRewardFlyResourceFirstArrivedData): void {
        if (!data) {
            return;
        }

        const item = this.findItem(data.itemId);
        if (item) {
            void item.ctrl.rollToLatestValueAsync(data.duration);
        }

        const destItem = this.findItemByNode(data.destNode);
        if (destItem && destItem.itemId === data.itemId) {
            destItem.ctrl.startArrivalScaleFeedback();
        }
    }

    private onRewardFlyResourceFinished(data: CommonRewardFlyResourceFinishedData): void {
        const item = data ? this.findItemByNode(data.destNode) : null;
        if (item && item.itemId === data.itemId) {
            item.ctrl.stopArrivalScaleFeedback();
        }
    }

    private resolveInitializationWaiters(): void {
        const waiters = this.initializationWaiters.splice(0, this.initializationWaiters.length);
        for (const resolve of waiters) {
            resolve();
        }
    }
}
