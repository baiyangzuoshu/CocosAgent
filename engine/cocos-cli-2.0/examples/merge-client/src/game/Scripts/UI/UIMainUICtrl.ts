import UIView from '../../FrameWork/ui/UIView';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { util } from '../../FrameWork/Utils/util';
import {
    ServiceName,
    MapScaleConfig,
    ModelIds,
    ModelName,
    MainPrefabPath,
    RedPointName,
    SeverIPs,
    LayerZIndex,
} from '../Config/Constant';
import { ActivityType, UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import UIMainActivityWork from './Activity/UIMainActivityWork';
import MainMap from '../Main/MainMap';
import MainEnvironment from '../Main/MainEnvironment';
import MainBuildControl from '../Main/MainBuildControl';
import MainTaskGuide from '../Main/MainTaskGuide';
import MainTouch from '../Main/MainTouch';
import MapCursor from '../Main/MapCursor';
import MapCloud from '../Main/MapCloud';
import MainWork from '../Main/MainWork';
import SelectBuild from '../Main/SelectBuild';
import DataManager from '../Manager/DataManager';
import type MapDataModel from '../DataModel/MapDataModel';
import type LoginDataModel from '../DataModel/LoginDataModel';
import RedPointBadgeUICtrl from './Common/RedPointBadgeUICtrl';
import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import SDKAdapter from '../SDKAdapter';
import ErrorMessage from '../ErrorMessage';
import PlayerManager from '../Manager/PlayerManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import MainAsset from '../Main/MainAsset';
import MainBuildAccess from '../Main/MainBuildAccess';
import UIUtil from './Util/UIUtil';
import type ActivityDataModel from '../DataModel/ActivityDataModel';
import UIAdminUICtrl from './UIAdminUICtrl';
import HttpManager from '../../FrameWork/manager/HttpManager';
import type GuideDataModel from '../DataModel/GuideDataModel';
import { GuideIDs } from '../Guide/MainLineTask';
import TimeGuide from '../Guide/TriggerGuide/TimeGuide';

export default class UIMainUICtrl extends UIView {
    private mainWork!: MainWork;
    private environment: MainEnvironment | null = null;
    private realWidth = 0;
    private defaultAddBtnX = 0;
    private shopBtnX = 0;
    private hasCachedTopItemX = false;
    private mainMapLoaded = false;
    private mainPrefabsRegistered = false;
    private mainLoadedEmitted = false;
    private rootEndEmitted = false;
    private mainTouchReady = false;

    public getEntryDiagnostics(): Record<string, string | number | boolean> {
        const mainMap = this.node.getComponent(MainMap);
        const mainTouch = this.node.getComponent(MainTouch);
        return {
            'main_view_status': this.node.activeInHierarchy ? 'active' : 'inactive',
            'main_map_loaded_received': this.mainMapLoaded,
            'main_prefabs_registered': this.mainPrefabsRegistered,
            'main_touch_present': !!mainTouch,
            'main_touch_ready': this.mainTouchReady,
            'main_loaded_emitted': this.mainLoadedEmitted,
            'root_end_emitted': this.rootEndEmitted,
            ...(mainMap
                ? mainMap.getEntryMapDiagnostics()
                : { 'map_phase': 'not_started', 'tile_status': 'not_started' }),
        };
    }
    private cloudBakingStarted = false;
    private cloudWarmupRequested = false;
    private cloudWarmupPromise: Promise<void> | null = null;
    private mapCloudReadyResolvers = new Set<() => void>();
    private exitStarted = false;
    private closedTransition: cc.Node | null = null;
    private readonly addBgButtonNames = ['shareBtn', 'signBtn', 'setBtn', 'subBtn'];
    private readonly addBgButtonPositions: { [name: string]: cc.Vec2 } = {};
    private readonly addBgBottomPadding = 31;
    private mainMaskRefCount = 0;
    private readonly mainMainPrefabPaths = [
        MainPrefabPath.MainMiniAreaLock,
        MainPrefabPath.MainMapWorld,
        MainPrefabPath.MainPath,
        MainPrefabPath.UIGuideTask,
    ];

    onLoad() {
        super.onLoad();
        const upgradeTip = this.getChildByUrl('bottom/upgradeTip');
        if (upgradeTip) {
            upgradeTip.active = false;
        }
        const loginDataModel = DataManager.getInstance().getModel<LoginDataModel>(ModelName.LoginData);
        this.addUIEventListener(UIEventName.LoginData_firstSubscribeRewardClaimed, this.refreshSubscribeRedPoint, this);
        loginDataModel?.enableFirstSubscribeStatusReporting();
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.node.zIndex = LayerZIndex.UIMain;
        this.addUIEventListener(UIEventName.OnKeyCodeBackTransfer, this.onKeyCodeBackTransfer, this);
        this.addUIEventListener(UIEventName.Map_BuildingsLoading, this.onMainMapLoading, this);
        this.addUIEventListener(UIEventName.UIMain_MapLoaded, this.onMainMapLoaded, this);
        this.addUIEventListener(UIEventName.UIMain_ToggleEnvironment, this.toggleEnvironment, this);
        this.addUIEventListener(UIEventName.UIOpen_closed, this.onMainTransitionClosed, this);
        const mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        void this.registerMainPrefabs(mainAsset);

        this.mainWork = this.addComponent(MainWork); //主界面ui控制器
        this.addComponent(UIMainActivityWork); //活动界面ui控制器
        this.addComponent(MainBuildControl);

        this.AddButtonListener('bottom/gameBtn', this.mainWork.clickStartBtn, this.mainWork);
        this.AddButtonListener('bottom/main/buildBtn', this.mainWork.clickBuildBtn, this.mainWork);
        this.AddButtonListener('bottom/buildInfo/btn_close', this.mainWork.clickBuildInfoClose, this.mainWork);

        this.AddButtonListener('bottom/main/cardBtn', this.mainWork.clickCardBtn, this.mainWork);
        this.AddButtonListener('top/buildInfo/backBtn', this.mainWork.clicBackMain, this.mainWork);
        this.AddButtonListener('top/item/power/Bg', this.mainWork.clicPowerEvent, this.mainWork);
        this.AddButtonListener('top/item/itemNumDown/Bg', this.mainWork.clicPowerEvent, this.mainWork);
        this.AddButtonListener('top/item/gen/Bg', this.mainWork.clickGemBtn, this.mainWork);
        this.AddButtonListener('topLeft/exitBtn', this.mainWork.clickExitBtn, this.mainWork);
        this.AddButtonListener('topRight/addBtn', this.clickMainAddButton, this);
        this.AddButtonListener('top/item/avatar', this.openAdmin, this);
        this.AddButtonListener('top/item/shopBtn', this.mainWork.clickShopBtn, this.mainWork);
        this.AddButtonListener('topRight/addBg/setBtn', this.mainWork.clickSetBtn, this.mainWork);
        this.AddButtonListener('topRight/addBg/shareBtn', this.mainWork.clickShareBtn, this.mainWork);
        this.AddButtonListener('topRight/addBg/subBtn', this.openSubscribe, this);
        this.getChildByUrl('topRight/addBg/subBtn').active = !SDKAdapter.getInstance().isApp();
        this.refreshSubscribeRedPoint();
        this.AddButtonListener('bottom/main/mainTaskBtn', this.onMainTaskButtonClick, this);
        this.AddButtonListener('topRight/addBg/signBtn', this.mainWork.clickSignBtnBtn, this.mainWork);
        this.AddButtonListener('test/maxBtn', this.zoomMapInTest, this);
        this.AddButtonListener('test/minBtn', this.zoomMapOutTest, this);
        this.AddButtonListener('test/cloudBtn', this.unlockCurrentAreaForTest, this);
        this.AddButtonListener('test/miniBtn', this.unlockCurrentMiniAreaForTest, this);

        this.bindShareRedPoint();
        this.getChildByUrl('topRight/addBg').active = false;
        this.getChildByUrl('bottom/main/cardBtn').active = false;

        this.addUIEventListener(UIEventName.levelChanged, this.refreshModelOpenButtons, this);
        this.addUIEventListener(UIEventName.UIMain_refreshUI, this.refreshModelOpenButtons, this);
        this.addUIEventListener(UIEventName.UIMain_setMask, this.setMask, this);
        this.addUIEventListener(UIEventName.UIMain_showUpgradeTip, this.showUpgradeTip, this);
        this.addUIEventListener(UIEventName.refreshCardTime, this.refreshCardTime, this);
        this.addUIEventListener(UIEventName.UIMainTask_goCompleteOrder, this.onGoCompleteOrder, this);
        this.addUIEventListener(UIEventName.UIMain_FreeBuildModeChanged, this.onFreeBuildModeChanged, this);

        this.refreshModelOpenButtons();
        this.bindShopFreeChestRedPoint();
        this.bindMainTaskRedPoint();

        this.adaptMain();

        this.addComponent(MainTaskGuide); //主线任务引导
        this.addComponent(TimeGuide);

        this.addComponent(MainTouch); //主界面地图与建筑点击控制器
        this.addComponent(MapCursor); //主线任务离屏边缘浮标
        this.addComponent(MainMap).initData(this.realHeight, this.realWidth); //加载地图
        const test = this.getChildByUrl('test');
        if (test) test.active = false;
        this.addComponent(SelectBuild).initData(this.getChildByUrl('bottom/buildInfo/tip_bg1')); //建筑选择

        this.mainWork.initializeMainData();
        loginDataModel?.claimBufaRewards();
        // 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame()) {
            const tex = LoadRemoteManager.getInstance().loadImage(
                util.processUrl(PlayerManager.getInstance().HLDDZ_user.avatarUrl),
            );
            if (tex) {
                const img = this.getChildByUrl('top/item/avatar/header/img').getComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.spriteFrame = spriteFrame;
                img.node.width = 120;
                img.node.height = 120;
            }
        }

        this.refreshTimeLabel();
        this.schedule(this.refreshTimeLabel, 60);
    }

    protected onDestroy(): void {
        const upgradeTipEvent = this.getChildByUrl('bottom/upgradeTip/event');
        upgradeTipEvent?.off(cc.Node.EventType.TOUCH_END, this.onUpgradeTipClick, this, true);
        this.prepareSDKExit();
        super.onDestroy();
    }

    private showUpgradeTip(): void {
        const upgradeTip = this.getChildByUrl('bottom/upgradeTip');
        const upgradeTipEvent = this.getChildByUrl('bottom/upgradeTip/event');
        if (!upgradeTip || !upgradeTipEvent || !cc.isValid(upgradeTip) || !cc.isValid(upgradeTipEvent)) {
            return;
        }

        upgradeTip.active = true;
        upgradeTipEvent.targetOff(this);
        upgradeTipEvent.on(cc.Node.EventType.TOUCH_END, this.onUpgradeTipClick, this, true);
    }

    private onUpgradeTipClick(event: cc.Event.EventTouch): void {
        event.stopPropagationImmediate();
        const upgradeTipEvent = this.getChildByUrl('bottom/upgradeTip/event');
        upgradeTipEvent?.off(cc.Node.EventType.TOUCH_END, this.onUpgradeTipClick, this, true);
        this.getChildByUrl('bottom/upgradeTip').active = false;
        this.mainWork.gotoGame();
    }

    private prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.environment?.dispose();
        this.environment = null;
        this.unscheduleAllCallbacks();
        this.mapCloudReadyResolvers.forEach(resolve => resolve());
        this.mapCloudReadyResolvers.clear();
    }

    public isMainLoaded(): boolean {
        return this.mainLoadedEmitted;
    }

    private onGoCompleteOrder(): void {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guideID = Number(guideModel.getGuideValue());
        if (guideID === GuideIDs.MainGameBtn || guideID === GuideIDs.SecondMainGameBtn) {
            guideModel.netGuild(guideID.toString());
        }
        this.closeSelf(UIControllerName.UIController_uiGame);
    }

    private onMainMapLoading(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        this.cloudBakingStarted = false;
        this.mainMapLoaded = false;
        this.mainLoadedEmitted = false;
        this.rootEndEmitted = false;
        this.mainTouchReady = false;
        this.node.getComponent(MainTouch)?.setMapInputReady(false);
    }

    private onMainMapLoaded(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        this.mainMapLoaded = true;
        this.attachEnvironmentToMap();
        this.mapCloudReadyResolvers.forEach(resolve => resolve());
        this.mapCloudReadyResolvers.clear();
        this.tryEmitMainLoaded();
    }

    private tryEmitMainLoaded(): void {
        if (
            this.exitStarted ||
            ResManager.Instance?.isExiting ||
            !this.mainMapLoaded ||
            !this.mainPrefabsRegistered ||
            this.mainLoadedEmitted
        ) {
            return;
        }

        const mainTouch = this.node.getComponent(MainTouch);
        if (!mainTouch) {
            return;
        }

        mainTouch.setMapInputReady(true);
        this.mainTouchReady = true;
        this.mainLoadedEmitted = true;
        this.emitUI(UIEventName.UIMain_Loaded);
        this.emitUI(UIEventName.GuideActive);
        this.rootEndEmitted = true;
        this.emitUI(UIEventName.UIRoot_End);
        this.tryStartCloudBaking();
    }

    private onKeyCodeBackTransfer(): void {
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        if (
            !this.node.activeInHierarchy ||
            gameView?.activeInHierarchy ||
            UIUtil.hasActiveGuideUIView() ||
            this.getComponent(MainTaskGuide)?.isGuideActive()
        ) {
            return;
        }
        const topView = UIUtil.getTopUIViewInfo();
        if (topView?.pathName === UIName.UIMain) {
            this.emitUI(UIControllerName.UIController_uiBack);
            return;
        }
        this.emitUI(UIEventName.OnKeyCodeBackPop);
    }

    private onMainTransitionClosed(): void {
        this.closedTransition = UIManager.Instance.GetUIView(UIName.UIOpen) || null;
        this.tryStartCloudBaking();
    }

    public requestCloudWarmup(): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return Promise.resolve();
        if (PlayerManager.getInstance().new_role === 0) {
            // Let new accounts finish the opening transition before the normal background bake starts.
            return Promise.resolve();
        }
        this.cloudWarmupRequested = true;
        if (!this.cloudWarmupPromise) {
            this.cloudWarmupPromise = this.waitForCloudWarmup();
        }
        return this.cloudWarmupPromise;
    }

    public waitForMainLoaded(): Promise<void> {
        const mainMap = this.node.getComponent(MainMap);
        return mainMap ? mainMap.waitForInitialBuildingsReady() : Promise.resolve();
    }

    public waitForInitialViewportReady(): Promise<void> {
        const mainMap = this.node.getComponent(MainMap);
        if (!mainMap) {
            this.reportMainEntryTileProgress(1);
            return Promise.resolve();
        }
        return mainMap.waitForInitialViewportReady(progress => this.reportMainEntryTileProgress(progress));
    }

    private async waitForCloudWarmup(): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        let mapCloud = this.node.getComponent(MapCloud);
        if (!mapCloud && !this.mainMapLoaded) {
            await new Promise<void>(resolve => this.mapCloudReadyResolvers.add(resolve));
        }
        if (this.exitStarted || ResManager.Instance?.isExiting || !cc.isValid(this.node, true)) return;
        mapCloud = this.node.getComponent(MapCloud);
        if (!mapCloud) return;
        this.cloudBakingStarted = true;
        await mapCloud.requestWarmup();
    }

    private tryStartCloudBaking(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting || !this.mainLoadedEmitted || this.cloudBakingStarted)
            return;
        const open = UIManager.Instance.GetUIView(UIName.UIOpen);
        if (open && open.activeInHierarchy && open !== this.closedTransition && !this.cloudWarmupRequested) return;
        if (this.cloudWarmupRequested) {
            void this.requestCloudWarmup();
            return;
        }
        this.cloudBakingStarted = true;
        this.node.getComponent(MapCloud)?.resumeDeferredBaking();
    }

    private async openAdmin(): Promise<void> {
        if (HttpManager.address === SeverIPs.official) {
            this.emitUI(UIControllerName.UIController_uiSet, { type: 0 });
            return;
        }
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIAdmin);
        view?.addComponent(UIAdminUICtrl);
    }

    private openSubscribe(): void {
        if (SDKAdapter.getInstance().isApp()) {
            return;
        }
        this.emitUI(UIControllerName.UIController_UISubscribe);
    }

    refreshCardTime() {
        const activityModel: ActivityDataModel = DataManager.getInstance().getModel(
            ModelName.ActivityData,
        ) as ActivityDataModel;
        const remainText = activityModel.getActivityEndRemainText(ActivityType.CardCollect);
        const cardTime = this.getChildByUrl('bottom/main/cardBtn/time');
        cardTime.getComponent(cc.Label).string = remainText;
    }

    private async registerMainPrefabs(mainAsset: MainAsset): Promise<void> {
        const total = this.mainMainPrefabPaths.length;
        let registeredCount = 0;
        this.reportMainEntryPrefabProgress(0);
        for (const path of this.mainMainPrefabPaths) {
            if (this.exitStarted || ResManager.Instance?.isExiting) {
                this.reportMainEntryPrefabProgress(1);
                return;
            }
            this.reportMainEntryPrefabProgress(total > 0 ? registeredCount / total : 1, path, total);
            try {
                const prefab = await mainAsset.registerPrefab(path);
                if (!prefab && !this.exitStarted && !ResManager.Instance?.isExiting) {
                    ErrorMessage.reportMainEntryError(new Error(`Main prefab unavailable: ${path}`), 'main_prefab');
                }
            } catch (error) {
                if (this.exitStarted || ResManager.Instance?.isExiting) return;
                ErrorMessage.reportMainEntryError(error, 'main_prefab');
            }
            registeredCount++;
            this.reportMainEntryPrefabProgress(total > 0 ? registeredCount / total : 1);
        }
        if (this.exitStarted || ResManager.Instance?.isExiting) {
            this.reportMainEntryPrefabProgress(1);
            return;
        }
        this.mainPrefabsRegistered = true;
        this.tryEmitMainLoaded();
    }

    private reportMainEntryPrefabProgress(progress: number, path: string = '', total: number = 0): void {
        this.emitUI(UIEventName.UIRoot_MainEntryProgress, {
            path,
            total,
            source: 'prefab',
            progress: Math.max(0, Math.min(1, progress)),
        });
    }

    private reportMainEntryTileProgress(progress: number): void {
        this.emitUI(UIEventName.UIRoot_MainEntryProgress, {
            source: 'tiles',
            progress: Math.max(0, Math.min(1, progress)),
        });
    }

    private toggleEnvironment(): void {
        if (
            this.exitStarted ||
            ResManager.Instance?.isExiting ||
            !cc.isValid(this.node, true) ||
            cc.game.renderType === cc.game.RENDER_TYPE_CANVAS
        ) {
            return;
        }
        const day = this.getChildByUrl('day');
        if (!cc.isValid(day, true) || !day.activeInHierarchy) return;
        if (this.environment) {
            this.environment.toggleEnabled();
            return;
        }
        this.environment = day.addComponent(MainEnvironment);
        this.attachEnvironmentToMap();
    }

    private attachEnvironmentToMap(): void {
        const environment = this.environment;
        if (!environment || !this.mainMapLoaded) return;
        void this.node.getComponent(MapCloud)?.waitForMapWorldGeometry().then(world => {
            if (world && this.mainMapLoaded && !this.exitStarted && this.environment === environment) {
                environment.attachWorld(world);
            }
        });
    }

    private zoomMapInTest(): void {
        this.node.getComponent(MainTouch)?.zoomForTest(MapScaleConfig.TestScaleStep);
    }

    private zoomMapOutTest(): void {
        this.node.getComponent(MainTouch)?.zoomForTest(-MapScaleConfig.TestScaleStep);
    }

    private unlockCurrentAreaForTest(button: cc.Button): void {
        void this.unlockCurrentCloudForTest(button, false);
    }

    private unlockCurrentMiniAreaForTest(button: cc.Button): void {
        void this.unlockCurrentCloudForTest(button, true);
    }

    private async unlockCurrentCloudForTest(button: cc.Button, miniArea: boolean): Promise<void> {
        if (!button.interactable) return;
        button.interactable = false;
        try {
            await this.node.getComponent(MapCloud)?.openCurrentCloudForTest(miniArea);
        } catch {
            return;
        } finally {
            if (cc.isValid(button, true)) button.interactable = true;
        }
    }

    private refreshSubscribeRedPoint(): void {
        const redPoint = this.getChildByUrl('topRight/addBg/subBtn/red');
        if (!redPoint) {
            return;
        }
        redPoint.active = PlayerManager.getInstance().first_subscribed_at <= 0;
    }

    private bindShopFreeChestRedPoint(): void {
        RedPointBadgeUICtrl.regist(this.getChildByUrl('top/item/shopBtn/red'), RedPointName.ShopFreeChest);
    }

    private bindShareRedPoint(): void {
        RedPointBadgeUICtrl.regist(this.getChildByUrl('topRight/addBtn/red'), RedPointName.ShareReward);
        RedPointBadgeUICtrl.regist(this.getChildByUrl('topRight/addBg/shareBtn/red'), RedPointName.ShareReward);
    }

    private onMainTaskButtonClick(): void {
        if (this.node.getComponent(MainMap)?.isBuildUpgradeFxPlaying()) return;
        this.mainWork.clickMainTaskBtn();
    }

    private bindMainTaskRedPoint(): void {
        RedPointBadgeUICtrl.regist(this.getChildByUrl('bottom/main/mainTaskBtn/red'), RedPointName.MainTask);
    }

    private refreshTimeLabel(): void {
        const timeNode = this.getChildByUrl('topLeft/jz_pic_textbg01/time');
        if (!timeNode) return;
        const d = new Date();
        const h = d.getHours();
        const m = d.getMinutes();
        const timeStr = `${h < 10 ? `0${h}` : h}:${m < 10 ? `0${m}` : m}`;
        timeNode.getComponent(cc.Label).string = timeStr;
    }

    private setMask(active: boolean): void {
        const uiMask = this.getChildByUrl('uiMask');
        if (uiMask) {
            return;
        }

        if (active) {
            this.mainMaskRefCount++;
        } else {
            this.mainMaskRefCount = Math.max(0, this.mainMaskRefCount - 1);
        }
        //uiMask.active = this.mainMaskRefCount > 0;
        //uiMask.opacity = 0;
        //uiMask.zIndex = 9999;
    }

    private refreshModelOpenButtons(): void {
        const level = PlayerManager.getInstance().level;
        const shareOpen = ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(level, ModelIds.Share);
        const loginOpen = ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(level, ModelIds.Login);
        const shopOpen = ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(level, ModelIds.Shop);

        this.cacheTopItemPositions();

        const shopBtn = this.getChildByUrl('top/item/shopBtn');
        if (shopBtn) {
            shopBtn.active = shopOpen;
        }

        this.refreshTopItemPositions(shopOpen);

        const addBg = this.getChildByUrl('topRight/addBg');
        if (!addBg) {
            return;
        }

        const shareBtn = addBg.getChildByName('shareBtn');
        const signBtn = addBg.getChildByName('signBtn');
        const setBtn = addBg.getChildByName('setBtn');
        if (shareBtn) {
            shareBtn.active = shareOpen && !util.isAppPCGame();
        }
        if (signBtn) {
            signBtn.active = loginOpen;
        }
        if (setBtn) {
            setBtn.active = true;
        }
        // 区域1时不显示建造按钮
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const buildBtn = this.getChildByUrl('bottom/main/buildBtn');
        if (buildBtn) {
            buildBtn.active = MainBuildAccess.hasFreeBuildEditArea(mapModel);
        }
        this.layoutAddBgButtons(addBg);
    }

    private clickMainAddButton(): void {
        this.mainWork.clickAddBtn();
    }

    private onFreeBuildModeChanged(active: boolean): void {
        const addBtn = this.getChildByUrl('topRight/addBtn');
        if (addBtn) {
            addBtn.active = !active;
        }
    }

    private cacheTopItemPositions(): void {
        if (this.hasCachedTopItemX) {
            return;
        }

        const addBtn = this.getChildByUrl('topRight/addBtn');
        const addBg = this.getChildByUrl('topRight/addBg');
        const shopBtn = this.getChildByUrl('top/item/shopBtn');
        if (!addBtn || !addBg || !shopBtn) {
            return;
        }

        this.defaultAddBtnX = addBtn.x;
        this.shopBtnX = shopBtn.x;
        this.cacheAddBgButtonPositions(addBg);
        this.hasCachedTopItemX = true;
    }

    private cacheAddBgButtonPositions(addBg: cc.Node): void {
        for (const name of this.addBgButtonNames) {
            const button = addBg.getChildByName(name);
            if (button && !this.addBgButtonPositions[name]) {
                this.addBgButtonPositions[name] = cc.v2(button.x, button.y);
            }
        }
    }

    private refreshTopItemPositions(shopOpen: boolean): void {
        if (!this.hasCachedTopItemX) {
            return;
        }

        const addBtn = this.getChildByUrl('topRight/addBtn');
        const addBg = this.getChildByUrl('topRight/addBg');
        if (!addBtn || !addBg) {
            return;
        }

        const targetAddBtnX = shopOpen ? this.defaultAddBtnX : this.shopBtnX;
        addBtn.x = targetAddBtnX;
        addBg.getChildByName('bg_kuang_02').x = shopOpen ? 0 : 60;
    }

    private layoutAddBgButtons(addBg: cc.Node): void {
        this.cacheAddBgButtonPositions(addBg);
        const visibleButtons = this.addBgButtonNames
            .map(name => addBg.getChildByName(name))
            .filter(node => !!node && node.active) as cc.Node[];

        if (visibleButtons.length <= 0) {
            addBg.height = 0;
            return;
        }

        const slotPositions = this.addBgButtonNames
            .map(name => this.addBgButtonPositions[name])
            .filter(position => !!position) as cc.Vec2[];
        for (let i = 0; i < visibleButtons.length && i < slotPositions.length; i++) {
            visibleButtons[i].setPosition(slotPositions[i]);
        }

        const lastButton = visibleButtons[visibleButtons.length - 1];
        addBg.height = -lastButton.y + lastButton.height * 0.5 + this.addBgBottomPadding;
        const topArrow = addBg.getChildByName('bg_kuang_02');
        if (topArrow) {
            topArrow.y = 3;
        }

        const lines = addBg.children.filter(node => node.name === 'line');
        for (let i = 0; i < lines.length; i++) {
            lines[i].active = i < visibleButtons.length - 1;
            if (lines[i].active) {
                lines[i].y = (visibleButtons[i].y + visibleButtons[i + 1].y) * 0.5;
            }
        }
    }

    adaptMain(): void {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        this.realHeight = util.clamp(realSize.height, designHeight, designHeight * 2);
        this.realWidth = designWidth;
        const isShortPortrait = realSize.height < designHeight && realSize.height > realSize.width;
        if (isShortPortrait) {
            this.realHeight = util.clamp(realSize.height, 1334, 1334 * 2);
        }
        const isWideScreen = realSize.height < realSize.width;
        if (isWideScreen) {
            this.realWidth = this.realHeight * (frameSize.width / frameSize.height);
        }

        let area = cc.v2(60, 60);
        if (SDKAdapter.getInstance().isMiniPCGame() || util.isAppPCGame()) {
            area = cc.v2(45, 45);
        }
        const diffY = this.realHeight / 2 - designHeight / 2 - area.y;
        const diffX = (this.realWidth - designWidth) / 2;

        this.getChildByUrl('top').setPosition(0, diffY);
        this.getChildByUrl('topLeft').setPosition(-diffX, diffY);
        this.getChildByUrl('topRight').setPosition(diffX, diffY);
        this.getChildByUrl('bottom').setPosition(0, -diffY);

        if (SDKAdapter.getInstance().isMiniPCGame() || util.isAppPCGame()) {
            const pcY = this.realHeight / 2 - designHeight / 2 + 20;
            this.getChildByUrl('top').setPosition(0, pcY);
            this.getChildByUrl('topLeft').setPosition(-diffX, pcY);
            this.getChildByUrl('topRight').setPosition(diffX, pcY);
            this.getChildByUrl('bottom/gameBtn').scale = 0.8;
        }

        this.mainWork.setAdaptDiff(-area.y);
    }
}
