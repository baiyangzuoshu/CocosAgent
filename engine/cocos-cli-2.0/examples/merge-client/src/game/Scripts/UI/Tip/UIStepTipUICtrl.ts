import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { BundleName, ItemCate, ModelName, ServiceName, SoundID } from '../../Config/Constant';
import { Item } from '../../Config/JsonTypes';
import { PlistConfig } from '../../Config/PlistConfig';
import { UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type StepPeakDataModel from '../../DataModel/StepPeakDataModel';
import type { StepPeakReward } from '../../DataModel/StepPeakDataModel';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import UIUtil from '../Util/UIUtil';

const DETAIL_ITEM_CATEGORIES = [
    ItemCate.Chess,
    ItemCate.Generator,
    ItemCate.SynthesisProp,
    ItemCate.Shears,
    ItemCate.Sand,
];

export default class UIStepTipUICtrl extends UIPop {
    private model!: StepPeakDataModel;
    private template!: cc.Node;
    private rows: cc.Node[] = [];
    private rewardBubbleCtrl?: UIRewardBubbleUICtrl;
    private rewardBubbleVisible = false;
    private pendingRewardInfo?: { reward: StepPeakReward; anchor: cc.Node };

    public onLoad(): void {
        super.onLoad();
        this.init(UIName.UIStepTip);
        const model = DataManager.getInstance().getModel<StepPeakDataModel>(ModelName.StepPeakData);
        if (!model) {
            this.closeSelf();
            return;
        }
        this.model = model;
        this.node.on(cc.Node.EventType.TOUCH_END, this.onRewardBubbleOutsideClick, this, true);
        this.template = this.getChildByUrl('bg/list');
        this.template.active = false;
        this.AddButtonListener('bg/closeBtn', this.close, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onBack, this);
        this.addUIEventListener(UIEventName.StepPeak_stateChanged, this.refresh, this);
        void this.initRewardBubbleNode().catch((error: unknown): void => {
            console.warn('[StepPeak] 奖励气泡加载失败:', error);
        });
        this.refresh();
    }

    private refresh(): void {
        this.closeRewardInfo();
        this.pendingRewardInfo = undefined;
        this.rows.forEach(row => row.destroy());
        this.rows = [];
        const stage = this.model.currentStage;
        if (!stage) return;
        const rewards: { reward: StepPeakReward; probability: number; order: number }[] = [];
        stage['rewards'].forEach((reward, order) => {
            const probability = this.model.getProbability(stage['id'], reward['id']);
            if (probability !== undefined && Number.isFinite(probability)) {
                rewards.push({ reward, probability, order });
            }
        });
        rewards.sort((a, b) => {
            const aComplete = a.reward['status'] === 1;
            const bComplete = b.reward['status'] === 1;
            if (aComplete !== bComplete) return aComplete ? 1 : -1;
            return aComplete ? a.order - b.order : b.probability - a.probability || a.order - b.order;
        });
        const sort = this.getChildByUrl('bg/sort');
        rewards.forEach(({ reward, probability }, index): void => {
            const row = cc.instantiate(this.template);
            row.parent = sort;
            row.active = true;
            row.setPosition(0, -index * this.template.height);
            this.rows.push(row);
            const icon = row.getChildByName('item')?.getChildByName('sp')?.getComponent(cc.Sprite);
            const boxReward = reward['box'] === 1;
            const rewardItem = reward['reward'][0];
            const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
            const spriteAtlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
            const item = boxReward ? undefined : json.getItemData(rewardItem['id']);
            const hasItemDetails = !!item && DETAIL_ITEM_CATEGORIES.includes(item.cate);
            if (icon) {
                const system3Atlas = spriteAtlas.getSpriteAtlas(PlistConfig.synitem3.name);
                const frame = boxReward
                    ? (system3Atlas?.getSpriteFrame(`${reward['boximage']}.png`) ??
                      system3Atlas?.getSpriteFrame(`${reward['boximage']}`))
                    : item
                      ? spriteAtlas.getSpriteFrame(item.res.toString(), item.document)
                      : undefined;
                const nullableIcon: { spriteFrame: cc.SpriteFrame | null } = icon;
                nullableIcon.spriteFrame = frame ?? null;
            }
            const itemNode = row.getChildByName('item');
            const details = itemNode?.getChildByName('common_details');
            const showDetails = (): void => {
                if (boxReward && details) this.showRewardInfo(reward, details);
                else if (hasItemDetails) UIUtil.playItemInfo(rewardItem['id'], false);
            };
            if (itemNode && (boxReward || hasItemDetails)) {
                const button = itemNode.getComponent(cc.Button) || itemNode.addComponent(cc.Button);
                button.transition = cc.Button.Transition.NONE;
                itemNode.on('click', showDetails, this);
            }
            if (details) {
                details.active = boxReward || hasItemDetails;
                if (details.active) {
                    const button = details.getComponent(cc.Button) || details.addComponent(cc.Button);
                    button.transition = cc.Button.Transition.NONE;
                    details.on('click', showDetails, this);
                }
            }
            const rewardNumber = row.getChildByName('item')?.getChildByName('num');
            if (rewardNumber) rewardNumber.active = !boxReward && rewardItem['num'] > 1;
            this.setLabel(rewardNumber, boxReward ? '' : rewardItem['num'].toString());
            const complete = row.getChildByName('complete');
            const probabilityLabel = row.getChildByName('num');
            if (complete) complete.active = reward['status'] === 1;
            if (probabilityLabel) probabilityLabel.active = reward['status'] !== 1;
            this.setLabel(probabilityLabel, `${probability}%`);
        });
    }

    private async initRewardBubbleNode(): Promise<void> {
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            UIName.UIRewardBubble,
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab) {
            console.error('cannot find prefab:', UIName.UIRewardBubble);
            return;
        }
        if (!cc.isValid(this.node, true)) return;
        const node = cc.instantiate(prefab);
        node.parent = this.getChildByUrl('bg');
        this.rewardBubbleCtrl = node.addComponent(UIRewardBubbleUICtrl);
        this.rewardBubbleCtrl.showRewards(false);
        const pendingRewardInfo = this.pendingRewardInfo;
        this.pendingRewardInfo = undefined;
        if (pendingRewardInfo && cc.isValid(pendingRewardInfo.anchor, true)) {
            this.showRewardInfo(pendingRewardInfo.reward, pendingRewardInfo.anchor);
        }
    }

    private showRewardInfo(reward: StepPeakReward, anchor: cc.Node): void {
        if (!this.rewardBubbleCtrl) {
            this.pendingRewardInfo = { reward, anchor };
            return;
        }
        const rewards = reward['reward'].map((item): Item => {
            const displayItem = new Item();
            displayItem.id = item['id'];
            displayItem.num = item['num'];
            return displayItem;
        });
        this.rewardBubbleCtrl.showRewards(true, rewards, anchor.convertToWorldSpaceAR(cc.v2()));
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

    private setLabel(node: cc.Node | null | undefined, value: string): void {
        const label = node?.getComponent(cc.Label) || (node?.getComponent('cc.LabelSDF') as cc.Label | null);
        if (label) label.string = value;
    }

    private onBack(): void {
        if (UIUtil.canHandleKeyCodeBack(UIName.UIStepTip)) this.close();
    }

    private close(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    protected onDestroy(): void {
        this.node.off(cc.Node.EventType.TOUCH_END, this.onRewardBubbleOutsideClick, this, true);
        this.pendingRewardInfo = undefined;
        super.onDestroy();
    }
}
