import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { ServiceName, SoundID, GameType, Items, MainTaskType, ModelIds, ModelName } from '../Config/Constant';
import { UIName, ActivityType } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type ActivityDataModel from '../DataModel/ActivityDataModel';
import type GameDataModel from '../DataModel/GameDataModel';
import type GuideDataModel from '../DataModel/GuideDataModel';
import type MapDataModel from '../DataModel/MapDataModel';
import type ShareDataModel from '../DataModel/ShareDataModel';
import type ShopDataModel from '../DataModel/ShopDataModel';
import type TaskDataModel from '../DataModel/TaskDataModel';
import type SignDataModel from '../DataModel/SignDataModel';
import type { GiftDataModel, GiftRealDataModel } from '../DataModel/GiftDataModel';
import { GuideIDs } from '../Guide/MainLineTask';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import MainBuildAccess from './MainBuildAccess';
import {
    type CommonRewardFlyItemArrivedData,
    type CommonRewardFlyResourceFirstArrivedData,
    type activityItemData,
} from '../Config/types';
import UIUtil from '../UI/Util/UIUtil';
import SelectBuild from './SelectBuild';
import BuildTouch from './BuildTouch';

const COOLDOWN = 0.5;

const BUILD_INFO_BOTTOM_SHOW_Y = -530;
const BUILD_INFO_BOTTOM_HIDE_Y = -1630;
const BUILD_INFO_TOP_SHOW_Y = 500;
const BUILD_INFO_TOP_HIDE_Y = 2000;
const TIP_BG_COLLAPSED = cc.v2(0, 0);

interface BuildPanelOptions {
    hideBuildInfo?: boolean;
}

function requireChild(parent: cc.Node, name: string): cc.Node {
    const child = parent.getChildByName(name);
    if (!child) {
        throw new Error(`MainWork child node not found: ${name}`);
    }
    return child;
}

function requireLabel(node: cc.Node): cc.Label {
    const label = node.getComponent(cc.Label);
    if (!label) {
        throw new Error(`MainWork label component not found: ${node.name}`);
    }
    return label;
}

export default class MainWork extends UIComponent {
    private powerLabel!: cc.Label;
    private goldLabel!: cc.Label;
    private buildInfoGoldLabel!: cc.Label;
    private gemLabel!: cc.Label;
    private buildTicketLabel!: cc.Label;
    private lvLabel!: cc.Label;
    private lvLoadingSprite!: cc.Sprite;
    private avatarNode!: cc.Node;
    private powerNode!: cc.Node;
    private powerDownNode!: cc.Node;
    private powerDownLabel!: cc.Label;
    private buildInfoBottom!: cc.Node;
    private buildInfoTop!: cc.Node;
    private itemTop!: cc.Node;
    private exitBtn!: cc.Node;
    private mainBottom!: cc.Node;
    private gameBtn!: cc.Node;
    private tipBg!: cc.Node;
    private buildInfoCloseBtn!: cc.Node;
    private activtyView!: cc.Node;
    private giftView!: cc.Node;
    private cooldown = 0;
    private diffY = 60;
    private cardBtn!: cc.Node;
    private buildModeActive = false;
    private buildInfoVisibleBeforePreview = false;
    private buildProgressForPreview = false;
    private buildPanelOpenRequest = 0;
    private buildInfoCloseVisible = true;
    private readonly latestResourceNums: Map<number, number> = new Map();
    private displayedLevel = 0;
    private residentTapReportAttempted = false;

    setAdaptDiff(diffY: number): void {
        this.diffY = diffY;
    }

    public initializeMainData(): void {
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        shopModel.netShopInfo();

        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        if (!taskModel.consumeLoginTaskSnapshot()) {
            taskModel.netMainTaskInfo();
        }

        const signModel = DataManager.getInstance().getModel(ModelName.SignData) as SignDataModel;
        const giftModel = DataManager.getInstance().getModel(ModelName.GiftData) as GiftDataModel;
        giftModel.netGiftinfo();

        const giftModel2 = DataManager.getInstance().getModel(ModelName.GiftRealData) as GiftRealDataModel;
        giftModel2.netGiftinfo();
        giftModel2.netGiftInfiniteInfo();

        const shareModel = DataManager.getInstance().getModel(ModelName.ShareData) as ShareDataModel;
        const playerManager = PlayerManager.getInstance();
        const jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
        if (jsonService.isModelOpen(playerManager.level, ModelIds.Login)) {
            signModel.netSignInfo();
        }
        //playerManager.extraStr = '213'
        if (playerManager.extraStr !== '') {
            if (jsonService.isModelOpen(playerManager.level, ModelIds.Share)) {
                shareModel.netShareInfo(Number(playerManager.extraStr));
            } else {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '未达到分享开启要求等级' });
            }
        } else {
            shareModel.netShareInfo(playerManager.role_id);
        }
    }

    onLoad(): void {
        super.onLoad();
        const top = requireChild(this.node, 'top');
        const item = requireChild(top, 'item');
        this.powerNode = requireChild(item, 'power');
        this.powerDownNode = requireChild(item, 'itemNumDown');
        this.powerLabel = requireLabel(requireChild(requireChild(this.powerNode, 'Bg'), 'num'));
        this.powerDownLabel = requireLabel(requireChild(requireChild(this.powerDownNode, 'Bg'), 'num'));
        this.goldLabel = requireLabel(requireChild(requireChild(requireChild(item, 'gold'), 'Bg'), 'num'));
        this.gemLabel = requireLabel(requireChild(requireChild(requireChild(item, 'gen'), 'Bg'), 'num'));
        this.buildInfoGoldLabel = requireLabel(this.getChildByUrl('top/buildInfo/gold/Bg/num'));
        this.buildTicketLabel = requireLabel(this.getChildByUrl('top/buildInfo/buildTicket/num'));
        const avatar = requireChild(item, 'avatar');
        this.avatarNode = avatar;
        this.lvLabel = requireLabel(requireChild(avatar, 'lvNum'));
        this.lvLoadingSprite = requireChild(requireChild(avatar, 'lv'), 'loading').getComponent(cc.Sprite);
        this.displayedLevel = PlayerManager.getInstance().level;

        const bottom = requireChild(this.node, 'bottom');
        this.buildInfoBottom = requireChild(bottom, 'buildInfo');
        this.mainBottom = requireChild(bottom, 'main');
        this.gameBtn = requireChild(bottom, 'gameBtn');
        this.tipBg = requireChild(this.buildInfoBottom, 'tip_bg1');
        this.tipBg.zIndex = 100;
        requireChild(this.buildInfoBottom, 'tip_bg1').zIndex = 100;
        this.tipBg.getChildByName('New ScrollView1').zIndex = 101;
        this.tipBg.getChildByName('New ScrollView2').zIndex = 101;
        this.tipBg.getChildByName('New ScrollView3').zIndex = 101;
        this.buildInfoCloseBtn = requireChild(this.buildInfoBottom, 'btn_close');

        this.buildInfoTop = requireChild(top, 'buildInfo');
        this.buildInfoBottom.active = false;
        this.buildInfoTop.active = false;
        this.itemTop = item;
        this.exitBtn = requireChild(requireChild(this.node, 'topLeft'), 'exitBtn');
        this.cardBtn = this.getChildByUrl('bottom/main/cardBtn');
        this.activtyView = this.getChildByUrl('topLeft/activityIcons');
        this.giftView = this.getChildByUrl('topRight/activityIcons');

        this.addUIEventListener(UIEventName.UIMain_refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIMainTaskUICtrl_refreshUI, this.refreshLevelProgress, this);
        this.addUIEventListener(UIEventName.UIGame_setItems, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIGame_setItems + Items.Change.toString(), this.refreshUI, this);
        this.addUIEventListener(UIEventName.coinChange, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIGame_setPower, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIView_Opened, this.closeAddBg, this);
        this.addUIEventListener(UIEventName.UIGame_setGem, this.refreshUI, this);
        this.addUIEventListener(UIEventName.levelChanged, this.refreshUI, this);
        this.addUIEventListener(UIEventName.MainTaskGuide_ShowBuildPanel, this.showBuildPanel, this);
        this.addUIEventListener(UIEventName.MainTaskGuide_CloseBuildPanel, this.closeBuildPanel, this);
        this.addUIEventListener(UIEventName.Map_BuildMoveStart, this.onBuildMoveStart, this);
        this.addUIEventListener(UIEventName.Map_BuildMoveFinished, this.onBuildMoveFinished, this);
        this.addUIEventListener(UIEventName.Map_BuildPreviewStarted, this.onBuildPreviewStarted, this);
        this.addUIEventListener(UIEventName.Map_BuildPreviewFinished, this.onBuildPreviewFinished, this);
        this.addUIEventListener(UIEventName.Map_BuildProgressStarted, this.onBuildProgressStarted, this);
        this.addUIEventListener(UIEventName.Map_BuildProgressFinished, this.onBuildProgressFinished, this);
        this.addUIEventListener(
            UIEventName.MainTaskGuide_SetBuildInfoCloseVisible,
            this.setBuildInfoCloseVisible,
            this,
        );
        this.addUIEventListener(UIEventName.MainTaskGuide_BackMain, this.clicBackMain, this);
        this.addUIEventListener(UIEventName.UICommonRewardFly_resourceFirstArrived, this.onResourceFirstArrived, this);
        this.addUIEventListener(UIEventName.UICommonRewardFly_itemArrived, this.onRewardItemArrived, this);
        this.addUIEventListener(UIEventName.UIMain_refreshCardBtn, this.refreshCardBtn, this);
        this.addUIEventListener(UIEventName.UIGame_powerTime, this.powerTime, this);
        this.addUIEventListener(UIEventName.Map_BuyBuildingRequested, this.onBuyBuildingRequested, this);
        this.addUIEventListener(UIEventName.gotoGame, this.gotoGame, this);

        this.initAddBgEvent();

        this.initResourceNumbers();
        this.refreshLevelProgress(false, 'init');
        this.refreshUI();
    }

    private initResourceNumbers(scope: 'all' | 'power' = 'all'): void {
        const playerManager = PlayerManager.getInstance();
        const power = playerManager.getItemNum(Items.Power);
        this.latestResourceNums.set(Items.Power, power);
        UIUtil.initRollingNumber(this.powerLabel, power);
        UIUtil.initRollingNumber(this.powerDownLabel, power);
        if (scope === 'power') {
            return;
        }
        this.latestResourceNums.set(Items.Coin, playerManager.getItemNum(Items.Coin));
        this.latestResourceNums.set(Items.Gem, playerManager.getItemNum(Items.Gem));
        this.latestResourceNums.set(Items.Change, playerManager.getItemNum(Items.Change));
        UIUtil.initRollingNumber(this.goldLabel, playerManager.getItemNum(Items.Coin));
        UIUtil.initRollingNumber(this.buildInfoGoldLabel, playerManager.getItemNum(Items.Coin));
        UIUtil.initRollingNumber(this.gemLabel, playerManager.getItemNum(Items.Gem));
        UIUtil.initRollingNumber(this.buildTicketLabel, playerManager.getItemNum(Items.Change));
    }

    private onBuyBuildingRequested(data: { gitemid: number; x: number; y: number; area: number }): void {
        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        if (!mapModel) {
            this.emitUI(UIEventName.Map_BuyBuildingFailed);
            return;
        }

        const taskID = MainBuildAccess.getCurrentLinearTaskIdForBuildAction({
            buildingID: data['gitemid'],
            x: data['x'],
            y: data['y'],
            categories: [MainTaskType.BuyBuild],
        });
        mapModel.netBuyBuilding(data, taskID || undefined);
    }

    refreshUI(data?: { heartbeatSource?: 'reconnect' | 'powerRecovery' }): void {
        if (data?.heartbeatSource === 'reconnect') {
            this.initResourceNumbers();
        } else if (data?.heartbeatSource === 'powerRecovery') {
            this.initResourceNumbers('power');
        }
        const player = PlayerManager.getInstance();
        const power = player.getItemNum(Items.Power);
        const gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
        const maxPower: number = gameModel?.TbGlobal?.on_hook_max_energy ?? 100;
        const isPowerRecovering = power < maxPower;
        const deadline = player.getItemDeadline(Items.Power);
        if (!isPowerRecovering) {
            player.clearIdTimestamp([player.getItemTimerId(Items.Power)]);
        } else if (deadline !== undefined) {
            this.showPowerTime(deadline - player.getCurrentServerTime());
        } else if (gameModel && !gameModel.powerLock) {
            this.powerHttp();
        }

        this.powerNode.active = !isPowerRecovering;
        this.powerDownNode.active = isPowerRecovering;
        this.lvLabel.string = String(this.displayedLevel);

        this.syncConsumedResource(Items.Power, power, this.powerLabel, this.powerDownLabel);
        this.syncConsumedResource(
            Items.Coin,
            PlayerManager.getInstance().getItemNum(Items.Coin),
            this.goldLabel,
            this.buildInfoGoldLabel,
        );
        this.syncConsumedResource(Items.Gem, PlayerManager.getInstance().getItemNum(Items.Gem), this.gemLabel);
        this.syncResourceWithoutReward(
            Items.Change,
            PlayerManager.getInstance().getItemNum(Items.Change),
            this.buildTicketLabel,
        );
    }

    private refreshLevelProgress(animate: boolean = false, source: 'init' | 'update' = 'update'): void {
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        const taskId = taskModel?.curLineTask?.task_id;
        const pending = source === 'init' && taskId === 0 && !taskModel.hasLoginTaskSnapshot();
        const progress = pending ? 0 : UIUtil.getAvatarLevelFillRange(PlayerManager.getInstance().level, taskId);

        this.lvLoadingSprite.type = cc.Sprite.Type.FILLED;
        this.lvLoadingSprite.fillType = cc.Sprite.FillType.RADIAL;
        this.lvLoadingSprite.fillCenter = cc.v2(0.5, 0.5);
        this.lvLoadingSprite.fillStart = 0.25;
        this.applyLevelProgress(progress, animate);
    }

    private applyLevelProgress(progress: number, animate: boolean): void {
        const currentLevel = PlayerManager.getInstance().level;
        cc.Tween.stopAllByTarget(this.lvLoadingSprite);
        if (animate) {
            const tween = cc.tween(this.lvLoadingSprite);
            if (currentLevel > this.displayedLevel) {
                for (let level = this.displayedLevel; level < currentLevel; level++) {
                    tween.to(0.5, { fillRange: -1 }, { easing: 'sineOut' }).call(() => {
                        this.displayedLevel++;
                        this.lvLabel.string = String(this.displayedLevel);
                        this.lvLoadingSprite.fillRange = 0;
                    });
                }
            }
            tween.to(0.5, { fillRange: progress }, { easing: 'sineOut' }).start();
            return;
        }
        this.displayedLevel = currentLevel;
        this.lvLabel.string = String(currentLevel);
        this.lvLoadingSprite.fillRange = progress;
    }

    private onRewardItemArrived(data: CommonRewardFlyItemArrivedData): void {
        if (data?.itemId !== Items.Exp || data.destNode !== this.avatarNode) {
            return;
        }
        this.refreshLevelProgress(true);
    }

    private syncConsumedResource(itemId: number, itemNum: number, ...labels: cc.Label[]): void {
        const latestNum = this.latestResourceNums.get(itemId);
        this.latestResourceNums.set(itemId, itemNum);
        if (latestNum === undefined || itemNum >= latestNum) {
            return;
        }

        labels.forEach(label => UIUtil.initRollingNumber(label, itemNum));
    }

    private syncResourceWithoutReward(itemId: number, itemNum: number, ...labels: cc.Label[]): void {
        const latestNum = this.latestResourceNums.get(itemId);
        this.latestResourceNums.set(itemId, itemNum);
        if (latestNum === undefined || itemNum === latestNum) {
            return;
        }

        labels.forEach(label => UIUtil.initRollingNumber(label, itemNum));
    }

    private onResourceFirstArrived(data: CommonRewardFlyResourceFirstArrivedData): void {
        if (!data || data.duration <= 0) {
            return;
        }

        const itemNum = PlayerManager.getInstance().getItemNum(data.itemId);
        this.latestResourceNums.set(data.itemId, itemNum);
        switch (data.itemId) {
            case Items.Power:
                UIUtil.rollNumber(this.powerLabel, itemNum, { duration: data.duration });
                UIUtil.rollNumber(this.powerDownLabel, itemNum, { duration: data.duration });
                break;
            case Items.Coin:
                UIUtil.rollNumber(this.goldLabel, itemNum, { duration: data.duration });
                UIUtil.rollNumber(this.buildInfoGoldLabel, itemNum, { duration: data.duration });
                break;
            case Items.Gem:
                UIUtil.rollNumber(this.gemLabel, itemNum, { duration: data.duration });
                break;
            case Items.Change:
                UIUtil.rollNumber(this.buildTicketLabel, itemNum, { duration: data.duration });
                break;
        }
    }

    clickStartBtn(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.tryCooldown()) return;
        this.gotoGame();
    }

    gotoGame() {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guideID = Number(guideModel.getGuideValue());
        if (guideID === GuideIDs.MainGameBtn || guideID === GuideIDs.SecondMainGameBtn) {
            guideModel.netGuild(guideID.toString());
            UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
        }
        this.cancelMainTaskGuide();
        // Warm the main-map center while the player is in the game UI.
        this.emitUI(UIEventName.MainTaskGuide_DestroyView);
        this.emitUI(UIControllerName.UIController_uiGame, { gameType: GameType.Normal, autoPlayOpenAnimation: false });
    }

    clickBuildBtn(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.cancelMainTaskGuide();
        this.showBuildPanel();
    }

    clickCardBtn(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.tryCooldown()) return;
        this.cancelMainTaskGuide();
        this.emitUI(UIEventName.UIActivity_openActivity, ActivityType.CardCollect);
    }

    private refreshCardBtn(): void {
        let isShow = false;
        const activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
        if (activityModel.isActivityOpen(ActivityType.CardCollect)) {
            isShow = true;
        }
        this.cardBtn.active = isShow;

        this.emitUI(UIEventName.refreshCardTime);
    }

    showBuildPanel(options: BuildPanelOptions = {}): void {
        const requestId = ++this.buildPanelOpenRequest;
        if (!this.buildModeActive) {
            this.buildModeActive = true;
            UIManager.Instance.startPopSleep();
            this.emitUI(UIEventName.UIMain_FreeBuildModeChanged, true);
        }
        this.openBuildPanel(requestId, !!options.hideBuildInfo);
    }

    private onBuildMoveStart(): void {
        this.showBuildPanel({ hideBuildInfo: true });
    }

    private onBuildMoveFinished(): void {
        if (!this.buildModeActive) return;

        this.node.getComponent(SelectBuild)?.refreshCurrentBuildList();
        this.buildInfoBottom.active = true;
        this.buildInfoBottom.setPosition(cc.v2(0, BUILD_INFO_BOTTOM_SHOW_Y + this.diffY));
        this.showBuildInfoTop();
    }

    private openBuildPanel(requestId: number, hideBuildInfo: boolean): void {
        if (!cc.isValid(this) || requestId !== this.buildPanelOpenRequest || !this.buildModeActive) {
            return;
        }

        this.node.getComponent(SelectBuild)?.refreshCurrentBuildList();
        this.showBuildPanelNodes();
        if (hideBuildInfo) {
            this.hideBuildInfoBottom();
        }
        this.clickArrowUp();
        this.emitUI(UIEventName.UIMain_FreeBuildPanelOpened);
    }

    clicBackMain(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.cancelMainTaskGuide();
        this.closeBuildPanel();
    }

    closeBuildPanel(): void {
        this.buildPanelOpenRequest++;
        const wasBuildModeActive = this.buildModeActive;
        this.buildModeActive = false;
        this.buildInfoVisibleBeforePreview = false;
        this.buildProgressForPreview = false;
        this.hideBuildPanelNodes();
        const buildTouch = this.node.getComponent(BuildTouch);
        if (buildTouch) {
            buildTouch.clearSelectedBuild();
            buildTouch.cancelPlacingBuild();
        }
        if (wasBuildModeActive) {
            UIManager.Instance.endPopSleep();
            this.emitUI(UIEventName.UIMain_FreeBuildModeChanged, false);
        }
    }

    protected onDestroy(): void {
        cc.Tween.stopAllByTarget(this.lvLoadingSprite);
        this.buildPanelOpenRequest++;
        if (this.buildModeActive) {
            this.buildModeActive = false;
            UIManager.Instance.endPopSleep();
        }
        super.onDestroy();
    }

    private showBuildPanelNodes(): void {
        this.buildInfoBottom.active = true;
        this.buildInfoTop.active = true;
        this.buildInfoBottom.setPosition(cc.v2(0, BUILD_INFO_BOTTOM_SHOW_Y + this.diffY));
        this.buildInfoTop.setPosition(cc.v2(0, BUILD_INFO_TOP_SHOW_Y - this.diffY));
        this.itemTop.active = false;
        this.exitBtn.active = false;
        this.mainBottom.active = false;
        this.gameBtn.active = false;
        this.activtyView.active = false;
        this.giftView.active = false;
    }

    private hideBuildPanelNodes(): void {
        this.buildInfoBottom.setPosition(cc.v2(0, BUILD_INFO_BOTTOM_HIDE_Y + this.diffY));
        this.buildInfoTop.setPosition(cc.v2(0, BUILD_INFO_TOP_HIDE_Y - this.diffY));
        this.buildInfoBottom.active = false;
        this.buildInfoTop.active = false;
        this.itemTop.active = true;
        this.exitBtn.active = true;
        this.mainBottom.active = true;
        this.gameBtn.active = true;
        this.activtyView.active = true;
        this.giftView.active = true;
    }

    private hideBuildInfoBottom(): void {
        this.buildInfoBottom.setPosition(cc.v2(0, BUILD_INFO_BOTTOM_HIDE_Y + this.diffY));
        this.buildInfoBottom.active = false;
    }

    private onBuildPreviewStarted(): void {
        this.buildInfoVisibleBeforePreview = this.buildInfoBottom.active;
        this.buildProgressForPreview = false;
        this.hideBuildInfoBottom();
    }

    private onBuildPreviewFinished(): void {
        if (!this.buildProgressForPreview) {
            this.buildInfoVisibleBeforePreview = false;
        }
        this.showBuildInfoTop();
    }

    private onBuildProgressStarted(): void {
        this.buildProgressForPreview = true;
    }

    private onBuildProgressFinished(): void {
        const shouldRestoreBuildInfo =
            this.buildModeActive && this.buildProgressForPreview && this.buildInfoVisibleBeforePreview;
        this.buildProgressForPreview = false;
        this.buildInfoVisibleBeforePreview = false;
        if (!shouldRestoreBuildInfo) {
            return;
        }

        this.node.getComponent(SelectBuild)?.refreshCurrentBuildList();
        this.buildInfoBottom.active = true;
        this.buildInfoBottom.setPosition(cc.v2(0, BUILD_INFO_BOTTOM_SHOW_Y + this.diffY));
        this.showBuildInfoTop();
    }

    private showBuildInfoTop(): void {
        if (!this.buildModeActive) return;

        this.buildInfoTop.active = true;
        this.buildInfoTop.setPosition(cc.v2(0, BUILD_INFO_TOP_SHOW_Y - this.diffY));
    }

    setBuildInfoCloseVisible(visible: boolean): void {
        this.buildInfoCloseVisible = visible;
        this.buildInfoCloseBtn.active = visible;
    }

    clickBuildInfoClose(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.buildInfoBottom.setPosition(cc.v2(0, BUILD_INFO_BOTTOM_HIDE_Y + this.diffY));
        this.buildInfoTop.active = true;
        this.buildInfoTop.setPosition(cc.v2(0, BUILD_INFO_TOP_SHOW_Y - this.diffY));
        this.buildInfoBottom.active = false;
        this.itemTop.active = false;
        this.exitBtn.active = false;
        this.mainBottom.active = false;
        this.gameBtn.active = false;
        this.activtyView.active = false;
        this.giftView.active = false;
    }

    public onResidentTap(): void {
        if (this.residentTapReportAttempted) return;
        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        if (!mapModel) return;

        this.residentTapReportAttempted = true;
        mapModel.netReportCityResidentTap();
    }

    public onEmptyGroundTap(): void {
        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        if (
            !this.buildModeActive ||
            !mapModel ||
            !MainBuildAccess.hasFreeBuildEditArea(mapModel) ||
            this.buildInfoBottom.active
        ) {
            return;
        }

        this.showBuildPanel();
    }

    clickArrowUp(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.tipBg.setPosition(TIP_BG_COLLAPSED);
        this.buildInfoCloseBtn.active = this.buildInfoCloseVisible;
    }

    clicPowerEvent(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.tryCooldown()) return;
        this.cancelMainTaskGuide();
        const activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
        const saleBubbleTime: activityItemData = activityModel.getActivityDataMap(
            ActivityType.GiftPower,
        ) as activityItemData;
        if (saleBubbleTime) {
            const diffTime = PlayerManager.getInstance().getDiffTime();
            const currentTime = Date.now() / 1000 + diffTime;
            const end_time = saleBubbleTime['end_time'];
            const start_time = saleBubbleTime['start_time'];
            if (start_time <= currentTime && currentTime <= end_time) {
                this.emitUI(UIControllerName.UIController_UIGiftPower);
            } else {
                this.emitUI(UIControllerName.UIController_UIPowerBuy);
            }
        } else {
            this.emitUI(UIControllerName.UIController_UIPowerBuy);
        }
    }

    clickAddBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.tryCooldown()) return;
        this.cancelMainTaskGuide();
        const addBg = requireChild(requireChild(this.node, 'topRight'), 'addBg');
        addBg.active = !addBg.active;
    }

    /** 点击 addBg 背景（event 全屏节点）时关闭 addBg */
    private initAddBgEvent(): void {
        const addBg = requireChild(requireChild(this.node, 'topRight'), 'addBg');
        const eventNode = addBg.getChildByName('event');
        if (!eventNode) {
            return;
        }
        eventNode.on(cc.Node.EventType.TOUCH_END, this.closeAddBg, this);
    }

    private closeAddBg(): void {
        requireChild(requireChild(this.node, 'topRight'), 'addBg').active = false;
    }

    clickExitBtn(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.tryCooldown()) return;
        this.cancelMainTaskGuide();
        this.emitUI(UIControllerName.UIController_uiBack);
    }

    clickMainTaskBtn(): void {
        if (UIUtil.hasUIViewAbove(UIName.UIMain)) return;
        if (!this.tryCooldown(false)) return;
        SoundManager.Instance.PlaySound(SoundID.point);

        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        if (taskModel?.isLineTaskFinished()) {
            this.emitUI(UIControllerName.UIController_UICommonPop, {
                text: '你已完成所有任务！\n请等待后续更新！',
            });
            return;
        }

        this.cancelMainTaskGuide();
        this.emitUI(UIControllerName.UIController_UIMainTask);
    }

    clickShopBtn(): void {
        if (!this.tryCooldown()) return;
        const shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
        if (!shopModel || !shopModel.isShopUnlocked()) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '功能等级未开放' });
            return;
        }
        this.cancelMainTaskGuide();
        this.emitUI(UIControllerName.UIController_UIShop, { defaultTab: 'right' });
    }

    clickGemBtn(): void {
        if (!this.tryCooldown()) return;
        this.cancelMainTaskGuide();

        this.emitUI(UIControllerName.UIController_UIShop, { defaultTab: 'left' });
    }

    clickSignBtnBtn() {
        this.cancelMainTaskGuide();
        this.emitUI(UIControllerName.UIController_UIDaySign);
    }

    clickSetBtn(): void {
        this.cancelMainTaskGuide();
        this.emitUI(UIControllerName.UIController_uiSet, { type: 0 });
    }

    clickShareBtn(): void {
        this.cancelMainTaskGuide();
        const shareModel = DataManager.getInstance().getModel(ModelName.ShareData) as ShareDataModel;
        shareModel.netShareInfo(PlayerManager.getInstance().role_id);
        this.emitUI(UIControllerName.UIController_UIMainShare);
    }

    async clickBackBtn(): Promise<void> {
        SoundManager.Instance.PlaySound(SoundID.point);
    }

    private tryCooldown(showTip: boolean = true): boolean {
        if (this.cooldown > 0) {
            if (showTip) {
                //this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            }
            return false;
        }
        this.cooldown = COOLDOWN;
        return true;
    }

    private cancelMainTaskGuide(): void {
        this.emitUI(UIEventName.MainTaskGuide_Cancel);
    }

    private powerHttp(): void {
        const gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
        if (!gameModel) {
            return;
        }

        gameModel.netHeartbeat('powerRecovery');
    }

    private showPowerTime(remaining: number): void {
        const label = this.getChildByUrl('top/item/itemNumDown/Bg/downNum').getComponent(cc.Label);
        label.string = util.formatTime(Math.ceil(remaining), false);
    }

    //体力倒计时回调
    private powerTime(data: { deadline: number; remaining: number }): void {
        const player = PlayerManager.getInstance();
        if (player.getItemDeadline(Items.Power) !== data.deadline) {
            return;
        }
        this.showPowerTime(data.remaining);
        if (data.remaining <= 0) {
            player.clearIdTimestamp([player.getItemTimerId(Items.Power)]);
            this.powerHttp();
        }
    }

    update(dt: number): void {
        if (this.cooldown > 0) {
            this.cooldown -= dt;
        }
    }
}
