/**
 * CP 配置 - 纯值，零依赖，可被 src/game 内部任何模块安全引用
 */

// #region auto-synced-types
interface ClientTypeOptions {
    android: number;
    ios: number;
    ohos: number;
    ohosPc: number;
    mac: number;
    win: number;
}

interface CpConfig {
    /** CP 游戏是横屏还是竖屏 */
    orientation: 'landscape' | 'portrait';
    /** CP 在欢乐斗地主平台的注册 ID，用于 SDK 鉴权和支付等接口 */
    cpId: number;
    /** CP 标识符，用于 Bundle 命名（拼接为 `Bundle${cpName}`）等 */
    cpName: string;
    /** CP 显示名称 */
    cpGameName: string;
    standalone?: {
        /** 独立小游戏 App ID */
        appId: string;
        /** 独立小游戏 激励视频广告单元 ID */
        rewardedVideoAdUnitId?: string;
        /** 独立小游戏 Client Type */
        clientType: ClientTypeOptions;
        /** 独立小游戏 版本号 */
        version: `${number}.${number}.${number}.${number}`;
    };
}
// #endregion auto-synced-types

export const cpConfig: CpConfig = {
    orientation: 'portrait',
    cpId: 10006,
    cpName: 'DWCSZ',
    cpGameName: '动物城市长',
} as const;
