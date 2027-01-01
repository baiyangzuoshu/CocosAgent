import { UIControllerName } from "../Scripts/Config/UIEventName";
import { isDevTestEnabled, TestModule } from "./TestConfig";
import { registerAllApiTests, registerCoreApiTests } from "./api/ApiTests";
import { registerManualBuildNumTests, registerMapPlacementTests } from "./gameplay/GameplayRuleTests";
import { clearRegisteredTestCases, formatTestCaseResults, runRegisteredTestCases } from "./TestCaseRegistry";

type UIEventEmitter = (eventName: string, data?: unknown) => void;

export function runMainTests(emitUI: UIEventEmitter): void {
    if (!isDevTestEnabled(TestModule.MainSignGuide)) {
        return;
    }

    // TODO: 签到触发引导验证完成后删除，走真实签到界面加载链路。
    emitUI(UIControllerName.UIController_UIDaySign);
}

/** 开发环境运行不依赖场景节点的协议和测试夹具契约用例。 */
export async function runCoreContractTests(): Promise<string> {
    if (!isDevTestEnabled(TestModule.CoreContract)) {
        return "Core contract tests are disabled";
    }

    clearRegisteredTestCases();
    registerCoreApiTests();
    const results = await runRegisteredTestCases();
    return formatTestCaseResults(results);
}

/** 开发环境运行地图 footprint 和棋盘生成器数值规则用例。 */
export async function runGameplayRuleTests(): Promise<string> {
    clearRegisteredTestCases();
    if (isDevTestEnabled(TestModule.MapPlacement)) {
        registerMapPlacementTests();
    }
    if (isDevTestEnabled(TestModule.ManualBuildNum)) {
        registerManualBuildNumTests();
    }
    const results = await runRegisteredTestCases();
    return formatTestCaseResults(results);
}

/** 开发环境运行登录、长连接映射以及五组接口契约用例。 */
export async function runApiContractTests(): Promise<string> {
    clearRegisteredTestCases();
    if (isDevTestEnabled(TestModule.ApiContract)) {
        registerAllApiTests();
    }
    const results = await runRegisteredTestCases();
    return formatTestCaseResults(results);
}
