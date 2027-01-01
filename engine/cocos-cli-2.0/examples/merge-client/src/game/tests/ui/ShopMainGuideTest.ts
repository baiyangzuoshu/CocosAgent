import { GuideTriggerShopID } from '../../Scripts/Config/Constant';
import { UIControllerName } from '../../Scripts/Config/UIEventName';
import { isDevTestEnabled, TestModule } from '../TestConfig';

type UIEventEmitter = (eventName: string, data?: unknown) => void;

/** 开发环境模拟商店触发引导，不读取服务端引导未完成列表。 */
export function runShopMainGuideTest(emitUI: UIEventEmitter): void {
    if (!isDevTestEnabled(TestModule.ShopMainGuide)) {
        return;
    }

    emitUI(UIControllerName.UIController_UIMainTriggerGuide, {
        guideTriggerID: GuideTriggerShopID,
    });
}
