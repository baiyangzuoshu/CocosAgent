// 坐标相对 Board 中心。背景覆盖常见比例下的扩展区域。
export const fit = 'portrait'
export const layout = {
    board: [750, 1334],
    sky: [750, 1668],
    chapter: [0, 534, 0],
    title: [0, 442, 0],
    hint: [0, 345, 0],
    count: [0, -361, 0],
    restart: [0, -496, 0],
    map: [0, 0, 0]
} satisfies {
    board: [number, number]
    sky: [number, number]
    chapter: [number, number, number]
    title: [number, number, number]
    hint: [number, number, number]
    count: [number, number, number]
    restart: [number, number, number]
    map: [number, number, number]
}
