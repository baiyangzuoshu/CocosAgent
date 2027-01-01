export default class LoadRemoteManager {
    private images = new Map<string, cc.Texture2D>();

    private static _instance: LoadRemoteManager

    private constructor() {
        //
    }

    public static getInstance(): LoadRemoteManager {
        if (!LoadRemoteManager._instance) {
            LoadRemoteManager._instance = new LoadRemoteManager();
        }
        return LoadRemoteManager._instance;
    }

    public clear() {
        for (const k of this.images) {
            cc.assetManager.releaseAsset(k[1]);
        }
        this.images.clear();

    }

    protected onDestroy(): void {
        this.clear();
    }

    public loadImage(url: string): cc.Texture2D | undefined {
        if (!url || !url.startsWith("https://hlddzcptest.huanle.qq.com/")) return undefined;
        const img = this.images.get(url);
        if (img) {
            return img;
        }

        cc.assetManager.loadRemote(url, { ext: '.png' }, (err, texture: cc.Texture2D) => {
            if (!err) {
                this.images.set(url, texture)
            }
        });

        return undefined;
    }
}
