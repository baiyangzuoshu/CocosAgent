'use strict'
const { check } = require('./common.cjs')

// 按直接嵌套的 Piece 划分声明树。节点与组件共享槽位，收集完整棵树后再解析前向引用。
// 只对确定的字面量报错。动态子树、展开项和循环里的槽位由运行时按实例校验。
function scanPieces(ts, file, refs, stats) {
    const location = node => {
        const pos = file.getLineAndCharacterOfPosition(node.getStart(file))
        return file.fileName + ':' + (pos.line + 1) + ':' + (pos.character + 1)
    }
    const isPiece = node => (ts.isJsxElement(node) ? node.openingElement : node).tagName?.text === 'Piece'
    const fields = (node, key) => node.properties.filter(p => ts.isPropertyAssignment(p) && p.name.text === key)
    function literal(node) {
        if (ts.isNumericLiteral(node)) return Number(node.text)
        if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken &&
            ts.isNumericLiteral(node.operand)) return -Number(node.operand.text)
    }
    function tree(top, nested) {
        const names = new Map(), links = []
        let dynamic = nested
        stats.trees++
        function slot(node, reference = false) {
            const id = literal(node)
            if (id === undefined) {
                dynamic = true
                return
            }
            check(Number.isSafeInteger(id), 'VIEW_SLOT', location(node) + ' · slot 需要安全整数 ' + id)
            if (reference) {
                links.push({ id, node })
                stats.references++
            } else {
                check(!names.has(id), 'VIEW_SLOT', location(node) + ' · slot 重复 ' + id +
                    (names.has(id) ? '，首次声明于 ' + location(names.get(id)) : ''))
                names.set(id, node)
                stats.slots++
            }
        }
        function props(n) {
            if (ts.isObjectLiteralExpression(n)) {
                for (const p of fields(n, 'slot')) slot(p.initializer, true)
                for (const p of n.properties) if (ts.isPropertyAssignment(p)) props(p.initializer)
            } else if (ts.isArrayLiteralExpression(n)) {
                for (const item of n.elements) props(item)
            }
        }
        function parts(node) {
            if (!node || !ts.isArrayLiteralExpression(node)) {
                dynamic = true
                return
            }
            for (const part of node.elements) {
                if (!ts.isObjectLiteralExpression(part)) {
                    dynamic = true
                    continue
                }
                stats.components++
                if (part.properties.some(p => !ts.isPropertyAssignment(p) || ts.isComputedPropertyName(p.name))) dynamic = true
                for (const p of fields(part, 'slot')) slot(p.initializer)
                for (const p of fields(part, 'props')) props(p.initializer)
            }
        }
        function visit(node) {
            stats.nodes++
            const tag = ts.isJsxElement(node) ? node.openingElement : node
            for (const attr of tag.attributes.properties) {
                if (!ts.isJsxAttribute(attr) || attr.name.text === 'children') {
                    dynamic = true
                    continue
                }
                const init = attr.initializer
                const value = init && ts.isJsxExpression(init) ? init.expression : init
                if (attr.name.text === 'slot' && value) slot(value)
                if (attr.name.text === 'parts') parts(value)
            }
            if (ts.isJsxElement(node)) for (const child of node.children) {
                if (isPiece(child)) visit(child)
                else if (!ts.isJsxText(child) && !(ts.isJsxExpression(child) && !child.expression)) dynamic = true
            }
        }
        visit(top)
        if (dynamic) stats.dynamicTrees++
        else for (const { id, node } of links) {
            check(names.has(id), 'VIEW_SLOT', location(node) + ' · 当前视图未声明 slot ' + id)
        }
    }
    function assets(node) {
        if (ts.isPropertyAssignment(node) && node.name.text === 'asset' && ts.isStringLiteral(node.initializer)) {
            refs.push([node.initializer.text, location(node)])
        }
        ts.forEachChild(node, assets)
    }
    function scan(node, inTree = false) {
        if ((ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) && isPiece(node)) {
            if (!ts.isJsxElement(node.parent) || !isPiece(node.parent)) tree(node, inTree)
            const tag = ts.isJsxElement(node) ? node.openingElement : node
            for (const attr of tag.attributes.properties) if (attr.name?.text === 'parts') assets(attr)
            inTree = true
        }
        ts.forEachChild(node, child => scan(child, inTree))
    }
    scan(file)
}
module.exports = { scanPieces }
