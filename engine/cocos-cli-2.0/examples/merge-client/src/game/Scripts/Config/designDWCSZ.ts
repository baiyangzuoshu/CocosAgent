/**
 * 设计分辨率配置 - 纯值，零依赖
 * 横屏时 width > height，竖屏时 height > width，运行时由 boot.ts 根据 orientation 决定
 */

export const designDWCSZ = {
    /** 设计宽度（横屏为长边） */
    designWidth: 1334,
    /** 设计高度（横屏为短边） */
    designHeight: 750,
    /** APP PC 端缩放比例 */
    appScale: 0.8,
    /** APP PC 端顶部栏高度（从 designHeight 中扣除） */
    appTopBarHeight: 30,
} as const;
