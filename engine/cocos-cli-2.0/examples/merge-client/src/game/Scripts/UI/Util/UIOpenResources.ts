import { ResManager } from '../../../FrameWork/manager/ResManager';
import { BundleName } from '../../Config/Constant';

interface UIAssetRequest {
    path: string;
    type: typeof cc.Asset;
    bundleName?: string;
}

/** 一次界面打开所持有的资源；成功后交给界面，失败或取消时统一归还。 */
export default class UIOpenResources {
    private readonly releases: Array<() => void> = [];
    private readonly assets = new Map<string, Promise<cc.Asset>>();
    private disposed = false;
    private readonly manager = ResManager.Instance;

    public constructor(private readonly onDispose?: () => void) {}

    public get isReleased(): boolean {
        return this.disposed;
    }

    public async loadAsset(request: UIAssetRequest): Promise<cc.Asset> {
        if (this.disposed) throw new Error('UI resource preparation cancelled');
        const bundleName = request.bundleName || BundleName.BundleMain;
        const key = `${bundleName}:${request.path}:${cc.js.getClassName(request.type)}`;
        let pending = this.assets.get(key);
        if (!pending) {
            pending = this.loadOwnedAsset({ ...request, bundleName });
            this.assets.set(key, pending);
        }
        return pending;
    }

    public async loadPrefab(path: string): Promise<cc.Prefab> {
        return (await this.loadAsset({ path, type: cc.Prefab })) as cc.Prefab;
    }

    private async loadOwnedAsset(request: UIAssetRequest): Promise<cc.Asset> {
        const asset = await this.manager.IE_GetAsset(
            request.bundleName || BundleName.BundleMain,
            request.path,
            request.type,
        );
        if (this.disposed) throw new Error('UI resource preparation cancelled');
        if (!asset || !cc.isValid(asset, true)) throw new Error(`cannot prepare UI asset: ${request.path}`);
        asset.addRef();
        this.releases.push(() => {
            if (cc.isValid(asset)) asset.decRef();
        });
        return asset;
    }

    public release(): void {
        if (this.disposed) return;
        this.disposed = true;
        for (const release of this.releases.splice(0).reverse()) {
            try {
                release();
            } catch (error) {
                console.error('[UIOpenResources] release failed', error);
            }
        }
        this.assets.clear();
        this.onDispose?.();
    }

    public cancel(): void {
        this.release();
    }
}

export class UIOpenResourceOwner extends cc.Component {
    private resources?: UIOpenResources;

    public retain(resources: UIOpenResources): void {
        this.resources = resources;
    }

    protected onDestroy(): void {
        this.resources?.release();
        this.resources = undefined;
    }
}
