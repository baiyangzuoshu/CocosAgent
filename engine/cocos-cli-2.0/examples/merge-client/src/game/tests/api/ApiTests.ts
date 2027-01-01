import { registerAdminApiTests } from "./AdminApiTests";
import { registerApiEndpointCoverageTests } from "./ApiEndpointCoverageTests";
import { registerBoardApiTests, registerBoardFixtureApiTests } from "./BoardApiTests";
import { registerCardCollectionApiTests } from "./CardCollectionApiTests";
import { registerCompetitionApiTests } from "./CompetitionApiTests";
import { registerGuideApiTests } from "./GuideApiTests";
import { registerLoginApiTests } from "./LoginApiTests";
import { registerLotteryApiTests } from "./LotteryApiTests";
import { registerMapApiTests } from "./MapApiTests";
import { registerMistBoardApiTests } from "./MistBoardApiTests";
import { registerOnhookApiTests } from "./OnhookApiTests";
import { registerOrderApiTests } from "./OrderApiTests";
import { registerProtocolApiTests } from "./ProtocolApiTests";
import { registerRealPersonApiTests } from "./RealPersonApiTests";
import { registerShopApiTests } from "./ShopApiTests";
import { registerSocketMappingApiTests } from "./SocketMappingApiTests";
import { registerTaskActivityApiTests } from "./TaskActivityApiTests";
import { clearApiTrace, getApiTrace } from "./ApiTestSupport";
import { clearRegisteredTestCases, formatTestCaseResults, runRegisteredTestCases } from "../TestCaseRegistry";

export type ApiTestSuiteKey =
    | "all"
    | "login"
    | "board"
    | "map"
    | "taskActivity"
    | "shop"
    | "guide"
    | "mistBoard"
    | "order"
    | "onhook"
    | "lottery"
    | "competition"
    | "realPerson"
    | "cardCollection"
    | "admin";

const apiTestSuiteMap: { [key: string]: () => void } = {
    login: registerLoginApiTests,
    board: registerBoardApiTests,
    map: registerMapApiTests,
    taskActivity: registerTaskActivityApiTests,
    shop: registerShopApiTests,
    guide: registerGuideApiTests,
    mistBoard: registerMistBoardApiTests,
    order: registerOrderApiTests,
    onhook: registerOnhookApiTests,
    lottery: registerLotteryApiTests,
    competition: registerCompetitionApiTests,
    realPerson: registerRealPersonApiTests,
    cardCollection: registerCardCollectionApiTests,
    admin: registerAdminApiTests,
};

export function registerCoreApiTests(): void {
    registerProtocolApiTests();
    registerBoardFixtureApiTests();
}

export function registerAllApiTests(): void {
    registerLoginApiTests();
    registerProtocolApiTests();
    registerSocketMappingApiTests();
    registerBoardApiTests();
    registerMapApiTests();
    registerTaskActivityApiTests();
    registerShopApiTests();
    registerGuideApiTests();
    registerMistBoardApiTests();
    registerOrderApiTests();
    registerOnhookApiTests();
    registerLotteryApiTests();
    registerCompetitionApiTests();
    registerRealPersonApiTests();
    registerCardCollectionApiTests();
    registerAdminApiTests();
    registerApiEndpointCoverageTests();
}

export async function runApiTestSuite(suite: ApiTestSuiteKey): Promise<string> {
    clearRegisteredTestCases();
    clearApiTrace();
    if (suite === "all") {
        registerAllApiTests();
    } else {
        const registerSuite = apiTestSuiteMap[suite];
        if (!registerSuite) {
            return `Unknown API test suite: ${suite}`;
        }
        registerSuite();
    }

    const results = await runRegisteredTestCases();
    const summary = formatTestCaseResults(results);
    const trace = getApiTrace();
    return trace ? `${summary}\n\n接口请求/回包详情：\n${trace}` : summary;
}
