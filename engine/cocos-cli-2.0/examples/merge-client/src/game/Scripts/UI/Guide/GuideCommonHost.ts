import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import type { GuideCommonOpenData, GuideCommonPrepareOptions, GuideCommonResolverConfig } from '../../Config/types';
import UIGuideCommonUICtrl from './UIGuideCommonUICtrl';

export default class GuideCommonHost extends UIComponent {
    private static readonly GuideLoadMaxAttempts = 3;
    private static readonly GuideLoadRetryInterval = 1000;
    private model = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
    private guideNode?: cc.Node;
    private guideCtrl?: UIGuideCommonUICtrl;

    private guideFinishedCallback?: () => void;

    private loadToken = 0;
    private guideSessionToken = 0;
    private preserveProgressOnFailure = false;

    private mainAsset!: MainAsset;

    private readonly registeredResolverKeys = new Set<string>();

    onLoad(): void {
        super.onLoad();

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
    }

    public async tryPrepareGuide(options: GuideCommonPrepareOptions): Promise<boolean> {
        const guideTriggerId = Number(options.id || 0);
        if (!guideTriggerId || !this.model?.isGuideTriggerUnfinished(guideTriggerId)) {
            return false;
        }

        const stepData = this.model.getGuideTriggerStepData(guideTriggerId, options.subId);
        if (!stepData) {
            return false;
        }

        if (this.guideNode || this.guideSessionToken) return false;
        const loadToken = ++this.loadToken;
        const isHostValid = () => cc.isValid(this.node, true) && loadToken === this.loadToken;
        const sessionToken = await this.model.acquireGuideTrigger(guideTriggerId, isHostValid);
        if (!sessionToken) return false;
        if (!isHostValid()) {
            this.model.releaseGuideTrigger(sessionToken);
            return false;
        }
        this.guideSessionToken = sessionToken;
        this.preserveProgressOnFailure = options.preserveProgressOnFailure === true;

        // 清理上一次准备的 resolver。
        this.unregisterTargetResolvers();

        // 注册本次引导需要的 resolver。
        this.registerTargetResolvers(options.resolvers);

        const prepared = await this.prepareGuide(options);
        if (!prepared) {
            if (this.guideSessionToken === sessionToken) this.closeGuide();
            return false;
        }

        return true;
    }

    private registerTargetResolvers(resolvers?: GuideCommonResolverConfig[]): void {
        if (!resolvers || resolvers.length === 0) {
            return;
        }

        for (const item of resolvers) {
            const key = item?.key;
            const resolver = item?.resolver;

            if (!key || typeof resolver !== 'function') {
                continue;
            }

            this.model?.registerGuideTargetResolver(key, this, resolver);

            this.registeredResolverKeys.add(key);
        }
    }

    private unregisterTargetResolvers(): void {
        this.registeredResolverKeys.forEach(key => {
            this.model?.unregisterGuideTargetResolver(key, this);
        });

        this.registeredResolverKeys.clear();
    }

    private async prepareGuide(data: GuideCommonOpenData): Promise<boolean> {
        if (this.guideNode && cc.isValid(this.guideNode)) {
            return false;
        }

        const token = ++this.loadToken;

        const prefab = await this.loadGuidePrefab();
        if (token !== this.loadToken || !cc.isValid(this.node)) {
            return false;
        }
        if (!prefab) {
            this.closeGuideTriggerAfterLoadFailure(data.id);
            return false;
        }

        try {
            const guideNode = cc.instantiate(prefab);
            guideNode.active = true;
            guideNode.parent = this.node;
            guideNode.setSiblingIndex(this.node.childrenCount - 1);

            const guideCtrl =
                guideNode.getComponent(UIGuideCommonUICtrl) || guideNode.addComponent(UIGuideCommonUICtrl);
            guideCtrl.setCloseHandler(reason => {
                if (!cc.isValid(this.node)) {
                    return;
                }

                // 必须在 closeGuide() 前取出
                const callback = this.guideFinishedCallback;

                this.closeGuide();

                if (reason === 'finished') {
                    callback?.();
                }
            });

            this.guideNode = guideNode;
            this.guideCtrl = guideCtrl;

            const model = this.model;
            if (!model || !model.bindGuideTriggerNode(this.guideSessionToken, guideNode)) {
                this.closeGuide();
                return false;
            }

            guideCtrl.initData(data);
        } catch (error) {
            console.error('[GuideCommonHost] guide init failed:', data.id, error);
            this.closeGuideTriggerAfterLoadFailure(data.id);
            return false;
        }

        return !!this.guideNode && !!this.guideCtrl;
    }

    private async loadGuidePrefab(): Promise<cc.Prefab | null> {
        // 宿主未激活时 onLoad 尚未执行，准备引导前先取得资源组件。
        this.mainAsset = this.mainAsset || this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);

        let lastError: unknown;
        for (let attempt = 0; attempt < GuideCommonHost.GuideLoadMaxAttempts; attempt++) {
            try {
                const prefab = await this.mainAsset.getPrefab(UIName.UIGuideCommon);
                if (prefab) {
                    return prefab;
                }
            } catch (error) {
                lastError = error;
            }
            if (attempt < GuideCommonHost.GuideLoadMaxAttempts - 1) {
                await this.waitGuideLoadRetry();
            }
        }

        console.error(
            `[GuideCommonHost] guide load failed after ${GuideCommonHost.GuideLoadMaxAttempts} attempts:`,
            UIName.UIGuideCommon,
            lastError,
        );
        return null;
    }

    private waitGuideLoadRetry(): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, GuideCommonHost.GuideLoadRetryInterval));
    }

    private closeGuideTriggerAfterLoadFailure(guideTriggerId: number): void {
        if (this.preserveProgressOnFailure) {
            this.closeGuide();
            return;
        }
        const model = this.model;
        if (!model) {
            this.closeGuide();
            return;
        }
        model.disableGuideTriggerForCurrentSession(guideTriggerId);
        this.closeGuide();
        model.netGuideTrigger(guideTriggerId, model.buildGuideAction(guideTriggerId));
    }

    public showGuide(onFinished?: () => void, subId?: number): void {
        if (!this.guideCtrl || !cc.isValid(this.guideCtrl.node)) {
            // 没有需要播放的引导，直接继续业务动画
            onFinished?.();
            return;
        }

        this.guideFinishedCallback = onFinished;
        this.guideCtrl.showGuide(undefined, subId);
    }

    public closeGuide(): void {
        this.loadToken++;
        if (this.guideSessionToken) {
            this.model?.releaseGuideTrigger(this.guideSessionToken);
            this.guideSessionToken = 0;
        }

        // 主动关闭或宿主销毁时，丢弃未执行的业务回调
        this.guideFinishedCallback = undefined;

        this.unregisterTargetResolvers();

        const guideNode = this.guideNode;
        const guideCtrl = this.guideCtrl;

        this.guideNode = undefined;
        this.guideCtrl = undefined;

        guideCtrl?.setCloseHandler(undefined);

        if (guideNode && cc.isValid(guideNode)) {
            guideNode.active = false;
            guideNode.destroy();
        }
    }

    public getGuideCtrl(): UIGuideCommonUICtrl | undefined {
        if (!this.guideCtrl || !cc.isValid(this.guideCtrl.node)) {
            return undefined;
        }

        return this.guideCtrl;
    }

    public hasGuide(id?: number): boolean {
        return this.getGuideCtrl()?.isGuide(id) === true;
    }

    protected onDestroy(): void {
        this.closeGuide();
        super.onDestroy();
    }
}
