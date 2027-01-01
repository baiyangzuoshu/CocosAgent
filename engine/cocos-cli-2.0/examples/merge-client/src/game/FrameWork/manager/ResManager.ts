import { UIControllerName } from '../../Scripts/Config/UIEventName';
import { EventManager } from './EventManager';

export class ResManager extends cc.Component {
    public static Instance: ResManager;
    private exiting = false;
    public static getInstance(): ResManager {
        return ResManager.Instance;
    }

    onLoad() {
        ResManager.Instance = this;
    }

    public get isExiting(): boolean {
        return this.exiting;
    }

    public beginExit(): void {
        if (this.exiting) return;
        this.exiting = true;
    }

    private async IE_LoadBundle(bundleName: string) {
        if (this.exiting) return null;
        return new Promise((resolve, reject) => {
            cc.assetManager.loadBundle(bundleName, (err, bundleData) => {
                if (this.exiting) {
                    resolve(null);
                    return;
                }
                if (err) {
                    console.error(err);
                    reject(null);
                    return;
                } else {
                    resolve(bundleData);
                    return;
                }
            });
        });
    }

    private async IE_LoadAllAssetsInBundle(bundle: cc.AssetManager.Bundle, assetType: typeof cc.Asset) {
        if (this.exiting) return null;
        return new Promise((resolve, reject) => {
            bundle.loadDir('', assetType, (err, infos) => {
                if (this.exiting) {
                    resolve(null);
                    return;
                }
                if (err) {
                    reject(err);
                    return;
                } else {
                    resolve(infos);
                }
            });
        });
    }

    private async IE_LoadAssetInBundle(bundle: cc.AssetManager.Bundle, assetName: string, assetType: typeof cc.Asset) {
        if (this.exiting) return null;
        return new Promise((resolve, reject) => {
            if (!bundle || !assetName) {
                const bundleName = bundle?.name || '<unknown>';
                const error = new Error(
                    `[ResManager] Invalid asset request: bundle=${bundleName}, asset=${String(assetName)}`,
                );
                console.error(error);
                reject(error);
                return;
            }
            bundle.load(assetName, assetType, (err, assetData) => {
                if (this.exiting) {
                    resolve(null);
                    return;
                }
                if (err) {
                    reject(err);
                    console.error('asset error', err);
                    EventManager.getInstance().emit(UIControllerName.UIController_uiCommonTip, {
                        text: '下载资源失败，请检查网络!',
                    });
                    return;
                } else {
                    resolve(assetData);
                }
            });
        });
    }

    private async IE_LoadSceneInBundle(bundle: cc.AssetManager.Bundle, sceneName: string) {
        if (this.exiting) return null;
        return new Promise((resolve, reject) => {
            bundle.loadScene(sceneName, (err, sceneData) => {
                if (this.exiting) {
                    resolve(null);
                    return;
                }
                if (err) {
                    reject(err);
                    return;
                } else {
                    resolve(sceneData);
                    return;
                }
            });
        });
    }

    public async IE_LoadBundleAndAllAssets(bundleName: string, assetType: typeof cc.Asset) {
        if (this.exiting) return null;
        const bundle: cc.AssetManager.Bundle = (await this.IE_LoadBundle(bundleName)) as cc.AssetManager.Bundle;
        if (!bundle || this.exiting) {
            return null;
        }

        await this.IE_LoadAllAssetsInBundle(bundle, assetType);
    }

    public async IE_GetScene(bundleName: string, scenePath: string) {
        if (this.exiting) return null;
        let bundle: cc.AssetManager.Bundle = cc.assetManager.getBundle(bundleName);

        if (bundle === null) {
            bundle = (await this.IE_LoadBundle(bundleName)) as cc.AssetManager.Bundle;
            if (!bundle || this.exiting) {
                return;
            }
        }

        if (this.exiting) return null;

        const sceneData = (await this.IE_LoadSceneInBundle(bundle, scenePath)) as unknown;
        return sceneData;
    }

    public async IE_GetAsset(bundleName: string, assetPath: string, assetType: typeof cc.Asset) {
        if (this.exiting) return null;
        if (!bundleName || !assetPath) {
            console.error(
                `[ResManager] Invalid asset request: bundle=${String(bundleName)}, asset=${String(assetPath)}`,
            );
            return;
        }
        let bundle: cc.AssetManager.Bundle = cc.assetManager.getBundle(bundleName);
        if (bundle === null) {
            bundle = (await this.IE_LoadBundle(bundleName)) as cc.AssetManager.Bundle;
            if (this.exiting) return null;
            if (!bundle) {
                console.error(`bundle load err: ${bundleName}`);
                return;
            }
        }
        if (this.exiting) return null;
        let assetData = bundle.get(assetPath, assetType);
        if (assetData) {
            return Promise.resolve(assetData).then(asset => (this.exiting ? null : asset)); // 修改了没有返回资源的bug
        }
        assetData = (await this.IE_LoadAssetInBundle(bundle, assetPath, assetType)) as cc.Asset;
        return assetData;
    }

    public async IE_GetAssetsInBundleDir(
        bundleName: string,
        directoryPath: string,
        assetType: typeof cc.Asset,
    ): Promise<cc.Asset[]> {
        if (this.exiting) return [];

        let bundle: cc.AssetManager.Bundle = cc.assetManager.getBundle(bundleName);
        if (bundle === null) {
            bundle = (await this.IE_LoadBundle(bundleName)) as cc.AssetManager.Bundle;
            if (this.exiting || !bundle) return [];
        }

        if (this.exiting) return [];
        return new Promise((resolve, reject) => {
            bundle.loadDir(directoryPath, assetType, (error, assets) => {
                if (this.exiting) {
                    resolve([]);
                } else if (error) {
                    reject(error);
                } else {
                    resolve(assets || []);
                }
            });
        });
    }

    public ReleaseAsset(assetData: cc.Asset | null): void {
        if (this.exiting || !assetData) return;
        cc.assetManager.releaseAsset(assetData);
    }
}
