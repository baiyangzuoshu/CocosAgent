import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

export const onhookApiEndpointIds = [
    NetRequestCode.feedback,
    NetRequestCode.feedbackreward,
    NetRequestCode.airdrop,
    NetRequestCode.done,
    NetRequestCode.sand,
    NetRequestCode.heatfire,
];

export function registerOnhookApiTests(): void {
    registerHttpEndpointInventoryTest({ id: "API-ONHOOK-001", title: "Onhook endpoint inventory remains declared", ids: onhookApiEndpointIds, group: "onhook" });
}
