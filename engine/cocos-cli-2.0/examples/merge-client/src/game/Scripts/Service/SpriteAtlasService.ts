import { ResManager } from '../../FrameWork/manager/ResManager';
import { EventManager } from '../../FrameWork/manager/EventManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { BundleName, ServiceName, SpriteAtlasRoot } from '../Config/Constant';
import type { IJsonService } from './JsonService';
import { UIControllerName } from '../Config/UIEventName';
import { PlistConfig } from '../Config/PlistConfig';

export interface SpriteAtlasRetention {
    readonly documents: string[];
    release(): void;
}

export interface ISpriteAtlasService {
    readonly loadOrder: cc.SpriteAtlas;
    dispose(): void;
    loadItems1SpriteAtlas(): Promise<cc.SpriteAtlas | undefined>;
    loadItems2SpriteAtlas(): Promise<cc.SpriteAtlas | undefined>;
    loadItems3SpriteAtlas(): Promise<cc.SpriteAtlas | undefined>;
    loadItems4SpriteAtlas(mist2?: boolean): Promise<cc.SpriteAtlas | undefined>;
    loadItems5SpriteAtlas(): Promise<void>;
    loadOrderAtlas(): Promise<void>;
    loadSpriteAtlasByDocument(document: string): Promise<cc.SpriteAtlas | undefined>;
    loadSpriteAtlasesByDocuments(documents: string[]): Promise<void>;
    retainSpriteAtlasBatch(documents: string[]): Promise<SpriteAtlasRetention>;
    loadMrrwSpriteAtlas(): Promise<cc.SpriteAtlas | undefined>;
    getSpriteAtlas(document?: string): cc.SpriteAtlas | undefined;
    getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined;
    getSpriteFrame(key: string, document?: string): cc.SpriteFrame | undefined;
    loadOverviewSpriteFrameByName(name: string): Promise<cc.SpriteFrame | null>;
    getItemSpriteFrameByName(name: string): cc.SpriteFrame | null;
    getOverviewSpriteFrameByName(name: string): cc.SpriteFrame | null;
}

export default class SpriteAtlasService implements ISpriteAtlasService {
    public synitem1SpriteAtlas!: cc.SpriteAtlas;
    public synitem2SpriteAtlas!: cc.SpriteAtlas;
    public synitem3SpriteAtlas!: cc.SpriteAtlas;
    public synitem4SpriteAtlas!: cc.SpriteAtlas;
    public loadOrder!: cc.SpriteAtlas;
    private overviewSpriteFramesByName: { [name: string]: cc.SpriteFrame } = Object.create(null);
    private readonly overviewSpriteFrameLoadingMap: Map<string, Promise<cc.SpriteFrame | null>> = new Map();
    public mrrwSpriteAtlas!: cc.SpriteAtlas;
    private mrrwSpriteAtlasLoading?: Promise<cc.SpriteAtlas | undefined>;
    private readonly spriteAtlasMap: Map<string, cc.SpriteAtlas> = new Map();
    private readonly spriteAtlasLoadingMap: Map<string, Promise<cc.SpriteAtlas | undefined>> = new Map();
    private readonly activeRetentions = new Set<SpriteAtlasRetention>();
    private readonly pendingItemFrames = new Map<string, cc.SpriteFrame>();
    private loginItemAtlasLoad?: Promise<void>;
    private mist2AtlasLoad?: Promise<cc.SpriteAtlas | undefined>;
    private lazyItemAtlasLoad?: Promise<void>;
    private readonly lazyItemAtlas = {
        getSpriteFrame: (name: string): cc.SpriteFrame | null => this.getLazyItemFrame(name),
    };
    private exitStarted = false;
    private loadGeneration = 0;

    public constructor() {
        const eventManager = EventManager.getInstance();
        eventManager.off(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        eventManager.on(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
    }

    public dispose(): void {
        EventManager.getInstance().off(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.prepareSDKExit();
    }

    private prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.loadGeneration++;
        Array.from(this.activeRetentions).forEach(retention => retention.release());
        this.activeRetentions.clear();
        this.synitem1SpriteAtlas = null as unknown as cc.SpriteAtlas;
        this.synitem2SpriteAtlas = null as unknown as cc.SpriteAtlas;
        this.synitem3SpriteAtlas = null as unknown as cc.SpriteAtlas;
        this.synitem4SpriteAtlas = null as unknown as cc.SpriteAtlas;
        this.loadOrder = null as unknown as cc.SpriteAtlas;
        this.mrrwSpriteAtlas = null as unknown as cc.SpriteAtlas;
        this.overviewSpriteFramesByName = Object.create(null);
        this.overviewSpriteFrameLoadingMap.clear();
        this.mrrwSpriteAtlasLoading = undefined;
        this.spriteAtlasMap.clear();
        this.spriteAtlasLoadingMap.clear();
        this.pendingItemFrames.clear();
        this.loginItemAtlasLoad = undefined;
        this.mist2AtlasLoad = undefined;
        this.lazyItemAtlasLoad = undefined;
    }

    public async loadItems1SpriteAtlas() {
        if (this.exitStarted || ResManager.Instance?.isExiting) return this.synitem1SpriteAtlas;
        if (this.synitem1SpriteAtlas && cc.isValid(this.synitem1SpriteAtlas)) {
            return this.synitem1SpriteAtlas;
        }
        const generation = this.loadGeneration;
        const atlas = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            PlistConfig.synitem1.path,
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        if (generation !== this.loadGeneration || this.exitStarted || ResManager.Instance?.isExiting) return undefined;
        atlas.addRef();
        this.synitem1SpriteAtlas = atlas;
        return this.synitem1SpriteAtlas;
    }
    public async loadItems2SpriteAtlas() {
        if (this.exitStarted || ResManager.Instance?.isExiting) return this.synitem2SpriteAtlas;
        if (this.synitem2SpriteAtlas && cc.isValid(this.synitem2SpriteAtlas)) {
            return this.synitem2SpriteAtlas;
        }
        const generation = this.loadGeneration;
        const atlas = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            PlistConfig.synitem2.path,
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        if (generation !== this.loadGeneration || this.exitStarted || ResManager.Instance?.isExiting) return undefined;
        atlas.addRef();
        this.synitem2SpriteAtlas = atlas;
        return this.synitem2SpriteAtlas;
    }
    public async loadItems3SpriteAtlas() {
        if (this.exitStarted || ResManager.Instance?.isExiting) return this.synitem3SpriteAtlas;
        if (this.synitem3SpriteAtlas && cc.isValid(this.synitem3SpriteAtlas)) {
            return this.synitem3SpriteAtlas;
        }
        const generation = this.loadGeneration;
        const atlas = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            PlistConfig.synitem3.path,
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        if (generation !== this.loadGeneration || this.exitStarted || ResManager.Instance?.isExiting) return undefined;
        atlas.addRef();
        this.synitem3SpriteAtlas = atlas;
        return this.synitem3SpriteAtlas;
    }
    public async loadItems4SpriteAtlas(mist2 = false): Promise<cc.SpriteAtlas | undefined> {
        if (mist2) {
            if (this.exitStarted || ResManager.Instance?.isExiting) return undefined;
            // 地脉探宝与潮汐觅宝的帧名相同，独立保留，避免串入通用道具查找。
            const document = PlistConfig.synitem4_1.name;
            if (!this.mist2AtlasLoad) {
                this.mist2AtlasLoad = this.retainSpriteAtlasBatch([document]).then(
                    () => this.getSpriteAtlas(document),
                    (error: unknown) => {
                        this.mist2AtlasLoad = undefined;
                        throw error;
                    },
                );
            }
            return this.mist2AtlasLoad;
        }
        if (this.exitStarted || ResManager.Instance?.isExiting) return this.synitem4SpriteAtlas;
        if (this.synitem4SpriteAtlas && cc.isValid(this.synitem4SpriteAtlas)) {
            return this.synitem4SpriteAtlas;
        }
        const generation = this.loadGeneration;
        const atlas = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            PlistConfig.synitem4.path,
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        if (generation !== this.loadGeneration || this.exitStarted || ResManager.Instance?.isExiting) return undefined;
        atlas.addRef();
        this.synitem4SpriteAtlas = atlas;
        return this.synitem4SpriteAtlas;
    }
    public loadItems5SpriteAtlas(): Promise<void> {
        if (!this.loginItemAtlasLoad) {
            this.loginItemAtlasLoad = this.retainSpriteAtlasBatch([PlistConfig.synitem5.name]).then(
                () => undefined,
                (error: unknown) => {
                    this.loginItemAtlasLoad = undefined;
                    throw error;
                },
            );
        }
        return this.loginItemAtlasLoad;
    }
    public async loadOrderAtlas() {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        const generation = this.loadGeneration;
        const atlas = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            PlistConfig.juese.path,
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        if (generation !== this.loadGeneration || this.exitStarted || ResManager.Instance?.isExiting) return;
        this.loadOrder = atlas;
    }
    public async loadSpriteAtlasByDocument(document: string): Promise<cc.SpriteAtlas | undefined> {
        if (this.exitStarted || ResManager.Instance?.isExiting) {
            return undefined;
        }

        document = document.trim();
        if (!document) {
            return undefined;
        }

        const atlas = this.getSpriteAtlas(document);
        if (atlas && cc.isValid(atlas)) {
            return atlas;
        }

        const loading = this.spriteAtlasLoadingMap.get(document);
        if (loading) {
            return loading;
        }

        const generation = this.loadGeneration;
        const resourcePath = `${SpriteAtlasRoot}/${document}`;
        const promise = ResManager.Instance.IE_GetAsset(BundleName.BundleMain, resourcePath, cc.SpriteAtlas).then(
            asset => {
                if (generation !== this.loadGeneration || this.exitStarted || ResManager.Instance?.isExiting) {
                    return undefined;
                }
                this.spriteAtlasLoadingMap.delete(document);
                const loadedAtlas = asset as cc.SpriteAtlas;
                if (loadedAtlas && cc.isValid(loadedAtlas)) {
                    this.spriteAtlasMap.set(document, loadedAtlas);
                    return loadedAtlas;
                }
                return undefined;
            },
            () => {
                if (generation !== this.loadGeneration || this.exitStarted) {
                    return undefined;
                }
                this.spriteAtlasLoadingMap.delete(document);
                return undefined;
            },
        );
        this.spriteAtlasLoadingMap.set(document, promise);
        return promise;
    }
    public async loadSpriteAtlasesByDocuments(documents: string[]): Promise<void> {
        const uniqueDocuments = Array.from(
            new Set((documents || []).map(document => document.trim()).filter(document => !!document)),
        );
        await Promise.all(uniqueDocuments.map(document => this.loadSpriteAtlasByDocument(document)));
    }

    public async retainSpriteAtlasBatch(documents: string[]): Promise<SpriteAtlasRetention> {
        const uniqueDocuments = Array.from(
            new Set((documents || []).map(document => document.trim()).filter(document => !!document)),
        );
        if (uniqueDocuments.length === 0 || this.exitStarted || ResManager.Instance?.isExiting) {
            return { documents: [], release(): void {} };
        }
        const atlasMap = this.spriteAtlasMap;
        const activeRetentions = this.activeRetentions;
        const retained: Array<{ document: string; atlas: cc.SpriteAtlas }> = [];
        let released = false;
        let retention: SpriteAtlasRetention | undefined;
        // 捕获实际资产和缓存，不依赖 manager 销毁后仍保留组件字段。
        const release = () => {
            if (released) {
                return;
            }
            released = true;
            if (retention) activeRetentions.delete(retention);
            for (const item of retained) {
                if (cc.isValid(item.atlas)) {
                    item.atlas.decRef();
                }
                if (
                    atlasMap.get(item.document) === item.atlas &&
                    (item.atlas.refCount <= 0 || !cc.isValid(item.atlas))
                ) {
                    atlasMap.delete(item.document);
                }
            }
            retained.length = 0;
        };
        retention = { documents: uniqueDocuments, release };
        const activeRetention = retention;
        activeRetentions.add(activeRetention);
        let failed = false;
        let failure: unknown;
        await Promise.all(
            uniqueDocuments.map(async document => {
                try {
                    const atlas = await this.loadSpriteAtlasByDocument(document);
                    if (released || this.exitStarted || ResManager.Instance?.isExiting) {
                        return;
                    }
                    if (!atlas || !cc.isValid(atlas)) {
                        throw new Error(`cannot retain sprite atlas: ${document}`);
                    }

                    // 立即保留已就绪的图集，避免等待其他图集时被释放。
                    atlas.addRef();
                    retained.push({ document, atlas });
                } catch (error) {
                    if (!failed) {
                        failed = true;
                        failure = error;
                    }
                }
            }),
        );

        if (failed || released || this.exitStarted || ResManager.Instance?.isExiting) {
            // 全部分支完成后，按实际资产回滚本次取得的引用。
            release();
            if (failed) {
                throw failure;
            }
            return { documents: [], release };
        }
        return activeRetention;
    }

    public async loadMrrwSpriteAtlas() {
        if (this.exitStarted || ResManager.Instance?.isExiting) return this.mrrwSpriteAtlas;
        if (this.mrrwSpriteAtlas) {
            return this.mrrwSpriteAtlas;
        }
        if (!this.mrrwSpriteAtlasLoading) {
            const generation = this.loadGeneration;
            this.mrrwSpriteAtlasLoading = ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                PlistConfig.mrrw.path,
                cc.SpriteAtlas,
            ).then(
                asset => {
                    if (generation !== this.loadGeneration || this.exitStarted || ResManager.Instance?.isExiting) {
                        return undefined;
                    }
                    this.mrrwSpriteAtlas = asset as cc.SpriteAtlas;
                    this.mrrwSpriteAtlasLoading = undefined;
                    return this.mrrwSpriteAtlas;
                },
                err => {
                    if (generation !== this.loadGeneration) return undefined;
                    this.mrrwSpriteAtlasLoading = undefined;
                    throw err;
                },
            );
        }
        return this.mrrwSpriteAtlasLoading;
    }

    public getSpriteAtlas(document?: string): cc.SpriteAtlas | undefined {
        if (this.exitStarted || ResManager.Instance?.isExiting) {
            return undefined;
        }

        const atlasName = document || PlistConfig.synitem1.name;
        const dynamicAtlas = this.spriteAtlasMap.get(atlasName);
        if (dynamicAtlas && cc.isValid(dynamicAtlas)) {
            return dynamicAtlas;
        }

        // GCC ADVANCED 会重命名类字段，不能用 `${atlasName}SpriteAtlas` 反射访问。
        // 动态字符串仍然是原始字段名，压缩后会取不到 mrrwSpriteAtlas 等专用字段。
        switch (atlasName) {
            case PlistConfig.synitem1.name:
                return this.synitem1SpriteAtlas;
            case PlistConfig.synitem2.name:
                return this.synitem2SpriteAtlas;
            case PlistConfig.synitem3.name:
                return this.synitem3SpriteAtlas;
            case PlistConfig.synitem4.name:
                return this.synitem4SpriteAtlas;
            case PlistConfig.juese.name:
                return this.loadOrder;
            case PlistConfig.mrrw.name:
                return this.mrrwSpriteAtlas;
            default:
                return undefined;
        }
    }

    public getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        const atlas = this.getSpriteAtlas(document);
        if (!atlas && document === PlistConfig.synitem6.name && !this.exitStarted && !ResManager.Instance?.isExiting) {
            return this.lazyItemAtlas as Pick<cc.SpriteAtlas, 'getSpriteFrame'>;
        }
        return atlas;
    }

    private getLazyItemFrame(name: string): cc.SpriteFrame | null {
        const key = name.replace(/\.png$/, '');
        const atlas = this.getSpriteAtlas(PlistConfig.synitem6.name);
        if (atlas) return atlas.getSpriteFrame(key) || atlas.getSpriteFrame(`${key}.png`);
        if (this.exitStarted || ResManager.Instance?.isExiting) return null;
        let frame = this.pendingItemFrames.get(key);
        if (!frame) {
            frame = new cc.SpriteFrame();
            frame.name = key;
            frame.setRect(cc.rect(0, 0, 0, 0));
            frame.setOriginalSize(cc.size(0, 0));
            this.pendingItemFrames.set(key, frame);
        }
        if (!this.lazyItemAtlasLoad) this.lazyItemAtlasLoad = this.loadPendingItemFrames();
        return frame;
    }

    private async loadPendingItemFrames(): Promise<void> {
        const document = PlistConfig.synitem6.name;
        try {
            await this.retainSpriteAtlasBatch([document]);
            const atlas = this.getSpriteAtlas(document);
            if (!atlas) return;
            this.pendingItemFrames.forEach((pending, key) => {
                const frame = atlas.getSpriteFrame(key) || atlas.getSpriteFrame(`${key}.png`);
                // Cocos Sprite listens for the frame's load event while its texture is pending.
                if (frame && cc.isValid(pending)) {
                    pending.setTexture(
                        frame.getTexture(),
                        frame.getRect(),
                        frame.isRotated(),
                        frame.getOffset(),
                        frame.getOriginalSize(),
                    );
                }
            });
            this.pendingItemFrames.clear();
        } catch (error) {
            if (!this.exitStarted) cc.warn('[SpriteAtlasService] 道具图集加载失败', document, error);
        } finally {
            this.lazyItemAtlasLoad = undefined;
        }
    }

    public getSpriteFrame(key: string, document?: string): cc.SpriteFrame | undefined {
        if (this.exitStarted || ResManager.Instance?.isExiting) return undefined;
        const hasExplicitDocument = document !== undefined;
        const atlasName = document?.trim();
        if (hasExplicitDocument && !atlasName) {
            return undefined;
        }

        if (atlasName === PlistConfig.synitem6.name) return this.getLazyItemFrame(key) || undefined;
        const atlas = this.getSpriteAtlas(atlasName);
        if (atlas && cc.isValid(atlas)) {
            const spriteFrame = key.endsWith('.png')
                ? atlas.getSpriteFrame(key) || atlas.getSpriteFrame(key.slice(0, -4))
                : atlas.getSpriteFrame(key) || atlas.getSpriteFrame(`${key}.png`);
            if (spriteFrame) {
                return spriteFrame;
            }
        }

        if (hasExplicitDocument) {
            return undefined;
        }

        return this.getItemSpriteFrameByName(key) || undefined;
    }
    public async loadOverviewSpriteFrameByName(name: string): Promise<cc.SpriteFrame | null> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return null;
        const key = name.replace(/\.png$/i, '');
        if (!key) {
            return null;
        }

        const cachedFrame = this.getOverviewSpriteFrameByName(key);
        if (cachedFrame) {
            return cachedFrame;
        }

        const loading = this.overviewSpriteFrameLoadingMap.get(key);
        if (loading) {
            return loading;
        }

        const generation = this.loadGeneration;
        const promise = ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `${PlistConfig.overview.path}/${key}`,
            cc.SpriteFrame,
        ).then(
            asset => {
                if (generation !== this.loadGeneration) return null;
                this.overviewSpriteFrameLoadingMap.delete(key);
                if (this.exitStarted || ResManager.Instance?.isExiting) return null;
                const spriteFrame = asset instanceof cc.SpriteFrame && cc.isValid(asset) ? asset : null;
                if (spriteFrame) {
                    this.overviewSpriteFramesByName[key] = spriteFrame;
                }
                return spriteFrame;
            },
            error => {
                if (generation !== this.loadGeneration) return null;
                this.overviewSpriteFrameLoadingMap.delete(key);
                throw error;
            },
        );
        this.overviewSpriteFrameLoadingMap.set(key, promise);
        return promise;
    }

    public getItemSpriteFrameByName(name: string) {
        if (this.exitStarted || ResManager.Instance?.isExiting) return null;
        const itemAtlases = [
            this.synitem1SpriteAtlas,
            this.synitem2SpriteAtlas,
            this.synitem3SpriteAtlas,
            this.synitem4SpriteAtlas,
            this.getSpriteAtlas(PlistConfig.synitem5.name),
            this.getSpriteAtlas(PlistConfig.synitem6.name),
        ];
        for (const atlas of itemAtlases) {
            if (!atlas || !cc.isValid(atlas)) {
                continue;
            }
            const spriteFrame = atlas.getSpriteFrame(name);
            if (spriteFrame) {
                return spriteFrame;
            }
        }

        if (!ServiceLocator.has(ServiceName.Json)) return null;
        const item = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(Number(name.replace(/\.png$/, '')));
        return item?.document === PlistConfig.synitem6.name ? this.getLazyItemFrame(String(item.res)) : null;
    }

    public getOverviewSpriteFrameByName(name: string): cc.SpriteFrame | null {
        if (this.exitStarted || ResManager.Instance?.isExiting) return null;
        const spriteFrame = this.overviewSpriteFramesByName[name.replace(/\.png$/i, '')];
        return spriteFrame && cc.isValid(spriteFrame) ? spriteFrame : null;
    }
}
