// 仅描述CLI 模板使用的 2.4.15 Web API。引擎对象由页面的第一个脚本提供。
declare module '*.png' {
    const url: string
    export default url
}

declare namespace cc {
    const winSize:{width:number,height:number}
    namespace Event {
        interface EventTouch {getID():number;getLocation():Point}
        interface EventMouse {getScrollY():number;getLocation():Point}
    }
    class LabelOutline extends Component {color:Color;width:number}
    interface Label {isBold:boolean;horizontalAlign:number;enableWrapText:boolean}
    namespace Label {const HorizontalAlign:{CENTER:number}}
    interface Node {
        children: Node[]
        zIndex:number
        anchorX:number
        on<E>(type:string,cb:(event:E)=>void,target:object):void
        targetOff(target:object):void
    }
    namespace Node {const EventType:Record<string,string>}

    const ENGINE_VERSION: string
    const sys: { capabilities: { opengl: boolean } }
    const macro: { ENABLE_WEBGL_ANTIALIAS: boolean, ENABLE_TRANSPARENT_CANVAS: boolean }
    const debug: { DebugMode: { WARN: number } }
    interface Point { x: number, y: number }
    function v2(x?: number, y?: number): Point
    function v3(x: number, y: number, z: number): Point & { z: number }
    function color(r: number, g: number, b: number, a?: number): Color
    const ResolutionPolicy: { SHOW_ALL: number, FIXED_WIDTH: number, FIXED_HEIGHT: number }
    function instantiate(prefab: Prefab): Node
    const renderer: { drawCalls: number }
    const view: {
        resizeWithBrowserSize(value: boolean): void
        getFrameSize(): { width: number, height: number }
        setDesignResolutionSize(width: number, height: number, policy: number): void
        setResizeCallback(fn: () => void): void
        getViewportRect(): Point
        getScaleX(): number
        getScaleY(): number
        getDevicePixelRatio(): number
    }
    const dynamicAtlasManager: { enabled: boolean }
    const game: {
        EVENT_HIDE: string
        EVENT_SHOW: string
        on(event: string, fn: () => void): void
        off(event: string, fn: () => void): void
        canvas: HTMLCanvasElement
        renderType: number
        RENDER_TYPE_WEBGL: number
        run(config: {
            id: HTMLCanvasElement, renderMode: number, debugMode: number, showFPS: boolean,
            frameRate: number, registerSystemEvent: boolean, groupList: string[], collisionMatrix: boolean[][]
        }, start: () => void): void
    }
    const assetManager: {
        init(options: object): void
        loadRemote(url: string, options: { maxRetryCount: number },
                   done: (error: Error | null, texture?: Texture2D) => void): void
    }
    const Director: {
        EVENT_BEFORE_DRAW: string, EVENT_AFTER_DRAW: string,
        EVENT_BEFORE_UPDATE: string, EVENT_BEFORE_SCENE_LAUNCH: string
    }
    const director: {
        pause(): void
        resume(): void
        isPaused(): boolean
        getTotalFrames(): number
        getDeltaTime(): number
        getScene(): Scene | null
        runScene(scene: Scene, before: null, after: () => void): void
        once(event: string, cb: () => void): void
        on(event: string, cb: (dt: number) => void): void
        off(event: string, cb: (dt: number) => void): void
    }
    class Asset {
        name: string
        addRef(): this
        decRef(autoRelease?: boolean): this
        destroy(): boolean
        readonly refCount: number
    }
    function isValid(object: unknown, strict?: boolean): boolean
    class Component { node: Node }
    function Class<T extends Component>(options: {
        name: string
        extends: typeof Component
        onEnable(this: T): void
        onDestroy(this: T): void
    }): new () => T
    class Texture2D extends Asset {
        loaded: boolean
        width: number
        height: number
        initWithElement(image: HTMLImageElement | HTMLCanvasElement): void
        once(event: 'load', cb: () => void): void
    }
    function rect(x: number, y: number, w: number, h: number): object
    class SpriteFrame extends Asset {
        constructor(texture: Texture2D, rect?: object, rotated?: boolean, offset?: Point, originalSize?: ReturnType<typeof size>)
        insetLeft: number
        insetTop: number
        insetRight: number
        insetBottom: number
        getRect(): ReturnType<typeof size> & Point
        getOriginalSize(): ReturnType<typeof size>
        getTexture(): Texture2D
        isRotated(): boolean
    }
    class Prefab extends Asset { data: Node }
    class JsonAsset extends Asset { json: unknown }
    class SpriteAtlas extends Asset { getSpriteFrame(name: string): SpriteFrame | null }
    class TTFFont extends Asset {}
    class BitmapFont extends Asset { spriteFrame: SpriteFrame }
    class AnimationClip extends Asset {}
    class AudioClip extends Asset {}
    class EditBox extends Component { string: string }
    class Widget extends Component {
        static AlignMode: { ON_WINDOW_RESIZE: number }
        alignMode: number
        isAlignLeft: boolean
        isAlignRight: boolean
        isAlignTop: boolean
        isAlignBottom: boolean
        left: number
        top: number
        right: number
        bottom: number
        updateAlignment(): void
    }
    class ParticleSystem extends Component { static PositionType: { FREE: number, RELATIVE: number } }
    const gfx: Record<'CULL_NONE' | 'BLEND_FUNC_ADD' | 'BLEND_SRC_ALPHA' |
        'BLEND_ONE_MINUS_SRC_ALPHA' | 'BLEND_ONE', number>
    class EffectAsset extends Asset {
        name: string
        shaders: Array<{
            name: string, glsl1: { vert: string, frag: string }, defines: object[], extensions: object[],
            attributes: Array<{ name: string }>, uniforms: Array<{ name: string, type: number }>
        }>
        techniques: Array<{ name: string, passes: Array<{
            program: string, stage: string, name: string, rasterizerState: { cullMode: number },
            blendState: { targets: Array<Record<string, number | boolean>> }
        }> }>
        onLoad(): void
    }
    class Material extends Asset {
        define(name: string, value: boolean): void
        effectAsset: EffectAsset
        static create(effect: EffectAsset, index: number): Material
    }
    class Color { r: number; g: number; b: number; static fromHEX(output: Color, hex: string): Color }
    interface TouchEvent { getLocation(): { x: number, y: number } }
    class Node {
        convertToNodeSpaceAR(position: { x: number, y: number }): { x: number, y: number }
        on(type: 'touchcancel', cb: (event: TouchEvent) => void): void
        off(type: 'touchcancel', cb: (event: TouchEvent) => void): void
        constructor(name: string)
        name: string
        parent: Node | null
        x: number
        y: number
        width: number
        height: number
        scaleX: number
        scaleY: number
        convertToWorldSpaceAR(position: Point): Point
        scale: number
        angle: number
        active: boolean
        readonly activeInHierarchy: boolean
        opacity: number
        color: Color
        setPosition(x: number, y: number): void
        setPosition(point: Point): void
        setAnchorPoint(x: number, y: number): void
        setScale(x: number, y: number): void
        setSiblingIndex(index: number): void
        getSiblingIndex(): number
        setContentSize(width: number, height: number): void
        addComponent<T>(type: new () => T): T
        getComponent<T>(type: new () => T): T | null
        getChildByName(name: string): Node | null
        on(type: string, cb: () => void): void
        off(type: string, cb: () => void): void
        destroy(): boolean
    }
    class Scene extends Node {}
    function size(width: number, height: number): { width: number, height: number }
    class Canvas {
        designResolution: ReturnType<typeof size>
        fitWidth: boolean
        fitHeight: boolean
    }
    class Camera {
        static main: Camera | null
        getWorldToScreenPoint(point: Point): Point
        static ClearFlags: { COLOR: number, DEPTH: number, STENCIL: number }
        clearFlags: number
        renderStages: number
    }
    class RenderComponent extends Component { setMaterial(index: number, material: Material): void }
    class Sprite extends RenderComponent {
        static SizeMode: { CUSTOM: number }
        trim: boolean
        spriteFrame: SpriteFrame
        sizeMode: number
    }
    class Label extends RenderComponent {
        static VerticalAlign: { CENTER: number }
        fontFamily: string
        fontSize: number
        lineHeight: number
        verticalAlign: number
        enableBold: boolean
        string: string
    }
    class Button extends Component {
        static Transition: { SCALE: number }
        interactable: boolean
        target: Node
        transition: number
        zoomScale: number
        duration: number
    }
    interface Tween {
        to(duration: number, props: Partial<Record<'x' | 'y' | 'angle' | 'scale', number>>,
           options?: { easing: string }): Tween
        call(callback: () => void): Tween
        union(): Tween
        repeatForever(): Tween
        stop(): Tween
        start(): Tween
    }
    function tween(node: Node): Tween
}
