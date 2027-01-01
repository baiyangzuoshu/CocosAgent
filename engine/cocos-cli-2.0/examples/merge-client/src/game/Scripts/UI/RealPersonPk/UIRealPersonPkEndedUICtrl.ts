import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import TableView from '../../../FrameWork/ui/TableView';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type RealPersonPkDataModel from '../../DataModel/RealPersonPkDataModel';
import DataManager from '../../Manager/DataManager';
import { type TableViewItem } from '../../Config/types';
import UIUtil from '../Util/UIUtil';

export default class UIRealPersonPkEndedUICtrl extends UIComponent {
    private activityDataModel = DataManager.getInstance().getModel<ActivityDataModel>(
        ModelName.ActivityData,
    ) as ActivityDataModel;
    private model = DataManager.getInstance().getModel<RealPersonPkDataModel>(
        ModelName.RealPersonPkData,
    ) as RealPersonPkDataModel;
    private readonly rowCount = 4;
    private tableView!: TableView;
    private itemTemplate!: cc.Node;
    private rankFrames: Array<cc.SpriteFrame | null> = [];
    private titleLabel!: cc.Label;
    private callBack: string = '';
    private isClosing = false;

    onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);

        this.titleLabel = this.getChildByUrl('root/textNode/title').getComponent(cc.Label) as cc.Label;

        this.AddButtonListener('root/closeBtn', this.onClickClose, this);
        this.AddButtonListener('root/startBtn', this.onClickStart, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.cacheRankFrames();
        this.updateUI();
        this.playEnterAction();
    }

    public initData(data?: { callBack?: string }): void {
        this.callBack = data?.callBack ?? '';
    }

    private updateUI(): void {
        this.refreshCells();
        this.updateTitle();
    }

    private updateTitle(): void {
        if (!this.titleLabel || !cc.isValid(this.titleLabel)) {
            return;
        }

        const activityData = this.activityDataModel.getActivityData(ActivityType.RealPersonPk);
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

    private cacheRankFrames(): void {
        const textureRoot = this.getChildByUrl('root/texture');
        this.rankFrames.length = 0;
        for (let index = 0; index <= 3; index++) {
            const sprite = textureRoot?.getChildByName(`sdjs_icon_hz0${index}`)?.getComponent(cc.Sprite);
            this.rankFrames[index] = sprite?.spriteFrame || null;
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

        this.tableView = this.tableView || scrollNode.getComponent(TableView) || scrollNode.addComponent(TableView);
        const tableViewItem: TableViewItem = {
            scrollView,
            itemPrefab: this.itemTemplate,
            itemHeight: this.itemTemplate.height,
            spacingY: 0,
            diffY: 0,
        };

        const ranks = this.model.getHistoricalRoundRanks();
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

            // 更新历史排名图片
            const box = slot.getChildByName('box');
            if (box) {
                const boxImage = box.getComponent(cc.Sprite);
                if (boxImage) {
                    const index = rank > 0 && rank < 4 ? rank : 0;
                    const frame = this.rankFrames[index];
                    if (frame && cc.isValid(frame)) {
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
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIRealPersonPkEnded)) {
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
            UIManager.Instance.DestroyUIView(UIName.UIRealPersonPkEnded);
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
        });
    }
}
