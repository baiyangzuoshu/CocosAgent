import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import type { CardGroupRuntimeConfig } from '../../DataModel/CardCollectDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { SpriteAtlasRetention } from '../../Service/SpriteAtlasService';
import UICardPageNodeUICtrl from './UICardPageNodeUICtrl';
import UIUtil, { type HiddenUIViewHandle } from '../Util/UIUtil';

type CardPageLoadState = 'idle' | 'loading' | 'loaded';

interface PageViewInternal extends cc.PageView {
    _unregisterEvent(): void;
    _registerEvent(): void;
}

type PageViewTouchEvent = cc.Event.EventTouch & {
    simulate?: boolean;
};

interface CardPageState {
    groupId: number;
    holderNode: cc.Node;
    pageCtrl?: UICardPageNodeUICtrl;
    loadState: CardPageLoadState;
    loadPromise?: Promise<UICardPageNodeUICtrl | undefined>;
    atlasPromise?: Promise<void>;
    generation: number;
    atlasRetention?: SpriteAtlasRetention;
}

interface WorldXRange {
    min: number;
    max: number;
}

export default class UICardCollectGroupUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;
    private pageView!: cc.PageView;
    private pageViewportNode!: cc.Node;
    private index = 1;

    private cardGroupList: CardGroupRuntimeConfig[] = [];

    private prevBtn!: cc.Button;
    private nextBtn!: cc.Button;

    private pointBgNode!: cc.Node;
    private pointBg!: cc.Node;
    private selectPointSpr!: cc.Node;
    private targetScale = 1;
    private enterOpacity = 255;
    private isPlayingEnterAnimation = false;
    private isClosing = false;
    private hiddenCardCollectMainView?: HiddenUIViewHandle;

    private pageStates: CardPageState[] = [];
    private lifecycleVersion = 0;
    private objectTweens: cc.Tween[] = [];
    private readonly pageScrollDuration = 0.4;
    private readonly pageTurnCooldownDuration = 0.4;
    private pageTurnCooldownActive = false;

    private mainAsset!: MainAsset;

    onLoad(): void {
        super.onLoad();
        this.adaptUI();
        this.mainAsset = this.node.addComponent(MainAsset);
        this.targetScale = this.node.scale;
        this.node.scale = this.targetScale * 1.1;
        UIUtil.setNodeOpacity(this.node, 0);

        this.pageView = this.getChildByUrl('root/viewNode/pageview').getComponent(cc.PageView);
        this.pageView.pageTurningSpeed = this.pageScrollDuration;
        this.pageView.node.on(cc.Node.EventType.TOUCH_END, this.onPageViewTouchReleased, this, true);
        this.pageView.node.on(cc.Node.EventType.TOUCH_CANCEL, this.onPageViewTouchReleased, this, true);
        this.pageViewportNode = this.getChildByUrl('root/viewNode');
        this.prevBtn = this.getChildByUrl('root/prevBtn').getComponent(cc.Button);
        this.nextBtn = this.getChildByUrl('root/nextBtn').getComponent(cc.Button);

        this.pointBgNode = this.getChildByUrl('root/pointsNode/pointBgNode');
        this.pointBg = this.getChildByUrl('root/pointsNode/pointBg');
        this.selectPointSpr = this.getChildByUrl('root/pointsNode/selectPointSpr');

        this.AddButtonListener('root/closeBtn', this.onClickClose, this);
        this.AddButtonListener('root/prevBtn', this.onClickPrev, this);
        this.AddButtonListener('root/nextBtn', this.onClickNext, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
    }

    private playEnterAnimation(): void {
        this.clearTweens();
        const progress = { per: 0 };
        this.node.scale = this.targetScale * 1.1;
        this.enterOpacity = 0;
        this.isPlayingEnterAnimation = true;
        UIUtil.setNodeOpacity(this.node, 0);

        const enterTween = cc
            .tween(progress)
            .to(
                0.2,
                { per: 1 },
                {
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const value = start + (end - start) * ratio;
                        this.node.scale = this.targetScale * (1.1 - 0.1 * value);
                        this.enterOpacity = 255 * value;
                        UIUtil.setNodeOpacity(this.node, this.enterOpacity);
                        return value;
                    },
                },
            )
            .call(() => {
                this.enterOpacity = 255;
                this.isPlayingEnterAnimation = false;
                this.playCurrentPageNewAnimation();
                this.hideCardCollectMainView();
            })
            .start();

        this.objectTweens.push(enterTween);
    }

    private playCurrentPageNewAnimation(): void {
        if (!this.pageView) {
            return;
        }

        const ctrl = this.pageStates[this.index]?.pageCtrl;
        if (ctrl) {
            ctrl.checkPlayNewAnimation();
        }
    }

    public async initData(data?: { groupId?: number }) {
        const lifecycleVersion = ++this.lifecycleVersion;
        this.cardGroupList = this.model.getCardGroupList();
        this.index = this.resolveTargetIndex(data?.groupId);
        this.initPageView();
        this.initPointBgNode();
        this.updateUI();

        if (this.pageStates.length === 0) {
            this.playEnterAnimation();
            return;
        }

        await this.ensurePageInitialized(this.index, lifecycleVersion);
        if (!this.isLifecycleValid(lifecycleVersion)) {
            return;
        }

        this.pageView.scrollToPage(this.index, 0.02);
        this.refreshVisiblePageRender();
        this.checkCardRead();
        this.playEnterAnimation();
        this.updatePageCache(this.index, lifecycleVersion);
    }

    private resolveTargetIndex(groupId?: number): number {
        const targetIndex = this.cardGroupList.findIndex(item => item.id === groupId);
        return targetIndex >= 0 ? targetIndex : 0;
    }

    private checkCardRead(): void {
        // 判断是否有new可以消除
        const group = this.cardGroupList[this.index];
        if (!group) {
            return;
        }

        const groupId = group.id;
        const cardIds = this.model.getGroupCardIds(groupId);
        if (cardIds.length > 0) {
            for (const cardId of cardIds) {
                const cardInfo = this.model.getCardInfo(cardId);
                if (cardInfo && cardInfo.new === 1) {
                    this.model.netCardCollectionRead(groupId);
                    break;
                }
            }
        }
    }

    private onPageTurning(pageView: cc.PageView) {
        const prevIndex = this.index;
        const currentIndex = pageView.getCurrentPageIndex();
        if (currentIndex < 0 || currentIndex >= this.pageStates.length) {
            return;
        }

        this.index = currentIndex;
        this.refreshVisiblePageRender();
        if (prevIndex !== this.index) {
            this.checkCardRead();
            this.refreshPageCardNewState(prevIndex);
        }
        this.updateUI();

        const lifecycleVersion = this.lifecycleVersion;
        void this.ensurePageInitialized(currentIndex, lifecycleVersion).then(ctrl => {
            if (
                !ctrl ||
                !this.isLifecycleValid(lifecycleVersion) ||
                this.index !== currentIndex ||
                this.isPlayingEnterAnimation
            ) {
                return;
            }
            ctrl.checkPlayNewAnimation();
        });
        this.updatePageCache(currentIndex, lifecycleVersion);
    }

    private refreshPageCardNewState(index: number): void {
        const ctrl = this.pageStates[index]?.pageCtrl;
        if (ctrl) {
            ctrl.refreshCardNewStateFromModel();
        }
    }

    private initPageView(): void {
        if (!this.pageView) {
            return;
        }

        this.pageView.node.off('page-turning', this.onPageTurning, this);
        this.pageView.node.off('scrolling', this.onPageScrolling, this);
        this.pageView.node.off('scroll-ended', this.onPageScrollEnded, this);
        this.pageView.node.on('page-turning', this.onPageTurning, this);
        this.pageView.node.on('scrolling', this.onPageScrolling, this);
        this.pageView.node.on('scroll-ended', this.onPageScrollEnded, this);
        this.releaseAllPageStates();
        this.pageView.removeAllPages();
        this.pageStates = [];

        for (const item of this.cardGroupList) {
            const holderNode = new cc.Node(`cardPageHolder_${item.id}`);
            holderNode.setContentSize(this.pageView.node.getContentSize());
            holderNode.setAnchorPoint(0.5, 0.5);
            this.pageView.addPage(holderNode);
            this.pageStates.push({
                groupId: item.id,
                holderNode,
                loadState: 'idle',
                generation: 0,
            });
        }
    }

    private ensurePageInitialized(index: number, lifecycleVersion: number): Promise<UICardPageNodeUICtrl | undefined> {
        const state = this.pageStates[index];
        if (!state || !this.isPageStateValid(state, lifecycleVersion)) {
            return Promise.resolve(undefined);
        }

        if (state.loadState === 'loaded') {
            if (state.pageCtrl && cc.isValid(state.pageCtrl.node)) {
                this.ensurePageAtlasesRetained(state, lifecycleVersion, state.generation);
                return Promise.resolve(state.pageCtrl);
            }
            this.releasePageState(state);
        }

        const generation = state.generation;
        this.ensurePageAtlasesRetained(state, lifecycleVersion, generation);
        if (state.loadPromise) {
            return state.loadPromise;
        }

        state.loadState = 'loading';
        const loadPromise = this.createPage(state, lifecycleVersion, generation).then(
            ctrl => {
                if (state.loadPromise === loadPromise && state.generation === generation) {
                    state.loadPromise = undefined;
                    state.loadState = ctrl ? 'loaded' : 'idle';
                }
                return ctrl;
            },
            () => {
                if (state.loadPromise === loadPromise && state.generation === generation) {
                    state.loadPromise = undefined;
                    state.loadState = 'idle';
                }
                return undefined;
            },
        );
        state.loadPromise = loadPromise;
        return loadPromise;
    }

    private async createPage(
        state: CardPageState,
        lifecycleVersion: number,
        generation: number,
    ): Promise<UICardPageNodeUICtrl | undefined> {
        let pageNode: cc.Node | undefined;
        let accepted = false;

        try {
            const itemPrefab = await this.mainAsset.getPrefab(UIName.UICardPageNode);
            if (!itemPrefab || !this.isPageStateValid(state, lifecycleVersion, generation)) {
                return undefined;
            }

            pageNode = cc.instantiate(itemPrefab);
            if (!pageNode || !this.isPageStateValid(state, lifecycleVersion, generation)) {
                return undefined;
            }

            pageNode.parent = state.holderNode;
            pageNode.setPosition(0, 0);
            const ctrl = pageNode.addComponent(UICardPageNodeUICtrl);
            await ctrl.initData({ groupId: state.groupId });
            if (!cc.isValid(pageNode) || !this.isPageStateValid(state, lifecycleVersion, generation)) {
                return undefined;
            }

            state.pageCtrl = ctrl;
            pageNode.active = this.shouldRenderPage(state);
            accepted = true;
            return ctrl;
        } finally {
            if (!accepted && pageNode && cc.isValid(pageNode)) {
                pageNode.removeFromParent(false);
                pageNode.destroy();
            }
        }
    }

    private ensurePageAtlasesRetained(state: CardPageState, lifecycleVersion: number, generation: number): void {
        if (state.atlasRetention || state.atlasPromise) {
            return;
        }

        const atlasPromise = this.retainPageAtlases(state, lifecycleVersion, generation).then(
            () => {
                if (state.atlasPromise === atlasPromise && state.generation === generation) {
                    state.atlasPromise = undefined;
                }
            },
            () => {
                if (state.atlasPromise === atlasPromise && state.generation === generation) {
                    state.atlasPromise = undefined;
                }
            },
        );
        state.atlasPromise = atlasPromise;
    }

    private async retainPageAtlases(state: CardPageState, lifecycleVersion: number, generation: number): Promise<void> {
        let retention: SpriteAtlasRetention | undefined;
        try {
            const documents = this.getGroupAtlasDocuments(state.groupId);
            retention = await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).retainSpriteAtlasBatch(
                documents,
            );
            if (!this.isPageStateValid(state, lifecycleVersion, generation)) {
                return;
            }

            state.atlasRetention = retention;
            retention = undefined;
            state.pageCtrl?.refreshCardIcons();
        } finally {
            retention?.release();
        }
    }

    private getGroupAtlasDocuments(groupId: number): string[] {
        const documents: string[] = [];
        const groupConfig = this.model.getCardGroupRuntimeConfig(groupId);
        if (groupConfig?.document) {
            documents.push(groupConfig.document);
        }

        for (const cardId of this.model.getGroupCardIds(groupId)) {
            const cardConfig = this.model.getCardRuntimeConfig(cardId);
            if (cardConfig?.document) {
                documents.push(cardConfig.document);
            }
        }
        return documents;
    }

    private updatePageCache(index: number, lifecycleVersion: number): void {
        for (let pageIndex = 0; pageIndex < this.pageStates.length; pageIndex++) {
            const state = this.pageStates[pageIndex];
            if (Math.abs(pageIndex - index) <= 1) {
                void this.ensurePageInitialized(pageIndex, lifecycleVersion);
            } else {
                this.releasePageState(state);
            }
        }
    }

    private releasePageState(state: CardPageState): void {
        state.generation++;
        state.loadPromise = undefined;
        state.atlasPromise = undefined;
        state.loadState = 'idle';

        const pageNode = state.pageCtrl?.node;
        state.pageCtrl = undefined;
        if (pageNode && cc.isValid(pageNode)) {
            pageNode.removeFromParent(false);
            pageNode.destroy();
        }

        state.atlasRetention?.release();
        state.atlasRetention = undefined;
    }

    private releaseAllPageStates(): void {
        for (const state of this.pageStates) {
            this.releasePageState(state);
        }
    }

    private onPageScrolling(): void {
        this.refreshVisiblePageRender();
    }

    private onPageScrollEnded(): void {
        this.refreshSettledPageRender();
    }

    private refreshVisiblePageRender(): void {
        if (!this.pageViewportNode || !cc.isValid(this.pageViewportNode)) {
            return;
        }

        const viewportRange = this.getNodeWorldXRange(this.pageViewportNode);
        for (const state of this.pageStates) {
            const pageNode = state.pageCtrl?.node;
            if (!pageNode || !cc.isValid(pageNode)) {
                continue;
            }

            const shouldRender = this.isPageHolderVisible(state.holderNode, viewportRange);
            if (pageNode.active !== shouldRender) {
                pageNode.active = shouldRender;
            }
        }
    }

    private refreshSettledPageRender(): void {
        const currentIndex = this.pageView?.getCurrentPageIndex() ?? this.index;
        const currentState = this.pageStates[currentIndex];
        for (const state of this.pageStates) {
            const pageNode = state.pageCtrl?.node;
            if (!pageNode || !cc.isValid(pageNode)) {
                continue;
            }

            const shouldRender = state === currentState;
            if (pageNode.active !== shouldRender) {
                pageNode.active = shouldRender;
            }
        }
    }

    private shouldRenderPage(state: CardPageState): boolean {
        if (this.pageView?.isScrolling() || this.pageView?.isAutoScrolling()) {
            return this.isPageHolderVisible(state.holderNode);
        }

        const currentIndex = this.pageView?.getCurrentPageIndex() ?? this.index;
        return this.pageStates[currentIndex] === state;
    }

    private isPageHolderVisible(holderNode: cc.Node, viewportRange?: WorldXRange): boolean {
        if (!holderNode || !cc.isValid(holderNode)) {
            return false;
        }

        if (!viewportRange && (!this.pageViewportNode || !cc.isValid(this.pageViewportNode))) {
            return false;
        }

        const viewRange = viewportRange || this.getNodeWorldXRange(this.pageViewportNode);
        const holderRange = this.getNodeWorldXRange(holderNode);
        return holderRange.min < viewRange.max && holderRange.max > viewRange.min;
    }

    private getNodeWorldXRange(node: cc.Node): WorldXRange {
        const left = -node.anchorX * node.width;
        const right = (1 - node.anchorX) * node.width;
        const leftWorldX = node.convertToWorldSpaceAR(cc.v2(left, 0)).x;
        const rightWorldX = node.convertToWorldSpaceAR(cc.v2(right, 0)).x;
        return {
            min: Math.min(leftWorldX, rightWorldX),
            max: Math.max(leftWorldX, rightWorldX),
        };
    }

    private isPageStateValid(state: CardPageState, lifecycleVersion: number, generation?: number): boolean {
        return (
            this.isLifecycleValid(lifecycleVersion) &&
            (generation === undefined || state.generation === generation) &&
            cc.isValid(state.holderNode)
        );
    }

    private isLifecycleValid(lifecycleVersion: number): boolean {
        return lifecycleVersion === this.lifecycleVersion && !!this.node && cc.isValid(this.node);
    }

    private initPointBgNode(): void {
        this.pointBgNode.removeAllChildren();

        for (let i = 0; i < this.cardGroupList.length; i++) {
            const pointBg = cc.instantiate(this.pointBg);
            pointBg.active = true;
            this.pointBgNode.addChild(pointBg);
        }

        const layout = this.pointBgNode.getComponent(cc.Layout);
        if (layout) {
            layout.updateLayout();
        }
    }

    private updateUI(): void {
        this.updateBtn();
        this.updateSelectPointBg();
    }

    private updateBtn() {
        this.prevBtn.node.active = this.index > 0;
        this.nextBtn.node.active = this.index < this.cardGroupList.length - 1;

        if (this.isPlayingEnterAnimation) {
            UIUtil.setNodeOpacity(this.prevBtn.node, this.enterOpacity);
            UIUtil.setNodeOpacity(this.nextBtn.node, this.enterOpacity);
        }
    }

    private updateSelectPointBg() {
        const child = this.pointBgNode.children[this.index];
        if (child) {
            this.selectPointSpr.x = child.position.x;
        }
    }

    private onPageViewTouchReleased(event: PageViewTouchEvent): void {
        if (this.pageTurnCooldownActive || event.simulate) {
            return;
        }

        const lifecycleVersion = this.lifecycleVersion;
        Promise.resolve().then(() => {
            if (
                this.isClosing ||
                this.pageTurnCooldownActive ||
                !this.pageView ||
                !cc.isValid(this.pageView.node) ||
                !this.isLifecycleValid(lifecycleVersion)
            ) {
                return;
            }

            if (this.pageView.getCurrentPageIndex() !== this.index) {
                this.startPageTurnCooldown();
            }
        });
    }

    private startPageTurnCooldown(): boolean {
        if (this.isClosing || this.pageTurnCooldownActive) {
            return false;
        }

        this.unschedule(this.finishPageTurnCooldown);
        this.pageTurnCooldownActive = true;
        if (this.pageView && cc.isValid(this.pageView.node)) {
            (this.pageView as PageViewInternal)._unregisterEvent();
        }
        this.scheduleOnce(this.finishPageTurnCooldown, this.pageTurnCooldownDuration);
        return true;
    }

    private finishPageTurnCooldown(): void {
        if (!this.pageTurnCooldownActive) {
            return;
        }

        this.pageTurnCooldownActive = false;
        if (this.pageView && cc.isValid(this.pageView.node)) {
            (this.pageView as PageViewInternal)._registerEvent();
        }
    }

    private clearPageTurnCooldown(): void {
        this.unschedule(this.finishPageTurnCooldown);
        this.pageTurnCooldownActive = false;
    }

    private turnToPage(index: number): void {
        if (
            !this.pageView ||
            !cc.isValid(this.pageView.node) ||
            index < 0 ||
            index >= this.cardGroupList.length ||
            !this.startPageTurnCooldown()
        ) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.pageView.scrollToPage(index, this.pageScrollDuration);
    }

    private onClickPrev(): void {
        this.turnToPage(this.index - 1);
    }

    private onClickNext(): void {
        this.turnToPage(this.index + 1);
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UICardCollectGroup)) {
            return;
        }
        this.onClickClose();
    }

    private onClickClose(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private closeUI(): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.restoreCardCollectMainView();
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UICardCollectGroup);
        });
    }

    private hideCardCollectMainView(): void {
        if (this.isClosing || this.hiddenCardCollectMainView) {
            return;
        }

        this.hiddenCardCollectMainView = UIUtil.HideUIView(UIName.UICardCollectMain);
    }

    private restoreCardCollectMainView(): void {
        const hiddenCardCollectMainView = this.hiddenCardCollectMainView;
        this.hiddenCardCollectMainView = undefined;
        UIUtil.RestoreUIView(hiddenCardCollectMainView);
    }

    private clearTweens(): void {
        for (const tween of this.objectTweens) {
            tween.stop();
        }
        this.objectTweens = [];
    }

    protected onDestroy(): void {
        this.restoreCardCollectMainView();
        this.clearPageTurnCooldown();
        this.lifecycleVersion++;
        this.releaseAllPageStates();
        if (this.pageView && cc.isValid(this.pageView.node)) {
            this.pageView.node.off(cc.Node.EventType.TOUCH_END, this.onPageViewTouchReleased, this, true);
            this.pageView.node.off(cc.Node.EventType.TOUCH_CANCEL, this.onPageViewTouchReleased, this, true);
            this.pageView.node.off('page-turning', this.onPageTurning, this);
            this.pageView.node.off('scrolling', this.onPageScrolling, this);
            this.pageView.node.off('scroll-ended', this.onPageScrollEnded, this);
        }
        super.onDestroy();

        this.clearTweens();
        this.pageStates = [];
    }
}
