'use strict'
const { deflateSync, inflateSync, crc32 } = require('node:zlib')
const { check } = require('./common.cjs')
const signature = Buffer.from('89504e470d0a1a0a', 'hex')

function size(bytes) {
    check(bytes.length > 32 && bytes.subarray(0, 8).equals(signature) &&
        bytes.toString('ascii', 12, 16) === 'IHDR', 'PNG', 'PNG 文件头无效')
    const w = bytes.readUInt32BE(16), h = bytes.readUInt32BE(20)
    check(w && h && w <= 8192 && h <= 8192 && w * h <= 16777216, 'PNG', 'PNG 尺寸超限')
    return [w, h]
}

function paeth(a, b, c) {
    const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c)
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

function decode(bytes) {
    const [w, h] = size(bytes)
    const channels = bytes[25] === 6 ? 4 : 3
    check(bytes[24] === 8 && [2, 6].includes(bytes[25]) && !bytes[26] && !bytes[27] && !bytes[28],
        'PNG', '合图需要非交错 RGB/RGBA 8 位 PNG')
    const chunks = []
    let complete = false
    for (let i = 8; i + 12 <= bytes.length;) {
        const end = i + 8 + bytes.readUInt32BE(i)
        const kind = bytes.toString('ascii', i + 4, i + 8)
        check(end + 4 <= bytes.length && crc32(bytes.subarray(i + 4, end)) === bytes.readUInt32BE(end),
            'PNG', 'PNG 数据块校验失败')
        check(kind !== 'tRNS' && kind !== 'acTL', 'PNG', '请将透明色或动画转换为静态 RGBA PNG')
        if (kind === 'IDAT') chunks.push(bytes.subarray(i + 8, end))
        if (kind === 'IEND') { complete = true; break }
        i = end + 4
    }
    const stride = w * channels + 1
    const raw = inflateSync(Buffer.concat(chunks), { maxOutputLength: stride * h })
    check(complete && raw.length === stride * h, 'PNG', 'PNG 数据不完整')
    const rgba = Buffer.alloc(w * h * 4, 255)
    for (let y = 0; y < h; y++) {
        const filter = raw[y * stride]
        check(filter <= 4, 'PNG', '未知 PNG 滤波器')
        for (let x = 0; x < stride - 1; x++) {
            const i = y * stride + 1 + x
            const a = x >= channels ? raw[i - channels] : 0
            const b = y ? raw[i - stride] : 0
            const c = y && x >= channels ? raw[i - stride - channels] : 0
            raw[i] += filter === 4 ? paeth(a, b, c) : filter === 3 ? (a + b) >> 1 :
                filter === 2 ? b : filter === 1 ? a : 0
            rgba[(y * w + Math.floor(x / channels)) * 4 + x % channels] = raw[i]
        }
    }
    return { w, h, rgba }
}

function chunk(type, data) {
    const result = Buffer.alloc(12 + data.length)
    result.writeUInt32BE(data.length)
    result.write(type, 4)
    data.copy(result, 8)
    result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4)
    return result
}

function encode(w, h, rgba) {
    const header = Buffer.alloc(13)
    header.writeUInt32BE(w)
    header.writeUInt32BE(h, 4)
    header[8] = 8
    header[9] = 6
    const rows = Buffer.alloc(h * (w * 4 + 1))
    for (let y = 0; y < h; y++) rgba.copy(rows, (w * 4 + 1) * y + 1, w * 4 * y, w * 4 * (y + 1))
    return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })),
        chunk('IEND', Buffer.alloc(0))])
}

// 水平分行，四周各挤出一像素，阻止线性采样相邻帧。
function atlas(items) {
    let x = 0, y = 0, row = 0, width = 0
    for (const item of items) {
        const [w, h] = item.size
        if (x + w + 2 > 2048) { x = 0; y += row; row = 0 }
        item.rect = [x + 1, y + 1, w, h]
        x += w + 2
        row = Math.max(row, h + 2)
        width = Math.max(width, x)
        check(width <= 2048 && y + row <= 2048, 'ATLAS_SIZE', '图集超过 2048，请分组')
    }
    const pixels = Buffer.alloc(width * (y + row) * 4)
    for (const item of items) {
        const [left, top, w, h] = item.rect
        const { rgba } = decode(item.bytes)
        for (let j = -1; j <= h; j++) {
            const src = Math.min(h - 1, Math.max(0, j)) * w * 4
            const dst = ((top + j) * width + left) * 4
            rgba.copy(pixels, dst, src, src + w * 4)
            rgba.copy(pixels, dst - 4, src, src + 4)
            rgba.copy(pixels, dst + w * 4, src + w * 4 - 4, src + w * 4)
        }
    }
    return encode(width, y + row, pixels)
}
module.exports = { size, decode, encode, atlas }
