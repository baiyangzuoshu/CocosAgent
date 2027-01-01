import { ServiceName, GuideTriggerAreaUnlockNoticeID, ModelName } from '../Config/Constant';
import type GuideDataModel from '../DataModel/GuideDataModel';
import type MapDataModel from '../DataModel/MapDataModel';
import type MainTaskGuide from '../Main/MainTaskGuide';
import BuildTouch from '../Main/BuildTouch';
import MainTouch from '../Main/MainTouch';
import MapArea from '../Main/MapArea';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import AreaUnlockWorkflow, {
    type AreaUnlockPrepareOptions,
    type AreaUnlockRequestData,
    type AreaUnlockWorkflowObserver,
    type AreaUnlockWorkflowPhase,
    type AreaUnlockWorkflowPort,
    type AreaUnlockWorkflowState,
} from '../Workflow/AreaUnlock';

type AreaPanPopupSleepPhase = 'idle' | 'cameraPan' | 'cameraPanGuide45Finished' | 'waitingGuide45';

export default class MainTaskBuyArea implements AreaUnlockWorkflowPort, AreaUnlockWorkflowObserver {
    private readonly workflow: AreaUnlockWorkflow;
    private unlockClickWhenReady = false;
    private pendingCameraPan: AreaUnlockPrepareOptions | null = null;
    private buildProgressRestorePending = false;
    private popupSleepPhase: AreaPanPopupSleepPhase = 'idle';

    public constructor(private readonly host: MainTaskGuide) {
        this.workflow = new AreaUnlockWorkflow(this, this);
    }

    public isActive(): boolean {
        return this.workflow.isActive();
    }

    public getTargetArea(): number | null {
        return this.workflow.getTargetArea();
    }

    public canConfirmBuyArea(targetArea?: number): boolean {
        const currentTargetArea = this.workflow.getTargetArea();
        if (currentTargetArea === null) {
            return false;
        }

        if (typeof targetArea === 'number' && currentTargetArea !== targetArea) {
            return false;
        }

        return this.workflow.isWaitingResult();
    }

    public clear(): void {
        this.unlockClickWhenReady = false;
        this.workflow.clear();
        this.endCameraPanPopupSleep();
    }

    public onLoadingClick(): void {
        if (!this.workflow.isActive() || this.workflow.isWaitingResult()) {
            return;
        }

        const targetArea = this.workflow.getTargetArea();
        const mapArea = this.host.node.getComponent(MapArea);
        if (targetArea !== null && mapArea?.showAreaUnlockInsufficientCoinTip(targetArea)) {
            this.unlockClickWhenReady = false;
            return;
        }

        if (this.workflow.isWaitingAreaLock()) {
            this.workflow.onUnlockClick();
            return;
        }

        this.unlockClickWhenReady = true;
    }

    public start(targetArea: number, clickWhenReady = false): boolean {
        this.host.clearGuide();
        this.unlockClickWhenReady = clickWhenReady;
        const started = this.workflow.start(targetArea);
        if (!started) {
            this.unlockClickWhenReady = false;
            this.host.clearGuide();
        }
        return started;
    }

    public onMainRefreshUI(): void {
        this.workflow.onMainRefreshUI();
    }

    public onAreaLockClick(data: AreaUnlockRequestData | null): boolean {
        return this.workflow.onAreaLockRequested(data);
    }

    public onAreaLockBuyFailed(_res: unknown): void {
        this.workflow.onBuyFailed();
    }

    public canStart(targetArea: number): boolean {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const mapArea = this.host.node.getComponent(MapArea);
        const mainTouch = this.host.node.getComponent(MainTouch);
        const areaConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getAreaById(targetArea);
        if (!mapModel || !mapArea || !mainTouch || !areaConfig) {
            return false;
        }

        if (targetArea <= 0 || mapModel.area >= targetArea) {
            return false;
        }

        return !!mapArea.getAreaCenterMapWorldPosition(targetArea);
    }

    public getCurrentArea(): number {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        return mapModel ? mapModel.area : 0;
    }

    public prepare(options: AreaUnlockPrepareOptions): void {
        const buildTouch = this.host.node.getComponent(BuildTouch);
        if (buildTouch?.isTaskBuildProgressActive() || this.buildProgressRestorePending) {
            this.pendingCameraPan = options;
            return;
        }

        this.startCameraPan(options);
    }

    public onBuildProgressRestoreStarted(): void {
        this.buildProgressRestorePending = true;
    }

    public onBuildProgressFinished(): void {
        this.buildProgressRestorePending = false;
        const options = this.pendingCameraPan;
        this.pendingCameraPan = null;
        if (options && this.workflow.isActive()) {
            this.startCameraPan(options);
        }
    }

    public onGuide45Finished(): void {
        if (this.popupSleepPhase === 'cameraPan') {
            this.popupSleepPhase = 'cameraPanGuide45Finished';
            return;
        }

        if (this.popupSleepPhase === 'waitingGuide45') {
            this.endCameraPanPopupSleep();
        }
    }

    private startCameraPan(options: AreaUnlockPrepareOptions): void {
        const mapArea = this.host.node.getComponent(MapArea);
        const mainTouch = this.host.node.getComponent(MainTouch);
        const centerPos = mapArea?.getAreaCenterMapWorldPosition(options.targetArea);
        if (!mapArea || !mainTouch || !centerPos) {
            options.onFailed();
            return;
        }

        const mapWorld = mapArea.getMapWorld();
        if (!mapWorld) {
            options.onFailed();
            return;
        }

        mainTouch.cancelGuideCameraAnimation();
        mapArea.setAreaUnlockCameraPanTouchLocked(true);
        this.beginCameraPanPopupSleep();
        mainTouch.focusGuideLayerPointAnimatedWithCancel({
            layerNode: mapWorld,
            localPoint: centerPos,
            onComplete: () => {
                mapArea.setAreaUnlockCameraPanTouchLocked(false);
                options.onComplete();
                this.onCameraPanFinished();
            },
            onCancel: () => {
                mapArea.setAreaUnlockCameraPanTouchLocked(false);
                options.onFailed();
                this.endCameraPanPopupSleep();
            },
        });
    }

    public cancel(phase: AreaUnlockWorkflowPhase): void {
        if (phase === 'preparing') {
            this.pendingCameraPan = null;
            const mapArea = this.host.node.getComponent(MapArea);
            this.host.node.getComponent(MainTouch)?.cancelGuideCameraAnimation();
            mapArea?.setAreaUnlockCameraPanTouchLocked(false);
            this.endCameraPanPopupSleep();
        }
    }

    private beginCameraPanPopupSleep(): void {
        if (this.popupSleepPhase !== 'idle') {
            return;
        }

        this.popupSleepPhase = 'cameraPan';
        this.host.startAreaUnlockPanPopupSleep();
    }

    private onCameraPanFinished(): void {
        if (this.popupSleepPhase === 'cameraPanGuide45Finished') {
            this.endCameraPanPopupSleep();
            return;
        }

        const guideData = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel | null;
        if (guideData?.isGuideTriggerActive(GuideTriggerAreaUnlockNoticeID)) {
            this.popupSleepPhase = 'waitingGuide45';
            return;
        }

        this.endCameraPanPopupSleep();
    }

    private endCameraPanPopupSleep(): void {
        if (this.popupSleepPhase === 'idle') {
            return;
        }

        this.popupSleepPhase = 'idle';
        this.host.endAreaUnlockPanPopupSleep();
    }

    public requestUnlock(targetArea: number): boolean {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const mapArea = this.host.node.getComponent(MapArea);
        if (!mapModel || !mapArea) {
            return false;
        }

        return mapArea.showAreaUnlockConfirm(mapModel.area, targetArea);
    }

    public onStateChanged(state: AreaUnlockWorkflowState): void {
        switch (state.phase) {
            case 'preparing':
                break;
            case 'waitingAreaLock':
                if (this.unlockClickWhenReady) {
                    this.unlockClickWhenReady = false;
                    this.workflow.onUnlockClick();
                }
                break;
            case 'waitingResult':
                break;
            case 'failed':
                this.host.clearGuide();
                break;
            case 'completed':
                this.host.clearGuide();
                break;
        }
    }
}
