import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import * as Protocol from "../../Scripts/ServerProxy/Protocol";
import { SocketId } from "../../Scripts/ServerProxy/msgID";
import { registerHttpEndpointInventoryTest, registerSocketRequestResponseTest, SocketContractCase } from "./ApiTestSupport";

const shopSocketContracts: SocketContractCase[] = [
    { msgId: NetRequestCode.DiamondBuy, route: SocketId.C2S_CostDiamond_Req, request: { type: 1, id: 20001, unique_id: "shop-test" }, requestDecode: Protocol.decodeC2S_CostDiamond_Req, response: { show: [{ id: 10001, num: 1, gitemid: 0, guid: 0 }], leftdiamondcount: 99, unique_id: "shop-test" }, responseEncode: Protocol.encodeS2C_CostDiamond_Res },
    { msgId: NetRequestCode.GiftRealInfo, route: SocketId.C2S_GiftInfo_Req, request: {}, requestDecode: Protocol.decodeC2S_GiftInfo_Req, response: { gift: [{ instance_id: "gift-1", config_id: 10001, status: Protocol.GiftPackStatus.GIFT_PACK_STATUS_ACTIVE, entry_visible: true }] }, responseEncode: Protocol.encodeS2C_GiftInfo_Res },
    { msgId: NetRequestCode.GiftRealTrigger, route: SocketId.C2S_GiftTrigger_Req, request: { scene: Protocol.GiftTriggerScene.GIFT_TRIGGER_SCENE_UPGRADE_POPUP_CLOSED }, requestDecode: Protocol.decodeC2S_GiftTrigger_Req, response: { gift: [{ instance_id: "gift-1", config_id: 10001, status: Protocol.GiftPackStatus.GIFT_PACK_STATUS_ACTIVE }], popup_instance_id: "gift-1" }, responseEncode: Protocol.encodeS2C_GiftTrigger_Res },
    { msgId: NetRequestCode.GiftRealBuy, route: SocketId.C2S_CostDiamond_Req, request: { type: 2, id: 10001, instance_id: "gift-1", unique_id: "pay-1" }, requestDecode: Protocol.decodeC2S_CostDiamond_Req, response: { show: [{ id: 10002, num: 100, gitemid: 0, guid: 0 }], leftdiamondcount: 88, gift: [{ instance_id: "gift-1", config_id: 10001, status: Protocol.GiftPackStatus.GIFT_PACK_STATUS_PURCHASED }], bill_no: "bill-1", unique_id: "pay-1" }, responseEncode: Protocol.encodeS2C_CostDiamond_Res },
];

export const shopApiEndpointIds = [
    NetRequestCode.stageUse,
    NetRequestCode.ShopInfo,
    NetRequestCode.ShopBuy,
    NetRequestCode.Giftinfo,
    NetRequestCode.GiftRealInfo,
    NetRequestCode.GiftRealTrigger,
    NetRequestCode.GiftRealBuy,
    NetRequestCode.Ordertoken,
    NetRequestCode.DiamondBuy,
];

export function registerShopApiTests(): void {
    registerSocketRequestResponseTest("API-SHOP-001", "Shop socket request/response contracts", shopSocketContracts);
    registerHttpEndpointInventoryTest({ id: "API-SHOP-002", title: "Shop HTTP endpoint inventory remains declared", ids: shopApiEndpointIds, group: "shop" });
}
