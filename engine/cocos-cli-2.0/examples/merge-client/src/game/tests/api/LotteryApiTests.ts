import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

export const lotteryApiEndpointIds = [
    NetRequestCode.roleLotteryInfo,
    NetRequestCode.roleLottery,
    NetRequestCode.roleLotteryDo,
    NetRequestCode.roleLotteryCost,
];

export function registerLotteryApiTests(): void {
    registerHttpEndpointInventoryTest({ id: "API-LOTTERY-001", title: "Lottery endpoint inventory remains declared", ids: lotteryApiEndpointIds, group: "lottery" });
}
