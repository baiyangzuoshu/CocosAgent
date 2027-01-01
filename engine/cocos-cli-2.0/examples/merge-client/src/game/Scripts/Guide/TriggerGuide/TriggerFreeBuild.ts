import { UIManager } from '../../../FrameWork/manager/UIManager';
import GuideTapGuard from '../GuideTapGuard';
import { ServiceName, GuideTriggerFreeBuildID } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type { TBBuilding } from '../../Config/JsonTypes';
import MapBuild from '../../Main/MapBuild';
import MainTouch from '../../Main/MainTouch';
import SelectBuild from '../../Main/SelectBuild';
import type { IMapService } from '../../Service/MapService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import { BuildData } from '../../Config/types';
import {
    GuideNodesConfig,
    type GuideMaskTargetOptions,
    type GuideTargetEffectOptions,
    type IMainTriggerGuideHost,
} from '../MainLineTask';

type BuildEventData = {
    gitemid: number;
};

type BuildCreationState = {
    gitemid: number;
    createFxFinished: boolean;
    progressFinished: boolean;
};

export default class TriggerFreeBuild {
    private buildCreationState: BuildCreationState = {
        gitemid: 0,
        createFxFinished: false,
        progressFinished: false,
    };
    private buildPlacementFocusPending = false;
    private buildPlacementFocused = false;
    private placedBuildGuideFinishing = false;
    private guideBuildSelectionPrepared = false;

    constructor(private readonly ui: IMainTriggerGuideHost) {
        this.ui.addUIEventListener(UIEventName.Map_SelectBuild, this.onBuildSelected, this);
        this.ui.addUIEventListener(UIEventName.Map_AddBuilding, this.onBuildAdded, this);
        this.ui.addUIEventListener(UIEventName.Map_BuildCreateFxFinished, this.onBuildCreateFxFinished, this);
        this.ui.addUIEventListener(UIEventName.Map_BuildProgressFinished, this.onBuildProgressFinished, this);
        this.ui.addUIEventListener(UIEventName.Map_BuyBuildingFailed, this.onBuildBuyFailed, this);
        this.ui.addUIEventListener(UIEventName.UIMain_FreeBuildPanelOpened, this.onBuildPanelOpened, this);
        this.ui.addUIEventListener(UIEventName.UIMain_FreeBuildFocusFinished, this.onBuildFocusFinished, this);
    }

    public initGuide(guideTriggerID: number, guideTriggerCount: number): boolean {
        if (guideTriggerID !== GuideTriggerFreeBuildID) {
            return false;
        }

        switch (guideTriggerCount) {
            case 0:
                this.refreshBuildButtonGuide();
                break;
            case 1:
                this.buildPlacementFocusPending = false;
                this.buildPlacementFocused = false;
                this.refreshBuildSelectionGuide();
                break;
            case 2:
                this.refreshPlacementConfirmGuide();
                break;
            case 3:
                this.refreshPlacedBuildGuide();
                break;
            default:
                return false;
        }

        return true;
    }

    private refreshBuildButtonGuide(retryCount = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 0)) {
            return;
        }

        if (this.ui.hasOtherUIViewAboveMain()) {
            this.hideTarget();
            this.ui.scheduleOnce(() => this.refreshBuildButtonGuide(retryCount), 0.1);
            return;
        }

        const target = this.ui.getGuideConfigNode(GuideNodesConfig['MainBuildButton']);
        if (!this.isTargetReady(target)) {
            this.hideTarget();
            if (retryCount < 60) {
                this.ui.scheduleOnce(() => this.refreshBuildButtonGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.showTarget(target);
    }

    private refreshBuildSelectionGuide(retryCount = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 1)) {
            return;
        }

        const configuredBuildID = this.getConfiguredBuildID(2);
        if (!this.prepareGuideBuildSelection(configuredBuildID)) {
            this.hideTarget();
            if (retryCount < 120) {
                this.ui.scheduleOnce(() => this.refreshBuildSelectionGuide(retryCount + 1), 0.1);
            }
            return;
        }

        let selection = this.getGuideBuildSelection(configuredBuildID);
        const openTransitionActive = !!UIManager.Instance.GetUIView(UIName.UIOpen);
        if (
            retryCount === 0 &&
            selection?.node.activeInHierarchy &&
            !openTransitionActive &&
            !this.ui.isTargetVisibleInGuide(selection.node)
        ) {
            this.getSelectBuild()?.scrollBuildSlotIntoView(configuredBuildID);
            selection = this.getGuideBuildSelection(configuredBuildID);
        }
        if (!selection || !this.isTargetReady(selection.node)) {
            this.hideTarget();
            if (retryCount < 120) {
                this.ui.scheduleOnce(() => this.refreshBuildSelectionGuide(retryCount + 1), 0.1);
            }
            return;
        }

        const placement = this.getConfiguredBuildPlacement(selection.build);
        if (!placement) {
            this.hideTarget();
            if (retryCount < 120) {
                this.ui.scheduleOnce(() => this.refreshBuildSelectionGuide(retryCount + 1), 0.1);
            }
            return;
        }

        if (!this.buildPlacementFocused) {
            if (this.buildPlacementFocusPending) {
                return;
            }

            const mainTouch = this.getMainTouch();
            if (!mainTouch) {
                this.hideTarget();
                if (retryCount < 120) {
                    this.ui.scheduleOnce(() => this.refreshBuildSelectionGuide(retryCount + 1), 0.1);
                }
                return;
            }

            this.buildPlacementFocusPending = true;
            this.prepareGuidePlacement(selection.build, placement);
            this.hideTarget();

            mainTouch.runAfterBuildZoomCompleted(() => {
                if (!this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 1)) {
                    this.buildPlacementFocusPending = false;
                    return;
                }

                mainTouch.focusGuideBuildAnimated({
                    build: selection.build,
                    gridX: placement.x,
                    gridY: placement.y,
                    onComplete: () => {
                        this.buildPlacementFocusPending = false;
                        if (!this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 1)) {
                            return;
                        }

                        this.buildPlacementFocused = true;

                        this.refreshBuildSelectionGuide();
                    },
                });
            });
            return;
        }

        this.prepareGuidePlacement(selection.build, placement);
        this.showTarget(
            selection.node,
            { onOutsideClick: () => this.closeGuideOnOutsideClick(1) },
            { showFingerInBuildMode: true },
        );
        this.ui.bindTargetClick(selection.node, () => {
            this.buildCreationState = {
                gitemid: 0,
                createFxFinished: false,
                progressFinished: false,
            };
        });
    }

    private refreshPlacementConfirmGuide(retryCount = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 2)) {
            return;
        }

        const target = this.ui.getGuideConfigNode(GuideNodesConfig['BuyBuildConfirm']);
        const previewTarget = this.ui.getGuideBuildPreviewNode();
        if (!this.isTargetReady(target) || !this.isTargetReady(previewTarget)) {
            this.hideTarget();
            if (retryCount < 180) {
                this.ui.scheduleOnce(() => this.refreshPlacementConfirmGuide(retryCount + 1), 0.1);
            }
            return;
        }

        const previewSize = this.ui.getTargetLocalSize(previewTarget);
        this.ui.showMaskTypeTarget({
            target: previewTarget,
            targetPos: this.ui.getTargetCenterPos(previewTarget),
            maskSize: cc.size(previewSize.width, (previewSize.height * 3) / 2),
            clickTarget: target,
            onOutsideClick: () => this.closeGuideOnOutsideClick(2),
            onClick: () => {
                if (!this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 2)) {
                    return;
                }

                this.ui.clearTargetClick();
                this.ui.setGuideTargetActive(false);
                this.ui.showMaskB();
            },
        });
        this.ui.setGuideTargetActive(true);
        this.ui.refreshTargetEffectPos(this.ui.getTargetCenterPos(target));
    }

    private refreshPlacedBuildGuide(retryCount = 0): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 3)) {
            return;
        }

        const target = this.getConfiguredPlacedBuildNode();
        if (!this.isTargetReady(target)) {
            this.hideTarget();
            if (retryCount < 120) {
                this.ui.scheduleOnce(() => this.refreshPlacedBuildGuide(retryCount + 1), 0.1);
            }
            return;
        }

        this.movePlacedBuildDialogueDown();
        this.showTarget(target);
        this.bindGuideRootClick(target, () => this.finishPlacedBuildGuide(target));
    }

    private finishPlacedBuildGuide(target: cc.Node): void {
        if (this.placedBuildGuideFinishing) {
            return;
        }

        this.placedBuildGuideFinishing = true;
        const mainTouch = this.getMainTouch();
        if (mainTouch) {
            mainTouch.selectBuildForGuide(target);
        }

        this.ui.closeGuideTriggerVisual();
    }

    private onBuildAdded(data: BuildEventData | null): void {
        const isPlacementStep = this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 2);
        if (!data || !isPlacementStep) {
            return;
        }

        this.buildCreationState = {
            gitemid: Number(data.gitemid) || 0,
            createFxFinished: false,
            progressFinished: false,
        };
    }

    private onBuildSelected(data: TBBuilding | null): void {
        const isGuideActive = this.isGuide28Active();
        if (!isGuideActive) {
            return;
        }
        const configuredBuildID = this.getConfiguredBuildID(2);
        const isSelectionStep = this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 1);

        if (!data || data.id !== configuredBuildID || !isSelectionStep) {
            return;
        }

        const placement = this.getConfiguredBuildPosition();
        const mainTouch = this.getMainTouch();
        if (!placement || !mainTouch) {
            return;
        }

        mainTouch.runAfterBuildZoomCompleted(() => {
            if (!this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 1)) {
                return;
            }

            this.finishBuildFocus();
        }, true);
    }

    private finishBuildFocus(): void {
        this.ui.emitUI(UIEventName.UIMain_FreeBuildFocusFinished);
    }

    private onBuildPanelOpened(): void {
        if (!this.isGuide28Active()) {
            return;
        }
        const isCurrentStep = this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 0);

        if (isCurrentStep) {
            this.ui.reportGuideTriggerCompletion();
            this.ui.goToGuideTrigger(1);
        }
    }

    private onBuildFocusFinished(): void {
        if (!this.isGuide28Active()) {
            return;
        }
        const isCurrentStep = this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 1);

        if (isCurrentStep) {
            this.ui.goToGuideTrigger(2);
        }
    }

    private onBuildCreateFxFinished(data: BuildEventData | null): void {
        const isPlacementStep = this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 2);
        if (
            !data ||
            !isPlacementStep ||
            this.buildCreationState.gitemid <= 0 ||
            Number(data.gitemid) !== this.buildCreationState.gitemid
        ) {
            return;
        }

        this.buildCreationState.createFxFinished = true;
        this.tryAdvanceAfterBuildProgress();
    }

    private onBuildProgressFinished(): void {
        const isPlacementStep = this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 2);
        if (!isPlacementStep || this.buildCreationState.gitemid <= 0) {
            return;
        }

        this.buildCreationState.progressFinished = true;
        this.tryAdvanceAfterBuildProgress();
    }

    private onBuildBuyFailed(): void {
        if (this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 2)) {
            this.buildCreationState = {
                gitemid: 0,
                createFxFinished: false,
                progressFinished: false,
            };
            this.ui.goToGuideTrigger(2);
        }
    }

    private tryAdvanceAfterBuildProgress(): void {
        if (
            !this.buildCreationState.createFxFinished ||
            !this.buildCreationState.progressFinished ||
            !this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 2)
        ) {
            return;
        }

        this.buildCreationState = {
            gitemid: 0,
            createFxFinished: false,
            progressFinished: false,
        };

        this.ui.goToGuideTrigger(3);
    }

    private getGuideBuildSelection(buildID: number): { node: cc.Node; build: TBBuilding } | undefined {
        const selectBuild = this.getSelectBuild();
        if (!selectBuild || buildID <= 0) {
            return undefined;
        }

        const node = selectBuild.getBuildSlotNodeById(buildID);
        const build = node ? selectBuild.getBuildBySlotNode(node) : null;
        if (!node || !build || build.id !== buildID || !node.getComponent(cc.Button)) {
            return undefined;
        }

        return { node, build };
    }

    private prepareGuideBuildSelection(buildID: number): boolean {
        if (this.guideBuildSelectionPrepared) {
            return true;
        }

        const selectBuild = this.getSelectBuild();
        if (!selectBuild || buildID <= 0 || !selectBuild.startGuideSelect(buildID, [buildID])) {
            return false;
        }

        this.guideBuildSelectionPrepared = true;
        return true;
    }

    public async preloadGuideBuildIcon(): Promise<boolean> {
        const buildID = this.getConfiguredBuildID(2);
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildID) as TBBuilding | null;
        const spriteAtlasService = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        if (!build || !spriteAtlasService) {
            return false;
        }

        const spriteFrame = await spriteAtlasService.loadOverviewSpriteFrameByName(build.itemid.toString());
        return !!spriteFrame;
    }

    public clear(): void {
        if (this.guideBuildSelectionPrepared) {
            this.getSelectBuild()?.clearGuideSelect();
            this.guideBuildSelectionPrepared = false;
        }
    }

    private getConfiguredPlacedBuildNode(): cc.Node | undefined {
        const buildID = this.getConfiguredBuildID(4);
        const position = this.getConfiguredBuildPosition();
        if (buildID <= 0 || !position) {
            return undefined;
        }

        const buildData = ServiceLocator.get<IMapService>(ServiceName.Map).findBuildDataAtGrid(position.x, position.y);
        if (!buildData || buildData.id !== buildID) {
            return undefined;
        }

        return MapBuild.findNodeByUid(ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer, buildData.gitemid);
    }

    private prepareGuidePlacement(build: TBBuilding, placement: cc.Vec2): void {
        const mainTouch = this.getMainTouch();
        if (!mainTouch) {
            return;
        }

        mainTouch.prepareGuidePlacementTarget({
            buildId: build.id,
            gridX: placement.x,
            gridY: placement.y,
            cancelable: false,
        });
    }

    private getConfiguredBuildPlacement(build: TBBuilding): cc.Vec2 | null {
        const placement = this.getConfiguredBuildPosition();
        if (!placement) {
            return null;
        }

        const targetBuild = new BuildData();
        targetBuild.id = build.id;
        targetBuild.x = placement.x;
        targetBuild.y = placement.y;
        const placementResult = ServiceLocator.get<IMapService>(ServiceName.Map).checkBuildPlacement(targetBuild);
        return placementResult.ok ? placement : null;
    }

    private getConfiguredBuildID(subID: number): number {
        const buildID = Number(this.getGuideTriggerStepValue(subID));
        return Number.isInteger(buildID) && buildID > 0 ? buildID : 0;
    }

    private getConfiguredBuildPosition(): cc.Vec2 | null {
        return this.parseGridPosition(this.getGuideTriggerStepValue(3));
    }

    private getGuideTriggerStepValue(subID: number): string {
        const guideTrigger = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideTriggerData(
            GuideTriggerFreeBuildID,
        );
        return guideTrigger?.guidetrigger.find(item => item.sub_id === subID)?.value || '';
    }

    private parseGridPosition(value: string): cc.Vec2 | null {
        const parts = value.split(',');
        if (parts.length < 2) {
            return null;
        }

        const gridX = Math.round(Number(parts[0]));
        const gridY = Math.round(Number(parts[1]));
        return Number.isFinite(gridX) && Number.isFinite(gridY) ? cc.v2(gridX, gridY) : null;
    }

    private getMainTouch(): MainTouch | null {
        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        return mainView ? mainView.getComponent(MainTouch) : null;
    }

    private getSelectBuild(): SelectBuild | null {
        const mainView = UIManager.Instance.GetUIView(UIName.UIMain);
        return mainView ? mainView.getComponent(SelectBuild) : null;
    }

    private isTargetReady(target: cc.Node | undefined): target is cc.Node {
        return !!target && target.activeInHierarchy && this.ui.isTargetVisibleInGuide(target);
    }

    private showTarget(
        target: cc.Node,
        options: GuideMaskTargetOptions = {},
        effectOptions: GuideTargetEffectOptions = {},
    ): void {
        const visualTarget = this.getGuideVisualTarget(target);
        this.ui.showMaskBTarget(visualTarget, options);
        this.ui.setGuideTargetActive(true, effectOptions);
        this.ui.refreshTargetEffectPos(this.ui.getTargetCenterPos(visualTarget));
    }

    private getGuideVisualTarget(target: cc.Node): cc.Node {
        if (!target.getComponent(MapBuild)) {
            return target;
        }

        return target.getChildByName('sp') || target;
    }

    private hideTarget(): void {
        this.ui.hideGuideMask('maskB');
        this.ui.hideGuideMask('maskType');
        this.ui.setGuideTargetActive(false);
        this.ui.node.targetOff(this);
        this.placedBuildGuideFinishing = false;
    }

    private closeGuideOnOutsideClick(guideTriggerCount: number): void {
        if (!this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, guideTriggerCount)) {
            return;
        }

        this.ui.closeGuideTriggerVisual();
    }

    private bindGuideRootClick(target: cc.Node, handler: () => void): void {
        this.ui.node.targetOff(this);
        const visualTarget = this.getGuideVisualTarget(target);
        this.ui.node.on(
            cc.Node.EventType.TOUCH_END,
            (event: cc.Event.EventTouch) => {
                event.stopPropagationImmediate();
                if (!GuideTapGuard.tryBegin()) {
                    return;
                }

                if (
                    !cc.isValid(visualTarget, true) ||
                    !visualTarget.getBoundingBoxToWorld().contains(event.getLocation())
                ) {
                    this.ui.closeGuideTriggerVisual();
                    return;
                }

                handler();
            },
            this,
            true,
        );
    }

    private movePlacedBuildDialogueDown(): void {
        const textBg = this.ui.getNodeByPath(this.ui.node, 'overlay/textBg');
        const icon = this.ui.getNodeByPath(this.ui.node, 'overlay/icon_xinshou3');
        if (textBg) {
            textBg.y -= 200;
        }
        if (icon) {
            icon.y -= 200;
        }
    }

    private isGuide28Active(): boolean {
        return (
            this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 0) ||
            this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 1) ||
            this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 2) ||
            this.ui.isCurrentGuideTrigger(GuideTriggerFreeBuildID, 3)
        );
    }
}
