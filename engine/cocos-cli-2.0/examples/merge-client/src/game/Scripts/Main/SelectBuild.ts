import { UIComponent } from '../../FrameWork/ui/UIComponent';
import TableView from '../../FrameWork/ui/TableView';
import { ServiceName, MainTaskType, ModelName, SoundID } from '../Config/Constant';
import { UIEventName } from '../Config/UIEventName';
import type MapDataModel from '../DataModel/MapDataModel';
import type TaskDataModel from '../DataModel/TaskDataModel';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import DataManager from '../Manager/DataManager';
import type { TableViewItem } from '../Config/types';
import type { TBBuilding, TBLineTask } from '../Config/JsonTypes';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import MainBuildAccess from './MainBuildAccess';
import { SoundManager } from '../../FrameWork/manager/SoundManager';

export default class SelectBuild extends UIComponent {
    private readonly tabButtons = [
        { tab: 1, button: 'btn1', scrollView: 'New ScrollView1' },
        { tab: 2, button: 'btn2', scrollView: 'New ScrollView2' },
        { tab: 3, button: 'btn3', scrollView: 'New ScrollView3' },
    ];
    private readonly rowCount = 4;
    private readonly activeTaskState = 1;

    buildInfo!: cc.Node;
    private tableView: TableView | null = null;
    private selectedTab = 1;
    private selectedBuild: TBBuilding | null = null;
    private guideBuildId: number | null = null;
    private guideBuildIds: number[] | null = null;
    private guideSelectionLocked = false;
    private buttonHandlers: Array<{ node: cc.Node; handler: () => void }> = [];
    private slotBuilds = new Map<cc.Node, TBBuilding>();

    onLoad() {
        super.onLoad();
    }

    initData(p: cc.Node) {
        this.buildInfo = p;
        this.bindTabButtons();
        this.refreshBuildList(this.selectedTab);
    }

    public refreshCurrentBuildList(): void {
        if (!this.buildInfo) {
            return;
        }

        this.refreshBuildList(this.getPreferredRefreshTab(this.selectedTab));
    }

    private bindTabButtons(): void {
        this.clearTabButtonHandlers();

        for (const item of this.tabButtons) {
            const buttonNode = this.buildInfo.getChildByName(item.button);
            if (!buttonNode) {
                continue;
            }

            const handler = () => {
                if (this.guideBuildIds !== null) {
                    return;
                }
                SoundManager.Instance.PlaySound(SoundID.point);
                this.refreshBuildList(item.tab);
            };
            buttonNode.on('click', handler, this);
            this.buttonHandlers.push({ node: buttonNode, handler });
        }

        this.refreshTabButtonState();
    }

    private clearTabButtonHandlers(): void {
        for (const item of this.buttonHandlers) {
            item.node.off('click', item.handler, this);
        }
        this.buttonHandlers.length = 0;
    }

    private refreshBuildList(tab: number): void {
        this.selectedTab = tab;
        if (this.selectedBuild) {
            this.emitUI(UIEventName.Map_SelectBuild, null);
        }
        this.selectedBuild = null;
        this.refreshTabButtonState();

        const tabItem = this.tabButtons.find(item => item.tab === tab);
        const scrollNode = tabItem ? this.buildInfo.getChildByName(tabItem.scrollView) : null;
        const scrollView = scrollNode ? scrollNode.getComponent(cc.ScrollView) : null;
        if (!scrollNode || !scrollView || !scrollView.content) {
            return;
        }

        const itemTemplate = scrollView.content.getChildByName('item');
        if (!itemTemplate) {
            return;
        }

        for (const item of this.tabButtons) {
            const buttonNode = this.buildInfo.getChildByName(item.button);
            if (!buttonNode) {
                continue;
            }

            if (tab === item.tab) {
                buttonNode.zIndex = 99;
            } else {
                buttonNode.zIndex = 1;
            }
        }

        itemTemplate.active = false;
        this.resetTableView(scrollNode);
        this.clearContentItems(scrollView.content, itemTemplate);

        this.tableView = scrollNode.addComponent(TableView);
        const builds = this.getDisplayBuildsByTab(tab);
        const rows = this.splitRows(builds);
        const tableViewItem: TableViewItem = {
            scrollView,
            itemPrefab: itemTemplate,
            itemHeight: itemTemplate.height,
            spacingY: 0,
            diffY: 0,
        };

        this.tableView.initialize(tableViewItem, rows, {
            bindCallback: this.bindRowItem.bind(this),
            clickCallback: () => {},
        });
    }

    public selectBuildById(buildId: number, emitEvent = true): TBBuilding | null {
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildId) as TBBuilding | null;
        if (!build) {
            return null;
        }

        if (build.tab !== this.selectedTab || !this.tableView) {
            this.refreshBuildList(build.tab);
        }

        this.selectedBuild = build;
        if (emitEvent) {
            this.emitUI(UIEventName.Map_SelectBuild, build);
        }

        return build;
    }

    public startGuideSelect(buildId: number, buildIds?: number[]): TBBuilding | null {
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildId) as TBBuilding | null;
        if (!build) {
            return null;
        }

        const guideBuildIds = this.normalizeBuildIds(buildIds || [buildId]);
        this.guideBuildId = buildId;
        this.guideBuildIds = guideBuildIds.length > 0 ? guideBuildIds : [buildId];
        this.guideSelectionLocked = false;
        this.refreshBuildList(build.tab);

        return build;
    }

    public clearGuideSelect(keepBuildFilter = false): void {
        if (this.guideBuildId === null && this.guideBuildIds === null) return;

        this.guideBuildId = null;
        if (!keepBuildFilter) {
            this.guideBuildIds = null;
            this.guideSelectionLocked = false;
        }
        this.refreshBuildList(this.selectedTab);
    }

    public getBuildSlotNodeById(buildId: number): cc.Node | null {
        let result: cc.Node | null = null;
        this.slotBuilds.forEach((build, slot) => {
            if (!result && build.id === buildId && slot.activeInHierarchy) {
                result = slot; //.getChildByName("sp") || slot;
            }
        });
        return result;
    }

    public scrollBuildSlotIntoView(buildId: number): cc.Node | null {
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildId) as TBBuilding | null;
        if (!build) {
            return null;
        }

        if (build.tab !== this.selectedTab || !this.tableView) {
            this.refreshBuildList(build.tab);
        }

        const builds = this.getDisplayBuildsByTab(this.selectedTab);
        const buildIndex = builds.findIndex(item => item.id === buildId);
        const tabItem = this.tabButtons.find(item => item.tab === this.selectedTab);
        const scrollNode = tabItem ? this.buildInfo.getChildByName(tabItem.scrollView) : null;
        const scrollView = scrollNode ? scrollNode.getComponent(cc.ScrollView) : null;
        const tableView = scrollNode ? scrollNode.getComponent(TableView) : null;
        const itemTemplate = scrollView?.content?.getChildByName('item');
        if (buildIndex < 0 || !scrollView || !tableView || !itemTemplate || itemTemplate.height <= 0) {
            return null;
        }

        const totalRows = Math.ceil(builds.length / this.rowCount);
        const targetRowIndex = Math.floor(buildIndex / this.rowCount);
        const targetRowProgress = totalRows > 1 ? targetRowIndex / (totalRows - 1) : 0;
        const tableVisibleCount = Math.ceil((scrollView.node.height * 2) / itemTemplate.height) + 2;
        if (totalRows > tableVisibleCount) {
            tableView.scrollToPercentVertical(targetRowProgress, 0);
        } else {
            scrollView.scrollToPercentVertical(1 - targetRowProgress, 0);
        }

        return this.getBuildSlotNodeById(buildId);
    }

    public getBuildBySlotNode(slot: cc.Node): TBBuilding | null {
        return this.slotBuilds.get(slot) || null;
    }

    private refreshTabButtonState(): void {
        for (const item of this.tabButtons) {
            const selected = item.tab === this.selectedTab;
            const scrollNode = this.buildInfo.getChildByName(item.scrollView);
            if (scrollNode) scrollNode.active = selected;

            const buttonNode = this.buildInfo.getChildByName(item.button);
            if (!buttonNode) continue;

            const button = buttonNode.getComponent(cc.Button);
            const selectNode = buttonNode.getChildByName('select');
            const normalNode = buttonNode.getChildByName('normal');
            if (button) {
                button.interactable = this.guideBuildIds === null;
            }
            if (selectNode) selectNode.active = selected;
            if (normalNode) normalNode.active = !selected;
        }
    }

    private getDisplayBuildsByTab(tab: number): TBBuilding[] {
        const builds = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingByTab(tab);
        const allowBuildIds = this.getCurrentAllowBuildIds();
        if (allowBuildIds === null) {
            return builds;
        }

        return builds.filter(build => allowBuildIds.indexOf(build.id) >= 0);
    }

    private getCurrentAllowBuildIds(): number[] | null {
        if (this.guideBuildIds !== null) {
            return this.guideBuildIds;
        }

        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (mapModel && MainBuildAccess.hasFreeBuildEditArea(mapModel)) {
            return null;
        }

        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        if (!taskModel || !taskModel.curLineTask || taskModel.curLineTask.status !== this.activeTaskState) {
            return null;
        }

        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
            taskModel.curLineTask.task_id,
        ) as TBLineTask | null;
        if (!task || (task.cate !== MainTaskType.BuyBuild && task.cate !== MainTaskType.HaveBuild)) {
            return null;
        }

        return this.normalizeBuildIds(task.Building || []);
    }

    private getPreferredRefreshTab(defaultTab: number): number {
        const allowBuildIds = this.getCurrentAllowBuildIds();
        if (allowBuildIds === null || allowBuildIds.length <= 0) {
            return defaultTab;
        }

        for (const buildId of allowBuildIds) {
            const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(
                buildId,
            ) as TBBuilding | null;
            if (build && build.tab === defaultTab) {
                return defaultTab;
            }
        }

        for (const buildId of allowBuildIds) {
            const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(
                buildId,
            ) as TBBuilding | null;
            if (build) {
                return build.tab;
            }
        }

        return defaultTab;
    }

    private normalizeBuildIds(buildIds: number[]): number[] {
        const result: number[] = [];
        for (const id of buildIds) {
            if (id > 0 && result.indexOf(id) < 0) {
                result.push(id);
            }
        }

        return result;
    }

    private splitRows(builds: TBBuilding[]): TBBuilding[][] {
        const rows: TBBuilding[][] = [];
        for (let i = 0; i < builds.length; i += this.rowCount) {
            rows.push(builds.slice(i, i + this.rowCount));
        }
        return rows;
    }

    private clearContentItems(content: cc.Node, template: cc.Node): void {
        this.slotBuilds.clear();

        for (const child of content.children.slice()) {
            if (child === template) continue;
            child.destroy();
        }
    }

    private resetTableView(scrollNode: cc.Node): void {
        const oldTableView = this.tableView || scrollNode.getComponent(TableView);
        if (!oldTableView) {
            this.tableView = null;
            return;
        }

        oldTableView.destroyEvent();
        oldTableView.destroy();
        this.tableView = null;
    }

    private bindRowItem(node: cc.Node, data: unknown): void {
        const row = data as TBBuilding[];
        node.active = true;

        for (let index = 0; index < this.rowCount; index++) {
            const slot = node.getChildByName(`${index + 1}`);
            if (!slot) continue;

            const build = row[index];
            slot.active = !!build;
            slot.off('click', this.onBuildSlotClick, this);

            if (!build) {
                this.slotBuilds.delete(slot);
                continue;
            }

            this.slotBuilds.set(slot, build);
            this.bindBuildSlot(slot, build);
            this.ensureSlotButton(slot);
            this.applyGuideStateToSlot(slot, build);
            slot.on('click', this.onBuildSlotClick, this);
        }
    }

    private bindBuildSlot(slot: cc.Node, build: TBBuilding): void {
        const nameNode = slot.getChildByName('name');
        const nameLabel = nameNode ? nameNode.getComponent(cc.Label) : null;
        if (nameLabel) {
            nameLabel.string = build.name;
        }
        slot
            .getChildByName('gridNum')
            .getChildByName('num')
            .getComponent(cc.Label).string = `${build.lotx}x${build.loty}`;
        const coin = build.coin[0];
        const goldNumNode = slot.getChildByName('goldNum');
        goldNumNode.getChildByName('num').getComponent(cc.Label).string = `${coin.num}`;
        const coinIconNode = goldNumNode.getChildByName('10005');
        const coinItemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(coin.id);
        if (coinItemData && coinIconNode) {
            const coinSprite = coinIconNode.getComponent(cc.Sprite);
            const coinSpriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                coinItemData.res.toString(),
                coinItemData.document,
            );
            if (coinSprite && coinSpriteFrame) {
                coinSprite.spriteFrame = coinSpriteFrame;
            }
        }
        const iconSprite = slot.getChildByName('sp').getComponent(cc.Sprite);
        this.bindBuildIcon(slot, build, iconSprite);
    }

    private bindBuildIcon(slot: cc.Node, build: TBBuilding, iconSprite: cc.Sprite): void {
        const itemId = build.itemid.toString();
        const spriteAtlasService = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const cachedSpriteFrame = spriteAtlasService.getOverviewSpriteFrameByName(itemId);
        if (cachedSpriteFrame) {
            this.applyBuildIconSpriteFrame(iconSprite, cachedSpriteFrame);
            return;
        }

        // Cocos supports clearing this property with null, though its declaration omits null.
        (iconSprite as { spriteFrame: cc.SpriteFrame | null }).spriteFrame = null;
        void spriteAtlasService
            .loadOverviewSpriteFrameByName(itemId)
            .then(spriteFrame => {
                if (!spriteFrame || !cc.isValid(slot, true) || this.slotBuilds.get(slot)?.id !== build.id) {
                    return;
                }

                const currentIconSprite = slot.getChildByName('sp')?.getComponent(cc.Sprite);
                if (currentIconSprite) {
                    this.applyBuildIconSpriteFrame(currentIconSprite, spriteFrame);
                }
            })
            .catch(error => {
                if (cc.isValid(slot, true) && this.slotBuilds.get(slot)?.id === build.id) {
                    console.error('[SelectBuild] load build overview sprite failed', itemId, error);
                }
            });
    }

    private applyBuildIconSpriteFrame(iconSprite: cc.Sprite, spriteFrame: cc.SpriteFrame): void {
        iconSprite.spriteFrame = spriteFrame;
        const fixedHeight = 90;
        iconSprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        const size = spriteFrame.getOriginalSize();
        const ratio = size.width / size.height;
        iconSprite.node.setContentSize(fixedHeight * ratio, fixedHeight);
    }

    private ensureSlotButton(slot: cc.Node): void {
        const button = slot.getComponent(cc.Button) || slot.addComponent(cc.Button);
        button.target = slot;
        button.interactable = true;
        button.transition = cc.Button.Transition.NONE;
    }

    private applyGuideStateToSlot(slot: cc.Node, build: TBBuilding): void {
        const button = slot.getComponent(cc.Button);
        const isTarget = this.guideBuildId === null || this.guideBuildId === build.id;
        if (button) {
            button.interactable = !(this.guideBuildIds !== null && this.guideSelectionLocked);
        }
        slot.opacity = isTarget ? 255 : 140;
    }

    private onBuildSlotClick(eventOrButton: cc.Event.EventCustom | cc.Button): void {
        const target = ((eventOrButton as cc.Button).node ||
            (eventOrButton as cc.Event.EventCustom).currentTarget) as cc.Node;
        const build = this.slotBuilds.get(target);
        if (!build) return;

        if (this.guideBuildIds !== null && this.guideSelectionLocked) {
            return;
        }

        if (this.guideBuildIds !== null && this.guideBuildId === build.id) {
            this.guideSelectionLocked = true;
            this.slotBuilds.forEach((slotBuild, slot) => this.applyGuideStateToSlot(slot, slotBuild));
        }

        this.selectedBuild = build;
        this.emitUI(UIEventName.Map_SelectBuild, this.selectedBuild);
    }

    protected onDestroy(): void {
        this.clearTabButtonHandlers();
        this.slotBuilds.clear();
        if (this.tableView) {
            this.tableView.destroyEvent();
        }
        super.onDestroy();
    }
}
