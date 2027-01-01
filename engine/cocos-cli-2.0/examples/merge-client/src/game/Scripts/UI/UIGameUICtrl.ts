import { UIComponent } from '../../FrameWork/ui/UIComponent';
import BatchItems2x from '../../FrameWork/ui/BatchItems2x';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { util } from '../../FrameWork/Utils/util';
import { ServiceName, Items, LevelLock, ModelName, SeverIPs, LayerZIndex } from '../Config/Constant';
import { ActivityType, UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import GameCreate from '../Game/GameCreate';
import GameWork from '../Game/GameWork';
import { setOrderContentEntryActive } from '../Game/activityWork';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import DataManager from '../Manager/DataManager';
import type TaskDataModel from '../DataModel/TaskDataModel';
import UIAdminUICtrl from './UIAdminUICtrl';
import HttpManager from '../../FrameWork/manager/HttpManager';
import SDKAdapter from '../SDKAdapter';
import { type CommonRewardFlyItemArrivedData } from '../Config/types';
import UIUtil from './Util/UIUtil';

type PcBoardLayoutTarget = {
    node: cc.Node;
    position: cc.Vec2;
    scale: cc.Vec2;
};

export default class UIGameUICtrl extends UIComponent {
    gameWork!: GameWork;
    gameCreate!: GameCreate;
    private realHeight = 0;
    private pcBoardLayoutTargets?: PcBoardLayoutTarget[];
    private pcTopRightOffsetY?: number;
    private pcOrderEntryOriginY?: Map<cc.Node, number>;
    private warehouseOpen = false;
    private bagIconNode?: cc.Node;
    private bagDownLoadNode?: cc.Node;
    private bagDownLoadOriginY = 0;
    private avatarNode!: cc.Node;
    private levelLabel!: cc.Label;
    private levelProgressSprite!: cc.Sprite;
    private displayedLevel = 0;
    private readonly bagIconFirstGrowDuration = 0.5;
    private readonly bagIconFirstSettleDuration = 0.2;
    private readonly bagIconSecondGrowDuration = 0.3;
    private readonly bagIconSecondSettleDuration = 0.3;
    private readonly bagIconHoldDuration = 0.7;
    private readonly bagDownLoadOffsetY = 10;
    private readonly bagDownLoadHalfDuration = 1;

    public isOrderCompletionPresentationActive(): boolean {
        return !!this.gameCreate?.isOrderCompletionPresentationActive();
    }

    public adjustTopForMenuButton(): void {
        const sdkAdapter = SDKAdapter.getInstance();
        const menuButtonRect = sdkAdapter.HLDDZ_getMenuButtonBoundingClientRect();
        if (!menuButtonRect) {
            return;
        }

        this.node.getComponent(cc.Widget)?.updateAlignment();
        const topNode = this.getChildByUrl('top');
        const avatarNode = this.getChildByUrl('top/avatar');
        const didMoveResourceNodes = UIUtil.avoidMenuButtonOverlapByMovingTop({
            topNode,
            targetNode: this.getChildByUrl('top/itemNum3'),
            moveNodes: topNode.children.filter(node => node !== avatarNode),
            menuButtonRect,
            screenInfo: sdkAdapter.HLDDZ_getScreenInfo(),
            realHeight: this.realHeight,
            moveDirection: 'left',
            horizontalClearance: 0,
        });
        if (didMoveResourceNodes) {
            avatarNode.active = false;
        }
    }

    onLoad() {
        super.onLoad();
        this.node.zIndex = LayerZIndex.UIGame;
        this.getChildByUrl('bottom/btnNode/ad').active = false;
        this.addUIEventListener(UIEventName.OnKeyCodeBackTransfer, this.onKeyCodeBackTransfer, this);
        this.adaptGameUI();
        if (this.isPcGame()) {
            cc.view.on('canvas-resize', this.adaptGameUI, this);
            cc.view.on('design-resolution-changed', this.adaptGameUI, this);
        }
        this.avatarNode = this.getChildByUrl('top/avatar');
        this.levelLabel = this.getChildByUrl('top/avatar/lvNum').getComponent(cc.Label);
        this.levelProgressSprite = this.getChildByUrl('top/avatar/lv/loading').getComponent(cc.Sprite);
        this.displayedLevel = PlayerManager.getInstance().level;
        this.levelLabel.string = String(this.displayedLevel);
        this.initOrderBatchItems();
        this.initTopRightBatchItems();
        this.gameWork = this.addComponent(GameWork);
        this.AddButtonListener('bottom/back', this.gameWork.onCloseClick, this.gameWork);
        this.AddButtonListener('bottom/warehouse', this.gameWork.onWarehouseClick, this.gameWork);
        this.AddButtonListener('bottom/btnNode/puncture', this.gameWork.onPunctureClick, this.gameWork);
        this.AddButtonListener('bottom/btnNode/speed', this.gameWork.onBuyClick, this.gameWork);
        this.AddButtonListener('bottom/btnNode/sell', this.gameWork.onSellClick, this.gameWork);
        this.AddButtonListener('bottom/btnNode/del', this.gameWork.onSellClick, this.gameWork);
        this.AddButtonListener('bottom/revoke/revoke', this.gameWork.onRevokeClick, this.gameWork);
        // this.AddButtonListener("bottom/btnNode/ad", this.gameWork.onClickAd, this.gameWork);
        this.AddButtonListener('topRight/time', this.gameWork.changeTime, this.gameWork);
        this.AddButtonListener('topRight/feed/feedback', this.gameWork.feedBack, this.gameWork);
        this.AddButtonListener('topRight/feed/feedbackMax', this.gameWork.feedBack, this.gameWork);
        this.AddButtonListener('topRight/shop', this.gameWork.clickShop, this.gameWork);
        this.AddButtonListener('orderScroll/view/content/Air', this.gameWork.onAir, this.gameWork);
        this.AddButtonListener('orderScroll/view/content/Season', this.gameWork.onSeason, this.gameWork);
        this.AddButtonListener(
            'orderScroll/view/content/Drift',
            this.gameWork.openActivity.bind(this.gameWork, ActivityType.TreasureDrift),
            this.gameWork,
        );
        this.AddButtonListener(
            'orderScroll/view/content/CoinRace',
            this.gameWork.openActivity.bind(this.gameWork, ActivityType.CoinRace),
            this.gameWork,
        );
        this.AddButtonListener(
            'orderScroll/view/content/CoinRace/button',
            this.gameWork.openActivity.bind(this.gameWork, ActivityType.CoinRace),
            this.gameWork,
        );
        this.AddButtonListener(
            'orderScroll/view/content/RealPersonPk',
            this.gameWork.openActivity.bind(this.gameWork, ActivityType.RealPersonPk),
            this.gameWork,
        );
        this.AddButtonListener(
            'orderScroll/view/content/MatchPairs',
            this.gameWork.openActivity.bind(this.gameWork, ActivityType.MatchPairs),
            this.gameWork,
        );
        this.AddButtonListener(
            'orderScroll/view/content/mwqp',
            () => this.gameWork.openActivity(this.gameCreate.mistEntryActivityId),
            this.gameWork,
        );
        this.AddButtonListener(
            'orderScroll/view/content/bakingEntryPk',
            this.gameWork.openActivity.bind(this.gameWork, ActivityType.BakingContest),
            this.gameWork,
        );
        this.AddButtonListener('topRight/fire', this.gameWork.UIFireDetail, this.gameWork);
        this.AddButtonListener('bottom/btnNode/open', this.gameWork.onOpenClick, this.gameWork);
        this.AddButtonListener('orderScroll/view/content/leftGroup/Bag', this.gameWork.onBag, this.gameWork);
        this.AddButtonListener('orderScroll/view/content/leftGroup/LineTask', this.gameWork.onLineTask, this.gameWork);
        this.AddButtonListener('orderScroll/view/content/Task', this.gameWork.onTask, this.gameWork);
        this.AddButtonListener('bottom/itemTitle', this.gameWork.onTipDetailClick, this.gameWork);
        this.AddButtonListener('bottom/bgTButton', this.gameWork.onTipDetailClick, this.gameWork);
        this.AddButtonListener('bottom/itemTitle/tip', this.gameWork.onTipDetailClick, this.gameWork);
        this.AddButtonListener('top/itemNum/Bg', this.gameWork._noPowerFun, this.gameWork);
        this.AddButtonListener('top/itemNum3/Bg', this.gameWork.onShop, this.gameWork);
        this.AddButtonListener('top/itemNumDown/Bg', this.gameWork._noPowerFun, this.gameWork);
        this.AddButtonListener('top/avatar', this.openAdmin, this);
        this.AddButtonListener('topRight/carnival', this.gameWork.onCarnivalClick, this.gameWork);
        this.AddButtonListener('topRight/WalletFrenzy', this.gameWork.onCardClick, this.gameWork);
        this.AddButtonListener('mist', this.gameWork.onMistClick, this.gameWork);
        this.addUIEventListener(UIEventName.UIGame_setWarehouseButtonState, this.setWarehouseButtonState, this);
        this.addUIEventListener(UIEventName.levelChanged, this.refreshWarehouseVisible, this);
        this.addUIEventListener(UIEventName.levelChanged, this.refreshTaskVisible, this);
        this.addUIEventListener(UIEventName.UIMainTaskUICtrl_refreshUI, this.refreshLevelProgress, this);
        this.addUIEventListener(UIEventName.UICommonRewardFly_itemArrived, this.onRewardItemArrived, this);
        this.refreshLevelProgress(false, 'init');
        this.refreshWarehouseVisible();
        this.refreshTaskVisible();
        this.playBagAnimations();
        this.gameCreate = this.addComponent(GameCreate);

        this.emitUI(UIEventName.UIActivity_getActivityData);
        this.emitUI(UIEventName.GuideActive);
    }

    private onKeyCodeBackTransfer(): void {
        if (!this.node.activeInHierarchy || UIUtil.hasActiveGuideUIView()) {
            return;
        }
        const topView = UIUtil.getTopUIViewInfo();
        if (topView?.pathName === UIName.UIGame) {
            this.emitUI(UIControllerName.UIController_uiBack);
            return;
        }
        this.emitUI(UIEventName.OnKeyCodeBackPop);
    }

    private initOrderBatchItems(): void {
        const orderGroup = this.getChildByUrl('orderScroll/view/content/orderGroup');
        if (!orderGroup || !cc.isValid(orderGroup)) {
            return;
        }
        const batch = orderGroup.getComponent(BatchItems2x) || orderGroup.addComponent(BatchItems2x);
        batch.itemDepth = 1;
        // OrderWork already culls render children while retaining order roots for layout.
        batch.viewportCulling = false;
        batch.refresh();
    }

    private initTopRightBatchItems(): void {
        const topRight = this.getChildByUrl('topRight');
        const carnival = this.getChildByUrl('topRight/carnival');
        const card = this.getChildByUrl('topRight/WalletFrenzy');
        if (!cc.isValid(topRight, true) || !cc.isValid(carnival, true) || !cc.isValid(card, true)) {
            return;
        }
        const batch = topRight.getComponent(BatchItems2x) || topRight.addComponent(BatchItems2x);
        batch.batchRoots = [carnival, card];
        batch.itemDepth = 1;
        batch.viewportCulling = false;
        batch.refresh();
    }

    private async openAdmin(): Promise<void> {
        if (HttpManager.address === SeverIPs.official) {
            this.emitUI(UIControllerName.UIController_uiSet, { type: 0 });
            return;
        }
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIAdmin);
        view?.addComponent(UIAdminUICtrl);
    }

    protected onDestroy(): void {
        cc.view.off('canvas-resize', this.adaptGameUI, this);
        cc.view.off('design-resolution-changed', this.adaptGameUI, this);
        this.pcBoardLayoutTargets = undefined;
        this.pcTopRightOffsetY = undefined;
        this.pcOrderEntryOriginY = undefined;
        cc.Tween.stopAllByTarget(this.levelProgressSprite);
        this.stopBagAnimations();
        super.onDestroy();
    }

    private playBagAnimations() {
        this.stopBagAnimations();
        this.bagIconNode = this.getChildByUrl('orderScroll/view/content/leftGroup/Bag/icon');
        this.bagDownLoadNode = this.getChildByUrl('orderScroll/view/content/leftGroup/Bag/downLoad');

        const iconNode = this.bagIconNode;
        if (iconNode && cc.isValid(iconNode)) {
            iconNode.setScale(1, 1);
            cc.tween(iconNode)
                .repeatForever(
                    cc
                        .tween()
                        .to(this.bagIconFirstGrowDuration, { scaleX: 1.15, scaleY: 1.15 }, { easing: 'sineOut' })
                        .to(this.bagIconFirstSettleDuration, { scaleX: 1, scaleY: 1 }, { easing: 'sineIn' })
                        .to(this.bagIconSecondGrowDuration, { scaleX: 1.15, scaleY: 1.15 }, { easing: 'sineOut' })
                        .to(this.bagIconSecondSettleDuration, { scaleX: 1, scaleY: 1 }, { easing: 'sineIn' })
                        .delay(this.bagIconHoldDuration),
                )
                .start();
        }

        const downLoadNode = this.bagDownLoadNode;
        if (downLoadNode && cc.isValid(downLoadNode)) {
            this.bagDownLoadOriginY = downLoadNode.y;
            const originY = this.bagDownLoadOriginY;
            const offsetY = this.bagDownLoadOffsetY;
            cc.tween(downLoadNode)
                .repeatForever(
                    cc
                        .tween()
                        .to(this.bagDownLoadHalfDuration, { y: originY - offsetY }, { easing: 'sineInOut' })
                        .to(this.bagDownLoadHalfDuration, { y: originY }, { easing: 'sineInOut' }),
                )
                .start();
        }
    }

    private stopBagAnimations() {
        const iconNode = this.bagIconNode;
        if (iconNode && cc.isValid(iconNode)) {
            cc.Tween.stopAllByTarget(iconNode);
            iconNode.setScale(1, 1);
        }
        const downLoadNode = this.bagDownLoadNode;
        if (downLoadNode && cc.isValid(downLoadNode)) {
            cc.Tween.stopAllByTarget(downLoadNode);
            downLoadNode.y = this.bagDownLoadOriginY;
        }
        this.bagIconNode = undefined;
        this.bagDownLoadNode = undefined;
    }

    private setWarehouseButtonState(isOpen: boolean) {
        this.warehouseOpen = isOpen;
        this.refreshWarehouseVisible();
    }

    private refreshLevelProgress(animate: boolean = false, source: 'init' | 'update' = 'update'): void {
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        const taskId = taskModel?.curLineTask?.task_id;

        this.levelProgressSprite.type = cc.Sprite.Type.FILLED;
        this.levelProgressSprite.fillType = cc.Sprite.FillType.RADIAL;
        this.levelProgressSprite.fillCenter = cc.v2(0.5, 0.5);
        this.levelProgressSprite.fillStart = 0.25;

        // 从主界面进入时登录快照可能已被消费，直进棋盘时也可能仍在等任务查询。
        if (source === 'init' && taskId === 0 && !taskModel.hasLoginTaskSnapshot()) {
            this.levelProgressSprite.fillRange = 0;
            void taskModel.waitForMainTaskInfo().then(ready => {
                if (!ready || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
                if (taskModel.curLineTask?.task_id === 0) this.refreshLevelProgress();
            });
            return;
        }

        const currentLevel = PlayerManager.getInstance().level;
        const progress = UIUtil.getAvatarLevelFillRange(currentLevel, taskId);
        cc.Tween.stopAllByTarget(this.levelProgressSprite);
        if (animate) {
            const tween = cc.tween(this.levelProgressSprite);
            if (currentLevel > this.displayedLevel) {
                for (let level = this.displayedLevel; level < currentLevel; level++) {
                    tween.to(0.5, { fillRange: -1 }, { easing: 'sineOut' }).call(() => {
                        this.displayedLevel++;
                        this.levelLabel.string = String(this.displayedLevel);
                        this.levelProgressSprite.fillRange = 0;
                    });
                }
            }
            tween.to(0.5, { fillRange: progress }, { easing: 'sineOut' }).start();
            return;
        }
        this.displayedLevel = currentLevel;
        this.levelLabel.string = String(currentLevel);
        this.levelProgressSprite.fillRange = progress;
    }

    private onRewardItemArrived(data: CommonRewardFlyItemArrivedData): void {
        if (data?.itemId !== Items.Exp || data.destNode !== this.avatarNode) {
            return;
        }
        this.refreshLevelProgress(true);
    }

    private refreshWarehouseVisible() {
        const warehouse = this.getChildByUrl('bottom/warehouse');
        const warehouseA = this.getChildByUrl('bottom/warehouseA');
        const levelData = ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbLevel()
            .get(PlayerManager.getInstance().level);
        const warehouseUnlocked = levelData?.lock?.includes(LevelLock.warehouse) || false;
        if (warehouse) {
            warehouse.active = warehouseUnlocked && !this.warehouseOpen;
        }
        if (warehouseA) {
            warehouseA.active = warehouseUnlocked && this.warehouseOpen;
        }
    }

    private refreshTaskVisible(data?: { oldLevel: number; newLevel: number }) {
        const task = this.getChildByUrl('orderScroll/view/content/Task');
        const levelData = ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbLevel()
            .get(PlayerManager.getInstance().level);
        const taskUnlocked = levelData?.lock?.includes(LevelLock.task) || false;
        setOrderContentEntryActive(task, taskUnlocked);

        if (!data || !taskUnlocked || !this.gameCreate) {
            return;
        }
        const oldLevelData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLevel().get(data.oldLevel);
        const taskWasUnlocked = oldLevelData?.lock?.includes(LevelLock.task) || false;
        if (!taskWasUnlocked) {
            this.gameCreate.setTask();
        }
    }

    adaptGameUI() {
        if (this.isPcGame()) {
            this.adaptPcGameUI();
            return;
        }
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        this.realHeight = realSize.height;
        const top = this.node.getChildByName('top');
        const originalTopHeight = 150;
        const originalTopMaxY = 672.562;
        // 资源节点的局部 Y 已归零，沿用原高度和内容偏移，保持资源栏的屏幕位置。
        const topContentOffsetY = 43.308;
        if (realSize.height < designHeight && realSize.height > realSize.width) {
            const scale = realSize.height / designHeight;
            this.node.setScale(scale, scale);
            this.getChildByUrl('bottom').scale /= scale;
            top?.setPosition(0, originalTopMaxY + topContentOffsetY);
            this.adaptOrderScrollWidth();
            return;
        }
        const area = cc.v2(80, 80); //SDKAdapter.getInstance().HLDDZ_getSafeArea();
        const bottom = this.node.getChildByName('bottom');

        if (bottom) {
            let diffB = 0;
            //竖排
            if (realSize.height > realSize.width) {
                diffB = realSize.height / 2 - bottom.height / 2 - 40;
            } else {
                diffB = 1334 / 2 + bottom.height / 2;
            }
            bottom.setPosition(0, -diffB);
        }
        if (top) {
            let diffT = 0;

            //竖排
            if (realSize.height > realSize.width) {
                diffT = realSize.height / 2 - area.y - originalTopHeight / 2 - 20;
            } else {
                diffT = 1334 / 2;
            }
            top.setPosition(0, Math.min(diffT, originalTopMaxY) + topContentOffsetY);
        }

        this.adaptOrderScrollWidth();
    }

    private isPcGame(): boolean {
        return util.isAppPCGame() || SDKAdapter.getInstance().isMiniPCGame();
    }

    private adaptPcGameUI(): void {
        const parent = this.node.parent;
        const visibleSize = cc.view.getVisibleSize();
        if (!parent || visibleSize.width <= 0 || visibleSize.height <= 0) {
            return;
        }

        // resize 事件早于 Widget 的帧末刷新，先按祖先顺序更新屏幕坐标。
        const ancestors: cc.Node[] = [];
        for (let ancestor: cc.Node | null = parent; ancestor; ancestor = ancestor.parent) {
            ancestors.push(ancestor);
        }
        for (let index = ancestors.length - 1; index >= 0; index--) {
            ancestors[index].getComponent(cc.Widget)?.updateAlignment();
        }

        const bg = this.getChildByUrl('bg');
        const gameboard = this.getChildByUrl('bg/gameboard');
        const top = this.getChildByUrl('top');
        const bottom = this.getChildByUrl('bottom');
        const orderScroll = this.getChildByUrl('orderScroll');
        const topRight = this.getChildByUrl('topRight');
        const orderTopOffsetY = orderScroll.height * (1 - orderScroll.anchorY) * orderScroll.scaleY;
        if (this.pcTopRightOffsetY === undefined) {
            // 首次适配前保存预制体中相对 top 的位置，不随订单列表的偏移上移。
            this.pcTopRightOffsetY = topRight.y - top.y;
        }
        const root = this.getChildByUrl('Root');
        root.getComponent(cc.Widget)?.updateAlignment();
        if (!this.pcBoardLayoutTargets) {
            // 保存实际棋盘、触摸锁相对底图的初始关系，重复适配时不能累乘缩放。
            this.pcBoardLayoutTargets = ['Root/Board', 'Root/boardLock'].map(path => {
                const node = this.getChildByUrl(path);
                const position = gameboard.convertToNodeSpaceAR(node.convertToWorldSpaceAR(cc.v2()));
                const unit = gameboard.convertToNodeSpaceAR(node.convertToWorldSpaceAR(cc.v2(1, 1)));
                return { node, position, scale: cc.v2(unit.x - position.x, unit.y - position.y) };
            });
        }

        const designWidth = 750;
        const designHeight = 1334;
        const visibleOrigin = cc.view.getVisibleOrigin();
        const visibleBottomLeft = parent.convertToNodeSpaceAR(visibleOrigin);
        const visibleTopRight = parent.convertToNodeSpaceAR(
            cc.v2(visibleOrigin.x + visibleSize.width, visibleOrigin.y + visibleSize.height),
        );
        const scale = Math.min(
            (visibleTopRight.x - visibleBottomLeft.x) / designWidth,
            (visibleTopRight.y - visibleBottomLeft.y) / designHeight,
        );
        if (!Number.isFinite(scale) || scale <= 0) {
            return;
        }

        // 只调整本页，按父节点实际坐标统一换算 750×1334 的布局。
        const widget = this.node.getComponent(cc.Widget);
        if (widget) {
            widget.enabled = false;
        }
        this.node.setContentSize(designWidth, designHeight);
        this.node.setScale(scale);
        this.node.setPosition(
            (visibleBottomLeft.x + visibleTopRight.x) / 2,
            (visibleBottomLeft.y + visibleTopRight.y) / 2,
        );
        this.realHeight = designHeight;

        top.y = designHeight / 2 - top.height * (1 - top.anchorY) * top.scaleY;
        const topCenterY = top.y + top.height * (0.5 - top.anchorY) * top.scaleY;
        const orderTopY = topCenterY + 25;
        orderScroll.y = orderTopY - orderTopOffsetY;
        topRight.y = top.y + this.pcTopRightOffsetY;
        orderScroll.width = designWidth;
        this.getChildByUrl('orderScroll/view').getComponent(cc.Widget)?.updateAlignment();
        this.getChildByUrl('orderMask').setPosition(orderScroll.getPosition());
        if (!this.pcOrderEntryOriginY) {
            this.pcOrderEntryOriginY = new Map<cc.Node, number>();
        }
        for (const entry of this.getChildByUrl('orderScroll/view/content').children) {
            if (entry.name === 'orderGroup') {
                continue;
            }
            let originY = this.pcOrderEntryOriginY.get(entry);
            if (originY === undefined) {
                originY = entry.y;
                this.pcOrderEntryOriginY.set(entry, originY);
            }
            entry.y = originY - 30;
        }
        bottom.height = 130;
        bottom.y = -designHeight / 2 + bottom.height * bottom.anchorY * bottom.scaleY;

        const orderBottomY = orderScroll.y - orderScroll.height * orderScroll.anchorY * orderScroll.scaleY;
        const bottomTopY = bottom.y + bottom.height * (1 - bottom.anchorY) * bottom.scaleY;
        // 670 是 gameBg2 原图像素坐标，先换算到背景节点，再对齐订单底边。
        const originalBgHeight = bg.getComponent(cc.Sprite).spriteFrame.getOriginalSize().height;
        const dividerY = bg.height * (1 - bg.anchorY - 670 / originalBgHeight);
        const viewportWidth = (visibleTopRight.x - visibleBottomLeft.x) / scale;
        const viewportHeight = (visibleTopRight.y - visibleBottomLeft.y) / scale;
        const aboveDivider = (bg.height * 670) / originalBgHeight;
        const belowDivider = bg.height - aboveDivider;
        // 页面保持等比适配，背景单独覆盖完整窗口，不能只铺到 750 的页宽。
        bg.setScale(
            Math.max(
                viewportWidth / bg.width,
                (viewportHeight / 2 - orderBottomY) / aboveDivider,
                (orderBottomY + viewportHeight / 2) / belowDivider,
            ),
        );
        bg.y = orderBottomY - dividerY * bg.scaleY;

        const boardTopY = orderBottomY - 10;
        const boardBottomY = bottomTopY - 5;
        const boardHeight = boardTopY - boardBottomY;
        const boardScale = boardHeight / gameboard.height;
        gameboard.setScale(boardScale / bg.scaleX, boardScale / bg.scaleY);
        const boardY = (boardTopY + boardBottomY) / 2 + (gameboard.anchorY - 0.5) * boardHeight;
        gameboard.setPosition(bg.convertToNodeSpaceAR(this.node.convertToWorldSpaceAR(cc.v2(0, boardY))));
        for (const target of this.pcBoardLayoutTargets) {
            const targetParent = target.node.parent;
            const position = targetParent.convertToNodeSpaceAR(gameboard.convertToWorldSpaceAR(target.position));
            const unit = targetParent.convertToNodeSpaceAR(
                gameboard.convertToWorldSpaceAR(
                    cc.v2(target.position.x + target.scale.x, target.position.y + target.scale.y),
                ),
            );
            target.node.setPosition(position);
            target.node.setScale(unit.x - position.x, unit.y - position.y);
        }
    }

    private adaptOrderScrollWidth(): void {
        const orderScroll = this.getChildByUrl('orderScroll');
        const frameSize = cc.view.getFrameSize();
        const visibleSize = cc.view.getVisibleSize();
        // SHOW_ALL 的可见设计宽度不包含宽屏两侧留白，按窗口比例补回横向空间。
        const screenWidth = Math.max(visibleSize.width, (visibleSize.height * frameSize.width) / frameSize.height);
        const availableWidth = screenWidth / this.node.scaleX;
        orderScroll.width = util.clamp(availableWidth, 750, 1000);
        this.getChildByUrl('orderScroll/view').getComponent(cc.Widget)?.updateAlignment();
    }
}
