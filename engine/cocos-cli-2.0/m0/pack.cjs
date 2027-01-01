'use strict'
const fs = require('node:fs')
const path = require('node:path')

const out = path.join(__dirname, 'dist')
const game = path.join(__dirname, 'game')

function standalone() {
    const read = name => fs.readFileSync(path.join(name === 'cocos2d-js.js' ? out : game, name), 'utf8')
    const images = {}
    for (const file of fs.readdirSync(path.join(game, 'assets')).sort()) {
        if (!file.endsWith('.png')) continue
        images[file.slice(0, -4)] = 'data:image/png;base64,' +
            fs.readFileSync(path.join(game, 'assets', file)).toString('base64')
    }
    return read('index.html').replace(/<script src="([^"]+)"><\/script>/g, (_, name) => {
        const data = name === 'game.js'
            ? '<script>window.harborImages=' + JSON.stringify(images) + '</script>\n' : ''
        return data + '<script>' + read(name).replace(/<\/script/gi, '<\\/script') + '</script>'
    })
}

function pack() {
    const html = standalone()
    fs.cpSync(game, out, { recursive: true })
    fs.writeFileSync(path.join(out, 'standalone.html'), html)
}

module.exports = pack
module.exports.standalone = standalone
if (require.main === module) pack()
