// WebGL 1 下共用一份 2D 纹理程序。精灵和普通系统字在提交前已经写入世界坐标。
export function harborMaterial(): cc.Material {
    const gfx = cc.gfx
    const program = 'star-tide-textured-2d'
    const effect = new cc.EffectAsset()
    effect.name = 'StarTide'
    effect.shaders = [{
        name: program,
        glsl1: {
            vert: `
                precision highp float;
                attribute vec2 a_position;
                attribute vec2 a_uv0;
                attribute vec4 a_color;
                uniform mat4 cc_matViewProj;
                varying mediump vec2 texCoord;
                varying lowp vec4 tint;
                void main() {
                    texCoord = a_uv0;
                    tint = a_color;
                    gl_Position = cc_matViewProj * vec4(a_position, 0.0, 1.0);
                }`,
            frag: `
                precision mediump float;
                uniform sampler2D texture;
                varying mediump vec2 texCoord;
                varying lowp vec4 tint;
                void main() {
                    gl_FragColor = texture2D(texture, texCoord) * tint;
                }`
        },
        defines: [],
        extensions: [],
        attributes: [{ name: 'a_position' }, { name: 'a_uv0' }, { name: 'a_color' }],
        uniforms: [{ name: 'texture', type: 29 }] // 2.4.15 typeMap.sampler2D
    }]
    effect.techniques = [{ name: 'ui', passes: [{
        program, stage: 'transparent', name: 'image',
        rasterizerState: { cullMode: gfx.CULL_NONE },
        blendState: { targets: [{
            blend: true, blendEq: gfx.BLEND_FUNC_ADD, blendAlphaEq: gfx.BLEND_FUNC_ADD,
            blendSrc: gfx.BLEND_SRC_ALPHA, blendDst: gfx.BLEND_ONE_MINUS_SRC_ALPHA,
            blendSrcAlpha: gfx.BLEND_ONE, blendDstAlpha: gfx.BLEND_ONE_MINUS_SRC_ALPHA
        }] }
    }] }]
    effect.onLoad()
    const material = cc.Material.create(effect, 0)
    if (!material || !material.effectAsset) throw new Error('2D 材质创建失败')
    return material
}
