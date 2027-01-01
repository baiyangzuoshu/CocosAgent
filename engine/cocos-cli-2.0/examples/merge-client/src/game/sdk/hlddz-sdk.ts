export interface PlayerProfile {
    avatarUrl: string;
    diamondCount: number;
    nickName: string;

    sessionKey: string;
    userid: string;
}

export interface PlayerAuth {
    sessionKey: string;
    userid: string;
    netType: number;
    canBuyDiamond: number;
    musicOn: number;
    soundEffectOn: number;
    realShare: number;
}
/**
 * 设备机型档位。
 *
 * 两端原始取值方向相反（app 端 `deviceGear` 为 1 低 / 2 中 / 3 高，
 * 微信 `wx.getDeviceBenchmarkInfo` 的 `modelLevel` 为 1 高 / 2 中 / 3 低），
 * SDK 统一成语义值，调用方无需关心原始编码。
 */
export type DeviceGear = 'low' | 'mid' | 'high';

/**
 * 设备基础信息。
 *
 * 只保留 app 端与微信小游戏端的字段交集。
 */
export interface DeviceBaseInfo {
    /**
     * CPU / SoC 型号；无法获取时为 `'unknown'`。
     *
     * 微信小游戏端仅 Android 提供（`wx.getDeviceInfo().cpuType`）。
     */
    cpu: string;
    /**
     * 设备内存，单位 MB；无法获取时为 0。
     */
    memoryMB: number;
    /**
     * 机型档位。
     */
    deviceGear: DeviceGear;
}
export const platform = {
    isMiniGameIOS: () => {
        return false;
    },
    isMiniGameWin: () => {
        return false;
    },
    isMiniGameMac: () => {
        return false;
    },
};

export const __HLDDZ_APP__ = false;
export const __HLDDZ_CP_DEV__ = true;
export const __HLDDZ_MINA__ = false;
export const __MINIGAME_STD_MINA__ = false;
/*          宏	            webdev	webbuild	mina（合入宿主）	mina（独立打包）	用途
    __HLDDZ_CP_DEV__	    isDev	false	       false	          false	       CP 本地开发环境开关
    __HLDDZ_MINA__	        false	false	       true	              false	       欢乐斗地主小游戏宿主环境
    __HLDDZ_APP__	        false	true	       false	          false	       欢乐斗地主 APP 端宿主环境
    __HLDDZ_CP_STANDALONE__	false	false	       false	          true	       CP 独立小游戏环境
    __MINIGAME_STD_MINA__	false	false	       true	              true	       小游戏环境（合入宿主或独立打包）均为 true
*/
