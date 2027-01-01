import type CloudFog from './CloudFog';

interface AssetManagerWithAssets {
    assets?: { forEach(callback: (asset: cc.Asset) => void): void };
}

interface LabelWithFrame extends cc.Label {
    _frame?: { _texture?: cc.Texture2D };
}

interface RendererStats {
    vb?: number;
    ib?: number;
}

interface RendererWithInternals {
    device?: { _stats?: RendererStats };
    drawCalls?: number;
}

interface TextureImplementation {
    _glID?: unknown;
    _genMipmap?: boolean;
    _genMipmaps?: boolean;
}

interface Profiler {
    isShowingStats(): boolean;
    hideStats(): void;
    showStats(): void;
}

const profiler = (): Profiler | undefined => (cc as typeof cc & { profiler?: Profiler }).profiler;

function now(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function estimateMemory(fog: CloudFog | null): number | null {
    if (cc.game.renderType !== cc.game.RENDER_TYPE_WEBGL) {
        return null;
    }
    const textures = new Set<TextureImplementation>();
    let bytes = 0;
    const add = (texture: cc.Texture2D): void => {
        if (!texture || !cc.isValid(texture) || !texture.getImpl) return;
        const impl = texture.getImpl() as unknown as TextureImplementation;
        if (!impl || impl._glID === null || impl._glID === -1 || textures.has(impl)) return;
        textures.add(impl);
        const mipmaps = impl._genMipmap || impl._genMipmaps || texture.genMipmaps;
        bytes += Math.max(0, texture.width) * Math.max(0, texture.height) * 4 * (mipmaps ? 4 / 3 : 1);
    };
    const assetManager = cc.assetManager as unknown as AssetManagerWithAssets;
    const assets = assetManager.assets;
    if (assets && assets.forEach) {
        assets.forEach((asset: cc.Asset) => {
            if (asset instanceof cc.Texture2D) {
                add(asset);
            }
        });
    }
    const scene = cc.director.getScene();
    scene.getComponentsInChildren(cc.Sprite).forEach(sprite => {
        if (sprite.spriteFrame) add(sprite.spriteFrame.getTexture());
    });
    scene.getComponentsInChildren(cc.Label).forEach((label: LabelWithFrame) => {
        if (label._frame?._texture) add(label._frame._texture);
    });
    if (fog && cc.isValid(fog)) {
        for (const texture of fog.getRuntimeTextures()) {
            add(texture);
        }
    }
    const renderer = cc.renderer as unknown as RendererWithInternals;
    const device = renderer && renderer.device;
    const stats = device && device._stats;
    if (stats) {
        bytes += Math.max(0, Number(stats.vb) || 0) + Math.max(0, Number(stats.ib) || 0);
    }
    return bytes / (1024 * 1024);
}

/** Optional development-only performance panel used by MapFog. */
export default class PerformanceHUD extends cc.Component {
    public fontSize = 22;
    private fog: CloudFog | null = null;
    private label: cc.Label = null as unknown as cc.Label;
    private background: cc.Graphics = null as unknown as cc.Graphics;
    private renderedFont = -1;
    private restoreBuiltinStats = false;
    private frames = 0;
    private draws = 0;
    private startTime = 0;

    public initData(fog: CloudFog | null): void {
        this.fog = fog;
    }

    public onLoad(): void {
        this.background = this.node.addComponent(cc.Graphics);
        this.background.fillColor = cc.color(18, 30, 40, 215);
        const text = new cc.Node('Stats');
        text.group = this.node.group;
        text.setAnchorPoint(0, 1);
        this.node.addChild(text);
        this.label = text.addComponent(cc.Label);
        this.label.string = 'FPS: --\nDraw Call: --\n显存≈ -- MB\n纹理+缓冲估算';
        this.reset();
        this.update();
    }

    public onEnable(): void {
        this.reset();
        const stats = profiler();
        if (stats && stats.isShowingStats()) {
            this.restoreBuiltinStats = true;
            stats.hideStats();
        }
        cc.director.on(cc.Director.EVENT_AFTER_DRAW, this.sample, this);
        cc.game.on(cc.game.EVENT_SHOW, this.reset, this);
    }

    public update(): void {
        const font = Math.max(14, Math.min(36, this.fontSize || 22));
        if (font !== this.renderedFont) {
            this.renderedFont = font;
            this.label.fontSize = font;
            this.label.lineHeight = font + 8;
            this.background.clear();
            this.background.roundRect(-8, -(font + 8) * 4 - 8, 270, (font + 8) * 4 + 16, 8);
            this.background.fill();
        }
        const frame = cc.view.getFrameSize();
        const unit = cc.winSize.width / Math.max(1, frame.width);
        const camera = cc.Camera.findCamera(this.node);
        const point = cc.v3(18 * unit, cc.winSize.height - 68 * unit, 0);
        const world = camera ? camera.getScreenToWorldPoint(point) : point;
        const position = this.node.parent ? this.node.parent.convertToNodeSpaceAR(world) : world;
        this.node.setPosition(position.x, position.y);
        this.node.scale = unit / (camera ? camera.zoomRatio : 1);
    }

    private reset(): void {
        this.frames = 0;
        this.draws = 0;
        this.startTime = now();
    }

    private sample(): void {
        this.frames++;
        const renderer = cc.renderer as unknown as RendererWithInternals;
        this.draws += Number(renderer.drawCalls) || 0;
        const end = now();
        const elapsed = end - this.startTime;
        if (elapsed < 1000 || !this.label) {
            return;
        }
        const memory = estimateMemory(this.fog);
        this.label.string = `FPS: ${((this.frames * 1000) / elapsed).toFixed(1)}\nDraw Call: ${(
            this.draws / this.frames
        ).toFixed(1)}\n显存≈ ${memory === null ? '--' : memory.toFixed(1)} MB\n纹理+缓冲估算`;
        this.frames = 0;
        this.draws = 0;
        this.startTime = end;
    }

    public onDisable(): void {
        cc.director.off(cc.Director.EVENT_AFTER_DRAW, this.sample, this);
        cc.game.off(cc.game.EVENT_SHOW, this.reset, this);
        if (this.restoreBuiltinStats) profiler()?.showStats();
        this.restoreBuiltinStats = false;
    }

    public onDestroy(): void {
        this.fog = null;
    }
}
