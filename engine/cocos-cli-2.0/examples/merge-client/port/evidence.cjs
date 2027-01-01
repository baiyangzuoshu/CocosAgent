'use strict'
// 保存与当前构建一致的 CLI 报告摘要，移除用户目录和绝对路径。
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {sha,json}=require('../../../tools/common.cjs')
const root=path.resolve(__dirname,'..')
const output=path.join(root,'evidence')
const build=sha(fs.readFileSync(path.join(root,'dist/web/manifest.json')))
const folder=path.join(root,'.cocos')
// Only archive explicit, successful, local reports. The .cocos test player
// directories contain private state and must never be copied into evidence.
if(process.argv[2]==='--skynet'){
    const [, , , browser, protocol] = process.argv
    assert.match(browser,/^local-[a-zA-Z0-9]+$/)
    assert.match(protocol,/^sky-data-[a-zA-Z0-9]+-protocol\.json$/)
    const dir=path.join(folder,browser)
    const walkthrough=json(path.join(dir,'report.json'))
    const checks=json(path.join(folder,protocol))
    for(const report of [walkthrough,checks]){
        assert.equal(report.transport,'native-skynet')
        assert.ok(report.native.some(line=>line.includes('LAUNCH snlua merge_player')))
        assert.doesNotMatch(JSON.stringify(report),/mergeSky=|"(?:token|cookie|openid|password)"\s*:|[a-z]:\\\\/i)
    }
    assert.ok(checks.pass && checks.continuation?.task===10004)
    assert.ok(walkthrough.build===build && walkthrough.restart?.guide===25 && walkthrough.restart.level===2)
    assert.deepEqual(walkthrough.errors,[])
    assert.ok(walkthrough.sequences.length>=45 && walkthrough.sequences.every((v,i)=>v===i+1))
    const dest=path.join(output,'skynet')
    fs.mkdirSync(dest,{recursive:true})
    const files=['third','completed','build-22','level','gift','reward-box','return-24','return-board','restored']
    if(walkthrough.followup){
        for(const id of walkthrough.followup.guides) files.push('guide-'+id+'-0')
        files.push('guide-36-1','upgrade-41','town-41','unlocked')
    }
    for(const name of files){
        assert.match(name,/^[a-z0-9-]+$/)
        fs.copyFileSync(path.join(dir,name+'.png'),path.join(dest,name+'.png'))
    }
    fs.copyFileSync(path.join(dir,'report.json'),path.join(dest,'tutorial.json'))
    fs.copyFileSync(path.join(folder,protocol),path.join(dest,'protocol.json'))
    console.log('Skynet 验收已归档',checks.checks.length,walkthrough.sequences.length,files.length)
    return
}
// 逐页复验与 CLI 双页验收保留各自的报告和截图。
if (process.argv[2]) {
    const key=process.argv[2]
    assert.match(key,/^serial-[a-zA-Z0-9]+$/)
    const dir=path.join(folder,key)
    const r=json(path.join(dir,'report.json'))
    assert.ok(r.pass && r.build===build)
    assert.equal(r.transport,'native-skynet')
    assert.deepEqual(r.runs.map(v=>v.mode),['offline','canvas','webgl'])
    const dest=path.join(output,'serial')
    fs.mkdirSync(dest,{recursive:true})
    for (const run of r.runs) {
        assert.ok(run.pass&&!run.errors.length)
        for(const file of run.screenshots) {
            assert.match(file,/^[a-z0-9-]+\.png$/)
            fs.copyFileSync(path.join(dir,file),path.join(dest,file))
        }
    }
    fs.copyFileSync(path.join(dir,'report.json'),path.join(dest,'report.json'))
    console.log('逐页验收已归档',build)
    return
}
const recent=fs.readdirSync(folder).filter(n=>n.startsWith('accept-'))
    .map(n=>path.join(folder,n,'acceptance.json')).filter(f=>fs.existsSync(f))
    .sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs)
const reports={}
for (const file of recent) {
    const r=json(file)
    if (!r.pass || r.build!==build || Object.hasOwn(reports,r.task)) continue
    const test=json(r.browser)
    assert.ok(test.pass && test.build===build && test.runs.every(run=>run.pass && !run.errors.length))
    reports[r.task]={cli:path.relative(root,file),browser:path.relative(root,r.browser),chromium:test.chromium,
        scenes:r.migration,runs:test.runs.map(({mode,pass,errors,observations,screenshots})=>({mode,pass,errors,observations,screenshots}))}
}
assert.ok(reports.migrate,'当前构建没有匹配的迁移验收记录')
fs.mkdirSync(output,{recursive:true})
const selected=reports.session||reports.web||reports.migrate
const browser=path.dirname(path.join(root,selected.browser))
for (const run of selected.runs) {
    for(const name of run.screenshots) {
        assert.match(name,/^[a-z0-9-]+\.png$/)
        fs.copyFileSync(path.join(browser,name),path.join(output,name))
    }
}
fs.writeFileSync(path.join(output,'verification.json'), JSON.stringify({build,reports},null,2)+'\n')
console.log('完成验证归档',Object.keys(reports))
