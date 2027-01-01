import { GuideTriggerSeasonID } from "../../Scripts/Config/Constant";
import { UIControllerName } from "../../Scripts/Config/UIEventName";
import { isDevTestEnabled, TestModule } from "../TestConfig";

type UIEventEmitter = (eventName: string, data?: unknown) => void;

/** 开发环境模拟赛季触发引导，不读取服务端引导未完成列表。 */
export function runSeasonMainGuideTest(emitUI: UIEventEmitter): void {
    if (!isDevTestEnabled(TestModule.SeasonMainGuide)) {
        return;
    }

    emitUI(UIControllerName.UIController_UIMainTriggerGuide, {
        guideTriggerID: GuideTriggerSeasonID,
    });
}
