import { ResManager } from '../../FrameWork/manager/ResManager';
import { BundleName } from '../Config/Constant';
import { ArtPath } from '../Config/ArtPath';

type PooledEffectNode = cc.Node & {
    __gameBoardEffectPoolKey?: string;
    __gameBoardEffectForceStop?: () => void;
    __gameBoardEffectAllowWhenDisabled?: boolean | 'always';
};
type GetPooledEffectOptions = {
    prefabPath: string;
    parent?: cc.Node;
    bundleName?: string;
    allowWhenDisabled?: boolean | 'always';
};
type PreloadEffectOptions = {
    count?: number;
    bundleName?: string;
    retain?: boolean;
};

export default class GameBoardEffectPool {
    private constructor() {}
    private static prefabs: Map<
        string,
        { prefab: cc.Prefab; retain: boolean; lastUsedAt: number; idleRelease: boolean }
    > = new Map();
    private static pools: Map<string, cc.NodePool> = new Map();
    private static loadingPrefabs: Map<string, { promise?: Promise<cc.Prefab | undefined>; retain: boolean }> =
        new Map();
    private static activeNodes: Set<PooledEffectNode> = new Set();
    private static effectsDisabled = false;
    private static releaseVersion = 0;
    private static modeVersion = 0;
    private static readonly idleReleaseMs = 30000;
    // The shared loading UI owns this effect and must survive reduced-mode sweeps.
    private static readonly modeReleaseIgnoredPrefabPaths = new Set<string>([ArtPath['FX_loding'].path]);
    private static readonly modeReleaseIgnoredPrefabNodeNames = new Set<string>([
        ArtPath['FX_loding'].path.slice(ArtPath['FX_loding'].path.lastIndexOf('/') + 1),
    ]);

    private static isModeReleaseIgnoredPath(prefabPath: string): boolean {
        return GameBoardEffectPool.modeReleaseIgnoredPrefabPaths.has(prefabPath);
    }

    private static isModeReleaseIgnoredKey(key: string): boolean {
        const path = key.slice(key.indexOf(':') + 1);
        return GameBoardEffectPool.isModeReleaseIgnoredPath(path);
    }

    private static isModeReleaseIgnoredNode(node: cc.Node): boolean {
        const poolKey = (node as PooledEffectNode).__gameBoardEffectPoolKey;
        if (poolKey && GameBoardEffectPool.isModeReleaseIgnoredKey(poolKey)) {
            return true;
        }

        return GameBoardEffectPool.modeReleaseIgnoredPrefabNodeNames.has(node.name);
    }

    private static isLowFrequencyEffect(prefabPath: string): boolean {
        return prefabPath === ArtPath['FX_qipaogoumai'].path || prefabPath === ArtPath['FX_cangkuguangq'].path;
    }

    public static releaseIdlePrefabs(): void {
        GameBoardEffectPool.pruneInvalidActiveNodes();
        const now = Date.now();
        const activeNodes = Array.from(GameBoardEffectPool.activeNodes);
        GameBoardEffectPool.prefabs.forEach((entry, key) => {
            if (
                GameBoardEffectPool.isModeReleaseIgnoredKey(key) ||
                !entry.idleRelease ||
                entry.retain ||
                now - entry.lastUsedAt < GameBoardEffectPool.idleReleaseMs ||
                GameBoardEffectPool.loadingPrefabs.has(key)
            ) {
                return;
            }
            if (activeNodes.some(node => node.__gameBoardEffectPoolKey === key)) {
                return;
            }
            GameBoardEffectPool.pools.get(key)?.clear();
            GameBoardEffectPool.pools.delete(key);
            GameBoardEffectPool.releasePrefabByKey(key);
            GameBoardEffectPool.prefabs.delete(key);
        });
    }

    private static getPoolKey(prefabPath: string, bundleName: string) {
        return `${bundleName}:${prefabPath}`;
    }

    private static getPoolByKey(key: string) {
        let pool = GameBoardEffectPool.pools.get(key);
        if (!pool) {
            pool = new cc.NodePool();
            GameBoardEffectPool.pools.set(key, pool);
        }
        return pool;
    }

    private static async loadPrefab(prefabPath: string, bundleName: string, retain = false) {
        const key = GameBoardEffectPool.getPoolKey(prefabPath, bundleName);
        const keepForModeChanges = retain || GameBoardEffectPool.isModeReleaseIgnoredPath(prefabPath);
        const cachedPrefab = GameBoardEffectPool.prefabs.get(key);
        if (cachedPrefab) {
            cachedPrefab.retain = cachedPrefab.retain || keepForModeChanges;
            cachedPrefab.lastUsedAt = Date.now();
            return cachedPrefab.prefab;
        }

        const loading = GameBoardEffectPool.loadingPrefabs.get(key);
        if (loading) {
            loading.retain = loading.retain || keepForModeChanges;
            return loading.promise;
        }

        const version = GameBoardEffectPool.releaseVersion;
        const modeVersion = GameBoardEffectPool.modeVersion;
        const loadingState = {
            promise: undefined as Promise<cc.Prefab | undefined> | undefined,
            retain: keepForModeChanges,
        };
        const loadPromise = ResManager.Instance.IE_GetAsset(bundleName, prefabPath, cc.Prefab)
            .then(prefab => {
                const loadedPrefab = prefab as cc.Prefab;
                const current =
                    version === GameBoardEffectPool.releaseVersion &&
                    (loadingState.retain || modeVersion === GameBoardEffectPool.modeVersion);
                if (loadedPrefab && current) {
                    loadedPrefab.addRef();
                    GameBoardEffectPool.prefabs.set(key, {
                        prefab: loadedPrefab,
                        retain: loadingState.retain,
                        lastUsedAt: Date.now(),
                        idleRelease: GameBoardEffectPool.isLowFrequencyEffect(prefabPath),
                    });
                }
                if (GameBoardEffectPool.loadingPrefabs.get(key) === loadingState) {
                    GameBoardEffectPool.loadingPrefabs.delete(key);
                }
                return current ? loadedPrefab : undefined;
            })
            .catch(() => {
                if (GameBoardEffectPool.loadingPrefabs.get(key) === loadingState) {
                    GameBoardEffectPool.loadingPrefabs.delete(key);
                }
                return undefined;
            });
        loadingState.promise = loadPromise;
        GameBoardEffectPool.loadingPrefabs.set(key, loadingState);
        return loadPromise;
    }

    private static stopAnimation(node: cc.Node) {
        const anim = node.getComponent(cc.Animation);
        if (anim) {
            anim.stop();
        }
        node.children.forEach(child => GameBoardEffectPool.stopAnimation(child));
    }

    private static stopTweens(node: cc.Node) {
        cc.Tween.stopAllByTarget(node);
        node.children.forEach(child => GameBoardEffectPool.stopTweens(child));
    }

    private static stopParticles(node: cc.Node, reset = false) {
        node.getComponentsInChildren(cc.ParticleSystem).forEach(ps => {
            ps.stopSystem();
            if (reset) {
                ps.resetSystem();
            }
        });
    }

    private static resetNode(node: cc.Node) {
        GameBoardEffectPool.stopAnimation(node);
        GameBoardEffectPool.stopTweens(node);
        GameBoardEffectPool.stopParticles(node, true);
        node.active = true;
        node.opacity = 255;
        node.setPosition(0, 0);
        node.setScale(1, 1);
        node.angle = 0;
    }

    public static isEffectsDisabled() {
        return GameBoardEffectPool.effectsDisabled;
    }

    public static setEffectsDisabled(disabled: boolean, clearResources = true) {
        GameBoardEffectPool.effectsDisabled = disabled;
        if (disabled) {
            // Runtime downgrades only change the gate and invalidate pending loads.
            GameBoardEffectPool.modeVersion++;
            if (!clearResources) {
                return;
            }
            GameBoardEffectPool.stopAllActive(undefined, true, true);
            GameBoardEffectPool.pools.forEach((pool, key) => {
                if (!GameBoardEffectPool.isModeReleaseIgnoredKey(key)) {
                    pool.clear();
                    GameBoardEffectPool.pools.delete(key);
                }
            });
            GameBoardEffectPool.prefabs.forEach((entry, key) => {
                if (!entry.retain && !GameBoardEffectPool.isModeReleaseIgnoredKey(key)) {
                    entry.prefab.decRef();
                    GameBoardEffectPool.prefabs.delete(key);
                }
            });
            GameBoardEffectPool.loadingPrefabs.forEach((entry, key) => {
                if (!entry.retain && !GameBoardEffectPool.isModeReleaseIgnoredKey(key)) {
                    GameBoardEffectPool.loadingPrefabs.delete(key);
                }
            });
            GameBoardEffectPool.stopLegacySceneEffects();
        }
    }

    public static isRetainedEffect(node: cc.Node) {
        return (
            (node as PooledEffectNode).__gameBoardEffectAllowWhenDisabled === 'always' ||
            GameBoardEffectPool.isModeReleaseIgnoredNode(node)
        );
    }

    public static setForceStopCallback(node: cc.Node | undefined, callback?: () => void) {
        if (!node || !cc.isValid(node)) {
            return;
        }
        (node as PooledEffectNode).__gameBoardEffectForceStop = callback;
    }

    private static destroyActiveNode(node: PooledEffectNode) {
        GameBoardEffectPool.activeNodes.delete(node);
        node.__gameBoardEffectForceStop = undefined;
        if (!cc.isValid(node)) {
            return;
        }
        GameBoardEffectPool.stopAnimation(node);
        GameBoardEffectPool.stopTweens(node);
        GameBoardEffectPool.stopParticles(node);
        node.removeFromParent(false);
        node.destroy();
    }

    private static pruneInvalidActiveNodes() {
        GameBoardEffectPool.activeNodes.forEach(node => {
            if (!cc.isValid(node)) {
                GameBoardEffectPool.activeNodes.delete(node);
            }
        });
    }

    private static stopAllActive(poolKey?: string, invokeCallbacks = true, preserveRetained = false) {
        const nodes = Array.from(GameBoardEffectPool.activeNodes).filter(
            node =>
                (!poolKey || node.__gameBoardEffectPoolKey === poolKey) &&
                (!preserveRetained || !GameBoardEffectPool.isRetainedEffect(node)),
        );
        nodes.forEach(node => {
            const forceStop = node.__gameBoardEffectForceStop;
            node.__gameBoardEffectForceStop = undefined;
            if (forceStop && invokeCallbacks) {
                try {
                    forceStop();
                } catch {
                    // Resource cleanup must continue even if a presentation callback fails.
                }
            }
            // A force-stop callback may return the node itself. Only destroy it here
            // when the callback did not already remove it from the active set.
            if (GameBoardEffectPool.activeNodes.has(node)) {
                GameBoardEffectPool.destroyActiveNode(node);
            }
        });
    }

    private static stopLegacySceneEffects() {
        const scene = cc.director.getScene();
        if (!scene || !cc.isValid(scene)) {
            return;
        }
        const stop = (node: cc.Node) => {
            if (!node || !cc.isValid(node)) {
                return;
            }
            if (GameBoardEffectPool.isRetainedEffect(node)) {
                return;
            }
            if (node.name.indexOf('FX_') === 0) {
                GameBoardEffectPool.stopAnimation(node);
                GameBoardEffectPool.stopTweens(node);
                GameBoardEffectPool.stopParticles(node);
                node.removeFromParent(false);
                node.destroy();
                return;
            }
            node.children.slice().forEach(stop);
        };
        stop(scene);
    }

    public static async preload(prefabPath: string, options: PreloadEffectOptions = {}) {
        const { count = 1, bundleName = BundleName.BundleMain, retain = false } = options;
        if (
            (GameBoardEffectPool.effectsDisabled && !GameBoardEffectPool.isModeReleaseIgnoredPath(prefabPath)) ||
            ResManager.Instance?.isExiting
        ) {
            return;
        }
        const version = GameBoardEffectPool.releaseVersion;
        const prefab = await GameBoardEffectPool.loadPrefab(prefabPath, bundleName, retain);
        if (!prefab || GameBoardEffectPool.effectsDisabled || version !== GameBoardEffectPool.releaseVersion) {
            return;
        }

        const key = GameBoardEffectPool.getPoolKey(prefabPath, bundleName);
        const pool = GameBoardEffectPool.getPoolByKey(key);
        const missingCount = Math.max(0, count - pool.size());
        for (let i = 0; i < missingCount; i++) {
            const node = cc.instantiate(prefab) as PooledEffectNode;
            node.__gameBoardEffectPoolKey = key;
            node.active = false;
            pool.put(node);
        }
    }

    public static async get(data: GetPooledEffectOptions) {
        const { prefabPath, parent, bundleName = BundleName.BundleMain } = data;
        const allowWhenDisabled = GameBoardEffectPool.isModeReleaseIgnoredPath(prefabPath)
            ? 'always'
            : (data.allowWhenDisabled ?? false);
        if (ResManager.Instance?.isExiting || (GameBoardEffectPool.effectsDisabled && !allowWhenDisabled)) {
            return undefined;
        }
        const version = GameBoardEffectPool.releaseVersion;
        const modeVersion = GameBoardEffectPool.modeVersion;
        GameBoardEffectPool.pruneInvalidActiveNodes();
        const key = GameBoardEffectPool.getPoolKey(prefabPath, bundleName);
        const pool = GameBoardEffectPool.getPoolByKey(key);
        let node = pool.size() > 0 ? (pool.get() as PooledEffectNode) : undefined;
        if (!node || !cc.isValid(node)) {
            const prefab = await GameBoardEffectPool.loadPrefab(prefabPath, bundleName, allowWhenDisabled === 'always');
            if (
                !prefab ||
                version !== GameBoardEffectPool.releaseVersion ||
                (allowWhenDisabled !== 'always' && modeVersion !== GameBoardEffectPool.modeVersion) ||
                (GameBoardEffectPool.effectsDisabled && !allowWhenDisabled)
            ) {
                return undefined;
            }
            node = cc.instantiate(prefab) as PooledEffectNode;
        }

        if (GameBoardEffectPool.effectsDisabled && !allowWhenDisabled) {
            if (node && cc.isValid(node)) {
                node.__gameBoardEffectPoolKey = key;
                GameBoardEffectPool.put(node);
            }
            return undefined;
        }

        node.__gameBoardEffectPoolKey = key;
        node.__gameBoardEffectForceStop = undefined;
        node.__gameBoardEffectAllowWhenDisabled = allowWhenDisabled;
        const entry = GameBoardEffectPool.prefabs.get(key);
        if (entry) {
            entry.lastUsedAt = Date.now();
            if (allowWhenDisabled === 'always') entry.retain = true;
        }
        GameBoardEffectPool.resetNode(node);
        if (parent && cc.isValid(parent)) {
            parent.addChild(node);
        }
        GameBoardEffectPool.activeNodes.add(node);
        return node;
    }

    public static put(node?: cc.Node) {
        if (!node || !cc.isValid(node)) {
            return;
        }

        if (ResManager.Instance?.isExiting) {
            GameBoardEffectPool.destroyActiveNode(node as PooledEffectNode);
            return;
        }

        const pooledNode = node as PooledEffectNode;
        GameBoardEffectPool.activeNodes.delete(pooledNode);
        pooledNode.__gameBoardEffectForceStop = undefined;
        if (GameBoardEffectPool.effectsDisabled && !pooledNode.__gameBoardEffectAllowWhenDisabled) {
            GameBoardEffectPool.destroyActiveNode(pooledNode);
            return;
        }
        const key = pooledNode.__gameBoardEffectPoolKey;
        if (!key) {
            node.destroy();
            return;
        }

        GameBoardEffectPool.stopAnimation(node);
        GameBoardEffectPool.stopTweens(node);
        GameBoardEffectPool.stopParticles(node);
        node.active = false;
        node.opacity = 255;
        node.setPosition(0, 0);
        node.setScale(1, 1);
        node.angle = 0;
        node.removeFromParent(false);
        GameBoardEffectPool.getPoolByKey(key).put(node);
        const entry = GameBoardEffectPool.prefabs.get(key);
        if (entry) entry.lastUsedAt = Date.now();
    }

    public static clear(prefabPath?: string, bundleName = BundleName.BundleMain) {
        GameBoardEffectPool.releaseVersion++;
        if (prefabPath) {
            const key = GameBoardEffectPool.getPoolKey(prefabPath, bundleName);
            GameBoardEffectPool.stopAllActive(key, false);
            GameBoardEffectPool.pools.get(key)?.clear();
            GameBoardEffectPool.pools.delete(key);
            GameBoardEffectPool.releasePrefabByKey(key);
            GameBoardEffectPool.prefabs.delete(key);
            GameBoardEffectPool.loadingPrefabs.delete(key);
            return;
        }

        GameBoardEffectPool.stopAllActive(undefined, false);
        GameBoardEffectPool.pools.forEach(pool => pool.clear());
        GameBoardEffectPool.pools.clear();
        GameBoardEffectPool.prefabs.forEach(entry => {
            entry.prefab.decRef();
        });
        GameBoardEffectPool.prefabs.clear();
        GameBoardEffectPool.loadingPrefabs.clear();
    }

    private static releasePrefabByKey(key: string) {
        const prefab = GameBoardEffectPool.prefabs.get(key);
        if (prefab) {
            prefab.prefab.decRef();
        }
    }
}
