import { ResManager } from '../../FrameWork/manager/ResManager';
import { EventManager } from '../../FrameWork/manager/EventManager';
import { UIControllerName } from '../Config/UIEventName';
import { BundleName } from '../Config/Constant';

export default class MainAsset extends cc.Component {
    private prefabMap: { [path: string]: cc.Prefab } = {};
    private loadingMap: { [path: string]: Promise<cc.Prefab | null> | undefined } = {};
    private preloadedPrefabMap: { [path: string]: cc.Prefab } = {};
    private preloadVersion = 0;
    private exitStarted = false;

    protected onLoad(): void {
        EventManager.getInstance().on(UIControllerName.UIController_prepareSDKExit, this.onPrepareSDKExit, this);
    }

    protected onDestroy(): void {
        EventManager.getInstance().off(UIControllerName.UIController_prepareSDKExit, this.onPrepareSDKExit, this);
        this.exitStarted = true;
        this.releaseAllPrefabs();
    }

    public async registerPrefab(path: string): Promise<cc.Prefab | null> {
        if (this.isExiting() || !path || !this.node || !this.node.isValid || !this.prefabMap || !this.loadingMap) {
            return null;
        }

        const prefab = this.prefabMap[path];
        if (prefab) {
            return prefab;
        }

        const loadedPrefab = await this.loadPrefabAsset(path);
        if (this.isExiting() || !loadedPrefab || !this.node || !this.node.isValid) {
            return null;
        }

        if (!this.prefabMap[path]) {
            loadedPrefab.addRef();
            this.prefabMap[path] = loadedPrefab;
        }
        return this.prefabMap[path];
    }

    public async preloadPrefab(path: string): Promise<cc.Prefab | null> {
        if (
            this.isExiting() ||
            !path ||
            !this.node ||
            !this.node.isValid ||
            !this.preloadedPrefabMap ||
            !this.loadingMap
        ) {
            return null;
        }

        const cachedPrefab = this.preloadedPrefabMap[path];
        if (cachedPrefab) {
            return cachedPrefab;
        }

        const preloadVersion = this.preloadVersion;
        const loadedPrefab = await this.loadPrefabAsset(path);
        if (
            this.isExiting() ||
            !loadedPrefab ||
            preloadVersion !== this.preloadVersion ||
            !this.node ||
            !this.node.isValid
        ) {
            return null;
        }

        if (!this.preloadedPrefabMap[path]) {
            loadedPrefab.addRef();
            this.preloadedPrefabMap[path] = loadedPrefab;
        }
        return this.preloadedPrefabMap[path];
    }

    public async getPrefab(path: string): Promise<cc.Prefab | null> {
        if (this.isExiting() || !path || !this.node || !this.node.isValid || !this.prefabMap) {
            return null;
        }

        if (this.prefabMap[path]) {
            return this.prefabMap[path];
        }

        return this.registerPrefab(path);
    }

    public releasePreloadedPrefabs(): void {
        this.preloadVersion++;
        const paths = Object.keys(this.preloadedPrefabMap);
        for (const path of paths) {
            const prefab = this.preloadedPrefabMap[path];
            if (prefab) {
                prefab.decRef();
            }
            delete this.preloadedPrefabMap[path];
        }
    }

    private loadPrefabAsset(path: string): Promise<cc.Prefab | null> {
        if (this.loadingMap[path]) {
            return this.loadingMap[path];
        }

        const loadingMap = this.loadingMap;
        const loadingPromise = Promise.resolve()
            .then(() => ResManager.Instance.IE_GetAsset(BundleName.BundleMain, path, cc.Prefab))
            .then(asset => asset as cc.Prefab)
            .catch(error => {
                console.error('[MainAsset] load prefab failed', path, error);
                return null;
            });
        loadingMap[path] = loadingPromise;
        void loadingPromise.then(() => {
            if (loadingMap[path] === loadingPromise) {
                delete loadingMap[path];
            }
        });
        return loadingPromise;
    }

    private releaseAllPrefabs(): void {
        this.preloadVersion++;
        this.releasePrefabMap(this.prefabMap);
        this.releasePrefabMap(this.preloadedPrefabMap);
        this.loadingMap = {};
    }

    private releasePrefabMap(prefabMap: { [path: string]: cc.Prefab }): void {
        const paths = Object.keys(prefabMap);
        for (const path of paths) {
            const prefab = prefabMap[path];
            if (prefab) {
                prefab.decRef();
            }
            delete prefabMap[path];
        }
    }

    private isExiting(): boolean {
        return this.exitStarted || ResManager.Instance?.isExiting === true;
    }

    private onPrepareSDKExit(): void {
        this.exitStarted = true;
        this.releaseAllPrefabs();
    }
}
