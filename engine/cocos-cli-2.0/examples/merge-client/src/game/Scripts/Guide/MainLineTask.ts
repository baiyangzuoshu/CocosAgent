import { UIName } from '../Config/UIName';
import { UIEventName } from '../Config/UIEventName';

export const GuideIDs = {
    GeneratorUpgradeDialogue: 5,
    LineTask: 13,
    MainTaskSkip: 14,
    BuyBuildConfirm: 15,
    BuildCompleteDialogue: 16,
    MainGameBtn: 17,
    SecondLineTask: 20,
    SecondMainTaskSkip: 21,
    SecondBuyBuildConfirm: 22,
    SecondMainTaskReward: 23,
    SecondMainGameBtn: 24,
};

export type GuideMaskTargetOptions = {
    transparent?: boolean;
    fixedScale?: boolean;
    wholeTargetClickable?: boolean;
    onOutsideClick?: () => void;
};

export type GuideTargetClickOptions = {
    replaceTargetClick?: boolean;
    forwardTargetClick?: boolean;
};

export type GuideTargetEffectOptions = {
    showFingerInBuildMode?: boolean;
};

interface GuideNodeConfig {
    uiName: string;
    paths: string[];
}

export const GuideNodesConfig: { [key: string]: GuideNodeConfig } = {
    'LineTask': {
        uiName: UIName.UIGame,
        paths: ['orderScroll/view/content/leftGroup/LineTask'],
    },
    'MainTaskSkip': {
        uiName: UIName.UIMainTask,
        paths: ['bg/skipBtn'],
    },
    'MainTaskContent': {
        uiName: UIName.UIMainTask,
        paths: ['bg'],
    },
    'MainBuildContent': {
        uiName: UIName.UIMain,
        paths: ['bottom/buildInfo/tip_bg1/New ScrollView3/view/content'],
    },
    'MainBuildButton': {
        uiName: UIName.UIMain,
        paths: ['bottom/main/buildBtn'],
    },
    'MainBuildDecorationTab': {
        uiName: UIName.UIMain,
        paths: ['bottom/buildInfo/tip_bg1/btn3'],
    },
    'MainBuildPanel': {
        uiName: UIName.UIMain,
        paths: ['bottom/buildInfo/tip_bg1'],
    },
    'BuyBuildConfirm': {
        uiName: UIName.UIMain,
        paths: ['buyBuild/zjm_btn_chekon'],
    },
    'MainGameBtn': {
        uiName: UIName.UIMain,
        paths: ['bottom/main/gameBtn', 'bottom/gameBtn'],
    },
    'MainPower': {
        uiName: UIName.UIMain,
        paths: ['top/item/power'],
    },
    'MainPowerDown': {
        uiName: UIName.UIMain,
        paths: ['top/item/itemNumDown'],
    },
    'GamePower': {
        uiName: UIName.UIGame,
        paths: ['top/itemNum'],
    },
    'GamePowerDown': {
        uiName: UIName.UIGame,
        paths: ['top/itemNumDown'],
    },
    'MainShop': {
        uiName: UIName.UIMain,
        paths: ['top/item/shopBtn'],
    },
    'MainSign': {
        uiName: UIName.UIMain,
        paths: ['topRight/addBg/signBtn'],
    },
    'PowerBuyButton': {
        uiName: UIName.UIPowerBuy,
        paths: ['bg/power/buyBtn'],
    },
    'PowerBuyCloseButton': {
        uiName: UIName.UIPowerBuy,
        paths: ['bg/closeBtn'],
    },
    'ShopFreeButton': {
        uiName: UIName.UIShop,
        paths: ['New ScrollView/view/content/right/up/list/3/shop_btn_gre'],
    },
};

export interface IGuideHost {
    isSupportGuideID(guideID: number): boolean;
    isCurrentGuideID(guideID: number): boolean;
    goToGuide(guideID: number): void;
    finishSingleGuide(guideID: number): void;
    waitForNextGuide(useMainMask?: boolean): void;
    getGuideConfigNode(config: GuideNodeConfig): cc.Node | undefined;
    getGuideBuildPreviewNode(): cc.Node | undefined;
    getTargetCenterPos(target: cc.Node): cc.Vec2;
    getTargetLocalSize(target: cc.Node): cc.Size;
    showMaskB(transparent?: boolean): void;
    showMaskBTarget(target: cc.Node, options?: GuideMaskTargetOptions): void;
    _showMaskType(target: cc.Node, pos: cc.Vec2, padding?: number): void;
    setMaskTypeSize(size: cc.Size): void;
    showMaskTypeTarget(data: {
        target: cc.Node;
        targetPos: cc.Vec2;
        maskSize: cc.Size;
        clickTarget: cc.Node;
        onClick: () => void;
        onOutsideClick?: () => void;
    }): void;
    setGuideTargetActive(active: boolean, options?: GuideTargetEffectOptions): void;
    refreshTargetEffectPos(pos: cc.Vec2): void;
    bindTargetClick(target: cc.Node, handler: () => void, options?: GuideTargetClickOptions): void;
    clearTargetClick(): void;
    abortLinearGuideForCurrentSession(): void;
    hideGuideMask(maskName: string): void;
    scheduleOnce(callback: () => void, delay: number): void;
    getNodeByPath(root: cc.Node | undefined, path: string): cc.Node | undefined;
    isTargetVisibleInGuide(target: cc.Node): boolean;
    addUIEventListener(eventName: string, func: unknown, target: unknown): void;
    emitUI(eventName: string, data?: unknown): void;
}

export interface IMainTriggerGuideHost extends IGuideHost {
    readonly node: cc.Node;
    isCurrentGuideTrigger(guideTriggerID: number, guideTriggerCount: number): boolean;
    getAreaUnlockTargetNode(areaID: number): cc.Node | undefined;
    isAreaUnlockCameraAnimating(): boolean;
    prepareAreaUnlockNoticeFocus(): void;
    focusAreaUnlockTarget(target: cc.Node, onComplete: () => void, onCancel: () => void): boolean;
    showAreaUnlockNoticeCutout(target: cc.Node): boolean;
    isGeneratorUpgradeAnimationPlaying(): boolean;
    isGeneratorUpgradeFxFinished(gitemid?: number): boolean;
    showUpgradeTip(showOnMainUI?: boolean): void;
    goToGuideTrigger(guideTriggerCount: number): void;
    reportGuideTriggerCompletion(action?: string): void;
    finishGuideTrigger(action?: string): void;
    closeGuideTriggerVisual(): void;
    getChildByUrl(url: string): cc.Node;
    getActiveGuideConfigNode(config: { uiName: string; paths: string[] }): cc.Node | undefined;
    hideGuideVisual(): void;
    setAreaUnlockNoticePopupSleep(active: boolean): void;
    hasOtherUIViewAboveMain(): boolean;
    setGuideCharacterActive(active: boolean): void;
    showGeneratorUpgradeCutout(): void;
}

export class MainLineTask {
    private host: IGuideHost;

    constructor(host: IGuideHost) {
        this.host = host;
    }

    isSupportGuideID(guideID: number): boolean {
        return this.isLineTaskGuideID(guideID) || this.isMainTaskSkipGuideID(guideID);
    }

    initGuide(guideID: number): boolean {
        if (this.isLineTaskGuideID(guideID)) {
            if (guideID === GuideIDs.SecondLineTask) {
                this.host.showMaskB(true);
            }
            this.refreshLineTaskGuide(guideID);
            return true;
        }

        if (this.isMainTaskSkipGuideID(guideID)) {
            this.refreshMainTaskSkipGuide(guideID);
            return true;
        }

        return false;
    }

    private getLineTaskNode(): cc.Node | undefined {
        return this.host.getGuideConfigNode(GuideNodesConfig['LineTask']);
    }

    private getMainTaskSkipBtnNode(): cc.Node | undefined {
        return this.host.getGuideConfigNode(GuideNodesConfig['MainTaskSkip']);
    }

    private refreshLineTaskGuide(guideID: number, retryCount = 0): void {
        if (!this.host.isCurrentGuideID(guideID)) {
            return;
        }

        if (guideID === GuideIDs.SecondLineTask && this.getMainTaskSkipBtnNode()?.activeInHierarchy) {
            this.host.goToGuide(guideID + 1);
            return;
        }

        const target = this.getLineTaskNode();
        const targetActive = !!target && target.activeInHierarchy;
        const targetVisible = targetActive && this.host.isTargetVisibleInGuide(target);
        if (!target || !targetActive || !targetVisible) {
            if (guideID === GuideIDs.SecondLineTask) {
                this.host.showMaskB(true);
            } else {
                this.host.hideGuideMask('maskB');
            }
            this.host.setGuideTargetActive(false);
            if (retryCount < 60) {
                this.host.scheduleOnce(() => this.refreshLineTaskGuide(guideID, retryCount + 1), 0.1);
            } else {
                console.warn('[MainLineTask] line task guide target unavailable after retries', {
                    guideID,
                    targetFound: !!target,
                    targetActive,
                    targetVisible,
                });
                this.host.abortLinearGuideForCurrentSession();
            }
            return;
        }

        const pos = this.host.getTargetCenterPos(target);
        this.host.showMaskBTarget(target, { transparent: guideID === GuideIDs.SecondLineTask, fixedScale: true });
        this.host.setGuideTargetActive(true);
        this.host.bindTargetClick(target, () => {
            if (this.host.isCurrentGuideID(guideID)) {
                this.host.goToGuide(guideID + 1);
            }
        });
        this.host.refreshTargetEffectPos(pos);
    }

    private refreshMainTaskSkipGuide(guideID: number, retryCount = 0): void {
        if (!this.host.isCurrentGuideID(guideID)) {
            return;
        }

        const target = this.getMainTaskSkipBtnNode();
        const closeButton = target && target.parent ? target.parent.getChildByName('btn_close') : undefined;
        if (closeButton) {
            closeButton.active = false;
        }

        if (!target || !target.activeInHierarchy || !this.host.isTargetVisibleInGuide(target)) {
            this.host.hideGuideMask('maskB');
            this.host.hideGuideMask('maskType');
            this.host.setGuideTargetActive(false);
            if (retryCount < 200) {
                this.host.scheduleOnce(() => this.refreshMainTaskSkipGuide(guideID, retryCount + 1), 0.1);
            } else {
                this.host.abortLinearGuideForCurrentSession();
            }
            return;
        }

        const pos = this.host.getTargetCenterPos(target);
        this.host.hideGuideMask('maskType');
        this.host.setGuideTargetActive(true);
        this.host.bindTargetClick(target, () => {
            this.host.hideGuideMask('maskB');
            this.host.hideGuideMask('maskType');
            this.host.setGuideTargetActive(false);
            this.host.emitUI(UIEventName.GuideClose);
        });
        this.host.refreshTargetEffectPos(pos);
    }

    private isLineTaskGuideID(guideID: number): boolean {
        return guideID === GuideIDs.LineTask || guideID === GuideIDs.SecondLineTask;
    }

    private isMainTaskSkipGuideID(guideID: number): boolean {
        return guideID === GuideIDs.MainTaskSkip || guideID === GuideIDs.SecondMainTaskSkip;
    }
}
