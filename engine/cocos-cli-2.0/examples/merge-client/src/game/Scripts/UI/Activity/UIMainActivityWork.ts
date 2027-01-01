import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import NetConfig from '../../Config/NetConfig';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type { GiftRealDataModel, SevenDataModel } from '../../DataModel/GiftDataModel';
import type TaskDataModel from '../../DataModel/TaskDataModel';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UIActivityEntryUICtrl from '../Common/UIActivityEntryUICtrl';
import UICommonBubbleUICtrl from '../Common/UICommonBubbleUICtrl';
import MainAsset from '../../Main/MainAsset';
import { type activityItemData, type GiftEntryData, type SevenRewardDataChangedEvent } from '../../Config/types';
import { PlistConfig } from '../../Config/PlistConfig';
import { ServiceName, ModelName, ActivityLocation, SoundID } from '../../Config/Constant';

interface IconConfig {
    rootUrl: string;
    rootNode: cc.Node;
    batchItems: BatchItems2x;
}

type MainActivityIconData =
    | { kind: 'activity'; activity: activityItemData }
    | { kind: 'gift'; giftEntry: GiftEntryData }
    | { kind: 'sevenReward'; spriteFrame: cc.SpriteFrame | null };

interface MainActivityIconNode {
    kind: MainActivityIconData['kind'];
    node: cc.Node;
}

export default class UIMainActivityWork extends UIComponent {
    private static readonly SevenRewardEntryId = -7;

    private activityModel: ActivityDataModel = DataManager.getInstance().getModel(
        ModelName.ActivityData,
    ) as ActivityDataModel;
    private giftModel: GiftRealDataModel = DataManager.getInstance().getModel(
        ModelName.GiftRealData,
    ) as GiftRealDataModel;
    private taskModel: TaskDataModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
    private sevenModel: SevenDataModel = DataManager.getInstance().getModel(ModelName.SevenData) as SevenDataModel;

    private iconConfigs: Map<number, IconConfig> = new Map();
    private iconNodeMap: Map<number, MainActivityIconNode[]> = new Map();
    private refreshVersion: number = 0;
    private newPlayerGiftBubbleCtrl?: UICommonBubbleUICtrl;
    private newPlayerGiftEffectPreloadStarted: boolean = false;
    private readonly newPlayerGiftTexts: Record<number, string> = {
        1: '再完成{}个任务，即可领取下一个礼包',
        2: '达到{}级，即可领取下一个礼包',
    };

    private mainAsset!: MainAsset;

    async onLoad() {
        super.onLoad();

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.addUIEventListener(UIEventName.UISevenReward_DataChanged, this.onSevenRewardDataChanged, this);
        if (this.shouldShowNewPlayerGift()) {
            this.preloadNewPlayerGiftEffect();
        }

        try {
            await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasByDocument(
                PlistConfig.activityIcons.name,
            );
        } catch {
            // 图标资源失败不能阻断活动数据请求和入口节点创建。
        }

        if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) {
            return;
        }

        this.initIconConfigs();

        this.addUIEventListener(UIEventName.UIMain_refreshActivity, this.refreshActivity, this);
        this.addUIEventListener(UIEventName.UIMain_refreshUI, this.onMainStateChanged, this);

        // 每秒回调一次
        this.schedule(this.onTick, 1, cc.macro.REPEAT_FOREVER, 1);

        this.emitUI(UIEventName.UIActivity_getActivityData);
        if (this.sevenModel.active === 1) {
            void this.refreshActivity();
        }
        if (PlayerManager.getInstance().new_reward === 1) {
            this.sevenModel.netInfo(true);
        }
    }

    private initIconConfigs() {
        this.iconConfigs.clear();
        const leftRootUrl = 'topLeft/activityIcons';
        const rightRootUrl = 'topRight/activityIcons';
        const leftRootNode = this.getChildByUrl(leftRootUrl);
        const rightRootNode = this.getChildByUrl(rightRootUrl);
        this.iconConfigs.set(ActivityLocation.Left, {
            rootUrl: leftRootUrl,
            rootNode: leftRootNode,
            batchItems: this.configureBatchItems(leftRootNode),
        });

        this.iconConfigs.set(ActivityLocation.Right, {
            rootUrl: rightRootUrl,
            rootNode: rightRootNode,
            batchItems: this.configureBatchItems(rightRootNode),
        });
    }

    private configureBatchItems(rootNode: cc.Node): BatchItems2x {
        const batchItems = rootNode.getComponent(BatchItems2x) || rootNode.addComponent(BatchItems2x);
        batchItems.itemDepth = 1;
        batchItems.viewportCulling = false;
        batchItems.refresh();
        return batchItems;
    }

    private onTick() {
        this.updateAllCountdowns();
    }

    private onClickActivity(eventOrButton: cc.Event.EventCustom | cc.Button): void {
        const target = ((eventOrButton as cc.Button).node ||
            (eventOrButton as cc.Event.EventCustom).currentTarget) as cc.Node;
        if (!target) {
            return;
        }

        const activityId = target.name ? parseInt(target.name, 10) : 0;
        if (!activityId) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);

        if (activityId === UIMainActivityWork.SevenRewardEntryId) {
            this.emitUI(UIControllerName.UIController_UISevenReward);
            return;
        }

        if (activityId === ActivityType.GiftNewPlayer) {
            void this.showNewPlayerGiftBubble(target);
            return;
        }

        const isMist = activityId === ActivityType.MistBoard || activityId === ActivityType.MistBoard2;
        if (isMist && this.activityModel.isPreviewPeriod(activityId)) {
            void this.showMistPreviewBubble(target, activityId);
            return;
        }

        this.emitUI(UIEventName.UIActivity_openActivity, activityId);
    }

    private onSevenRewardDataChanged(data?: SevenRewardDataChangedEvent): void {
        void this.refreshActivity();
        if (data?.autoOpen && this.sevenModel.active === 1 && this.sevenModel.canReward === 1) {
            this.emitUI(UIControllerName.UIController_UISevenReward);
        }
    }

    private async showNewPlayerGiftBubble(target: cc.Node): Promise<void> {
        const taskId = this.taskModel.getCurrentLineTaskId();
        const taskConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(taskId);
        const contentParts = (taskConfig?.new_content || '').split(',');
        if (contentParts.length !== 2) {
            return;
        }

        const contentType = Number(contentParts[0]);
        const count = Number(contentParts[1]);
        const template = this.newPlayerGiftTexts[contentType];
        if (!template || !Number.isSafeInteger(count) || count <= 0) {
            return;
        }
        const content = template.replace('{}', String(count));

        const targetParent = target.parent;
        if (!targetParent) {
            return;
        }

        const worldPosition = targetParent.convertToWorldSpaceAR(cc.v2(target.x - 108, target.y + 14));
        const ctrl = await this.getNewPlayerGiftBubbleCtrl();
        if (!ctrl || !cc.isValid(ctrl, true)) {
            return;
        }

        ctrl.initData({ content, worldPosition });
    }

    private async showMistPreviewBubble(target: cc.Node, activityId: number): Promise<void> {
        const activity = this.activityModel.getActivityDataMap(activityId) as activityItemData | undefined;
        if (!activity) {
            return;
        }

        const startTime = Number(activity['start_time']);
        if (!Number.isFinite(startTime)) {
            return;
        }

        const serverTime = PlayerManager.getInstance().getCurrentServerTime();
        const remainSeconds = Math.max(0, startTime - serverTime);
        const remainMinutes = Math.floor(remainSeconds / 60);
        const hours = Math.floor(remainMinutes / 60);
        const minutes = remainMinutes % 60;
        const targetParent = target.parent;
        if (!targetParent) {
            return;
        }

        const worldPosition = targetParent.convertToWorldSpaceAR(cc.v2(target.x - 108, target.y + 14));
        const content = `离活动开始还剩${hours}时${minutes}分`;
        const ctrl = await this.getNewPlayerGiftBubbleCtrl();
        if (!ctrl || !cc.isValid(ctrl, true) || !cc.isValid(target, true)) {
            return;
        }

        ctrl.initData({ content, worldPosition, direction: 'left' });
        const talkNode = ctrl.getChildByUrl('root/talkNode');
        talkNode.x = 40;
        talkNode.getChildByName('talk').x = -120;
        talkNode.getChildByName('textBg').x = -255;
        talkNode.getChildByName('textBg').scaleX = -1;
    }

    private async getNewPlayerGiftBubbleCtrl(): Promise<UICommonBubbleUICtrl | null> {
        if (this.newPlayerGiftBubbleCtrl && cc.isValid(this.newPlayerGiftBubbleCtrl, true)) {
            return this.newPlayerGiftBubbleCtrl;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UICommonBubble);
        if (!prefab || !cc.isValid(this.node, true)) {
            return null;
        }

        if (this.newPlayerGiftBubbleCtrl && cc.isValid(this.newPlayerGiftBubbleCtrl, true)) {
            return this.newPlayerGiftBubbleCtrl;
        }

        const bubbleNode = cc.instantiate(prefab);
        bubbleNode.active = false;
        bubbleNode.parent = this.node;

        const uiMask = this.getChildByUrl('uiMask');
        if (uiMask) {
            bubbleNode.setSiblingIndex(uiMask.getSiblingIndex());
        }

        const ctrl = bubbleNode.getComponent(UICommonBubbleUICtrl) || bubbleNode.addComponent(UICommonBubbleUICtrl);
        this.newPlayerGiftBubbleCtrl = ctrl;
        return ctrl;
    }

    private shouldShowNewPlayerGift(): boolean {
        if (!this.taskModel || this.taskModel.isLineTaskFinished()) {
            return false;
        }

        const welcomeConfig = NetConfig.getInstance().getGlobalById('WelcomeId');
        const welcomeRange = welcomeConfig?.['price'];
        const startTaskId = Number(welcomeRange?.[0]?.['Id']);
        const endTaskId = Number(welcomeRange?.[1]?.['Id']);
        const currentTaskId = this.taskModel.getCurrentLineTaskId();
        if (
            !Number.isFinite(startTaskId) ||
            !Number.isFinite(endTaskId) ||
            startTaskId >= endTaskId ||
            currentTaskId <= 0
        ) {
            return false;
        }

        return currentTaskId > startTaskId && currentTaskId < endTaskId;
    }

    private onMainStateChanged(): void {
        const isEntryShown = (this.iconNodeMap.get(ActivityLocation.Right) || []).some(
            entry =>
                entry.kind === 'gift' &&
                entry.node.name === String(ActivityType.GiftNewPlayer) &&
                cc.isValid(entry.node, true),
        );
        const shouldShowEntry = this.getNewPlayerGiftEntry() !== null;
        if (!shouldShowEntry) {
            this.newPlayerGiftBubbleCtrl?.hide();
        }
        if (isEntryShown !== shouldShowEntry) {
            void this.refreshActivity();
        }
    }

    private getNewPlayerGiftEntry(): GiftEntryData | null {
        if (!this.shouldShowNewPlayerGift()) {
            return null;
        }

        const gift = NetConfig.getInstance().getGiftByGiftId(ActivityType.GiftNewPlayer);
        if (!gift) {
            return null;
        }
        this.preloadNewPlayerGiftEffect();

        return {
            giftId: ActivityType.GiftNewPlayer,
            endTime: 0,
            displayName: gift['name'],
            iconName: gift['res'],
            showCountdown: false,
        };
    }

    private preloadNewPlayerGiftEffect(): void {
        if (this.newPlayerGiftEffectPreloadStarted) {
            return;
        }

        this.newPlayerGiftEffectPreloadStarted = true;
        void this.mainAsset.registerPrefab(ArtPath['FX_xslb_baoxiang'].path).then(prefab => {
            if (!prefab && cc.isValid(this, true)) {
                this.newPlayerGiftEffectPreloadStarted = false;
            }
        });
    }

    async refreshActivity(): Promise<void> {
        const version = ++this.refreshVersion;

        await Promise.all([
            this.refreshActivityIcons(ActivityLocation.Left, version),
            this.refreshActivityIcons(ActivityLocation.Right, version),
        ]);
    }

    private async refreshActivityIcons(location: number, version: number): Promise<void> {
        if (version !== this.refreshVersion || !cc.isValid(this, true) || !cc.isValid(this.node, true)) {
            return;
        }

        const sevenRewardSpriteFrame =
            location === ActivityLocation.Right
                ? (ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                      'icon_seven',
                      PlistConfig.activityIcons.name,
                  ) ?? null)
                : null;

        // 已有入口同步更新；只有新增入口才等待资源，避免回包刷新时清空整列。
        if (!this.updateActivityIcons(location, null, sevenRewardSpriteFrame)) {
            return;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UIActivityEntry);
        if (!prefab || version !== this.refreshVersion || !cc.isValid(this, true) || !cc.isValid(this.node, true)) {
            return;
        }

        // 加载期间活动可能结束或收到更新，重新读取模型，不提交旧快照。
        this.updateActivityIcons(location, prefab, sevenRewardSpriteFrame);
    }

    private updateActivityIcons(
        location: number,
        prefab: cc.Prefab | null,
        sevenRewardSpriteFrame: cc.SpriteFrame | null = null,
    ): boolean {
        const iconConfig = this.iconConfigs.get(location);
        if (!iconConfig || !cc.isValid(iconConfig.rootNode, true)) {
            return false;
        }

        const visibleActivities = this.activityModel.getVisibleActivities(location);
        const visibleGifts =
            location === ActivityLocation.Right
                ? this.giftModel
                      .getVisibleGiftEntries()
                      .filter(giftEntry => giftEntry.giftId !== ActivityType.GiftNewPlayer)
                : [];
        const newPlayerGiftEntry = location === ActivityLocation.Right ? this.getNewPlayerGiftEntry() : null;

        const orderedEntries: MainActivityIconData[] = [
            ...(newPlayerGiftEntry ? [{ kind: 'gift' as const, giftEntry: newPlayerGiftEntry }] : []),
            ...visibleActivities.map(activity => ({ kind: 'activity' as const, activity })),
            ...visibleGifts.map(giftEntry => ({ kind: 'gift' as const, giftEntry })),
        ];
        const currentServerTime = PlayerManager.getInstance().getCurrentServerTime();
        const showSevenRewardEntry =
            this.sevenModel.active === 1 &&
            this.sevenModel.count < 7 &&
            (this.sevenModel.endTime <= 0 || currentServerTime < this.sevenModel.endTime);
        if (location === ActivityLocation.Right && showSevenRewardEntry) {
            const sevenRewardEntry: MainActivityIconData = {
                kind: 'sevenReward',
                spriteFrame: sevenRewardSpriteFrame,
            };
            const levelGiftIndex = orderedEntries.findIndex(
                entry => entry.kind === 'gift' && entry.giftEntry.giftId === ActivityType.GiftLevel,
            );
            orderedEntries.splice(
                levelGiftIndex >= 0 ? levelGiftIndex + 1 : orderedEntries.length,
                0,
                sevenRewardEntry,
            );
        }

        const oldNodes = this.iconNodeMap.get(location) || [];
        const remainingNodes = oldNodes.slice();
        const nodes: MainActivityIconNode[] = [];
        let needsPrefab = false;

        for (const entry of orderedEntries) {
            const name =
                entry.kind === 'activity'
                    ? String(entry.activity['id'])
                    : entry.kind === 'gift'
                      ? String(entry.giftEntry.giftId)
                      : String(UIMainActivityWork.SevenRewardEntryId);
            const oldIndex = remainingNodes.findIndex(
                oldEntry =>
                    oldEntry.kind === entry.kind &&
                    oldEntry.node.name === name &&
                    cc.isValid(oldEntry.node, true) &&
                    cc.isValid(oldEntry.node.getComponent(UIActivityEntryUICtrl), true),
            );
            const oldEntry = oldIndex >= 0 ? remainingNodes.splice(oldIndex, 1)[0] : undefined;
            let itemNode = oldEntry?.node;
            if (!itemNode) {
                if (!prefab || (entry.kind === 'sevenReward' && !entry.spriteFrame)) {
                    needsPrefab = true;
                    continue;
                }
                itemNode = cc.instantiate(prefab);
                if (!itemNode) {
                    continue;
                }
                itemNode.name = name;
                itemNode.parent = iconConfig.rootNode;
            }

            const ctrl = itemNode.getComponent(UIActivityEntryUICtrl) || itemNode.addComponent(UIActivityEntryUICtrl);
            if (!ctrl) {
                itemNode.removeFromParent();
                itemNode.destroy();
                continue;
            }

            if (entry.kind === 'activity') {
                ctrl.initData(entry.activity);
            } else if (entry.kind === 'gift') {
                ctrl.initGiftData(entry.giftEntry);
            } else if (entry.spriteFrame) {
                ctrl.initSevenRewardData(entry.spriteFrame);
            }
            const buttonUrl = `${iconConfig.rootUrl}/${itemNode.name}`;
            this.view[buttonUrl] = itemNode;
            if (!oldEntry) {
                this.AddButtonListener(buttonUrl, this.onClickActivity, this);
            }
            nodes.push({ kind: entry.kind, node: itemNode });
        }

        for (const entry of remainingNodes) {
            const node = entry.node;
            const buttonUrl = `${iconConfig.rootUrl}/${node.name}`;
            if (this.view[buttonUrl] === node) {
                delete this.view[buttonUrl];
            }
            if (cc.isValid(node)) {
                node.targetOff(this);
                // destroy 延迟到帧末，先移出父节点，避免旧入口参与本帧布局。
                node.removeFromParent();
                node.destroy();
            }
        }

        this.iconNodeMap.set(location, nodes);
        const structureChanged =
            oldNodes.length !== nodes.length || nodes.some((entry, index) => entry.node !== oldNodes[index]?.node);
        if (structureChanged) {
            nodes.forEach((entry, index) => entry.node.setSiblingIndex(index));
            iconConfig.rootNode.getComponent(cc.Layout)?.updateLayout();
            iconConfig.batchItems.refresh();
        }
        return needsPrefab;
    }

    private updateAllCountdowns() {
        this.iconNodeMap.forEach(entries => {
            for (const entry of entries) {
                if (cc.isValid(entry.node, true)) {
                    entry.node.getComponent(UIActivityEntryUICtrl)?.updateCountdown();
                }
            }
        });
    }

    onDestroy(): void {
        super.onDestroy();
        this.refreshVersion++;
        this.unschedule(this.onTick);
        this.iconNodeMap.forEach(nodes => {
            for (const entry of nodes) {
                if (cc.isValid(entry.node)) {
                    entry.node.targetOff(this);
                }
            }
        });
        this.iconNodeMap.clear();
        this.newPlayerGiftBubbleCtrl = undefined;
    }
}
