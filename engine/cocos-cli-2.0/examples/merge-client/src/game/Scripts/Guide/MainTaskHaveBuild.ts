import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIName } from '../Config/UIName';
import type { TBLineTask, TBBuilding } from '../Config/JsonTypes';
import type MainTaskGuide from '../Main/MainTaskGuide';
import MainTouch from '../Main/MainTouch';
import MapBuild from '../Main/MapBuild';
import SelectBuild from '../Main/SelectBuild';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { ServiceName } from '../Config/Constant';
import type { IJsonService } from '../Service/JsonService';
import type { IMapService } from '../Service/MapService';
import UIBuildUpgradeUICtrl from '../UI/Main/UIBuildUpgradeUICtrl';
import type { HaveBuildTarget, HaveBuildWorkflowState } from '../Workflow/HaveBuild';
import HaveBuildWorkflow from '../Workflow/HaveBuild';
import type { BuildData } from '../Config/types';

export default class MainTaskHaveBuild {
    private readonly workflow = new HaveBuildWorkflow();

    private get state(): Readonly<HaveBuildWorkflowState> | null {
        return this.workflow.getState();
    }

    public constructor(private readonly host: MainTaskGuide) {}

    public isActive(): boolean {
        return !!this.state;
    }

    public clear(): void {
        const hadState = !!this.state;
        if (this.state && this.state.gitemid > 0) {
            const buildNode = MapBuild.findNodeByUid(
                ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer,
                this.state.gitemid,
            );
            const mapBuild = buildNode ? buildNode.getComponent(MapBuild) : null;
            if (mapBuild) {
                mapBuild.setSelected(false);
            }
        }
        this.host.hideBuildControl();
        const selectBuild = this.host.node.getComponent(SelectBuild);
        if (selectBuild) {
            selectBuild.clearGuideSelect();
        }
        const mainTouch = this.host.node.getComponent(MainTouch);
        if (mainTouch) {
            mainTouch.cancelGuidePlacement();
        }
        this.workflow.clear();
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

        const buildId = buildIds[0];
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildId) as TBBuilding | null;
        const requiredLevel = task.value || 1;
        const positions = this.host.parseGuidePosList(task.pos);

        if (!build) {
            this.host.clearGuide();
            return false;
        }

        const target = this.findNonQualifyingPosition(build, requiredLevel, positions);
        if (!target) {
            this.host.clearGuide();
            return false;
        }

        this.host.clearGuide();

        const { gridX, gridY, needsBuild } = target;

        if (needsBuild) {
            const selectBuild = this.host.node.getComponent(SelectBuild);
            const mainTouch = this.host.node.getComponent(MainTouch);
            if (!selectBuild || !mainTouch) {
                this.host.clearGuide();
                return false;
            }

            this.host.showBuildPanel();
            this.host.setBuildInfoCloseVisible(false);
            selectBuild.startGuideSelect(build.id, buildIds);
            mainTouch.prepareGuidePlacementTarget({ buildId: build.id, gridX, gridY, cancelable: true });
            mainTouch.focusGuideBuild(build, gridX, gridY);

            this.workflow.start({
                task,
                buildId,
                build,
                requiredLevel,
                gridX,
                gridY,
                gitemid: 0,
                startLevel: 0,
                phase: 'selectBuild',
                upgradeViewInited: false,
            });
        } else {
            const existingBuild = this.getBuildDataAtGrid(gridX, gridY);
            if (!existingBuild) {
                this.host.clearGuide();
                return false;
            }

            const mainTouch = this.host.node.getComponent(MainTouch);
            if (!mainTouch) {
                this.host.clearGuide();
                return false;
            }

            mainTouch.focusGuideBuild(build, gridX, gridY);

            this.workflow.start({
                task,
                buildId,
                build,
                requiredLevel,
                gridX,
                gridY,
                gitemid: existingBuild.gitemid,
                startLevel: existingBuild.level,
                phase: 'upgradeSelectBuild',
                upgradeViewInited: false,
            });
        }

        this.host.showFinger();
        this.host.updateFingerPosition();

        return true;
    }

    public onGuideClick(): boolean {
        if (!this.state) {
            return false;
        }

        if (this.state.phase === 'selectBuild') {
            return this.enterBuildPlacePhase(true);
        }

        if (this.state.phase === 'placeBuild') {
            const mainTouch = this.host.node.getComponent(MainTouch);
            if (!mainTouch) {
                return false;
            }
            const opened = mainTouch.confirmGuidePlacementAtGrid(this.state.gridX, this.state.gridY);
            if (opened) {
                this.workflow.transition('placeBuild', 'waitBuildResult');
                this.host.hideFinger();
            }
            return opened;
        }

        if (this.state.phase === 'upgradeSelectBuild') {
            return this.guideSelectUpgradeBuild();
        }

        if (this.state.phase === 'upgradeClickUp') {
            return this.guideClickUpgradeUp();
        }

        if (this.state.phase === 'upgradeConfirmUse') {
            return this.guideConfirmUpgrade();
        }

        return true;
    }

    public onMapAddBuilding(data: BuildData | null): void {
        if (!data || !this.state) {
            return;
        }

        if (
            data.id === this.state.buildId &&
            data.x === this.state.gridX &&
            data.y === this.state.gridY &&
            (this.state.phase === 'placeBuild' ||
                this.state.phase === 'selectBuild' ||
                this.state.phase === 'waitBuildResult')
        ) {
            this.workflow.update({ gitemid: data.gitemid, startLevel: data.level });
            this.transitionToUpgrade();
        }
    }

    public onMapSelectBuild(build: TBBuilding | null): boolean {
        if (!build || !this.state || this.state.phase !== 'selectBuild') {
            return false;
        }

        if (build.id !== this.state.buildId) {
            return false;
        }

        return this.enterBuildPlacePhase(false);
    }

    public onMapSelectPlacedBuild(data: { gitemid: number } | null): boolean {
        if (!data || !this.state || this.state.phase !== 'upgradeSelectBuild') {
            return false;
        }

        if (data.gitemid !== this.state.gitemid) {
            return false;
        }

        this.workflow.transition('upgradeSelectBuild', 'upgradeClickUp');
        this.host.resetFingerAnimation();
        this.host.updateFingerPosition();

        return true;
    }

    public onBuildClickUpgrade(data: { gitemid: number } | null): boolean {
        if (!data || !this.state || this.state.phase !== 'upgradeClickUp') {
            return false;
        }

        if (data.gitemid !== this.state.gitemid) {
            return false;
        }

        if (!this.workflow.transition(['upgradeClickUp', 'upgradeConfirmUse'], 'upgradeConfirmUse')) {
            return false;
        }
        this.workflow.update({ upgradeViewInited: false });
        this.tryInitUpgradeViewData();
        this.host.resetFingerAnimation();
        this.host.showFinger();
        this.host.updateFingerPosition();
        return true;
    }

    public onMapUpdateBuild(data: BuildData | null): void {
        if (!data || !this.state) {
            return;
        }

        if (data.gitemid === this.state.gitemid && data.level > this.state.startLevel) {
            const task = this.state.task;
            const build = this.state.build;
            const requiredLevel = this.state.requiredLevel;
            const positions = this.host.parseGuidePosList(task.pos);

            this.workflow.clear();

            const nextTarget = this.findNonQualifyingPosition(build, requiredLevel, positions);
            if (!nextTarget) {
                this.completeGuide();
                return;
            }

            this.start(task);
        }
    }

    public getFingerWorldPosition(): cc.Vec2 | null {
        if (!this.state) {
            return null;
        }

        if (this.state.phase === 'selectBuild') {
            return this.host.getGuideSelectWorldPosition(this.state.buildId);
        }

        if (this.state.phase === 'placeBuild') {
            return this.host.getGuideBuyBuildConfirmWorldPosition(this.state.build, this.state.gridX, this.state.gridY);
        }

        if (this.state.phase === 'waitBuildResult') {
            return null;
        }

        if (this.state.phase === 'upgradeSelectBuild') {
            return this.host.getGuideWorldPosition(this.state.build, this.state.gridX, this.state.gridY);
        }

        if (this.state.phase === 'upgradeClickUp') {
            return this.host.getGuideBuildUpButtonWorldPosition(this.state.gitemid);
        }

        return this.host.getGuidePopupButtonWorldPosition(UIName.UIBuildUpgrade, 'bg/useBtn');
    }

    private findNonQualifyingPosition(
        build: TBBuilding,
        requiredLevel: number,
        positions: cc.Vec2[],
    ): HaveBuildTarget | null {
        return this.workflow.findTarget({
            buildId: build.id,
            requiredLevel,
            positions,
            isUnlocked: (gridX, gridY) => this.host.isGridInUnlockedArea(gridX, gridY),
            findBuildAtGrid: (gridX, gridY) => this.getBuildDataAtGrid(gridX, gridY),
            isValidGrid: (gridX, gridY) => this.host.isValidGuideGrid(build, gridX, gridY),
        });
    }

    private getBuildDataAtGrid(gridX: number, gridY: number): BuildData | null {
        return ServiceLocator.get<IMapService>(ServiceName.Map).findBuildDataAtGrid(gridX, gridY);
    }

    private completeGuide(): void {
        this.host.clearGuide();
        this.host.refreshMainTaskInfo();
    }

    private enterBuildPlacePhase(emitSelectEvent: boolean): boolean {
        if (!this.state || this.state.phase !== 'selectBuild') {
            return false;
        }

        const mainTouch = this.host.node.getComponent(MainTouch);
        const selectBuild = this.host.node.getComponent(SelectBuild);
        if (!mainTouch || !selectBuild) {
            return false;
        }

        const state = this.state;
        const build = state.build;
        mainTouch.focusGuideBuild(build, state.gridX, state.gridY);
        if (!this.workflow.transition('selectBuild', 'placeBuild')) {
            return false;
        }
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
            mainTouch.prepareGuidePlacementTarget({
                buildId: build.id,
                gridX: state.gridX,
                gridY: state.gridY,
                cancelable: true,
            });
            selectBuild.selectBuildById(build.id, true);
        } else {
            mainTouch.prepareGuidePlacementTarget({
                buildId: build.id,
                gridX: state.gridX,
                gridY: state.gridY,
                cancelable: true,
            });
        }

        return true;
    }

    private transitionToUpgrade(): void {
        if (!this.state) {
            return;
        }

        if (this.state.requiredLevel <= this.state.startLevel) {
            const positions = this.host.parseGuidePosList(this.state.task.pos);
            const nextTarget = this.findNonQualifyingPosition(this.state.build, this.state.requiredLevel, positions);
            if (!nextTarget) {
                this.completeGuide();
                return;
            }
            this.start(this.state.task);
            return;
        }

        const mainTouch = this.host.node.getComponent(MainTouch);
        if (!mainTouch) {
            this.host.clearGuide();
            return;
        }

        mainTouch.focusGuideBuild(this.state.build, this.state.gridX, this.state.gridY);
        if (!this.workflow.transition(['placeBuild', 'selectBuild', 'waitBuildResult'], 'upgradeSelectBuild')) {
            return;
        }
        this.workflow.update({ upgradeViewInited: false });
        this.host.resetFingerAnimation();
        this.host.updateFingerPosition();
    }

    private guideSelectUpgradeBuild(): boolean {
        if (!this.state) {
            return false;
        }

        const buildNode = MapBuild.findNodeByUid(
            ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer,
            this.state.gitemid,
        );
        const mapBuild = buildNode ? buildNode.getComponent(MapBuild) : null;
        if (!mapBuild) {
            return false;
        }

        mapBuild.setSelected(true);
        this.host.showBuildControl(mapBuild);
        this.workflow.transition('upgradeSelectBuild', 'upgradeClickUp');
        this.host.resetFingerAnimation();
        this.host.updateFingerPosition();
        return true;
    }

    private guideClickUpgradeUp(): boolean {
        if (!this.state) {
            return false;
        }

        const buildNode = MapBuild.findNodeByUid(
            ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer,
            this.state.gitemid,
        );
        const mapBuild = buildNode ? buildNode.getComponent(MapBuild) : null;
        if (!mapBuild) {
            return false;
        }

        mapBuild.upgradeBuildEvent();
        this.host.hideBuildControl();
        if (!this.workflow.transition(['upgradeClickUp', 'upgradeConfirmUse'], 'upgradeConfirmUse')) {
            return false;
        }
        this.workflow.update({ upgradeViewInited: false });
        this.tryInitUpgradeViewData();
        this.host.resetFingerAnimation();
        this.host.updateFingerPosition();
        return true;
    }

    private guideConfirmUpgrade(): boolean {
        if (!this.state) {
            return false;
        }

        if (!this.initUpgradeViewData()) {
            return false;
        }
        const buildUpgradeView = UIManager.Instance.GetUIView(UIName.UIBuildUpgrade);
        const buildUpgradeCtrl = buildUpgradeView ? buildUpgradeView.getComponent(UIBuildUpgradeUICtrl) : null;
        if (!buildUpgradeCtrl || !buildUpgradeCtrl.useBtnEvent()) {
            return false;
        }

        if (!this.workflow.transition('upgradeConfirmUse', 'upgradeWaitResult')) {
            return false;
        }
        this.host.hideFinger();
        return true;
    }

    private tryInitUpgradeViewData(retryCount = 20): void {
        if (!this.state || this.state.phase !== 'upgradeConfirmUse' || this.state.upgradeViewInited) {
            return;
        }

        if (this.initUpgradeViewData()) {
            this.host.updateFingerPosition();
            return;
        }

        if (retryCount <= 0) {
            return;
        }

        this.host.scheduleOnce(() => {
            this.tryInitUpgradeViewData(retryCount - 1);
        }, 0.05);
    }

    private initUpgradeViewData(): boolean {
        if (!this.state || this.state.phase !== 'upgradeConfirmUse') {
            return false;
        }

        const buildUpgradeView = UIManager.Instance.GetUIView(UIName.UIBuildUpgrade);
        const buildUpgradeCtrl = buildUpgradeView ? buildUpgradeView.getComponent(UIBuildUpgradeUICtrl) : null;
        if (!buildUpgradeCtrl) {
            return false;
        }
        buildUpgradeCtrl.initData({ gitemid: this.state.gitemid });
        this.workflow.update({ upgradeViewInited: true });
        return true;
    }
}
