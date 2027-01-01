interface RemoteImageEntry {
    promise: Promise<cc.Texture2D | undefined>;
    texture?: cc.Texture2D;
}

export default class LoadRemoteManager {
    private images = new Map<string, RemoteImageEntry>();
    private exiting = false;
    private loadGeneration = 0;

    private static _instance: LoadRemoteManager;

    private constructor() {
        //
    }

    public static getInstance(): LoadRemoteManager {
        if (!LoadRemoteManager._instance) {
            LoadRemoteManager._instance = new LoadRemoteManager();
        }
        return LoadRemoteManager._instance;
    }

    public beginGameEntry(): void {
        this.loadGeneration++;
        this.exiting = false;
    }

    public clear() {
        this.loadGeneration++;
        this.images.forEach(entry => {
            if (entry.texture) {
                cc.assetManager.releaseAsset(entry.texture);
            }
        });

        this.images.clear();
    }

    public prepareSDKExit(): void {
        if (this.exiting) return;
        this.exiting = true;
        this.clear();
    }

    protected onDestroy(): void {
        this.clear();
    }

    public loadImage(url: string): cc.Texture2D | undefined {
        if (this.exiting) return undefined;
        const entry = this.images.get(url);
        if (entry) {
            return entry.texture;
        }

        this.loadImageAsync(url);
        return undefined;
    }

    public loadImageAsync(url: string): Promise<cc.Texture2D | undefined> {
        if (this.exiting) return Promise.resolve(undefined);
        if (!url) {
            return Promise.resolve(undefined);
        }

        const cachedEntry = this.images.get(url);
        if (cachedEntry) {
            return cachedEntry.promise;
        }

        let resolveLoad!: (texture: cc.Texture2D | undefined) => void;
        const promise = new Promise<cc.Texture2D | undefined>(resolve => {
            resolveLoad = resolve;
        });
        const entry: RemoteImageEntry = { promise };
        this.images.set(url, entry);

        const requestGeneration = this.loadGeneration;
        cc.assetManager.loadRemote(url, { ext: '.png' }, (err, texture: cc.Texture2D) => {
            if (this.exiting || requestGeneration !== this.loadGeneration || this.images.get(url) !== entry) {
                if (this.images.get(url) === entry) {
                    this.images.delete(url);
                }
                if (!err && texture) {
                    cc.assetManager.releaseAsset(texture);
                }
                resolveLoad(undefined);
                return;
            }

            if (err || !texture) {
                this.images.delete(url);
                resolveLoad(undefined);
                return;
            }

            entry.texture = texture;
            resolveLoad(texture);
        });

        return promise;
    }
}
