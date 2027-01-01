import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import TableView from '../../../FrameWork/ui/TableView';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import { type CardCollectExchangeInfo, type TableViewItem } from '../../Config/types';
import UICardItemNodeUICtrl from './UICardItemNodeUICtrl';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import MainAsset from '../../Main/MainAsset';
import UIUtil, { type HiddenUIViewHandle } from '../Util/UIUtil';

class CardCollectExchangeRowState extends cc.Component {
    private bindVersion = 0;

    public beginBind(): number {
        this.bindVersion++;
        return this.bindVersion;
    }

    public isCurrent(version: number): boolean {
        return this.bindVersion === version;
    }
}

type LoadAndBindCardRowOptions = {
    cell: cc.Node;
    row: CardCollectExchangeInfo[];
    documents: string[];
    rowState: CardCollectExchangeRowState;
    bindVersion: number;
};

export default class UICardCollectExchangeUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;
    private readonly rowCount = 3;
    private readonly rowSpacingY = 10;
    private tableView!: TableView;
    private itemTemplate!: cc.Node;
    private id: number = 0;
    private data: CardCollectExchangeInfo[] = [];
    private isClosing = false;
    private hiddenCardCollectShopView?: HiddenUIViewHandle;

    private cardNum!: cc.Node;
    private starNum!: cc.Node;

    private mainAsset!: MainAsset;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);
        this.mainAsset = this.node.addComponent(MainAsset);
        this.node.active = false;

        this.cardNum = this.getChildByUrl('root/starNode/cardNum');
        this.starNum = this.getChildByUrl('root/starNode/starNum');

        this.AddButtonListener('root/exchangeBtn', this.onClickExchangeBtn, this);
        this.AddButtonListener('root/closeBtn', this.onClickCloseBtn, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.addUIEventListener(
            UIEventName.UICardCollect_getCardCollectionStationSuccess,
            this.onGetCardCollectionStationSuccess,
            this,
        );
    }

    private onGetCardCollectionStationSuccess(): void {
        this.closeUI();
    }

    async initData(data: { id: number; exchangeData: CardCollectExchangeInfo[] }) {
        this.id = data.id;
        this.data = data.exchangeData;
        const rows = this.splitRows(this.data);
        const initialVisibleRowCount = this.getInitialVisibleRowCount(rows.length);
        const initialDocuments = this.getCardSpriteAtlasDocuments(rows.slice(0, initialVisibleRowCount));
        await Promise.all([
            ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasesByDocuments(
                initialDocuments,
            ),
            this.initItemTemplate(),
        ]);
        if (!cc.isValid(this.node)) {
            return;
        }

        this.updateUI(rows);
        this.hideCardCollectShopView();
        this.node.active = true;
        this.playEnterAction();
        void this.preloadRemainingCardSpriteAtlases(rows, initialVisibleRowCount);
    }

    private getCardSpriteAtlasDocuments(rows: CardCollectExchangeInfo[][]): string[] {
        const documents = new Set<string>();
        for (const row of rows) {
            for (const item of row) {
                const document = this.model.getCardRuntimeConfig(item.cardId)?.document?.trim();
                if (document) {
                    documents.add(document);
                }
            }
        }

        return Array.from(documents);
    }

    private getInitialVisibleRowCount(totalRowCount: number): number {
        const scrollNode = this.getChildByUrl('root/ScrollView');
        const scrollView = scrollNode ? scrollNode.getComponent(cc.ScrollView) : null;
        const itemTemplate = scrollView?.content?.getChildByName('item');
        const viewportNode = scrollView?.content?.parent;
        const rowHeight = (itemTemplate?.height || 0) + this.rowSpacingY;
        if (!viewportNode || rowHeight <= 0) {
            return Math.min(totalRowCount, 1);
        }

        return Math.min(totalRowCount, Math.max(1, Math.ceil(viewportNode.height / rowHeight)));
    }

    private async preloadRemainingCardSpriteAtlases(
        rows: CardCollectExchangeInfo[][],
        startRowIndex: number,
    ): Promise<void> {
        const documents = this.getCardSpriteAtlasDocuments(rows.slice(startRowIndex));
        const spriteAtlasService = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        for (const document of documents) {
            if (!cc.isValid(this.node) || this.isClosing) {
                return;
            }
            await spriteAtlasService.loadSpriteAtlasByDocument(document);
        }
    }

    private updateUI(rows: CardCollectExchangeInfo[][]) {
        this.refreshCells(rows);
        this.updateDesc();
    }

    private updateDesc() {
        const cardNum = this.data.reduce((acc, item) => acc + item.exchangeNum, 0);
        UIUtil.setLabelString(this.cardNum, cardNum.toString());
        const starNum = this.data.reduce((acc, item) => acc + item.star * item.exchangeNum, 0);
        UIUtil.setLabelString(this.starNum, starNum.toString());
    }

    private async initItemTemplate() {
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

        const prefab = await this.mainAsset.getPrefab(UIName.UICardItemNode);
        if (!prefab || !cc.isValid(this.node) || !this.itemTemplate || !cc.isValid(this.itemTemplate)) {
            return;
        }

        for (let i = 0; i < this.rowCount; i++) {
            const item = cc.instantiate(prefab);
            if (item) {
                item.active = true;
                item.scale = 0.46;
                this.itemTemplate.addChild(item);
            }
        }
    }

    private refreshCells(rows: CardCollectExchangeInfo[][]) {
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
            viewportCulling: true,
            bufferRows: 1,
        };
        this.tableView.initialize(tableViewItem, rows, {
            bindCallback: this.bindCardRow.bind(this),
            clickCallback: () => {},
        });

        const batchItems =
            scrollView.content.getComponent(BatchItems2x) || scrollView.content.addComponent(BatchItems2x);
        batchItems.itemDepth = 2;
        batchItems.viewportCulling = false;
        batchItems.refresh();
    }

    private clearContentItems(content: cc.Node, template: cc.Node): void {
        for (const child of content.children.slice()) {
            if (child === template) continue;
            child.destroy();
        }
    }

    private splitRows(data: CardCollectExchangeInfo[]): CardCollectExchangeInfo[][] {
        const rows: CardCollectExchangeInfo[][] = [];
        for (let i = 0; i < data.length; i += this.rowCount) {
            rows.push(data.slice(i, i + this.rowCount));
        }
        return rows;
    }

    private bindCardRow(cell: cc.Node, rowData: unknown): void {
        const row = Array.isArray(rowData) ? (rowData as CardCollectExchangeInfo[]) : [];
        const rowState =
            cell.getComponent(CardCollectExchangeRowState) || cell.addComponent(CardCollectExchangeRowState);
        const bindVersion = rowState.beginBind();
        const documents = this.getCardSpriteAtlasDocuments([row]);
        cell.active = true;

        if (this.areSpriteAtlasesLoaded(documents)) {
            this.applyCardRow(cell, row);
            return;
        }

        this.hideCardRowSlots(cell);
        void this.loadAndBindCardRow({ cell, row, documents, rowState, bindVersion });
    }

    private areSpriteAtlasesLoaded(documents: string[]): boolean {
        const spriteAtlasService = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        return documents.every(document => {
            const atlas = spriteAtlasService.getSpriteAtlas(document);
            return !!atlas && cc.isValid(atlas);
        });
    }

    private async loadAndBindCardRow(data: LoadAndBindCardRowOptions): Promise<void> {
        const { cell, row, documents, rowState, bindVersion } = data;
        await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasesByDocuments(documents);
        if (
            !cc.isValid(this.node) ||
            this.isClosing ||
            !cc.isValid(cell) ||
            !cc.isValid(rowState) ||
            !rowState.isCurrent(bindVersion)
        ) {
            return;
        }

        this.applyCardRow(cell, row);
    }

    private hideCardRowSlots(cell: cc.Node): void {
        for (let i = 0; i < this.rowCount; i++) {
            const slot = cell.children[i];
            if (slot) {
                slot.active = false;
            }
        }
    }

    private applyCardRow(cell: cc.Node, row: CardCollectExchangeInfo[]): void {
        for (let i = 0; i < this.rowCount; i++) {
            const slot = cell.children[i];
            if (!slot) continue;

            const item = row[i];
            slot.active = item !== undefined;
            if (!slot.active) continue;

            const ctrl = slot.getComponent(UICardItemNodeUICtrl) || slot.addComponent(UICardItemNodeUICtrl);
            if (ctrl) {
                ctrl.initData({ id: item.cardId, num: item.exchangeNum });
            }
        }
    }

    private onClickExchangeBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);

        const card = this.data.map(item => `${item.cardId}:${item.exchangeNum}`).join(',');

        this.model.netCardCollectionStation(this.id, card);
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UICardCollectExchange)) {
            return;
        }
        this.onClickCloseBtn();
    }

    private onClickCloseBtn(_btn?: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private closeUI(): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.restoreCardCollectShopView();
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UICardCollectExchange);
        });
    }

    private hideCardCollectShopView(): void {
        if (this.isClosing || this.hiddenCardCollectShopView) {
            return;
        }

        this.hiddenCardCollectShopView = UIUtil.HideUIView(UIName.UICardCollectShop);
    }

    private restoreCardCollectShopView(): void {
        const hiddenCardCollectShopView = this.hiddenCardCollectShopView;
        this.hiddenCardCollectShopView = undefined;
        UIUtil.RestoreUIView(hiddenCardCollectShopView);
    }

    protected onDestroy(): void {
        this.restoreCardCollectShopView();
        if (this.tableView) {
            this.tableView.destroyEvent();
        }
        super.onDestroy();
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }
}
