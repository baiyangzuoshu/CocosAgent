import { HttpCompatibleSocketRequestConfigs } from "../../Scripts/ServerProxy/HttpCSocketRConfigs";
import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { SocketId } from "../../Scripts/ServerProxy/msgID";
import { assert, assertEqual } from "../TestAssert";
import { registerTestCase } from "../TestCaseRegistry";

const expectedSocketRoutes: { [msgId: string]: string } = {
    [NetRequestCode.move]: SocketId.C2S_StageMove_Req,
    [NetRequestCode.merge]: SocketId.C2S_StageMerge_Req,
    [NetRequestCode.build]: SocketId.C2S_StageBuild_Req,
    [NetRequestCode.sell]: SocketId.C2S_StageSell_Req,
    [NetRequestCode.buildauto]: SocketId.C2S_StageBuildAuto_Req,
    [NetRequestCode.gem]: SocketId.C2S_StageGem_Req,
    [NetRequestCode.clipper]: SocketId.C2S_StageClipper_Req,
    [NetRequestCode.basebox]: SocketId.C2S_StageBaseBox_Req,
    [NetRequestCode.boxopen]: SocketId.C2S_StageBoxOpen_Req,
    [NetRequestCode.buildCd]: SocketId.C2S_StageBuildCd_Req,
    [NetRequestCode.acquire]: SocketId.C2S_StageAcquire_Req,
    [NetRequestCode.gowarehouse]: SocketId.C2S_RolePutIn_Req,
    [NetRequestCode.leavewarehouse]: SocketId.C2S_RolePullOut_Req,
    [NetRequestCode.MainTaskReward]: SocketId.C2S_TaskLineReward_Req,
    [NetRequestCode.activityGet]: SocketId.C2S_ActivityGet_Req,
    [NetRequestCode.DiamondBuy]: SocketId.C2S_CostDiamond_Req,
    [NetRequestCode.GiftRealInfo]: SocketId.C2S_GiftInfo_Req,
    [NetRequestCode.GiftInfiniteInfo]: SocketId.C2S_GiftInfiniteInfo_Req,
    [NetRequestCode.GiftInfiniteClaim]: SocketId.C2S_GiftInfiniteClaim_Req,
    [NetRequestCode.GiftRealTrigger]: SocketId.C2S_GiftTrigger_Req,
    [NetRequestCode.GiftRealBuy]: SocketId.C2S_CostDiamond_Req,
};

export function registerSocketMappingApiTests(): void {
    registerTestCase({
        id: "API-MAPPING-001",
        title: "HttpCSocketRConfigs contains one complete mapping per migrated interface",
        run: () => {
            const seen = new Set<string>();
            HttpCompatibleSocketRequestConfigs.forEach((entry) => {
                assert(!seen.has(entry.msgId), `Duplicate socket mapping: ${entry.msgId}`);
                seen.add(entry.msgId);
                assertEqual(entry.config.route, expectedSocketRoutes[entry.msgId], `Route mismatch for ${entry.msgId}`);
                assert(typeof entry.config.encode === "function", `Missing request encoder for ${entry.msgId}`);
                assert(typeof entry.config.decode === "function", `Missing response decoder for ${entry.msgId}`);
            });
            assertEqual(HttpCompatibleSocketRequestConfigs.length, Object.keys(expectedSocketRoutes).length, "Migrated socket interface mapping count changed");
        },
    });
}
