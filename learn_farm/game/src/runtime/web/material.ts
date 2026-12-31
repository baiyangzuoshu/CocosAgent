// 2.4.15 WebGL 的 2D 渲染器会从 builtins 获取共享的材质并为每个组件创建变体。
const vert = `
    precision highp float;
    attribute vec2 a_position;
    attribute vec4 a_color;
    uniform mat4 cc_matViewProj;
    varying lowp vec4 tint;
    #if CC_USE_MODEL
    uniform mat4 cc_matWorld;
    #endif
    #if USE_TEXTURE
    attribute vec2 a_uv0;
    varying mediump vec2 uv;
    #endif
    void main() {
        tint = a_color;
        #if USE_TEXTURE
        uv = a_uv0;
        #endif
        vec4 pos = vec4(a_position, 0., 1.);
        #if CC_USE_MODEL
        pos = cc_matWorld * pos;
        #endif
        gl_Position = cc_matViewProj * pos;
    }`
const frag = `
    precision mediump float;
    varying lowp vec4 tint;
    #if USE_TEXTURE
    varying mediump vec2 uv;
    uniform sampler2D texture;
    #endif
    #if USE_ALPHA_TEST
    uniform float alphaThreshold;
    #endif
    void main() {
        vec4 pixel = tint;
        #if USE_TEXTURE
        pixel *= texture2D(texture, uv);
        #endif
        #if USE_ALPHA_TEST
        if (pixel.a < alphaThreshold) discard;
        #endif
        gl_FragColor = pixel;
    }`

export function installCreatorMaterials() {
    const materials = (cc.assetManager as any).builtins.getBuiltin('material')
    materials.add('builtin-2d-spine', makeMaterial('2d-spine', frag))
    materials.add('builtin-2d-gray-sprite', makeMaterial('2d-gray-sprite',
        frag.replace('gl_FragColor = pixel;', 'gl_FragColor = vec4(vec3(dot(pixel.rgb, vec3(0.299,0.587,0.114))),pixel.a);')))
}

export function installMaterials() {
    const materials = (cc.assetManager as any).builtins.getBuiltin('material')
    for (const name of ['2d-sprite', '2d-graphics', 'clear-stencil']) {
        materials.add('builtin-' + name, makeMaterial(name, frag))
    }
}

function makeMaterial(name: string, fragment: string) {
    const gfx = (cc as any).gfx
    const clear = name === 'clear-stencil'
    const program = 'cocos-web-' + name
    const effect = new cc.EffectAsset()
    const shader = {
        name: program,
        glsl1: clear ? {
            vert: 'attribute vec2 a_position; void main(){gl_Position=vec4(a_position,0.,1.);}',
            frag: 'precision mediump float; void main(){gl_FragColor=vec4(0.);}'
        } : { vert: name.startsWith('sprite-') ? vert.replace(/\buv\b/g, 'v_uv0') : vert, frag: fragment },
        defines: clear ? [] : ['USE_TEXTURE', 'CC_USE_MODEL', 'USE_ALPHA_TEST', ...(name === '2d-spine' ? ['USE_TINT'] : [])].map(name => ({name, type: 'boolean'})),
        extensions: [],
        attributes: clear ? [{ name: 'a_position' }] :
            [{ name: 'a_position' }, { name: 'a_uv0', defines: ['USE_TEXTURE'] }, { name: 'a_color' }],
        uniforms: clear ? [] : [{ name: 'texture', type: 29, defines: ['USE_TEXTURE'] },
            { name: 'alphaThreshold', type: 4, defines: ['USE_ALPHA_TEST'] }]
    }
    const pass = {
        program, stage: 'transparent', name,
        rasterizerState: { cullMode: gfx.CULL_NONE },
        blendState: { targets: [{
            blend: true, blendEq: gfx.BLEND_FUNC_ADD, blendAlphaEq: gfx.BLEND_FUNC_ADD,
            blendSrc: gfx.BLEND_SRC_ALPHA, blendDst: gfx.BLEND_ONE_MINUS_SRC_ALPHA,
            blendSrcAlpha: gfx.BLEND_ONE, blendDstAlpha: gfx.BLEND_ONE_MINUS_SRC_ALPHA
        }] }
    }
    Object.assign(effect, { name: program, shaders: [shader], techniques: [{ name: 'ui', passes: [pass] }] })
    ;(effect as any).onLoad()
    const material = cc.Material.create(effect, 0)
    if (!clear) {
        material.define('USE_TEXTURE', name !== '2d-graphics')
        material.define('CC_USE_MODEL', name === '2d-graphics')
    }
    material.addRef()
    return material
}

const spritePrograms = new Map<string, cc.Material>()

export function spriteMaterial(fragment: string) {
    if (!spritePrograms.has(fragment)) {
        spritePrograms.set(fragment, makeMaterial('sprite-' + spritePrograms.size, fragment))
    }
    return spritePrograms.get(fragment)!
}

const glyphPrograms = new Map<string, cc.Material>()

// SDF 字库的 alpha 通道存放距离，0.5 是字形边界。不同的描边样式共用程序。
export function distanceMaterial(data: any) {
    const c = data._N$outlineColor as cc.Color
    const softness: number = data._N$softness
    const edge: number = data._N$enableOutline ? data._N$thickness : 0.5
    const texture = (data._N$file ?? data._font)?.spriteFrame?.getTexture()
    const width = Number(texture?.width) || 1, height = Number(texture?.height) || 1
    const key = [c.r, c.g, c.b, edge, softness, Number(data._N$enableShadow), width, height].join('-')
    const existing = glyphPrograms.get(key)
    if (existing) return existing
    const rgb = [c.r, c.g, c.b].map(v => (v / 255).toFixed(5)).join(', ')
    const shadow = data._N$enableShadow ? `
        float shadow = smoothstep(0.28, 0.55, texture2D(texture, uv - vec2(1.0, 0.5) / vec2(${width}.0, ${height}.0)).a);
        pixel.rgb *= outline / max(0.001, outline + shadow * (1.0 - outline));
        pixel.a += tint.a * shadow * (1.0 - outline);` : ''
    const program = frag.replace('pixel *= texture2D(texture, uv);', `
        float distanceValue = texture2D(texture, uv).a;
        float ink = smoothstep(${0.5 - softness}, ${0.5 + softness}, distanceValue);
        float outline = smoothstep(${edge - softness}, ${edge + softness}, distanceValue);
        pixel = vec4(mix(vec3(${rgb}), tint.rgb, ink), tint.a * outline);
        ${shadow}`)
    const material = makeMaterial('sdf-' + glyphPrograms.size, program)
    glyphPrograms.set(key, material)
    return material
}
