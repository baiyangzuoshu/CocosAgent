import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

export const competitionApiEndpointIds = [
    NetRequestCode.WinInfo,
    NetRequestCode.WinReward,
    NetRequestCode.WinStart,
];

export function registerCompetitionApiTests(): void {
    registerHttpEndpointInventoryTest({ id: "API-COMPETITION-001", title: "Coin competition endpoint inventory remains declared", ids: competitionApiEndpointIds, group: "competition" });
}
