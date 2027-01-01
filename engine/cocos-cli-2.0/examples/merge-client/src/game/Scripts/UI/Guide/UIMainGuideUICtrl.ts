import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import {
    ServiceName,
    GuideTriggerAreaUnlockNoticeID,
    GuideTriggerGeneratorUpgradeID,
    GuideTriggerGeneratorUpgradeIDs,
    GuideTriggerShopID,
    GuideTriggerFreeBuildID,
    LayerZIndex,
    ModelName,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import { type GuideRequestFailure, type MainTriggerGuideOpenData } from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import UIUtil from '../Util/UIUtil';
import { BuildBuyGuide } from '../../Guide/BuildBuyGuide';
import type MapDataModel from '../../DataModel/MapDataModel';
import type { IMapService } from '../../Service/MapService';
import MapBuild from '../../Main/MapBuild';
import MainTouch from '../../Main/MainTouch';
import MapArea from '../../Main/MapArea';
import {
    GuideIDs,
    GuideNodesConfig,
    type GuideMaskTargetOptions,
    type GuideTargetClickOptions,
    type GuideTargetEffectOptions,
    type IGuideHost,
    MainLineTask,
} from '../../Guide/MainLineTask';
import TriggerPowerBuy from '../../Guide/TriggerGuide/TriggerPowerBuy';
import TriggerShop from '../../Guide/TriggerGuide/TriggerShop';
import TriggerSign from '../../Guide/TriggerGuide/TriggerSign';
import TriggerSeason from '../../Guide/TriggerGuide/TriggerSeason';
import TriggerFreeBuild from '../../Guide/TriggerGuide/TriggerFreeBuild';
import TriggerLongOrderMain from '../../Guide/TriggerGuide/TriggerLongOrderMain';
import TriggerGeneratorUpgrade from '../../Guide/TriggerGuide/TriggerGeneratorUpgrade';
import TriggerAreaUnlockNotice from '../../Guide/TriggerGuide/TriggerAreaUnlockNotice';
import { refreshGuideBubbleLayout } from '../../Guide/GuideBubbleLayout';
import { GuidePortrait } from '../../Guide/GuidePortrait';
import GuideTapGuard from '../../Guide/GuideTapGuard';
import { util } from '../../../FrameWork/Utils/util';
import SDKAdapter from '../../SDKAdapter';

export default class UIMainGuideUICtrl extends UIComponent implements IGuideHost {
    private guidePortrait = new GuidePortrait();
    private static readonly MainGameGuideDelay = 1;
    private static readonly BuildCompleteDialogueDelay = 1;
    dataModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
    private guideID = 0;
    private buildCompleteGuideGitemid = 0;
    private buildCompleteDialogueData: { desc: string; pos: string } | null = null;
    private buildCompleteDialogueDelayPending = false;
    private guideTriggerID = 0;
    private guideTriggerCount = 0;
    private triggerFreeBuildIconPreloaded = false;
    private triggerFreeBuildIconPreloading = false;
    public targetNode: cc.Node | null = null;
    private maskTypeBlockers: cc.Node[] = [];
    private guideOutsideClickHandler: ((event: cc.Event.EventTouch) => void) | null = null;
    private guideTargetClickNode: cc.Node | null = null;
    private guideTargetClickHandler: (() => void) | null = null;
    private replaceTargetClick = false;
    private forwardTargetClick = true;
    private readonly guideHandClickHandler = () => {
        const target = this.guideTargetClickNode;
        if (target && cc.isValid(target)) {
            this.triggerTargetClick(target);
        }
    };
    private jiantouGuideTarget: cc.Node | null = null;
    private guideTargetCloneNode: cc.Node | null = null;
    private guideTargetCloneSource: cc.Node | null = null;
    private generatorUpgradeCutoutTarget: cc.Node | null = null;
    private hasGuideDesc = false;
    private guideTargetActive = false;
    private buildModeActive = false;
    private guideFingerVisibleInBuildMode = false;
    private maskBOpacity = 255;
    private waitingForNextGuide = false;
    private waitingWithMainMask = false;
    private waitingSecondRewardMask = false;
    private areaUnlockNoticePopupSleepActive = false;
    private secondRewardMaskFinished = false;
    private step5ProgressPending = false;
    private step5ProgressReady = false;
    private waitingForUpgradeTipClick = false;
    private readonly maskPadding = 6;
    private readonly releaseSecondRewardMaskCallback = () => this.releaseSecondRewardMask();
    private readonly onStep5Tap = (event: cc.Event.EventTouch) => this.handleStep5Tap(event);
    private readonly onBuildCompleteDialogueTap = (event: cc.Event.EventTouch) =>
        this.handleBuildCompleteDialogueTap(event);

    private mainLineTask: MainLineTask;
    private buildBuyGuide: BuildBuyGuide;
    private triggerPowerBuy: TriggerPowerBuy;
    private triggerShop: TriggerShop;
    private triggerSign: TriggerSign;
    private triggerSeason: TriggerSeason;
    private triggerFreeBuild: TriggerFreeBuild;
    private triggerLongOrderMain: TriggerLongOrderMain;
    private triggerGeneratorUpgrade: TriggerGeneratorUpgrade;
    private triggerAreaUnlockNotice: TriggerAreaUnlockNotice;

    constructor() {
        super();
        this.mainLineTask = new MainLineTask(this);
        this.buildBuyGuide = new BuildBuyGuide(this);
        this.triggerPowerBuy = new TriggerPowerBuy(this);
        this.triggerShop = new TriggerShop(this);
        this.triggerSign = new TriggerSign(this);
        this.triggerSeason = new TriggerSeason(this);
        this.triggerFreeBuild = new TriggerFreeBuild(this);
        this.triggerLongOrderMain = new TriggerLongOrderMain(this);
        this.triggerGeneratorUpgrade = new TriggerGeneratorUpgrade(this);
        this.triggerAreaUnlockNotice = new TriggerAreaUnlockNotice(this);
    }

    onLoad() {
        super.onLoad();
        if (SDKAdapter.getInstance().isMiniPCGame() || util.isAppPCGame()) {
            this.node.scale = 0.8;
        }
        const data = this.dataModel.consumeMainTriggerGuideOpenData();
        try {
            this.addUIEventListener(UIEventName.refreshGuide, this.onRefreshGuide, this);
            this.addUIEventListener(UIEventName.Guide_RequestFailed, this.onGuideRequestFailed, this);
            this.addUIEventListener(UIEventName.UIView_Opened, this.onUIViewOpened, this);
            this.addUIEventListener(UIEventName.Map_BuildUpgradeFxStarted, this.onGeneratorUpgradeFxReveal, this);
            this.addUIEventListener(UIEventName.Map_BuildUpgradeFxReveal, this.onGeneratorUpgradeFxReveal, this);
            this.addUIEventListener(UIEventName.Map_BuildUpgradeFxFinished, this.onGeneratorUpgradeFxFinished, this);
            this.addUIEventListener(
                UIEventName.Map_BuildCreateFxFinished,
                this.onBuildCompleteGuideBuildFxFinished,
                this,
            );
            this.addUIEventListener(
                UIEventName.Map_BuildProgressFinished,
                this.onBuildCompleteDialogueTargetRefresh,
                this,
            );
            this.addUIEventListener(UIEventName.UIMain_MapLoaded, this.onBuildCompleteDialogueTargetRefresh, this);
            this.addUIEventListener(UIEventName.UIMain_FreeBuildModeChanged, this.onBuildModeChanged, this);

            const visibleSize = cc.view.getVisibleSize();
            const frameSize = cc.view.getFrameSize();
            // SHOW_ALL 的设计可见尺寸不包含留白，引导范围需要覆盖实际窗口。
            this.node.setContentSize(
                Math.max(visibleSize.width, (visibleSize.height * frameSize.width) / frameSize.height),
                Math.max(visibleSize.height, (visibleSize.width * frameSize.height) / frameSize.width),
            );
            const maskB = this.getChildByUrl('maskB');
            if (maskB) {
                this.maskBOpacity = maskB.opacity;
            }
            if (data && this.initData(data)) {
                return;
            }

            this.guideID = Number(this.dataModel.getGuideValue()) || 0;
            this.initGuide();
        } catch (error) {
            if (data) {
                this.dataModel.setMainTriggerGuideOpenData(data);
            }
            console.error('[UIMainGuideUICtrl] guide init failed:', error);
            throw error;
        }
    }

    initData(data?: MainTriggerGuideOpenData) {
        const guideTriggerID = Number(data?.guideTriggerID || data?.guideTriggerId || 0);
        if (!guideTriggerID) {
            return false;
        }

        this.guideTriggerID = guideTriggerID;
        this.guideTriggerCount = Math.max(0, Number(data?.guideTriggerCount || 0));
        this.initGuideTrigger();
        return true;
    }

    private initGuide(skipMainGameGuideDelay = false) {
        if (this.guideID === GuideIDs.BuildCompleteDialogue) {
            this.buildCompleteDialogueDelayPending = true;
            const overlay = this.getChildByUrl('overlay');
            if (overlay) {
                overlay.active = false;
            }
        } else {
            this.buildCompleteDialogueData = null;
            this.buildCompleteDialogueDelayPending = false;
        }

        if (this.guideID === GuideIDs.MainTaskSkip) {
        }
        if (!skipMainGameGuideDelay && this.guideID === GuideIDs.MainGameBtn) {
            this.hideGuideVisual();
            this.hideJiantouGuide();
            const overlay = this.getChildByUrl('overlay');
            if (overlay) {
                overlay.active = false;
            }
            this.scheduleOnce(() => {
                if (cc.isValid(this.node) && this.guideID === GuideIDs.MainGameBtn) {
                    this.initGuide(true);
                }
            }, UIMainGuideUICtrl.MainGameGuideDelay);
            return;
        }

        this.clearTargetClick();
        this.hideJiantouGuide();
        this.stopMainGameBtnGuideCheck();
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.setGuideTargetActive(false);

        if (!this.isSupportGuideID(this.guideID)) {
            UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
            return;
        }

        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(this.guideID);
        if (!guideData) {
            UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
            return;
        }

        if (this.guideID === GuideIDs.BuildCompleteDialogue) {
            this.initBuildCompleteDialogue(guideData.desc || '', guideData.pos || '0,0');
            return;
        }

        this.refreshText(guideData.desc || '', guideData.pos || '0,0');

        if (this.guideID === GuideIDs.GeneratorUpgradeDialogue) {
            this.initGeneratorUpgradeDialogue(guideData.next);
            return;
        }

        // 委托给对应的 guide 类处理
        if (this.mainLineTask.initGuide(this.guideID)) {
            return;
        }

        if (this.buildBuyGuide.initGuide(this.guideID)) {
            return;
        }

        // 步骤 17/24 指向主界面游戏按钮
        if (this.isMainGameBtnGuideID(this.guideID)) {
            const guideID = this.guideID;
            this.refreshMainGameBtnGuide(guideID);
            this.scheduleOnce(() => this.refreshMainGameBtnGuide(guideID), 0);
            this.scheduleOnce(() => this.refreshMainGameBtnGuide(guideID), 0.2);
            this.startMainGameBtnGuideCheck();
        }
    }

    isSupportGuideID(guideID: number): boolean {
        return (
            this.mainLineTask.isSupportGuideID(guideID) ||
            this.buildBuyGuide.isSupportGuideID(guideID) ||
            this.triggerLongOrderMain.isSupportGuideID(guideID) ||
            guideID === GuideIDs.GeneratorUpgradeDialogue ||
            guideID === GuideIDs.BuildCompleteDialogue ||
            this.isMainGameBtnGuideID(guideID)
        );
    }

    private initBuildCompleteDialogue(desc: string, pos: string): void {
        this.buildCompleteDialogueData = { desc, pos };
        this.delayBuildCompleteDialogue();
    }

    private showBuildCompleteDialogue(): void {
        const guideData = this.buildCompleteDialogueData;
        if (this.guideID !== GuideIDs.BuildCompleteDialogue || !guideData) {
            return;
        }

        this.buildCompleteDialogueDelayPending = false;
        this.refreshText(guideData.desc, guideData.pos);
        this.setGuideCharacterActive(true);
        this.refreshBuildCompleteDialogueMask();
        this.node.off(cc.Node.EventType.TOUCH_END, this.onBuildCompleteDialogueTap, this, true);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onBuildCompleteDialogueTap, this, true);
    }

    private delayBuildCompleteDialogue(): void {
        this.buildCompleteDialogueDelayPending = true;
        const overlay = this.getChildByUrl('overlay');
        if (overlay) {
            overlay.active = false;
        }
        this.setGuideTargetActive(false);
        this.hideGuideMask('maskType');
        this.showMaskB(true);
        this.node.off(cc.Node.EventType.TOUCH_END, this.onBuildCompleteDialogueTap, this, true);

        this.scheduleOnce(() => {
            if (this.guideID === GuideIDs.BuildCompleteDialogue && this.buildCompleteDialogueDelayPending) {
                this.showBuildCompleteDialogue();
            }
        }, UIMainGuideUICtrl.BuildCompleteDialogueDelay);
    }

    private refreshBuildCompleteDialogueMask(): void {
        if (
            this.guideID !== GuideIDs.BuildCompleteDialogue ||
            this.waitingForNextGuide ||
            this.buildCompleteDialogueDelayPending
        ) {
            return;
        }

        const target = this.getBuildCompleteGuideTargetNode();
        if (!target) {
            this.hideGuideMask('maskType');
            this.showMaskB();
            return;
        }

        this._showMaskType(target, this.getTargetCenterPos(target), 14);
        const maskB = this.getChildByUrl('maskB');
        if (maskB) {
            maskB.opacity = 0;
            maskB.active = true;
            const blockInputEvents = maskB.getComponent(cc.BlockInputEvents);
            if (blockInputEvents) {
                blockInputEvents.enabled = true;
            }
        }
    }

    private getBuildCompleteGuideTargetNode(): cc.Node | undefined {
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        const gitemid = this.buildCompleteGuideGitemid || this.findConfiguredBuildCompleteGitemid();
        const target = gitemid > 0 ? MapBuild.findNodeByUid(buildLayer, gitemid) : undefined;
        return target && cc.isValid(target, true) && target.activeInHierarchy ? target : undefined;
    }

    private findConfiguredBuildCompleteGitemid(): number {
        const lineGuide = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(GuideIDs.LineTask);
        const taskID = Number(lineGuide?.value || 0);
        const task = taskID > 0 ? ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(taskID) : null;
        if (!task) {
            return 0;
        }

        const buildID = (task.Building || []).find(buildingID => buildingID > 0) || 0;
        if (buildID <= 0) {
            return 0;
        }

        const taskPositions = task.pos
            .split(';')
            .map(position => {
                const [x, y] = position.split(',');
                return { x: Number(x), y: Number(y) };
            })
            .filter(position => Number.isFinite(position.x) && Number.isFinite(position.y));
        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        const candidates = mapModel?.builds.filter(build => build.id === buildID) || [];
        if (candidates.length <= 0) {
            return 0;
        }

        const targetBuild =
            candidates.find(build =>
                taskPositions.some(position => build.x === position.x && build.y === position.y),
            ) || candidates.reduce((latestBuild, build) => (build.gitemid > latestBuild.gitemid ? build : latestBuild));
        return Number(targetBuild.gitemid) || 0;
    }

    private onBuildCompleteGuideBuildFxFinished(data: { gitemid: number } | null): void {
        if (this.guideID !== GuideIDs.BuyBuildConfirm || !data || data.gitemid <= 0) {
            return;
        }

        if (this.findConfiguredBuildCompleteGitemid() !== data.gitemid) {
            return;
        }

        this.buildCompleteGuideGitemid = data.gitemid;
    }

    private onBuildCompleteDialogueTargetRefresh(): void {
        if (this.buildCompleteDialogueDelayPending) {
            return;
        }

        this.refreshBuildCompleteDialogueMask();
    }

    private handleBuildCompleteDialogueTap(event: cc.Event.EventTouch): void {
        if (this.guideID !== GuideIDs.BuildCompleteDialogue) {
            return;
        }

        event.stopPropagationImmediate();
        if (!GuideTapGuard.tryBegin()) {
            return;
        }

        this.node.off(cc.Node.EventType.TOUCH_END, this.onBuildCompleteDialogueTap, this, true);
        this.waitForNextGuide();
        this.dataModel.netGuild(`${GuideIDs.BuildCompleteDialogue}`);
    }

    isCurrentGuideID(guideID: number): boolean {
        return this.guideID === guideID;
    }

    abortLinearGuideForCurrentSession(): void {
        if (this.isTriggerGuide()) {
            return;
        }
        this.clearTargetClick();
        this.hideJiantouGuide();
        this.stopMainGameBtnGuideCheck();
        this.hideGuideVisual();
        this.waitingForNextGuide = false;
        this.releaseWaitingMainMask();
        this.dataModel.disableLinearGuideForCurrentSession();
        UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
    }

    public isTriggerGuide(): boolean {
        return this.guideTriggerID > 0;
    }

    isCurrentGuideTrigger(guideTriggerID: number, guideTriggerCount: number): boolean {
        return this.guideTriggerID === guideTriggerID && this.guideTriggerCount === guideTriggerCount;
    }

    goToGuideTrigger(guideTriggerCount: number): void {
        this.guideTriggerCount = guideTriggerCount;
        this.initGuideTrigger();
    }

    reportGuideTriggerCompletion(action?: string): void {
        const guideTriggerID = this.guideTriggerID;
        if (guideTriggerID > 0) {
            this.dataModel.netGuideTrigger(guideTriggerID, action);
        }
    }

    finishGuideTrigger(action?: string): void {
        this.reportGuideTriggerCompletion(action);
        this.triggerAreaUnlockNotice.clear();
        this.clearTargetClick();
        UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
    }

    setAreaUnlockNoticePopupSleep(active: boolean): void {
        if (this.areaUnlockNoticePopupSleepActive === active) {
            return;
        }

        this.areaUnlockNoticePopupSleepActive = active;
        if (active) {
            UIManager.Instance.startPopSleep();
            return;
        }

        UIManager.Instance.endPopSleep();
    }

    closeGuideTriggerVisual(): void {
        if (!this.isTriggerGuide()) {
            return;
        }

        this.triggerAreaUnlockNotice.clear();
        this.clearTargetClick();
        this.hideJiantouGuide();
        this.stopMainGameBtnGuideCheck();
        this.hideGuideVisual();
        UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
    }

    private onUIViewOpened(data: { pathName: string }): void {
        if (
            data.pathName === UIName.UIGame ||
            data.pathName === UIName.UIGameMist ||
            data.pathName === UIName.UIGameMist2 ||
            data.pathName === UIName.UIGameMining
        ) {
            this.closeShopGuideIfBoardActive();
        }
    }

    private closeShopGuideIfBoardActive(): boolean {
        if (this.guideTriggerID !== GuideTriggerShopID) {
            return false;
        }

        const game = UIManager.Instance.GetUIView(UIName.UIGame);
        const mistGame = UIManager.Instance.GetUIView(UIName.UIGameMist);
        const miningGame = UIManager.Instance.GetUIView(UIName.UIGameMining);
        const mist2Game = UIManager.Instance.GetUIView(UIName.UIGameMist2);
        if (
            !game?.activeInHierarchy && !mistGame?.activeInHierarchy &&
            !mist2Game?.activeInHierarchy && !miningGame?.activeInHierarchy
        ) {
            return false;
        }

        this.closeGuideTriggerVisual();
        return true;
    }

    private initGuideTrigger() {
        if (this.guideTriggerID === GuideTriggerFreeBuildID && !this.triggerFreeBuildIconPreloaded) {
            this.showMaskB(true);
            this.setGuideTargetActive(false);
            this.preloadTriggerFreeBuildIcon();
            return;
        }

        if (this.closeShopGuideIfBoardActive()) {
            return;
        }

        this.clearTargetClick();
        this.hideJiantouGuide();
        this.stopMainGameBtnGuideCheck();
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.setGuideTargetActive(false);
        this.triggerAreaUnlockNotice.clear();

        const guideTrigger = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideTriggerData(
            this.guideTriggerID,
        );
        const guideTriggerData = guideTrigger?.guidetrigger?.[this.guideTriggerCount];
        if (!guideTriggerData) {
            UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
            return;
        }

        const isEmptyOptionalGeneratorUpgradeGuide =
            GuideTriggerGeneratorUpgradeIDs.includes(this.guideTriggerID) &&
            Number(guideTriggerData.strong) === 0 &&
            !String(guideTriggerData.desc || '').trim();
        const generatorUpgradeGuideTriggerData = GuideTriggerGeneratorUpgradeIDs.includes(this.guideTriggerID)
            ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideTriggerData(GuideTriggerGeneratorUpgradeID)
                  ?.guidetrigger?.[this.guideTriggerCount]
            : undefined;
        if (!isEmptyOptionalGeneratorUpgradeGuide) {
            this.refreshText(
                guideTriggerData.desc || generatorUpgradeGuideTriggerData?.desc || '',
                guideTriggerData.pos || generatorUpgradeGuideTriggerData?.pos || '0,0',
                guideTrigger.image,
            );
        }
        if (
            this.triggerPowerBuy.initGuide(this.guideTriggerID, this.guideTriggerCount) ||
            this.triggerShop.initGuide(this.guideTriggerID, this.guideTriggerCount) ||
            this.triggerSign.initGuide(this.guideTriggerID, this.guideTriggerCount) ||
            this.triggerSeason.initGuide(this.guideTriggerID, this.guideTriggerCount) ||
            this.triggerFreeBuild.initGuide(this.guideTriggerID, this.guideTriggerCount) ||
            this.triggerLongOrderMain.initGuide(this.guideTriggerID, this.guideTriggerCount) ||
            this.triggerAreaUnlockNotice.initGuide(this.guideTriggerID, this.guideTriggerCount) ||
            this.triggerGeneratorUpgrade.initGuide(this.guideTriggerID, this.guideTriggerCount)
        ) {
            return;
        }

        UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
    }

    private preloadTriggerFreeBuildIcon(): void {
        if (this.triggerFreeBuildIconPreloading) {
            return;
        }

        this.triggerFreeBuildIconPreloading = true;
        void this.triggerFreeBuild
            .preloadGuideBuildIcon()
            .then(isLoaded => {
                this.triggerFreeBuildIconPreloading = false;
                if (!cc.isValid(this.node, true) || this.guideTriggerID !== GuideTriggerFreeBuildID) {
                    return;
                }

                if (!isLoaded) {
                    console.error('[UIMainGuideUICtrl] Trigger 28 target building sprite frame is unavailable.');
                    this.closeGuideTriggerVisual();
                    return;
                }

                this.triggerFreeBuildIconPreloaded = true;
                if (this.guideTriggerID === GuideTriggerFreeBuildID) {
                    this.initGuideTrigger();
                }
            })
            .catch(error => {
                this.triggerFreeBuildIconPreloading = false;
                if (!cc.isValid(this.node, true) || this.guideTriggerID !== GuideTriggerFreeBuildID) {
                    return;
                }

                console.error('[UIMainGuideUICtrl] Trigger 28 target building sprite frame preload failed:', error);
                this.closeGuideTriggerVisual();
            });
    }

    private refreshText(desc: string, pos: string, image?: string) {
        if (this.guideID === GuideIDs.BuildCompleteDialogue && this.buildCompleteDialogueDelayPending) {
            return;
        }

        void this.guidePortrait.refresh(this.getChildByUrl('overlay/icon_xinshou3/icon_xinshou1'), image);
        this.hasGuideDesc = desc !== '';
        const overlay = this.getChildByUrl('overlay');
        if (overlay) {
            const guidePos = this._parseGuidePos(pos);
            overlay.setPosition(guidePos.x, guidePos.y);
            overlay.active = true;
        }

        const textBg = this.getChildByUrl('overlay/textBg');
        if (textBg) {
            textBg.active = desc !== '';
        }

        const labelNode = this.getChildByUrl('overlay/textBg/text');
        if (labelNode && textBg) {
            refreshGuideBubbleLayout(labelNode, textBg, desc);
        }

        const icon = this.getChildByUrl('overlay/icon_xinshou3');
        if (icon && cc.isValid(icon)) {
            icon.active = this.guideTriggerID === GuideTriggerAreaUnlockNoticeID;
        }
    }

    // ===== 步骤 16 逻辑（保留在协调器） =====

    private refreshMainGameBtnGuide(guideID: number, retryCount = 0): void {
        if (this.guideID !== guideID) {
            return;
        }

        const target = this.getMainGameBtnNode();
        if (!target || !target.activeInHierarchy || !this.isTargetVisibleInGuide(target)) {
            this.targetNode = null;
            this.hideGuideMask('maskType');
            this.hideGuideMask('maskB');
            this.hideGuideMask('maskNull');
            this.setGuideTargetActive(false);
            this.hideJiantouGuide();
            if (retryCount < 120) {
                this.scheduleOnce(() => {
                    if (cc.isValid(this.node)) {
                        this.refreshMainGameBtnGuide(guideID, retryCount + 1);
                    }
                }, 0.1);
            }
            return;
        }

        this.targetNode = target;
        this.bringGuideToTop();
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskNull');
        this.setGuideTargetActive(false);

        if (this.hasOtherUIViewAboveMain()) {
            this.clearTargetClick();
            this.hideJiantouGuide();
            return;
        }

        this.playJiantouGuide(target);
        this.bindTargetClick(target, () => {
            this.scheduleOnce(() => {
                if (cc.isValid(this.node) && this.guideID === guideID) {
                    this.finishSingleGuide(guideID);
                }
            }, 0.05);
        });
    }

    private getMainGameBtnNode(): cc.Node | undefined {
        return this.getGuideConfigNode(GuideNodesConfig['MainGameBtn']);
    }

    // ===== IGuideHost 接口实现 =====

    getGuideConfigNode(config: { uiName: string; paths: string[] }): cc.Node | undefined {
        if (!config) {
            return undefined;
        }

        const root = UIManager.Instance.GetUIView(config.uiName);
        for (let i = 0; i < config.paths.length; i++) {
            const node = this.getNodeByPath(root, config.paths[i]);
            if (node) {
                return node;
            }
        }

        return undefined;
    }

    getActiveGuideConfigNode(config: { uiName: string; paths: string[] }): cc.Node | undefined {
        if (!config) {
            return undefined;
        }

        const root = UIManager.Instance.GetUIView(config.uiName);
        for (const path of config.paths) {
            const node = this.getNodeByPath(root, path);
            if (node && node.activeInHierarchy) {
                return node;
            }
        }

        return undefined;
    }

    getNodeByPath(root: cc.Node | undefined, path: string): cc.Node | undefined {
        if (!root) {
            return undefined;
        }

        let node: cc.Node | undefined | null = root;
        const names = path.split('/');
        for (const name of names) {
            if (!node || !cc.isValid(node)) {
                return undefined;
            }
            node = node.getChildByName(name);
        }
        return node || undefined;
    }

    getTargetCenterPos(target: cc.Node): cc.Vec2 {
        const rect = target.getBoundingBoxToWorld();
        const center = cc.v2(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return this.node.convertToNodeSpaceAR(center);
    }

    getGuideBuildPreviewNode(): cc.Node | undefined {
        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        const mainTouch = mainView ? mainView.getComponent(MainTouch) : null;
        const target = mainTouch ? mainTouch.getGuideBuildPreviewNode() : null;
        return target && cc.isValid(target, true) ? target : undefined;
    }

    isTargetVisibleInGuide(target: cc.Node): boolean {
        if (UIManager.Instance.GetUIView(UIName.UIOpen)) {
            return false;
        }

        const rect = target.getBoundingBoxToWorld();
        if (rect.width <= 0 || rect.height <= 0) {
            return false;
        }

        const leftBottom = this.node.convertToNodeSpaceAR(cc.v2(rect.x, rect.y));
        const rightTop = this.node.convertToNodeSpaceAR(cc.v2(rect.x + rect.width, rect.y + rect.height));
        const visibleSize = cc.view.getVisibleSize();
        const halfWidth = (this.node.width > 0 ? this.node.width : visibleSize.width) * 0.5;
        const halfHeight = (this.node.height > 0 ? this.node.height : visibleSize.height) * 0.5;
        const visible =
            rightTop.x >= -halfWidth &&
            leftBottom.x <= halfWidth &&
            rightTop.y >= -halfHeight &&
            leftBottom.y <= halfHeight;
        if (!visible) {
            return false;
        }

        // 引导层加宽后，目标仍需在所属 ScrollView 的真实视口内。
        let ancestor = target.parent;
        // Scene 没有普通节点的组件接口，父级遍历到场景根前停止。
        while (ancestor && ancestor.parent) {
            const view = ancestor.getComponent(cc.ScrollView)?.content?.parent;
            if (view) {
                const viewLeftBottom = view.convertToNodeSpaceAR(cc.v2(rect.x, rect.y));
                const viewRightTop = view.convertToNodeSpaceAR(cc.v2(rect.x + rect.width, rect.y + rect.height));
                const viewLeft = -view.anchorX * view.width;
                const viewBottom = -view.anchorY * view.height;
                if (
                    viewRightTop.x < viewLeft ||
                    viewLeftBottom.x > viewLeft + view.width ||
                    viewRightTop.y < viewBottom ||
                    viewLeftBottom.y > viewBottom + view.height
                ) {
                    return false;
                }
            }
            ancestor = ancestor.parent;
        }
        return true;
    }

    showMaskBTarget(target: cc.Node, options: GuideMaskTargetOptions = {}): void {
        const { transparent = false, fixedScale = false, wholeTargetClickable = false, onOutsideClick } = options;
        this.clearGuideOutsideClick();
        this.bringGuideToTop();
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.hideMaskTypeBlockers();
        const maskB = this.getChildByUrl('maskB');
        if (maskB) {
            maskB.opacity = transparent ? 0 : this.maskBOpacity;
            maskB.active = true;
        }
        this.refreshGuideTargetClone(target, wholeTargetClickable);
        if (fixedScale && this.guideTargetCloneNode) {
            // 根节点保留目标的世界缩放，只归一化任务内容的展示动画。
            for (const child of this.guideTargetCloneNode.children) {
                child.setScale(1);
            }
        }
        if (onOutsideClick) {
            this.bindGuideOutsideClick(target, onOutsideClick);
        }
    }

    showMaskB(transparent = false): void {
        this.bringGuideToTop();
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.clearGuideTargetClone();
        const maskB = this.getChildByUrl('maskB');
        if (maskB) {
            maskB.opacity = transparent ? 0 : this.maskBOpacity;
            maskB.active = true;
        }
    }

    hideGuideMask(maskName: string, restoreInnerBlock = true): void {
        if (maskName === 'maskType') {
            this.generatorUpgradeCutoutTarget = null;
        }
        const maskNode = this.getChildByUrl(maskName);
        if (maskNode && cc.isValid(maskNode)) {
            maskNode.active = false;
            maskNode.targetOff(this);
        }

        if (maskName === 'maskType' || maskName === 'maskNull') {
            this.hideMaskTypeBlockers();
            if (restoreInnerBlock) {
                this.setMaskTypeInnerBlockEnabled(true);
            }
        }

        if (maskName === 'maskB' || maskName === 'maskType' || maskName === 'maskNull') {
            this.clearGuideOutsideClick();
            this.clearGuideTargetClone();
        }
    }

    hideGuideVisual(): void {
        this.clearTargetClick();
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskType');
        this.hideGuideMask('maskNull');
        this.setGuideTargetActive(false);
    }

    setGuideTargetActive(active: boolean, options: GuideTargetEffectOptions = {}): void {
        this.guideFingerVisibleInBuildMode = options.showFingerInBuildMode ?? false;
        this.guideTargetActive = active;
        const textBg = this.getChildByUrl('overlay/textBg');
        if (textBg && cc.isValid(textBg)) {
            textBg.active = active && this.hasGuideDesc;
        }

        const shouzhi = this.getChildByUrl('overlay/shouzhi');
        if (active) {
            if (shouzhi && cc.isValid(shouzhi)) {
                shouzhi.active = false;
                UIUtil.stopShouzhiScaleTween(shouzhi);
            }
        } else {
            this.syncGuideFinger(shouzhi);
        }

        const lightQuan = this.getChildByUrl('overlay/cxxb_tx_lightquan');
        if (lightQuan && cc.isValid(lightQuan)) {
            lightQuan.active = false;
            UIUtil.stopShouzhiLightQuanTween(lightQuan);
        }

        const icon = this.getChildByUrl('overlay/icon_xinshou3');
        if (icon && cc.isValid(icon)) {
            icon.active = active && this.hasGuideDesc;
        }
    }

    setGuideCharacterActive(active: boolean): void {
        const icon = this.getChildByUrl('overlay/icon_xinshou3');
        if (icon && cc.isValid(icon)) {
            icon.active = active && this.hasGuideDesc;
        }
    }

    refreshTargetEffectPos(pos: cc.Vec2): void {
        const overlay = this.getChildByUrl('overlay');
        if (!overlay || !cc.isValid(overlay)) {
            return;
        }

        const targetWorldPos = this.node.convertToWorldSpaceAR(pos);
        const targetOverlayPos = overlay.convertToNodeSpaceAR(targetWorldPos);
        const shouzhi = this.getChildByUrl('overlay/shouzhi');
        if (shouzhi) {
            shouzhi.setPosition(targetOverlayPos.x + 50, targetOverlayPos.y - 50);
            this.syncGuideFinger(shouzhi);
            if (shouzhi.active) {
                UIUtil.playShouzhiScaleTween(shouzhi);
            }
        }

        const lightQuan = this.getChildByUrl('overlay/cxxb_tx_lightquan');
        if (lightQuan) {
            lightQuan.setPosition(targetOverlayPos.x, targetOverlayPos.y);
            lightQuan.active = this.guideTargetActive;
            if (lightQuan.active) {
                UIUtil.playShouzhiLightQuanTween(lightQuan);
            } else {
                UIUtil.stopShouzhiLightQuanTween(lightQuan);
            }
        }
    }

    private onBuildModeChanged(active: boolean): void {
        this.buildModeActive = active;
        const shouzhi = this.getChildByUrl('overlay/shouzhi');
        this.syncGuideFinger(shouzhi);
        if (!active && this.guideTargetActive && shouzhi?.active) {
            UIUtil.playShouzhiScaleTween(shouzhi);
        }
    }

    private syncGuideFinger(shouzhi: cc.Node | null): void {
        if (!shouzhi || !cc.isValid(shouzhi)) {
            return;
        }

        const shouldShow = this.guideTargetActive && (!this.buildModeActive || this.guideFingerVisibleInBuildMode);
        shouzhi.active = shouldShow;
        if (!shouldShow) {
            UIUtil.stopShouzhiScaleTween(shouzhi);
        }
    }

    bindTargetClick(target: cc.Node, handler: () => void, options: GuideTargetClickOptions = {}): void {
        const replaceTargetClick = options.replaceTargetClick ?? false;
        const forwardTargetClick = options.forwardTargetClick ?? true;
        if (
            this.guideTargetClickNode === target &&
            this.guideTargetClickHandler === handler &&
            this.replaceTargetClick === replaceTargetClick &&
            this.forwardTargetClick === forwardTargetClick
        ) {
            return;
        }

        this.clearTargetClick();
        this.guideTargetClickNode = target;
        this.guideTargetClickHandler = handler;
        this.replaceTargetClick = replaceTargetClick;
        this.forwardTargetClick = forwardTargetClick;
        if (!replaceTargetClick) {
            target.on('click', handler, this);
        }

        const shouzhi = this.getChildByUrl('overlay/shouzhi');
        if (shouzhi && cc.isValid(shouzhi)) {
            shouzhi.off('click', this.guideHandClickHandler, this);
            shouzhi.on('click', this.guideHandClickHandler, this);
        }
    }

    clearTargetClick(): void {
        if (this.guideTargetClickNode && this.guideTargetClickHandler && cc.isValid(this.guideTargetClickNode)) {
            this.guideTargetClickNode.off('click', this.guideTargetClickHandler, this);
        }

        const shouzhi = this.getChildByUrl('overlay/shouzhi');
        if (shouzhi && cc.isValid(shouzhi)) {
            shouzhi.off('click', this.guideHandClickHandler, this);
        }

        this.guideTargetClickNode = null;
        this.guideTargetClickHandler = null;
        this.replaceTargetClick = false;
        this.forwardTargetClick = true;
    }

    goToGuide(guideID: number): void {
        this.guideID = guideID;
        this.initGuide();
    }

    finishSingleGuide(guideID: number): void {
        this.clearTargetClick();
        this.dataModel.netGuild(`${guideID}`);
        UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
    }

    waitForNextGuide(useMainMask = false): void {
        this.waitingForNextGuide = true;
        this.waitingWithMainMask = useMainMask;
        this.clearTargetClick();
        this.setGuideTargetActive(false);
        this.clearGuideTargetClone();
        if (useMainMask) {
            this.hideGuideMask('maskB');
            this.emitUI(UIEventName.UIMain_setMask, true);
            this.scheduleOnce(() => this.releaseWaitingMainMask(), 2);
            return;
        }
        const maskB = this.getChildByUrl('maskB');
        if (maskB) {
            maskB.opacity = this.maskBOpacity;
            maskB.active = true;
        }
    }

    private onRefreshGuide(): void {
        if (this.guideID === GuideIDs.GeneratorUpgradeDialogue) {
            this.refreshGeneratorUpgradeDialogueProgress();
            return;
        }
        if (!this.waitingForNextGuide) {
            return;
        }

        this.guideID = Number(this.dataModel.getGuideValue()) || 0;
        if (this.waitingSecondRewardMask) {
            return;
        }
        if (this.guideID === GuideIDs.SecondMainTaskReward && !this.secondRewardMaskFinished) {
            this.waitingSecondRewardMask = true;
            this.hideGuideMask('maskB');
            this.emitUI(UIEventName.UIMain_setMask, true);
            this.scheduleOnce(this.releaseSecondRewardMaskCallback, 5);
            return;
        }
        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(this.guideID);
        if (guideData && Number(guideData.strong) === 1 && !this.isSupportGuideID(this.guideID)) {
            return;
        }

        this.waitingForNextGuide = false;
        this.releaseWaitingMainMask();
        this.initGuide();
    }

    private initGeneratorUpgradeDialogue(nextGuide: string): void {
        this.showGeneratorUpgradeCutout();
        this.setGuideCharacterActive(true);
        this.node.off(cc.Node.EventType.TOUCH_END, this.onStep5Tap, this, true);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onStep5Tap, this, true);
        this.step5ProgressReady = Number(this.dataModel.getGuideValue()) === Number(nextGuide);
        this.refreshGeneratorUpgradeDialogueProgress();
        if (!this.step5ProgressReady && !this.step5ProgressPending) {
            this.step5ProgressPending = true;
            this.dataModel.netGuild(`${GuideIDs.GeneratorUpgradeDialogue}`);
        }
    }

    public showGeneratorUpgradeCutout(): void {
        const isStep5 = this.guideID === GuideIDs.GeneratorUpgradeDialogue;
        const isGeneratorUpgradeTrigger = GuideTriggerGeneratorUpgradeIDs.includes(this.guideTriggerID);
        if (!isStep5 && !isGeneratorUpgradeTrigger) {
            this.showMaskB(true);
            return;
        }

        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        const itemID = isStep5
            ? Number(
                  ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(GuideIDs.GeneratorUpgradeDialogue)
                      ?.value || 0,
              )
            : Number(this.dataModel.getGuideTriggerStepData(this.guideTriggerID, 1)?.value || 0);
        const generator = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorData().get(itemID);
        const buildingID = Number(generator?.series || 0);
        const targetBuild = buildingID > 0 ? mapModel?.builds.find(build => build.id === buildingID) : undefined;
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        const upgradeFxLayer = targetBuild
            ? buildLayer?.parent?.getChildByName(`upgradeFxOverlay-${targetBuild.gitemid}`)
            : undefined;
        const targetNode = targetBuild
            ? MapBuild.findNodeByUid(buildLayer, targetBuild.gitemid) ||
              MapBuild.findNodeByUid(upgradeFxLayer, targetBuild.gitemid)
            : undefined;
        if (!targetNode || !cc.isValid(targetNode, true)) {
            this.generatorUpgradeCutoutTarget = null;
            this.showMaskB(true);
            return;
        }

        this.generatorUpgradeCutoutTarget = targetNode;
        const targetSize = this.getTargetLocalSize(targetNode);
        const targetCenter = this.getTargetCenterPos(targetNode);
        this._showMaskType(targetNode, cc.v2(targetCenter.x, targetCenter.y + targetSize.height / 2), 14);
        const maskType = this.getChildByUrl('maskType');
        if (maskType) {
            maskType.width = targetSize.width * 1.5;
            maskType.height *= 2;
        }

        const inputBlocker = this.getChildByUrl('maskB');
        if (inputBlocker) {
            inputBlocker.opacity = 0;
            inputBlocker.active = true;
            const blockInputEvents = inputBlocker.getComponent(cc.BlockInputEvents);
            if (blockInputEvents) {
                blockInputEvents.enabled = true;
            }
        }
        this.update();
    }

    public getAreaUnlockTargetNode(areaID: number): cc.Node | undefined {
        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        const target = mainView?.getComponent(MapArea)?.getAreaLockTargetNode(areaID);
        return target && cc.isValid(target, true) ? target : undefined;
    }

    public isAreaUnlockCameraAnimating(): boolean {
        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        return !!mainView?.getComponent(MainTouch)?.isMapScaleAnimating();
    }

    public prepareAreaUnlockNoticeFocus(): void {
        const overlay = this.getChildByUrl('overlay');
        if (overlay) {
            overlay.active = false;
        }
    }

    public focusAreaUnlockTarget(target: cc.Node, onComplete: () => void, onCancel: () => void): boolean {
        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        const mainTouch = mainView?.getComponent(MainTouch);
        const mapWorld = mainView?.getComponent(MapArea)?.getMapWorld();
        if (!target || !cc.isValid(target, true) || !mainTouch || !mapWorld || !mapWorld.isValid) {
            return false;
        }

        const rect = target.getBoundingBoxToWorld();
        const worldCenter = cc.v2(rect.x + rect.width * 0.5, rect.y + rect.height * 0.5);
        mainTouch.focusGuideLayerPointAnimatedWithCancel({
            layerNode: mapWorld,
            localPoint: mapWorld.convertToNodeSpaceAR(worldCenter),
            onComplete,
            onCancel,
        });
        return true;
    }

    public showAreaUnlockNoticeCutout(target: cc.Node): boolean {
        if (!target || !cc.isValid(target, true)) {
            return false;
        }

        const overlay = this.getChildByUrl('overlay');
        if (overlay) {
            overlay.active = true;
        }
        this.positionAreaUnlockNoticeOverlay(target);
        this._showMaskType(target, this.getTargetCenterPos(target), 14);
        const maskType = this.getChildByUrl('maskType');
        if (!maskType || !maskType.active) {
            return false;
        }

        const inputBlocker = this.getChildByUrl('maskB');
        if (inputBlocker) {
            inputBlocker.opacity = 0;
            inputBlocker.active = true;
            const blockInputEvents = inputBlocker.getComponent(cc.BlockInputEvents);
            if (blockInputEvents) {
                blockInputEvents.enabled = true;
            }
        }
        return true;
    }

    private positionAreaUnlockNoticeOverlay(target: cc.Node): void {
        const overlay = this.getChildByUrl('overlay');
        if (!overlay || !cc.isValid(overlay)) {
            return;
        }

        const overlayRects = overlay.children
            .filter(child => child.activeInHierarchy && cc.isValid(child, true))
            .map(child => this.getGuideLocalBounds(child))
            .filter((rect): rect is cc.Rect => !!rect);
        if (overlayRects.length === 0) {
            return;
        }

        const overlayBounds = overlayRects.reduce((bounds, rect) => {
            const left = Math.min(bounds.x, rect.x);
            const bottom = Math.min(bounds.y, rect.y);
            const right = Math.max(bounds.x + bounds.width, rect.x + rect.width);
            const top = Math.max(bounds.y + bounds.height, rect.y + rect.height);
            return cc.rect(left, bottom, right - left, top - bottom);
        });
        const targetCenter = this.getTargetCenterPos(target);
        const targetSize = this.getTargetLocalSize(target);
        const targetBounds = cc.rect(
            targetCenter.x - targetSize.width / 2,
            targetCenter.y - targetSize.height / 2,
            targetSize.width,
            targetSize.height,
        );
        const overlayRight = overlayBounds.x + overlayBounds.width;
        const overlayTop = overlayBounds.y + overlayBounds.height;
        const overlapsTarget =
            overlayBounds.x < targetBounds.x + targetBounds.width &&
            overlayRight > targetBounds.x &&
            overlayBounds.y < targetBounds.y + targetBounds.height &&
            overlayTop > targetBounds.y;
        const gap = 18;
        const offsets = [
            cc.v2(0, targetBounds.y - gap - overlayBounds.y - overlayBounds.height),
            cc.v2(0, targetBounds.y + targetBounds.height + gap - overlayBounds.y),
            cc.v2(targetBounds.x - gap - overlayBounds.x - overlayBounds.width, 0),
            cc.v2(targetBounds.x + targetBounds.width + gap - overlayBounds.x, 0),
        ];
        const minX = -this.node.anchorX * this.node.width + gap;
        const maxX = (1 - this.node.anchorX) * this.node.width - gap;
        const minY = -this.node.anchorY * this.node.height + gap;
        const maxY = (1 - this.node.anchorY) * this.node.height - gap;
        const currentlyFits =
            overlayBounds.x >= minX && overlayRight <= maxX && overlayBounds.y >= minY && overlayTop <= maxY;
        if (!overlapsTarget && currentlyFits) {
            return;
        }
        const fittingOffset = offsets
            .filter(offset => {
                const left = overlayBounds.x + offset.x;
                const bottom = overlayBounds.y + offset.y;
                const right = left + overlayBounds.width;
                const top = bottom + overlayBounds.height;
                return left >= minX && right <= maxX && bottom >= minY && top <= maxY;
            })
            .sort((left, right) => left.magSqr() - right.magSqr())[0];
        if (fittingOffset) {
            overlay.setPosition(overlay.x + fittingOffset.x, overlay.y + fittingOffset.y);
        }
    }

    private getGuideLocalBounds(target: cc.Node): cc.Rect | null {
        const rect = target.getBoundingBoxToWorld();
        const leftBottom = this.node.convertToNodeSpaceAR(cc.v2(rect.x, rect.y));
        const rightTop = this.node.convertToNodeSpaceAR(cc.v2(rect.x + rect.width, rect.y + rect.height));
        return cc.rect(
            Math.min(leftBottom.x, rightTop.x),
            Math.min(leftBottom.y, rightTop.y),
            Math.abs(rightTop.x - leftBottom.x),
            Math.abs(rightTop.y - leftBottom.y),
        );
    }

    public isGeneratorUpgradeAnimationPlaying(): boolean {
        const target = this.generatorUpgradeCutoutTarget;
        if (!target || !cc.isValid(target, true)) {
            return false;
        }

        const mapBuild = target.getComponent(MapBuild);
        return !!mapBuild?.isUpgradeFxPresentationActive();
    }

    public isGeneratorUpgradeFxFinished(gitemid?: number): boolean {
        const target = this.generatorUpgradeCutoutTarget;
        const targetGitemid = Number(gitemid || 0);
        if (!target || !cc.isValid(target, true) || targetGitemid <= 0) {
            return false;
        }

        const mapBuild = target.getComponent(MapBuild);
        return !!mapBuild && mapBuild.gitemid === targetGitemid && !mapBuild.isUpgradeFxPresentationActive();
    }

    update(): void {
        const target = this.generatorUpgradeCutoutTarget;
        if (!target) {
            return;
        }
        if (!cc.isValid(target, true)) {
            this.generatorUpgradeCutoutTarget = null;
            this.showMaskB(true);
            return;
        }
        const maskType = this.getChildByUrl('maskType');
        if (!maskType) {
            return;
        }
        const rootSprite = target.getComponent(cc.Sprite);
        const spriteNode = target.getChildByName('sp');
        const childSprite = spriteNode?.getComponent(cc.Sprite);
        const rootVisible = !!rootSprite?.enabledInHierarchy && !!rootSprite.spriteFrame;
        const childVisible = !!childSprite?.enabledInHierarchy && !!childSprite.spriteFrame;
        maskType.active = this.isGeneratorUpgradeAnimationPlaying() || rootVisible || childVisible;
        if (!maskType.active) return;

        const size = this.getTargetLocalSize(target);
        const padding = 14;
        const center = this.getTargetCenterPos(target);
        maskType.setPosition(center.x, center.y + size.height / 2);
        maskType.setContentSize(size.width * 1.5, (size.height + padding * 2) * 2);
    }

    private onGeneratorUpgradeFxReveal(data?: { gitemid?: number }): void {
        const target = this.generatorUpgradeCutoutTarget;
        const mapBuild = target && cc.isValid(target, true) ? target.getComponent(MapBuild) : null;
        if (mapBuild && mapBuild.gitemid === data?.gitemid) this.update();
    }

    private handleStep5Tap(event?: cc.Event.EventTouch): void {
        if (this.guideID !== GuideIDs.GeneratorUpgradeDialogue) {
            return;
        }
        if (this.isGeneratorUpgradeAnimationPlaying()) {
            event?.stopPropagationImmediate();
            return;
        }

        event?.stopPropagationImmediate();
        if (!GuideTapGuard.tryBegin()) return;
        this.refreshGeneratorUpgradeDialogueProgress();
        if (!this.step5ProgressReady && !this.step5ProgressPending) {
            this.step5ProgressPending = true;
            this.dataModel.netGuild(`${GuideIDs.GeneratorUpgradeDialogue}`);
        }
    }

    private refreshGeneratorUpgradeDialogueProgress(): void {
        const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(
            GuideIDs.GeneratorUpgradeDialogue,
        );
        this.step5ProgressReady = Number(this.dataModel.getGuideValue()) === Number(guideData?.next || 0);
        if (this.step5ProgressReady && !this.isGeneratorUpgradeAnimationPlaying()) {
            this.showUpgradeTip();
        }
    }

    public showUpgradeTip(showOnMainUI = false): void {
        if (!this.node || !cc.isValid(this.node) || this.waitingForUpgradeTipClick) {
            return;
        }

        if (showOnMainUI) {
            this.node.off(cc.Node.EventType.TOUCH_END, this.onStep5Tap, this, true);
            UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
            this.emitUI(UIEventName.UIMain_showUpgradeTip);
            return;
        }

        const upgradeTip = this.getChildByUrl('upgradeTip');
        if (!upgradeTip || !cc.isValid(upgradeTip)) {
            return;
        }

        this.node.off(cc.Node.EventType.TOUCH_END, this.onStep5Tap, this, true);
        this.waitingForUpgradeTipClick = true;
        upgradeTip.active = true;
        this.node.off(cc.Node.EventType.TOUCH_END, this.onUpgradeTipClick, this, true);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onUpgradeTipClick, this, true);
    }

    private onUpgradeTipClick(event: cc.Event.EventTouch): void {
        if (!this.waitingForUpgradeTipClick) {
            return;
        }

        event.stopPropagationImmediate();
        this.waitingForUpgradeTipClick = false;
        this.node.off(cc.Node.EventType.TOUCH_END, this.onUpgradeTipClick, this, true);
        UIManager.Instance.DestroyUIView(UIName.UIMainGuide);
        this.emitUI(UIEventName.gotoGame);
    }

    private onGeneratorUpgradeFxFinished(data?: { gitemid?: number }): void {
        if (this.guideID !== GuideIDs.GeneratorUpgradeDialogue || !this.isGeneratorUpgradeFxFinished(data?.gitemid)) {
            return;
        }

        this.refreshGeneratorUpgradeDialogueProgress();
    }

    private onGuideRequestFailed(data?: GuideRequestFailure): void {
        if (Number(data?.id) === GuideIDs.GeneratorUpgradeDialogue && !data?.isTrigger) {
            this.step5ProgressPending = false;
            return;
        }

        if (Number(data?.id) === GuideIDs.BuildCompleteDialogue && !data?.isTrigger) {
            this.waitingForNextGuide = false;
            const guideData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideData(
                GuideIDs.BuildCompleteDialogue,
            );
            this.initBuildCompleteDialogue(guideData?.desc || '', guideData?.pos || '0,0');
        }
    }

    private releaseWaitingMainMask(): void {
        if (!this.waitingWithMainMask) {
            return;
        }
        this.waitingWithMainMask = false;
        this.emitUI(UIEventName.UIMain_setMask, false);
    }

    private releaseSecondRewardMask(): void {
        this.waitingSecondRewardMask = false;
        this.secondRewardMaskFinished = true;
        this.emitUI(UIEventName.UIMain_setMask, false);
        this.setGuideTargetActive(false);

        this.guideID = Number(this.dataModel.getGuideValue()) || 0;
        if (this.guideID !== GuideIDs.SecondMainTaskReward) {
            this.waitingForNextGuide = false;
            this.initGuide();
        }
    }

    // ===== 遮罩和克隆相关 =====

    public _showMaskType(target: cc.Node, pos: cc.Vec2, padding = this.maskPadding) {
        this.bringGuideToTop();
        this.hideGuideMask('maskB');
        this.hideGuideMask('maskNull');
        this.clearGuideTargetClone();
        const maskType = this.getChildByUrl('maskType');
        if (!maskType) {
            return;
        }

        const size = this.getTargetLocalSize(target);
        maskType.active = true;
        maskType.width = size.width + padding * 2;
        maskType.height = size.height + padding * 2;
        maskType.setPosition(pos.x, pos.y);
        this.setMaskTypeInnerBlockEnabled(false);
        this.refreshMaskTypeBlockers(maskType);
    }

    public setMaskTypeSize(size: cc.Size): void {
        const maskType = this.getChildByUrl('maskType');
        if (!maskType) {
            return;
        }

        maskType.setContentSize(size);
        this.refreshMaskTypeBlockers(maskType);
    }

    public showMaskTypeTarget(data: {
        target: cc.Node;
        targetPos: cc.Vec2;
        maskSize: cc.Size;
        clickTarget: cc.Node;
        onClick: () => void;
        onOutsideClick?: () => void;
    }): void {
        this.clearGuideOutsideClick();
        this._showMaskType(data.target, data.targetPos);
        this.setMaskTypeSize(data.maskSize);
        this.setMaskTypeInnerBlockEnabled(true);

        const inputBlocker = this.getChildByUrl('maskB');
        if (inputBlocker) {
            inputBlocker.opacity = 0;
            inputBlocker.active = true;
            const blockInputEvents = inputBlocker.getComponent(cc.BlockInputEvents);
            if (blockInputEvents) {
                blockInputEvents.enabled = true;
            }
        }

        this.refreshGuideTargetClone(data.clickTarget, true);
        this.bindTargetClick(data.clickTarget, data.onClick, { replaceTargetClick: true });
        if (data.onOutsideClick) {
            this.bindGuideOutsideClick(data.clickTarget, data.onOutsideClick);
        }
    }

    private bindGuideOutsideClick(target: cc.Node, onOutsideClick: () => void): void {
        this.clearGuideOutsideClick();
        this.guideOutsideClickHandler = event => {
            if (target && cc.isValid(target) && target.getBoundingBoxToWorld().contains(event.getLocation())) {
                return;
            }

            event.stopPropagationImmediate();
            if (!GuideTapGuard.tryBegin()) return;
            this.clearGuideOutsideClick();
            onOutsideClick();
        };
        const handler = this.guideOutsideClickHandler;
        this.node.on(cc.Node.EventType.TOUCH_END, handler, this);
        const inputBlocker = this.getChildByUrl('maskB');
        inputBlocker?.on(cc.Node.EventType.TOUCH_END, handler, this);
        this.maskTypeBlockers.forEach(blocker => blocker.on(cc.Node.EventType.TOUCH_END, handler, this));
    }

    private clearGuideOutsideClick(): void {
        if (!this.guideOutsideClickHandler) {
            return;
        }
        const handler = this.guideOutsideClickHandler;

        this.node.off(cc.Node.EventType.TOUCH_END, handler, this);
        const inputBlocker = this.getChildByUrl('maskB');
        inputBlocker?.off(cc.Node.EventType.TOUCH_END, handler, this);
        this.maskTypeBlockers.forEach(blocker => blocker.off(cc.Node.EventType.TOUCH_END, handler, this));
        this.guideOutsideClickHandler = null;
    }

    private hideMaskTypeBlockers() {
        for (const blocker of this.maskTypeBlockers) {
            if (blocker && cc.isValid(blocker)) {
                blocker.destroy();
            }
        }
        this.maskTypeBlockers = [];
    }

    private refreshMaskTypeBlockers(maskType: cc.Node) {
        this.hideMaskTypeBlockers();
        if (!maskType || !cc.isValid(maskType)) {
            return;
        }

        const parent = maskType.parent;
        if (!parent) {
            return;
        }

        const siblings = parent.children;
        for (const sibling of siblings) {
            if (sibling === maskType || !sibling.activeInHierarchy) {
                continue;
            }

            const blockInput = sibling.getComponent(cc.BlockInputEvents);
            if (blockInput && blockInput.enabled) {
                const blocker = new cc.Node('maskTypeBlocker');
                blocker.parent = parent;
                blocker.setPosition(sibling.getPosition());
                blocker.setContentSize(sibling.getContentSize());
                blocker.setAnchorPoint(sibling.getAnchorPoint());
                blocker.addComponent(cc.BlockInputEvents);
                blocker.zIndex = maskType.zIndex + LayerZIndex.MainGuideMaskBlockerOffset;
                if (this.guideOutsideClickHandler) {
                    blocker.on(cc.Node.EventType.TOUCH_END, this.guideOutsideClickHandler, this);
                }
                this.maskTypeBlockers.push(blocker);
            }
        }
    }

    private setMaskTypeInnerBlockEnabled(enabled: boolean) {
        const innerMask = this.getChildByUrl('maskType/maskB') || this.getChildByUrl('maskType/mask');
        if (!innerMask || !cc.isValid(innerMask)) {
            return;
        }

        innerMask.active = true;
        const blockInput = innerMask.getComponent(cc.BlockInputEvents);
        if (blockInput) {
            blockInput.enabled = enabled;
        }
    }

    private refreshGuideTargetClone(target: cc.Node, wholeTargetClickable = false) {
        if (!target || !cc.isValid(target)) {
            this.clearGuideTargetClone();
            return;
        }

        if (
            !this.guideTargetCloneNode ||
            !cc.isValid(this.guideTargetCloneNode) ||
            this.guideTargetCloneSource !== target
        ) {
            this.clearGuideTargetClone();
            this.guideTargetCloneNode = cc.instantiate(target);
            this.guideTargetCloneNode.active = false;
            this.guideTargetCloneSource = target;
            this.guideTargetCloneNode.parent = this.node;
            this.guideTargetCloneNode.name = `mainGuideTargetClone_${target.name}`;
            this.guideTargetCloneNode.opacity = 255;
            this.guideTargetCloneNode.zIndex = LayerZIndex.MainGuideTargetClone;
            void this.refreshGuideTargetCloneSpriteFrame(target, this.guideTargetCloneNode);
            this.refreshGuideTargetCloneButton(this.guideTargetCloneNode, target);
            if (wholeTargetClickable || !this.hasButtonInTree(this.guideTargetCloneNode)) {
                this.refreshGuideTargetCloneTouch(this.guideTargetCloneNode, target);
            }
        }

        this.refreshGuideTargetCloneTransform(target, this.guideTargetCloneNode);
        this.guideTargetCloneNode.active = true;
        const overlay = this.getChildByUrl('overlay');
        if (overlay) {
            overlay.zIndex = LayerZIndex.MainGuideOverlayTop;
        }
    }

    private async refreshGuideTargetCloneSpriteFrame(target: cc.Node, cloneNode: cc.Node): Promise<void> {
        const mapBuild = target.parent?.getComponent(MapBuild);
        if (!mapBuild) {
            return;
        }

        const spriteFrame = await mapBuild.getBuildTaskLockFace();
        if (
            !spriteFrame ||
            !cc.isValid(target, true) ||
            !cc.isValid(cloneNode, true) ||
            this.guideTargetCloneSource !== target ||
            this.guideTargetCloneNode !== cloneNode
        ) {
            return;
        }

        const sourceSprite = target.getChildByName('sp')?.getComponent(cc.Sprite);
        const cloneSprite = cloneNode.getChildByName('sp')?.getComponent(cc.Sprite);
        if (!sourceSprite || !cloneSprite) {
            return;
        }

        cloneSprite.spriteFrame = spriteFrame;
        cloneSprite.enabled = sourceSprite.enabled;
    }

    private refreshGuideTargetCloneTransform(target: cc.Node, cloneNode: cc.Node) {
        if (!target || !cloneNode || !cc.isValid(target) || !cc.isValid(cloneNode)) {
            return;
        }

        const worldPos = target.convertToWorldSpaceAR(cc.v2(0, 0));
        const guidePos = this.node.convertToNodeSpaceAR(worldPos);
        cloneNode.setPosition(guidePos.x, guidePos.y);

        const targetScale = this.getNodeWorldScale(target);
        const containerScale = this.getNodeWorldScale(this.node);
        cloneNode.setScale(
            containerScale.x === 0 ? target.scaleX : targetScale.x / containerScale.x,
            containerScale.y === 0 ? target.scaleY : targetScale.y / containerScale.y,
        );
    }

    private refreshGuideTargetCloneButton(node: cc.Node, target: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return;
        }

        const button = node.getComponent(cc.Button);
        if (button) {
            button.enabled = true;
            button.interactable = true;
            button.clickEvents = [];
            node.targetOff(this);
            node.on(
                'click',
                () => {
                    this.triggerTargetClick(target);
                },
                this,
            );
        }

        const blockInput = node.getComponent(cc.BlockInputEvents);
        if (blockInput) {
            blockInput.enabled = false;
        }

        node.children.forEach(child => this.refreshGuideTargetCloneButton(child, target));
    }

    private refreshGuideTargetCloneTouch(node: cc.Node, target: cc.Node) {
        node.on(
            cc.Node.EventType.TOUCH_END,
            (event: cc.Event.EventTouch) => {
                event.stopPropagation();
                this.triggerTargetClick(target);
            },
            this,
        );
    }

    private triggerTargetClick(target: cc.Node): void {
        const isBoundTarget = this.guideTargetClickNode === target;
        const shouldReplaceTargetClick = isBoundTarget && this.replaceTargetClick;
        const shouldForwardTargetClick = this.forwardTargetClick;
        const handler = this.guideTargetClickHandler;
        if (shouldReplaceTargetClick && handler) {
            handler();
        }
        if (shouldForwardTargetClick && target && cc.isValid(target)) {
            target.emit('click', target.getComponent(cc.Button) || { currentTarget: target });
        }
    }

    private hasButtonInTree(node: cc.Node): boolean {
        if (!node || !cc.isValid(node)) {
            return false;
        }

        if (node.getComponent(cc.Button)) {
            return true;
        }

        return node.children.some(child => this.hasButtonInTree(child));
    }

    private clearGuideTargetClone() {
        if (this.guideTargetCloneNode && cc.isValid(this.guideTargetCloneNode)) {
            this.guideTargetCloneNode.destroy();
        }

        this.guideTargetCloneNode = null;
        this.guideTargetCloneSource = null;
    }

    private getNodeWorldScale(node: cc.Node): cc.Vec2 {
        let scaleX = 1;
        let scaleY = 1;
        let curNode: cc.Node | null = node;
        while (curNode && cc.isValid(curNode)) {
            scaleX *= curNode.scaleX;
            scaleY *= curNode.scaleY;
            curNode = curNode.parent;
        }
        return cc.v2(scaleX, scaleY);
    }

    getTargetLocalSize(target: cc.Node): cc.Size {
        const rect = target.getBoundingBoxToWorld();
        const leftBottom = this.node.convertToNodeSpaceAR(cc.v2(rect.x, rect.y));
        const rightTop = this.node.convertToNodeSpaceAR(cc.v2(rect.x + rect.width, rect.y + rect.height));
        return cc.size(Math.abs(rightTop.x - leftBottom.x), Math.abs(rightTop.y - leftBottom.y));
    }

    // ===== 箭头引导 =====

    private playJiantouGuide(target: cc.Node) {
        const jiantou = this.getChildByUrl('overlay/jiantou');
        if (!jiantou || !cc.isValid(jiantou) || !cc.isValid(target)) {
            return;
        }

        if (jiantou.active && this.jiantouGuideTarget === target) {
            return;
        }

        const pos = this.getTargetCenterPos(target);
        this.jiantouGuideTarget = target;
        jiantou.stopAllActions();
        jiantou.scale = 0.9;
        cc.Tween.stopAllByTarget(jiantou);
        jiantou.setPosition(pos.x - 120, pos.y + 120);
        jiantou.active = true;
        cc.tween(jiantou)
            .repeatForever(cc.tween().by(0.55, { x: 40, y: -40 }).by(0.55, { x: -40, y: 40 }).delay(0.15))
            .start();
    }

    private hideJiantouGuide() {
        this.jiantouGuideTarget = null;
        const jiantou = this.getChildByUrl('overlay/jiantou');
        if (!jiantou || !cc.isValid(jiantou)) {
            return;
        }

        jiantou.stopAllActions();
        cc.Tween.stopAllByTarget(jiantou);
        jiantou.active = false;
    }

    // ===== 辅助方法 =====

    private bringGuideToTop() {
        this.node.zIndex = LayerZIndex.TopOverlay;
    }

    public hasOtherUIViewAboveMain(): boolean {
        return UIManager.Instance.hasPendingPopup() || !UIUtil.isOnlyUIView([UIName.UIMain, UIName.UIMainGuide]);
    }

    private startMainGameBtnGuideCheck() {
        this.stopMainGameBtnGuideCheck();
        this.schedule(this.checkMainGameBtnGuideVisible, 1);
    }

    private stopMainGameBtnGuideCheck() {
        this.unschedule(this.checkMainGameBtnGuideVisible);
    }

    private checkMainGameBtnGuideVisible() {
        if (!this.isMainGameBtnGuideID(this.guideID)) {
            return;
        }

        this.refreshMainGameBtnGuide(this.guideID, 120);
    }

    private isMainGameBtnGuideID(guideID: number): boolean {
        return guideID === GuideIDs.MainGameBtn || guideID === GuideIDs.SecondMainGameBtn;
    }

    public _parseGuidePos(pos: string): cc.Vec2 {
        const posList = (pos || '').split(',');
        const x = Number(posList[0]);
        const y = Number(posList[1]);
        return cc.v2(isNaN(x) ? 0 : x, isNaN(y) ? 0 : y);
    }

    protected onDestroy(): void {
        this.node.off(cc.Node.EventType.TOUCH_END, this.onUpgradeTipClick, this, true);
        this.guidePortrait.dispose();
        this.triggerAreaUnlockNotice.clear();
        this.triggerLongOrderMain.clear();
        this.triggerPowerBuy.clear();
        this.node.off(cc.Node.EventType.TOUCH_END, this.onBuildCompleteDialogueTap, this, true);
        this.node.off(cc.Node.EventType.TOUCH_END, this.onStep5Tap, this, true);
        this.releaseWaitingMainMask();
        if (this.waitingSecondRewardMask) {
            this.emitUI(UIEventName.UIMain_setMask, false);
        }
        this.stopMainGameBtnGuideCheck();
        this.clearTargetClick();
        this.clearGuideTargetClone();
        this.triggerFreeBuild.clear();
        this.hideGuideMask('maskType', false);
        super.onDestroy();
    }
}
