import type { TBLineTask, TBBuilding } from '../Config/JsonTypes';
import { ServiceName, MainTaskType, ModelName, TaskMain } from '../Config/Constant';
import type MapDataModel from '../DataModel/MapDataModel';
import type MainTaskGuide from '../Main/MainTaskGuide';
import MainTouch from '../Main/MainTouch';
import SelectBuild from '../Main/SelectBuild';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { BuildData, LinkTaskData } from '../Config/types';

type BuyBuildPhase = 'selectBuild' | 'placeBuild' | 'waitResult';

interface BuyBuildGuideState {
    task: TBLineTask;
    buildIds: number[];
    positions: cc.Vec2[];
    step: number;
    build: TBBuilding;
    gridX: number;
    gridY: number;
    phase: BuyBuildPhase;
}

type StartStepOptions = {
    task: TBLineTask;
    buildIds: number[];
    positions: cc.Vec2[];
    step: number;
    fixedPlacement?: boolean;
};

export default class MainTaskBuyBuild {
    private state: BuyBuildGuideState | null = null;
    private pendingCreateFxGitemid = 0;
    private pendingCreateFxShowMainTaskCompleted = false;

    public constructor(private readonly host: MainTaskGuide) {}

    public isActive(): boolean {
        return !!this.state;
    }

    public isStrongGuide(): boolean {
        return !!this.state;
    }

    public onStrongGuideTouch(location: cc.Vec2): boolean {
        if (!this.state) {
            return false;
        }

        if (this.tryExitGuideByTouch(location)) {
            return true;
        }

        if (!this.isTouchOnFingerTarget(location)) {
            return false;
        }

        this.onFingerClick();
        return true;
    }

    public onBuyBuildingFailed(): void {
        if (!this.state || this.state.phase !== 'waitResult') {
            return;
        }

        this.host.clearGuide();
    }

    public clear(): void {
        const hadState = !!this.state;
        this.clearPendingCreateFx();
        this.state = null;
        const selectBuild = this.host.node.getComponent(SelectBuild);
        if (selectBuild) {
            selectBuild.clearGuideSelect();
        }
        const mainTouch = this.host.node.getComponent(MainTouch);
        if (mainTouch) {
            mainTouch.cancelGuideCameraAnimation();
            mainTouch.cancelGuidePlacement();
        }
        if (hadState) {
            this.host.setBuildInfoCloseVisible(true);
        }
    }

    public start(task: TBLineTask): boolean {
        const buildIds = (task.Building || []).filter(id => id > 0);

        if (buildIds.length <= 0) {
            this.host.clearGuide();
            return false;
        }

        const positions = this.host.parseGuidePosList(task.pos);
        this.host.clearGuide();
        return this.startStep({ task, buildIds, positions, step: 0 });
    }

    public startFixedBuild(task: TBLineTask): boolean {
        const buildIds = (task.Building || []).filter(id => id > 0);

        if (buildIds.length <= 0) {
            this.host.clearGuide();
            return false;
        }

        const positions = this.host.parseGuidePosList(task.pos);
        this.host.clearGuide();
        return this.startStep({ task, buildIds, positions, step: 0, fixedPlacement: true });
    }

    public onFingerClick(): boolean {
        if (!this.state) {
            return false;
        }

        if (this.state.phase === 'selectBuild') {
            return this.enterPlacePhase(true);
        }

        if (this.state.phase !== 'placeBuild') {
            return true;
        }

        const mainTouch = this.host.node.getComponent(MainTouch);
        if (!mainTouch) {
            return false;
        }

        const confirmed = mainTouch.confirmGuidePlacementAtGrid(this.state.gridX, this.state.gridY);
        if (confirmed) {
            this.state.phase = 'waitResult';
            this.host.hideFinger();
        }
        return confirmed;
    }

    private startStep(data: StartStepOptions): boolean {
        const { task, buildIds, positions, step, fixedPlacement = false } = data;
        const buildId = buildIds[Math.min(step, buildIds.length - 1)];
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildId) as TBBuilding | null;
        if (!build) {
            console.error('[MainTaskGuide] missing build config', { buildId });
            this.host.clearGuide();
            return false;
        }

        const availablePositions = this.filterOccupiedPositions(positions);
        const targetGrid = this.resolveGuideGrid(build, availablePositions);
        if (!targetGrid) {
            console.error('[MainTaskGuide] unable to resolve guide grid', {
                buildId,
                taskId: task.id,
                step,
                positions,
                availablePositions,
            });
            this.host.clearGuide();
            return false;
        }

        const selectBuild = this.host.node.getComponent(SelectBuild);
        const mainTouch = this.host.node.getComponent(MainTouch);
        if (!mainTouch || (!fixedPlacement && !selectBuild)) {
            console.error('[MainTaskGuide] missing main components', {
                hasSelectBuild: !!selectBuild,
                hasMainTouch: !!mainTouch,
            });
            this.host.clearGuide();
            return false;
        }

        this.host.showBuildPanel({ hideBuildInfo: fixedPlacement });
        this.host.setBuildInfoCloseVisible(false);
        if (!fixedPlacement && selectBuild) {
            selectBuild.startGuideSelect(build.id, buildIds);
            mainTouch.prepareGuidePlacementTarget({
                buildId: build.id,
                gridX: targetGrid.x,
                gridY: targetGrid.y,
                cancelable: true,
            });
        }
        const state: BuyBuildGuideState = {
            task,
            buildIds,
            positions: availablePositions,
            step,
            build,
            gridX: targetGrid.x,
            gridY: targetGrid.y,
            phase: fixedPlacement ? 'placeBuild' : 'selectBuild',
        };
        this.state = state;
        this.host.hideFinger();
        mainTouch.focusGuideBuildAnimated({
            build,
            gridX: targetGrid.x,
            gridY: targetGrid.y,
            onComplete: () => {
                if (this.state !== state || state.phase !== (fixedPlacement ? 'placeBuild' : 'selectBuild')) {
                    return;
                }

                if (fixedPlacement) {
                    mainTouch.runAfterBuildZoomCompleted(() => {
                        if (this.state !== state || state.phase !== 'placeBuild') {
                            return;
                        }

                        this.host.resetFingerAnimation();
                        this.host.showFinger();
                        this.host.updateFingerPosition();
                    }, true);
                    mainTouch.startGuidePlacement({
                        build,
                        gridX: targetGrid.x,
                        gridY: targetGrid.y,
                        cancelable: true,
                    });
                    return;
                }

                this.host.resetFingerAnimation();
                this.host.showFinger();
                this.host.updateFingerPosition();
            },
        });

        return true;
    }

    public onMapAddBuilding(data: BuildData | null): void {
        if (!data) {
            return;
        }

        if (!this.state) {
            return;
        }

        if (data.id === this.state.build.id && data.x === this.state.gridX && data.y === this.state.gridY) {
            this.host.showMainTaskCompletionMask();
            this.waitForBuildCreateFx(data.gitemid);
        }
    }

    public onBuildCreateFxFinished(data: { gitemid: number } | null): void {
        if (!data || !this.state || this.pendingCreateFxGitemid <= 0 || data.gitemid !== this.pendingCreateFxGitemid) {
            return;
        }
    }

    public onMainTaskCompleted(taskData?: LinkTaskData): boolean {
        const shouldDelay = this.shouldDelayMainTaskCompleted(taskData);
        if (!shouldDelay) {
            return false;
        }

        this.pendingCreateFxShowMainTaskCompleted = true;
        if (this.pendingCreateFxGitemid <= 0) {
            this.completeGuideAfterCreateFx();
        }
        return true;
    }

    public onMapSelectBuild(build: TBBuilding | null): boolean {
        if (!build || !this.state || this.state.phase !== 'selectBuild') {
            return false;
        }

        if (build.id !== this.state.build.id) {
            return false;
        }

        return this.enterPlacePhase(false);
    }

    private enterPlacePhase(emitSelectEvent: boolean): boolean {
        const state = this.state;
        if (!state || state.phase !== 'selectBuild') {
            return false;
        }

        const mainTouch = this.host.node.getComponent(MainTouch);
        const selectBuild = this.host.node.getComponent(SelectBuild);
        if (!mainTouch || !selectBuild) {
            return false;
        }
        const build = state.build;
        const gridX = state.gridX;
        const gridY = state.gridY;
        state.phase = 'placeBuild';
        this.host.hideFinger();
        mainTouch.runAfterBuildZoomCompleted(() => {
            if (this.state !== state || state.phase !== 'placeBuild') {
                return;
            }

            this.host.resetFingerAnimation();
            this.host.showFinger();
            this.host.updateFingerPosition();
        }, true);
        if (emitSelectEvent) {
            selectBuild.clearGuideSelect(true);
            selectBuild.selectBuildById(build.id, false);
            mainTouch.startGuidePlacement({ build, gridX, gridY, cancelable: true });
        } else {
            mainTouch.prepareGuidePlacementTarget({ buildId: build.id, gridX, gridY, cancelable: true });
        }

        return true;
    }

    public getFingerWorldPosition(): cc.Vec2 | null {
        if (!this.state) {
            return null;
        }

        if (this.state.phase === 'selectBuild') {
            return this.host.getGuideSelectWorldPosition(this.state.build.id);
        }

        if (this.state.phase === 'placeBuild') {
            return this.host.getGuideBuyBuildConfirmWorldPosition(this.state.build, this.state.gridX, this.state.gridY);
        }

        return null;
    }

    private getStrongGuideTargetWorldRect(): cc.Rect | null {
        if (!this.state) {
            return null;
        }

        if (this.state.phase === 'selectBuild') {
            const selectBuild = this.host.node.getComponent(SelectBuild);
            const slotNode = selectBuild ? selectBuild.getBuildSlotNodeById(this.state.build.id) : null;
            return this.expandWorldRect(slotNode ? slotNode.getBoundingBoxToWorld() : null, 12);
        }

        if (this.state.phase === 'placeBuild') {
            const mainTouch = this.host.node.getComponent(MainTouch);
            const confirmRect = mainTouch ? mainTouch.getBuyBuildConfirmWorldRect() : null;
            if (confirmRect) {
                return this.scaleWorldRect(confirmRect, 2);
            }

            const fallbackPosition = this.host.getGuideBuyBuildConfirmWorldPosition(
                this.state.build,
                this.state.gridX,
                this.state.gridY,
            );
            return fallbackPosition ? cc.rect(fallbackPosition.x - 80, fallbackPosition.y - 80, 160, 160) : null;
        }

        return null;
    }

    private isTouchOnFingerTarget(location: cc.Vec2): boolean {
        const rect = this.getStrongGuideTargetWorldRect();
        return !!rect && rect.contains(location);
    }

    private tryExitGuideByTouch(location: cc.Vec2): boolean {
        const backRect = this.getHostNodeWorldRect('top/buildInfo/backBtn', 12);
        if (backRect && backRect.contains(location)) {
            this.host.backToMain();
            return true;
        }

        return false;
    }

    private getHostNodeWorldRect(path: string, padding = 0): cc.Rect | null {
        let current: cc.Node | null = this.host.node;
        for (const name of path.split('/')) {
            current = current ? current.getChildByName(name) : null;
            if (!current) {
                return null;
            }
        }

        if (!current.activeInHierarchy) {
            return null;
        }

        return this.expandWorldRect(current.getBoundingBoxToWorld(), padding);
    }

    private expandWorldRect(rect: cc.Rect | null, padding: number): cc.Rect | null {
        if (!rect) {
            return null;
        }

        return cc.rect(rect.x - padding, rect.y - padding, rect.width + padding * 2, rect.height + padding * 2);
    }

    private scaleWorldRect(rect: cc.Rect | null, scale: number): cc.Rect | null {
        if (!rect) {
            return null;
        }

        const width = rect.width * scale;
        const height = rect.height * scale;
        const centerX = rect.x + rect.width * 0.5;
        const centerY = rect.y + rect.height * 0.5;
        return cc.rect(centerX - width * 0.5, centerY - height * 0.5, width, height);
    }

    private resolveGuideGrid(build: TBBuilding, positions: cc.Vec2[]): cc.Vec2 | null {
        if (positions.length > 0) {
            for (const pos of positions) {
                const ret = this.host.isValidGuideGrid(build, pos.x, pos.y);
                if (ret) {
                    return pos;
                }
            }

            console.error('[MainTaskGuide] configured guide positions are occupied or invalid', {
                buildId: build.id,
            });
            return null;
        }

        return this.host.findFirstAvailableGrid(build);
    }

    private filterOccupiedPositions(positions: cc.Vec2[]): cc.Vec2[] {
        if (positions.length <= 0) {
            return positions;
        }

        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (!mapModel || !mapModel.builds) {
            return positions;
        }

        const occupiedGrids: { [key: string]: boolean } = {};
        for (const buildData of mapModel.builds) {
            const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(
                buildData.id,
            ) as TBBuilding | null;
            const lotx = build && build.lotx ? build.lotx : 1;
            const loty = build && build.loty ? build.loty : 1;
            for (let y = 0; y < loty; y++) {
                for (let x = 0; x < lotx; x++) {
                    occupiedGrids[this.getGridKey(buildData.x + x, buildData.y + y)] = true;
                }
            }
        }

        return positions.filter(pos => {
            return !occupiedGrids[this.getGridKey(pos.x, pos.y)];
        });
    }

    private getGridKey(x: number, y: number): string {
        return `${x}_${y}`;
    }

    private completeGuide(): void {
        this.clearPendingCreateFx();
        this.host.clearGuide();
        this.host.refreshMainTaskInfo();
    }

    private waitForBuildCreateFx(gitemid: number): void {
        if (gitemid <= 0) {
            this.completeGuideAfterCreateFx();
            return;
        }

        this.clearPendingCreateFx();
        this.pendingCreateFxGitemid = gitemid;
        this.host.enqueueMainTaskEvent({
            type: 'buy',
            match: (data?: unknown) => {
                const fxData = data as { gitemid?: number } | null;
                return !!fxData && fxData.gitemid === gitemid;
            },
            onAnimationDone: () => {
                this.pendingCreateFxGitemid = 0;
                this.completeGuideAfterCreateFx();
            },
            timeout: TaskMain.AnimationTimeout,
        });
    }

    private completeGuideAfterCreateFx(): void {
        if (this.pendingCreateFxShowMainTaskCompleted) {
            this.pendingCreateFxShowMainTaskCompleted = false;
            this.clearPendingCreateFx();
            this.host.showMainTaskCompleted();
            return;
        }

        this.completeGuide();
    }

    private clearPendingCreateFx(): void {
        this.pendingCreateFxGitemid = 0;
        this.pendingCreateFxShowMainTaskCompleted = false;
    }

    private shouldDelayMainTaskCompleted(taskData?: LinkTaskData): boolean {
        if (!this.state || !taskData || taskData.task_id !== this.state.task.id) {
            return false;
        }

        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(taskData.task_id);
        return !!task && task.cate === MainTaskType.BuyBuild;
    }
}
