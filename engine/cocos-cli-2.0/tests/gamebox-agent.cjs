'use strict'
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const {home,json,sha,directory} = require('../tools/common.cjs')
const {execute} = require('../tools/core.cjs')
const {engine} = require('../tools/project.cjs')
const {createStore} = require('../tools/box-store.cjs')
const {host} = require('../tools/box-host.cjs')

async function main() {
    const folder=fs.mkdtempSync(path.join(directory(path.join(home,'.local')),'box-agent-'))
    const project=path.join(folder,'first-game')
    await execute('create',{template:'portrait',target:project})
    const agent=target=>execute('agent',{project,target,task:'gamebox'})
    const {docs}=await agent('context')
    assert.equal(docs.rule.name,'rules/gamebox.md')
    assert.equal(docs.knowledge.name,'knowledge/gamebox.md')
    assert.equal(docs.skill.name,'skills/cocos2-gamebox/SKILL.md')
    const file=path.join(project,'game.json')
    const original=fs.readFileSync(file)
    // 仅在本次新建的工程中制造配置错误，验证可定位且不会发布错误产物。
    try {
        fs.writeFileSync(file,JSON.stringify({...JSON.parse(original),resolution:[0,800]}))
        await assert.rejects(agent('verify'),/resolution/)
        assert.equal(fs.existsSync(path.join(project,'dist/bundle/manifest.json')),false)
    }finally{fs.writeFileSync(file,original)}
    const {report}=await agent('verify')
    const proof=json(report)
    assert.equal(proof.pass,true)
    assert.deepEqual(proof.events.map(e=>e.phase),['start','before','after','delivery'])
    const browser=json(proof.browser)
    assert.equal(browser.runs.length,2)
    assert.equal(browser.pass,true)
    for(const key of ['web','bundle']){
        const bytes=fs.readFileSync(path.join(project,'dist',key,'manifest.json'))
        assert.equal(sha(bytes),key==='web'?proof.web:proof.build)
    }
    const core=engine({},project)
    const store=createStore(path.join(folder,'installation'),core)
    const {checkBox}=await import('../tools/box-test.mjs')
    const accepted=await store.install(path.join(project,'dist/bundle'),{
        expected:proof.build,
        verify:async(snapshot,id)=>checkBox(await host(snapshot,core),{id,cycles:1,faults:true})
    })
    const validation=json(accepted.proof.report)
    assert.ok(validation.configRecovery && validation.cancelRecovery && validation.pass)
    assert.equal(store.snapshot().packages.get(proof.game).game.sha256,proof.build)
    console.log('GameBox M9 · 新工程、配置故障恢复、双构建和隔离安装通过',report,accepted.proof.report)
}
main().catch(e=>{console.error(e);process.exitCode=1})
