import { GuideType } from '../../Config/Constant';
import type BakingContestDataModel from '../../DataModel/BakingContestDataModel';
import { BakingContestMatchState } from '../../DataModel/BakingContestTypes';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import GuideCommonHost from '../Guide/GuideCommonHost';

interface BakingContestGuideOptions {
    readonly node: cc.Node;
    readonly model: BakingContestDataModel;
    readonly guideModel: GuideDataModel;
    readonly isCurrent: () => boolean;
}

export interface BakingContestGuideFrame {
    readonly ready: boolean;
    readonly matching: boolean;
    readonly avatarsMoving: boolean;
    readonly layoutMoving: boolean;
}

/** 页面拥有的46引导衔接；只读业务状态，不发送匹配或开赛请求。 */
export default class BakingContestGuide {
    private host?: GuideCommonHost;
    private loading = false;
    private failed = false;
    private waiting = false;
    private shown = false;
    private completion = false;
    private version = 0;
    private disposed = false;

    public constructor(private readonly options: BakingContestGuideOptions) {}

    public get blocksActions(): boolean {
        const { model, guideModel } = this.options;
        const state = model.snapshot?.matchState;
        return (
            !this.disposed &&
            this.options.isCurrent() &&
            model.isOpen() &&
            !model.hasEnded &&
            guideModel.isGuideTriggerUnfinished(GuideType.BakingContest) &&
            (state === BakingContestMatchState.Unmatched ||
                state === BakingContestMatchState.PartnerReady ||
                state === BakingContestMatchState.Ready ||
                state === BakingContestMatchState.Racing ||
                state === BakingContestMatchState.ResultConfirmed)
        );
    }

    public get canMatch(): boolean {
        const ctrl = this.host?.getGuideCtrl();
        return (
            this.blocksActions &&
            !this.waiting &&
            !this.loading &&
            ctrl?.isShowing === true &&
            ctrl.currentSubId === this.matchStep
        );
    }

    public get canRetryLoad(): boolean {
        return this.blocksActions && this.failed;
    }

    private get matchStep(): number {
        const state = this.options.model.snapshot?.matchState;
        if (state === BakingContestMatchState.Unmatched) return 1;
        if (state === BakingContestMatchState.PartnerReady || state === BakingContestMatchState.ResultConfirmed)
            return 2;
        return 0;
    }

    public beginMatch(kind: 0 | 1): boolean {
        if (!this.canMatch || kind !== this.matchStep - 1) return false;
        this.waiting = true;
        this.host?.getGuideCtrl()?.waitForHost();
        return true;
    }

    public retryLoad(): void {
        this.failed = false;
    }

    public consumeCompletion(): boolean {
        const completed = this.completion;
        this.completion = false;
        return completed;
    }

    public update(frame: BakingContestGuideFrame): void {
        if (!this.blocksActions) {
            if (this.loading || this.host?.hasGuide(GuideType.BakingContest)) this.suspend();
            return;
        }
        if (!frame.ready || frame.matching || frame.avatarsMoving || frame.layoutMoving || this.options.model.busy)
            return;
        if (this.loading || this.failed) return;
        if (!this.host?.hasGuide(GuideType.BakingContest)) {
            void this.prepare();
            return;
        }
        const ctrl = this.host.getGuideCtrl();
        if (!ctrl) return;
        const next = this.matchStep || 3;
        if (!this.shown) {
            this.shown = true;
            const version = this.version;
            this.host.showGuide((): void => {
                if (version === this.version && !this.disposed) this.completion = true;
            }, next);
            return;
        }
        if ((ctrl.currentSubId <= 2 && ctrl.currentSubId !== next) || this.waiting) {
            this.waiting = false;
            ctrl.showGuide(GuideType.BakingContest, next);
        }
    }

    private async prepare(): Promise<void> {
        const { node } = this.options;
        const version = ++this.version;
        this.loading = true;
        try {
            this.host = this.host || node.getComponent(GuideCommonHost) || node.addComponent(GuideCommonHost);
            const prepared = await this.host.tryPrepareGuide({
                id: GuideType.BakingContest,
                subId: this.matchStep || 3,
                showImmediately: false,
                preserveProgressOnFailure: true,
            });
            if (version !== this.version) return;
            if (!cc.isValid(node, true) || !this.blocksActions) {
                this.host.closeGuide();
                return;
            }
            if (!prepared) {
                this.host.closeGuide();
                this.failed = true;
                return;
            }
            // 下一次可展示的帧再显示，避免加载期间宿主被其他弹窗覆盖。
        } catch (error: unknown) {
            if (version !== this.version || this.disposed) return;
            this.host?.closeGuide();
            this.failed = true;
            console.error('[BakingContest] 引导加载失败，可通过主按钮重试', error);
        } finally {
            if (version === this.version) this.loading = false;
        }
    }

    public suspend(): void {
        this.version++;
        this.loading = false;
        this.failed = false;
        this.waiting = false;
        this.shown = false;
        this.completion = false;
        this.host?.closeGuide();
    }

    public dispose(): void {
        this.disposed = true;
        this.suspend();
    }
}
