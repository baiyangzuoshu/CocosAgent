import { GuideTriggerLongOrderID } from '../../Scripts/Config/Constant';
import { UIControllerName } from '../../Scripts/Config/UIEventName';
import { isDevTestEnabled, TestModule } from '../TestConfig';

type UIEventEmitter = (eventName: string, data?: unknown) => void;

export type LongLineOrderTestCase = {
    id: string;
    title: string;
    expected: string;
};

export const LONG_LINE_ORDER_TEST_CASES: LongLineOrderTestCase[] = [
    {
        id: 'LONG-ORDER-001',
        title: '29_1 主界面长线订单入口',
        expected: '高亮实际 lock 节点，点击后打开 UIBuildTaskTip 并进入 29_2。',
    },
    {
        id: 'LONG-ORDER-002',
        title: '29_2 订单提示进入棋盘',
        expected: 'startBuildTask 成功后经 UIOpen 进入棋盘，等待 GameCreate ready 后派发 29_3。',
    },
    {
        id: 'LONG-ORDER-003',
        title: '29_3 设计院母棋引导',
        expected: '只高亮可操作的 tbGenerator.series=7 母棋，完成后提交 netGuideTrigger(29)。',
    },
];

/** 开发环境启动长线订单 29 的跨界面视觉验收，不读取服务端 guideTrigger。 */
export function runLongLineOrderTest(emitUI: UIEventEmitter): void {
    const enabled = isDevTestEnabled(TestModule.LongLineOrder);
    if (!enabled) {
        return;
    }

    emitUI(UIControllerName.UIController_UIMainTriggerGuide, {
        guideTriggerID: GuideTriggerLongOrderID,
    });
}
