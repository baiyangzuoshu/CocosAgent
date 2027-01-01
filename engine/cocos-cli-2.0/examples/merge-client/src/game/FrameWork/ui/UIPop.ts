import { UIComponent } from './UIComponent';
import { ResManager } from '../manager/ResManager';
import { UIManager } from '../manager/UIManager';
import { BundleName } from '../../Scripts/Config/Constant';
//弹窗基类
export default class UIPop extends UIComponent {
    private assetPaths: string[] = [];
    private loadedAssets: { [path: string]: cc.Prefab } = {};
    private assetRefCounts: { [path: string]: number } = {};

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
        this.adaptUI();
    }

    protected async registerPrefabs(paths: string[]): Promise<void> {
        await Promise.all(paths.map(path => this.loadPrefab(path)));
    }

    protected getPrefab(path: string): cc.Prefab | null {
        return this.loadedAssets[path] || null;
    }

    private async loadPrefab(path: string): Promise<cc.Prefab | null> {
        if (this.isClosing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) {
            return null;
        }
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            path,
            cc.Prefab,
        )) as cc.Prefab | null;
        if (this.isClosing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) {
            return null;
        }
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
            delete this.assetRefCounts[path];
            delete this.loadedAssets[path];
        }
    }

    protected playPopEnterAction(onComplete?: () => void): void {
        this.playEnterAction(onComplete, this.getPopActionNode());
    }

    protected playPopCloseAction(onComplete?: () => void): void {
        this.playCloseScaleAction(onComplete, this.getPopActionNode());
    }

    protected onDestroy(): void {
        this.isClosing = true;
        super.onDestroy();
        this.releaseAllPrefabs();
    }

    public closeSelf(cb: string = '', data?: unknown): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;

        const close = () => {
            if ('' !== cb) {
                this.emitUI(cb, data);
            }
            UIManager.Instance.DestroyUIView(this.uiPath);
        };

        this.playPopCloseAction(close);
    }

    protected getPopActionNode(): cc.Node {
        return this.node;
    }
}
