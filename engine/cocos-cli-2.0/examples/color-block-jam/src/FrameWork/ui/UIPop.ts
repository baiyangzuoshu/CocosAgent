import { UIComponent } from './UIComponent';
import { ResManager } from '../manager/ResManager';
import { UIManager } from '../manager/UIManager';
import { BundleName } from '../../Scripts/Constant';
//弹窗基类
export default class UIPop extends UIComponent {
    private assetPaths: string[] = [];
    private loadedAssets: Record<string, cc.Prefab> = {};
    private assetRefCounts: Record<string, number> = {};

    protected isClosing = false;
    private uiPath = '';

    init(uiName: string, enable = true) {
        this.uiPath = uiName;
        if (enable) {
            this.playPopEnterAction();
        }
    }

    onLoad(): void {
        super.onLoad();
    }

    protected playEnterAction(onComplete?: () => void, node: cc.Node = this.node): void {
        if (!cc.isValid(node)) {
            return;
        }
        const scale = node.scale;
        cc.Tween.stopAllByTarget(node);
        node.scale = 0.1;
        cc.tween(node)
            .to(0.15, { scale: scale * 1.05 })
            .to(0.15, { scale })
            .call(() => {
                onComplete?.();
            })
            .start();
    }

    protected playCloseScaleAction(onComplete?: () => void, node: cc.Node = this.node): void {
        if (!cc.isValid(node)) {
            return;
        }
        const scale = node.scale;
        cc.Tween.stopAllByTarget(node);
        cc.tween(node)
            .to(0.15, { scale: scale * 1.05 })
            .to(0.15, { scale: 0.1 })
            .call(() => {
                onComplete?.();
            })
            .start();
    }
    protected async registerPrefabs(paths: string[]): Promise<void> {
        await Promise.all(paths.map(path => this.loadPrefab(path)));
    }

    protected getPrefab(path: string): cc.Prefab | null {
        return this.loadedAssets[path] || null;
    }

    private async loadPrefab(path: string): Promise<cc.Prefab | null> {
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            path,
            cc.Prefab,
        )) as cc.Prefab | null;
        if (prefab) {
            prefab.addRef();
            if (this.assetRefCounts[path] === undefined) {
                this.assetPaths.push(path);
                this.assetRefCounts[path] = 0;
            }
            this.assetRefCounts[path] += 1;
            this.loadedAssets[path] = prefab;
        }
        return prefab;
    }

    private releaseAllPrefabs(): void {
        if (!this.assetPaths.length) {
            return;
        }

        const assetPaths = this.assetPaths.slice();
        this.assetPaths.length = 0;
        for (const path of assetPaths) {
            const prefab = this.loadedAssets[path];
            if (!prefab) {
                continue;
            }
            const refCount = this.assetRefCounts[path] || 0;
            for (let i = 0; i < refCount; i++) {
                prefab.decRef();
            }
            Reflect.deleteProperty(this.assetRefCounts, path);
            Reflect.deleteProperty(this.loadedAssets, path);
        }
    }

    protected playPopEnterAction(onComplete?: () => void): void {
        this.playEnterAction(onComplete, this.getPopActionNode());
    }

    protected playPopCloseAction(onComplete?: () => void): void {
        this.playCloseScaleAction(onComplete, this.getPopActionNode());
    }

    protected onDestroy(): void {
        super.onDestroy();
        this.releaseAllPrefabs();
    }

    public closeSelf(cb = ''): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;

        const close = () => {
            if (cb !== '') {
                this.emitUI(cb);
            }
            UIManager.Instance.DestroyUIView(this.uiPath);
        };

        this.playPopCloseAction(close);
    }

    protected getPopActionNode(): cc.Node {
        return this.node;
    }
}
