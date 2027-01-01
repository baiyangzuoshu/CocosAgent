import { BundleName, LayerZIndex } from '../../Scripts/Config/Constant';
import { type PopupInstanceConfig, type PopupQueueConfig, UIName, UIPopConfig } from '../../Scripts/Config/UIName';
import { ResManager } from './ResManager';
import PopManager from './PopManager';
import { EventManager } from './EventManager';
import { UIControllerName, UIEventName } from '../../Scripts/Config/UIEventName';

const popupLoadTimeoutMs = 10000;

class UIViewPrefabReference extends cc.Component {
    private prefab?: cc.Prefab;

    public retain(prefab: cc.Prefab): void {
        prefab.addRef();
        this.prefab = prefab;
    }

    public release(): void {
        const prefab = this.prefab;
        this.prefab = undefined;
        prefab?.decRef();
    }

    protected onDestroy(): void {
        this.release();
    }
}

class UINode {
    public name: string = '';
    public prefab!: cc.Prefab;
    public child?: cc.Node;
    public children: cc.Node[] = [];
    public ref = 1;
}

export class UIManager extends cc.Component {
    private uiMap: Map<string, UINode> = new Map<string, UINode>();
    private uiZIndex = LayerZIndex.UIStackBase;

    private pop!: PopManager;
    private exitStarted = false;
    private popupLoadCancellations = new Set<() => void>();

    public releaseUIViewCacheOnClose: boolean = false;

    public static Instance: UIManager;
    public uiRoot!: cc.Node;

    protected onLoad(): void {
        UIManager.Instance = this;
        EventManager.getInstance().on(UIControllerName.UIController_prepareSDKExit, this.onPrepareSDKExit, this);
        this.pop = this.addComponent(PopManager);
        this.pop.initialize({
            showPop: (pathName, repeto) => this.showUIView(pathName, repeto, true),
            destroyUIView: pathName => {
                const cachedView = this.uiMap.get(pathName);
                if (this.destroyUIView(pathName) && cachedView) {
                    this.releaseUIViewCacheAfterClose(pathName, cachedView);
                }
            },
            getUIView: pathName => this.GetUIView(pathName),
        });
    }

    public resetViewCache(): void {
        Array.from(this.uiMap.keys()).forEach(pathName => {
            try {
                this.disposeUIView(pathName);
            } catch (error) {
                console.error('[UIManager] failed to reset UI cache', pathName, error);
            }
        });
        this.uiMap = new Map<string, UINode>();
    }

    public setPopupGroupPriorityResolver(resolver?: (config: PopupQueueConfig) => number | undefined): void {
        this.pop.setPopupGroupPriorityResolver(resolver);
    }

    public batchPopups(callback: () => void): void {
        this.pop.batchPopups(callback);
    }

    public clearPopupQueue(): void {
        this.popupLoadCancellations.forEach(cancel => cancel());
        this.popupLoadCancellations.clear();
        if (this.pop && cc.isValid(this.pop, true)) {
            this.pop.clearPopupQueue();
        }
    }

    public hasPendingPopup(): boolean {
        return this.pop.hasPendingPopup();
    }

    public getPopManager(): PopManager {
        return this.pop;
    }

    public Init(root: cc.Node): void {
        this.uiRoot = root;
        this.resetViewCache();
    }

    public ShowUIPrefab(uiPrefab: cc.Prefab, pathName: string, repeto: boolean): cc.Node | undefined {
        if (this.exitStarted) {
            return undefined;
        }

        let cachedView = this.uiMap.get(pathName);
        if (cachedView) {
            this.syncUIViewCacheState(cachedView);
        }
        if (cachedView && cachedView.children.length > 0 && !repeto) {
            console.error(pathName, '界面已存在，请勿重复创建!');
            if (cachedView.child && cc.isValid(cachedView.child, true)) {
                cachedView.child.zIndex = this.uiZIndex++;
            }
            return undefined;
        }

        if (!cc.isValid(this.uiRoot, true)) {
            return undefined;
        }
        const prefab = cachedView?.prefab || uiPrefab;
        let uiView: cc.Node | undefined;
        let reference: UIViewPrefabReference | undefined;
        let createdCache = false;
        try {
            uiView = cc.instantiate(prefab) as cc.Node;
            reference = uiView.addComponent(UIViewPrefabReference);
            reference.retain(prefab);
            if (!cachedView) {
                cachedView = new UINode();
                cachedView.name = pathName;
                cachedView.prefab = prefab;
                cachedView.prefab.addRef();
                this.uiMap.set(pathName, cachedView);
                createdCache = true;
            }

            this.uiRoot.addChild(uiView);
            cachedView.children.push(uiView);
            cachedView.ref++;
            cachedView.child = uiView;
            uiView.zIndex = this.uiZIndex++;
            EventManager.getInstance().emit(UIEventName.UIView_Opened, { pathName });
            return uiView;
        } catch (error) {
            this.destroyFailedUIView(pathName, uiView);
            try {
                reference?.release();
            } catch (cleanupError) {
                console.error('[UIManager] failed to release failed UI instance:', pathName, cleanupError);
            }
            if (
                createdCache &&
                cachedView &&
                cachedView.children.length === 0 &&
                this.uiMap.get(pathName) === cachedView
            ) {
                this.uiMap.delete(pathName);
                try {
                    cachedView.prefab.decRef();
                } catch (cleanupError) {
                    console.error('[UIManager] failed to release failed UI cache:', pathName, cleanupError);
                }
            }
            throw error;
        }
    }

    private syncUIViewCacheState(cachedView: UINode): void {
        cachedView.children = cachedView.children.filter(view => cc.isValid(view, true));
        cachedView.ref = cachedView.children.length + 1;
        cachedView.child = cachedView.children[cachedView.children.length - 1];
    }

    public async IE_ShowUIView(
        pathName: string,
        repeto = false,
        instanceConfig?: PopupInstanceConfig,
    ): Promise<cc.Node | undefined> {
        if (this.exitStarted) {
            return undefined;
        }

        const baseConfig = UIPopConfig[pathName];
        if (!baseConfig) {
            return await this.showUIView(pathName, repeto);
        }

        return this.pop.showPopup(pathName, repeto, instanceConfig);
    }

    public startPopSleep(): void {
        this.pop.startPopSleep();
    }

    public endPopSleep(): void {
        this.pop.endPopSleep();
    }

    private async showUIView(pathName: string, repeto: boolean, queued = false): Promise<cc.Node | undefined> {
        if (this.exitStarted) {
            return undefined;
        }

        const bundle = cc.assetManager.getBundle(BundleName.BundleMain);
        const cachedView = this.uiMap.get(pathName);
        const hasCachedPrefab = !!cachedView && cc.isValid(cachedView.prefab, true);
        const useLoading =
            !hasCachedPrefab &&
            ![
                UIName.UICommonLoading,
                UIName.UINetLoading,
                UIName.UINetReconnect,
                UIName.UIOpen,
                UIName.UILogin,
                UIName.UIMain,
                UIName.UIGame,
                UIName.UIGameMist,
            ].includes(pathName) &&
            !bundle?.get(pathName, cc.Prefab);
        const owner = {};
        let view: cc.Node | undefined;
        try {
            if (useLoading) {
                const errors = EventManager.getInstance().emitSafely(UIEventName.UICommonLoading_ResourceChanged, {
                    owner,
                    loading: true,
                });
                if (errors.length > 0) throw errors[0];
            }
            view = queued ? await this.loadPopupUIView(pathName, repeto) : await this.loadUIView(pathName, repeto);
            if (useLoading) {
                const errors = EventManager.getInstance().emitSafely(UIEventName.UICommonLoading_ResourceChanged, {
                    owner,
                    loading: false,
                    failed: !view,
                });
                if (errors.length > 0) throw errors[0];
            }
            return view;
        } catch (error) {
            this.destroyFailedUIView(pathName, view);
            // 补偿通知只执行一次；清理异常不能覆盖最初的打开错误。
            EventManager.getInstance().emitSafely(UIEventName.UICommonLoading_ResourceChanged, {
                owner,
                loading: false,
                failed: true,
            });
            throw error;
        }
    }

    private async loadPopupUIView(pathName: string, repeto: boolean): Promise<cc.Node | undefined> {
        let cancelled = false;
        let timeout: ReturnType<typeof setTimeout> | undefined;
        let cancelLoad: (() => void) | undefined;
        const interrupted = new Promise<cc.Node | undefined>((resolve, reject) => {
            cancelLoad = () => {
                cancelled = true;
                resolve(undefined);
            };
            this.popupLoadCancellations.add(cancelLoad);
            timeout = setTimeout(() => {
                cancelled = true;
                reject(new Error(`Popup prefab load timed out after ${popupLoadTimeoutMs}ms: ${pathName}`));
            }, popupLoadTimeoutMs);
        });
        try {
            const loading = this.loadUIView(pathName, repeto, () => cancelled).then(view => {
                // 清队列或超时后的迟到结果只能清理本次实例，不能关闭同名的新弹窗。
                if (cancelled) {
                    this.destroyFailedUIView(pathName, view);
                    return undefined;
                }
                return view;
            });
            return await Promise.race([loading, interrupted]);
        } finally {
            cancelled = true;
            if (timeout !== undefined) clearTimeout(timeout);
            if (cancelLoad) this.popupLoadCancellations.delete(cancelLoad);
        }
    }

    private async loadUIView(
        pathName: string,
        repeto: boolean,
        isCancelled?: () => boolean,
    ): Promise<cc.Node | undefined> {
        if (this.exitStarted || ResManager.Instance?.isExiting) {
            return undefined;
        }

        let cachedView = this.uiMap.get(pathName);
        if (cachedView && cc.isValid(cachedView.prefab, true)) {
            return this.ShowUIPrefab(cachedView.prefab, pathName, repeto);
        }
        if (cachedView && cachedView.ref <= 1) {
            this.disposeUIView(pathName);
            cachedView = undefined;
        } else if (cachedView) {
            console.error('[UIManager] active UI prefab cache is invalid:', pathName);
            return undefined;
        }

        const views = this.uiMap;
        const uiPrefab = await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, pathName, cc.Prefab);
        if (this.exitStarted || ResManager.Instance?.isExiting) {
            return undefined;
        }
        if (!uiPrefab) {
            console.error('cannot find ui Prefab: ', pathName);
            return undefined;
        }
        // Balance even a cancelled/duplicate load; live instances own separate references.
        uiPrefab.addRef();
        let view: cc.Node | undefined;
        let loadFailed = false;
        let releaseFailed = false;
        let releaseError: unknown;
        let cancelled = false;
        try {
            if (
                isCancelled?.() ||
                views !== this.uiMap ||
                !cc.isValid(this.node, true) ||
                !cc.isValid(this.uiRoot, true)
            ) {
                cancelled = true;
            } else {
                const latestCache = this.uiMap.get(pathName);
                view = this.ShowUIPrefab(latestCache?.prefab || (uiPrefab as cc.Prefab), pathName, repeto);
            }
        } catch (error) {
            loadFailed = true;
            releaseError = error;
            releaseFailed = true;
        } finally {
            try {
                uiPrefab.decRef();
            } catch (error) {
                this.destroyFailedUIView(pathName, view);
                if (loadFailed) {
                    console.error('[UIManager] failed to release prefab after UI load failure:', pathName, error);
                } else {
                    releaseError = error;
                    releaseFailed = true;
                }
            }
        }
        if (releaseFailed) throw releaseError;
        return cancelled ? undefined : view;
    }

    /** 打开失败只回滚本次实例，不关闭同名的新弹窗或调用业务关闭回调。 */
    public destroyFailedUIView(pathName: string, view?: cc.Node): void {
        if (!view) return;
        try {
            if (cc.isValid(view, true)) view.active = false;
        } catch (error) {
            console.error('[UIManager] failed to hide failed UI:', pathName, error);
        }
        try {
            const cachedView = this.uiMap.get(pathName);
            if (cachedView?.children.includes(view)) {
                if (cc.isValid(view, true)) {
                    this.DestroyUIView(pathName, view);
                } else {
                    // 初始化可能已先销毁节点；仍需归还该实例占用的弹窗队列与遮罩。
                    this.syncUIViewCacheState(cachedView);
                    this.finishUIViewClose(pathName, cachedView);
                }
            } else if (cc.isValid(view, true)) {
                const reference = view.getComponent(UIViewPrefabReference);
                try {
                    view.destroy();
                } finally {
                    reference?.release();
                }
            }
        } catch (error) {
            console.error('[UIManager] failed to destroy failed UI:', pathName, error);
        }
    }

    public DestroyUIView(pathName: string, view?: cc.Node): boolean {
        const cachedView = this.uiMap.get(pathName);
        if (cachedView) {
            this.syncUIViewCacheState(cachedView);
        }
        const targetView = view || cachedView?.child;
        if (!cachedView || cachedView.ref <= 1 || !targetView) {
            console.error('UIManager:DestroyUIView: cannot find view: ', pathName);
            return false;
        }

        try {
            return this.destroyUIView(pathName, targetView);
        } finally {
            if (this.uiMap.get(pathName) === cachedView && !cachedView.children.includes(targetView)) {
                this.finishUIViewClose(pathName, cachedView);
            }
        }
    }

    private finishUIViewClose(pathName: string, cachedView: UINode): void {
        try {
            if (this.uiMap.get(pathName) === cachedView && cachedView.ref <= 1) {
                try {
                    this.pop.onUIViewDestroyed(pathName);
                } finally {
                    this.releaseUIViewCacheAfterClose(pathName, cachedView);
                }
            }
        } finally {
            EventManager.getInstance().emit(UIEventName.UIView_Closed, { pathName });
        }
    }

    private releaseUIViewCacheAfterClose(pathName: string, cachedView: UINode): void {
        if (!this.releaseUIViewCacheOnClose || this.uiMap.get(pathName) !== cachedView) {
            return;
        }

        this.syncUIViewCacheState(cachedView);
        if (cachedView.ref <= 1) {
            this.disposeUIView(pathName);
        }
    }

    private destroyUIView(pathName: string, view?: cc.Node): boolean {
        const cachedView = this.uiMap.get(pathName);
        if (cachedView) {
            this.syncUIViewCacheState(cachedView);
        }
        const targetView = view || cachedView?.child;
        if (!cachedView || cachedView.ref <= 1 || !targetView) {
            return false;
        }

        const viewIndex = cachedView.children.indexOf(targetView);
        if (viewIndex < 0) {
            return false;
        }

        cachedView.children.splice(viewIndex, 1);
        cachedView.ref = Math.max(1, cachedView.ref - 1);
        cachedView.child = cachedView.children[cachedView.children.length - 1];
        let reference: UIViewPrefabReference | null = null;
        try {
            if (cc.isValid(targetView, true)) {
                reference = targetView.getComponent(UIViewPrefabReference);
                targetView.active = false;
                targetView.destroy();
            }
        } finally {
            reference?.release();
        }
        return true;
    }

    /** 手动销毁并释放引用数不高于缓存基准值的 prefab 缓存。 */
    public clearUnusedUIViewCache(): void {
        Array.from(this.uiMap.entries()).forEach(([pathName, cachedView]) => {
            this.syncUIViewCacheState(cachedView);
            if (cachedView.ref <= 1) {
                try {
                    this.disposeUIView(pathName);
                } catch (error) {
                    console.error('[UIManager] failed to clear cached UI', pathName, error);
                }
            }
        });
    }

    private disposeUIView(pathName: string): void {
        const cachedView = this.uiMap.get(pathName);
        if (!cachedView) {
            return;
        }

        if (this.uiMap.get(pathName) === cachedView) {
            this.uiMap.delete(pathName);
        }
        try {
            cachedView.children.slice().forEach(view => {
                let reference: UIViewPrefabReference | null = null;
                try {
                    if (cc.isValid(view, true)) {
                        reference = view.getComponent(UIViewPrefabReference);
                        view.active = false;
                        view.destroy();
                    }
                } finally {
                    reference?.release();
                }
            });
        } finally {
            cachedView.children.length = 0;
            cachedView.child = undefined;
            cachedView.ref = 1;
            if (cc.isValid(cachedView.prefab, true)) {
                cachedView.prefab.decRef();
            }
        }
    }

    public GetUIView(pathName: string): cc.Node | undefined {
        const cachedView = this.uiMap.get(pathName);
        if (cachedView) {
            this.syncUIViewCacheState(cachedView);
        }
        return cachedView && cachedView.ref > 1 ? cachedView.child : undefined;
    }

    /** 返回 UI 缓存中仍被追踪的实例，供 UIUtil 执行栈查询。 */
    public getUIViewStackSnapshot(): Array<{ pathName: string; node: cc.Node }> {
        const views: Array<{ pathName: string; node: cc.Node }> = [];
        this.uiMap.forEach((cachedView, pathName) => {
            this.syncUIViewCacheState(cachedView);
            cachedView.children.forEach(node => views.push({ pathName, node }));
        });
        return views;
    }

    /** 将仍被缓存追踪的实例设为指定路径的当前节点。 */
    public setCurrentUIViewNode(pathName: string, node: cc.Node): boolean {
        const cachedView = this.uiMap.get(pathName);
        if (!cachedView || cachedView.ref <= 1 || !cachedView.children.includes(node) || !cc.isValid(node, true)) {
            return false;
        }

        cachedView.child = node;
        return true;
    }

    public removeAllUI() {
        this.clearPopupQueue();
        try {
            Array.from(this.uiMap.keys()).forEach(pathName => {
                this.disposeUIView(pathName);
            });
        } finally {
            this.resetViewCache();
        }
    }

    protected onDestroy(): void {
        EventManager.getInstance().off(UIControllerName.UIController_prepareSDKExit, this.onPrepareSDKExit, this);
        this.removeAllUI();
    }

    private onPrepareSDKExit(): void {
        this.exitStarted = true;
        this.clearPopupQueue();
    }
}
