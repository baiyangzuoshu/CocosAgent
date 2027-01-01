import { UIEventName } from '../Config/UIEventName';
import { GuideIDs, GuideNodesConfig, type IGuideHost } from './MainLineTask';

export class BuildBuyGuide {
    private host: IGuideHost;
    private pendingBuildConfirmGuideID = 0;

    constructor(host: IGuideHost) {
        this.host = host;
        this.host.addUIEventListener(UIEventName.Map_BuildCreateFxFinished, this.onBuildCreateFxFinished, this);
        this.host.addUIEventListener(UIEventName.Map_BuyBuildingFailed, this.onBuyBuildingFailed, this);
    }

    isSupportGuideID(guideID: number): boolean {
        return this.isBuyBuildConfirmGuideID(guideID);
    }

    initGuide(guideID: number): boolean {
        if (this.isBuyBuildConfirmGuideID(guideID)) {
            this.refreshBuyBuildConfirmGuide(guideID);
            return true;
        }

        return false;
    }

    private getBuyBuildConfirmNode(): cc.Node | undefined {
        return this.host.getGuideConfigNode(GuideNodesConfig['BuyBuildConfirm']);
    }

    private refreshBuyBuildConfirmGuide(guideID: number, retryCount = 0): void {
        if (!this.host.isCurrentGuideID(guideID)) {
            return;
        }
        const target = this.getBuyBuildConfirmNode();
        if (!target || !target.activeInHierarchy || !this.host.isTargetVisibleInGuide(target)) {
            this.host.showMaskB(true);
            this.host.setGuideTargetActive(false);
            if (retryCount < 60) {
                this.host.scheduleOnce(() => this.refreshBuyBuildConfirmGuide(guideID, retryCount + 1), 0.1);
            } else {
                this.pendingBuildConfirmGuideID = 0;
                this.host.abortLinearGuideForCurrentSession();
            }
            return;
        }

        const pos = this.host.getTargetCenterPos(target);
        const previewTarget = this.host.getGuideBuildPreviewNode();
        const onConfirmClick = () => {
            if (!this.host.isCurrentGuideID(guideID)) {
                return;
            }

            this.pendingBuildConfirmGuideID = guideID;
            this.host.emitUI(UIEventName.MainTaskGuide_LinearBuildConfirmClicked, guideID);
            this.host.clearTargetClick();
            this.host.setGuideTargetActive(false);
            this.host.hideGuideMask('maskB');
            this.host.hideGuideMask('maskType');
            this.host.hideGuideMask('maskNull');
        };
        if (previewTarget && previewTarget.activeInHierarchy) {
            const previewSize = this.host.getTargetLocalSize(previewTarget);
            this.host.showMaskTypeTarget({
                target: previewTarget,
                targetPos: this.host.getTargetCenterPos(previewTarget),
                maskSize: cc.size(previewSize.width, (previewSize.height * 3) / 2),
                clickTarget: target,
                onClick: onConfirmClick,
            });
        } else {
            this.host.showMaskBTarget(target);
            this.host.bindTargetClick(target, onConfirmClick);
        }
        this.host.setGuideTargetActive(true);
        this.host.refreshTargetEffectPos(pos);
    }

    private onBuildCreateFxFinished(data: { gitemid: number } | null): void {
        const guideID = this.pendingBuildConfirmGuideID;
        if (!data || data.gitemid <= 0 || guideID <= 0 || !this.host.isCurrentGuideID(guideID)) {
            return;
        }

        this.pendingBuildConfirmGuideID = 0;
    }

    private onBuyBuildingFailed(): void {
        const guideID = this.pendingBuildConfirmGuideID;
        if (guideID <= 0 || !this.host.isCurrentGuideID(guideID)) {
            return;
        }

        this.pendingBuildConfirmGuideID = 0;
        this.refreshBuyBuildConfirmGuide(guideID);
    }

    private isBuyBuildConfirmGuideID(guideID: number): boolean {
        return guideID === GuideIDs.BuyBuildConfirm || guideID === GuideIDs.SecondBuyBuildConfirm;
    }
}
