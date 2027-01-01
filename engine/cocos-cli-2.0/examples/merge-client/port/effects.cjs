'use strict'
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname,'..')
function compile(name) {
    const file = 'BundleDWCSZ/shader/' + name + '.effect'
    const src = fs.readFileSync(path.join(root,'materials',file),'utf8')
    function program(stage) {
        const body = src.split('CCProgram '+stage+' %{')[1].split('}%')[0]
        return body.replace(/#include <cc-global>/g,stage==='vs'?'uniform mat4 cc_matViewProj;':'uniform vec4 cc_time;')
            .replace('#include <cc-local>','uniform mat4 cc_matWorld;')
            .replace(/uniform \w+ \{([^}]+)\};/g,(_,fields)=>fields.replace(/vec4 (\w+);/g,'uniform vec4 $1;'))
            .replace(/\bin vec3 a_position;/g,'attribute vec2 a_position;')
            .replace('vec4(a_position, 1.0)','vec4(a_position, 0.0, 1.0)')
            .replace(/\bin vec/g,stage==='vs'?'attribute vec':'varying vec')
            .replace(/\bout vec/g,'varying vec').trim()
    }
    const vert = program('vs'), frag = program('fs')
    const uniforms = [...(vert+frag).matchAll(/uniform (vec4|sampler2D) (\w+);/g)]
        .filter(m=>!m[2].startsWith('cc_')).map(m=>({name:m[2],type:m[1]==='vec4'?16:29}))
    return [file,{vert,frag,uniforms}]
}
const data = Object.fromEntries(['CloudFog','MainEnvironment'].map(compile))
fs.writeFileSync(path.join(root,'src/shaders.ts'),'// 由 port/effects.cjs 从原始 .effect 生成。\nexport const shaders = '+JSON.stringify(data,null,2)+'\n')
