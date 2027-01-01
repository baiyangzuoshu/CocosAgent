export const width = 1440, height = 810, tile = 54
// Cocos 节点以屏幕中心为原点，关卡配置以左上角第一格为原点。
export function pos(x: number, y: number): [number,number,number] { return [x-width/2, height/2-y, 0] }
export const gridX = (x: number) => (x-9)*tile
export const gridY = (y: number) => (6-y)*tile
export const palette = {
    ink: [31,23,39], white: [255,245,212], muted: [180,192,218],
    gold: [255,198,76], red: [255,114,87], aqua: [89,236,218], dim: [62,63,89]
} satisfies Record<string,[number,number,number]>
