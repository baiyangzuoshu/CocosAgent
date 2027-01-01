import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { assert, assertEqual } from "../TestAssert";
import { registerTestCase } from "../TestCaseRegistry";
import { adminApiEndpointIds } from "./AdminApiTests";
import { boardApiEndpointIds } from "./BoardApiTests";
import { cardCollectionApiEndpointIds } from "./CardCollectionApiTests";
import { competitionApiEndpointIds } from "./CompetitionApiTests";
import { guideApiEndpointIds } from "./GuideApiTests";
import { loginApiEndpointIds } from "./LoginApiTests";
import { lotteryApiEndpointIds } from "./LotteryApiTests";
import { mapApiEndpointIds } from "./MapApiTests";
import { mistBoardApiEndpointIds } from "./MistBoardApiTests";
import { onhookApiEndpointIds } from "./OnhookApiTests";
import { orderApiEndpointIds } from "./OrderApiTests";
import { realPersonApiEndpointIds } from "./RealPersonApiTests";
import { shopApiEndpointIds } from "./ShopApiTests";
import { taskActivityApiEndpointIds } from "./TaskActivityApiTests";

const moduleEndpointIds = [
    ...loginApiEndpointIds,
    ...guideApiEndpointIds,
    ...shopApiEndpointIds,
    ...boardApiEndpointIds,
    ...mapApiEndpointIds,
    ...taskActivityApiEndpointIds,
    ...mistBoardApiEndpointIds,
    ...orderApiEndpointIds,
    ...onhookApiEndpointIds,
    ...lotteryApiEndpointIds,
    ...competitionApiEndpointIds,
    ...realPersonApiEndpointIds,
    ...cardCollectionApiEndpointIds,
    ...adminApiEndpointIds,
];

export function registerApiEndpointCoverageTests(): void {
    registerTestCase({
        id: "API-COVERAGE-001",
        title: "Every NetRequestCode endpoint belongs to a named API module",
        run: () => {
            const expected = Object.keys(NetRequestCode).map((key) => (NetRequestCode as { [key: string]: string })[key]);
            const actual = new Set(moduleEndpointIds);
            assertEqual(actual.size, moduleEndpointIds.length, "An endpoint was assigned to more than one API module");
            assertEqual(actual.size, expected.length, "API module endpoint inventory is incomplete");
            expected.forEach((endpoint) => assert(actual.has(endpoint), `Missing API module endpoint: ${endpoint}`));
        },
    });
}
