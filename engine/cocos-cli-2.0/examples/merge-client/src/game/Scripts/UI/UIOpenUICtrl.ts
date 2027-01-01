import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { ServiceName, BundleName, LayerZIndex, ModelName, MusicID, OpenID, SoundID } from '../Config/Constant';
import { UIName } from '../Config/UIName';
import { UIEventName } from '../Config/UIEventName';
import type GuideDataModel from '../DataModel/GuideDataModel';
import GameRuntimeResourceCleaner from '../Game/GameRuntimeResourceCleaner';
import DataManager from '../Manager/DataManager';
import type { IJsonService } from '../Service/JsonService';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import SDKAdapter from '../SDKAdapter';
import UIGameGuideUICtrl from './Guide/UIGameGuideUICtrl';
import UIGameMistUICtrl from './Mist/UIGameMistUICtrl';
import UIGameMist2UICtrl from './Mist2/UIGameMist2UICtrl';
import UIGameMiningUICtrl from './UIMining/UIGameMiningUICtrl';
import UIGameUICtrl from './UIGameUICtrl';
import UIMainUICtrl from './UIMainUICtrl';

type UIComponentCtor<T extends cc.Component> = { new (): T; prototype: T };

export interface UIOpenData {
    openID: number;
    returnOpenID?: number;
    openCallback?: string;
    openCallbackData?: unknown;
    gameType?: number;
    newPlayerEntry?: boolean;
    autoPlayOpenAnimation?: boolean;
    waitForGameReconnectRefresh?: boolean;
    waitForTarget?: boolean;
    cancelPending?: boolean;
}

export interface UIOpenLoadingData {
    owner: object;
    loading: boolean;
}

export default class UIOpenUICtrl extends UIComponent {
    private readonly bgMoveTime = 0.5;
    private readonly mainCloseMoveTime = 0.15;
    private readonly slowOpenLoadingDelay = 3;
    private readonly mainOpenFallbackDelay = 10;
    private data: UIOpenData | null = null;
    private animationDone = false;
    private targetDone = false;
    private readyGameView: cc.Node | null = null;
    private coverAnimationDone = false;
    private waitingForTarget = false;
    private targetStarted = false;
    private cancelled = false;
    private closeAnimationStarted = false;
    private pendingCloseAnimation = false;
    private closedEventEmitted = false;
    private popupSleepManager?: UIManager;
    private autoCloseAfterTarget = false;
    private slowOpenLoadingVisible = false;

    onLoad() {
        super.onLoad();
        this.node.zIndex = LayerZIndex.UIOpen;
        this.node.setSiblingIndex(this.node.parent ? this.node.parent.childrenCount - 1 : 0);
        this.node.setContentSize(cc.view.getVisibleSize());

        this.addUIEventListener(UIEventName.UIOpen_playOpenAnimation, this.onPlayOpenAnimation, this);
        this.addUIEventListener(UIEventName.UIMain_Loaded, this.onMainLoaded, this);
    }

    public initData(data: UIOpenData): void {
        this.data = data;
        this.animationDone = false;
        this.targetDone = false;
        this.readyGameView = null;
        this.waitingForTarget = !!data.waitForTarget;
        this.targetStarted = false;
        this.cancelled = false;
        this.closeAnimationStarted = false;
        this.pendingCloseAnimation = false;
        this.closedEventEmitted = false;
        this.autoCloseAfterTarget = false;
        this.setSlowOpenLoadingVisible(false);
        this.unschedule(this.checkSlowOpenTimeout);
        this.scheduleOnce(this.checkSlowOpenTimeout, this.slowOpenLoadingDelay);
        this.unschedule(this.tryMainOpenFallback);
        if (data.openID === OpenID.Main) this.scheduleOnce(this.tryMainOpenFallback, this.mainOpenFallbackDelay);
        if (data.autoPlayOpenAnimation !== false) {
            this.playOpenAnimation();
        } else {
            this.playCoverAnimation(false);
        }
    }

    public takePopupSleepOwnership(manager: UIManager = UIManager.Instance): void {
        this.popupSleepManager = manager;
    }

    private get isBoardTarget(): boolean {
        return this.data?.openID === OpenID.Game || this.isMistBoardTarget;
    }

    private get isMistBoardTarget(): boolean {
        return [OpenID.Mist, OpenID.Mist2, OpenID.Mining].includes(this.data?.openID ?? 0);
    }

    private isCurrentTransition(): boolean {
        return (
            cc.isValid(this, true) &&
            cc.isValid(this.node, true) &&
            UIManager.Instance.GetUIView(UIName.UIOpen) === this.node
        );
    }

    public continueAfterCover(data: UIOpenData): boolean {
        if (!data?.openID || !this.isCurrentTransition() || !this.waitingForTarget) return false;
        this.data = { ...data, waitForTarget: false, cancelPending: false };
        this.waitingForTarget = false;
        this.startTargetUI();
        return true;
    }

    public cancelAfterCover(): boolean {
        if (!this.isCurrentTransition() || !this.waitingForTarget) return false;
        this.data = { openID: OpenID.Game };
        this.waitingForTarget = false;
        this.cancelled = true;
        this.targetDone = true;
        if (this.coverAnimationDone) this.playCloseAnimation();
        return true;
    }

    private onPlayOpenAnimation(): void {
        this.playCloseAnimation();
    }

    private onMainLoaded(): void {
        if (this.data?.openID !== OpenID.Main || !this.targetStarted || !this.isCurrentTransition()) {
            return;
        }
        this.targetDone = true;
        this.tryStartMainAutoClose();
    }

    private playOpenAnimation(): void {
        this.animationDone = false;
        this.playCoverAnimation(true);
    }

    private playCoverAnimation(autoClose: boolean): void {
        this.coverAnimationDone = false;
        this.autoCloseAfterTarget = autoClose;
        SoundManager.Instance.PlaySound(SoundID.transition);
        const bg = this.getChildByUrl('bg');
        cc.tween(bg)
            .by(this.bgMoveTime, { y: -bg.height }, { easing: 'sineInOut' })
            .call(() => {
                if (!this.isCurrentTransition()) return;
                this.coverAnimationDone = true;
                if (this.cancelled) {
                    this.playCloseAnimation();
                    return;
                }
                const shouldAutoCloseMain = autoClose && this.data?.openID === OpenID.Main;
                this.startTargetUI();
                if (shouldAutoCloseMain) {
                    this.tryStartMainAutoClose();
                    return;
                }
                if (autoClose && !this.isBoardTarget) {
                    cc.tween(bg)
                        .delay(0.5)
                        .call(() => this.playCloseAnimation())
                        .start();
                    return;
                }
                if (this.pendingCloseAnimation) {
                    this.playCloseAnimation();
                }
            })
            .start();
    }

    private startTargetUI(): void {
        if (
            !this.isCurrentTransition() ||
            !this.coverAnimationDone ||
            this.waitingForTarget ||
            this.targetStarted ||
            this.cancelled ||
            this.targetDone
        ) {
            return;
        }
        this.targetStarted = true;
        this.releaseOldScene(this.data?.openID || 0);
        void this.openTargetUI().catch(error => this.handleTargetUIError(error));
    }

    private playCloseAnimation(): void {
        if (!this.isCurrentTransition()) return;
        if (this.closeAnimationStarted) {
            return;
        }
        if ((this.data?.openID === OpenID.Main || this.isMistBoardTarget) && !this.targetDone) {
            this.pendingCloseAnimation = true;
            return;
        }
        if (!this.coverAnimationDone) {
            this.pendingCloseAnimation = true;
            return;
        }

        const bg = this.getChildByUrl('bg');
        this.pendingCloseAnimation = false;
        this.closeAnimationStarted = true;
        const closeMoveTime = this.data?.openID === OpenID.Main ? this.mainCloseMoveTime : this.bgMoveTime;
        cc.Tween.stopAllByTarget(bg);
        cc.tween(bg)
            .by(closeMoveTime, { y: bg.height }, { easing: 'sineInOut' })
            .call(() => {
                this.animationDone = true;
                this.tryClose();
            })
            .start();
    }

    private async openTargetUI(): Promise<void> {
        if (!this.isCurrentTransition()) return;
        if (!this.data) {
            this.targetDone = true;
            this.tryClose();
            return;
        }

        switch (this.data.openID) {
            case OpenID.Main:
                SDKAdapter.getInstance().HLDDZ_PlayMusic(MusicID['main']);
                const mainCtrl = await this.openUI(UIName.UIMain, UIMainUICtrl);
                if (!this.isCurrentTransition()) return;
                if (mainCtrl) {
                    void mainCtrl.requestCloudWarmup().catch(error => {
                        cc.error('[UIOpen] Background UIMain cloud warmup failed', error);
                    });
                    if (mainCtrl.isMainLoaded?.()) this.onMainLoaded();

                    await mainCtrl.waitForMainLoaded();
                } else {
                    this.pendingCloseAnimation = true;
                }
                break;
            case OpenID.Game:
                SDKAdapter.getInstance().HLDDZ_PlayMusic(MusicID['game']);
                const spriteAtlasService = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
                const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
                await Promise.all([
                    json.loadGameJson(),
                    ...(this.data.newPlayerEntry ? [] : [json.loadCoinRaceJson(), json.loadRealPersonPkJson()]),
                    spriteAtlasService.loadItems1SpriteAtlas(),
                    spriteAtlasService.loadItems2SpriteAtlas(),
                    spriteAtlasService.loadItems3SpriteAtlas(),
                    this.preloadPendingGameGuide(),
                ]);
                if (!this.isCurrentTransition()) return;
                const gameCtrl = await this.openUI(UIName.UIGame, UIGameUICtrl);
                if (!this.isCurrentTransition()) return;
                if (this.data.waitForGameReconnectRefresh) {
                    await gameCtrl?.gameCreate?.waitForSocketReconnectReady();
                } else {
                    await gameCtrl?.gameCreate?.waitForOpenReady();
                }
                if (!this.isCurrentTransition()) return;
                // Measure the game UI after its initial board and Widget layout are ready.
                gameCtrl?.adjustTopForMenuButton();
                if (this.data.openCallback) {
                    this.emitUI(this.data.openCallback, this.data.openCallbackData);
                }
                this.readyGameView = gameCtrl?.gameCreate ? gameCtrl.node : null;
                break;
            case OpenID.Mist:
            case OpenID.Mist2:
            case OpenID.Mining:
                SDKAdapter.getInstance().HLDDZ_PlayMusic(MusicID['game']);
                await ServiceLocator.get<IJsonService>(ServiceName.Json).loadMistJson();
                if (!this.isCurrentTransition()) return;
                await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadItems4SpriteAtlas(
                    this.data.openID === OpenID.Mist2,
                );
                if (!this.isCurrentTransition()) return;
                await this.loadMist();
                break;
            default:
                break;
        }

        if (!this.isCurrentTransition()) return;
        this.targetDone = true;
        if (this.isBoardTarget) {
            this.playCloseAnimation();
            return;
        }
        if (this.data?.openID === OpenID.Main) {
            if (this.pendingCloseAnimation) this.playCloseAnimation();
            else this.tryStartMainAutoClose();
            return;
        }
        this.tryClose();
    }

    private tryStartMainAutoClose(): void {
        if (this.data?.openID !== OpenID.Main || !this.autoCloseAfterTarget || !this.targetDone) return;
        this.playCloseAnimation();
    }

    private async preloadPendingGameGuide(): Promise<void> {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guide = Number(guideModel.getGuideValue());
        const jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
        if (!(guide > 0 && guide < jsonService.getLinearGuideCompletedValue())) {
            return;
        }
        const hasPendingGameGuide = Array.from(jsonService.getTbGuide().values()).some(
            step => step.id >= guide && step.prefab === 1 && !guideModel.mainLinkGuideID.includes(String(step.id)),
        );
        if (!hasPendingGameGuide) {
            return;
        }
        try {
            await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, UIName.UIGameGuide, cc.Prefab);
        } catch (error) {
            console.error('[UIOpen] UIGameGuide preload failed:', error);
        }
    }

    private handleTargetUIError(error: unknown): void {
        if (!this.isCurrentTransition()) return;
        console.error('[UIOpen] Target UI failed', error);
        this.targetDone = true;
        if (this.isBoardTarget) {
            this.playCloseAnimation();
        } else if (this.data?.openID === OpenID.Main) {
            this.playCloseAnimation();
        } else {
            this.tryClose();
        }
    }

    private async loadMist(): Promise<void> {
        const mistCtrl =
            this.data?.openID === OpenID.Mining
                ? await this.openUI(UIName.UIGameMining, UIGameMiningUICtrl)
                : this.data?.openID === OpenID.Mist2
                  ? await this.openUI(UIName.UIGameMist2, UIGameMist2UICtrl)
                  : await this.openUI(UIName.UIGameMist, UIGameMistUICtrl);
        if (!this.isCurrentTransition()) return;
        mistCtrl?.initData({ returnOpenID: this.data?.returnOpenID });
        await mistCtrl?.gameCreate?.waitForOpenReady();
    }

    private releaseOldScene(openID: number): void {
        UIGameGuideUICtrl.cancelIdleTargetHint();
        this.destroyUIViewIfExists(UIName.UIGameGuide);
        switch (openID) {
            case OpenID.Main:
                this.destroyUIViewIfExists(UIName.UIGame);
                this.destroyUIViewIfExists(UIName.UIGameMist);
                this.destroyUIViewIfExists(UIName.UIGameMist2);
                this.destroyUIViewIfExists(UIName.UIGameMining);
                GameRuntimeResourceCleaner.releaseNextFrame();
                break;
            case OpenID.Game:
                this.destroyUIViewIfExists(UIName.UIMain);
                this.destroyUIViewIfExists(UIName.UIGameMist);
                this.destroyUIViewIfExists(UIName.UIGameMist2);
                this.destroyUIViewIfExists(UIName.UIGameMining);
                break;
            case OpenID.Mist:
            case OpenID.Mist2:
            case OpenID.Mining:
                this.destroyUIViewIfExists(UIName.UIMain);
                this.destroyUIViewIfExists(UIName.UIGame);
                const targetUI = openID === OpenID.Mist2
                    ? UIName.UIGameMist2
                    : openID === OpenID.Mining ? UIName.UIGameMining : UIName.UIGameMist;
                for (const uiName of [UIName.UIGameMist, UIName.UIGameMist2, UIName.UIGameMining]) {
                    if (uiName !== targetUI) this.destroyUIViewIfExists(uiName);
                }
                break;
        }
    }

    private destroyUIViewIfExists(uiName: string): void {
        const view = UIManager.Instance.GetUIView(uiName);
        if (!view || !view.isValid) {
            return;
        }

        if (uiName === UIName.UIGameMist || uiName === UIName.UIGameMist2 || uiName === UIName.UIGameMining) {
            view.getComponent(UIGameMistUICtrl)?.gameCreate?.stopMistRuntime();
        }
        UIManager.Instance.DestroyUIView(uiName);
    }

    private async openUI<T extends cc.Component>(uiName: string, component: UIComponentCtor<T>): Promise<T | null> {
        if (!this.isCurrentTransition()) return null;
        const manager = UIManager.Instance;
        let view = manager.GetUIView(uiName);
        if (!view || !cc.isValid(view, true)) {
            const prefab = await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, uiName, cc.Prefab);
            if (!prefab || !this.isCurrentTransition()) return null;
            // Check the transition owner before instantiating a late scene resource.
            prefab.addRef();
            try {
                view = manager.GetUIView(uiName);
                if (!view || !cc.isValid(view, true)) {
                    view = manager.ShowUIPrefab(prefab as cc.Prefab, uiName, false);
                }
            } finally {
                prefab.decRef();
            }
        }
        if (!view || !cc.isValid(view, true) || !this.isCurrentTransition()) return null;
        const uiComponent = view.getComponent(component) || view.addComponent(component);
        return uiComponent;
    }

    private tryClose(): void {
        if (!this.animationDone || !this.targetDone) {
            return;
        }

        this.unschedule(this.checkSlowOpenTimeout);
        this.closeUIOpen();
    }

    private checkSlowOpenTimeout(): void {
        if (this.closedEventEmitted) {
            return;
        }

        if (!this.animationDone || !this.targetDone) {
            this.setSlowOpenLoadingVisible(true);
            this.scheduleOnce(this.checkSlowOpenTimeout, this.slowOpenLoadingDelay);
            return;
        }

        this.closeUIOpen();
    }

    private tryMainOpenFallback(): void {
        if (!this.isCurrentTransition() || this.data?.openID !== OpenID.Main || this.closeAnimationStarted) return;
        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        if (
            !this.targetStarted ||
            !this.coverAnimationDone ||
            !mainView ||
            !cc.isValid(mainView, true) ||
            !mainView.activeInHierarchy ||
            !mainView.getComponent(UIMainUICtrl)
        ) {
            this.scheduleOnce(this.tryMainOpenFallback, 0.5);
            return;
        }
        this.targetDone = true;
        this.playCloseAnimation();
    }

    private setSlowOpenLoadingVisible(visible: boolean): void {
        if (this.slowOpenLoadingVisible === visible) {
            return;
        }

        this.slowOpenLoadingVisible = visible;
        this.emitUI(UIEventName.UIOpen_CommonLoadingChanged, { owner: this, loading: visible });
    }

    private closeUIOpen(): void {
        if (!this.isCurrentTransition()) return;
        this.unschedule(this.checkSlowOpenTimeout);
        this.unschedule(this.tryMainOpenFallback);
        this.setSlowOpenLoadingVisible(false);
        const game = this.readyGameView;
        const gameOpened =
            game && cc.isValid(game, true) && game.activeInHierarchy && UIManager.Instance.GetUIView(UIName.UIGame) === game;
        this.emitClosedEventOnce(gameOpened ? OpenID.Game : undefined);
        if (this.node && this.node.isValid) {
            this.node.active = false;
        }
        this.releasePopupSleepOnce();
        if (UIManager.Instance.GetUIView(UIName.UIOpen) === this.node) {
            UIManager.Instance.DestroyUIView(UIName.UIOpen);
        }
    }

    private emitClosedEventOnce(readyBoard?: number): void {
        if (this.closedEventEmitted) {
            return;
        }
        this.closedEventEmitted = true;
        this.emitUI(UIEventName.UIOpen_closed, readyBoard);
    }

    private releasePopupSleepOnce(): void {
        const manager = this.popupSleepManager;
        this.popupSleepManager = undefined;
        if (manager && cc.isValid(manager, true)) {
            manager.endPopSleep();
        }
    }

    protected onDestroy(): void {
        this.unschedule(this.checkSlowOpenTimeout);
        this.unschedule(this.tryMainOpenFallback);
        this.setSlowOpenLoadingVisible(false);
        this.emitClosedEventOnce();
        this.releasePopupSleepOnce();
        super.onDestroy();
    }
}
