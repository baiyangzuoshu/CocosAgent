import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import TableView from '../../../FrameWork/ui/TableView';
import UIActivity from '../../../FrameWork/ui/UIActivity';
import { ArtPath } from '../../Config/ArtPath';
import { ServiceName, GiftType, LayerZIndex, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type MistDataModel from '../../DataModel/MistDataModel';
import type ShopDataModel from '../../DataModel/ShopDataModel';
import GameBoardEffect from '../../Game/GameBoardEffect';
import type { TBFogTaskReward } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import NetConfig from '../../Config/NetConfig';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { getMistRewardFrame } from '../Mist2/Mist2Assets';
import UITapDismiss from '../Util/UITapDismiss';
import UIUtil from '../Util/UIUtil';
import { formatQuickMergeTip } from './MistQuickMergeTip';
import { getMistDataModel, getMistPopupUIName } from './MistUIRoute';

type MistTaskNode = cc.Node & {
    __mistTaskLockDropFinish?: (() => void) | undefined;
    __mistTaskVipRewardReady?: boolean;
};

type PendingTaskReward = { node: cc.Node; worldPosition: cc.Vec2 };

export default class UIMistTaskUICtrl extends UIActivity<MistDataModel> {
    needCount = 0;
    shopID = 0;
    id = 0;
    btnAwaitTime = 0;
    private cloneItem!: cc.Node;
    private myScrollView!: cc.ScrollView;
    private itemArr: TBFogTaskReward[] = [];
    private vipBuyFxPrefab: cc.Prefab | null = null;
    private vipBuyFxNode: cc.Node | null = null;
    private vipBuyFxLoading = false;
    private readonly vipRewardRotationNodes = new Set<cc.Node>();
    private previousTaskVip: number = -1;
    private vipJustUnlocked: boolean = false;
    private lockDropIndex: number = 0;
    private pendingVipConfirmation = false;
    private readonly pendingTaskRewards = new Map<string, PendingTaskReward>();

    public onLoad(): void {
        super.onLoad();
        this.fitTaskPanel();
        this.init(getMistPopupUIName(UIName.UIMistTask, this.node));
        this.timeLabel = this.getChildByUrl('bg/common_icon_time/time').getComponent(cc.Label);

        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/btn_gren_l', this.vipBuyBtnEvent, this);
        this.AddButtonListener('bg/stgh_jdlz_06/quickMerge/button', this.toggleQuickMergeTip, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.myScrollView = this.getChildByUrl('bg/New ScrollView').getComponent(cc.ScrollView);
        const itemTemplate = this.getChildByUrl('bg/item');
        this.cloneItem = cc.instantiate(itemTemplate);
        this.cloneItem.active = true; // 隐藏模板
        itemTemplate.active = false;
        this.myScrollView.content.removeAllChildren();
    }

    private fitTaskPanel(): void {
        // 公共弹窗已适配根节点。按标题和外移后的价格留边，解锁时不移动任务列表。
        const panel = this.getChildByUrl('bg');
        const title = this.getChildByUrl('bg/title');
        const price = this.getChildByUrl('bg/btn_gren_l/num');
        const top = title.y + title.height / 2;
        const bottom = price.parent.y + price.y - price.height / 2;
        const origin = cc.view.getVisibleOrigin();
        const size = cc.view.getVisibleSize();
        const lower = this.node.convertToNodeSpaceAR(origin);
        const upper = this.node.convertToNodeSpaceAR(cc.v2(origin.x + size.width, origin.y + size.height));
        const margin = 24;
        panel.scale = Math.min(1, (upper.y - lower.y - 2 * margin) / (top - bottom), (upper.x - lower.x) / 750);
        const minY = lower.y + margin - bottom * panel.scale;
        const maxY = upper.y - margin - top * panel.scale;
        panel.y = Math.min(maxY, Math.max(panel.y, minY));
    }

    protected getActivityModel(): MistDataModel | undefined {
        return getMistDataModel(this.node);
    }

    protected onActivityStart(): void {
        this.addUIEventListener(UIEventName.UIActivity_activityEnd + this.model.activityId, this.refreshActivity, this);
        this.addUIEventListener(UIEventName.UIMistTaskUICtrl_refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIMistGame_quickMergeChanged, this.onQuickMergeChanged, this);
        this.addUIEventListener(UIEventName.UIMistTaskUICtrl_rewardResult, this.onTaskRewardResult, this);
        this.addUIEventListener(UIEventName.UIShop_DiamondBuySuccess, this.onDiamondBuySuccess, this);
        this.addUIEventListener(UIEventName.UIMistTask_confirmVipBuy, this.buyGo, this);
        this.addUIEventListener(UIEventName.UIShopUI_buyCancel, this.onVipBuyCancel, this);
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);

        this.refreshVipPrice();
        this.refreshQuickMergeBenefit(this.model.getTaskVip());
        this.model.netFogboardTaskinfo();
        void this.refreshVipBuyFx();
        this.initCommonTimeFx();
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/common_icon_time'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 0.8);
        }
    }

    private onQuickMergeChanged(activityId: number): void {
        if (activityId === this.model.activityId) this.refreshQuickMergeBenefit(this.model.getTaskVip());
    }

    private refreshQuickMergeBenefit(vip: number): void {
        const showBenefit = this.model.taskAutoMergeOpen;
        const group = 'bg/stgh_jdlz_06/quickMerge';
        this.getChildByUrl('bg/btn_gren_l').active = vip === 0;
        this.getChildByUrl('bg/stgh_jdlz_06/New Node').active = !showBenefit;
        this.getChildByUrl(group).active = showBenefit;
        if (!showBenefit || vip !== 0) this.getChildByUrl(`${group}/bubble`).active = false;

        // 任务 VIP 和棋盘等级可能先后到达，未拿到本期等级时不显示旧进度。
        const info = showBenefit && vip === 1 ? this.model.quickMergeInfo : undefined;
        const button = `${group}/button`;
        const progress = `${button}/progress`;
        const caption = info ? `一键合成器(${info.level}级)` : '一键合成器';
        UIUtil.setLabelString(this.getChildByUrl(`${button}/titleRow/caption`), caption);
        this.getChildByUrl(progress).active = !!info;
        if (!info) {
            this.getChildByUrl(`${group}/levelBubble`).active = false;
            return;
        }

        const points = this.model.getTaskPoint();
        const goal = points + info.remaining;
        const full = info.remaining <= 0;
        this.getChildByUrl(`${progress}/fill`).getComponent(cc.Sprite).fillRange = full ? 1 : points / goal;
        UIUtil.setLabelString(this.getChildByUrl(`${progress}/percent`), full ? '已满级' : `${points}/${goal}`);
        UIUtil.setRichTextString(
            this.getChildByUrl(`${group}/levelBubble/progress`),
            formatQuickMergeTip(info.level, info.remaining),
        );
    }

    private toggleQuickMergeTip(button: cc.Button): void {
        if (!this.canOperate() || !this.model.taskAutoMergeOpen) return;
        const unlocked = this.model.getTaskVip() === 1;
        if (unlocked && !this.model.quickMergeInfo) return;
        const bubble = this.getChildByUrl(`bg/stgh_jdlz_06/quickMerge/${unlocked ? 'levelBubble' : 'bubble'}`);
        bubble.active = !bubble.active;
        if (!bubble.active) return;
        UITapDismiss.bind(
            bubble,
            () => {
                bubble.active = false;
            },
            { contentNode: bubble, toggleNode: button.node },
        );
    }

    protected refreshUI(): void {
        if (!this.refreshActivity()) return;
        this.refreshVipPrice();
        if (this.itemArr.length <= 0) {
            const datas = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbFogTaskReward();
            datas.forEach(item => {
                this.itemArr.push(item);
            });
            this.itemArr.sort((a, b) => {
                return a.id - b.id;
            });
        }

        // 检测 VIP 解锁
        const currentVip = this.model.getTaskVip();
        this.vipJustUnlocked = this.previousTaskVip === 0 && currentVip === 1;
        if (this.vipJustUnlocked) {
            this.lockDropIndex = 0;
        }

        this.refreshQuickMergeBenefit(currentVip);
        const tableView = this.myScrollView.node.getComponent(TableView);
        if (tableView) {
            tableView.refreshVisibleItems();
            this.previousTaskVip = currentVip;
            return;
        }

        this.myScrollView.content.removeAllChildren();
        // 初始化 TableView
        const newTableView = this.myScrollView.node.addComponent(TableView);
        // 定义数据绑定回调
        const bindCallback = this.bindRankItem.bind(this);
        // 定义点击事件回调
        const clickCallback = this.onTableViewItemClick.bind(this);

        // 注入依赖
        newTableView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.cloneItem,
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

        this.scrollToFirstClaimableTask();
        this.previousTaskVip = currentVip;
    }

    private scrollToFirstClaimableTask(): void {
        const point = this.model.getTaskPoint();
        let targetIndex = -1;
        for (let i = 0; i < this.itemArr.length; i++) {
            const d = this.itemArr[i];
            if (d.need <= point) {
                targetIndex = i;
            } else {
                break;
            }
        }
        // 全部已领取，滚动到最后一个满足积分的任务
        if (targetIndex < 0) {
            for (let i = this.itemArr.length - 1; i >= 0; i--) {
                if (this.itemArr[i].need <= point) {
                    targetIndex = i;
                    break;
                }
            }
        }
        if (targetIndex < 0) return;
        const scrollPercent = 1 - targetIndex / Math.max(1, this.itemArr.length - 1);

        this.myScrollView.scrollToPercentVertical(scrollPercent, 0.5);
    }

    private async refreshVipBuyFx(): Promise<void> {
        if (GameBoardEffect.isPrefabEffectDisabled()) {
            if (this.vipBuyFxNode && cc.isValid(this.vipBuyFxNode)) {
                this.vipBuyFxNode.destroy();
            }
            this.vipBuyFxNode = null;
            return;
        }
        if (this.vipBuyFxLoading || (this.vipBuyFxNode && cc.isValid(this.vipBuyFxNode))) {
            return;
        }

        const target = this.getChildByUrl('bg/btn_gren_l/guang');
        if (!target || !cc.isValid(target) || !target.activeInHierarchy) {
            return;
        }

        this.vipBuyFxLoading = true;
        try {
            if (!this.vipBuyFxPrefab) {
                await this.registerPrefabs([ArtPath['FX_jiesuovip'].path]);
                this.vipBuyFxPrefab = this.getPrefab(ArtPath['FX_jiesuovip'].path);
            }

            if (
                !this.canOperate() ||
                GameBoardEffect.isPrefabEffectDisabled() ||
                !this.vipBuyFxPrefab ||
                !cc.isValid(target) ||
                !target.activeInHierarchy
            ) {
                return;
            }

            if (this.vipBuyFxNode && cc.isValid(this.vipBuyFxNode)) {
                this.vipBuyFxNode.destroy();
            }

            const fxNode = cc.instantiate(this.vipBuyFxPrefab);
            fxNode.name = 'FX_jiesuovip';
            fxNode.parent = target;
            fxNode.setPosition(0, 0);
            fxNode.getComponent(cc.Animation).play(ArtPath['FX_jiesuovip'].clip);
            this.vipBuyFxNode = fxNode;
        } finally {
            this.vipBuyFxLoading = false;
        }
    }

    private playLockPulse(node: cc.Node): void {
        if (!cc.isValid(node) || !node.active) return;
        cc.Tween.stopAllByTarget(node);
        node.scale = 1;
        if (GameBoardEffect.isEffectDisabled()) return;
        cc.tween(node)
            .to(0.4, { scale: 1.5 }, { easing: 'sineOut' })
            .to(0.4, { scale: 1 }, { easing: 'sineIn' })
            .start();
    }

    /**
     * VIP 解锁后，锁节点播放掉落动画：抖动 0.1s → 上移 → 下落消失
     */
    private playLockDrop(node: cc.Node, delay: number, onDone: () => void): void {
        if (!cc.isValid(node)) {
            onDone();
            return;
        }
        const oldFinish = (node as MistTaskNode).__mistTaskLockDropFinish;
        if (oldFinish) {
            oldFinish();
            onDone();
            return;
        }
        cc.Tween.stopAllByTarget(node);
        const originalY = node.y;
        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            cc.Tween.stopAllByTarget(node);
            (node as MistTaskNode).__mistTaskLockDropFinish = undefined;
            if (cc.isValid(node)) {
                node.angle = 0;
                node.y = originalY;
                node.opacity = 0;
                node.active = false;
            }
            onDone();
        };
        (node as MistTaskNode).__mistTaskLockDropFinish = finish;
        if (GameBoardEffect.isEffectDisabled()) {
            finish();
            return;
        }
        cc.tween(node)
            .delay(delay)
            // 抖动 0.1s
            .to(0.025, { angle: 8 })
            .to(0.025, { angle: -8 })
            .to(0.025, { angle: 5 })
            .to(0.025, { angle: 0 })
            // 向上位移
            .to(0.15, { y: originalY + 30, opacity: 255 }, { easing: 'quadOut' })
            // 向下掉落
            .to(0.3, { y: originalY - 200, opacity: 0 }, { easing: 'quadIn' })
            .call(finish)
            .start();
    }

    private onEffectModeChanged(data?: { disabled?: boolean; prefabDisabled?: boolean }): void {
        const disabled = data?.disabled === true;
        const prefabDisabled = data?.prefabDisabled ?? disabled;
        if (prefabDisabled) {
            if (this.vipBuyFxNode && cc.isValid(this.vipBuyFxNode)) {
                this.vipBuyFxNode.destroy();
            }
            this.vipBuyFxNode = null;
            const timeNode = this.getChildByUrl('bg/common_icon_time');
            timeNode?.children.filter(child => child.name.indexOf('FX_') === 0).forEach(child => child.destroy());
        }
        if (!disabled) {
            this.forEachVisibleVipLock((lockNode, rewardNode) => {
                const rewardReady = (lockNode as MistTaskNode).__mistTaskVipRewardReady === true;
                if (!this.vipJustUnlocked && (rewardNode.active || rewardReady)) {
                    this.playLockPulse(lockNode);
                }
            });
            if (prefabDisabled) {
                return;
            }
            this.initCommonTimeFx();
            void this.refreshVipBuyFx();
            return;
        }
        this.forEachVisibleVipLock(lockNode => {
            const finishLockDrop = (lockNode as MistTaskNode).__mistTaskLockDropFinish;
            finishLockDrop?.();
            cc.Tween.stopAllByTarget(lockNode);
            lockNode.setScale(1, 1);
        });
    }

    private forEachVisibleVipLock(callback: (lockNode: cc.Node, rewardNode: cc.Node) => void): void {
        const content = this.myScrollView?.content;
        if (!content || !cc.isValid(content)) return;
        content.children.forEach(itemNode => {
            const vipNode = itemNode.getChildByName('vip');
            const rewardNode = vipNode?.getChildByName('reward');
            const lockNode = vipNode?.getChildByName('lock');
            if (rewardNode && lockNode && lockNode.active && cc.isValid(rewardNode) && cc.isValid(lockNode)) {
                callback(lockNode, rewardNode);
            }
        });
    }

    refreshItem(node: cc.Node, d: TBFogTaskReward) {
        this.startVipRewardRotation(node);
        node.getChildByName('text').getComponent(cc.Label).string = `使用${d.need}个工具`;
        node.getChildByName('percent').getComponent(cc.Label).string = `${this.model.getTaskPoint()}/${d.need}`;
        node.getChildByName('stgh_jdlz_01').getChildByName('stgh_jdlz_02').getComponent(cc.Sprite).fillRange =
            this.model.getTaskPoint() / d.need;

        const freeNode = node.getChildByName('free');
        const sf1 = getMistRewardFrame(this.model.activityId, d.rewards[0].id);
        if (sf1) {
            freeNode.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = sf1;
        }
        const freeNumNode = freeNode.getChildByName('sp').getChildByName('num');
        freeNumNode.active = d.rewards[0].num > 1;
        freeNumNode.getComponent(cc.Label).string = `${d.rewards[0].num}`;
        const freeRewardComplete = this.model.getTaskRewardState(d.id);
        freeNode.getChildByName('complete').active = freeRewardComplete;
        const freeRewardNode = freeNode.getChildByName('reward');
        freeRewardNode.active = !this.model.getTaskRewardState(d.id) && this.model.getTaskPoint() >= d.need;
        freeNode.getChildByName('sp').y =
            freeRewardNode.active || freeRewardComplete
                ? this.cloneItem.getChildByName('free').getChildByName('sp').y
                : 0;

        const vipNode = node.getChildByName('vip');
        const sf2 = getMistRewardFrame(this.model.activityId, d.rewards_vip[0].id);
        if (sf2) {
            vipNode.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = sf2;
        }
        const vipNumNode = vipNode.getChildByName('sp').getChildByName('num');
        vipNumNode.active = d.rewards_vip[0].num > 1;
        vipNumNode.getComponent(cc.Label).string = `${d.rewards_vip[0].num}`;
        const vipRewardNode = vipNode.getChildByName('reward');
        const vipLockNode = vipNode.getChildByName('lock');
        vipLockNode.off(cc.Node.EventType.TOUCH_END, this.onVipLockClick, this);
        vipLockNode.on(cc.Node.EventType.TOUCH_END, this.onVipLockClick, this);
        const vipRewardComplete = this.model.getTaskVipRewardState(d.id);
        const vipRewardReady = !vipRewardComplete && this.model.getTaskPoint() >= d.need;
        const vipUnlocked = this.model.getTaskVip() === 1;
        vipLockNode.active = !vipUnlocked || this.vipJustUnlocked;
        (vipLockNode as MistTaskNode).__mistTaskVipRewardReady = vipRewardReady;
        vipNode.getChildByName('complete').active = vipRewardComplete;
        vipRewardNode.active = vipUnlocked && vipRewardReady;
        this.refreshVipRewardPosition(vipNode);
        if (vipLockNode.active) {
            // VIP 未解锁但奖励积分已达标时，lock 节点播放一次缩放动画
            if (!vipUnlocked && vipRewardReady && !this.vipJustUnlocked) {
                this.playLockPulse(vipLockNode);
            }
            // VIP 刚解锁，lock 播放掉落动画后隐藏
            if (this.vipJustUnlocked) {
                const dropIndex = this.lockDropIndex++;
                this.playLockDrop(vipLockNode, dropIndex * 0.05, () => {
                    if (cc.isValid(vipNode, true)) this.refreshVipRewardPosition(vipNode);
                });
            }
        }

        const eventBtn = freeRewardNode.getComponent(cc.Button) as unknown as { data: TBFogTaskReward };
        freeRewardNode.off('click', this.clickIcon, this);
        freeRewardNode.on('click', this.clickIcon, this);
        eventBtn.data = d;

        const eventBtnvip = vipRewardNode.getComponent(cc.Button) as unknown as { data: TBFogTaskReward };
        vipRewardNode.off('click', this.clickvipIcon, this);
        vipRewardNode.on('click', this.clickvipIcon, this);
        eventBtnvip.data = d;
    }

    private refreshVipRewardPosition(vipNode: cc.Node): void {
        const showOriginalPosition =
            vipNode.getChildByName('reward').active ||
            vipNode.getChildByName('complete').active ||
            vipNode.getChildByName('lock').active;
        const template = this.cloneItem.getChildByName('vip');
        vipNode.getChildByName('sp').y = showOriginalPosition ? template.getChildByName('sp').y : 0;
        vipNode.getChildByName('stgh_jdlz_09t').y = showOriginalPosition
            ? template.getChildByName('stgh_jdlz_09t').y
            : 0;
    }

    private startVipRewardRotation(itemNode: cc.Node): void {
        const rotationNode = itemNode.getChildByName('vip')?.getChildByName('stgh_jdlz_09t');
        if (!rotationNode || this.vipRewardRotationNodes.has(rotationNode)) return;

        this.vipRewardRotationNodes.add(rotationNode);
        cc.tween(rotationNode).by(2, { angle: 360 }).repeatForever().start();
    }

    private onVipLockClick(): void {
        if (this.model.getTaskVip() === 1) return;
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '解锁vip，进度达标可获得奖励' });
    }

    clickvipIcon(v1: { data: TBFogTaskReward; node: cc.Node }) {
        const d = v1.data;
        if (this.model.getTaskPoint() < d.need) return;
        if (!this.model.getTaskVipRewardState(d.id) && 1 === this.model.getTaskVip()) {
            this.requestTaskReward(d.id, 2, v1.node.parent);
            return;
        }

        this.vipBuyBtnEvent();
    }
    clickIcon(v1: { data: TBFogTaskReward; node: cc.Node }) {
        const d = v1.data;
        if (this.model.getTaskPoint() < d.need) return;
        if (!this.model.getTaskRewardState(d.id)) {
            this.requestTaskReward(d.id, 1, v1.node.parent);
            return;
        }
        if (!this.model.getTaskVipRewardState(d.id) && 1 === this.model.getTaskVip()) {
            this.requestTaskReward(d.id, 2, v1.node.parent.parent.getChildByName('vip'));
            return;
        }
    }

    private requestTaskReward(id: number, type: number, rewardNode: cc.Node): void {
        const key = `${type}:${id}`;
        if (!this.canOperate() || this.pendingTaskRewards.has(key)) return;
        const icon = rewardNode.getChildByName('sp');
        const flyNode = cc.instantiate(icon);
        flyNode.active = false;
        this.pendingTaskRewards.set(key, {
            node: flyNode,
            worldPosition: icon.convertToWorldSpaceAR(cc.v2(0, 0)),
        });
        this.model.netFogboardTaskreward(id, type);
    }

    private onTaskRewardResult(data: { activityId: number; id: number; type: number; success: boolean }): void {
        if (data.activityId !== this.model.activityId) return;
        const key = `${data.type}:${data.id}`;
        const pending = this.pendingTaskRewards.get(key);
        if (!pending) return;
        this.pendingTaskRewards.delete(key);
        if (!data.success || !this.canOperate()) {
            pending.node.destroy();
            return;
        }
        this.myScrollView.stopAutoScroll();
        const flyNode = pending.node;
        flyNode.parent = this.node;
        flyNode.zIndex = LayerZIndex.Max;
        flyNode.setPosition(this.node.convertToNodeSpaceAR(pending.worldPosition));
        flyNode.active = true;
        SoundManager.Instance.PlaySound(SoundID.shouqian);
        cc.tween(flyNode)
            .to(0.6, { y: flyNode.y + 100, opacity: 0 }, { easing: 'sineOut' })
            .call(() => flyNode.destroy())
            .start();
    }
    /**
     * 业务逻辑：绑定排行榜项的数据
     * @param node 列表项节点
     * @param data 数据对象
     */
    private bindRankItem(node: cc.Node, res: unknown) {
        const d = res as TBFogTaskReward;
        this.refreshItem(node, d);
    }
    /**
     * 处理 TableView 的列表项点击事件
     * @param itemId 数据索引
     * @param node 列表项节点
     */
    private onTableViewItemClick(_itemId: number, _node: cc.Node) {}

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    private refreshVipPrice(): void {
        const gift = NetConfig.getInstance().getGiftByType(GiftType.Mist);
        const price = gift?.['price']?.[0]?.['num'];
        this.getChildByUrl('bg/btn_gren_l/num').getComponent(cc.Label).string = String(price ?? '');
    }

    vipBuyBtnEvent() {
        if (!this.canOperate() || this.pendingVipConfirmation) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const d = NetConfig.getInstance().getGiftByType(GiftType.Mist);
        if (!d) {
            return;
        }
        this.needCount = d?.['price'][0]['num'];
        this.shopID = d['id'];
        this.id = d['id'];

        this.pendingVipConfirmation = true;
        this.emitUI(UIControllerName.UIController_UICommonBuyTip, {
            type: 2,
            gift_id: this.shopID,
            shop_id: 0,
            texts: ['', `${this.needCount}`, d['name'], `${PlayerManager.getInstance().HLDDZ_user.diamondCount}`],
            callBack: UIEventName.UIMistTask_confirmVipBuy,
        });
    }

    private onDiamondBuySuccess(payload: { id: number }): void {
        if (!payload || this.shopID <= 0 || payload.id !== this.shopID || !this.canOperate()) {
            return;
        }
        this.model.netFogboardTaskinfo();
        if (this.model.hasQuickMergeBoard && !this.model.quickMergeInfo) {
            this.emitUI(UIEventName.UIMistGame_requestRefresh);
        }
    }

    private checkDiamondBalance(): boolean {
        if (PlayerManager.getInstance().HLDDZ_user.diamondCount >= this.needCount) return true;
        if (PlayerManager.getInstance().canBuyDiamond === 0) {
            this.emitUI(UIControllerName.UIController_UIDiamondTip);
        } else {
            this.emitUI(UIControllerName.UIController_UIDiamondBuy, this.needCount);
        }
        return false;
    }

    protected onDestroy(): void {
        this.pendingTaskRewards.forEach(reward => reward.node.destroy());
        this.pendingTaskRewards.clear();
        this.vipRewardRotationNodes.forEach(node => {
            if (cc.isValid(node)) cc.Tween.stopAllByTarget(node);
        });
        this.vipRewardRotationNodes.clear();
        if (this.cloneItem && cc.isValid(this.cloneItem)) this.cloneItem.destroy();
        super.onDestroy();
    }

    private onVipBuyCancel(payload: { id: number }): void {
        if (payload?.id === this.shopID) this.pendingVipConfirmation = false;
    }

    buyGo(id?: number) {
        if (!this.pendingVipConfirmation || id !== this.shopID) return;
        this.pendingVipConfirmation = false;
        if (!this.canOperate() || this.model.getTaskVip() === 1) return;
        this.btnAwaitTime = 20.0;
        if (!this.checkDiamondBalance()) return;
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        shopModel.netDiamondBuy(2, this.shopID);
    }
}
