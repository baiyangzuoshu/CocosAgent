import { UIManager } from '../../../FrameWork/manager/UIManager';
import { ServiceName, MainTaskType, ModelName } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import type TaskDataModel from '../../DataModel/TaskDataModel';
import type { TBBuilding } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import type { BuildData } from '../../Config/types';

export interface BuildMapTouch {
    cancelCameraAnimation(): void;
    zoomForBuild(onComplete?: () => void): number;
    zoomForBuildAtGrid(options: { build: TBBuilding; gridX: number; gridY: number; onComplete?: () => void }): number;
    restoreBuildScale(originalScale: number, onComplete?: () => void): void;
}

type BuildProgressPresenterOptions = {
    ownerNode: cc.Node;
    emitUI: (eventName: string, data?: unknown) => void;
    onZoomStateChanged: () => void;
};

type StartBuildProgressOptions = {
    placement: BuildData | null;
    buildId: number;
};
//管理建造时的镜头缩放、界面收放、奖励锚点，以及任务奖励和镜头恢复的先后关系。
export default class BuildProgressPresenter {
    private readonly ownerNode: cc.Node;
    private readonly emitUI: BuildProgressPresenterOptions['emitUI'];
    private readonly onZoomStateChanged: BuildProgressPresenterOptions['onZoomStateChanged'];
    private mapTouch: BuildMapTouch | null = null;
    private buildProgressActive = false;
    private buildProgressFinishing = false;
    private buildZoomActive = false;
    private buildZoomCompleted = true;
    private buildZoomCompletedCallbacks: Array<() => void> = [];
    private buildScaleBeforeProgress: number | null = null;
    private buildProgressGitemid = 0;
    private buildProgressTaskID = 0;
    private buildProgressRewardReadyRequested = false;
    private buildProgressRewardUIRestored = false;
    private buildProgressRewardTargetTopPosition: cc.Vec2 | null = null;
    private buildProgressRewardTargetPending = false;
    private buildProgressRewardTargetPrepared = false;
    private buildProgressTopRestoreCanceler: (() => void) | null = null;
    private readonly buildProgressVisibleNodeNames = ['map', 'control', 'buyBuild', 'uiMask'];
    private readonly buildProgressMoveDuration = 0.5;
    private readonly buildProgressMoveOffsets: { [name: string]: { x: number; y: number } } = {
        top: { x: 0, y: 500 },
        bottom: { x: 0, y: -200 },
        topLeft: { x: -200, y: 0 },
        topRight: { x: 200, y: 0 },
    };
    private buildProgressHiddenNodes: Array<{ node: cc.Node; active: boolean }> = [];
    private buildProgressMovedNodes: Array<{ node: cc.Node; active: boolean; x: number; y: number }> = [];

    constructor(options: BuildProgressPresenterOptions) {
        this.ownerNode = options.ownerNode;
        this.emitUI = options.emitUI;
        this.onZoomStateChanged = options.onZoomStateChanged;
    }

    public setMapTouch(mapTouch: BuildMapTouch): void {
        this.mapTouch = mapTouch;
    }

    public get isZoomActive(): boolean {
        return this.buildZoomActive;
    }

    public get isZoomCompleted(): boolean {
        return this.buildZoomCompleted;
    }

    public startBuildPlacementZoom(options: { build?: TBBuilding; gridX?: number; gridY?: number } = {}): void {
        if (!this.beginBuildPlacementCamera()) {
            return;
        }

        this.runBuildPlacementZoom(options);
    }

    public startBuildProgress(options: StartBuildProgressOptions): void {
        if (this.buildProgressActive) {
            return;
        }

        this.buildProgressFinishing = false;
        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        const currentTask = taskModel?.curLineTask;
        const task = currentTask
            ? ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(currentTask.task_id)
            : null;
        const placement = options.placement;
        const isTaskPosition =
            task &&
            placement &&
            (!task.pos ||
                task.pos.split(';').some(position => {
                    const coordinates = position.split(',');
                    return Number(coordinates[0]) === placement.x && Number(coordinates[1]) === placement.y;
                }));
        this.buildProgressTaskID =
            task?.cate === MainTaskType.BuyBuild &&
            currentTask?.status === 1 &&
            isTaskPosition &&
            (task.Building || []).indexOf(options.buildId) >= 0
                ? task.id
                : 0;
        this.buildProgressRewardTargetTopPosition = this.captureBuildProgressRewardTargetTopPosition();
        this.buildProgressRewardTargetPending = true;
        this.buildProgressRewardTargetPrepared = false;
        this.buildProgressRewardReadyRequested = false;
        this.buildProgressRewardUIRestored = false;
        this.buildProgressTopRestoreCanceler = null;
        const bottomNode = this.ownerNode.getChildByName('bottom');
        const buildInfoNode = bottomNode ? bottomNode.getChildByName('buildInfo') : null;
        if (buildInfoNode) {
            this.buildProgressHiddenNodes.push({ node: buildInfoNode, active: buildInfoNode.active });
            buildInfoNode.active = false;
        }

        if (!this.buildZoomActive) {
            this.startBuildPlacementZoom();
        }
        this.buildProgressActive = true;
        this.prepareUIForBuildProgress();
        if (this.isTaskBuildProgressActive()) {
            const { TOUCH_START, TOUCH_MOVE, TOUCH_END, TOUCH_CANCEL, MOUSE_WHEEL } = cc.Node.EventType;
            for (const type of [TOUCH_START, TOUCH_MOVE, TOUCH_END, TOUCH_CANCEL, MOUSE_WHEEL]) {
                this.ownerNode.on(type, this.blockTaskBuildInput, this, true);
            }
        }
        UIManager.Instance.startPopSleep();
        this.emitUI(UIEventName.Map_BuildProgressStarted);
    }

    private blockTaskBuildInput(event: cc.Event): void {
        // Creator 2.4 的祖先捕获和目标监听分别检查这两个传播标记。
        event.stopPropagation();
        event.stopPropagationImmediate();
    }

    public runAfterBuildZoomCompleted(callback: () => void, waitForNextZoom = false): void {
        if (!this.buildZoomActive) {
            if (waitForNextZoom) {
                this.buildZoomCompletedCallbacks.push(callback);
            } else {
                callback();
            }
            return;
        }

        if (this.buildZoomCompleted) {
            callback();
            return;
        }

        this.buildZoomCompletedCallbacks.push(callback);
    }

    public onMapAddBuilding(data: BuildData | null): void {
        if (this.buildProgressActive && data) {
            this.buildProgressGitemid = data.gitemid;
        }
    }

    public onBuildCreateFxFinished(data: { gitemid: number } | null): void {
        if (!data || this.buildProgressGitemid <= 0 || data.gitemid !== this.buildProgressGitemid) {
            return;
        }

        if (this.buildProgressTaskID > 0) {
            const gitemid = data.gitemid;
            this.emitUI(UIEventName.Map_BuildProgressRestoreRequested, {
                taskID: this.buildProgressTaskID,
                onRewardReady: () => {
                    if (cc.isValid(this.ownerNode) && this.buildProgressGitemid === gitemid) {
                        this.prepareBuildProgressRewardPresentation();
                    }
                },
                onRestore: () => {
                    if (cc.isValid(this.ownerNode) && this.buildProgressGitemid === gitemid) {
                        this.finishBuildProgress(true);
                    }
                },
            });
            return;
        }

        this.finishBuildProgress();
    }

    public prepareBuildProgressRewardTarget(): void {
        if (this.isWaitingForTaskBuildRestore() && !this.buildProgressRewardReadyRequested) {
            return;
        }
        if (!this.buildProgressRewardTargetPending || !this.buildProgressRewardTargetTopPosition) {
            return;
        }

        this.buildProgressRewardTargetPending = false;
        this.buildProgressRewardTargetPrepared = true;
        if (this.buildProgressTopRestoreCanceler) {
            this.buildProgressTopRestoreCanceler();
            this.buildProgressTopRestoreCanceler = null;
        }

        const topNode = this.ownerNode.getChildByName('top');
        if (topNode) {
            topNode.setPosition(this.buildProgressRewardTargetTopPosition);
        }
    }

    public isWaitingForTaskBuildRestore(): boolean {
        return (
            this.buildProgressTaskID > 0 &&
            this.buildProgressActive &&
            !this.buildProgressFinishing &&
            !this.buildProgressRewardUIRestored
        );
    }

    public isTaskBuildProgressActive(): boolean {
        return this.buildProgressTaskID > 0 && this.buildProgressActive;
    }

    public prepareBuildProgressRewardPresentation(): void {
        if (
            !this.isTaskBuildProgressActive() ||
            this.buildProgressRewardReadyRequested ||
            this.buildProgressFinishing
        ) {
            return;
        }

        this.buildProgressRewardReadyRequested = true;
        this.prepareBuildProgressRewardTarget();
        this.restoreUIAfterBuildProgress(true, () => {
            if (!cc.isValid(this.ownerNode) || !this.buildProgressActive || this.buildProgressFinishing) {
                return;
            }

            this.buildProgressRewardUIRestored = true;
            this.emitUI(UIEventName.Map_BuildProgressRewardReady);
        });
    }

    public onBuyBuildingFailed(): void {
        this.buildProgressRewardTargetTopPosition = null;
        this.buildProgressRewardTargetPending = false;
        this.buildProgressRewardTargetPrepared = false;
        this.buildProgressTopRestoreCanceler = null;
        this.finishBuildProgress(false);
    }

    public onBuildTaskRewardFailed(): void {
        this.buildProgressTaskID = 0;
    }

    public finishBuildProgress(animateUI = true): void {
        if (!this.buildProgressActive || this.buildProgressFinishing) {
            return;
        }

        this.buildProgressFinishing = true;
        const rewardUIRestored = this.buildProgressRewardUIRestored;
        if (!rewardUIRestored) {
            this.prepareBuildProgressRewardTarget();
        }
        this.emitUI(UIEventName.Map_BuildProgressRestoreStarted);
        this.completeBuildZoom();
        const originalScale = this.buildScaleBeforeProgress;
        const finish = (): void => {
            if (!cc.isValid(this.ownerNode) || !this.buildProgressActive) {
                return;
            }

            this.buildScaleBeforeProgress = null;
            this.buildZoomActive = false;
            this.buildZoomCompleted = true;
            this.buildProgressGitemid = 0;
            this.buildProgressRewardReadyRequested = false;
            this.buildProgressRewardUIRestored = false;
            this.onZoomStateChanged();
            const complete = (): void => {
                if (!this.buildProgressActive) return;
                this.hideBuildInfoAfterBuildProgress();
                this.releaseBuildProgress();
                this.emitUI(UIEventName.Map_BuildProgressFinished);
            };
            if (rewardUIRestored) {
                complete();
            } else {
                this.restoreUIAfterBuildProgress(animateUI, complete);
            }
        };

        if (this.mapTouch && originalScale !== null && animateUI) {
            this.mapTouch.restoreBuildScale(originalScale, finish);
            return;
        }

        if (this.mapTouch && originalScale !== null) {
            this.mapTouch.restoreBuildScale(originalScale);
        }
        finish();
    }

    public finishBuildPlacementZoom(): void {
        if (!this.buildZoomActive || this.buildProgressActive) {
            return;
        }

        if (this.mapTouch) {
            this.mapTouch.cancelCameraAnimation();
        }
        this.completeBuildZoom();
        if (this.mapTouch && this.buildScaleBeforeProgress !== null) {
            this.mapTouch.restoreBuildScale(this.buildScaleBeforeProgress);
        }
        this.buildScaleBeforeProgress = null;
        this.buildZoomActive = false;
        this.buildZoomCompleted = true;
        this.buildZoomCompletedCallbacks.length = 0;
        this.onZoomStateChanged();
    }

    public dispose(): void {
        this.buildZoomCompletedCallbacks.length = 0;
        if (!this.buildProgressActive) {
            this.buildZoomActive = false;
            this.buildZoomCompleted = true;
            this.buildScaleBeforeProgress = null;
        }
        this.finishBuildProgress(false);
        this.releaseBuildProgress();
    }

    private releaseBuildProgress(): void {
        if (!this.buildProgressActive) return;
        this.buildProgressActive = false;
        this.buildProgressFinishing = false;
        this.buildProgressTaskID = 0;
        this.ownerNode.targetOff(this);
        UIManager.Instance?.endPopSleep();
    }

    private beginBuildPlacementCamera(): boolean {
        if (this.buildZoomActive) {
            return false;
        }

        this.buildZoomActive = true;
        this.buildZoomCompleted = false;
        this.onZoomStateChanged();
        return true;
    }

    private runBuildPlacementZoom(options: { build?: TBBuilding; gridX?: number; gridY?: number }): void {
        if (this.mapTouch) {
            const onComplete = (): void => this.completeBuildZoom();
            if (options.build && typeof options.gridX === 'number' && typeof options.gridY === 'number') {
                this.buildScaleBeforeProgress = this.mapTouch.zoomForBuildAtGrid({
                    build: options.build,
                    gridX: options.gridX,
                    gridY: options.gridY,
                    onComplete,
                });
            } else {
                this.buildScaleBeforeProgress = this.mapTouch.zoomForBuild(onComplete);
            }
        } else {
            this.completeBuildZoom();
        }
    }

    private completeBuildZoom(): void {
        if (this.buildZoomCompleted) {
            return;
        }

        this.buildZoomCompleted = true;
        this.onZoomStateChanged();
        const callbacks = this.buildZoomCompletedCallbacks.splice(0);
        for (const callback of callbacks) {
            callback();
        }
    }

    private prepareUIForBuildProgress(): void {
        if (this.buildProgressMovedNodes.length > 0) {
            return;
        }

        for (const node of this.ownerNode.children) {
            if (this.buildProgressVisibleNodeNames.indexOf(node.name) >= 0) {
                continue;
            }

            cc.Tween.stopAllByTarget(node);
            const offset = this.buildProgressMoveOffsets[node.name];
            if (offset) {
                const originalPosition = { node, active: node.active, x: node.x, y: node.y };
                this.buildProgressMovedNodes.push(originalPosition);
                if (node.active) {
                    cc.tween(node)
                        .to(
                            this.buildProgressMoveDuration,
                            { x: originalPosition.x + offset.x, y: originalPosition.y + offset.y },
                            { easing: 'sineIn' },
                        )
                        .start();
                }
                continue;
            }

            this.buildProgressHiddenNodes.push({ node, active: node.active });
            node.active = false;
        }
    }

    private restoreUIAfterBuildProgress(animate = true, onComplete?: () => void): void {
        this.buildProgressTopRestoreCanceler = null;
        const hiddenNodes = this.buildProgressHiddenNodes.splice(0);
        for (const item of hiddenNodes) {
            if (cc.isValid(item.node)) {
                item.node.active = item.active;
            }
        }

        const movedNodes = this.buildProgressMovedNodes.splice(0);
        let pendingAnimations = 0;
        const completeAnimation = (): void => {
            pendingAnimations--;
            if (pendingAnimations === 0) {
                onComplete?.();
            }
        };
        for (const item of movedNodes) {
            if (!cc.isValid(item.node)) {
                continue;
            }

            cc.Tween.stopAllByTarget(item.node);
            if (item.node.name === 'top' && this.buildProgressRewardTargetPrepared) {
                item.node.setPosition(this.buildProgressRewardTargetTopPosition || cc.v2(item.x, item.y));
                item.node.active = item.active;
                continue;
            }
            if (!item.active || !animate) {
                item.node.setPosition(item.x, item.y);
                item.node.active = item.active;
                continue;
            }

            pendingAnimations++;
            item.node.active = true;
            let completed = false;
            let cancelNode: (() => void) | null = null;
            const completeNode = (): void => {
                if (completed) {
                    return;
                }

                completed = true;
                if (this.buildProgressTopRestoreCanceler === cancelNode) {
                    this.buildProgressTopRestoreCanceler = null;
                }
                completeAnimation();
            };
            if (item.node.name === 'top') {
                cancelNode = (): void => {
                    if (completed) {
                        return;
                    }

                    cc.Tween.stopAllByTarget(item.node);
                    item.node.setPosition(this.buildProgressRewardTargetTopPosition || cc.v2(item.x, item.y));
                    completeNode();
                };
                this.buildProgressTopRestoreCanceler = cancelNode;
            }
            cc.tween(item.node)
                .to(this.buildProgressMoveDuration, { x: item.x, y: item.y }, { easing: 'sineOut' })
                .call(completeNode)
                .start();
        }

        if (pendingAnimations === 0) {
            onComplete?.();
        }
    }

    private hideBuildInfoAfterBuildProgress(): void {
        const bottomNode = this.ownerNode.getChildByName('bottom');
        const buildInfoNode = bottomNode ? bottomNode.getChildByName('buildInfo') : null;
        if (buildInfoNode) {
            buildInfoNode.active = false;
        }
    }

    private captureBuildProgressRewardTargetTopPosition(): cc.Vec2 | null {
        const topNode = this.ownerNode.getChildByName('top');
        return topNode ? topNode.getPosition() : null;
    }
}
