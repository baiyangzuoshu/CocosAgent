import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import type { Item } from '../../Config/JsonTypes';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { SpriteAtlasRetention } from '../../Service/SpriteAtlasService';
import { type CommonRewardFlyData } from '../../Config/types';
import UICommonItemUICtrl, { UICommonItemStyle } from '../Common/UICommonItemUICtrl';
import UIAnimationUtil from '../Util/UIAnimationUtil';
import UICardGroupCellUICtrl, { UICardGroupCellStyle } from './UICardGroupCellUICtrl';

interface RewardResourceState {
    generation: number;
    atlasRetention?: SpriteAtlasRetention;
    groupCtrl?: UICardGroupCellUICtrl;
}

export default class UICardCollectRewardUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;

    private groupId: number = 0;
    private rewards: Item[] = [];

    private mask!: cc.Node;
    private groupNode!: cc.Node;
    private groupTitleNode!: cc.Node;
    private iconNode!: cc.Node;
    private wholeNode!: cc.Node;
    private wholeTitleNode!: cc.Node;
    private iconEffectNode!: cc.Node;
    private startBtn!: cc.Node;

    private rewardNode!: cc.Node;

    private ribbonEffectNode!: cc.Node;
    private ribbonEffect!: cc.Node;
    private wholeBgEffectNode!: cc.Node;
    private wholeBgEffect!: cc.Node;
    private cardBookEffect!: cc.Node;
    private cardBookEffectKey: 'FX_kace' | 'FX_kace1' = 'FX_kace';

    private isClosing: boolean = false;
    private resourceState: RewardResourceState = {
        generation: 0,
    };

    private mainAsset!: MainAsset;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);
        this.mainAsset = this.node.addComponent(MainAsset);

        this.node.active = false;

        this.mask = this.getChildByUrl('mask');
        this.groupNode = this.getChildByUrl('root/groupNode');
        this.groupTitleNode = this.getChildByUrl('root/groupNode/title');
        this.iconNode = this.getChildByUrl('root/groupNode/iconNode');
        this.ribbonEffectNode = this.getChildByUrl('root/groupNode/ribbonEffectNode');
        this.wholeNode = this.getChildByUrl('root/wholeNode');
        this.wholeBgEffectNode = this.getChildByUrl('root/wholeNode/wholeBgEffectNode');
        this.wholeTitleNode = this.getChildByUrl('root/wholeNode/title');
        this.iconEffectNode = this.getChildByUrl('root/wholeNode/iconEffectNode');

        this.rewardNode = this.getChildByUrl('root/rewardNode');
        this.startBtn = this.getChildByUrl('root/startBtn');

        this.AddButtonListener('root/startBtn', this.onClickStartBtn, this);
    }

    async initData(data: { groupId: number; rewards: Item[] }) {
        const generation = ++this.resourceState.generation;
        this.releaseRetainedGroupAtlas();
        this.resourceState.groupCtrl = undefined;
        this.groupId = data.groupId;
        this.rewards = data.rewards;

        await this.playEnterAnimation(generation);
    }

    private async initEffect(generation: number) {
        if (this.groupId > 0) {
            await this.initRibbonEffect(generation);
            return;
        }

        await Promise.all([this.initWholeBgEffect(generation), this.initCardBookEffect(generation)]);
    }

    private async initWholeBgEffect(generation: number) {
        if (this.groupId > 0 || this.wholeBgEffect) {
            return;
        }

        if (!this.wholeBgEffectNode) {
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_tongyongguang'].path);
        if (!effectPrefab || !this.isResourceStateValid(generation) || !cc.isValid(this.wholeBgEffectNode)) return;
        const effect = cc.instantiate(effectPrefab);
        effect.parent = this.wholeBgEffectNode;
        effect.active = false;
        this.wholeBgEffect = effect;
    }

    private async initRibbonEffect(generation: number) {
        if (this.groupId <= 0 || this.ribbonEffect) {
            return;
        }

        if (!this.ribbonEffectNode) {
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_kazujiqi'].path);
        if (!effectPrefab || !this.isResourceStateValid(generation) || !cc.isValid(this.ribbonEffectNode)) return;
        const effect = cc.instantiate(effectPrefab);
        effect.parent = this.ribbonEffectNode;
        effect.active = false;
        this.ribbonEffect = effect;
    }

    private async initCardBookEffect(generation: number) {
        if (this.groupId > 0 || this.cardBookEffect) {
            return;
        }

        if (!this.iconEffectNode) {
            return;
        }

        this.cardBookEffectKey = this.model.isUpgradedAlbum ? 'FX_kace1' : 'FX_kace';
        const effectPrefab = await this.mainAsset.getPrefab(ArtPath[this.cardBookEffectKey].path);
        if (!effectPrefab || !this.isResourceStateValid(generation) || !cc.isValid(this.iconEffectNode)) return;
        const effect = cc.instantiate(effectPrefab);
        effect.parent = this.iconEffectNode;
        effect.active = false;
        this.cardBookEffect = effect;
    }

    private async updateUI(generation: number) {
        await Promise.all([
            this.retainCurrentGroupAtlas(generation),
            this.updateGroupIcon(generation),
            this.updateRewardNode(generation),
        ]);
    }

    private async playEnterAnimation(generation: number): Promise<void> {
        this.node.active = true;
        const maskOpacity = this.mask.opacity;
        this.prepareEnterAnimation();

        await Promise.all([
            UIAnimationUtil.playFadeInAnimationAsync({
                node: this.mask,
                duration: 0.2,
                endOpacity: maskOpacity,
            }),
            this.initEffect(generation),
            this.updateUI(generation),
        ]);

        if (!this.isResourceStateValid(generation)) {
            return;
        }

        if (this.groupId > 0) {
            this.playGroupEnterAnimation();
        } else {
            this.playWholeEnterAnimation();
        }
    }

    private async retainCurrentGroupAtlas(generation: number): Promise<void> {
        if (this.groupId <= 0) {
            return;
        }

        const document = this.model.getCardGroupRuntimeConfig(this.groupId)?.document?.trim();
        if (!document) {
            return;
        }

        let retention: SpriteAtlasRetention | undefined;
        try {
            retention = await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).retainSpriteAtlasBatch([
                document,
            ]);
            if (!this.isResourceStateValid(generation)) {
                return;
            }

            this.resourceState.atlasRetention = retention;
            retention = undefined;
            this.resourceState.groupCtrl?.refreshGroupIcon();
        } catch {
            return;
        } finally {
            retention?.release();
        }
    }

    private isResourceStateValid(generation: number): boolean {
        return this.resourceState.generation === generation && !!this.node && cc.isValid(this.node);
    }

    private releaseRetainedGroupAtlas(): void {
        this.resourceState.atlasRetention?.release();
        this.resourceState.atlasRetention = undefined;
    }

    private prepareEnterAnimation(): void {
        this.mask.active = true;
        UIAnimationUtil.setNodeOpacity(this.mask, 0);
        this.groupNode.active = false;
        this.wholeNode.active = false;
        this.groupTitleNode.active = false;
        this.wholeTitleNode.active = false;
        this.rewardNode.active = false;
        this.startBtn.active = false;
        this.ribbonEffectNode.active = false;
        this.wholeBgEffectNode.active = false;
        this.iconEffectNode.active = false;
    }

    private playGroupEnterAnimation(): void {
        this.groupNode.active = true;
        this.wholeNode.active = false;
        this.startBtn.active = true;
        this.ribbonEffectNode.active = true;

        let delay = 0.1;
        this.playTitleEnterAnimation(this.groupTitleNode, delay);
        delay += 0.2;
        UIAnimationUtil.playFadeScaleAnimation({
            node: this.iconNode,
            initialScale: 0.1,
            steps: [
                { scale: 1.5, duration: 0.16 },
                { scale: 1, duration: 0.08 },
            ],
            delay,
        });

        this.playRibbonEffectAnimation(delay);
        delay += 1.0;
        this.playRewardEnterAnimation(delay);
        delay += 0.3;
        this.playStartBtnEnterAnimation(delay);
    }

    private playRibbonEffectAnimation(delay: number = 0): void {
        if (this.groupId <= 0) {
            return;
        }

        const effect = this.ribbonEffect;
        if (!effect || !cc.isValid(effect)) {
            return;
        }

        effect.active = delay <= 0;

        this.scheduleOnce(() => {
            const anim = effect.getComponent(cc.Animation);
            if (!anim) {
                return;
            }

            effect.active = true;

            anim.stop();
            const clipName = ArtPath['FX_kazujiqi'].clip;
            if (clipName && anim.getAnimationState(clipName)) {
                anim.play(clipName);
            }
        }, delay);
    }

    private playWholeEnterAnimation(): void {
        this.groupNode.active = false;
        this.wholeNode.active = true;
        this.startBtn.active = true;
        this.wholeBgEffectNode.active = true;
        this.iconEffectNode.active = true;

        let delay = 0;
        this.playWholeBgEffectAnimation(delay);
        this.playCardBookEffectAnimation(delay);
        delay += 1;
        this.playTitleEnterAnimation(this.wholeTitleNode, delay);
        delay += 0.2;
        this.playRewardEnterAnimation(delay);
        delay += 0.1;
        this.playStartBtnEnterAnimation(delay);
    }

    private playWholeBgEffectAnimation(delay: number = 0): void {
        const effect = this.wholeBgEffect;
        if (!effect || !cc.isValid(effect)) {
            return;
        }

        UIAnimationUtil.playFadeScaleAnimation({
            node: effect,
            initialScale: 0.1,
            steps: [
                { scale: 1.5, duration: 0.16 },
                { scale: 1, duration: 0.08 },
            ],
            delay,
        });
    }

    private playCardBookEffectAnimation(delay: number): void {
        if (this.groupId > 0) {
            return;
        }

        const effect = this.cardBookEffect;
        if (!effect || !cc.isValid(effect)) {
            return;
        }

        effect.active = delay <= 0;

        this.scheduleOnce(() => {
            const anim = effect.getComponent(cc.Animation);
            if (!anim) {
                return;
            }

            effect.active = true;

            anim.stop();
            const clipName = ArtPath[this.cardBookEffectKey].clip;
            if (clipName && anim.getAnimationState(clipName)) {
                anim.play(clipName);
            }
        }, delay);
    }

    private playTitleEnterAnimation(node: cc.Node, delay: number): void {
        UIAnimationUtil.playFadeScaleAnimation({
            node,
            initialScale: 3,
            steps: [
                { scale: 0.5, duration: 0.16 },
                { scale: 1, duration: 0.08 },
            ],
            delay,
        });
    }

    private playRewardEnterAnimation(delay: number): void {
        this.rewardNode.active = false;
        this.scheduleOnce(
            () => {
                if (!this.rewardNode || !cc.isValid(this.rewardNode)) {
                    return;
                }

                UIAnimationUtil.playFadeScaleAnimation({
                    node: this.rewardNode,
                    initialScale: 0.6,
                    steps: [
                        { scale: 1.3, duration: 0.16 },
                        { scale: 1, duration: 0.08 },
                    ],
                });
            },
            Math.max(0, delay),
        );
    }

    private playStartBtnEnterAnimation(delay: number): void {
        UIAnimationUtil.playFadeScaleAnimation({
            node: this.startBtn,
            initialScale: 0.1,
            steps: [
                { scale: 1.5, duration: 0.16 },
                { scale: 1, duration: 0.08 },
            ],
            delay,
        });
    }

    public _updateGroupNode(): void {
        if (!this.groupNode || !cc.isValid(this.groupNode)) {
            return;
        }

        this.groupNode.active = this.groupId > 0;
    }

    private async updateGroupIcon(generation: number) {
        if (!this.iconNode || !cc.isValid(this.iconNode)) {
            return;
        }

        const isGroup = this.groupId > 0;

        this.iconNode.active = isGroup;

        if (!isGroup) {
            return;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UICardGroupCell);
        if (!prefab || !this.isResourceStateValid(generation) || !cc.isValid(this.iconNode)) {
            return;
        }
        const card = cc.instantiate(prefab);
        if (card) {
            card.parent = this.iconNode;
            const ctrl = card.addComponent(UICardGroupCellUICtrl);
            if (ctrl) {
                ctrl.initData({ id: this.groupId, style: UICardGroupCellStyle.Reward });
                this.resourceState.groupCtrl = ctrl;
            }
        }
    }

    public _updateWholeNode(): void {
        if (!this.wholeNode || !cc.isValid(this.wholeNode)) {
            return;
        }

        this.wholeNode.active = this.groupId <= 0;
    }

    private async updateRewardNode(generation: number) {
        if (!this.rewardNode || !cc.isValid(this.rewardNode)) {
            return;
        }

        const node = this.rewardNode.getChildByName('rewards');
        if (!node) {
            return;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UICommonItem);
        if (!prefab || !this.isResourceStateValid(generation) || !cc.isValid(node)) {
            return;
        }

        for (const reward of this.rewards) {
            const item = cc.instantiate(prefab);
            if (item) {
                item.parent = node;
                const ctrl = item.addComponent(UICommonItemUICtrl);
                if (ctrl) {
                    ctrl.initData({ id: reward.id, num: reward.num, style: UICommonItemStyle.NumRight });
                }
            }
        }

        const batchItems = node.getComponent(BatchItems2x) || node.addComponent(BatchItems2x);
        batchItems.itemDepth = 1;
        batchItems.viewportCulling = false;
        batchItems.refresh();
    }

    private onClickStartBtn(_btn: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;

        const rewardFlyData = this.getRewardFlyData();

        this.playCloseScaleAction(() => {
            this.closeUI();
            if (rewardFlyData.items.length <= 0) {
                this.emitUI(UIEventName.UICardCollect_closeRewardUI);
                return;
            }
        });

        this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
            'flyData': rewardFlyData,
            'callBack': UIEventName.UICardCollect_closeRewardUI,
        });
    }

    private getRewardFlyData(): CommonRewardFlyData {
        const flyData: CommonRewardFlyData = {
            items: [],
        };

        for (let i = 0; i < this.rewards.length; i++) {
            const reward = this.rewards[i];
            if (!reward || reward.num <= 0) {
                continue;
            }

            const iconInfo = this.getRewardItemIconInfo(i);
            flyData.items.push({
                id: reward.id,
                num: reward.num,
                worldPos: iconInfo.worldPos,
                size: iconInfo.size,
            });
        }

        return flyData;
    }

    private getRewardItemIconInfo(index: number): { worldPos: cc.Vec2; size?: cc.Size } {
        const rewardsNode = this.rewardNode?.getChildByName('rewards');
        const itemNode = rewardsNode?.children[index];
        const iconNode = itemNode?.getChildByName('icon') || itemNode;
        if (!iconNode || !cc.isValid(iconNode)) {
            return { worldPos: this.rewardNode.convertToWorldSpaceAR(cc.v2(0, 0)) };
        }

        return {
            worldPos: iconNode.convertToWorldSpaceAR(cc.v2(0, 0)),
            size: this.getRewardIconWorldSize(iconNode),
        };
    }

    private getRewardIconWorldSize(iconNode: cc.Node): cc.Size | undefined {
        const rect = iconNode.getBoundingBoxToWorld();
        if (!rect || rect.width <= 0 || rect.height <= 0) {
            return undefined;
        }

        return cc.size(rect.width, rect.height);
    }

    private closeUI(): void {
        UIManager.Instance.DestroyUIView(UIName.UICardCollectReward);
    }

    protected onDestroy(): void {
        this.resourceState.generation++;
        this.releaseRetainedGroupAtlas();
        this.resourceState.groupCtrl = undefined;
        super.onDestroy();
    }
}
