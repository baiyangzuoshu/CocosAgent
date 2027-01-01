// 坐标相对 Board 中心。背景覆盖常见比例下的扩展区域。
export const fit = 'landscape'
export const layout = {
    board: [1334, 750],
    sky: [2672, 1032],
    chapter: [-347, 224, 0],
    title: [-347, 133, 0],
    hint: [-347, 44, 0],
    count: [-347, -63, 0],
    restart: [-347, -190, 0],
    map: [278, 0, 0]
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
