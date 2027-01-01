import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

export const orderApiEndpointIds = [
    NetRequestCode.orderShow,
    NetRequestCode.menureward,
];

export function registerOrderApiTests(): void {
    registerHttpEndpointInventoryTest({ id: "API-ORDER-001", title: "Order endpoint inventory remains declared", ids: orderApiEndpointIds, group: "order" });
}
