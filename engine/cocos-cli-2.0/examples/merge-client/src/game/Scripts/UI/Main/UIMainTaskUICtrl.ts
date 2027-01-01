import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import PageView from '../../../FrameWork/ui/PageView';
import {
    ServiceName,
    GuideTriggerAreaUnlockNoticeID,
    Items,
    MainTaskType,
    ModelName,
    OpenID,
    SoundID,
    TipText,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type MapDataModel from '../../DataModel/MapDataModel';
import type TaskDataModel from '../../DataModel/TaskDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import type { TBLineTask } from '../../Config/JsonTypes';
import { Item } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import MainTouch from '../../Main/MainTouch';
import { type CommonRewardFlyItemData } from '../../Config/types';
import { GuideIDs } from '../../Guide/MainLineTask';

const TaskState = {
    None: 0,
    Active: 1,
    Complete: 2,
};
export default class UIMainTaskUICtrl extends UIPop {
    curReward: Item[] = [];
    private rewardFlyItems: Item[] = [];
    private taskInfoReady = false;
    private itemPrefab!: cc.Node;
    private pageView!: PageView;
    private myScrollView!: cc.ScrollView;
    private itemParent!: cc.Node;
    private layout?: cc.Layout;
    private rewardItemParentHeight = 0;
    private pendingAreaUnlockTaskId = 0;
    protected onDestroy(): void {
        if (this.itemPrefab && cc.isValid(this.itemPrefab)) this.itemPrefab.destroy();
        super.onDestroy();
    }

    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.refreshGuide, this.refreshGuideCloseButton, this);
        this.addUIEventListener(UIEventName.GuideActive, this.refreshGuideCloseButton, this);
        this.init(UIName.UIMainTask, !UIManager.Instance.GetUIView(UIName.UIMainGuide));
        this.refreshGuideCloseButton();

        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/rewardBtn', this.btnRewardEvent, this);
        this.AddButtonListener('bg/skipBtn', this.skipBtnEvent, this);
        this.AddButtonListener('bg/skipgray', this.btn_grayEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);

        this.addUIEventListener(UIEventName.UIMainTaskUICtrl_refreshUI, this.onTaskInfoRefresh, this);
        this.addUIEventListener(UIEventName.UIMainTaskUICtrl_rewardSuccess, this.onRewardSuccess, this);
        this.addUIEventListener(UIEventName.UIMainTask_goCompleteOrder, this.onGoCompleteOrder, this);
        this.addUIEventListener(UIEventName.UIMain_Loaded, this.onMainSceneLoaded, this);
        this.addUIEventListener(UIEventName.GuideClose, this.onGuideClose, this);

        this.initRewardPageView();
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        taskModel.netMainTaskInfo();
    }

    protected onEnable(): void {
        this.refreshGuideCloseButton();
    }

    protected start(): void {
        this.refreshUI();
    }

    refreshUI() {
        this.refreshGuideCloseButton();
        const curLevel = PlayerManager.getInstance().level;
        this.getChildByUrl('bg/rw_pic_jdtbg/level').getComponent(cc.Label).string =
            `${PlayerManager.getInstance().level}`;
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        const taskId = taskModel.curLineTask ? taskModel.curLineTask.task_id : null;
        const jsonData =
            taskId !== null ? ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(taskId) : null;
        const jsonData2 = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDatasById(curLevel);

        if (!jsonData || !jsonData2) {
            console.error('[UIMainTask][PageView] task config is missing', {
                taskId,
                level: curLevel,
                hasTaskData: !!jsonData,
                hasProgressTaskData: !!jsonData2,
            });
            return;
        }

        let curComplete = 0;

        for (const d of jsonData2) {
            if (taskModel.curLineTask.task_id === d.id) {
                break;
            }
            curComplete++;
        }

        this.getChildByUrl('bg/rw_pic_jdtbg/loading').getComponent(cc.Sprite).fillRange =
            curComplete / jsonData2.length;
        this.refreshProgressReward(jsonData2, curComplete);

        this.getChildByUrl('bg/rewardBtn').active = taskModel.curLineTask.status === TaskState.Complete;
        this.getChildByUrl('bg/skipBtn').active = taskModel.curLineTask.status === TaskState.Active;
        this.refreshNeedGold(taskModel, jsonData);

        const skipTitle = this.getChildByUrl('bg/skipBtn/title');
        const skipTitleLabel = skipTitle ? skipTitle.getComponent(cc.Label) : null;
        if (skipTitleLabel) {
            if (jsonData.cate === MainTaskType.BuyBuild) {
                skipTitleLabel.string = '建造';
            } else if (jsonData.cate === MainTaskType.UpgradeBuild) {
                skipTitleLabel.string = '升级';
            }
        }

        this.getChildByUrl('bg/kuang_cxrw_2/name').getComponent(cc.Label).string = jsonData.name;
        const taskTargetCount = 1;
        if (taskModel.curLineTask.count) {
            this.getChildByUrl('bg/kuang_cxrw_2/name/num').getComponent(cc.Label).string =
                `${taskModel.curLineTask.count}/${taskTargetCount}`;
        } else {
            this.getChildByUrl('bg/kuang_cxrw_2/name/num').getComponent(cc.Label).string = `${0}/${taskTargetCount}`;
        }

        const rewards = jsonData.chess_rewards.concat(jsonData.exp_rewards);
        this.curReward = [];
        for (const item of rewards) {
            const rewardItem = new Item();
            rewardItem.id = item.id;
            rewardItem.num = item.num;
            this.curReward.push(rewardItem);
        }

        if (this.pageView) {
            this.pageView.refreshItems(this.curReward);
            this.refreshRewardPageViewLayout();
        }
        if (this.taskInfoReady) {
            this.tryAutoClaimReward(taskModel);
        }
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    private refreshGuideCloseButton(): void {
        const closeButton = this.getChildByUrl('bg/btn_close');
        if (!closeButton) {
            return;
        }

        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guideValue = guideModel?.getGuideValue();
        const guideID = Number(guideValue || 0);
        const shouldHide = guideID === GuideIDs.MainTaskSkip || guideID === GuideIDs.SecondMainTaskSkip;

        if (shouldHide) {
            closeButton.active = false;
        }
    }

    btnRewardEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        if (taskModel.netMainTaskReward()) {
            this.rewardFlyItems = this.curReward.slice();
        }
    }

    private onTaskInfoRefresh(): void {
        this.taskInfoReady = true;
        this.refreshUI();
    }

    private tryAutoClaimReward(taskModel: TaskDataModel): void {
        if (taskModel.curLineTask.status !== TaskState.Complete) return;
        if (taskModel.netMainTaskReward()) {
            this.rewardFlyItems = this.curReward.slice();
        }
    }

    private onRewardSuccess(): void {
        const rewards = this.rewardFlyItems.slice();
        this.rewardFlyItems = [];
        void this.playRewardMoreIconEffect(rewards);
    }

    btn_grayEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UICommonActionTip, {
            text: TipText.mainTaskCoinGetByOrder,
            confirmText: '去完成',
            confirmCallBack: UIEventName.UIMainTask_goCompleteOrder,
            cancelText: '取消',
        });
    }

    private onGoCompleteOrder(): void {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guideID = Number(guideModel.getGuideValue());
        if (guideID === GuideIDs.MainGameBtn || guideID === GuideIDs.SecondMainGameBtn) {
            guideModel.netGuild(guideID.toString());
        }
        this.closeSelf(UIControllerName.UIController_uiGame, { autoPlayOpenAnimation: false });
    }

    skipBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);

        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        const currentTask = taskModel?.curLineTask;
        const jsonData = currentTask
            ? ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(currentTask.task_id)
            : null;
        if (!jsonData) {
            return;
        }

        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        const hasActiveGameView = !!gameView && gameView.activeInHierarchy;

        if (hasActiveGameView) {
            this.pendingAreaUnlockTaskId = jsonData.cate === MainTaskType.BuyArea ? currentTask?.task_id || 0 : 0;
            const mapData = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
            this.emitUI(UIEventName.UIGame_revokeSelect, false);
            this.emitUI(UIControllerName.UIController_UIOpen, { openID: OpenID.Main, waitForTarget: true });
            mapData.netbuildInfo(true);

            this.node.active = false;
        } else {
            this.startTaskPanelGuide(jsonData, jsonData.cate === MainTaskType.BuyArea);
        }
    }

    onMainSceneLoaded() {
        if (!this.isMainMapReady()) {
            return;
        }
        if (this.isClosing) {
            return;
        }

        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        const currentTask = taskModel?.curLineTask;
        const jsonData = currentTask
            ? ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(currentTask.task_id)
            : null;
        if (!jsonData) {
            this.pendingAreaUnlockTaskId = 0;
            return;
        }
        const shouldUnlockArea =
            this.pendingAreaUnlockTaskId > 0 && this.pendingAreaUnlockTaskId === currentTask?.task_id;
        this.pendingAreaUnlockTaskId = 0;
        this.startTaskPanelGuide(jsonData, shouldUnlockArea);
    }

    private onGuideClose(): void {
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        if ((gameView && gameView.activeInHierarchy) || !this.isMainMapReady()) {
            return;
        }

        this.onMainSceneLoaded();
    }

    private isMainMapReady(): boolean {
        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        return !!mainView?.getComponent(MainTouch)?.isMapInputReady();
    }

    private emitTaskGuideStart(task: TBLineTask): void {
        this.emitUI(UIEventName.MainTaskGuide_Start, task);
    }

    private startTaskPanelGuide(task: TBLineTask, requestAreaUnlock: boolean): void {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel | null;
        const guide45TaskID =
            Number(guideModel?.getGuideTriggerStepData(GuideTriggerAreaUnlockNoticeID, 1)?.value) || 0;
        const guide45PendingForTask =
            guide45TaskID === task.id &&
            (guideModel?.hasGuideTrigger(GuideTriggerAreaUnlockNoticeID) ||
                guideModel?.isGuideTriggerActive(GuideTriggerAreaUnlockNoticeID));

        // Reuse the area's existing click route so the workflow purchases only after camera preparation.
        if (requestAreaUnlock && task.cate === MainTaskType.BuyArea && !guide45PendingForTask) {
            this.emitUI(UIEventName.MainTaskGuide_AreaLoadingClicked, { targetArea: task.value });
        } else {
            this.emitTaskGuideStart(task);
        }
        this.closeSelf();
    }

    private refreshNeedGold(taskModel: TaskDataModel, jsonData: TBLineTask): void {
        const needGold = this.getNeedGold(taskModel, jsonData);
        const curGold = PlayerManager.getInstance().getItemNum(Items.Coin);
        const isActive = taskModel.curLineTask.status === TaskState.Active;
        const canSkip = isActive && curGold >= needGold;
        const skipBtn = this.getChildByUrl('bg/skipBtn');
        const grayBtn = this.getChildByUrl('bg/skipgray');
        if (skipBtn) {
            skipBtn.active = canSkip;
        }
        if (grayBtn) {
            grayBtn.active = isActive && !canSkip;
        }

        const skipNeed = this.getChildByUrl('bg/skipBtn/need/num');
        if (skipNeed) {
            skipNeed.getComponent(cc.Label).string = `${needGold}`;
        }
        const skipGrayNeed = this.getChildByUrl('bg/skipgray/need/num');
        if (skipGrayNeed) {
            skipGrayNeed.getComponent(cc.Label).string = `${curGold}/${needGold}`;
        }
    }

    private getNeedGold(taskModel: TaskDataModel, jsonData: TBLineTask): number {
        const needGold = taskModel.getLineTaskNeedGold(jsonData);
        if (!Number.isFinite(needGold)) {
            console.error('getNeedGold ', jsonData, needGold);
        }
        return Math.max(0, needGold);
    }

    private initRewardPageView(): void {
        const scrollViewNode = this.getChildByUrl('bg/DD/New ScrollView');
        const scrollView = scrollViewNode ? scrollViewNode.getComponent(cc.ScrollView) : null;
        const itemParent = this.getChildByUrl('bg/DD/New ScrollView/view/content/items');
        const itemTemplate = this.getChildByUrl('bg/DD/1');
        if (!scrollViewNode || !scrollView || !itemParent || !itemTemplate) {
            console.error('[UIMainTask][PageView] init failed', {
                hasScrollViewNode: !!scrollViewNode,
                hasScrollView: !!scrollView,
                hasItemParent: !!itemParent,
                hasItemTemplate: !!itemTemplate,
            });
            return;
        }

        this.myScrollView = scrollView;
        this.itemParent = itemParent;
        this.rewardItemParentHeight = itemParent.height;
        itemTemplate.active = false;
        this.itemPrefab = cc.instantiate(itemTemplate);
        this.itemPrefab.active = true;

        this.layout = itemParent.getComponent(cc.Layout);
        if (this.layout) {
            this.layout.cellSize = this.itemPrefab.getContentSize();
        }

        this.pageView = scrollViewNode.addComponent(PageView);
        this.pageView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.itemPrefab,
                itemParent: this.itemParent,
                itemHeight: this.itemPrefab.height,
                spacingY: this.layout ? this.layout.spacingY : 0,
                diffY: 0,
            },
            [],
            {
                bindCallback: this.bindRewardItem.bind(this),
            },
        );
        this.refreshRewardPageViewLayout();
    }

    private refreshRewardPageViewLayout(): void {
        if (!this.itemParent || !this.myScrollView) return;

        const itemCount = this.itemParent.children.length;
        const spacingX = this.layout ? this.layout.spacingX : 0;
        const itemWidth = this.itemPrefab ? this.itemPrefab.width : 0;
        const totalWidth = itemCount > 0 ? itemWidth * itemCount + spacingX * (itemCount - 1) : 0;
        const viewportWidth = this.myScrollView.node.width;
        const contentWidth = Math.max(viewportWidth, totalWidth);
        const sidePadding = totalWidth < viewportWidth ? (viewportWidth - totalWidth) * 0.5 : 0;
        const leftAlign = itemCount > 3;

        this.itemParent.width = contentWidth;
        this.itemParent.height = this.rewardItemParentHeight;
        this.itemParent.x = 0;
        this.myScrollView.content.width = contentWidth;
        this.myScrollView.content.height = Math.max(this.myScrollView.node.height, this.rewardItemParentHeight);
        if (this.layout) {
            this.layout.enabled = false;
            this.layout.paddingLeft = sidePadding;
            this.layout.paddingRight = sidePadding;
            this.layout.updateLayout();
        }

        const startX = leftAlign ? -contentWidth * 0.5 + itemWidth * 0.5 : -totalWidth * 0.5 + itemWidth * 0.5;
        for (let i = 0; i < itemCount; i++) {
            const itemNode = this.itemParent.children[i];
            itemNode.setPosition(startX + i * (itemWidth + spacingX), 0);
            itemNode.active = true;

            const spriteNode = itemNode.getChildByName('sp');
            if (spriteNode) {
                spriteNode.active = true;
                spriteNode.opacity = 255;
                const sprite = spriteNode.getComponent(cc.Sprite);
                if (sprite) sprite.enabled = true;
            }

            const numNode = itemNode.getChildByName('num');
            if (numNode) {
                numNode.active = true;
                numNode.opacity = 255;
                const numLabel = numNode.getComponent(cc.Label);
                if (numLabel) numLabel.enabled = true;
            }
        }
        if (leftAlign) {
            this.myScrollView.scrollToLeft(0);
        }
    }

    private bindRewardItem(node: cc.Node, data: unknown): void {
        const item = data as Item;
        const spriteNode = node.getChildByName('sp');
        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
            `${item.id}`,
        );
        const sprite = spriteNode ? spriteNode.getComponent(cc.Sprite) : null;
        if (sprite && spriteFrame) {
            sprite.spriteFrame = spriteFrame;
        }

        const numNode = node.getChildByName('num');
        const numLabel = numNode ? numNode.getComponent(cc.Label) : null;
        if (numLabel) {
            numLabel.string = `x${item.num}`;
        }
    }

    private refreshProgressReward(taskList: Array<{ show: string }>, claimedTaskCount: number): void {
        const template = this.getChildByUrl('bg/rw_pic_jdtbg/reward');
        const loading = this.getChildByUrl('bg/rw_pic_jdtbg/loading');
        const lineTemplate = this.getChildByUrl('bg/rw_pic_jdtbg/loading/line');
        const rewardParent = template ? template.parent : null;
        if (!template || !rewardParent || !loading || !lineTemplate) return;

        this.refreshProgressLines(taskList.length, loading, lineTemplate);

        template.active = false;
        rewardParent.children.slice().forEach(child => {
            if (child !== template && child.name.indexOf('show_') === 0) {
                child.destroy();
            }
        });

        if (taskList.length <= 0) return;

        let showIndex = 0;
        for (let taskIndex = 0; taskIndex < taskList.length; taskIndex++) {
            if (taskIndex < claimedTaskCount) continue;

            const showIds = this.parseShowRewardIds(taskList[taskIndex].show);
            if (showIds.length <= 0) continue;

            const line = loading.getChildByName(`line_${taskIndex + 1}`);
            if (!line) continue;

            const currentTickX =
                rewardParent === loading.parent
                    ? loading.x + line.x
                    : rewardParent.convertToNodeSpaceAR(line.convertToWorldSpaceAR(cc.Vec2.ZERO)).x;
            const previousLine = taskIndex > 0 ? loading.getChildByName(`line_${taskIndex}`) : null;
            const previousTickX = previousLine
                ? rewardParent === loading.parent
                    ? loading.x + previousLine.x
                    : rewardParent.convertToNodeSpaceAR(previousLine.convertToWorldSpaceAR(cc.Vec2.ZERO)).x
                : rewardParent === loading.parent
                  ? loading.x - loading.width * 0.5
                  : rewardParent.convertToNodeSpaceAR(loading.convertToWorldSpaceAR(cc.v2(-loading.width * 0.5, 0))).x;
            const rewardCenterX = (previousTickX + currentTickX) * 0.5;
            const groupOffset = (showIds.length - 1) * template.width * 0.5;
            for (let i = 0; i < showIds.length; i++) {
                const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                    showIds[i],
                );
                if (!sf) continue;

                const node = cc.instantiate(template);
                node.name = `show_${showIndex}`;
                node.parent = rewardParent;
                node.active = true;
                node.x = rewardCenterX - groupOffset + i * template.width;
                node.y = template.y;

                const sprite = node.getChildByName('sp')?.getComponent(cc.Sprite);
                if (sprite) {
                    sprite.spriteFrame = sf;
                }
                showIndex++;
            }
        }
    }

    private refreshProgressLines(taskCount: number, loading: cc.Node, lineTemplate: cc.Node): void {
        const lineParent = lineTemplate.parent;
        if (!lineParent) return;

        lineParent.children.slice().forEach(child => {
            if (child !== lineTemplate && child.name.indexOf('line_') === 0) {
                child.destroy();
            }
        });

        lineTemplate.active = false;
        if (taskCount <= 0) return;

        const lineWidth = loading.width;
        for (let index = 0; index < taskCount; index++) {
            const line = index === 0 ? lineTemplate : cc.instantiate(lineTemplate);
            line.name = `line_${index + 1}`;
            line.parent = lineParent;
            line.x = -lineWidth * 0.5 + (lineWidth * (index + 1)) / taskCount;
            line.y = lineTemplate.y;
            line.active = true;
        }
    }

    private async playRewardMoreIconEffect(rewards: Item[]): Promise<void> {
        if (!cc.isValid(this.node)) return;

        // 参考 UICommonRewardUICtrl.onClickCloseNode，用 UICommonRewardFly 统一处理飞出动画
        const flyItems: CommonRewardFlyItemData[] = [];
        for (let i = 0; i < rewards.length; i++) {
            const reward = rewards[i];
            if (!reward || reward.num <= 0) continue;

            const itemNode = this.itemParent ? this.itemParent.children[i] : null;
            const spNode = itemNode ? itemNode.getChildByName('sp') : null;
            const worldPos = spNode
                ? spNode.convertToWorldSpaceAR(cc.v2(0, 0))
                : this.node.convertToWorldSpaceAR(cc.v2(0, 0));
            flyItems.push({
                id: reward.id,
                num: reward.num,
                worldPos,
            });
        }

        if (flyItems.length <= 0) {
            this.closeAfterRewardPresentation(() => {
                this.openPendingNewPlayerGift();
            });
            return;
        }
        await this.delay(0.5); //动画延时
        if (!cc.isValid(this.node, true)) {
            return;
        }
        this.closeAfterRewardPresentation(() => {
            const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
            this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
                'flyData': { items: flyItems },
                'callBack': taskModel?.hasPendingNewPlayerGiftRewards()
                    ? UIControllerName.UIController_UIGiftNewPlayer
                    : undefined,
            });
        });
    }

    private openPendingNewPlayerGift(): void {
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        if (taskModel?.hasPendingNewPlayerGiftRewards()) {
            this.emitUI(UIControllerName.UIController_UIGiftNewPlayer);
        }
    }

    private closeAfterRewardPresentation(onClosed: () => void): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playPopCloseAction(() => {
            onClosed();
            UIManager.Instance.DestroyUIView(UIName.UIMainTask);
        });
    }

    private parseShowRewardIds(show: string): string[] {
        if (!show) return [];
        return show
            .split(/[;,，|]/)
            .map(id => id.trim())
            .filter(id => id.length > 0);
    }
}
