import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import TableView from '../../../FrameWork/ui/TableView';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ArtPath } from '../../Config/ArtPath';
import { ServiceName, Items, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type SeasonDataModel from '../../DataModel/SeasonDataModel';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { SeasonTask } from '../../Config/types';
import SeasonActionHelp from './SeasonActionHelp';
import UISeasonMainUICtrl from './UISeasonMainUICtrl';
import { PlistConfig } from '../../Config/PlistConfig';

export default class UISeasonTaskUICtrl extends UIPop {
    seasonModel = DataManager.getInstance().getModel(ModelName.SeasonData) as SeasonDataModel;
    private cloneItem!: cc.Node;
    private myScrollView!: cc.ScrollView;
    private itemArr: SeasonTask[] = [];
    private curPoint = 0;
    private vipPointBonusPlayed = false;
    private pointFlyPlayed = false;
    private pointFlyStarted = false;
    private taskCloseInputBlockedUntil = 0;
    private closeInputBlockedUntil = 0;
    private scheduledPointFly?: () => void;
    private fxReady: Promise<void> = Promise.resolve();
    private actionHelp!: SeasonActionHelp;
    protected onDestroy(): void {
        if (this.cloneItem && cc.isValid(this.cloneItem)) this.cloneItem.destroy();
        super.onDestroy();
    }

    onLoad() {
        super.onLoad();
        this.seasonModel.refreshIfDirty();
        this.actionHelp = this.getComponent(SeasonActionHelp) || this.addComponent(SeasonActionHelp);

        this.init(UIName.UISeasonTask);
        this.closeInputBlockedUntil = Date.now() + 400;
        this.taskCloseInputBlockedUntil = Date.now() + 400;

        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/useBtn', this.rewardBtnEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.myScrollView = this.getChildByUrl('bg/New ScrollView').getComponent(cc.ScrollView);
        const itemTemplate = this.getChildByUrl('bg/task');
        this.cloneItem = cc.instantiate(itemTemplate);
        this.cloneItem.active = true; // 隐藏模板
        itemTemplate.active = false;
        this.myScrollView.content.removeAllChildren();
        this.initUI();
        this.fxReady = this.initFx();
        this.addUIEventListener(UIEventName.UISeasonTask_RewardClaimed, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UISeasonVip_SeasonInfoUpdated, this.initUI, this);

        this.getChildByUrl('task/event').on('click', this.onTaskPointClick, this);
    }

    async rewardBtnEvent() {
        await this.fxReady;
        if (!cc.isValid(this.node)) return;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.seasonModel.netSeasonpasstaskreward();
    }

    private async initFx(): Promise<void> {
        await this.registerPrefabs([ArtPath['FX_huiminxingdong2'].path, ArtPath['FX_hecheng2'].path]);
        if (!cc.isValid(this.node)) return;
        const target = this.getChildByUrl('task/guang');
        const prefab = this.getPrefab(ArtPath['FX_huiminxingdong2'].path);
        if (!target || !prefab) return;
        this.actionHelp.playPersistentFx({
            target,
            prefab,
            clip: ArtPath['FX_huiminxingdong2'].clip,
        });
    }

    private playFlyJfToMain(): void {
        const sourceNode = this.getChildByUrl('task/txz_icon_jf_l');
        const copyNode = sourceNode && cc.isValid(sourceNode) ? this.createSeasonPointFlyCopyNode(sourceNode) : null;
        const mainView = UIManager.Instance.GetUIView(UIName.UISeasonMain);
        const destNode = mainView?.getComponent(UISeasonMainUICtrl)?.preparePointFly(this.curPoint) ?? null;
        const queueHost = UIManager.Instance.uiRoot;
        this.actionHelp.playFlyJfToMain({
            sourceNode,
            destNode,
            queueHost,
            point: this.seasonModel.getPoint(),
            previousPoint: this.curPoint,
            copyNode,
            beforeStart: () => this.closeSelf(UIEventName.UISeasonTask_Closed),
        });
    }

    private createSeasonPointFlyCopyNode(sourceNode: cc.Node): cc.Node | null {
        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            `${Items.SeasonPoint}`,
            PlistConfig.synitem1.name,
        );
        if (!spriteFrame) return null;

        const copyNode = cc.instantiate(sourceNode);
        const sprite = copyNode.getComponent(cc.Sprite);
        if (!sprite) {
            copyNode.destroy();
            return null;
        }

        sprite.spriteFrame = spriteFrame;
        return copyNode;
    }

    private playTaskPointFlyAfterShow(): void {
        if (this.pointFlyPlayed || this.pointFlyStarted) return;

        const taskNode = this.getChildByUrl('task');
        if (!taskNode || !cc.isValid(taskNode)) {
            this.startTaskPointFly();
            return;
        }

        this.pointFlyPlayed = true;
        if (cc.isValid(this.node, true) && this.node.activeInHierarchy) {
            SoundManager.Instance.PlaySound(SoundID.shouqian);
        }
        this.playEnterAction(() => {
            if (this.pointFlyStarted) return;
            const pointFlyCallback = () => {
                this.scheduledPointFly = undefined;
                this.startTaskPointFly();
            };
            this.scheduledPointFly = pointFlyCallback;
            this.scheduleOnce(pointFlyCallback, 1);
        }, taskNode);
    }

    private onTaskPointClick(): void {
        if (this.pointFlyStarted) return;
        if (this.seasonModel.getPoint() <= this.curPoint) {
            if (Date.now() < this.taskCloseInputBlockedUntil) return;
            this.OnKeyCodeBackPop();
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.startTaskPointFly();
    }

    private startTaskPointFly(): void {
        if (this.pointFlyStarted) return;

        this.pointFlyPlayed = true;
        this.pointFlyStarted = true;
        if (this.scheduledPointFly) {
            this.unschedule(this.scheduledPointFly);
            this.scheduledPointFly = undefined;
        }
        this.playFlyJfToMain();
    }

    refreshUI() {
        const taskNode = this.getChildByUrl('task');
        const vipIcon = this.getChildByUrl('task/txz_icon_1');
        const pointNode = this.getChildByUrl('task/point');
        const point = this.seasonModel.getPoint() - this.curPoint;
        this.getChildByUrl('bg').active = false;
        taskNode.active = true;
        vipIcon.active = this.seasonModel.getVip() > 1;
        if (vipIcon.active && point > 0) {
            if (!this.vipPointBonusPlayed) {
                this.vipPointBonusPlayed = true;
                const startPoint = Math.round(point / 1.5);
                pointNode.getComponent(cc.Label).string = `${startPoint}`;
                this.actionHelp.playVipPointBonus({
                    vipIcon,
                    pointNode,
                    pointIcon: this.getChildByUrl('task/txz_icon_jf_l'),
                    eventButton: this.getChildByUrl('task/event').getComponent(cc.Button),
                    startPoint,
                    point,
                    fxPrefab: this.getPrefab(ArtPath['FX_hecheng2'].path),
                    onComplete: () => this.playTaskPointFlyAfterShow(),
                });
            }
            return;
        }
        pointNode.getComponent(cc.Label).string = `${point}`;
        if (point > 0) {
            this.playTaskPointFlyAfterShow();
        }
    }

    protected initUI(): void {
        this.curPoint = this.seasonModel.getPoint();
        this.itemArr = this.seasonModel.getTaskRewards();
        const tableView = this.myScrollView.node.getComponent(TableView);
        if (tableView) {
            tableView.refreshVisibleItems();
            return;
        }
        this.myScrollView.content.removeAllChildren();
        // 初始�?TableView
        const newTableView = this.myScrollView.node.addComponent(TableView);
        // 定义数据绑定回调
        const bindCallback = this.bindRankItem.bind(this);
        // 定义点击事件回调
        const clickCallback = this.onTableViewItemClick.bind(this);

        // 注入依赖
        newTableView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.cloneItem,
                itemHeight: this.cloneItem.height,
                spacingY: 0,
                diffY: 0,
            },
            this.itemArr,
            {
                bindCallback,
                clickCallback,
            },
        );

        const batchItems =
            this.myScrollView.content.getComponent(BatchItems2x) ||
            this.myScrollView.content.addComponent(BatchItems2x);
        batchItems.itemDepth = 2;
        batchItems.viewportCulling = false;
        batchItems.refresh();
    }
    /**
     * 处理 TableView 的列表项点击事件
     * @param itemId 数据索引
     * @param node 列表项节�?
     */
    private onTableViewItemClick(_itemId: number, _node: cc.Node) {}
    refreshTask(node: cc.Node, d: SeasonTask) {
        node.active = true;
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonTaskById(d.task_id);
        if (!json) {
            console.error('json not found ', d.task_id);
            return;
        }

        node.getChildByName('name').getComponent(cc.Label).string = json.name.replace(
            '{}',
            String(d.show_need || json.need),
        );

        const sf1 = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
            `${d.show_reward[0].id}`,
        );
        if (sf1) {
            node.getChildByName('free').getChildByName('ing').getChildByName('sp').getComponent(cc.Sprite).spriteFrame =
                sf1;
        }
        node
            .getChildByName('free')
            .getChildByName('ing')
            .getChildByName('num')
            .getComponent(cc.Label).string = `${d.show_reward[0].num}`;

        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            json.res,
            PlistConfig.mrrw.name,
        );
        if (spriteFrame) {
            node.getChildByName('txz_19').getChildByName('sp').getComponent(cc.Sprite).spriteFrame = spriteFrame;
        }
    }
    /**
     * 业务逻辑：绑定排行榜项的数据
     * @param node 列表项节�?
     * @param data 数据对象
     */
    private bindRankItem(node: cc.Node, res: unknown) {
        const d = res as SeasonTask;
        this.refreshTask(node, d);
    }

    OnKeyCodeBackPop() {
        if (Date.now() < this.closeInputBlockedUntil) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf(UIEventName.UISeasonTask_Closed);
    }
}
