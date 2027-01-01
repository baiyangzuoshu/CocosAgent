import harbor from './assets/harbor.png'
import star from './assets/star.png'
import boat from './assets/boat.png'
import balance from './assets/balance.png'
import sun from './assets/sun.png'
import sea from './assets/sea.png'
import shade from './assets/shade.png'
import paper from './assets/paper.png'

export const images = { harbor, star, boat, balance, sun, sea, shade, paper } as const
export type ImageKey = keyof typeof images

// 构建器静态读取这个 JSON 字面量，不执行配置脚本。
export const pipeline = {
    "dynamic": { "icons": "assets" },
    "atlases": [["assets/sea.png", "assets/sun.png", "assets/star.png", "assets/balance.png"]],
    "bundles": { "journal": ["assets/paper.png", "assets/shade.png"] },
    "remote": {}
} as const
