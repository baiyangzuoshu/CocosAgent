'use strict'

// 仅处理默认 Sprite 顶点布局、单通道、单纹理的 Creator 2.4 片元程序。
function spriteFragment(source, material) {
    const code = source.replace(/\/\*[^]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
    const data = material._techniqueData?.[0]
    if (material._techniqueIndex !== 0 || !data?.defines?.USE_TEXTURE ||
        Object.keys(data.props || {}).some(k => !['texture','alphaThreshold'].includes(k)) ||
        Object.keys(data.defines).some(k => !['USE_TEXTURE','USE_ALPHA_TEST'].includes(k)) ||
        code.match(/\bfrag\s*:/g)?.length !== 1 || !/\bfrag\s*:\s*fs\b/.test(code)) return
    const block = /CCProgram\s+fs\s*%\{([^]*?)\}%/.exec(code)?.[1]
    if (!block || !/in\s+vec4\s+v_color\s*;/.test(block) || !/in\s+vec2\s+v_uv0\s*;/.test(block)) return
    const threshold = data.props?.alphaThreshold ?? 0.5
    if (!Number.isFinite(threshold)) return
    const shader = block.replace(/#include\s*<(alpha-test|texture)>/g, '')
        .replace(/#include\s*<cc-global>/g, 'uniform vec4 cc_time;')
        .replace(/in\s+vec4\s+v_color\s*;/, 'varying lowp vec4 tint;')
        .replace(/in\s+vec2\s+v_uv0\s*;/, 'varying mediump vec2 v_uv0;')
        .replace(/\bv_color\b/g, 'tint')
        .replace(/\bCCTexture\(\s*texture\s*,\s*v_uv0\s*,\s*(\w+)\s*\)\s*;/g, '$1 = texture2D(texture, v_uv0);')
        .replace(/\bALPHA_TEST\(\s*(\w+)\s*\)\s*;/g,
            data.defines.USE_ALPHA_TEST ? 'if ($1.a < ' + threshold.toFixed(6) + ') discard;' : '')
    if (!/#include|\bCCTexture\b|\bALPHA_TEST\b/.test(shader)) return shader.trim()
}
module.exports = { spriteFragment }
