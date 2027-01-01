/**
 * CP 启动配置 - 定义 CP 游戏的启动预制体和入口组件
 */

import UIRootUICtrl from "./Scripts/UI/UIRootUICtrl";

// #region auto-synced-types
interface CpStartConfig {
    /** 启动预制体在 Bundle 中的相对路径, 不需要 .prefab 文件扩展名 */
    prefab: string;
    /** 预制体实例化后挂载的入口组件 */
    component: typeof cc.Component;
}
// #endregion auto-synced-types

export const cpStartConfig: CpStartConfig = {
    prefab: 'GUI/UIRoot',
    component: UIRootUICtrl,
} as const;
