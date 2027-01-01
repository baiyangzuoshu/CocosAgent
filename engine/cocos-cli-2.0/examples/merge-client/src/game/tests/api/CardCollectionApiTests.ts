import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

export const cardCollectionApiEndpointIds = [
    NetRequestCode.CardCollectionInfo,
    NetRequestCode.CardCollectionOpen,
    NetRequestCode.CardCollectionRead,
    NetRequestCode.CardCollectionStation,
];

export function registerCardCollectionApiTests(): void {
    registerHttpEndpointInventoryTest({ id: "API-CARD-COLLECTION-001", title: "Card collection endpoint inventory remains declared", ids: cardCollectionApiEndpointIds, group: "card collection" });
}
