import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import { ArtPath } from '../../Config/ArtPath';
import type { SevenDataModel } from '../../DataModel/GiftDataModel';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import type { CommonRewardFlyItemData, ItemInfo } from '../../Config/types';
import UIUtil from '../Util/UIUtil';

interface SevenRewardClaimSuccessEvent {
    rewards: ItemInfo[];
}

function setLabelText(node: cc.Node | null | undefined, text: string): void {
    if (!node || !cc.isValid(node, true)) {
        return;
    }

    const label = node.getComponent(cc.Label) || (node.getComponent('cc.LabelSDF') as cc.Label | null);
    if (label) {
        label.string = text;
    }
}

export default class UISevenRewardUICtrl extends UIPop {
    private readonly sevenModel = DataManager.getInstance().getModel(ModelName.SevenData) as SevenDataModel;
    private claimInProgress = false;
    private claimPresentationInProgress = false;
    private closeRequested = false;
    private closeAfterClaimFly = false;
    private claimDay = 0;
    private claimWorldPositions: cc.Vec2[] | null = null;
    private pendingRewardFxPrefab: cc.Prefab | null = null;
    private pendingFinalDayRewardFxPrefab: cc.Prefab | null = null;
    private pendingRewardFxNode: cc.Node | null = null;
    private pendingRewardFxDay = 0;

    onLoad(): void {
        super.onLoad();
        this.init(UIName.UISevenReward);
        this.AddButtonListener('bg/btn_close', this.closePopup, this);
        for (let day = 1; day <= 7; day++) {
            this.AddButtonListener(`bg/items/${day}`, () => this.onDayClick(day), this);
        }
        this.addUIEventListener(UIEventName.UISevenReward_DataChanged, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UISevenReward_ClaimSuccess, this.onClaimSuccess, this);
        this.addUIEventListener(UIEventName.UISevenReward_ClaimFailed, this.onClaimFailed, this);
        this.addUIEventListener(UIEventName.UISevenReward_ClaimFlyEnd, this.onClaimFlyEnd, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.closePopup, this);
        this.addUIEventListener(UIEventName.Net_DailyRefresh, this.refreshDailyInfo, this);
        this.initCommonTimeFx();
    }

    protected onEnable(): void {
        this.refreshDailyInfo();
    }

    private refreshDailyInfo(): void {
        if (this.enabled && this.node.activeInHierarchy && !this.isClosing && !this.claimInProgress) {
            this.sevenModel.refreshIfDirty();
        }
    }

    protected start(): void {
        this.refreshUI();
        this.schedule(this.refreshActivityTime, 1, cc.macro.REPEAT_FOREVER, 1);
        void this.loadPendingRewardFx();
    }

    private initCommonTimeFx(): void {
        const commonTimeNode = this.getChildByUrl('bg/ddp_time_bg01/common_icon_time');
        UIUtil.add_FX_zhizhendonghua(commonTimeNode, 0.8);
    }

    private refreshUI(): void {
        if (!cc.isValid(this.node, true)) {
            return;
        }

        this.refreshActivityTime();
        const unlockedRewardCount = Math.max(this.sevenModel.count, this.sevenModel.loginCount);
        for (let day = 1; day <= 7; day++) {
            const entry = this.sevenModel.rewards.find(item => item.day === day);
            const dayNode = this.getChildByUrl(`bg/items/${day}`);
            const completeNode = this.getChildByUrl(`bg/items/${day}/complete`);
            const lockNode = this.getChildByUrl(`bg/items/${day}/lock`);
            const button = dayNode.getComponent(cc.Button);
            const isNextDay = day === this.sevenModel.count + 1;
            completeNode.active = !!entry?.claimed;
            lockNode.active = !entry || day > unlockedRewardCount || (isNextDay && this.sevenModel.canReward !== 1);
            button.interactable =
                !this.claimInProgress &&
                !this.claimPresentationInProgress &&
                !!entry &&
                isNextDay &&
                this.sevenModel.canReward === 1;
            this.refreshDayLabel(day);
        }
        this.refreshDayRewards();
        this.refreshPendingRewardFx();
    }

    private async loadPendingRewardFx(): Promise<void> {
        const effectPath = ArtPath['FX_lunkuoguang'].path;
        const finalDayEffectPath = ArtPath['FX_lunkuoguang7'].path;
        try {
            await this.registerPrefabs([effectPath, finalDayEffectPath]);
        } catch {
            return;
        }

        if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) {
            return;
        }
        this.pendingRewardFxPrefab = this.getPrefab(effectPath);
        this.pendingFinalDayRewardFxPrefab = this.getPrefab(finalDayEffectPath);
        this.refreshPendingRewardFx();
    }

    private refreshPendingRewardFx(): void {
        if (this.pendingRewardFxNode && !cc.isValid(this.pendingRewardFxNode, true)) {
            this.pendingRewardFxNode = null;
            this.pendingRewardFxDay = 0;
        }
        const availableDay =
            !this.claimInProgress &&
            !this.claimPresentationInProgress &&
            this.sevenModel.active === 1 &&
            this.sevenModel.canReward === 1 &&
            this.sevenModel.count < 7
                ? this.sevenModel.count + 1
                : 0;
        if (this.pendingRewardFxDay !== availableDay) {
            this.clearPendingRewardFx();
        }
        const isFinalDay = availableDay === 7;
        const effectPrefab = isFinalDay ? this.pendingFinalDayRewardFxPrefab : this.pendingRewardFxPrefab;
        if (availableDay <= 0 || this.pendingRewardFxNode || !effectPrefab) {
            return;
        }

        const dayNode = this.getChildByUrl(`bg/items/${availableDay}`);
        if (!dayNode || !cc.isValid(dayNode, true)) {
            return;
        }

        const effectNode = cc.instantiate(effectPrefab);
        if (!effectNode) {
            return;
        }
        effectNode.name = 'pendingRewardFx';
        dayNode.addChild(effectNode);
        const effectLight = effectNode.getChildByName('sd_pic_light');
        const targetLight = dayNode.getChildByName('sd_pic_light');
        if (effectLight && targetLight && effectLight.width > 0 && effectLight.height > 0) {
            effectNode.setPosition(targetLight.x, targetLight.y);
            effectNode.setScale(targetLight.width / effectLight.width, targetLight.height / effectLight.height);
        }

        const animation = effectNode.getComponent(cc.Animation);
        if (!animation) {
            effectNode.removeFromParent();
            effectNode.destroy();
            return;
        }

        this.pendingRewardFxNode = effectNode;
        this.pendingRewardFxDay = availableDay;
        const clip = isFinalDay ? ArtPath['FX_lunkuoguang7'].clip : ArtPath['FX_lunkuoguang'].clip;
        animation.play(clip);
    }

    private clearPendingRewardFx(): void {
        const effectNode = this.pendingRewardFxNode;
        this.pendingRewardFxNode = null;
        this.pendingRewardFxDay = 0;
        if (!effectNode || !cc.isValid(effectNode)) {
            return;
        }

        effectNode.getComponent(cc.Animation)?.stop();
        effectNode.removeFromParent();
        effectNode.destroy();
    }

    private refreshActivityTime(): void {
        const timeLabel = this.getChildByUrl('bg/ddp_time_bg01/time');
        if (this.sevenModel.startTime <= 0 || this.sevenModel.endTime <= 0) {
            setLabelText(timeLabel, '领取首份奖励后开始');
            return;
        }

        const remainingSeconds = Math.max(
            0,
            this.sevenModel.endTime - PlayerManager.getInstance().getCurrentServerTime(),
        );
        const days = Math.floor(remainingSeconds / 86400);
        const hours = Math.floor((remainingSeconds % 86400) / 3600);
        const minutes = Math.floor((remainingSeconds % 3600) / 60);
        const seconds = Math.floor(remainingSeconds % 60);
        const remainText =
            days > 0 ? `${days}天${hours}小时` : hours > 0 ? `${hours}小时${minutes}分` : `${minutes}分${seconds}秒`;
        setLabelText(timeLabel, remainText);
    }

    private refreshDayLabel(day: number): void {
        const dayNode = this.getChildByUrl(`bg/items/${day}`);
        if (day === 7) {
            setLabelText(dayNode.getChildByName('title1'), `第${day}天 七日大奖`);
            return;
        }

        setLabelText(dayNode.getChildByName('sd_pic_d1')?.getChildByName('title1'), `第${day}天`);
        setLabelText(dayNode.getChildByName('sd_pic_d2')?.getChildByName('title2'), `第${day}天`);
    }

    private refreshDayRewards(): void {
        const rewardTemplate1 = this.getChildByUrl('bg/reward1');
        const rewardTemplate2 = this.getChildByUrl('bg/reward2');
        const rewardTemplate3 = this.getChildByUrl('bg/reward3');
        rewardTemplate1.active = false;
        rewardTemplate2.active = false;
        rewardTemplate3.active = false;

        for (let day = 1; day <= 7; day++) {
            const dayNode = this.getChildByUrl(`bg/items/${day}`);
            dayNode.children
                .filter(child => child.name.startsWith('rewardItem_'))
                .forEach(child => {
                    child.removeFromParent();
                    child.destroy();
                });

            const entry = this.sevenModel.rewards.find(item => item.day === day);
            const rewards = (entry?.reward || []).filter(item => item.id > 0 && item.num > 0);
            if (rewards.length === 0) {
                continue;
            }

            let rewardTemplate = rewardTemplate3;
            if (rewards.length === 1) {
                rewardTemplate = rewardTemplate1;
            } else if (rewards.length === 2) {
                rewardTemplate = rewardTemplate2;
            }
            if (!rewardTemplate) {
                continue;
            }

            const sidePadding = rewards.length >= 3 ? 0 : 10;
            let areaLeft = -dayNode.width / 2 + sidePadding;
            let areaRight = dayNode.width / 2 - sidePadding;
            if (day === 7) {
                const chestNode = dayNode.getChildByName('sd_icon_box');
                areaLeft = chestNode ? chestNode.x + chestNode.width / 2 + sidePadding : areaLeft;
                const rightInset = dayNode.width * 0.13;
                areaRight = dayNode.width / 2 - rightInset - sidePadding;
            }
            const slotWidth = (areaRight - areaLeft) / rewards.length;
            const firstItemX = areaLeft + slotWidth / 2;
            rewards.forEach((item, index) => {
                const rewardNode = cc.instantiate(rewardTemplate);
                if (!rewardNode) {
                    return;
                }

                rewardNode.name = `rewardItem_${index}`;
                rewardNode.active = true;
                rewardNode.setPosition(firstItemX + index * slotWidth, day === 7 ? -8 : -10);
                dayNode.addChild(rewardNode);

                const spriteNode = rewardNode.getChildByName('sp');
                const sprite = spriteNode?.getComponent(cc.Sprite);
                const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(
                    ServiceName.SpriteAtlas,
                ).getItemSpriteFrameByName(String(item.id));
                if (spriteNode && sprite) {
                    if (spriteFrame) {
                        sprite.spriteFrame = spriteFrame;
                    }
                    spriteNode.active = !!spriteFrame;
                }
                const countNode = rewardNode.getChildByName('num');
                setLabelText(countNode, `×${item.num}`);

                const completeNode = dayNode.getChildByName('complete');
                if (completeNode) {
                    rewardNode.setSiblingIndex(completeNode.getSiblingIndex());
                }
            });
        }
    }

    private getDayRewardWorldPositions(day: number): cc.Vec2[] {
        const dayNode = this.getChildByUrl(`bg/items/${day}`);
        const rewardPositions = dayNode.children
            .filter(child => child.name.startsWith('rewardItem_'))
            .sort(
                (left, right) =>
                    Number(left.name.substring('rewardItem_'.length)) -
                    Number(right.name.substring('rewardItem_'.length)),
            )
            .map(rewardNode => {
                const spriteNode = rewardNode.getChildByName('sp') || rewardNode;
                return spriteNode.convertToWorldSpaceAR(cc.v2(0, 0));
            });
        return rewardPositions.length > 0 ? rewardPositions : [dayNode.convertToWorldSpaceAR(cc.v2(0, 0))];
    }

    private onDayClick(day: number): void {
        if (this.claimInProgress || this.claimPresentationInProgress) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        const entry = this.sevenModel.rewards.find(item => item.day === day);
        if (!entry) {
            return;
        }

        if (day === this.sevenModel.count + 1 && this.sevenModel.canReward === 1) {
            this.claimNextReward();
            this.refreshUI();
            return;
        }
    }

    private hasClaimableReward(): boolean {
        return this.sevenModel.active === 1 && this.sevenModel.canReward === 1 && this.sevenModel.count < 7;
    }

    private claimNextReward(): boolean {
        if (this.claimInProgress || this.claimPresentationInProgress || !this.hasClaimableReward()) {
            return false;
        }

        const day = this.sevenModel.count + 1;
        const entry = this.sevenModel.rewards.find(item => item.day === day);
        if (!entry) {
            return false;
        }

        this.claimDay = day;
        this.claimWorldPositions = this.getDayRewardWorldPositions(day);
        this.claimInProgress = this.sevenModel.netClaimReward();
        if (!this.claimInProgress) {
            this.clearClaimAnimationData();
            return false;
        }

        this.refreshUI();
        return true;
    }

    private onClaimSuccess(data?: SevenRewardClaimSuccessEvent): void {
        this.claimInProgress = false;
        this.refreshDailyInfo();
        this.claimPresentationInProgress = true;
        this.closeAfterClaimFly =
            this.closeRequested ||
            this.sevenModel.active !== 1 ||
            this.sevenModel.canReward !== 1 ||
            this.sevenModel.count >= 7;
        const claimedDay = this.claimDay || Math.max(1, Math.min(this.sevenModel.count, 7));
        const worldPositions = this.claimWorldPositions || this.getDayRewardWorldPositions(claimedDay);
        this.clearClaimAnimationData();
        this.refreshUI();
        const rewards = (data?.rewards || []).filter(item => item.id > 0 && item.num > 0);
        if (rewards.length === 0) {
            this.claimPresentationInProgress = false;
            if (this.closeAfterClaimFly) {
                this.closeAfterClaimFly = false;
                this.finishClaimClose();
            } else {
                this.refreshUI();
            }
            return;
        }

        const dayNode = this.getChildByUrl(`bg/items/${claimedDay}`);
        const originalScale = dayNode.scale;
        cc.Tween.stopAllByTarget(dayNode);
        cc.tween(dayNode)
            .to(0.12, { scale: originalScale * 1.08 })
            .to(0.12, { scale: originalScale })
            .call(() => {
                if (!cc.isValid(this.node, true)) {
                    this.claimPresentationInProgress = false;
                    return;
                }

                const flyItems: CommonRewardFlyItemData[] = rewards.map((item, index) => ({
                    id: item.id,
                    num: item.num,
                    worldPos: worldPositions[index] || worldPositions[0],
                }));
                this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
                    'flyData': { 'items': flyItems },
                    'callBack': UIEventName.UISevenReward_ClaimFlyEnd,
                });
            })
            .start();
    }

    private onClaimFlyEnd(): void {
        this.claimPresentationInProgress = false;
        if (!this.closeAfterClaimFly && !this.closeRequested) {
            this.refreshUI();
            return;
        }

        this.closeAfterClaimFly = false;
        this.finishClaimClose();
    }

    private finishClaimClose(): void {
        if (this.closeRequested && this.hasClaimableReward() && this.claimNextReward()) {
            return;
        }

        this.closeRequested = false;
        this.closeSelf();
    }

    private onClaimFailed(): void {
        this.claimInProgress = false;
        this.refreshDailyInfo();
        this.claimPresentationInProgress = false;
        this.closeRequested = false;
        this.closeAfterClaimFly = false;
        this.clearClaimAnimationData();
        this.refreshUI();
    }

    private clearClaimAnimationData(): void {
        this.claimDay = 0;
        this.claimWorldPositions = null;
    }

    private closePopup(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.claimInProgress || this.claimPresentationInProgress) {
            this.closeRequested = true;
            return;
        }

        if (this.hasClaimableReward()) {
            this.closeRequested = true;
            if (this.claimNextReward()) {
                return;
            }
            this.closeRequested = false;
        }

        this.closeSelf();
    }

    protected onDestroy(): void {
        this.clearPendingRewardFx();
        super.onDestroy();
    }
}
