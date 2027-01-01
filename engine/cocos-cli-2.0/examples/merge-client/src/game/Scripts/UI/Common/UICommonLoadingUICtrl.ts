import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { ArtPath } from '../../Config/ArtPath';
import { UIControllerName } from '../../Config/UIEventName';
import { BundleName, LayerZIndex } from '../../Config/Constant';

/** 网络重连与弹窗资源加载共用的转圈等待，显示资格由 UIController 管理。 */
export default class UICommonLoadingUICtrl extends UIComponent {
    private loadingAnimation?: cc.Animation;
    private effectPrefab?: cc.Prefab;
    private effectNode?: cc.Node;
    private effectPromise?: Promise<void>;
    private exitStarted = false;

    onLoad(): void {
        const mask = this.node.getChildByName('mask');
        const opacity = mask?.opacity;
        super.onLoad();
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        if (mask && opacity !== undefined) mask.opacity = opacity;
        this.node.active = false;
    }

    public async prepareEffect(): Promise<void> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        if (this.loadingAnimation) return;
        if (this.effectPromise) return this.effectPromise;
        const pending = this.loadEffect();
        this.effectPromise = pending;
        try {
            await pending;
        } finally {
            if (this.effectPromise === pending) this.effectPromise = undefined;
        }
    }

    private async loadEffect(): Promise<void> {
        const manager = ResManager.Instance;
        let retainedPrefab: cc.Prefab | undefined;
        let effect: cc.Node | undefined;
        try {
            const prefab = (await manager.IE_GetAsset(
                BundleName.BundleMain,
                ArtPath['FX_loding'].path,
                cc.Prefab,
            )) as cc.Prefab;
            if (!prefab || !cc.isValid(this, true) || manager !== ResManager.Instance || manager.isExiting) return;
            prefab.addRef();
            retainedPrefab = prefab;
            effect = cc.instantiate(prefab);
            const animation = effect.getComponent(cc.Animation);
            if (!animation) throw new Error('FX_loding is missing cc.Animation');
            animation.playOnLoad = false;
            this.getChildByUrl('root/loadingEffect').addChild(effect);
            this.effectNode = effect;
            this.effectPrefab = prefab;
            this.loadingAnimation = animation;
            if (this.enabledInHierarchy) animation.play();
            else this.stopLoadingAnimation('loadEffect:controller-disabled', animation);
        } catch (error) {
            effect?.destroy();
            retainedPrefab?.decRef();
            this.effectPrefab = undefined;
            this.loadingAnimation = undefined;
            console.error('[UICommonLoading] FX_loding unavailable', error);
        }
    }

    public setVisible(visible: boolean, zIndex: number = LayerZIndex.CommonLoading): void {
        if (visible) {
            const size = cc.view.getVisibleSize();
            this.node.setContentSize(size);
            this.getChildByUrl('mask').setContentSize(size);
            this.node.zIndex = zIndex;
            this.node.setSiblingIndex(this.node.parent.childrenCount - 1);
        }
        this.node.active = visible;
    }

    protected onEnable(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        void this.prepareEffect();
        this.scheduleOnce(this.playLoadingAnimation, 0);
    }

    protected onDisable(): void {
        this.unschedule(this.playLoadingAnimation);
        this.stopLoadingAnimation('onDisable', this.loadingAnimation);
    }

    private playLoadingAnimation(): void {
        if (
            !this.exitStarted &&
            !ResManager.Instance?.isExiting &&
            this.enabledInHierarchy &&
            this.loadingAnimation &&
            cc.isValid(this.loadingAnimation, true)
        ) {
            this.loadingAnimation.play();
        }
    }

    private prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.unschedule(this.playLoadingAnimation);
        this.stopLoadingAnimation('prepareSDKExit', this.loadingAnimation);
        this.loadingAnimation = undefined;
        if (this.effectNode && cc.isValid(this.effectNode, true)) {
            this.effectNode.active = false;
            this.effectNode.destroy();
        }
        this.effectNode = undefined;
        this.effectPrefab?.decRef();
        this.effectPrefab = undefined;
        this.effectPromise = undefined;
    }

    private stopLoadingAnimation(reason: string, animation?: cc.Animation): void {
        if (!animation || !cc.isValid(animation, true)) return;
        const node = animation.node;
        if (!node || !cc.isValid(node, true)) return;

        try {
            animation.stop();
        } catch (error) {
            // Component lifecycle getters may themselves throw after the node has detached.
            console.error('[UICommonLoading] animation stop failed', { reason, error });
        }
    }

    protected onDestroy(): void {
        this.prepareSDKExit();
        super.onDestroy();
    }
}
