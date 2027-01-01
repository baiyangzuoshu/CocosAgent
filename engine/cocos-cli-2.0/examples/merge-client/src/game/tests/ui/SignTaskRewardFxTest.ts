import { UIName } from "../../Scripts/Config/UIName";
import UIDaySignUICtrl from "../../Scripts/UI/Main/UIDaySignUICtrl";
import { UIManager } from "../../FrameWork/manager/UIManager";
import { isDevTestEnabled, TestModule } from "../TestConfig";

export type SignTaskRewardFxTestTaskId = 1 | 2 | 3 | 4;

type UIDaySignTestCtrl = {
    playTaskFx(taskId: SignTaskRewardFxTestTaskId, onComplete: () => void): void;
};

/** 开发测试：签到 UI 加载完成后，直接播放指定任务按钮的完成动效，不发送领奖请求。 */
export function runSignTaskRewardFxTest(taskId: SignTaskRewardFxTestTaskId = 1): boolean {
    if (!isDevTestEnabled(TestModule.MainSignTaskRewardFx)) {
        return false;
    }

    const view = UIManager.Instance && UIManager.Instance.GetUIView(UIName.UIDaySign);
    const ctrl = view && view.getComponent(UIDaySignUICtrl);
    if (!ctrl || !cc.isValid(ctrl)) {
        return false;
    }

    const testCtrl = ctrl as unknown as UIDaySignTestCtrl;
    testCtrl.playTaskFx(taskId, () => undefined);
    return true;
}
