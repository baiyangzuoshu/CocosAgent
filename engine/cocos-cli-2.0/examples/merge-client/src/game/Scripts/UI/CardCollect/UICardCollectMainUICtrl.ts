import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import TableView from '../../../FrameWork/ui/TableView';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import {
    ServiceName,
    CardCollectAlbumUpgradeEnabled,
    GuideType,
    HintType,
    ModelName,
    SoundID,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import type { CardGroupRuntimeConfig } from '../../DataModel/CardCollectDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import SDKAdapter from '../../SDKAdapter';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { SpriteAtlasRetention } from '../../Service/SpriteAtlasService';
import { type TableViewItem } from '../../Config/types';
import UICommonHintUICtrl from '../Common/UICommonHintUICtrl';
import UICommonItemUICtrl from '../Common/UICommonItemUICtrl';
import UICommonTimerUICtrl from '../Common/UICommonTimerUICtrl';
import GuideCommonHost from '../Guide/GuideCommonHost';
import UICardGroupCellUICtrl from './UICardGroupCellUICtrl';
import type { CardCollectResetData } from './UICardCollectResetUICtrl';
import UIUtil, { type HiddenUIViewHandle } from '../Util/UIUtil';
import type UIOpenResources from '../Util/UIOpenResources';

export default class UICardCollectMainUICtrl extends UIComponent {
    public static prepareView(view: cc.Node): void {
        const root = view.getChildByName('root');
        if (!root) throw new Error('Card Collect main root is unavailable');
        root.active = false;
    }

    public static async prepareResources(
        _data: { callBack?: string } | undefined,
        resources: UIOpenResources,
    ): Promise<void> {
        await Promise.all([
            ServiceLocator.get<IJsonService>(ServiceName.Json).loadCardCollectJson(),
            resources.loadPrefab(UIName.UICardCollectMain),
            resources.loadPrefab(UIName.UICardGroupCell),
            resources.loadPrefab(UIName.UICommonTimer),
            resources.loadPrefab(UIName.UICommonItem),
            resources.loadPrefab(UIName.UICommonHint),
        ]);
    }

    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;
    private callBack: string = '';
    private tableView?: TableView;
    private itemTemplate!: cc.Node;
    private titleNd!: cc.Node;
    private cardListBottom: number = 0;

    private rowCount = 3;

    private progressNode!: cc.Node;
    private progressLabel!: cc.Label;
    private progressBar!: cc.Sprite;

    private rewardsNode!: cc.Node;

    private completeNode!: cc.Node;
    private legacyCompleteNode!: cc.Node;
    private notCompleteNode!: cc.Node;

    private hintNode!: cc.Node;
    private hintCtrl!: UICommonHintUICtrl;

    private ctrls: UICardGroupCellUICtrl[] = [];

    private objectTweens: cc.Tween[] = [];
    private enterAnimationPositions: Map<cc.Node, number> = new Map();
    private isRestartRefreshing: boolean = false;
    private pendingRestartRefresh?: string;
    private lastRestartRefresh: string = '';
    private hasFinishedFirstEntry: boolean = false;

    private mainAsset!: MainAsset;

    private guideHost!: GuideCommonHost;

    private isClosing = false;
    private isReady: boolean = false;
    private isResetButtonEntering: boolean = false;
    private hiddenMainView?: HiddenUIViewHandle;
    private resourceState = {
        generation: 0,
    };
    private groupAtlasRetention?: SpriteAtlasRetention;
    private cancelInitialization?: () => void;

    onLoad(): void {
        super.onLoad();
        this.adaptCardLayout();

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.guideHost = this.node.getComponent(GuideCommonHost) || this.node.addComponent(GuideCommonHost);

        this.titleNd = this.getChildByUrl('root/titleNode/title');

        this.progressNode = this.getChildByUrl('root/progressNode');
        this.progressBar = this.getChildByUrl('root/progressNode/progressBar').getComponent(cc.Sprite);
        this.progressLabel = this.getChildByUrl('root/progressNode/progressLabel').getComponent(cc.Label);

        this.rewardsNode = this.getChildByUrl('root/rewardNode/rewards');
        const rewardsBatchItems =
            this.rewardsNode.getComponent(BatchItems2x) || this.rewardsNode.addComponent(BatchItems2x);
        rewardsBatchItems.itemDepth = 1;
        rewardsBatchItems.viewportCulling = false;

        this.completeNode = this.getChildByUrl('root/rewardNode/compileNode');
        this.legacyCompleteNode = this.getChildByUrl('root/rewardNode/legacyCompileNode');
        this.notCompleteNode = this.getChildByUrl('root/rewardNode/notCompileNode');

        this.hintNode = this.getChildByUrl('root/shopBtn/hintNode');

        this.AddButtonListener('root/shopBtn', this.onClickShopBtn, this);
        this.AddButtonListener('root/closeBtn', this.onClickClose, this);
        this.AddButtonListener('root/descBtn', this.onClickDescBtn, this);
        this.AddButtonListener('root/rewardNode/compileNode/resetBtn', this.onClickResetBtn, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(
            UIEventName.UICardCollect_getCardCollectionInfoSuccess,
            this.onGetCardCollectionInfoSuccess,
            this,
        );
        this.addUIEventListener(UIEventName.UICardCollect_refreshAfterRestart, this.onRefreshAfterRestart, this);
        this.addUIEventListener(UIEventName.UICardCollect_getCardCollectionRestartSuccess, this.onRestartSuccess, this);

        this.addUIEventListener(
            UIEventName.UICardCollect_getCardCollectionStationSuccess,
            this.onGetCardCollectionStationSuccess,
            this,
        );
        this.addUIEventListener(
            UIEventName.UICardCollect_getCardCollectionReadSuccess,
            this.onGetCardCollectionReadSuccess,
            this,
        );
    }

    private adaptCardLayout(): void {
        const scrollNode = this.getChildByUrl('root/ScrollView');
        const frameSize = cc.view.getFrameSize();
        const designSize = util.getDesignSize();
        const realHeight = (designSize.width * frameSize.height) / frameSize.width;
        const isPortrait = realHeight > designSize.width;
        const bottomOffset = isPortrait ? Math.max(0, (designSize.height - realHeight) / 2) : 0;
        const topOffset = isPortrait ? bottomOffset - 100 : 0;

        this.cardListBottom = scrollNode.y - scrollNode.height * scrollNode.anchorY + bottomOffset;
        for (const path of [
            'root/titleNode',
            'root/timerNode',
            'root/closeBtn',
            'root/descBtn',
            'root/rewardNode',
            'root/progressNode',
            'root/shopBtn',
        ]) {
            this.getChildByUrl(path).y -= topOffset;
        }
    }

    private async initializeView(resourceGeneration: number): Promise<void> {
        await this.retainGroupSpriteAtlases(resourceGeneration);
        if (!this.isResourceStateValid(resourceGeneration)) {
            return;
        }

        await Promise.all([
            this.initItemTemplate(resourceGeneration),
            this.initTimerNode(resourceGeneration),
            this.initHintNode(resourceGeneration),
        ]);
        if (!this.isResourceStateValid(resourceGeneration)) {
            return;
        }

        this.isReady = true;
        await this.updateUI(resourceGeneration);
        if (!this.isResourceStateValid(resourceGeneration)) {
            return;
        }

        await this.guideHost.tryPrepareGuide({
            id: GuideType.CardCollect,
            subId: 2,
            showImmediately: false,
        });
        if (!this.isResourceStateValid(resourceGeneration)) {
            return;
        }

        this.getChildByUrl('root').active = true;
        this.avoidMenuButtonOverlap();
        this.playEnterAnimation((): void => this.finishFirstEntry());
    }

    private avoidMenuButtonOverlap(): void {
        const sdkAdapter = SDKAdapter.getInstance();
        const menuButtonRect = sdkAdapter.HLDDZ_getMenuButtonBoundingClientRect();
        if (!menuButtonRect) return;

        const frameSize = cc.view.getFrameSize();
        if (frameSize.width <= 0 || frameSize.height <= 0) return;
        const designSize = util.getDesignSize();
        const realHeight = util.clamp(
            (designSize.width * frameSize.height) / frameSize.width,
            designSize.height,
            designSize.height * 2,
        );
        const root = this.getChildByUrl('root');
        const closeBtn = this.getChildByUrl('root/closeBtn');
        UIUtil.avoidMenuButtonOverlapByMovingTop({
            topNode: root,
            targetNode: closeBtn,
            moveNodes: [closeBtn, this.getChildByUrl('root/descBtn')],
            menuButtonRect,
            screenInfo: sdkAdapter.HLDDZ_getScreenInfo(),
            realHeight,
            moveDirection: 'down',
            verticalClearance: 0,
        });
    }

    private finishFirstEntry(): void {
        if (this.hasFinishedFirstEntry || this.isClosing || !cc.isValid(this.node) || !this.node.activeInHierarchy)
            return;
        this.hasFinishedFirstEntry = true;
        this.hideMainView();
        this.preloadGroupResources();
        this.guideHost.showGuide();
        this.flushRestartRefresh();
    }

    private async retainGroupSpriteAtlases(resourceGeneration: number): Promise<void> {
        const documents = this.model.getCardGroupSpriteAtlasDocuments();
        let retention: SpriteAtlasRetention | undefined;
        try {
            retention = await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).retainSpriteAtlasBatch(
                documents,
            );
            if (!this.isResourceStateValid(resourceGeneration)) {
                return;
            }

            this.groupAtlasRetention = retention;
            retention = undefined;
        } finally {
            retention?.release();
        }
    }

    private isResourceStateValid(resourceGeneration: number): boolean {
        return (
            this.resourceState.generation === resourceGeneration &&
            !this.isClosing &&
            cc.isValid(this, true) &&
            cc.isValid(this.node, true)
        );
    }

    private releaseRetainedGroupSpriteAtlases(): void {
        this.groupAtlasRetention?.release();
        this.groupAtlasRetention = undefined;
    }

    private preloadGroupResources(): void {
        void Promise.all([
            this.mainAsset.registerPrefab(UIName.UICardCollectGroup),
            this.mainAsset.registerPrefab(UIName.UICardPageNode),
        ]);
    }

    private async initTimerNode(resourceGeneration: number): Promise<void> {
        const timerNode = this.getChildByUrl('root/timerNode');
        if (!timerNode) {
            return;
        }

        const itemPrefab = await this.mainAsset.getPrefab(UIName.UICommonTimer);
        if (!this.isResourceStateValid(resourceGeneration)) return;
        if (!itemPrefab) {
            throw new Error('Card Collect timer prefab is unavailable');
        }

        const node = cc.instantiate(itemPrefab);
        if (!node) {
            return;
        }

        node.parent = timerNode;

        const timerCtrl = node.addComponent(UICommonTimerUICtrl);
        if (timerCtrl) {
            timerCtrl.initData({ deadline: this.model.getEndTime() });
        }
    }

    private playEnterAnimation(onComplete?: () => void): void {
        this.clearTweens();
        this.enterAnimationPositions.forEach((y: number, node: cc.Node): void => {
            if (cc.isValid(node)) node.y = y;
        });
        let pendingAnimationCount = 0;
        let schedulingFinished = false;
        let callbackInvoked = false;
        const tryComplete = (): void => {
            if (!schedulingFinished || pendingAnimationCount > 0 || callbackInvoked || !cc.isValid(this.node)) {
                return;
            }
            callbackInvoked = true;
            onComplete?.();
        };
        const createAnimationDone = (): (() => void) => {
            pendingAnimationCount++;
            let completed = false;
            return () => {
                if (completed) {
                    return;
                }
                completed = true;
                pendingAnimationCount--;
                tryComplete();
            };
        };

        // 背景逐渐显示
        const bg = this.getChildByUrl('root/bg');
        if (bg) {
            const animationDone = createAnimationDone();
            bg.opacity = 0;
            this.objectTweens.push(cc.tween(bg).to(0.2, { opacity: 255 }).call(animationDone).start());
        }

        const titleNode = this.getChildByUrl('root/titleNode');
        const closeBtn = this.getChildByUrl('root/closeBtn');
        const descBtn = this.getChildByUrl('root/descBtn');
        const timeNode = this.getChildByUrl('root/timerNode');
        const offsetY = 200;

        const nodeConfigs = [
            {
                node: titleNode,
                posY: titleNode?.y ?? 0,
            },
            {
                node: closeBtn,
                posY: closeBtn?.y ?? 0,
            },
            {
                node: descBtn,
                posY: descBtn?.y ?? 0,
            },
            {
                node: timeNode,
                posY: timeNode?.y ?? 0,
            },
        ];
        for (const config of nodeConfigs) {
            const node = config.node;
            if (!node) continue;
            this.enterAnimationPositions.set(node, config.posY);
            UIUtil.setNodeOpacity(node, 0);
            node.y = config.posY + offsetY;
        }

        // 标题动画
        const titleAnimationDone = createAnimationDone();
        const progress = { per: 0 };
        const enterTween = cc
            .tween(progress)
            .delay(0.2)
            .to(
                0.2,
                { per: 1 },
                {
                    // easing: "easeOut",
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const v = start + (end - start) * ratio;
                        // 更新位置和透明度
                        for (const config of nodeConfigs) {
                            const node = config.node;
                            if (node) {
                                UIUtil.setNodeOpacity(node, 255 * v);
                                node.y = config.posY + (1 - v) * offsetY;
                            }
                        }
                        return v;
                    },
                },
            )
            .call(titleAnimationDone)
            .start();

        this.objectTweens.push(enterTween);

        // 播放奖励背景动画
        const rewardStateNode = this.completeNode.active
            ? this.completeNode
            : this.legacyCompleteNode.active
              ? this.legacyCompleteNode
              : this.notCompleteNode;
        const rewardBg = rewardStateNode.getChildByName('bg');
        if (rewardBg) {
            const animationDone = createAnimationDone();
            const rewardBgPosY = rewardBg.y;
            this.enterAnimationPositions.set(rewardBg, rewardBgPosY);
            UIUtil.setNodeOpacity(rewardBg, 0);
            rewardBg.y = rewardBgPosY + 100;
            this.objectTweens.push(
                cc
                    .tween(rewardBg)
                    .delay(0.2)
                    .to(0.2, { opacity: 100, y: rewardBgPosY - 50 })
                    .to(0.2, { opacity: 255, y: rewardBgPosY })
                    .call(animationDone)
                    .start(),
            );
        }

        // 奖励标题动画
        const rewardTitle = rewardStateNode.getChildByName('title');
        if (rewardTitle) {
            const animationDone = createAnimationDone();
            UIUtil.setNodeOpacity(rewardTitle, 0);
            this.objectTweens.push(
                cc.tween(rewardTitle).delay(0.4).to(0.2, { opacity: 255 }).call(animationDone).start(),
            );
        }

        // 奖励动画
        const rewards = this.rewardsNode;
        if (rewards?.active) {
            const animationDone = createAnimationDone();
            rewards.scale = 0;
            UIUtil.setNodeOpacity(rewards, 0);
            const progress = { per: 0 };
            const enterTween = cc
                .tween(progress)
                .delay(0.4)
                .to(
                    0.2,
                    { per: 1 },
                    {
                        progress: (...data: [number, number, number, number]) => {
                            const [start, end, _current, ratio] = data;
                            const v = start + (end - start) * ratio;
                            rewards.scale = v;
                            UIUtil.setNodeOpacity(rewards, 255 * v);
                            return v;
                        },
                    },
                )
                .call(animationDone)
                .start();

            this.objectTweens.push(enterTween);
        }

        // 升级／重置按钮与已完成标题同步淡入。
        const resetBtn = this.getChildByUrl('root/rewardNode/compileNode/resetBtn');
        if (CardCollectAlbumUpgradeEnabled && this.completeNode.active && resetBtn) {
            const animationDone = createAnimationDone();
            this.isResetButtonEntering = true;
            resetBtn.getComponent(cc.Button).interactable = false;
            UIUtil.setNodeOpacity(resetBtn, 0);
            const progress = { per: 0 };
            const enterTween = cc
                .tween(progress)
                .delay(0.4)
                .to(
                    0.2,
                    { per: 1 },
                    {
                        progress: (...data: [number, number, number, number]): number => {
                            const [start, end, _current, ratio] = data;
                            const value = start + (end - start) * ratio;
                            UIUtil.setNodeOpacity(resetBtn, 255 * value);
                            return value;
                        },
                    },
                )
                .call(() => {
                    this.isResetButtonEntering = false;
                    resetBtn.getComponent(cc.Button).interactable =
                        !this.isClosing && this.model.isAllCompleted() && this.model.canRestart;
                    animationDone();
                })
                .start();
            this.objectTweens.push(enterTween);
        }

        // 进度动画
        const progressNode = this.getChildByUrl('root/progressNode');
        if (progressNode) {
            const animationDone = createAnimationDone();
            progressNode.scale = 0;
            UIUtil.setNodeOpacity(progressNode, 0);
            const progress = { per: 0 };
            const enterTween = cc
                .tween(progress)
                .delay(0.4)
                .to(
                    0.2,
                    { per: 1.1 },
                    {
                        progress: (...data: [number, number, number, number]) => {
                            const [start, end, _current, ratio] = data;
                            const v = start + (end - start) * ratio;
                            progressNode.scale = v;
                            UIUtil.setNodeOpacity(progressNode, 200 * ratio);
                            return v;
                        },
                    },
                )
                .to(
                    0.1,
                    { per: 1 },
                    {
                        progress: (...data: [number, number, number, number]) => {
                            const [start, end, _current, ratio] = data;
                            const v = start + (end - start) * ratio;
                            progressNode.scale = v;
                            UIUtil.setNodeOpacity(progressNode, 200 + 55 * ratio);
                            return v;
                        },
                    },
                )
                .call(animationDone)
                .start();

            this.objectTweens.push(enterTween);
        }

        // 商店按钮动画
        const shopBtn = this.getChildByUrl('root/shopBtn');
        if (shopBtn) {
            const animationDone = createAnimationDone();
            const posY = shopBtn.y;
            this.enterAnimationPositions.set(shopBtn, posY);
            shopBtn.y = posY - 260;
            this.objectTweens.push(
                cc
                    .tween(shopBtn)
                    .delay(0.2)
                    .to(0.2, { y: posY + 50 })
                    .to(0.2, { y: posY })
                    .call(animationDone)
                    .start(),
            );
        }

        // 滚动列表动画
        for (let i = 0; i < this.ctrls.length; i++) {
            const ctrl = this.ctrls[i];
            if (!ctrl) continue;

            const index = Math.floor(i / this.rowCount);
            UIUtil.setNodeOpacity(ctrl.node, 0);
            ctrl.playEnterAnimation(0.7 + index * 0.2, createAnimationDone());
        }

        schedulingFinished = true;
        tryComplete();
    }

    private onGetCardCollectionStationSuccess(): void {
        this.updateHint();
    }

    private onGetCardCollectionReadSuccess(): void {
        this.updateCardGroupCtrls();
    }

    private onGetCardCollectionInfoSuccess(): void {
        if (!this.isReady || this.isClosing || this.isRestartRefreshing) return;
        const resourceGeneration = this.resourceState.generation;
        void this.updateUI(resourceGeneration).catch((error: unknown): void => {
            if (!this.isResourceStateValid(resourceGeneration)) return;
            console.error('Card Collect state refresh failed', error);
            this.closeUI();
        });
    }

    private onRestartSuccess(): void {
        const hasConfirmation = [UIName.UICardCollectReset, UIName.UICardCollectResetTip].some(
            (name: string): boolean => {
                const view = UIManager.Instance.GetUIView(name);
                return !!view && cc.isValid(view, true);
            },
        );
        if (!hasConfirmation) this.onRefreshAfterRestart();
    }

    private onRefreshAfterRestart(): void {
        if (this.isClosing || !this.model.isOpen()) return;
        const round = `${this.model.season}:${this.model.albumRound}`;
        if (this.lastRestartRefresh === round) return;
        this.pendingRestartRefresh = round;
        this.flushRestartRefresh();
    }

    private flushRestartRefresh(): void {
        if (
            !this.pendingRestartRefresh ||
            this.isClosing ||
            !this.isReady ||
            !this.hasFinishedFirstEntry ||
            this.isRestartRefreshing
        )
            return;
        const round = this.pendingRestartRefresh;
        this.pendingRestartRefresh = undefined;
        if (!this.model.isOpen() || round !== `${this.model.season}:${this.model.albumRound}`) return;
        this.lastRestartRefresh = round;
        this.isRestartRefreshing = true;
        const resourceGeneration = this.resourceState.generation;
        void this.refreshAfterRestart(resourceGeneration).catch((error: unknown): void => {
            if (!this.isResourceStateValid(resourceGeneration)) return;
            console.error('Card Collect restart refresh failed', error);
            this.closeUI();
        });
    }

    private async refreshAfterRestart(resourceGeneration: number): Promise<void> {
        const root = this.getChildByUrl('root');
        root.active = false;
        this.clearTweens();
        this.isResetButtonEntering = false;
        await this.updateUI(resourceGeneration);
        if (!this.isResourceStateValid(resourceGeneration)) return;
        const timerNode = this.getChildByUrl('root/timerNode');
        for (const node of timerNode.children) {
            node.getComponent(UICommonTimerUICtrl)?.initData({ deadline: this.model.getEndTime() });
        }
        root.active = true;
        this.playEnterAnimation((): void => {
            if (!this.isResourceStateValid(resourceGeneration)) return;
            this.isRestartRefreshing = false;
            this.finishFirstEntry();
            this.flushRestartRefresh();
        });
    }

    private async initItemTemplate(resourceGeneration: number): Promise<void> {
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
        const itemPrefab = await this.mainAsset.getPrefab(UIName.UICardGroupCell);
        if (!this.isResourceStateValid(resourceGeneration)) return;
        if (!itemPrefab) {
            throw new Error('Card Collect group prefab is unavailable');
        }

        for (let i = 0; i < this.rowCount; i++) {
            const item = cc.instantiate(itemPrefab);
            if (item) {
                item.active = true;
                item.scale = 0.72;
                this.itemTemplate.addChild(item);
            }
        }
    }

    private async updateUI(resourceGeneration: number): Promise<void> {
        this.updateTitle();
        this.updateCompleteNode();
        this.refreshCardGroupList();
        this.updateProgress();
        await this.updateRewards(resourceGeneration);
        if (!this.isResourceStateValid(resourceGeneration)) return;
        this.updateHint();
    }

    private updateTitle() {
        if (!this.titleNd || !cc.isValid(this.titleNd)) {
            return;
        }

        const activityConfig = this.model.getActivityGroupConfig();
        if (!activityConfig) {
            return;
        }

        UIUtil.setLabelString(this.titleNd, activityConfig['name'] || '');
    }

    private updateProgress(): void {
        const total = this.model.getCardSlotCount();
        const collected = this.model.getCollectedTypeCount();

        const per = Math.max(Math.min(collected / total, 1), 0);

        this.progressBar.fillRange = per;
        this.progressLabel.string = `${collected}/${total}`;
    }

    private async updateRewards(resourceGeneration: number): Promise<void> {
        const itemPrefab = await this.mainAsset.getPrefab(UIName.UICommonItem);
        if (!this.isResourceStateValid(resourceGeneration)) return;
        if (!itemPrefab) {
            throw new Error('Card Collect reward prefab is unavailable');
        }

        this.rewardsNode.removeAllChildren();
        const canRestart = CardCollectAlbumUpgradeEnabled && this.model.isAllCompleted() && this.model.canRestart;
        const rewards = canRestart ? (this.model.getWholeGroup()?.update_reward ?? []) : this.model.getFinalReward();
        for (const reward of rewards) {
            const item = cc.instantiate(itemPrefab);
            if (item) {
                item.parent = this.rewardsNode;
                const ctrl = item.addComponent(UICommonItemUICtrl);
                if (ctrl) {
                    ctrl.initData({ id: reward.id, num: reward.num });
                }
            }
        }

        this.rewardsNode.getComponent(BatchItems2x)?.refresh();
    }

    private updateCompleteNode(): void {
        const allCompleted = this.model.isAllCompleted();
        this.completeNode.active = allCompleted && CardCollectAlbumUpgradeEnabled;
        this.legacyCompleteNode.active = allCompleted && !CardCollectAlbumUpgradeEnabled;
        this.notCompleteNode.active = !allCompleted;
        this.progressNode.active = !allCompleted;
        const resetBtn = this.getChildByUrl('root/rewardNode/compileNode/resetBtn');
        resetBtn.active = CardCollectAlbumUpgradeEnabled;
        resetBtn.getComponent(cc.Button).interactable =
            CardCollectAlbumUpgradeEnabled &&
            !this.isClosing &&
            !this.isResetButtonEntering &&
            allCompleted &&
            this.model.canRestart;
        this.rewardsNode.active = CardCollectAlbumUpgradeEnabled || !allCompleted;
        if (!CardCollectAlbumUpgradeEnabled) {
            const rewardsAnchor = this.notCompleteNode.getChildByName('rewardsAnchor');
            const listTopAnchor = this.notCompleteNode.getChildByName('listTopAnchor');
            if (!rewardsAnchor || !listTopAnchor) {
                throw new Error('Card Collect layout anchors are unavailable');
            }
            this.rewardsNode.parent = rewardsAnchor;
            this.rewardsNode.setPosition(0, 0);
            this.updateCardListLayout(listTopAnchor);
            return;
        }
        const rewardStateNode = allCompleted ? this.completeNode : this.notCompleteNode;
        const rewardsAnchor = rewardStateNode.getChildByName('rewardsAnchor');
        const listTopAnchor = rewardStateNode.getChildByName('listTopAnchor');
        const shopAnchor = rewardStateNode.getChildByName('shopAnchor');
        if (!rewardsAnchor || !listTopAnchor || !shopAnchor) {
            throw new Error('Card Collect layout anchors are unavailable');
        }

        this.rewardsNode.parent = rewardsAnchor;
        this.rewardsNode.setPosition(0, 0);
        UIUtil.setLabelString(
            resetBtn.getChildByName('New Node'),
            this.model.isUpgradedAlbum ? '重集卡册' : '升级卡册',
        );
        UIUtil.setLabelString(
            this.getChildByUrl('root/rewardNode/compileNode/title'),
            this.model.isUpgradedAlbum
                ? '卡册已集齐，重集卡册可再次收集并获得奖励！'
                : '卡册已集齐，升级卡册再次完成收集可获得更丰厚奖励！',
        );

        this.updateCardListLayout(listTopAnchor);
        const shopBtn = this.getChildByUrl('root/shopBtn');
        const shopWorldPosition = shopAnchor.convertToWorldSpaceAR(cc.v2(0, 0));
        shopBtn.setPosition(shopBtn.parent.convertToNodeSpaceAR(shopWorldPosition));
        this.enterAnimationPositions.set(shopBtn, shopBtn.y);
    }

    private updateCardListLayout(listTopAnchor: cc.Node): void {
        const scrollNode = this.getChildByUrl('root/ScrollView');
        const scrollView = scrollNode.getComponent(cc.ScrollView);
        const viewNode = scrollView.content.parent;
        const listTopWorldPosition = listTopAnchor.convertToWorldSpaceAR(cc.v2(0, 0));
        const listTop = scrollNode.parent.convertToNodeSpaceAR(listTopWorldPosition).y;
        const height = listTop - this.cardListBottom;
        if (height <= 0) {
            throw new Error('Card Collect list anchor must be above the list bottom');
        }

        scrollView.stopAutoScroll();
        scrollNode.height = height;
        scrollNode.y = this.cardListBottom + height * scrollNode.anchorY;
        viewNode.height = height;
        viewNode.y = height * (viewNode.anchorY - scrollNode.anchorY);
        scrollView.content.y = height * (1 - viewNode.anchorY);
    }

    private updateHint() {
        if (this.hintCtrl) {
            this.hintCtrl.updateNumber(this.model.hasExchangeRedPoint() ? 1 : 0);
        }
    }

    private async initHintNode(resourceGeneration: number): Promise<void> {
        const itemPrefab = await this.mainAsset.getPrefab(UIName.UICommonHint);
        if (!this.isResourceStateValid(resourceGeneration)) return;
        if (!itemPrefab) {
            throw new Error('Card Collect hint prefab is unavailable');
        }

        const hintNode = cc.instantiate(itemPrefab);
        if (hintNode) {
            hintNode.parent = this.hintNode;
            const ctrl = hintNode.addComponent(UICommonHintUICtrl);
            if (ctrl) {
                ctrl.initData({ type: HintType.Sprite, num: 0, isJump: true });
                this.hintCtrl = ctrl;
            }
        }
    }

    private clearContentItems(content: cc.Node, template: cc.Node): void {
        for (const child of content.children.slice()) {
            if (child === template) continue;
            child.destroy();
        }
    }

    private splitRows(data: CardGroupRuntimeConfig[]): CardGroupRuntimeConfig[][] {
        const rows: CardGroupRuntimeConfig[][] = [];
        for (let i = 0; i < data.length; i += this.rowCount) {
            rows.push(data.slice(i, i + this.rowCount));
        }
        return rows;
    }

    private bindCardGroupRow(cell: cc.Node, rowData: unknown): void {
        const row = Array.isArray(rowData) ? (rowData as CardGroupRuntimeConfig[]) : [];
        cell.active = true;

        for (let i = 0; i < this.rowCount; i++) {
            const slot = cell.children[i];
            if (!slot) continue;

            const item = row[i];
            slot.active = !!item;
            if (!item) continue;

            slot.name = item.id.toString();

            const ctrl = slot.getComponent(UICardGroupCellUICtrl) || slot.addComponent(UICardGroupCellUICtrl);
            if (ctrl) {
                this.updateCardGroupCellCtrl(ctrl, item.id);
                this.ctrls.push(ctrl);
            }
        }
    }

    private updateCardGroupCellCtrl(ctrl: UICardGroupCellUICtrl, id: number) {
        if (!ctrl) return;
        const isNew = this.model.isGroupNew(id);
        const isComplete = this.model.isGroupCompleted(id);
        const max = this.model.getGroupCardCount(id);
        const cur = this.model.getGroupCollectedTypeCount(id);
        ctrl.initData({ id, isNew, isComplete, cur, max });
    }

    private updateCardGroupCtrls() {
        for (const ctrl of this.ctrls) {
            this.updateCardGroupCellCtrl(ctrl, parseInt(ctrl.node.name, 10));
        }
    }

    private refreshCardGroupList() {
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
        this.ctrls = [];
        this.clearContentItems(scrollView.content, this.itemTemplate);

        this.tableView = this.tableView || scrollNode.getComponent(TableView) || scrollNode.addComponent(TableView);
        this.tableView.destroyEvent();
        const tableViewItem: TableViewItem = {
            scrollView,
            itemPrefab: this.itemTemplate,
            itemHeight: this.itemTemplate.height,
            spacingY: 3,
            diffY: 0,
        };

        const data = this.model.getCardGroupList();
        const rows = this.splitRows(data);
        this.tableView.initialize(tableViewItem, rows, {
            bindCallback: this.bindCardGroupRow.bind(this),
            clickCallback: () => {},
        });

        const batchItems =
            scrollView.content.getComponent(BatchItems2x) || scrollView.content.addComponent(BatchItems2x);
        batchItems.itemDepth = 2;
        batchItems.viewportCulling = true;
        batchItems.cullingPadding = 40;
        batchItems.refresh();
    }

    private closeUI(): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.guideHost?.closeGuide();

        this.restoreMainView();
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UICardCollectMain);
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
        });
    }

    private hideMainView(): void {
        if (this.isClosing || this.hiddenMainView) {
            return;
        }

        this.hiddenMainView = UIUtil.HideUIView(UIName.UIMain);
    }

    private restoreMainView(): void {
        const hiddenMainView = this.hiddenMainView;
        this.hiddenMainView = undefined;
        UIUtil.RestoreUIView(hiddenMainView);
    }

    public async initData(data?: { callBack?: string }): Promise<void> {
        this.callBack = data?.callBack ?? '';
        this.isReady = false;
        const resourceGeneration = ++this.resourceState.generation;
        const cancelled = new Promise<void>(resolve => {
            this.cancelInitialization = resolve;
        });
        try {
            await Promise.race([this.initializeView(resourceGeneration), cancelled]);
        } catch (error) {
            // 初始化失败后使仍在加载的分支失效，由开窗事务清理本次实例和队列。
            this.isClosing = true;
            this.resourceState.generation++;
            this.guideHost?.closeGuide();
            throw error;
        } finally {
            this.cancelInitialization = undefined;
        }
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UICardCollectMain, this.guideHost.hasGuide())) {
            return;
        }
        this.onClickClose();
    }

    private onClickClose(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private onClickDescBtn(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UICardCollectDesc);
    }

    private onClickResetBtn(): void {
        if (!CardCollectAlbumUpgradeEnabled) return;
        if (this.isClosing || this.isResetButtonEntering || !this.model.isAllCompleted() || !this.model.canRestart)
            return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const data: CardCollectResetData = { mode: this.model.isUpgradedAlbum ? 'reset' : 'upgrade' };
        this.emitUI(UIControllerName.UIController_UICardCollectReset, data);
    }

    private clearTweens(): void {
        for (const tween of this.objectTweens) {
            tween.stop();
        }
        this.objectTweens = [];
    }

    protected onDestroy(): void {
        this.resourceState.generation++;
        this.cancelInitialization?.();
        this.cancelInitialization = undefined;
        this.releaseRetainedGroupSpriteAtlases();
        this.restoreMainView();
        super.onDestroy();
        if (this.tableView) {
            this.tableView.destroyEvent();
        }
        this.clearTweens();
        this.enterAnimationPositions.clear();
    }

    private onClickShopBtn(_eventOrButton: cc.Event.EventCustom | cc.Button): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        // const target = ((eventOrButton as cc.Button).node || (eventOrButton as cc.Event.EventCustom).currentTarget) as cc.Node;
        this.emitUI(UIControllerName.UIController_UICardCollectShop);
    }
}
