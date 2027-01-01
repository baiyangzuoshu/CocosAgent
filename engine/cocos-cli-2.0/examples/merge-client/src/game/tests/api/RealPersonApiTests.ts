import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

export const realPersonApiEndpointIds = [
    NetRequestCode.RealInfo,
    NetRequestCode.RealReward,
    NetRequestCode.RealStart,
];

export function registerRealPersonApiTests(): void {
    registerHttpEndpointInventoryTest({ id: "API-REAL-PERSON-001", title: "Real-person PK endpoint inventory remains declared", ids: realPersonApiEndpointIds, group: "real person" });
}
