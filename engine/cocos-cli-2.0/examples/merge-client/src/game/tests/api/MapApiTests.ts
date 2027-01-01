import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

export const mapApiEndpointIds = [
    NetRequestCode.buildInfo,
    NetRequestCode.buyarea,
    NetRequestCode.buyBuilding,
    NetRequestCode.deleteBuilding,
    NetRequestCode.buildUpgrade,
    NetRequestCode.CityModel,
    NetRequestCode.moveBuilding,
    NetRequestCode.startBuildTask,
];

export function registerMapApiTests(): void {
    registerHttpEndpointInventoryTest({ id: "API-MAP-001", title: "Map HTTP endpoint inventory remains declared", ids: mapApiEndpointIds, group: "map" });
}
