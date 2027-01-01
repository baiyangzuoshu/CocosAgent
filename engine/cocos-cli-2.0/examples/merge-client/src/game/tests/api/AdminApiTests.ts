import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

export const adminApiEndpointIds = [
    NetRequestCode.admin_login,
    NetRequestCode.admin_item,
    NetRequestCode.admin_fogbagadd,
    NetRequestCode.admin_level,
    NetRequestCode.admin_delete,
    NetRequestCode.admin_order,
    NetRequestCode.role_effectmode,
];

export function registerAdminApiTests(): void {
    registerHttpEndpointInventoryTest({ id: "API-ADMIN-001", title: "Admin endpoint inventory remains declared", ids: adminApiEndpointIds, group: "admin" });
}
