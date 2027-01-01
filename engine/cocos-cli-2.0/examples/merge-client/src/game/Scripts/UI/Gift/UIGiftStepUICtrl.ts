import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIActivity from '../../../FrameWork/ui/UIActivity';
import { ArtPath } from '../../Config/ArtPath';
import { ActivityEndTag, HapticStyle, ItemCate, ModelName, ServiceName, SoundID } from '../../Config/Constant';
import { Item } from '../../Config/JsonTypes';
import { PlistConfig } from '../../Config/PlistConfig';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import ActivityBaseModel from '../../DataModel/ActivityBaseModel';
import type StepPeakDataModel from '../../DataModel/StepPeakDataModel';
import type {
    StepPeakDraw,
    StepPeakReward,
    StepPeakRewardItem,
    StepPeakStage,
} from '../../DataModel/StepPeakDataModel';
import type GameDataModel from '../../DataModel/GameDataModel';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import type { IJsonService } from '../../Service/JsonService';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import UIUtil from '../Util/UIUtil';

interface DrawConfirmation {
    stage: number;
    cost: number;
    confirmed: boolean;
}

interface SelectedReward {
    stage: number;
    id: number;
}

const DETAIL_ITEM_CATEGORIES = [
    ItemCate.Chess,
    ItemCate.Generator,
    ItemCate.SynthesisProp,
    ItemCate.Shears,
    ItemCate.Sand,
];

export default class UIGiftStepUICtrl extends UIActivity<StepPeakDataModel> {
    private lines: cc.Node[] = [];
    private itemTemplates: cc.Node[] = [];
    private rewardItems: cc.Node[] = [];
    private completedLineOverlays: cc.Node[] = [];
    private currentStageHighlight!: cc.Node;
    private currentPositionMarker!: cc.Node;
    private currentPositionStartY = 0;
    private presentationStage?: number;
    private useBtnTitleStartX = 0;
    private readonly actions = new ActionHelper(this, {
        playSound: (soundId: string): boolean => this.playStepSound(soundId),
        getFlashPrefab: (): cc.Prefab | null => this.getPrefab(ArtPath['FX_shanguang'].path),
    });
    private probabilityButton!: cc.Button;
    private ready = false;
    private paymentEndTime?: number;
    private drawConfirmation?: DrawConfirmation;
    private selectedReward?: SelectedReward;
    private rewardSequence = 0;
    private rewardPopupResolver?: () => void;
    private rewardBubbleCtrl?: UIRewardBubbleUICtrl;
    private rewardBubbleVisible = false;
    private grandUnlockSoundPlayed = false;
    private confirmDrawEvent = '';

    public onLoad(): void {
        super.onLoad();
        this.init(UIName.UIGiftStep);
        this.timeLabel = this.getChildByUrl('bg/ddp_time_bg01/time').getComponent(cc.Label);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onRewardBubbleOutsideClick, this, true);
        for (let stage = 1; stage <= 6; stage++) {
            const line = this.getChildByUrl(`bg/line${stage}`);
            const template = line.getChildByName('item');
            template.active = false;
            this.lines.push(line);
            this.itemTemplates.push(template);
        }
        const completedLineTemplate = this.getChildByUrl('bg/yy_pic_off');
        completedLineTemplate.active = false;
        this.lines.forEach(line => {
            const overlay = cc.instantiate(completedLineTemplate);
            overlay.parent = line;
            overlay.setPosition(0, 0);
            overlay.active = false;
            this.completedLineOverlays.push(overlay);
        });
        this.currentStageHighlight = this.getChildByUrl('bg/yy_icon_on');
        this.currentStageHighlight.active = false;
        this.currentStageHighlight.setSiblingIndex(1);
        this.currentPositionMarker = this.getChildByUrl('bg/yy_icon_dt');
        this.currentPositionStartY = this.currentPositionMarker.y;
        this.currentPositionMarker.active = false;
        this.AddButtonListener('bg/btn_close', this.close, this);
        this.initProbabilityButton();
        this.AddButtonListener('bg/useBtn', this.onDrawClick, this);
        this.getChildByUrl('bg/useBtn').getComponent(cc.Button).interactable = false;
        this.useBtnTitleStartX = this.getChildByUrl('bg/useBtn/tt').x;
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onBack, this);
        this.confirmDrawEvent = `${UIEventName.StepPeak_confirmDraw}:${this.node.uuid}`;
        this.addUIEventListener(this.confirmDrawEvent, this.onConfirmDraw, this);
        this.addUIEventListener(UIEventName.UIView_Closed, this.onUIViewClosed, this);
    }

    protected getActivityModel(): StepPeakDataModel | undefined {
        return DataManager.getInstance()?.getModel<StepPeakDataModel>(ModelName.StepPeakData);
    }

    protected getActivityDeadline(): number | undefined {
        return this.paymentEndTime;
    }

    protected formatActivityTime(seconds: number): string {
        // 抽奖只暂停显示，基类仍按提交时的期限判断到期。
        if (this.isSettling() && this.timeLabel) return this.timeLabel.string;
        return ActivityBaseModel.formatRemain(seconds);
    }

    private initProbabilityButton(): void {
        this.probabilityButton = this.getChildByUrl('bg/common_btn_inf01').getComponent(cc.Button);
        this.probabilityButton.interactable = false;
        this.AddButtonListener('bg/common_btn_inf01', this.openProbability, this);
    }

    protected async onActivityStart(): Promise<void> {
        this.addUIEventListener(UIEventName.StepPeak_stateChanged, this.onStateChanged, this);
        this.addUIEventListener(UIEventName.UIActivity_activityEnd + this.model.activityId, this.refreshActivity, this);
        this.actions.mountClockEffect(this.getChildByUrl('bg/ddp_time_bg01/common_icon_time'));
        this.actions.startFinalRewardGlow(this.getChildByUrl('bg/line6/guang'));
        try {
            await this.model.loadInfo();
            if (!this.refreshActivity()) return;
            const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
            const documents: string[] = [];
            const stages = this.model.info?.['list'] ?? [];
            stages.forEach(stage =>
                stage['rewards'].forEach(reward => {
                    reward['reward'].forEach(item => {
                        const document = json.getItemData(item['id'])?.document;
                        if (document) documents.push(document);
                    });
                }),
            );
            await Promise.all([
                this.registerPrefabs([
                    ArtPath['FX_yybaihuojiantou'].path,
                    ArtPath['FX_shanguang'].path,
                    UIName.UIRewardBubble,
                ]),
                ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasesByDocuments(
                    documents,
                ),
                ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadItems3SpriteAtlas(),
            ]);
            if (!this.refreshActivity()) return;
            this.initRewardBubbleNode();
            this.ready = true;
            if (this.enabledInHierarchy) this.refresh();
        } catch (error) {
            if (this.canOperate()) this.showError(error);
        }
    }

    protected onActivityResume(): void {
        if (!this.isSettling()) this.refresh();
    }

    private onStateChanged(): void {
        if (this.canOperate()) this.refresh();
    }

    private refresh(): void {
        if (!this.ready || !this.model.info || !cc.isValid(this.node, true)) return;
        if (this.actions.isElevatorMoving) return;
        this.closeRewardInfo();
        this.actions.clearRewardLights();
        this.rewardItems.forEach(item => {
            item.removeFromParent();
            item.destroy();
        });
        this.rewardItems = [];
        const stageId = this.presentationStage ?? this.model.info['stage'];
        const displayedStage = this.model.info['list'].find(stage => stage['id'] === stageId);
        const currentLine = this.lines[stageId - 1];
        this.currentStageHighlight.active = !!currentLine && stageId < 6;
        this.currentPositionMarker.active = !!currentLine;
        if (currentLine) {
            const stageOffset = currentLine.y - this.lines[0].y;
            if (this.currentStageHighlight.active) {
                this.currentStageHighlight.setPosition(this.currentStageHighlight.x, currentLine.y - 0);
            }
            this.currentPositionMarker.setPosition(
                this.currentPositionMarker.x,
                this.currentPositionStartY + stageOffset,
            );
        }
        this.model.info['list'].forEach(stage => this.renderStage(stage, stageId));
        this.completedLineOverlays.forEach((overlay, index) => {
            overlay.active = index < stageId - 1;
            overlay.setSiblingIndex(overlay.parent.children.length - 1);
        });
        const complete = stageId === 6 && displayedStage?.['status'] === 1;
        this.getChildByUrl('bg/useBtn').active = !complete;
        this.probabilityButton.node.active = !complete;
        const isFree = displayedStage?.['cost'] === 0;
        this.getChildByUrl('bg/useBtn/num').active = !isFree;
        this.getChildByUrl('bg/useBtn/sp').active = !isFree;
        this.getChildByUrl('bg/useBtn/tt').x = isFree ? 0 : this.useBtnTitleStartX;
        this.setLabel(
            this.getChildByUrl('bg/useBtn/num'),
            complete ? '已完成' : (displayedStage?.['cost'].toString() ?? ''),
        );
        const button = this.getChildByUrl('bg/useBtn').getComponent(cc.Button);
        button.interactable =
            !this.isSettling() && !this.model.drawing && !this.model.drawUncertain && this.model.info['stage'] < 6;
        this.probabilityButton.interactable = !this.isSettling();
    }

    private renderStage(stage: StepPeakStage, currentStage: number): void {
        const line = this.lines[stage['id'] - 1];
        const template = this.itemTemplates[stage['id'] - 1];
        if (!line || !template) return;
        const count = stage['rewards'].length;
        const spacing = Math.min(150, line.width / Math.max(count, 1));
        stage['rewards'].forEach((reward, index): void => {
            const node = cc.instantiate(template);
            node.parent = line;
            this.rewardItems.push(node);
            node.x = template.x + (index - (count - 1) / 2) * spacing;
            const rewardNode = node.getChildByName('reward');
            const free = node.getChildByName('free');
            if (free) {
                free.active = stage['id'] === 6 && stage['status'] !== 1;
                const lock = free.getChildByName('lock');
                if (lock) lock.active = (this.model.info?.['stage'] ?? 0) < stage['id'];
            }
            const lock = node.getChildByName('lock');
            if (lock) {
                lock.active =
                    stage['id'] === 6 && stage['status'] !== 1 && (this.model.info?.['stage'] ?? 0) < stage['id'];
            }
            const selected = this.selectedReward;
            const claimed =
                reward['status'] === 1 ||
                (!!selected && stage['id'] === selected.stage && reward['id'] === selected.id);
            const lamp = node.getChildByName('yy_icon_deng');
            if (lamp) lamp.active = stage['id'] === currentStage && !claimed;
            const light = node.getChildByName('yy_icon_light');
            if (light) {
                light.active = false;
                if (stage['id'] === currentStage && !claimed) this.actions.addRewardLight(reward['id'], light);
            }
            const complete = node.getChildByName('complete');
            if (complete) {
                complete.active = claimed;
            }
            this.renderReward(node, rewardNode, reward);
            const arrowNode = node.getChildByName('arrow');
            const arrowPrefab = this.getPrefab(ArtPath['FX_yybaihuojiantou'].path);
            if (arrowNode) {
                arrowNode.active =
                    stage['status'] !== 1 &&
                    stage['id'] >= currentStage &&
                    reward['upgrade'] === 1 &&
                    reward['status'] === 0 &&
                    !(selected && stage['id'] === selected.stage && reward['id'] === selected.id) &&
                    !!arrowPrefab;
            }
            if (arrowNode?.active && arrowPrefab) {
                this.actions.startUpgradeArrow(arrowNode, arrowPrefab);
            }
            node.active = true;
        });
    }

    private renderReward(node: cc.Node, rewardNode: cc.Node, reward: StepPeakReward): void {
        const background = node.getComponent(cc.Sprite);
        if (background) background.enabled = false;
        const boxReward = reward['box'] === 1;
        const rewardItem = reward['reward'][0];
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const spriteAtlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const item = boxReward ? undefined : json.getItemData(rewardItem['id']);
        const hasItemDetails = !!item && DETAIL_ITEM_CATEGORIES.includes(item.cate);
        const sprite = rewardNode.getChildByName('sp')?.getComponent(cc.Sprite);
        if (sprite) {
            const system3Atlas = spriteAtlas.getSpriteAtlas(PlistConfig.synitem3.name);
            const frame = boxReward
                ? (system3Atlas?.getSpriteFrame(`${reward['boximage']}.png`) ??
                  system3Atlas?.getSpriteFrame(`${reward['boximage']}`))
                : item
                  ? spriteAtlas.getSpriteFrame(item.res.toString(), item.document)
                  : undefined;
            const nullableSprite: { spriteFrame: cc.SpriteFrame | null } = sprite;
            nullableSprite.spriteFrame = frame ?? null;
            sprite.node.opacity = reward['status'] === 1 ? 140 : 255;
        }
        const details = node.getChildByName('common_details');
        const showDetails = (): void => {
            if (boxReward) this.showRewardInfo(reward, node);
            else if (hasItemDetails) UIUtil.playItemInfo(rewardItem['id'], false);
        };
        if (boxReward || hasItemDetails) {
            const button = node.getComponent(cc.Button) || node.addComponent(cc.Button);
            button.transition = cc.Button.Transition.NONE;
            node.on('click', showDetails, this);
        }
        if (details) {
            details.active = boxReward || hasItemDetails;
            if (details.active) {
                const button = details.getComponent(cc.Button) || details.addComponent(cc.Button);
                button.transition = cc.Button.Transition.NONE;
                details.on('click', showDetails, this);
            }
        }
        const number = rewardNode.getChildByName('num');
        if (number) {
            number.active = !boxReward && rewardItem['num'] > 1;
        }
        this.setLabel(number, boxReward ? '' : rewardItem['num'].toString());
    }

    private initRewardBubbleNode(): void {
        const prefab = this.getPrefab(UIName.UIRewardBubble);
        if (!prefab) {
            console.error('cannot find prefab:', UIName.UIRewardBubble);
            return;
        }
        const node = cc.instantiate(prefab);
        node.parent = this.getChildByUrl('bg');
        this.rewardBubbleCtrl = node.addComponent(UIRewardBubbleUICtrl);
        this.rewardBubbleCtrl.showRewards(false);
    }

    private showRewardInfo(reward: StepPeakReward, anchor: cc.Node): void {
        if (!this.rewardBubbleCtrl) return;
        const rewards = reward['reward'].map((item): Item => {
            const displayItem = new Item();
            displayItem.id = item['id'];
            displayItem.num = item['num'];
            return displayItem;
        });
        this.rewardBubbleCtrl.showRewards(true, rewards, anchor.convertToWorldSpaceAR(cc.v2(0, -90)));
        this.rewardBubbleVisible = true;
    }

    private onRewardBubbleOutsideClick(event: cc.Event.EventTouch): void {
        if (!this.rewardBubbleVisible) return;
        const target = event.target as cc.Node;
        const bubbleNode = this.rewardBubbleCtrl?.node;
        if (bubbleNode && (target === bubbleNode || target.isChildOf(bubbleNode))) return;
        this.closeRewardInfo();
    }

    private closeRewardInfo(): void {
        this.rewardBubbleCtrl?.showRewards(false);
        this.rewardBubbleVisible = false;
    }

    private onDrawClick(): void {
        if (!this.ready || !this.canOperate()) return;
        const stage = this.model.currentStage;
        if (
            this.model.drawing ||
            this.model.drawUncertain ||
            !stage ||
            stage['id'] >= 6 ||
            UIManager.Instance.GetUIView(UIName.UICommonBuyTip)
        )
            return;

        const cost = stage['cost'];
        if (!Number.isFinite(cost) || cost < 0) return;
        if (cost === 0) {
            this.playStepSound(SoundID.point);
            void this.onDraw();
            return;
        }

        const balance = PlayerManager.getInstance().HLDDZ_user.diamondCount;
        if (!Number.isFinite(balance)) {
            this.showError(new Error('无法获取钻石余额，请稍后重试'));
            return;
        }
        this.playStepSound(SoundID.point);
        this.drawConfirmation = { stage: stage['id'], cost, confirmed: false };
        this.emitUI(UIControllerName.UIController_UICommonBuyTip, {
            type: 2,
            shop_id: 0,
            texts: ['', `${cost}`, '一次抢购机会', `${balance}`],
            callBack: this.confirmDrawEvent,
        });
    }

    private onConfirmDraw(): void {
        if (this.drawConfirmation) this.drawConfirmation.confirmed = true;
    }

    private onUIViewClosed(data: { pathName: string }): void {
        if (data.pathName !== UIName.UICommonBuyTip || !this.drawConfirmation) return;
        const confirmation = this.drawConfirmation;
        // 确认按钮可能先同步关闭弹窗，再发出确认回调；等当前事件调用完成后再读取结果。
        void Promise.resolve().then((): void => this.finishDrawConfirmation(confirmation));
    }

    private finishDrawConfirmation(confirmation: DrawConfirmation): void {
        if (this.drawConfirmation !== confirmation) return;
        this.drawConfirmation = undefined;
        if (!confirmation.confirmed || !this.canOperate()) return;

        const stage = this.model.currentStage;
        if (!stage || stage['id'] !== confirmation.stage || stage['cost'] !== confirmation.cost) {
            this.showError(new Error('活动档位或价格已变化，请重新确认'));
            return;
        }

        const balance = PlayerManager.getInstance().HLDDZ_user.diamondCount;
        if (!Number.isFinite(balance)) {
            this.showError(new Error('无法获取钻石余额，请稍后重试'));
            return;
        }
        if (balance < confirmation.cost) {
            if (PlayerManager.getInstance().canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
            } else {
                this.emitUI(UIControllerName.UIController_UIDiamondBuy, confirmation.cost);
            }
            return;
        }
        void this.onDraw();
    }

    private async onDraw(): Promise<void> {
        const model = this.model;
        if (!this.ready || model.drawing || model.drawUncertain || !this.beginSettlement()) return;
        this.grandUnlockSoundPlayed = false;
        this.paymentEndTime = model.endTime;
        let completed = false;
        let finalFlight: Promise<void> | undefined;
        try {
            this.refresh();
            const [result] = await Promise.all([model.draw(), this.actions.playDrawFastAnimation()]);
            if (!this.checkActivityOwner()) return;
            const finalStage = result['upgrade_stage'] === 6;
            completed = finalStage || result['end_tag'] === ActivityEndTag.Ended;
            await this.playDrawHighlightAnimation(result['draw_stage'], result['id']);
            if (!this.checkActivityOwner()) return;

            const finalRewards = finalStage ? this.getFinalRewards(result) : undefined;
            const rewards = result['show'];
            await this.showRewardPopup(finalRewards ? rewards.slice(0, -finalRewards.length) : rewards);
            if (!this.checkActivityOwner()) return;
            if (result['upgrade_stage'] > result['draw_stage']) {
                await this.playStageUpgrade(result);
                if (!this.checkActivityOwner()) return;
            }
            this.selectedReward = { stage: result['draw_stage'], id: result['id'] };
            if (finalStage) {
                await this.playFinalLockDropAnimation();
                if (!this.checkActivityOwner()) return;
                this.showFinalStage();
                if (finalRewards) finalFlight = this.showRewardPopup(finalRewards, true);
                return;
            }
            this.refresh();
            if (completed || !this.refreshActivity()) return;
            try {
                await model.loadInfo();
                if (this.checkActivityOwner()) this.presentationStage = undefined;
            } catch (error) {
                if (!this.refreshActivity()) return;
                model.drawUncertain = true;
                throw error;
            }
        } catch (error) {
            this.actions?.cancelDrawHighlight();
            if (model.drawUncertain && this.getActivityModel() === model) {
                void model.loadInfo().catch((refreshError: unknown): void => {
                    console.error('[StepPeak] 活动状态查询失败', refreshError);
                });
                DataManager.getInstance().getModel<GameDataModel>(ModelName.GameData)?.netEnterInfo(true);
            }
            if (this.checkActivityOwner()) this.showError(error);
        } finally {
            // 终奖飞行不占用模型的抽奖锁，但仍属于本页的结算。
            model.finishDraw();
            if (finalFlight) await finalFlight;
            const open = this.finishSettlement();
            this.paymentEndTime = undefined;
            if (open) {
                if (completed) this.closeSelf();
                else this.onStateChanged();
            }
        }
    }

    private async playStageUpgrade(result: StepPeakDraw): Promise<void> {
        const targetLine = this.lines[result['upgrade_stage'] - 1];
        if (!targetLine || !this.lines[0]) {
            await this.actions.playUpgradeArrowAnimation(result['id']);
            return;
        }
        const targetY = this.currentPositionStartY + targetLine.y - this.lines[0].y;
        const previousY = this.currentPositionMarker.y;
        const movement = this.actions.playElevatorMovement(this.currentPositionMarker, targetY, (): void => {
            if (result['upgrade_stage'] < 6 && targetY > previousY) {
                this.playStepSound(SoundID.stepPeakUpgrade);
            }
        });
        await Promise.all([this.actions.playUpgradeArrowAnimation(result['id']), movement]);
        if (!this.checkActivityOwner()) return;
        this.presentationStage = result['upgrade_stage'];
        this.refresh();
    }

    private getFinalRewards(result: StepPeakDraw): StepPeakRewardItem[] | undefined {
        const finalReward = this.model.info?.['list'].find(stage => stage['id'] === 6)?.['rewards'][0];
        const configured = finalReward?.['reward'];
        if (!configured?.length || result['show'].length <= configured.length) return undefined;
        const rewards = result['show'].slice(-configured.length);
        return rewards.every(
            (item, index) => item['id'] === configured[index]['id'] && item['num'] === configured[index]['num'],
        )
            ? rewards
            : undefined;
    }

    private showRewardPopup(rewards: StepPeakRewardItem[], final = false): Promise<void> {
        if (rewards.length === 0) return Promise.resolve();
        return new Promise<void>((resolve): void => {
            const callback = `${UIEventName.StepPeak_confirmDraw}:rewardFly:${this.node.uuid}:${++this.rewardSequence}`;
            const finish = (): void => {
                if (this.rewardPopupResolver !== finish) return;
                this.rewardPopupResolver = undefined;
                this.removeUIEventListener(callback, finish, this);
                resolve();
            };
            this.rewardPopupResolver = finish;
            this.addUIEventListener(callback, finish, this);
            this.emitUI(UIControllerName.UIController_UICommonReward, {
                rewards,
                callback,
                enterSound: final && this.grandUnlockSoundPlayed ? '' : undefined,
            });
        });
    }

    private playFinalLockDropAnimation(): Promise<void> {
        const item = this.rewardItems.find(node => node.parent === this.lines[5]);
        const lock = item?.getChildByName('lock');
        return this.actions.playFinalLockDropAnimation(lock, (): void => {
            if (!this.grandUnlockSoundPlayed) {
                this.grandUnlockSoundPlayed = this.playStepSound(SoundID.superLucky);
            }
        });
    }

    private showFinalStage(): void {
        const info = this.model.info;
        const finalStage = info?.['list'].find(stage => stage['id'] === 6);
        const finalReward = finalStage?.['rewards'][0];
        if (!info || !finalStage || !finalReward) return;

        info['stage'] = 6;
        this.presentationStage = undefined;
        finalStage['status'] = 1;
        finalReward['status'] = 1;
        this.selectedReward = { stage: 6, id: finalReward['id'] };
        this.refresh();
    }

    private async playDrawHighlightAnimation(stageId: number, rewardId: number): Promise<void> {
        if (stageId !== this.model.info?.['stage']) return;
        await this.actions.playDrawHighlightAnimation(rewardId, (): void => {
            if (this.checkActivityOwner()) this.selectedReward = { stage: stageId, id: rewardId };
        });
    }

    private playStepSound(soundId: string): boolean {
        if (!this.checkActivityOwner() || !this.node.activeInHierarchy) return false;
        SoundManager.Instance.PlaySound(soundId);
        return true;
    }

    private showError(error: unknown): void {
        const message =
            error instanceof Error
                ? error.message
                : typeof error === 'object' && error !== null && 'msg' in error
                  ? String(error['msg'])
                  : '活动数据加载失败';
        const text = this.model.drawUncertain ? `${message}，抽奖状态待确认，请重新登录后查看` : message;
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text });
    }

    private setLabel(node: cc.Node | null, value: string): void {
        const label = node?.getComponent(cc.Label) || (node?.getComponent('cc.LabelSDF') as cc.Label | null);
        if (label) label.string = value;
    }

    private onBack(): void {
        if (UIUtil.canHandleKeyCodeBack(UIName.UIGiftStep)) this.close();
    }

    private close(): void {
        if (this.isSettling()) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    private openProbability(): void {
        if (!this.ready || !this.canOperate()) return;
        this.playStepSound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UIStepTip);
    }

    protected onDestroy(): void {
        this.node.off(cc.Node.EventType.TOUCH_END, this.onRewardBubbleOutsideClick, this, true);
        this.actions.destroy();
        this.drawConfirmation = undefined;
        this.rewardPopupResolver?.();
        super.onDestroy();
    }
}

interface ActionOptions {
    playSound: (soundId: string) => boolean;
    getFlashPrefab: () => cc.Prefab | null;
}

interface RewardLight {
    id: number;
    node: cc.Node;
}

interface DrawLightStep {
    index: number | null;
    delay: number;
    rollSound?: boolean;
}

interface TweenAction {
    cancel?: () => void;
}

const DRAW_FAST_STEP_SECONDS = 0.1;
const DRAW_SLOW_STEP_SECONDS = 0.3;
const DRAW_CONFIRM_SECONDS = 0.2;
const ROLL_SOUND_MIN_INTERVAL_MS = 200;
const UPGRADE_ARROW_MOVE_SECONDS = 0.5;
const UPGRADE_ARROW_MOVE_DISTANCE = 20;
const FINAL_LOCK_DROP_SECONDS = 0.5;
const FINAL_LOCK_DROP_DISTANCE = 80;

/** 动作随步步登巅弹窗实例创建和清理，不持有购买与发奖状态。 */
class ActionHelper {
    private readonly rewardLights: RewardLight[] = [];
    private readonly upgradeArrow: TweenAction = {};
    private readonly elevator: TweenAction = {};
    private readonly finalLock: TweenAction = {};
    private drawLightCallback?: () => void;
    private finishDrawLightSteps?: () => void;
    private finalRewardGlow?: cc.Tween<cc.Node>;
    private lastRollSoundAt = -Infinity;

    constructor(
        private readonly owner: cc.Component,
        private readonly options: ActionOptions,
    ) {}

    public get isElevatorMoving(): boolean {
        return !!this.elevator.cancel;
    }

    public mountClockEffect(target: cc.Node): void {
        void UIUtil.add_FX_zhizhendonghua(target, 0.8);
    }

    public startFinalRewardGlow(target: cc.Node | null): void {
        if (!target) return;
        this.finalRewardGlow = cc.tween(target).by(4, { angle: 360 }).repeatForever().start();
    }

    public startUpgradeArrow(target: cc.Node, prefab: cc.Prefab): void {
        const arrow = cc.instantiate(prefab);
        arrow.parent = target;
        arrow.setPosition(0, 0);
        const state = arrow.getComponent(cc.Animation)?.play(ArtPath['FX_yybaihuojiantou'].clip);
        if (state) state.wrapMode = cc.WrapMode.Loop;
    }

    public clearRewardLights(): void {
        this.rewardLights.length = 0;
    }

    public addRewardLight(id: number, node: cc.Node): void {
        this.rewardLights.push({ id, node });
    }

    public playDrawFastAnimation(): Promise<void> {
        this.lastRollSoundAt = -Infinity;
        const count = this.rewardLights.length;
        if (count === 0) return Promise.resolve();
        if (count === 1) {
            this.setRewardLight(0, true);
            return this.playDrawLightSteps([
                { index: -1, delay: DRAW_FAST_STEP_SECONDS },
                { index: 0, delay: DRAW_FAST_STEP_SECONDS },
                { index: -1, delay: DRAW_FAST_STEP_SECONDS },
                { index: 0, delay: DRAW_FAST_STEP_SECONDS },
            ]);
        }

        const steps: DrawLightStep[] = [];
        for (let index = 0; index < count; index++) {
            steps.push({ index, delay: DRAW_FAST_STEP_SECONDS, rollSound: true });
        }
        for (let index = count - 2; index >= 1; index--) {
            steps.push({ index, delay: DRAW_FAST_STEP_SECONDS, rollSound: true });
        }
        return this.playDrawLightSteps(steps);
    }

    public async playDrawHighlightAnimation(rewardId: number, onConfirmed: () => void): Promise<boolean> {
        const selectedIndex = this.rewardLights.findIndex(light => light.id === rewardId);
        if (selectedIndex < 0) return false;
        const selectedLight = this.rewardLights[selectedIndex].node;
        const count = this.rewardLights.length;

        if (count > 1) {
            const steps: DrawLightStep[] = [];
            for (let index = 0; index <= selectedIndex; index++) {
                steps.push({ index, delay: DRAW_SLOW_STEP_SECONDS, rollSound: index < selectedIndex });
            }
            await this.playDrawLightSteps(steps);
        } else {
            await this.playDrawLightSteps([{ index: null, delay: DRAW_SLOW_STEP_SECONDS }]);
        }
        if (!cc.isValid(this.owner.node, true)) return true;
        this.options.playSound(SoundID.cardReveal);
        onConfirmed();
        this.playDrawConfirmation(selectedLight);
        await this.playDrawLightSteps([{ index: null, delay: DRAW_CONFIRM_SECONDS }]);
        if (cc.isValid(this.owner.node, true)) this.setRewardLight(-1);
        return true;
    }

    public cancelDrawHighlight(): void {
        this.finishDrawLightSteps?.();
    }

    public playElevatorMovement(marker: cc.Node, targetY: number, onArrival: () => void): Promise<void> {
        const tween = cc.tween(marker).to(UPGRADE_ARROW_MOVE_SECONDS * 2, { y: targetY }, { easing: 'linear' });
        return this.playTween(tween, this.elevator, onArrival);
    }

    public playUpgradeArrowAnimation(rewardId: number): Promise<void> {
        const light = this.rewardLights.find(item => item.id === rewardId);
        const arrow = light?.node.parent?.getChildByName('arrow');
        if (!arrow?.active) return Promise.resolve();

        const startY = arrow.y;
        const startOpacity = arrow.opacity;
        const tween = cc
            .tween(arrow)
            .to(
                UPGRADE_ARROW_MOVE_SECONDS,
                { y: startY + UPGRADE_ARROW_MOVE_DISTANCE, opacity: 0 },
                { easing: 'sineOut' },
            )
            .call((): void => {
                arrow.y = startY;
                arrow.opacity = startOpacity;
            })
            .to(
                UPGRADE_ARROW_MOVE_SECONDS,
                { y: startY + UPGRADE_ARROW_MOVE_DISTANCE, opacity: 0 },
                { easing: 'sineOut' },
            );
        return this.playTween(tween, this.upgradeArrow);
    }

    public playFinalLockDropAnimation(lock: cc.Node | null | undefined, onDrop: () => void): Promise<void> {
        if (!lock?.active) return Promise.resolve();
        const tween = cc
            .tween(lock)
            .to(0.06, { angle: 12 })
            .to(0.06, { angle: -12 })
            .to(0.06, { angle: 8 })
            .to(0.06, { angle: -8 })
            .to(0.05, { angle: 0 })
            .call(onDrop)
            .by(
                FINAL_LOCK_DROP_SECONDS,
                { y: -FINAL_LOCK_DROP_DISTANCE, angle: -45, opacity: -255 },
                { easing: 'sineIn' },
            );
        return this.playTween(tween, this.finalLock);
    }

    public destroy(): void {
        this.finalRewardGlow?.stop();
        this.finalRewardGlow = undefined;
        this.upgradeArrow.cancel?.();
        this.elevator.cancel?.();
        this.finalLock.cancel?.();
        this.cancelDrawHighlight();
        this.clearRewardLights();
    }

    private playTween(tween: cc.Tween<cc.Node>, action: TweenAction, onFinished?: () => void): Promise<void> {
        return new Promise<void>((resolve): void => {
            const finish = (): void => {
                action.cancel = undefined;
                resolve();
            };
            action.cancel = (): void => {
                tween.stop();
                finish();
            };
            tween
                .call((): void => {
                    onFinished?.();
                    finish();
                })
                .start();
        });
    }

    private playDrawLightSteps(steps: DrawLightStep[]): Promise<void> {
        if (steps.length === 0) return Promise.resolve();
        return new Promise<void>((resolve): void => {
            let index = 0;
            const finish = (): void => {
                if (this.drawLightCallback) this.owner.unschedule(this.drawLightCallback);
                this.drawLightCallback = undefined;
                this.finishDrawLightSteps = undefined;
                resolve();
            };
            const advance = (): void => {
                if (!cc.isValid(this.owner.node, true) || index >= steps.length) {
                    finish();
                    return;
                }
                const step = steps[index++];
                this.drawLightCallback = (): void => {
                    if (cc.isValid(this.owner.node, true) && step.index !== null) {
                        this.setRewardLight(step.index, true, step.rollSound === true);
                    }
                    advance();
                };
                this.owner.scheduleOnce(this.drawLightCallback, step.delay);
            };
            this.finishDrawLightSteps = finish;
            advance();
        });
    }

    private playDrawConfirmation(light: cc.Node): void {
        const item = light.parent;
        const complete = item?.getChildByName('complete');
        const lamp = item?.getChildByName('yy_icon_deng');
        if (lamp) lamp.active = false;
        if (complete) {
            const scale = complete.scale;
            complete.active = true;
            complete.scale = 0;
            cc.tween(complete)
                .to(0.12, { scale: scale * 1.2 }, { easing: 'backOut' })
                .to(0.08, { scale })
                .start();
        }
        const flashPrefab = this.options.getFlashPrefab();
        if (item && flashPrefab) {
            const flash = cc.instantiate(flashPrefab);
            flash.parent = item;
            flash.setPosition(light.x, light.y);
            const animation = flash.getComponent(cc.Animation);
            if (animation) {
                animation.once(
                    'finished',
                    (): void => {
                        if (cc.isValid(flash, true)) flash.destroy();
                    },
                    this,
                );
                if (!animation.play('SG')) flash.destroy();
            } else {
                flash.destroy();
            }
        }
        const scale = light.scale;
        cc.tween(light)
            .to(0.1, { scale: scale * 1.15 })
            .to(0.1, { scale })
            .start();
    }

    private setRewardLight(activeIndex: number, feedback = false, rollSound = false): void {
        const previousIndex = this.rewardLights.findIndex(light => light.node.active);
        this.rewardLights.forEach((light, index): void => {
            light.node.active = index === activeIndex;
        });
        if (feedback) DataManager.getInstance().playVibrateShort(HapticStyle.Light);
        if (
            rollSound &&
            activeIndex >= 0 &&
            previousIndex >= 0 &&
            activeIndex !== previousIndex &&
            this.rewardLights.length > 1
        ) {
            const now = Date.now();
            if (
                now - this.lastRollSoundAt >= ROLL_SOUND_MIN_INTERVAL_MS &&
                this.options.playSound(SoundID.stepPeakRoll)
            ) {
                this.lastRollSoundAt = now;
            }
        }
    }
}
