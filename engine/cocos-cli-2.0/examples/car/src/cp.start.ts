import UIRootUICtrl from './Scripts/UI/UIRootUICtrl';

/**
 * CP 启动配置 - 定义 CP 游戏的启动预制体和入口组件
 */

interface CpStartConfig {
    /** 启动预制体在 Bundle 中的路径 */
    prefab: 'GUI/UIRoot';
    /** 预制体实例化后挂载的入口组件 */
    component: typeof cc.Component;
}

export const cpStartConfig: CpStartConfig = {
    prefab: 'GUI/UIRoot',
    component: UIRootUICtrl,
} as const;
