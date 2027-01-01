import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import PageView from '../../../FrameWork/ui/PageView';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, AppLevel, LayerZIndex, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { getMistDataModel, getMistPopupUIName } from './MistUIRoute';
import { UIEventName } from '../../Config/UIEventName';
import type MistDataModel from '../../DataModel/MistDataModel';
import type { MistCollectionStep } from '../../DataModel/MistDataModel';
import type { TBFogHandbook, TBFogItem } from '../../Config/JsonTypes';
import GameBoardEffect from '../../Game/GameBoardEffect';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { getMistRewardFrame } from '../Mist2/Mist2Assets';
import { type CommonRewardFlyItemData, type Item } from '../../Config/types';
import UICommonRewardFlyUICtrl from '../Common/UICommonRewardFlyUICtrl';
import { ArtPath } from '../../Config/ArtPath';

type ClaimedCollectionItem = {
    data: TBFogItem;
    node: cc.Node;
    worldPos: cc.Vec2;
    requesting: boolean;
    flipPlaying: boolean;
    finishFlip?: (advance?: boolean) => void;
    rewards?: Item[];
};

type CollectionRewardNode = {
    id: number;
    node: cc.Node;
};

type CollectionEffectNode = cc.Node & {
    __tlxzgFx?: cc.Node | null;
    __tlxzgFxToken?: number;
};

export default class UIMistCollectionUICtrl extends UIPop {
    mistModel!: MistDataModel;
    private cloneItem!: cc.Node;
    private cloneReward!: cc.Node;
    private myScrollView!: cc.ScrollView;
    private pageView!: PageView;
    private itemArr: TBFogHandbook[] = [];
    private claimedItems: ClaimedCollectionItem[] = [];
    private collectionRewardNodes: CollectionRewardNode[] = [];
    private rewardFlyPrefabReady!: Promise<void>;

    private isLowEffectMode(): boolean {
        return PlayerManager.getInstance().gettexiao() === AppLevel.Low;
    }

    onLoad() {
        super.onLoad();
        this.mistModel = getMistDataModel(this.node);
        this.init(getMistPopupUIName(UIName.UIMistCollection, this.node));
        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.myScrollView = this.getChildByUrl('bg/New ScrollView').getComponent(cc.ScrollView);
        const itemTemplate = this.getChildByUrl('bg/hltj_pic_iteam_db01');
        this.cloneReward = this.getChildByUrl('bg/1');
        this.cloneItem = cc.instantiate(itemTemplate);
        this.cloneItem.active = true; // 隐藏模板
        itemTemplate.active = false;
        this.cloneReward.active = false;
        this.myScrollView.content.removeAllChildren();

        this.addUIEventListener(UIEventName.UIMistCollectionUICtrl_reward, this.playReward, this);
        this.addUIEventListener(UIEventName.UIMistCollectionUICtrl_play, this.playCollectionStep, this);
        this.addUIEventListener(UIEventName.UIMistCollectionUICtrl_refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIMistCollectionUICtrl_pointComplete, this.onPointRewardComplete, this);
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);

        this.rewardFlyPrefabReady = this.registerPrefabs([UIName.UICommonRewardFly]);
        this.mistModel.openCollection(this.node.uuid);
    }

    protected refreshUI(): void {
        if (this.itemArr.length <= 0) {
            const tbfoghandbook = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbFogHandbook();
            tbfoghandbook.forEach(item => {
                if (item.type !== 2) {
                    this.itemArr.push(item);
                }
            });
            this.itemArr.sort((a, b) => {
                return a.id - b.id;
            });
        }
        const percentNode = this.getChildByUrl('bg/stgh_jfjj_05/percent');
        const numNode = this.getChildByUrl('bg/stgh_jfjj_05/num');
        const rewardIcon = this.getChildByUrl('bg/rewardIcon').getComponent(cc.Sprite);
        const fullCollectionReward = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbFogHandbookData(10)
            ?.reward[0];
        const rewardSpriteFrame = fullCollectionReward
            ? getMistRewardFrame(this.mistModel.activityId, fullCollectionReward.id)
            : null;
        rewardIcon.enabled = Boolean(rewardSpriteFrame);
        if (rewardSpriteFrame) {
            rewardIcon.spriteFrame = rewardSpriteFrame;
        }
        const d = this.mistModel.getItemPercent();
        numNode.getComponent(cc.Label).string = `${d.index}/${d.max}`;
        percentNode.getComponent(cc.Sprite).fillRange = d.index / d.max;

        if (this.pageView) {
            this.refreshVisibleCollectionItems();
        } else {
            this.initPageView();
        }
    }

    private initPageView(): void {
        this.myScrollView.content.removeAllChildren();
        // 初始化 PageView
        const layout =
            this.myScrollView.content.getComponent(cc.Layout) || this.myScrollView.content.addComponent(cc.Layout);
        layout.type = cc.Layout.Type.VERTICAL;
        layout.resizeMode = cc.Layout.ResizeMode.NONE;
        layout.verticalDirection = cc.Layout.VerticalDirection.TOP_TO_BOTTOM;
        layout.spacingY = 0;
        this.pageView = this.myScrollView.node.addComponent(PageView);
        // 定义数据绑定回调
        const bindCallback = this.bindRankItem.bind(this);
        // 定义点击事件回调
        const clickCallback = (index: number): void => this.mistModel.netFoghandbookReward(this.itemArr[index].id);

        // 注入依赖
        this.pageView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.cloneItem,
                itemHeight: 462,
                spacingY: 0,
                diffY: 0,
                dynamicHeight: true,
            },
            this.itemArr,
            {
                bindCallback,
                clickCallback,
            },
        );
    }
    /**
     * 业务逻辑：绑定排行榜项的数据
     * @param node 列表项节点
     * @param data 数据对象
     */
    private bindRankItem(node: cc.Node, res: unknown) {
        const d = res as TBFogHandbook;
        const collectionRewardNode = this.collectionRewardNodes.find(item => item.id === d.id);
        if (collectionRewardNode) {
            collectionRewardNode.node = node;
        } else {
            this.collectionRewardNodes.push({ id: d.id, node });
        }
        node.getChildByName('name').getComponent(cc.Label).string = this.mistModel.getFogName(d);
        const rewardNode = node.getChildByName('reward');
        for (let i = 1; i < 5; i++) {
            if (d.reward[i - 1]) {
                rewardNode.getChildByName(`${i}`).active = true;
                rewardNode.getChildByName(`${i}`).getChildByName('num').active = d.reward[i - 1].num > 1;
                rewardNode
                    .getChildByName(`${i}`)
                    .getChildByName('num')
                    .getComponent(cc.Label).string = `${d.reward[i - 1].num}`;
                rewardNode.getChildByName(`${i}`).getChildByName('complete').active =
                    this.mistModel.getCollectionRewardState(d.id);
                const sp1 = getMistRewardFrame(this.mistModel.activityId, d.reward[i - 1].id);
                if (sp1) {
                    rewardNode.getChildByName(`${i}`).getChildByName('sp').getComponent(cc.Sprite).spriteFrame = sp1;
                }
            } else {
                rewardNode.getChildByName(`${i}`).active = false;
            }
        }

        const items = node.getChildByName('items');
        const arr = this.mistModel.getItemsBySeries(d.itemseries);
        this.resizeCollectionItem(node, items, arr.length);
        items.removeAllChildren();
        let index = 0;
        for (const d of arr) {
            index++;

            const item = cc.instantiate(this.cloneReward);
            item.parent = items;
            item.active = true;
            item.getChildByName('reward').active = false;
            item.getChildByName('lock').active = index < arr.length;
            item.getChildByName('lockEnd').active = index === arr.length;
            const sp1 = getMistRewardFrame(this.mistModel.activityId, d['id']);
            if (sp1) {
                item.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = sp1;
            }
            const reward = this.mistModel.getItemById(d['id']);
            if (reward) {
                item.getChildByName('reward').active = 0 === reward.new;
                item.getChildByName('lock').active = false;
                item.getChildByName('lockEnd').active = false;

                this.mountTlxzgFx(
                    item.getChildByName('reward').getChildByName('sp'),
                    0 === reward.new,
                    index === arr.length,
                );
            }

            const eventBtn = item.getChildByName('event').getComponent(cc.Button) as unknown as { data: TBFogItem };
            const eventNode = item.getChildByName('event');
            eventNode.off('click', this.clickIcon, this);
            eventNode.on('click', this.clickIcon, this);
            eventBtn.data = d;
        }
    }

    private resizeCollectionItem(node: cc.Node, items: cc.Node, itemCount: number): void {
        const itemWidth = this.cloneReward.width;
        const itemHeight = this.cloneReward.height;
        if (itemWidth <= 0 || itemHeight <= 0) {
            return;
        }

        const columns = Math.max(1, Math.floor(items.width / itemWidth));
        const rows = Math.max(1, Math.ceil(itemCount / columns));
        const templateRows = Math.max(1, Math.ceil(items.height / itemHeight));
        const height = this.cloneItem.height - templateRows * itemHeight + rows * itemHeight;
        const offset = (height - node.height) / 2;
        node.height = height;
        for (const child of node.children) {
            child.y += offset;
        }
    }

    private async mountTlxzgFx(spNode: cc.Node, isClaimable: boolean, isLast = false): Promise<void> {
        if (!spNode || !cc.isValid(spNode, true) || !cc.isValid(this.node, true)) return;
        const effectName = isLast ? 'FX_cxmb_tlxzg2' : 'FX_cxmb_tlxzg1';
        const artPath = ArtPath[effectName];
        const effectNode = spNode as CollectionEffectNode;
        const oldFx = effectNode.__tlxzgFx;
        if (
            isClaimable &&
            oldFx &&
            cc.isValid(oldFx, true) &&
            oldFx.active &&
            oldFx.parent === spNode &&
            oldFx.name === effectName
        )
            return;
        const token = Number(effectNode.__tlxzgFxToken || 0) + 1;
        effectNode.__tlxzgFxToken = token;
        if (oldFx && cc.isValid(oldFx)) {
            GameBoardEffect.putPooledPrefabEffect(oldFx);
        }
        effectNode.__tlxzgFx = null;

        if (!isClaimable) return;

        const canAttach = () =>
            Number(effectNode.__tlxzgFxToken || 0) === token &&
            isClaimable &&
            cc.isValid(this.node, true) &&
            cc.isValid(spNode, true);
        const fxNode = await GameBoardEffect.showPooledPrefabEffect({
            parent: spNode,
            prefabPath: artPath.path,
            clipName: artPath.clip,
            restart: true,
            canAttach,
            retainInAllModes: true,
        });
        if (!fxNode || !canAttach()) return;
        this.resetCollectionClaimEffect(fxNode);
        fxNode.setPosition(isLast ? 0 : 5, 0);
        effectNode.__tlxzgFx = fxNode;
    }

    private resetCollectionClaimEffect(fxNode: cc.Node): void {
        const page = fxNode.getChildByName('fanye');
        page.opacity = 255;
        page.setPosition(0, -44.888);
        page.angle = 0;
        page.setScale(1, 0);
        const decoration = fxNode.getChildByName('juxingdj');
        decoration.setPosition(0, 56.244);
        decoration.setScale(1, 1);
        decoration.angle = 0;
        fxNode.getChildByName('yijiao').opacity = 255;
        fxNode.getChildByName('tilisd').opacity = 255;
        fxNode.getChildByName('mask').getChildByName('light').opacity = 255;
    }

    clickIcon(v1: { data: TBFogItem; node: cc.Node }) {
        const d = v1.data;
        const reward = this.mistModel.getItemById(d['id']);
        if (reward) {
            if (
                0 === reward.new &&
                !this.getClaimedItem(d['id']) &&
                !this.mistModel.isCollectionPointRequesting(d['id'])
            ) {
                const itemNode = v1.node.parent;
                const spNode = itemNode?.getChildByName('reward')?.getChildByName('sp');
                if (!itemNode) return;
                const claimedItem: ClaimedCollectionItem = {
                    data: d,
                    node: itemNode,
                    worldPos: (spNode || v1.node).convertToWorldSpaceAR(cc.v2(0, 0)),
                    requesting: true,
                    flipPlaying: false,
                };
                this.claimedItems.push(claimedItem);
                this.mistModel.netFoghandbookPoint(d['id']);
            }
        }
    }

    private clearClaimedItems(): void {
        this.claimedItems.forEach(item => item.finishFlip?.(false));
        this.claimedItems.length = 0;
    }

    private onPointRewardComplete(id?: number): void {
        if (id === undefined) {
            this.clearClaimedItems();
            return;
        }
        const claimedItem = this.getClaimedItem(id);
        if (!claimedItem) return;
        claimedItem.requesting = false;
        if (!claimedItem.flipPlaying) this.removeClaimedItem(id);
    }

    private onPointRewardFlipFinished(id: number): void {
        const claimedItem = this.getClaimedItem(id);
        if (!claimedItem) return;
        claimedItem.finishFlip = undefined;
        claimedItem.flipPlaying = false;
        this.refreshClaimedItem(claimedItem);
        if (claimedItem.rewards) {
            const rewards = claimedItem.rewards;
            claimedItem.rewards = undefined;
            void this.playRewardFly(rewards, claimedItem.worldPos);
        }
        if (!claimedItem.requesting) this.removeClaimedItem(id);
    }

    private refreshVisibleCollectionItems(): void {
        for (const row of this.collectionRewardNodes) {
            if (!cc.isValid(row.node, true)) continue;
            const rowReward = row.node.getChildByName('reward');
            for (let i = 1; i <= 4; i++) {
                const slot = rowReward.getChildByName(`${i}`);
                if (slot && slot.active) {
                    slot.getChildByName('complete').active = this.mistModel.getCollectionRewardState(row.id);
                }
            }
            const items = row.node.getChildByName('items').children;
            items.forEach((itemNode, index) => {
                const eventButton = itemNode.getChildByName('event').getComponent(cc.Button) as unknown as {
                    data: TBFogItem;
                };
                const data = eventButton.data;
                if (!data || this.getClaimedItem(data['id'])?.flipPlaying) return;
                const collected = this.mistModel.getItemById(data['id']);
                const rewardNode = itemNode.getChildByName('reward');
                rewardNode.active = !!collected && collected.new === 0;
                itemNode.getChildByName('lock').active = !collected && index < items.length - 1;
                itemNode.getChildByName('lockEnd').active = !collected && index === items.length - 1;
                void this.mountTlxzgFx(rewardNode.getChildByName('sp'), rewardNode.active, index === items.length - 1);
            });
        }
    }

    private refreshClaimedItem(claimedItem: ClaimedCollectionItem): void {
        if (!cc.isValid(claimedItem.node)) return;
        const reward = this.mistModel.getItemById(claimedItem.data['id']);
        if (!reward) return;
        const rewardNode = claimedItem.node.getChildByName('reward');
        rewardNode.active = reward.new === 0;
        claimedItem.node.getChildByName('lock').active = false;
        claimedItem.node.getChildByName('lockEnd').active = false;
        const seriesItems = this.mistModel.getItemsBySeries(claimedItem.data['series']);
        const isLast = seriesItems.length > 0 && seriesItems[seriesItems.length - 1]['id'] === claimedItem.data['id'];
        void this.mountTlxzgFx(rewardNode.getChildByName('sp'), reward.new === 0, isLast);
    }

    private getClaimedItem(id: number): ClaimedCollectionItem | undefined {
        return this.claimedItems.find(item => item.data['id'] === id);
    }

    private removeClaimedItem(id: number): void {
        const index = this.claimedItems.findIndex(item => item.data['id'] === id);
        if (index >= 0) {
            this.claimedItems.splice(index, 1);
        }
    }

    private playPointRewardFlip(
        claimedItem: ClaimedCollectionItem,
        anim: cc.Animation,
        step: MistCollectionStep,
    ): void {
        let finished = false;
        const finish = (advance = true) => {
            if (finished) return;
            finished = true;
            anim.off('finished', finish, this);
            this.unschedule(finish);
            if (advance !== false && this.isLowEffectMode()) {
                anim.stop();
                const loopClip = ArtPath['FX_cxmb_tlxzg1'].clip;
                if (loopClip && anim.getAnimationState(loopClip)) {
                    anim.play(loopClip);
                }
            }
            if (advance !== false && cc.isValid(this.node, true)) {
                this.onPointRewardFlipFinished(claimedItem.data['id']);
                this.mistModel.finishCollectionAnimation(step);
            }
        };
        claimedItem.finishFlip = finish;

        if (this.isLowEffectMode()) {
            finish();
            return;
        }

        anim.stop();
        const clipName = ArtPath['FX_cxmb_tlxzg1'].clip2;
        const animationState = clipName ? anim.getAnimationState(clipName) : null;
        if (!animationState) {
            finish();
            return;
        }
        claimedItem.flipPlaying = true;
        anim.once('finished', finish, this);
        const state = anim.play(clipName);
        if (!state) {
            finish();
            return;
        }
        const duration = Number(state.duration) > 0 ? Number(state.duration) : 0.5;
        this.scheduleOnce(finish, duration + 0.05);
    }

    private playCollectionStep(step: MistCollectionStep): void {
        if (step.viewId !== this.node.uuid) return;
        if (this.isClosing || !cc.isValid(this.node, true)) {
            this.mistModel.finishCollectionAnimation(step);
            return;
        }
        if (step.kind === 'point') {
            const item = this.getClaimedItem(step.id);
            const sp = item?.node.getChildByName('reward')?.getChildByName('sp') as CollectionEffectNode | undefined;
            const fxNode = sp?.__tlxzgFx;
            const anim = fxNode && cc.isValid(fxNode, true) ? fxNode.getComponent(cc.Animation) : null;
            if (item && anim) {
                this.playPointRewardFlip(item, anim, step);
            } else {
                this.mistModel.finishCollectionAnimation(step);
            }
            return;
        }

        const row = this.collectionRewardNodes.find(item => item.id === step.id);
        const childNodes: cc.Node[] = [];
        if (row && !this.isLowEffectMode() && cc.isValid(row.node, true)) {
            const rewardNode = row.node.getChildByName('reward');
            for (let i = 1; i <= 4; i++) {
                const child = rewardNode.getChildByName(`${i}`);
                if (child && child.active) childNodes.push(child);
            }
        }
        if (childNodes.length === 0) {
            this.mistModel.finishCollectionAnimation(step);
            return;
        }

        // 每个子节点并行播放：晃动+缩放 → FX_xingguangzhakai
        let finished = 0;
        const total = childNodes.length;

        for (const child of childNodes) {
            cc.tween(child)
                .to(0.075, { angle: 8 }, { easing: 'sineOut' })
                .to(0.075, { angle: -8 }, { easing: 'sineInOut' })
                .to(0.075, { angle: 5 }, { easing: 'sineInOut' })
                .to(0.075, { angle: 0 }, { easing: 'sineIn' })
                .to(0.15, { scale: 0.6 }, { easing: 'quadOut' })
                .to(0.15, { scale: 1 }, { easing: 'backOut' })
                .call(() => {
                    if (this.isClosing || !cc.isValid(this.node, true)) return;
                    this.playXingguangzhakaiOnChild(child, () => {
                        finished++;
                        if (finished === total && cc.isValid(this, true)) {
                            this.mistModel.finishCollectionAnimation(step);
                        }
                    });
                })
                .start();
        }
    }

    private playXingguangzhakaiOnChild(childNode: cc.Node, onDone: () => void): void {
        if (GameBoardEffect.isPrefabEffectDisabled() || !cc.isValid(childNode)) {
            onDone();
            return;
        }
        void GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: childNode,
            prefabPath: ArtPath['FX_xingguangzhakai'].path,
            clipName: ArtPath['FX_xingguangzhakai'].clip,
            onFinished: onDone,
            fallbackDuration: 0.8,
        });
    }

    private onEffectModeChanged(): void {
        if (this.isLowEffectMode()) {
            this.claimedItems
                .filter(item => item.flipPlaying)
                .slice()
                .forEach(item => item.finishFlip?.());
        }
        this.refreshVisibleCollectionEffects();
    }

    protected onDestroy(): void {
        if (this.cloneItem && cc.isValid(this.cloneItem)) this.cloneItem.destroy();
        this.clearClaimedItems();
        this.clearVisibleCollectionEffects();
        this.collectionRewardNodes.length = 0;
        super.onDestroy();
        this.mistModel.closeCollection(this.node.uuid);
    }

    private forEachVisibleCollectionEffect(
        callback: (spNode: cc.Node, isClaimable: boolean, isLast: boolean) => void,
    ): void {
        this.collectionRewardNodes.forEach(row => {
            if (!row.node || !cc.isValid(row.node)) return;
            const itemsNode = row.node.getChildByName('items');
            const itemNodes = itemsNode?.children || [];
            itemNodes.forEach((itemNode, index) => {
                const rewardNode = itemNode.getChildByName('reward');
                const spNode = rewardNode?.getChildByName('sp');
                if (spNode && cc.isValid(spNode)) {
                    callback(spNode, rewardNode.active, index === itemNodes.length - 1);
                }
            });
        });
    }

    private clearVisibleCollectionEffects(): void {
        this.forEachVisibleCollectionEffect(spNode => {
            const effectNode = spNode as CollectionEffectNode;
            effectNode.__tlxzgFxToken = Number(effectNode.__tlxzgFxToken || 0) + 1;
            if (effectNode.__tlxzgFx) {
                GameBoardEffect.putPooledPrefabEffect(effectNode.__tlxzgFx);
            }
            effectNode.__tlxzgFx = null;
        });
    }

    private refreshVisibleCollectionEffects(): void {
        this.forEachVisibleCollectionEffect((spNode, isClaimable, isLast) => {
            void this.mountTlxzgFx(spNode, isClaimable, isLast);
        });
    }
    private async playReward(data: { rewards: Item[]; itemId: number }): Promise<void> {
        const rewards = data.rewards;
        if (!cc.isValid(this.node) || !rewards || rewards.length <= 0) return;

        const claimedItem = this.getClaimedItem(data.itemId);
        const worldPos = claimedItem?.worldPos || this.node.convertToWorldSpaceAR(cc.v2(0, 0));
        if (claimedItem?.flipPlaying) {
            claimedItem.rewards = rewards;
            return;
        }

        await this.playRewardFly(rewards, worldPos);
    }

    private async playRewardFly(rewards: Item[], worldPos: cc.Vec2): Promise<void> {
        const flyItems: CommonRewardFlyItemData[] = [];
        for (let i = 0; i < rewards.length; i++) {
            const reward = rewards[i];
            if (!reward || reward.num <= 0) continue;

            flyItems.push({
                id: reward.id,
                num: reward.num,
                worldPos,
                sourceSpriteFrame:
                    this.mistModel.activityId === ActivityType.MistBoard2
                        ? getMistRewardFrame(this.mistModel.activityId, reward.id) ?? undefined
                        : undefined,
            });
        }

        if (flyItems.length <= 0) return;

        await this.rewardFlyPrefabReady;
        if (!cc.isValid(this.node)) return;

        const prefab = this.getPrefab(UIName.UICommonRewardFly);
        if (!prefab) return;

        const flyNode = cc.instantiate(prefab);
        this.node.addChild(flyNode);
        flyNode.zIndex = LayerZIndex.Max;
        const ctrl = flyNode.getComponent(UICommonRewardFlyUICtrl) || flyNode.addComponent(UICommonRewardFlyUICtrl);
        ctrl.initData({
            'flyData': { items: flyItems },
            'blockInput': false,
            'managedByUIManager': false,
            'skipStartIcon': true,
        });
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
