import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import TableView from '../../../FrameWork/ui/TableView';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type CoinRaceDataModel from '../../DataModel/CoinRaceDataModel';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import { type TableViewItem } from '../../Config/types';
import UIUtil from '../Util/UIUtil';
import { PlistConfig } from '../../Config/PlistConfig';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';

export default class UICoinRaceEndedUICtrl extends UIComponent {
    private activityDataModel = DataManager.getInstance().getModel<ActivityDataModel>(
        ModelName.ActivityData,
    ) as ActivityDataModel;
    private model = DataManager.getInstance().getModel<CoinRaceDataModel>(ModelName.CoinRaceData) as CoinRaceDataModel;
    private readonly rowCount = 6;
    private tableView!: TableView;
    private itemTemplate!: cc.Node;
    private titleLabel!: cc.Label;
    private callBack: string = '';
    private historicalRanks?: number[];
    private isClosing = false;
    private isAtlasReady = false;
    private isDataReady = false;
    private isPresented = false;

    async onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.titleLabel = this.getChildByUrl('root/textNode/title').getComponent(cc.Label) as cc.Label;
        this.AddButtonListener('root/closeBtn', this.onClickClose, this);
        this.AddButtonListener('root/startBtn', this.onClickStart, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.node.active = false;

        const atlas = await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasByDocument(
            PlistConfig.activityIcons.name,
        );
        if (!atlas || !cc.isValid(this, true) || !cc.isValid(this.node, true)) {
            return;
        }

        this.isAtlasReady = true;
        this.tryPresent();
    }

    public initData(data?: { callBack?: string; historicalRanks?: number[] }): void {
        this.callBack = data?.callBack ?? '';
        this.historicalRanks = data?.historicalRanks?.slice();
        this.isDataReady = true;
        this.tryPresent();
    }

    private tryPresent(): void {
        if (!this.isAtlasReady || !this.isDataReady || !cc.isValid(this, true) || !cc.isValid(this.node, true)) {
            return;
        }

        this.updateUI();
        if (this.isPresented) {
            return;
        }

        this.isPresented = true;
        this.node.active = true;
        this.playEnterAction();
    }

    private updateUI(): void {
        this.refreshCells();
        this.updateTitle();
    }

    private updateTitle(): void {
        if (!this.titleLabel || !cc.isValid(this.titleLabel)) {
            return;
        }

        const activityData = this.activityDataModel.getActivityData(ActivityType.CoinRace);
        if (!activityData) {
            return;
        }

        this.titleLabel.string = activityData.name;
    }

    private splitRows(data: number[]): number[][] {
        const rows: number[][] = [];
        for (let i = 0; i < data.length; i += this.rowCount) {
            rows.push(data.slice(i, i + this.rowCount));
        }
        return rows;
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
            spacingY: 0,
            diffY: 0,
        };

        const ranks = this.historicalRanks ?? this.model.getHistoricalRoundRanks();
        const rows = this.splitRows(ranks);
        this.tableView.initialize(tableViewItem, rows, {
            bindCallback: this.bindBoxRow.bind(this),
            clickCallback: () => {},
        });
    }

    private bindBoxRow(cell: cc.Node, rowData: unknown): void {
        const row = Array.isArray(rowData) ? (rowData as number[]) : [];
        cell.active = true;

        for (let i = 0; i < this.rowCount; i++) {
            const slot = cell.getChildByName(`${i + 1}`);
            if (!slot) continue;

            const rank = row[i];
            slot.active = rank !== undefined;
            if (!slot.active) continue;

            // 更新宝箱图片
            const box = slot.getChildByName('box');
            if (box) {
                const boxImage = box.getComponent(cc.Sprite);
                if (boxImage) {
                    const index = rank > 0 && rank < 4 ? rank : 0;
                    const imgName = `common_icon_box_fs0${index}`;
                    const frame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                        imgName,
                        PlistConfig.activityIcons.name,
                    );
                    if (frame) {
                        boxImage.spriteFrame = frame;
                    }
                }
            }
        }
    }

    private clearContentItems(content: cc.Node, template: cc.Node): void {
        for (const child of content.children.slice()) {
            if (child === template) continue;
            child.destroy();
        }
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UICoinRaceEnded)) {
            return;
        }
        this.onClickClose();
    }

    private onClickClose(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private onClickStart(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private closeUI(): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UICoinRaceEnded);
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
        });
    }
}
