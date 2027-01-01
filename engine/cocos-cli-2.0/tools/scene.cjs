'use strict'
const { sources } = require('./assets.cjs')
const { prepare } = require('./build.cjs')

async function scene(root, options) {
    const nodes = [], dynamic = []
    sources(root, (ts, file, id) => {
        if (!id.endsWith('.tsx')) return
        function visit(node) {
            const pos = () => {
                const loc = file.getLineAndCharacterOfPosition(node.getStart(file))
                return { fileName: id, lineNumber: loc.line + 1, columnNumber: loc.character + 1 }
            }
            if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
                const attrs = node.attributes.properties
                const item = { type: node.tagName.getText(file), source: pos() }
                for (const prop of attrs) {
                    if (!ts.isJsxAttribute(prop)) continue
                    const attr = prop.name.getText(file)
                    const field = item.type === 'Piece' && attr === 'name' ? 'id' : attr
                    if (!['key', 'id'].includes(field)) continue
                    const init = prop.initializer
                    const value = init && ts.isJsxExpression(init) ? init.expression : init
                    if (value && ts.isStringLiteral(value)) item[field] = value.text
                    else if (field === 'key' && value && ts.isNumericLiteral(value)) item.key = Number(value.text)
                    else dynamic.push({ source: pos(), expression: prop.getText(file) })
                }
                nodes.push(item)
            }
            if (ts.isJsxExpression(node) && !ts.isJsxAttribute(node.parent)) {
                dynamic.push({ source: pos(), expression: node.getText(file).slice(0, 140) })
            }
            ts.forEachChild(node, visit)
        }
        visit(file)
    })
    const views = options.target === 'validate' ? (await prepare(root, options, true)).views : undefined
    const message = views ? '视图检查通过 · ' + views.trees + ' 棵声明树，' + views.nodes + ' 个节点，' +
        views.components + ' 个组件，' + views.slots + ' 个槽位，' + views.references + ' 处引用' +
        (views.dynamicTrees ? '，' + views.dynamicTrees + ' 棵含动态声明，需运行时复验' : '') :
        JSON.stringify({ nodes, dynamic }, null, 2)
    return { nodes, dynamic, views, message }
}
module.exports = { scene }
