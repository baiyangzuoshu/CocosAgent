import { UIManager } from '../../../FrameWork/manager/UIManager';
import { ActivityType, UIName } from '../../Config/UIName';
import { ModelName } from '../../Config/Constant';
import DataManager from '../../Manager/DataManager';
import type MistDataModel from '../../DataModel/MistDataModel';

const Mist2PopupNames: Readonly<Record<string, string>> = {
    [UIName.UIMistCollection]: UIName.UIMist2Collection,
    [UIName.UIMistScore]: UIName.UIMist2Score,
    [UIName.UIMistTask]: UIName.UIMist2Task,
    [UIName.UIMistReward]: UIName.UIMist2Reward,
    [UIName.UIMistOver]: UIName.UIMist2Over,
    [UIName.UIMistResult]: UIName.UIMist2Result,
    [UIName.UIMistRule]: UIName.UIMist2Rule,
};

/** 弹窗跟随所属棋盘；初始化时以管理器登记的实际实例确定关闭路径。 */
export function getMistPopupUIName(uiName: string, node?: cc.Node, activityId?: number): string {
    const mist2Name = Mist2PopupNames[uiName];
    if (!mist2Name) return uiName;
    if (activityId !== undefined) return activityId === ActivityType.MistBoard2 ? mist2Name : uiName;
    const manager = UIManager.Instance;
    if (node) return manager.GetUIView(mist2Name) === node ? mist2Name : uiName;

    const mist2Views = [UIName.UIGameMist2, ...Object.values(Mist2PopupNames)];
    const hasMist2View = mist2Views.some(path => {
        const view = manager.GetUIView(path);
        // closeSelf 在隐藏源弹窗后、销毁前派发下一个弹窗事件，结算链仍保留该归属。
        return !!view && cc.isValid(view, true);
    });
    return hasMist2View ? mist2Name : uiName;
}

export function getMistDataModel(node: cc.Node): MistDataModel {
    const mist2Views = [UIName.UIGameMist2, ...Object.values(Mist2PopupNames)];
    const isMist2 = mist2Views.some(path => UIManager.Instance.GetUIView(path) === node);
    return DataManager.getInstance().getModel(isMist2 ? ModelName.Mist2Data : ModelName.MistData) as MistDataModel;
}
