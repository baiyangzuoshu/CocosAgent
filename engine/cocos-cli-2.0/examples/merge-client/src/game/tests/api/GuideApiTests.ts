import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

export const guideApiEndpointIds = [
    NetRequestCode.Report,
    NetRequestCode.Guide,
    NetRequestCode.GuideTrigger,
];

export function registerGuideApiTests(): void {
    registerHttpEndpointInventoryTest({ id: "API-GUIDE-001", title: "Guide endpoint inventory remains declared", ids: guideApiEndpointIds, group: "guide" });
}
