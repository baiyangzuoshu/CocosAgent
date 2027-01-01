import { ResManager } from '../../FrameWork/manager/ResManager';
import { AppLevel, BundleName } from '../Config/Constant';
import PlayerManager from '../Manager/PlayerManager';
import MainWeather, { type WeatherLayer } from './MainWeather';

const EFFECT_PATH = 'shader/MainEnvironment';
const AUTO_FADE_SECONDS = 8;
const PREVIEW_FADE_SECONDS = 1;

const multiplier = { min: 0, max: 2, unit: 'percent' } as const;
const position = { min: 0, max: 1, unit: 'percent' } as const;
const channel = { min: 0, max: 1, unit: 'rgb' } as const;
const angle = { min: -60, max: 60, unit: 'degrees' } as const;

type ParameterRange = typeof multiplier | typeof position | typeof channel | typeof angle;
const parameterSpecs: { initial: number; range: ParameterRange }[] = [];

function parameter<T extends number>(id: T, initial = 1, range: ParameterRange = multiplier): T {
    parameterSpecs[id] = { initial, range };
    return id;
}

export const EnvironmentParam = {
    Strength: parameter(0),
    Dawn: parameter(1),
    Dusk: parameter(2),
    Night: parameter(3),
    RainShade: parameter(4),
    RainOpacity: parameter(5),
    RainDensity: parameter(6),
    RainSpeed: parameter(7),
    DawnRed: parameter(8, 1, channel),
    DawnGreen: parameter(9, 0.77, channel),
    DawnBlue: parameter(10, 0.57, channel),
    DawnX: parameter(11, 0.16, position),
    DawnY: parameter(12, 0.12, position),
    DawnRadius: parameter(13),
    Mist: parameter(14),
    DuskRed: parameter(15, 1, channel),
    DuskGreen: parameter(16, 0.46, channel),
    DuskBlue: parameter(17, 0.17, channel),
    DuskX: parameter(18, 0.86, position),
    DuskY: parameter(19, 0.22, position),
    DuskRadius: parameter(20),
    NightRed: parameter(21, 0.055, channel),
    NightGreen: parameter(22, 0.075, channel),
    NightBlue: parameter(23, 0.24, channel),
    NightX: parameter(24, 0.69, position),
    NightY: parameter(25, 0.14, position),
    NightRadius: parameter(26),
    RainRed: parameter(27, 0.22, channel),
    RainGreen: parameter(28, 0.33, channel),
    RainBlue: parameter(29, 0.46, channel),
    RainLength: parameter(30),
    RainWidth: parameter(31),
    RainAngle: parameter(32, -Math.atan(0.22) * 180 / Math.PI, angle),
} as const;

export type EnvironmentParam = (typeof EnvironmentParam)[keyof typeof EnvironmentParam];

const Param = EnvironmentParam;
const uniforms: { name: string; params: EnvironmentParam[]; falloff?: number }[] = [
    { name: 'lightParams', params: [Param.Strength, Param.Dawn, Param.Dusk, Param.Night] },
    { name: 'rainParams', params: [Param.RainShade, Param.RainOpacity, Param.RainDensity, Param.RainSpeed] },
    { name: 'dawnColor', params: [Param.DawnRed, Param.DawnGreen, Param.DawnBlue] },
    { name: 'duskColor', params: [Param.DuskRed, Param.DuskGreen, Param.DuskBlue] },
    { name: 'nightColor', params: [Param.NightRed, Param.NightGreen, Param.NightBlue] },
    { name: 'rainColor', params: [Param.RainRed, Param.RainGreen, Param.RainBlue] },
    { name: 'dawnLight', params: [Param.DawnX, Param.DawnY, Param.DawnRadius, Param.Mist], falloff: 5 },
    { name: 'duskLight', params: [Param.DuskX, Param.DuskY, Param.DuskRadius], falloff: 4 },
    { name: 'nightLight', params: [Param.NightX, Param.NightY, Param.NightRadius], falloff: 3.8 },
    { name: 'rainShape', params: [Param.RainLength, Param.RainWidth, Param.RainAngle] },
];

export default class MainEnvironment extends cc.Component {
    private readonly parameters = parameterSpecs.map(spec => spec.initial);
    private readonly weather = new MainWeather();
    private readonly current = new cc.Vec4(0, 0, 0, 0);
    private readonly from = new cc.Vec4();
    private readonly target = new cc.Vec4(0, 0, 0, 0);
    private readonly viewParams = new cc.Vec4();
    private dayRect: cc.Vec4 | null = null;
    private elapsed = 0;
    private duration = 0;
    private world: cc.Node | null = null;
    private quad: cc.Node | null = null;
    private effect: cc.EffectAsset | null = null;
    private texture: cc.Texture2D | null = null;
    private frame: cc.SpriteFrame | null = null;
    private template: cc.Material | null = null;
    private material: cc.Material | null = null;
    private disposed = false;

    public get previewLabel(): string {
        return this.weather.label;
    }

    public toggleEnabled(): void {
        if (!this.disposed) this.enabled = !this.enabled;
    }

    public nextPreview(): void {
        if (this.disposed) return;
        this.weather.nextPreview();
        this.refreshWeather(PREVIEW_FADE_SECONDS);
    }

    public previewLayer(layer: WeatherLayer): void {
        if (this.disposed) return;
        this.weather.previewLayer(layer);
        this.refreshWeather(PREVIEW_FADE_SECONDS);
    }

    public static parameterRange(param: EnvironmentParam): ParameterRange {
        return parameterSpecs[param].range;
    }

    public getParameter(param: EnvironmentParam): number {
        return this.parameters[param];
    }

    public setParameter(param: EnvironmentParam, value: number): void {
        if (this.disposed || !Number.isFinite(value)) return;
        const { min, max } = MainEnvironment.parameterRange(param);
        const next = Math.max(min, Math.min(max, value));
        if (this.parameters[param] === next) return;
        this.parameters[param] = next;
        this.applyParameters(param);
    }

    public resetParameters(): void {
        if (this.disposed) return;
        parameterSpecs.forEach((spec, id) => this.parameters[id] = spec.initial);
        this.applyParameters();
    }

    private applyParameters(changed?: EnvironmentParam): void {
        if (!cc.isValid(this.quad, true)) return;
        const p = this.parameters;
        for (const uniform of uniforms) {
            if (changed !== undefined && !uniform.params.includes(changed)) continue;
            const [x, y, z, w] = uniform.params;
            const value = new cc.Vec4(p[x], p[y], p[z], w === undefined ? 1 : p[w]);
            if (uniform.falloff !== undefined) {
                // 光晕按距离平方衰减，半径倍率为零时关闭该光源。
                value.z = p[z] > 0 ? uniform.falloff / (p[z] * p[z]) : 0;
            } else if (z === Param.RainAngle) {
                value.z = -Math.tan(p[z] * Math.PI / 180);
            }
            this.material.setProperty(uniform.name, value);
        }
        if (changed === undefined || changed === Param.Strength) this.draw();
    }

    protected onLoad(): void {
        if (cc.game.renderType === cc.game.RENDER_TYPE_WEBGL) void this.loadEffect();
    }

    protected onEnable(): void {
        this.resumeWeather();
        this.schedule(this.refreshClock, 1);
        this.node.on(cc.Node.EventType.SIZE_CHANGED, this.refreshView, this);
        this.node.on(cc.Node.EventType.POSITION_CHANGED, this.refreshView, this);
        cc.game.on(cc.game.EVENT_SHOW, this.resumeWeather, this);
    }

    protected onDisable(): void {
        cc.game.off(cc.game.EVENT_SHOW, this.resumeWeather, this);
        this.node.off(cc.Node.EventType.SIZE_CHANGED, this.refreshView, this);
        this.node.off(cc.Node.EventType.POSITION_CHANGED, this.refreshView, this);
        this.unscheduleAllCallbacks();
        if (cc.isValid(this.quad, true)) this.quad.active = false;
    }

    private resumeWeather(): void {
        this.refreshView();
        this.refreshWeather(0);
    }

    private refreshClock(): void {
        this.refreshView();
        if (this.weather.automatic) this.refreshWeather(AUTO_FADE_SECONDS);
    }

    private refreshView(): void {
        if (!cc.isValid(this.quad, true)) return;
        const size = this.node.getContentSize();
        if (this.quad.width !== size.width || this.quad.height !== size.height) this.quad.setContentSize(size);
        const left = -size.width * this.node.anchorX;
        const bottom = -size.height * this.node.anchorY;
        const min = this.node.convertToWorldSpaceAR(cc.v2(left, bottom));
        const max = this.node.convertToWorldSpaceAR(cc.v2(left + size.width, bottom + size.height));
        const width = Math.abs(max.x - min.x);
        const height = Math.abs(max.y - min.y);
        const shortSide = Math.min(width, height);
        if (shortSide <= 0) {
            this.dayRect = null;
            this.quad.active = false;
            return;
        }

        const rect = new cc.Vec4(min.x, min.y, max.x, max.y);
        const level = PlayerManager.getInstance().gettexiao();
        const quality = level === AppLevel.High ? 2 : level === AppLevel.Middle ? 1 : 0;
        if (this.dayRect && cc.Vec4.equals(this.dayRect, rect) && this.viewParams.z === quality) return;
        this.dayRect = rect;
        cc.Vec4.set(this.viewParams, width / shortSide, height / shortSide, quality, 0);
        this.material.setProperty('dayRect', rect);
        this.material.setProperty('viewParams', this.viewParams);
        this.draw();
    }

    private refreshWeather(seconds: number): void {
        const state = this.weather.sample(new Date());
        const next = new cc.Vec4(state.dawn, state.dusk, state.night, state.rain);
        if (seconds > 0 && cc.Vec4.equals(next, this.target)) return;
        this.unschedule(this.fade);
        this.target.set(next);
        if (seconds === 0 || cc.Vec4.equals(this.target, this.current)) {
            this.current.set(this.target);
            this.draw();
            return;
        }
        this.from.set(this.current);
        this.elapsed = 0;
        this.duration = seconds;
        this.schedule(this.fade);
    }

    private fade(dt: number): void {
        this.elapsed += dt;
        const t = Math.min(1, this.elapsed / this.duration);
        cc.Vec4.lerp(this.current, this.from, this.target, t * t * (3 - 2 * t));
        if (t === 1) this.unschedule(this.fade);
        this.draw();
    }

    private draw(): void {
        // Creator 2.4 在 onEnable 返回后才设置 enabledInHierarchy。
        if (!this.enabled || !this.node.activeInHierarchy || !cc.isValid(this.quad, true)) return;
        const weights = this.current;
        const visible =
            this.dayRect !== null &&
            this.parameters[EnvironmentParam.Strength] > 0 &&
            weights.x + weights.y + weights.z + weights.w > 0;
        if (visible) this.material.setProperty('dayWeights', weights);
        this.quad.active = visible;
    }

    private async loadEffect(): Promise<void> {
        try {
            const asset = await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, EFFECT_PATH, cc.EffectAsset);
            if (this.disposed || ResManager.Instance?.isExiting || !cc.isValid(this.node, true)) return;
            if (!(asset instanceof cc.EffectAsset)) throw new Error(`缺少滤镜资源 ${EFFECT_PATH}`);
            this.effect = asset.addRef();
            this.template = cc.Material.create(this.effect);
            this.texture = new cc.Texture2D();
            // 顶点着色器使用完整的 0..1 UV 对应 day 的四角，动态合图会改变 UV。
            this.texture.packable = false;
            this.texture.initWithData(new Uint8Array([255, 255, 255, 255]), cc.Texture2D.PixelFormat.RGBA8888, 1, 1);
            this.frame = new cc.SpriteFrame(this.texture);
            this.createQuad();
        } catch (error) {
            this.fail(error);
        }
    }

    private fail(error: unknown): void {
        if (this.disposed || ResManager.Instance?.isExiting) return;
        this.dispose();
        console.error('[MainEnvironment] 主场景滤镜加载失败', error);
    }

    public attachWorld(world: cc.Node): void {
        if (this.disposed || !cc.isValid(world, true) || this.world === world) return;
        this.releaseQuad();
        this.world = world;
        try {
            this.createQuad();
        } catch (error) {
            this.fail(error);
        }
    }

    private createQuad(): void {
        if (!this.frame || !cc.isValid(this.world, true)) return;
        // day 持有滤镜；绘制面放在 Fog 之后、区域锁和任务提示之前，不能覆盖整棵 UIMain。
        const quad = (this.quad = new cc.Node('DayFilter'));
        quad.active = false;
        quad.group = this.world.group;
        this.world.addChild(quad);
        const sprite = quad.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = this.frame;
        this.material = sprite.setMaterial(0, this.template);
        this.applyParameters();
        this.refreshView();
    }

    private releaseQuad(): void {
        if (cc.isValid(this.quad, true)) this.quad.destroy();
        this.dayRect = null;
        this.quad = null;
        this.material = null;
        this.world = null;
    }

    public dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.enabled = false;
        this.releaseQuad();
        this.template?.destroy();
        this.frame?.destroy();
        this.texture?.destroy();
        this.effect?.decRef();
    }

    protected onDestroy(): void {
        this.dispose();
    }
}
