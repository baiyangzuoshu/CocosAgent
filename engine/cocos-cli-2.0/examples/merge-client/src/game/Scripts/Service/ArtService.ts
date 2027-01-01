import { ResManager } from '../../FrameWork/manager/ResManager';
import { ArtPath } from '../Config/ArtPath';
import { BundleName } from '../Config/Constant';

export type ArtName = keyof typeof ArtPath;
export type ArtConfig = Readonly<(typeof ArtPath)[ArtName]>;

export interface ArtPrefabReference {
    readonly prefab: cc.Prefab;
    readonly released: boolean;
    release(): void;
}

export interface ArtPrefabLoadOptions {
    name: string;
    owner: cc.Component;
}

export default class ArtService extends cc.Component {
    public getConfig<T extends ArtName>(name: T): Readonly<(typeof ArtPath)[T]> {
        return ArtPath[name];
    }

    public findConfig(name: string): ArtConfig | undefined {
        if (!Object.prototype.hasOwnProperty.call(ArtPath, name)) {
            return undefined;
        }
        return ArtPath[name as ArtName];
    }

    public async loadPrefab(options: ArtPrefabLoadOptions): Promise<ArtPrefabReference | null> {
        const config = this.findConfig(options.name);
        if (!config) {
            console.warn('[ArtHelpManager] unknown resource', options.name);
            return null;
        }
        if (!this.isOwnerValid(options.owner) || ResManager.Instance?.isExiting) {
            return null;
        }
        try {
            const prefab = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                config.path,
                cc.Prefab,
            )) as cc.Prefab;
            if (!prefab || !this.isOwnerValid(options.owner) || ResManager.Instance?.isExiting) {
                return null;
            }
            prefab.addRef();
            let released = false;
            return {
                prefab,
                get released(): boolean {
                    return released;
                },
                release(): void {
                    if (released) return;
                    released = true;
                    prefab.decRef();
                },
            };
        } catch (error) {
            console.error('[ArtHelpManager] failed to load prefab', options.name, config.path, error);
            return null;
        }
    }

    public preload(names: readonly string[], owner: cc.Component): Promise<Array<ArtPrefabReference | null>> {
        return Promise.all(names.map(name => this.loadPrefab({ name, owner })));
    }

    private isOwnerValid(owner: cc.Component): boolean {
        return cc.isValid(owner, true) && cc.isValid(owner.node, true);
    }
}
