import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import TableView from '../../../FrameWork/ui/TableView';
import {
    ServiceName,
    GuideTriggerSeasonID,
    GuideTriggerSeasonSpecialTaskID,
    ModelName,
    SoundID,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type SeasonDataModel from '../../DataModel/SeasonDataModel';
import type { SeasonRewardClaimed } from '../../DataModel/SeasonDataModel';
import { type Item, type TBSeasonReward } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { SeasonTask } from '../../Config/types';
import UIActivity from '../../../FrameWork/ui/UIActivity';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import UIUtil from '../Util/UIUtil';
import SeasonActionHelp from './SeasonActionHelp';
import { ArtPath } from '../../Config/ArtPath';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { PlistConfig } from '../../Config/PlistConfig';
import { util } from '../../../FrameWork/Utils/util';
import type GuideDataModel from '../../DataModel/GuideDataModel';

interface PointFlight {
    infinite: number;
    destNode: cc.Node;
    boxScroll?: cc.ScrollView;
    phase: 'flying' | 'filling' | 'shaking';
    cancelShake?: () => void;
}

export default class UISeasonMainUICtrl extends UIActivity<SeasonDataModel> {
    private readonly guideModel = DataManager.getInstance()?.getModel<GuideDataModel>(ModelName.GuideData);
    private viewState: 'loading' | 'ready' | 'initialized' = 'loading';
    normalReward: TBSeasonReward[] = [];
    boxReward: TBSeasonReward[] = [];
    private defaultBoxDescription?: string;
    private boxPreview?: UIRewardBubbleUICtrl;
    private boxPreviewVisible = false;
    private pointFlight?: PointFlight;
    private cancelBoxUnlock?: () => void;
    private boxRequestId?: number;
    private cancelBoxContinuation?: () => void;
    itemArr: SeasonTask[] = [];
    private cloneTask!: cc.Node;
    private cloneItem!: cc.Node;
    private fxHuiMingXingDong2Prefab: cc.Prefab | null = null;
    private fxXingGuangZhaKaiPrefab: cc.Prefab | null = null;
    private fxShuLanWanChengPrefab: cc.Prefab | null = null;
    private fxTxz5Prefab: cc.Prefab | null = null;
    private _starBurstPlayedRewardIds: Set<number> = new Set();
    private taskScrollView!: cc.ScrollView;
    private rewardViewportOverlap = { top: 0, bottom: 0 };
    private actionHelp!: SeasonActionHelp;
    private rewardItemsBaseX = new WeakMap<cc.Node, number>();
    private rewardNodeOpacities = new WeakMap<cc.Node, number>();
    private rewardNodeColors = new WeakMap<cc.Node, cc.Color>();
    private displayedPoint = -1;
    private pointProgressAnimationTarget = { point: 0 };
    private soundedRewardClaims = new Set<string>();
    private lastPointSoundRange = '';
    private feedbackSounds = new Map<string, { sound: string; time: number; audioId: number }>();
    private rewardFeedbackQueue: Array<{ sound: string; intervalMs: number }> = [];
    private rewardFeedbackQueueRunning = false;
    private rewardFeedbackQueueGeneration = 0;
    private readonly rewardFeedbackQueueTick = (): void => {
        this.rewardFeedbackQueueRunning = false;
        this.playNextRewardFeedbackSound();
    };
    private vipBadgePresentationDeferred = false;
    curID = 0;
    curVip = 0;

    public onLoad(): void {
        super.onLoad();
        this.getActivityModel()?.refreshIfDirty();
        this.actionHelp = this.getComponent(SeasonActionHelp) || this.addComponent(SeasonActionHelp);
        this.adaptScale();
        this.fitRewardViewport();
        this.init(UIName.UISeasonMain);
        this.timeLabel = this.getChildByUrl('bg/txz_cj_bg/ddp_time_bg01/time').getComponent(cc.Label);
        this.resetLabel = this.getChildByUrl('bg/txz_bg_02/time')?.getComponent(cc.Label);
        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/txz_title_02/vip/lock', this.vipBtnEvent, this);
        this.AddButtonListener('bg/txz_title_02/svip/lock/btn_gren_l', this.vipBtnEvent, this);
        this.AddButtonListener('bg/rewardScrollView/view/content/box', this.boxBtnEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);

        this.taskScrollView = this.getChildByUrl('bg/taskScrollView').getComponent(cc.ScrollView);
        this.cloneTask = this.getChildByUrl('bg/task');
        this.cloneItem = this.getChildByUrl('bg/item');
        this.cloneItem.active = false;
        this.cloneTask.active = false;
        this.taskScrollView.content.removeAllChildren();

        this.addUIEventListener(UIEventName.refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UISeasonMain_FlyRewardComplete, this.onFlyRewardComplete, this);
        this.addUIEventListener(UIEventName.UISeasonMain_PointFlyArrived, this.onPointFlyArrived, this);
        this.addUIEventListener(UIEventName.UISeasonMain_RewardClaimed, this.onRewardClaimed, this);
        this.addUIEventListener(UIEventName.UISeasonTask_Closed, this.onSeasonTaskClosed, this);
        this.addUIEventListener(UIEventName.UIView_Opened, this.onUIViewOpened, this);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onBoxPreviewTouchEnd, this, true);
        this.getChildByUrl('bg/rewardScrollView').on('scrolling', this.hideBoxPreview, this);
    }

    protected getActivityModel(): SeasonDataModel | undefined {
        return DataManager.getInstance()?.getModel<SeasonDataModel>(ModelName.SeasonData);
    }

    protected getActivityPeriod(): string {
        // 通行证只展示进行中的赛季，不能停留在下一期预告页。
        if (!this.model.season || this.model.getStartRemainSeconds() > 0) return '';
        return this.model.getSeasonInfoActivityKey();
    }

    protected onActivityResume(): void {
        this.refreshUI();
    }

    adaptScale(): void {
        const frameSize = cc.view.getFrameSize();
        const designSize = util.getDesignSize();
        if (frameSize.width <= 0 || frameSize.height <= 0) return;
        const realHeight = designSize.width / (frameSize.width / frameSize.height);
        if (realHeight < designSize.height && realHeight > designSize.width) {
            const offset = (designSize.height - realHeight) / 2;
            const rewardScroll = this.getChildByUrl('bg/rewardScrollView');
            const taskScroll = this.getChildByUrl('bg/taskScrollView');
            if (offset >= rewardScroll.height || offset >= taskScroll.height) return;

            this.node.scale = 1;
            for (const path of ['bg/txz_cj_bg', 'bg/txz_title_02', 'bg/btn_close']) {
                this.getChildByUrl(path).y -= offset;
            }
            this.insetScrollView(rewardScroll, offset, true);
            this.insetScrollView(taskScroll, offset, false);
        } else if (realHeight < designSize.height) {
            const scale = realHeight / designSize.height;
            this.node.scale = scale;
            const title = this.getChildByUrl('bg/txz_title_02');
            title.scale /= scale;
        }
    }

    private fitRewardViewport(): void {
        const scroll = this.getChildByUrl('bg/rewardScrollView');
        const title = this.getChildByUrl('bg/txz_title_02');
        const taskPanel = this.getChildByUrl('bg/txz_bg_02');
        const bounds = scroll.getBoundingBox();
        const titleBottom = title.getBoundingBox().yMin;
        const taskTop = taskPanel.getBoundingBox().yMax;
        const topInset = Math.max(0, bounds.yMax - titleBottom);
        const bottomInset = Math.max(0, taskTop - bounds.yMin);
        if (topInset + bottomInset >= scroll.height) return;

        // 两张底图的凸耳旁都有近 40 个设计单位的透明带，裁切线放在实色内。
        const panelOverlap = 44;
        const top = titleBottom <= bounds.yMax ? panelOverlap * title.scaleY : 0;
        const taskListTop = this.getChildByUrl('bg/taskScrollView').getBoundingBox().yMax;
        const bottom = Math.min(bottomInset, panelOverlap * taskPanel.scaleY, Math.max(0, taskTop - taskListTop));
        this.rewardViewportOverlap = { top, bottom };
        this.insetScrollView(scroll, topInset - top, true);
        this.insetScrollView(scroll, bottomInset - bottom, false);

        const content = scroll.getChildByName('view').getChildByName('content');
        content.getChildByName('items').y -= top;
        content.getChildByName('percentBg').y -= top;
        if (top > 0 && !title.getComponent(cc.BlockInputEvents)) title.addComponent(cc.BlockInputEvents);
        if (bottom > 0 && !taskPanel.getComponent(cc.BlockInputEvents)) taskPanel.addComponent(cc.BlockInputEvents);
    }

    private insetScrollView(node: cc.Node, offset: number, moveTop: boolean): void {
        const view = node.getChildByName('view');
        const content = view.getChildByName('content');
        node.height -= offset;
        node.y += moveTop ? -offset * (1 - node.anchorY) : offset * node.anchorY;
        view.height -= offset;
        content.y -= offset * (1 - view.anchorY);
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/txz_cj_bg/ddp_time_bg01/common_icon_time'];
        for (const path of commonTimePaths) {
            this.actionHelp.playCommonTimeFx(this.getChildByUrl(path), 0.8);
        }
    }

    private recheckSeason(): boolean {
        if (!this.node) return false;
        // 停用期间可以完成预加载，但倒计时要等重新启用时再更新。
        return this.enabledInHierarchy ? this.refreshActivity() : this.checkActivityOwner();
    }

    protected async onActivityStart(): Promise<void> {
        this.addUIEventListener(UIEventName.UIActivity_activityEnd + this.model.activityId, this.recheckSeason, this);
        this.initCommonTimeFx();
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const byId = (a: TBSeasonReward, b: TBSeasonReward): number => a.id - b.id;
        this.normalReward = json.getTbSeasonRewardByType(1).sort(byId);
        this.boxReward = json.getTbSeasonRewardByType(0).sort(byId);

        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const onLoadFailed = (error: unknown): void => {
            if (this.checkActivityOwner()) console.error('通行证表现资源加载失败', error);
        };
        await Promise.all([
            atlas.loadMrrwSpriteAtlas().catch(onLoadFailed),
            atlas.loadItems1SpriteAtlas().catch(onLoadFailed),
            atlas.loadItems2SpriteAtlas().catch(onLoadFailed),
            atlas.loadItems3SpriteAtlas().catch(onLoadFailed),
            this.registerPrefabs([UIName.UIRewardBubble]).catch(onLoadFailed),
        ]);
        if (!this.recheckSeason()) return;
        await this.registerPrefabs([
            ArtPath['FX_huiminxingdong2'].path,
            ArtPath['FX_xingguangzhakai'].path,
            ArtPath['FX_shulanwancheng'].path,
            ArtPath['FX_txz5'].path,
        ]).catch(onLoadFailed);
        if (!this.checkActivityOwner()) return;
        this.fxHuiMingXingDong2Prefab = this.getPrefab(ArtPath['FX_huiminxingdong2'].path);
        this.fxXingGuangZhaKaiPrefab = this.getPrefab(ArtPath['FX_xingguangzhakai'].path);
        this.fxShuLanWanChengPrefab = this.getPrefab(ArtPath['FX_shulanwancheng'].path);
        this.fxTxz5Prefab = this.getPrefab(ArtPath['FX_txz5'].path);
        this.viewState = 'ready';
        this.refreshUI();
    }

    initItems(): void {
        const scrollView = this.getChildByUrl('bg/rewardScrollView').getComponent(cc.ScrollView);
        const itemParent = this.getChildByUrl('bg/rewardScrollView/view/content/items');
        const percentBg = this.getChildByUrl('bg/rewardScrollView/view/content/percentBg');
        const box = this.getChildByUrl('bg/rewardScrollView/view/content/box');
        const layout = itemParent.getComponent(cc.Layout);
        const count = this.normalReward.length;
        const rowsHeight = count * this.cloneItem.height + Math.max(0, count - 1) * layout.spacingY;
        itemParent.removeAllChildren();
        itemParent.height = rowsHeight + layout.paddingTop + layout.paddingBottom + 40;
        percentBg.height = itemParent.height;

        // 末档领取按钮伸出行底，宝箱从列表预留的尾部空白之后开始。
        const boxTop = itemParent.getBoundingBox().yMin;
        const boxMargin = 16;
        const { top, bottom } = this.rewardViewportOverlap;
        const visibleHeight = scrollView.node.height - top - bottom;
        const boxHeight = Math.min(box.height, Math.max(1, visibleHeight - 2 * boxMargin));
        box.scale = boxHeight / box.height;
        box.y = boxTop - boxHeight * (1 - box.anchorY);
        scrollView.content.height = -boxTop + boxHeight + boxMargin + bottom;
        scrollView.scrollToTop();

        // 记录初始已可领取的奖励，避免初始加载时触发星星炸开特效
        this._starBurstPlayedRewardIds.clear();
        for (const d of this.normalReward) {
            if (this.isRewardUnlocked(d) && !this.model.getTaskRewardState(d.id)) {
                this._starBurstPlayedRewardIds.add(d.id);
            }
        }

        for (const d of this.normalReward) {
            const item = cc.instantiate(this.cloneItem);
            item.active = true;
            item.parent = itemParent;
            this.loadItem(item, d);
            const free = item.getChildByName('free');
            const vip = item.getChildByName('vip');
            const freeButtonNode = this.getRewardButtonNode(free);
            const eventBtn = this.getRewardButton(free) as unknown as { data: TBSeasonReward };
            const vipButtonNode = this.getRewardButtonNode(vip);
            const eventVipBtn = this.getRewardButton(vip) as unknown as { data: TBSeasonReward };
            freeButtonNode.off('click', this.clickIcon, this);
            freeButtonNode.on('click', this.clickIcon, this);
            eventBtn.data = d;

            vipButtonNode.off('click', this.clickVipIcon, this);
            vipButtonNode.on('click', this.clickVipIcon, this);
            eventVipBtn.data = d;
        }

        this.refreshRewardPercentForPoint();
        this.refreshBoxProgress();
        this.actionHelp.playBoxFx(
            this.getChildByUrl('bg/rewardScrollView/view/content/box/wjjfjl_tx_jhg01/guang'),
            this.fxHuiMingXingDong2Prefab,
        );
        this.scrollRewardToCurrentPoint(scrollView, 0.5);
    }

    refreshItems(point: number = this.model.getPoint()): void {
        const itemParent = this.getChildByUrl('bg/rewardScrollView/view/content/items');
        if (!itemParent) {
            return;
        }

        if (itemParent.children.length !== this.normalReward.length) {
            this.initItems();
            return;
        }
        for (let i = 0; i < this.normalReward.length; i++) {
            const item = itemParent.children[i];
            const d = this.normalReward[i];
            if (!item || !d) {
                continue;
            }
            this.loadItem(item, d, point);

            const eventBtn = this.getRewardButton(item.getChildByName('free')) as unknown as {
                data: TBSeasonReward;
            };
            const eventVipBtn = this.getRewardButton(item.getChildByName('vip')) as unknown as {
                data: TBSeasonReward;
            };
            eventBtn.data = d;
            eventVipBtn.data = d;
        }

        this.refreshRewardPercentForPoint(point);

        this.refreshBoxProgress();
    }

    private refreshRewardPercent(reachedLevel: number): void {
        const percentBg = this.getChildByUrl('bg/rewardScrollView/view/content/percentBg');
        const percent = this.getChildByUrl('bg/rewardScrollView/view/content/percentBg/percent');
        const itemParent = this.getChildByUrl('bg/rewardScrollView/view/content/items');
        const percentBgSprite = percentBg.getComponent(cc.Sprite);
        const percentSprite = percent.getComponent(cc.Sprite);
        if (percentBgSprite) {
            percentBgSprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        }
        if (percentSprite) {
            percentSprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        }
        if (this.normalReward.length <= 0) {
            percent.height = 0;
            return;
        }

        const normalizedLevel = Math.max(0, Math.floor(reachedLevel));
        if (normalizedLevel === 0) {
            percent.height = 0;
            return;
        }

        const rewardIndex = this.normalReward.findIndex(reward => reward.id >= normalizedLevel);
        if (rewardIndex < 0) {
            percent.height = percentBg.height;
            return;
        }

        const marker = this.cloneItem.getChildByName('txz_10') || this.cloneItem.getChildByName('txz_11');
        const itemLayout = itemParent.getComponent(cc.Layout);
        const rowHeight = this.cloneItem.height;
        const spacingY = itemLayout ? itemLayout.spacingY : 0;
        const paddingTop = itemLayout ? itemLayout.paddingTop : 0;
        const firstMarkerOffset =
            percentBg.position.y -
            itemParent.position.y +
            paddingTop +
            rowHeight * (1 - this.cloneItem.anchorY) -
            (marker ? marker.position.y : 0);
        const height = firstMarkerOffset + rewardIndex * (rowHeight + spacingY);
        percent.height = Math.max(0, Math.min(height, percentBg.height));
    }

    private getCurBoxIndex(): number {
        if (this.boxReward.length <= 0) {
            return -1;
        }

        return Math.max(0, this.model.getInfinite()) % this.boxReward.length;
    }

    getCurBoxPoint(): number {
        if (this.boxReward.length <= 0) {
            return 0;
        }

        const infinite = Math.max(0, this.model.getInfinite());
        const index = this.getCurBoxIndex();
        const reward = this.boxReward[index];
        const completedCycles = Math.floor(infinite / this.boxReward.length);
        const cyclePoint = this.boxReward.reduce((total, box) => total + box.point, 0);
        // 固定档位积分由配置累计门槛包含，完整宝箱循环再累计一轮积分段。
        return this.model.getSeasonRewardUnlockPoint(reward.id) + completedCycles * cyclePoint;
    }

    private refreshBoxProgress(): void {
        this.hideBoxPreview();
        const boxNode = this.getChildByUrl('bg/rewardScrollView/view/content/box');
        const description = boxNode.getChildByName('description').getComponent(cc.Label);
        if (this.defaultBoxDescription === undefined) {
            this.defaultBoxDescription = description.string;
        }
        description.string = this.model.getVip() >= 2
            ? '完成以上全部积分档位，即可继续用积分领取此奖励！'
            : this.defaultBoxDescription;

        // 回包先于积分飞行，顶部显示满级后才允许切换锁和进度条。
        const total = this.model.getPoint();
        const point = this.displayedPoint >= 0 ? Math.min(this.displayedPoint, total) : total;
        const unlocked = this.isInfiniteBoxUnlocked(point);
        if (unlocked && this.boxReward.length > 0 && !this.cancelBoxContinuation) this.refreshBoxFill(point);
        if (this.cancelBoxUnlock) {
            if (unlocked) return;
            this.stopPointFlight();
        }

        const lock = boxNode.getChildByName('mrrw_16');
        const bar = boxNode.getChildByName('wjjfjl_jdt02_off');
        if (unlocked && boxNode.activeInHierarchy && lock.active && !bar.active && !this.isClosing) {
            if (!this.pointFlight && !this.vipBadgePresentationDeferred) this.playBoxUnlock(boxNode);
            return;
        }
        lock.active = !unlocked;
        bar.active = unlocked;
    }

    private playBoxUnlock(box: cc.Node, onComplete?: () => void): void {
        this.cancelBoxUnlock = this.actionHelp.playBoxUnlock(
            box.getChildByName('mrrw_16'),
            box.getChildByName('wjjfjl_jdt02_off'),
            (): void => {
                this.cancelBoxUnlock = undefined;
                if (!this.canOperate()) {
                    this.stopPointFlight();
                    return;
                }
                onComplete?.();
            },
        );
    }

    private refreshBoxFill(point: number): void {
        const reward = this.boxReward[this.getCurBoxIndex()];
        const unlockPoint = this.getCurBoxPoint();
        const current = Math.max(0, Math.min(reward.point, Math.floor(point) - (unlockPoint - reward.point)));
        this.getChildByUrl('bg/rewardScrollView/view/content/box/wjjfjl_jdt02_off/wjjfjl_jdt02_on').getComponent(
            cc.Sprite,
        ).fillRange = reward.point > 0 ? current / reward.point : 0;
        this.getChildByUrl('bg/rewardScrollView/view/content/box/wjjfjl_jdt02_off/percent').getComponent(
            cc.Label,
        ).string = `${current}/${reward.point}`;
    }

    private isInfiniteBoxUnlocked(point: number = this.model.getPoint()): boolean {
        if (this.model.getVip() < 2 || this.normalReward.length <= 0) {
            return false;
        }

        const lastReward = this.normalReward[this.normalReward.length - 1];
        return point >= this.model.getSeasonRewardUnlockPoint(lastReward.id);
    }

    clickIcon(v1: { data: TBSeasonReward; node: cc.Node }): void {
        if (!this.canOperate()) return;
        this.actionHelp.playRewardFlyAndFx(this.node, v1.node, this.fxTxz5Prefab);
        this.model.netSeasonpassreward(v1.data.id, 0);
    }

    clickVipIcon(v1: { data: TBSeasonReward; node: cc.Node }): void {
        if (!this.canOperate()) return;
        this.actionHelp.playRewardFlyAndFx(this.node, v1.node, this.fxTxz5Prefab);
        this.model.netSeasonpassreward(v1.data.id, 2);
    }

    private onRewardClaimed(data: SeasonRewardClaimed): void {
        if (!this.canOperate()) return;
        const index = this.normalReward.findIndex(item => item.id === data.id);
        const isBox = index < 0 && this.boxReward.some(item => item.id === data.id);
        if (isBox && this.boxRequestId !== data.requestId) {
            this.refreshBoxProgress();
            return;
        }
        const soundKey = `${data.id}:${data.type}:${isBox ? this.model.infinite : 0}`;
        if ((index >= 0 || isBox) && !this.soundedRewardClaims.has(soundKey)) {
            this.soundedRewardClaims.add(soundKey);
            this.queueRewardFeedbackSound(isBox ? SoundID.openBaoxiang : SoundID.shouqian, isBox ? 1700 : 800);
        }
        if (index < 0) {
            if (isBox) {
                this.boxRequestId = undefined;
                if (data.rewards?.length) this.showBoxReward(data.rewards, data.requestId);
            }
            this.refreshBoxProgress();
            return;
        }

        const item = this.getChildByUrl('bg/rewardScrollView/view/content/items').children[index];
        if (!item) return;

        const isFree = data.type === 0;
        const rewardRoot = item.getChildByName(isFree ? 'free' : 'vip');
        const claimed = isFree
            ? this.model.getTaskRewardState(data.id)
            : this.model.getTaskVipRewardState(data.id);
        this.setRewardClaimedState(rewardRoot, claimed);
        const rewardButton = this.getRewardButton(rewardRoot);
        const rewardType: 0 | 2 = isFree ? 0 : 2;
        const canClaim = rewardRoot.active && this.canClaimReward(this.normalReward[index], rewardType);
        this.setRewardButtonState(rewardRoot, rewardButton, canClaim);
        const rewardButtonNode = rewardRoot.getChildByName('get');
        if (rewardButtonNode) {
            this.actionHelp.resetSeasonRewardAnim(rewardButtonNode);
        }
    }

    private showBoxReward(rewards: Item[], requestId: number): void {
        const next = this.boxReward[this.getCurBoxIndex()];
        const need = this.getCurBoxPoint();
        let callback: string | undefined;
        let failedCallback: string | undefined;
        if (next?.point > 0 && this.model.getPoint() >= need) {
            const infinite = this.model.getInfinite();
            const event = `${UIEventName.UISeasonMain_BoxRewardFinished}:${this.node.uuid}:${requestId}`;
            const clear = (): void => {
                if (this.cancelBoxContinuation !== clear) return;
                this.cancelBoxContinuation = undefined;
                this.removeUIEventListener(event, resume, this);
                this.removeUIEventListener(`${event}:failed`, clear, this);
                if (this.canOperate()) this.refreshBoxProgress();
            };
            const resume = (): void => {
                if (this.cancelBoxContinuation !== clear) return;
                clear();
                if (!this.canAutoClaimBox(infinite) || this.pointFlight) return;
                const start = need - next.point;
                if (!this.preparePointFly(start)) return;
                this.animatePointProgress(start, this.model.getPoint(), true);
            };
            // 回包已推进领取次数，上一箱的弹窗和奖励飞行结束前不能再点下一箱。
            this.cancelBoxContinuation = clear;
            this.addUIEventListener(event, resume, this);
            this.addUIEventListener(`${event}:failed`, clear, this);
            callback = event;
            failedCallback = `${event}:failed`;
        }
        this.emitUI(UIControllerName.UIController_UICommonReward, {
            rewards,
            title: '恭喜获得',
            enterSound: '',
            callback,
            failedCallback,
        });
    }

    private getRewardCopyNodes(rewardRoot: cc.Node): cc.Node[] {
        const itemsRoot = this.getRewardItemsRoot(rewardRoot);
        return itemsRoot.children.filter(child => child.name === 'copy' || child.name.indexOf('copy_') === 0);
    }

    private getRewardItemsRoot(rewardRoot: cc.Node): cc.Node {
        return rewardRoot.getChildByName('items') || rewardRoot;
    }

    private getRewardButtonNode(rewardRoot: cc.Node): cc.Node {
        return rewardRoot.getChildByName('get') || rewardRoot;
    }

    private getRewardButton(rewardRoot: cc.Node): cc.Button | null {
        return this.getRewardButtonNode(rewardRoot).getComponent(cc.Button);
    }

    private setRewardButtonState(rewardRoot: cc.Node, button: cc.Button | null, canClaim: boolean): void {
        const buttonNode = rewardRoot.getChildByName('get');
        if (buttonNode) {
            buttonNode.active = canClaim;
        }
        if (button) {
            button.interactable = canClaim;
        }
    }

    private setRewardClaimedState(rewardRoot: cc.Node, claimed: boolean): void {
        this.setRewardVisualState(rewardRoot, claimed, rewardRoot);
        const complete = rewardRoot.getChildByName('complete');
        if (complete) {
            complete.active = claimed;
        }
        for (const copy of this.getRewardCopyNodes(rewardRoot)) {
            const copyComplete = copy.getChildByName('complete');
            if (copyComplete) {
                copyComplete.active = claimed;
            }
        }
    }

    private setRewardVisualState(node: cc.Node, claimed: boolean, rewardRoot: cc.Node): void {
        let originalOpacity = this.rewardNodeOpacities.get(node);
        if (originalOpacity === undefined) {
            originalOpacity = node.opacity;
            this.rewardNodeOpacities.set(node, originalOpacity);
        }
        let originalColor = this.rewardNodeColors.get(node);
        if (!originalColor) {
            originalColor = node.color.clone();
            this.rewardNodeColors.set(node, originalColor);
        }

        node.opacity = node === rewardRoot && claimed ? Math.round(originalOpacity * 0.7) : originalOpacity;
        const preserveColor = this.isCompleteRewardNode(node, rewardRoot);
        node.color = claimed && !preserveColor ? new cc.Color(125, 125, 125, originalColor.a) : originalColor.clone();

        for (const child of node.children) {
            this.setRewardVisualState(child, claimed, rewardRoot);
        }
    }

    private isCompleteRewardNode(node: cc.Node, rewardRoot: cc.Node): boolean {
        let currentNode: cc.Node | null = node;
        while (currentNode && currentNode !== rewardRoot) {
            if (currentNode.name === 'complete') {
                return true;
            }
            currentNode = currentNode.parent;
        }
        return false;
    }

    private setRewardLockedState(rewardRoot: cc.Node, locked: boolean): void {
        const lock = rewardRoot.getChildByName('lock');
        if (lock) {
            lock.active = locked;
        }
        for (const copy of this.getRewardCopyNodes(rewardRoot)) {
            const copyLock = copy.getChildByName('lock');
            if (copyLock) {
                copyLock.active = locked;
            }
        }
    }

    private bindRewardInfoClick(data: {
        rewardRoot: cc.Node;
        rewards: Item[];
        seasonReward: TBSeasonReward;
        rewardType: 0 | 2;
    }): void {
        const rewardCopies = this.getRewardCopyNodes(data.rewardRoot);
        for (let i = 0; i < rewardCopies.length && i < data.rewards.length; i++) {
            const sp = rewardCopies[i].getChildByName('ing')?.getChildByName('sp');
            const button = sp?.getComponent(cc.Button);
            if (!sp || !button) {
                continue;
            }

            button.transition = cc.Button.Transition.NONE;
            sp.off('click');
            sp.on(
                'click',
                () => {
                    this.onRewardIconClick({
                        rewardRoot: data.rewardRoot,
                        reward: data.rewards[i],
                        seasonReward: data.seasonReward,
                        rewardType: data.rewardType,
                    });
                },
                this,
            );
        }
    }

    private onRewardIconClick(data: {
        rewardRoot: cc.Node;
        reward: Item;
        seasonReward: TBSeasonReward;
        rewardType: 0 | 2;
    }): void {
        if (!data.rewardRoot.active) {
            this.playItemInfo(data.reward.id);
            return;
        }

        if (!this.canClaimReward(data.seasonReward, data.rewardType)) {
            this.playItemInfo(data.reward.id);
            return;
        }

        const eventData = { data: data.seasonReward, node: data.rewardRoot };
        if (data.rewardType === 0) {
            this.clickIcon(eventData);
            return;
        }
        this.clickVipIcon(eventData);
    }

    private playItemInfo(id: number): void {
        if (this.canOperate()) UIUtil.playItemInfo(id);
    }

    private refreshRewardItems(rewardRoot: cc.Node, rewards: Item[]): void {
        const itemsRoot = this.getRewardItemsRoot(rewardRoot);
        const template = itemsRoot.getChildByName('copy');
        if (!template) {
            return;
        }

        for (const child of [...itemsRoot.children]) {
            if (child !== template && child.name.indexOf('copy_') === 0) {
                child.destroy();
            }
        }

        const baseY = template.y;
        const itemWidth = 90;
        const rootWidth = rewards.length * itemWidth;
        itemsRoot.width = rootWidth;
        const rootCenterX = (0.5 - itemsRoot.anchorX) * rootWidth;
        const slotWidth = rewards.length > 0 ? rootWidth / rewards.length : 0;
        let layoutOffsetX = 0;
        if (rewards.length === 2) {
            layoutOffsetX = -25;
        } else if (rewards.length >= 3) {
            layoutOffsetX = -25;
        }
        let baseItemsX = this.rewardItemsBaseX.get(itemsRoot);
        if (baseItemsX === undefined) {
            baseItemsX = itemsRoot.x;
            this.rewardItemsBaseX.set(itemsRoot, baseItemsX);
        }
        itemsRoot.x = baseItemsX + layoutOffsetX;
        for (let i = 0; i < rewards.length; i++) {
            const copy = i === 0 ? template : cc.instantiate(template);
            if (i > 0) {
                copy.name = `copy_${i}`;
                copy.parent = itemsRoot;
            }
            copy.active = true;
            const slotCenterOffset = (i + 0.5 - rewards.length / 2) * slotWidth;
            copy.setPosition(rootCenterX + slotCenterOffset, baseY);

            const rewardNode = copy.getChildByName('ing');
            if (!rewardNode) {
                continue;
            }
            // 动态奖励以 copy 的中心为基准，清除 prefab 旧奖励布局的横向偏移
            rewardNode.x = 0;
            rewardNode.active = true;
            const sprite = rewardNode.getChildByName('sp')?.getComponent(cc.Sprite);
            if (sprite) {
                const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(
                    ServiceName.SpriteAtlas,
                ).getItemSpriteFrameByName(`${rewards[i].id}`);
                if (spriteFrame) {
                    sprite.spriteFrame = spriteFrame;
                }
            }
            const num = rewardNode.getChildByName('num')?.getComponent(cc.Label);
            if (num) {
                num.string = `${rewards[i].num}`;
                num.node.active = rewards[i].num > 1;
            }
        }

        template.active = rewards.length > 0;
    }

    loadItem(node: cc.Node, d: TBSeasonReward, point: number = this.model.getPoint()): void {
        const unlocked = this.isRewardUnlocked(d, point);
        node.getChildByName('txz_11').active = unlocked;
        node.getChildByName('txz_10').active = !unlocked;
        node.getChildByName('txz_11').getChildByName('score').getComponent(cc.Label).string = `${d.id}`;
        node.getChildByName('txz_10').getChildByName('score').getComponent(cc.Label).string = `${d.id}`;

        const freeRoot = node.getChildByName('free');
        this.refreshRewardItems(freeRoot, d.rewards);
        freeRoot.active = d.rewards.length > 0;
        this.bindRewardInfoClick({
            rewardRoot: freeRoot,
            rewards: d.rewards,
            seasonReward: d,
            rewardType: 0,
        });
        const freeClaimed = this.model.getTaskRewardState(d.id);
        this.setRewardClaimedState(freeRoot, freeClaimed);
        const freeButton = this.getRewardButton(freeRoot);
        const freeClaimable = freeRoot.active && this.canClaimReward(d, 0);
        this.setRewardButtonState(freeRoot, freeButton, freeClaimable);
        const freeButtonNode = freeRoot.getChildByName('get');
        if (freeButtonNode && freeClaimable) {
            this.actionHelp.playSeasonRewardAnim(freeButtonNode);
        } else if (freeButtonNode) {
            this.actionHelp.resetSeasonRewardAnim(freeButtonNode);
        }

        const vipRoot = node.getChildByName('vip');
        this.refreshRewardItems(vipRoot, d.rewards_vip);
        vipRoot.active = d.rewards_vip.length > 0;
        this.bindRewardInfoClick({
            rewardRoot: vipRoot,
            rewards: d.rewards_vip,
            seasonReward: d,
            rewardType: 2,
        });
        const vipClaimed = this.model.getTaskVipRewardState(d.id);
        const vipLevel = this.model.getVip();
        const vipLocked = vipLevel === 0;
        this.setRewardClaimedState(vipRoot, vipClaimed);
        this.setRewardLockedState(vipRoot, vipRoot.active && vipLocked);
        const vipButton = this.getRewardButton(vipRoot);
        const vipClaimable = vipRoot.active && this.canClaimReward(d, 2);
        this.setRewardButtonState(vipRoot, vipButton, vipClaimable);
        const vipButtonNode = vipRoot.getChildByName('get');
        if (vipButtonNode && vipClaimable) {
            this.actionHelp.playSeasonRewardAnim(vipButtonNode);
        } else if (vipButtonNode) {
            this.actionHelp.resetSeasonRewardAnim(vipButtonNode);
        }
    }

    protected refreshUI(): void {
        if (!this.canOperate() || this.viewState === 'loading') return;
        // 资源可能在停用期间就绪，首次可见时才发起页面刷新。
        if (this.viewState === 'ready') {
            this.viewState = 'initialized';
            this.boxPreview = this.createBoxPreview();
            this.model.refreshSeasonInfo();
        }
        const vipLevel = this.model.getVip();
        const hasVip = vipLevel >= 1;
        if (!this.vipBadgePresentationDeferred) {
            this.refreshVipBadge(vipLevel);
        }
        this.getChildByUrl('bg/txz_cj_bg/txz_hhPbg_2').active = hasVip;
        this.getChildByUrl('bg/txz_cj_bg/txz_VIPbg_2').active = !hasVip;
        this.itemArr.length = 0;
        const taskData = this.model.getTask();
        if (!taskData.some(task => task.cate === 2)) {
            this.itemArr.push({
                task_id: 20,
                count: 0,
                status: 0,
                cate: 4,
                show_reward: [{ id: 10011, num: 1 }],
                show_need: 0,
            }); //解锁任务，占位
        }
        for (const d of taskData) {
            this.itemArr.push(d);
        }
        this.itemArr.sort((a, b) => {
            if (a.status === b.status) {
                return a.cate - b.cate;
            }
            return a.status - b.status;
        });

        const point = this.model.getPoint();

        if (this.curVip !== vipLevel && vipLevel === 2) {
            this.actionHelp.playBoxAction(this.getChildByUrl('bg/txztsbq_pic_db01'));
        }

        this.curVip = vipLevel;
        const hasTaskView = cc.isValid(UIManager.Instance.GetUIView(UIName.UISeasonTask), true);
        if (!this.pointFlight && !this.vipBadgePresentationDeferred && (!hasTaskView || this.displayedPoint < 0)) {
            this.refreshPointProgress(point);
        }

        if (!hasTaskView && this.model.getTaskRewards().length > 0) {
            this.emitUI(UIControllerName.UIController_UISeasonTask);
        }

        const tableView = this.taskScrollView.node.getComponent(TableView);
        if (tableView) {
            tableView.refreshVisibleItems();
            this.refreshItems();
            this.tryShowSeasonGuide();
            return;
        }

        this.initItems();
        this.getChildByUrl('bg/rewardScrollView/view/content/box').active = true;

        this.taskScrollView.content.removeAllChildren();
        // 初始化 TableView
        const newTableView = this.taskScrollView.node.addComponent(TableView);
        // 定义数据绑定回调
        const bindCallback = this.bindRankItem.bind(this);
        // 定义点击事件回调
        const clickCallback = this.onTableViewItemClick.bind(this);

        // 注入依赖
        newTableView.initialize(
            {
                scrollView: this.taskScrollView,
                itemPrefab: this.cloneTask,
                itemHeight: 140,
                spacingY: 0,
                diffY: 0,
            },
            this.itemArr,
            {
                bindCallback,
                clickCallback,
            },
        );
        this.tryShowSeasonGuide();
    }

    public setVipBadgePresentationDeferred(deferred: boolean): void {
        this.vipBadgePresentationDeferred = deferred;
        if (!deferred && this.canOperate()) {
            this.refreshVipBadge(this.model.getVip());
            if (this.displayedPoint === this.model.getPoint()) this.refreshBoxProgress();
        }
    }

    private refreshVipBadge(vipLevel: number): void {
        const isSvip = vipLevel >= 1;
        this.getChildByUrl('bg/txz_title_02/vip').active = !isSvip;
        this.getChildByUrl('bg/txz_title_02/svip').active = isSvip;
        this.getChildByUrl('bg/txz_title_02/svip/lock/btn_gren_l').active = vipLevel === 1;
        this.getChildByUrl('bg/txz_title_02/svip/lock').active = vipLevel === 1;
    }
    /**
     * 处理 TableView 的列表项点击事件
     * @param itemId 数据索引
     * @param node 列表项节点
     */
    private onTableViewItemClick(_itemId: number, _node: cc.Node) { }
    refreshTask(node: cc.Node, d: SeasonTask) {
        node.active = true;
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSeasonTaskById(d.task_id);
        if (!json) {
            console.error('json not found ', d.task_id);
            return;
        }

        for (let i = 1; i < 4; i++) {
            node.getChildByName(`${i}`).active = d.cate === i;
        }
        const isOver = d.status === 2;
        node.getChildByName('over').active = isOver;
        node.getChildByName('free').active = !isOver;
        node.getChildByName('vip').active = !isOver && this.model.getVip() >= 2;
        node.getChildByName('lock').active = d.cate === 4;
        const need = d.show_need || json.need;
        node.getChildByName('name').getComponent(cc.Label).string = json.name.replace('{}', String(need));
        node.getChildByName('percent').getComponent(cc.Label).string = `${d.count}/${need}`;
        node.getChildByName('stgh_jdlz_02').getComponent(cc.Sprite).fillRange = d.count / need;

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
            node.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = spriteFrame;
        }
    }
    /**
     * 业务逻辑：绑定排行榜项的数据
     * @param node 列表项节点
     * @param data 数据对象
     */
    private bindRankItem(node: cc.Node, res: unknown) {
        const d = res as SeasonTask;
        this.refreshTask(node, d);
    }

    public preparePointFly(previousPoint: number): cc.Node | null {
        if (!this.canOperate()) return null;
        this.stopPointFlight();
        this.refreshPointProgress(previousPoint);
        const toBox = this.boxReward.length > 0 && this.isInfiniteBoxUnlocked();
        const destNode = this.getChildByUrl(
            toBox ? 'bg/rewardScrollView/view/content/box/wjjfjl_jdt02_off/txz_12' : 'bg/txz_title_02/txz_12',
        );
        const flight: PointFlight = {
            infinite: this.model.getInfinite(),
            destNode,
            phase: 'flying',
        };
        if (toBox) {
            const scroll = this.getChildByUrl('bg/rewardScrollView').getComponent(cc.ScrollView);
            scroll.stopAutoScroll();
            scroll.scrollToBottom();
            scroll.vertical = false;
            flight.boxScroll = scroll;
        }
        this.pointFlight = flight;
        this.refreshBoxProgress();
        return destNode;
    }

    private stopPointFlight(): void {
        this.cancelBoxUnlock?.();
        this.cancelBoxUnlock = undefined;
        const flight = this.pointFlight;
        if (!flight) return;
        this.pointFlight = undefined;
        cc.Tween.stopAllByTarget(this.pointProgressAnimationTarget);
        flight.cancelShake?.();
        if (flight.boxScroll && cc.isValid(flight.boxScroll, true)) flight.boxScroll.vertical = true;
    }

    private onPointFlyArrived(data: { point: number; previousPoint: number; destNode?: cc.Node }): void {
        if (
            !data ||
            (data.destNode && data.destNode !== this.pointFlight?.destNode) ||
            !Number.isFinite(data.point) ||
            !Number.isFinite(data.previousPoint) ||
            data.point <= data.previousPoint ||
            !this.canOperate()
        )
            return;
        void this.playFeedbackSound(SoundID.shouqian, 800, 'point');
    }

    private onFlyRewardComplete(data?: {
        point?: number;
        previousPoint?: number;
        arrivalFeedback?: boolean;
        destNode?: cc.Node;
    }): void {
        const flight = this.pointFlight;
        if (!flight || flight.phase !== 'flying' || (data?.destNode && data.destNode !== flight.destNode)) return;
        if (!this.canOperate()) {
            this.stopPointFlight();
            return;
        }
        const newPoint = typeof data?.point === 'number' ? data.point : this.model.getPoint();
        this.actionHelp.playOneShotFx({
            target: flight.destNode,
            prefab: this.fxXingGuangZhaKaiPrefab,
            clip: ArtPath['FX_xingguangzhakai'].clip,
        });

        const previousPoint = typeof data?.previousPoint === 'number' ? data.previousPoint : this.displayedPoint;

        if (typeof data?.previousPoint === 'number') {
            for (const d of this.normalReward) {
                if (!this.isRewardUnlocked(d, data.previousPoint) && this.isRewardUnlocked(d, newPoint)) {
                    this._starBurstPlayedRewardIds.delete(d.id);
                }
            }
        }

        this.refreshItems(newPoint);
        this.animatePointProgress(previousPoint, newPoint, data?.arrivalFeedback === true);
        if (flight.boxScroll) return;

        const scrollView = this.getChildByUrl('bg/rewardScrollView')?.getComponent(cc.ScrollView);
        if (!scrollView || !this.cloneItem) return;
        this.scrollRewardToCurrentPoint(scrollView, 1, newPoint);
    }

    public refreshPointProgress(point: number): void {
        this.displayedPoint = Math.floor(point);
        const levelLabel = this.getChildByUrl('bg/txz_title_02/txz_10/num').getComponent(cc.Label);
        const progressLabel = this.getChildByUrl('bg/txz_title_02/txz_15/percent').getComponent(cc.Label);
        const progressBar = this.getChildByUrl('bg/txz_title_02/txz_15/txz_16').getComponent(cc.Sprite);
        const lastReward = this.normalReward[this.normalReward.length - 1];
        if (lastReward && this.isRewardUnlocked(lastReward, point)) {
            this.curID = lastReward.id;
            levelLabel.string = `${this.curID}`;
            progressLabel.string = '已满级';
            progressBar.fillRange = 1;
            return;
        }

        const progress = this.model.getSeasonPointProgress(point);
        this.curID = Math.max(0, progress.level - 1);
        levelLabel.string = `${progress.level}`;
        progressLabel.string = `${Math.floor(progress.current)}/${progress.need}`;
        progressBar.fillRange = progress.need > 0 ? progress.current / progress.need : 0;
    }

    private animatePointProgress(fromPoint: number, toPoint: number, arrivalFeedback = false): void {
        if (!Number.isFinite(fromPoint) || !Number.isFinite(toPoint)) {
            this.stopPointFlight();
            return;
        }
        const flight = this.pointFlight;
        if (flight) flight.phase = 'filling';
        const render = (point: number): void => {
            this.refreshPointProgress(point);
            this.refreshRewardPercentForPoint(point);
            if (flight?.boxScroll) this.refreshBoxFill(point);
        };
        const startPoint = Math.max(0, fromPoint);
        const box = flight?.boxScroll ? this.getChildByUrl('bg/rewardScrollView/view/content/box') : null;
        const unlock = box?.getChildByName('mrrw_16').active && this.isInfiniteBoxUnlocked(toPoint);
        const lastReward = this.normalReward[this.normalReward.length - 1];
        // 同一笔积分可能跨过满级和宝箱门槛，先停在满级，进度条入场后再填剩余积分。
        const endPoint = unlock
            ? Math.max(startPoint, this.model.getSeasonRewardUnlockPoint(lastReward.id))
            : Math.max(0, toPoint);
        const finish = (): void => {
            if (!flight) return;
            if (unlock && box && this.isInfiniteBoxUnlocked()) {
                this.playBoxUnlock(box, () => {
                    if (this.pointFlight !== flight) return;
                    if (toPoint > endPoint) this.animatePointProgress(endPoint, toPoint, true);
                    else this.stopPointFlight();
                });
            } else if (endPoint > startPoint) {
                this.finishPointProgress(flight, endPoint);
            } else {
                this.stopPointFlight();
            }
        };
        cc.Tween.stopAllByTarget(this.pointProgressAnimationTarget);
        if (endPoint <= startPoint) {
            render(endPoint);
            finish();
            return;
        }

        const soundRange = `${startPoint}:${endPoint}`;
        const shouldSound = this.lastPointSoundRange !== soundRange;
        this.lastPointSoundRange = soundRange;
        const crossesTier = this.normalReward.some(
            reward => !this.isRewardUnlocked(reward, startPoint) && this.isRewardUnlocked(reward, endPoint),
        );
        if (shouldSound && !crossesTier && !arrivalFeedback) {
            void this.playFeedbackSound(SoundID.taskPer, 2500, 'point');
        }
        render(startPoint);
        // 跨多箱时每段动画只填到当前门槛，溢出积分在回包推进档位后再展示。
        const fillTo = flight?.boxScroll ? Math.min(endPoint, Math.max(startPoint, this.getCurBoxPoint())) : endPoint;
        this.pointProgressAnimationTarget.point = startPoint;
        cc.tween(this.pointProgressAnimationTarget)
            .to(
                0.5,
                { point: fillTo },
                {
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const point = start + (end - start) * ratio;
                        render(point);
                        return point;
                    },
                },
            )
            .call((): void => {
                if (flight && flight !== this.pointFlight) return;
                if (!this.canOperate()) {
                    this.stopPointFlight();
                    return;
                }
                render(endPoint);
                this.playNewlyUnlockedFx(endPoint);
                if (shouldSound && cc.isValid(this.node, true) && this.node.activeInHierarchy && crossesTier) {
                    void this.playFeedbackSound(SoundID.levelUp, 1200, 'point');
                }
                finish();
            })
            .start();
    }

    private finishPointProgress(flight: PointFlight, point: number): void {
        if (!flight.boxScroll || point < this.getCurBoxPoint()) {
            this.stopPointFlight();
            return;
        }
        const { infinite } = flight;
        if (!this.canAutoClaimBox(infinite)) {
            this.stopPointFlight();
            return;
        }
        flight.phase = 'shaking';
        const icon = this.getChildByUrl('bg/rewardScrollView/view/content/box/wjjfjl_tx_jhg01/wjjfjl_icon_box01');
        flight.cancelShake = this.actionHelp.playBoxShake(icon, (): void => {
            if (this.pointFlight !== flight) return;
            flight.cancelShake = undefined;
            this.stopPointFlight();
            if (this.canAutoClaimBox(infinite)) this.boxBtnEvent();
        });
    }

    private canAutoClaimBox(infinite: number): boolean {
        return (
            this.canOperate() &&
            infinite === this.model.getInfinite() &&
            this.isInfiniteBoxUnlocked() &&
            this.model.getPoint() >= this.getCurBoxPoint() &&
            UIUtil.isTopUIView(UIName.UISeasonMain) &&
            !UIUtil.hasActiveGuideUIView()
        );
    }

    private async playFeedbackSound(sound: string, cooldownMs: number, group: 'reward' | 'point'): Promise<void> {
        if (!cc.isValid(this.node, true) || !this.node.activeInHierarchy) return;
        const now = Date.now();
        const previous = this.feedbackSounds.get(group);
        // 积分组的连续同类反馈按冷却合并；不同阶段替换旧声音，不排队补播。
        if (cooldownMs > 0 && previous && previous.sound === sound && now - previous.time < cooldownMs) return;
        if (previous && previous.audioId >= 0) SoundManager.Instance.StopEffect(previous.audioId);
        const current = { sound, time: now, audioId: -1 };
        this.feedbackSounds.set(group, current);
        const audioId = await SoundManager.Instance.PlaySound(sound);
        if (
            this.feedbackSounds.get(group) !== current ||
            !cc.isValid(this.node, true) ||
            !this.node.activeInHierarchy
        ) {
            if (audioId >= 0) SoundManager.Instance.StopEffect(audioId);
            return;
        }
        current.audioId = audioId;
    }

    private queueRewardFeedbackSound(sound: string, intervalMs: number): void {
        if (!cc.isValid(this.node, true) || !this.node.activeInHierarchy) return;
        this.rewardFeedbackQueue.push({ sound, intervalMs });
        this.playNextRewardFeedbackSound();
    }

    private playNextRewardFeedbackSound(): void {
        if (this.rewardFeedbackQueueRunning) return;
        if (!cc.isValid(this.node, true) || !this.node.activeInHierarchy) {
            this.rewardFeedbackQueue.length = 0;
            return;
        }

        const next = this.rewardFeedbackQueue.shift();
        if (!next) return;

        const generation = this.rewardFeedbackQueueGeneration;
        this.rewardFeedbackQueueRunning = true;
        const scheduleNext = (): void => {
            if (generation !== this.rewardFeedbackQueueGeneration) return;
            if (!cc.isValid(this.node, true) || !this.node.activeInHierarchy) {
                this.rewardFeedbackQueue.length = 0;
                this.rewardFeedbackQueueRunning = false;
                return;
            }
            this.scheduleOnce(this.rewardFeedbackQueueTick, next.intervalMs / 1000);
        };
        void this.playFeedbackSound(next.sound, 0, 'reward').then(scheduleNext, scheduleNext);
    }

    private stopFeedbackSounds(): void {
        this.rewardFeedbackQueueGeneration++;
        this.unschedule(this.rewardFeedbackQueueTick);
        this.rewardFeedbackQueue.length = 0;
        this.rewardFeedbackQueueRunning = false;
        this.feedbackSounds.forEach(feedback => {
            if (feedback.audioId >= 0) SoundManager.Instance.StopEffect(feedback.audioId);
        });
        this.feedbackSounds.clear();
    }

    protected onDisable(): void {
        super.onDisable();
        this.stopPointFlight();
        this.cancelBoxContinuation?.();
        this.boxRequestId = undefined;
        this.hideBoxPreview();
        this.stopFeedbackSounds();
    }

    private refreshRewardPercentForPoint(point: number = this.model.getPoint()): void {
        const reachedLevel = Math.max(0, this.model.getSeasonPointProgress(point).level - 1);
        this.refreshRewardPercent(reachedLevel);
    }

    private playNewlyUnlockedFx(newPoint: number): void {
        if (!this.fxShuLanWanChengPrefab) return;

        const itemsParent = this.getChildByUrl('bg/rewardScrollView/view/content/items');
        if (!itemsParent) return;

        for (let i = 0; i < this.normalReward.length; i++) {
            const d = this.normalReward[i];
            if (!d) continue;

            // 新解锁：积分刚到阈值、未领取、且之前未播放过特效
            if (
                this.isRewardUnlocked(d, newPoint) &&
                !this.model.getTaskRewardState(d.id) &&
                !this._starBurstPlayedRewardIds.has(d.id)
            ) {
                this._starBurstPlayedRewardIds.add(d.id);
                const itemNode = itemsParent.children[i];
                if (!itemNode) continue;

                // 在 free/copy 上播放，奖励图标在特效完成后再显示
                const freeRoot = itemNode.getChildByName('free');
                const freeButtonNode = freeRoot?.getChildByName('get');
                if (freeRoot && freeButtonNode) {
                    this.actionHelp.playStarBurstFx({
                        target: freeRoot,
                        prefab: this.fxShuLanWanChengPrefab,
                        scale: 1,
                    });
                }

                // 在 txz_11 上播放
                const txz_11 = itemNode.getChildByName('txz_11');
                if (txz_11) {
                    this.actionHelp.playStarBurstFx({
                        target: txz_11,
                        prefab: this.fxShuLanWanChengPrefab,
                        scale: 0.5,
                    });
                }
            }
        }
    }

    private scrollRewardToCurrentPoint(
        scrollView: cc.ScrollView,
        timeInSecond: number,
        point: number = this.model.getPoint(),
    ): void {
        if (!scrollView || this.normalReward.length <= 0) {
            return;
        }

        let targetIndex = -1;
        for (let i = 0; i < this.normalReward.length; i++) {
            if (this.isRewardUnlocked(this.normalReward[i], point)) {
                targetIndex = i;
            } else {
                break;
            }
        }

        if (targetIndex < 0) {
            return;
        }

        if (targetIndex === this.normalReward.length - 1) {
            scrollView.scrollToBottom(timeInSecond);
            return;
        }

        // 普通档位按行定位，避免尾部宝箱高度影响滚动距离。
        const layout = this.getChildByUrl('bg/rewardScrollView/view/content/items').getComponent(cc.Layout);
        const offset = targetIndex * (this.cloneItem.height + layout.spacingY);
        scrollView.scrollToOffset(cc.v2(0, offset), timeInSecond);
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    vipBtnEvent(): void {
        if (!this.canOperate()) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UISeasonVip);
    }

    private tryShowSeasonGuide(): void {
        if (this.model.getVip() <= 1) this.guideModel?.showGuideTrigger(GuideTriggerSeasonID);
    }

    private onSeasonTaskClosed(): void {
        this.scheduleOnce((): void => {
            if (this.canOperate() && this.model.getTask().some(task => task.cate === 2)) {
                this.guideModel?.showGuideTrigger(GuideTriggerSeasonSpecialTaskID);
            }
        }, 0);
    }

    boxBtnEvent(): void {
        if (!this.canOperate() || this.pointFlight || this.cancelBoxUnlock || this.cancelBoxContinuation) return;
        const reward = this.boxReward[this.getCurBoxIndex()];
        if (!reward) return;

        const needPoint = this.getCurBoxPoint();
        if (needPoint <= 0) return;
        if (!this.isInfiniteBoxUnlocked() || this.model.getPoint() < needPoint) {
            this.showBoxPreview(reward.rewards_vip);
            return;
        }

        this.hideBoxPreview();
        const requestId = this.model.netSeasonpassreward(reward.id, 2);
        if (requestId !== undefined) this.boxRequestId = requestId;
    }

    private createBoxPreview(): UIRewardBubbleUICtrl | undefined {
        const prefab = this.getPrefab(UIName.UIRewardBubble);
        if (!prefab) return;
        const bubble = cc.instantiate(prefab);
        bubble.parent = this.getChildByUrl('bg');
        const preview = bubble.addComponent(UIRewardBubbleUICtrl);
        preview.showRewards(false);
        return preview;
    }

    private showBoxPreview(rewards: Item[]): void {
        if (!this.boxPreview || !rewards?.length) {
            this.hideBoxPreview();
            return;
        }

        // 公共气泡找不到图标时会保留上一档的图片。
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        for (const reward of rewards) {
            const item = json.getItemData(reward.id);
            if (!item || !atlas.getSpriteFrame(item.res.toString(), item.document)) {
                this.hideBoxPreview();
                return;
            }
        }

        const box = this.getChildByUrl('bg/rewardScrollView/view/content/box');
        const icon = this.getChildByUrl('bg/rewardScrollView/view/content/box/wjjfjl_tx_jhg01/wjjfjl_icon_box01');
        this.boxPreview.node.scale = box.scale;
        this.boxPreview.showRewards(true, rewards, icon.convertToWorldSpaceAR(cc.v2(0, 0)));
        this.boxPreviewVisible = true;
    }

    private onBoxPreviewTouchEnd(event: cc.Event.EventTouch): void {
        if (!this.boxPreviewVisible) return;
        let target: cc.Node | null = event.target;
        while (target && target !== this.node) {
            if (target === this.boxPreview?.node || target.getComponent(cc.Button)) return;
            target = target.parent;
        }
        this.hideBoxPreview();
    }

    private onUIViewOpened(data: { pathName: string }): void {
        if (data.pathName !== UIName.UISeasonMain) this.hideBoxPreview();
    }

    private hideBoxPreview(): void {
        if (!this.boxPreviewVisible) return;
        this.boxPreview?.showRewards(false);
        this.boxPreviewVisible = false;
    }

    protected onDestroy(): void {
        this.node.off(cc.Node.EventType.TOUCH_END, this.onBoxPreviewTouchEnd, this, true);
        this.getChildByUrl('bg/rewardScrollView')?.off('scrolling', this.hideBoxPreview, this);
        this.stopPointFlight();
        this.cancelBoxContinuation?.();
        this.stopFeedbackSounds();
        super.onDestroy();
    }

    private isRewardUnlocked(reward: TBSeasonReward, point: number = this.model.getPoint()): boolean {
        return point >= this.model.getSeasonRewardUnlockPoint(reward.id);
    }

    private canClaimReward(reward: TBSeasonReward, rewardType: 0 | 2): boolean {
        if (!this.isRewardUnlocked(reward)) {
            return false;
        }
        if (rewardType === 0) {
            return !this.model.getTaskRewardState(reward.id);
        }
        return this.model.getVip() > 0 && !this.model.getTaskVipRewardState(reward.id);
    }
}
