import { ResManager } from '../../../FrameWork/manager/ResManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { BundleName } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';

/**
 * 网络等待遮罩（当前服务 koigame/merge/shop/diamondBuy 接口）。
 * 打开后最长显示 3 秒自动销毁；接口提前返回时由 UINetMask_Close 事件提前销毁。
 */
export default class UINetMaskUICtrl extends UIComponent {
    /** 兜底自动销毁时长（秒） */
    private static readonly AUTO_CLOSE_DURATION = 3;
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

        // 兜底：显示满 3 秒后自动销毁
        this.scheduleOnce(() => this.closeSelf(), UINetMaskUICtrl.AUTO_CLOSE_DURATION);
        // 接口提前返回：立即销毁
        this.addUIEventListener(UIEventName.UINetMask_Close, this.closeSelf, this);
    }

    private closeSelf(): void {
        if (!UIManager.Instance.GetUIView(UIName.UINetMask)) {
            return;
        }
        UIManager.Instance.DestroyUIView(UIName.UINetMask);
    }

    private async prepareEffect(): Promise<void> {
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
            if (!prefab || this.exitStarted || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
            if (manager !== ResManager.Instance || manager.isExiting) return;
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
            this.effectNode = undefined;
            this.effectPrefab = undefined;
            this.loadingAnimation = undefined;
            console.error('[UINetMask] FX_loding unavailable', error);
        }
    }

    protected onEnable(): void {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        if (this.loadingAnimation) this.scheduleOnce(this.playLoadingAnimation, 0);
        else void this.prepareEffect();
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
            console.error('[UINetMask] animation stop failed', { reason, error });
        }
    }

    protected onDestroy(): void {
        this.prepareSDKExit();
        super.onDestroy();
    }
}
