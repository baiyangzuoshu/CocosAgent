import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

export const mistBoardApiEndpointIds = [
    NetRequestCode.fogboardinfo,
    NetRequestCode.fogboardbuild,
    NetRequestCode.fogboardmove,
    NetRequestCode.fogboardmerge,
    NetRequestCode.fogboarddig,
    NetRequestCode.fogboardconsume,
    NetRequestCode.fogboardput,
    NetRequestCode.fogboardshadecheck,
    NetRequestCode.foghandbookInfo,
    NetRequestCode.foghandbookPoint,
    NetRequestCode.foghandbookReward,
    NetRequestCode.fogboardTaskinfo,
    NetRequestCode.fogboardTaskreward,
    NetRequestCode.fogboardSeasonsettlement,
];

export function registerMistBoardApiTests(): void {
    registerHttpEndpointInventoryTest({ id: "API-MIST-001", title: "Mist board endpoint inventory remains declared", ids: mistBoardApiEndpointIds, group: "mist board" });
}
