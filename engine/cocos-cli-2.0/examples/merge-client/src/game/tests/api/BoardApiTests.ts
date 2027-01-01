import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import * as Protocol from "../../Scripts/ServerProxy/Protocol";
import { convertNumberToLong } from "../../Scripts/ServerProxy/ProtoLongUtil";
import { SocketId } from "../../Scripts/ServerProxy/msgID";
import { createGameGeneratorBuildTestResponse } from "./fixtures/GameGeneratorBuildFixture";
import { assert, assertDefined, assertEqual } from "../TestAssert";
import { registerTestCase } from "../TestCaseRegistry";
import { registerSocketRequestResponseTest, SocketContractCase } from "./ApiTestSupport";
import { registerHttpEndpointInventoryTest } from "./ApiTestSupport";

const chessResponse = {
    show_maps: [{ id: 41001, gitemid: 101, num: 2, guid: 201, end_time: 0, state: 0, type: 4 }],
    maps: [{ id: 41002, gitemid: 102, num: 1, guid: 202, end_time: 0, state: 0, type: 4 }],
};

const commonBoardResponse = {
    ...chessResponse,
    pvp_count: 3,
    item_id: 41001,
};

function encodeRolePutInResponse(response: Parameters<typeof Protocol.encodeS2C_RolePutIn_Res>[0]): Uint8Array {
    const normalized = convertNumberToLong(response) as unknown as Parameters<typeof Protocol.encodeS2C_RolePutIn_Res>[0];
    normalized['store_count'] = response['store_count'];
    return Protocol.encodeS2C_RolePutIn_Res(normalized);
}

const boardSocketContracts: SocketContractCase[] = [
    { msgId: NetRequestCode.move, route: SocketId.C2S_StageMove_Req, request: { source: 11, dest: 22 }, requestDecode: Protocol.decodeC2S_StageMove_Req, response: commonBoardResponse, responseEncode: Protocol.encodeS2C_StageMove_Res },
    { msgId: NetRequestCode.merge, route: SocketId.C2S_StageMerge_Req, request: { source: 11, dest: 22 }, requestDecode: Protocol.decodeC2S_StageMerge_Req, response: commonBoardResponse, responseEncode: Protocol.encodeS2C_StageMerge_Res },
    { msgId: NetRequestCode.build, route: SocketId.C2S_StageBuild_Req, request: { id: 41001, source: 11, dest: 22 }, requestDecode: Protocol.decodeC2S_StageBuild_Req, response: { ...chessResponse, guide: 20, air_drop: 1, air_drop_time: 123 }, responseEncode: Protocol.encodeS2C_StageBuild_Res },
    { msgId: NetRequestCode.sell, route: SocketId.C2S_StageSell_Req, request: { id: 41001, source: 11 }, requestDecode: Protocol.decodeC2S_StageSell_Req, response: commonBoardResponse, responseEncode: Protocol.encodeS2C_StageSell_Res },
    { msgId: NetRequestCode.buildauto, route: SocketId.C2S_StageBuildAuto_Req, request: { id: 41001, source: 11, dest: "1-2" }, requestDecode: Protocol.decodeC2S_StageBuildAuto_Req, response: commonBoardResponse, responseEncode: Protocol.encodeS2C_StageBuildAuto_Res },
    { msgId: NetRequestCode.gem, route: SocketId.C2S_StageGem_Req, request: { gitemid: 11, dests: "1-2" }, requestDecode: Protocol.decodeC2S_StageGem_Req, response: commonBoardResponse, responseEncode: Protocol.encodeS2C_StageGem_Res },
    { msgId: NetRequestCode.clipper, route: SocketId.C2S_StageClipper_Req, request: { gitemid: 11, dests: "1-2,2-2" }, requestDecode: Protocol.decodeC2S_StageClipper_Req, response: commonBoardResponse, responseEncode: Protocol.encodeS2C_StageClipper_Res },
    { msgId: NetRequestCode.basebox, route: SocketId.C2S_StageBaseBox_Req, request: { id: 41001, gitemid: 11 }, requestDecode: Protocol.decodeC2S_StageBaseBox_Req, response: commonBoardResponse, responseEncode: Protocol.encodeS2C_StageBaseBox_Res },
    { msgId: NetRequestCode.boxopen, route: SocketId.C2S_StageBoxOpen_Req, request: { id: 41001 }, requestDecode: Protocol.decodeC2S_StageBoxOpen_Req, response: commonBoardResponse, responseEncode: Protocol.encodeS2C_StageBoxOpen_Res },
    { msgId: NetRequestCode.buildCd, route: SocketId.C2S_StageBuildCd_Req, request: { id: 41001, source: 11, cate: 1 }, requestDecode: Protocol.decodeC2S_StageBuildCd_Req, response: { ...commonBoardResponse, guide: 20 }, responseEncode: Protocol.encodeS2C_StageBuildCd_Res },
    { msgId: NetRequestCode.acquire, route: SocketId.C2S_StageAcquire_Req, request: { dest: 22 }, requestDecode: Protocol.decodeC2S_StageAcquire_Req, response: chessResponse, responseEncode: Protocol.encodeS2C_StageAcquire_Res },
    { msgId: NetRequestCode.gowarehouse, route: SocketId.C2S_RolePutIn_Req, request: { source: 11, item: 41001 }, requestDecode: Protocol.decodeC2S_RolePutIn_Req, response: { ...chessResponse, store_count: 2, store: [{ id: 41001, gitemid: 11, num: 1, guid: 201, end_time: 0, index: 0 }] }, responseEncode: Protocol.encodeS2C_RolePutIn_Res, responseEncodeRaw: encodeRolePutInResponse },
    { msgId: NetRequestCode.leavewarehouse, route: SocketId.C2S_RolePullOut_Req, request: { dest: 22, item: 41001 }, requestDecode: Protocol.decodeC2S_RolePullOut_Req, response: chessResponse, responseEncode: Protocol.encodeS2C_RolePullOut_Res },
];

export const boardApiEndpointIds = [
    NetRequestCode.Stage,
    NetRequestCode.use,
    NetRequestCode.move,
    NetRequestCode.sell,
    NetRequestCode.build,
    NetRequestCode.merge,
    NetRequestCode.recall,
    NetRequestCode.gowarehouse,
    NetRequestCode.warehouse,
    NetRequestCode.leavewarehouse,
    NetRequestCode.expandwarehouse,
    NetRequestCode.acquire,
    NetRequestCode.buildauto,
    NetRequestCode.heartbeat,
    NetRequestCode.buildCd,
    NetRequestCode.buildOpen,
    NetRequestCode.boxinfo,
    NetRequestCode.clipper,
    NetRequestCode.gem,
    NetRequestCode.basebox,
    NetRequestCode.boxopen,
    NetRequestCode.buy,
    NetRequestCode.enterGame,
    NetRequestCode.enterInfo,
    NetRequestCode.times,
    NetRequestCode.tear,
];

export function registerBoardApiTests(): void {
    registerSocketRequestResponseTest("API-BOARD-001", "Board and warehouse socket request/response contracts", boardSocketContracts);
    registerHttpEndpointInventoryTest({ id: "API-BOARD-002", title: "Board endpoint inventory remains declared", ids: boardApiEndpointIds, group: "board" });
}

export function registerBoardFixtureApiTests(): void {
    registerTestCase({
        id: "API-BOARD-FIXTURE-001",
        title: "Generator fixture returns a formal success response",
        run: () => {
            const response = createGameGeneratorBuildTestResponse({ sourceItemId: 10001, sourceGuid: 11, sourceGitemid: 12, sourceNum: 3, sourceState: 0, sourceEndTime: 0, sourceType: 1, targetGuid: 21 });
            const definedResponse = assertDefined(response, "Generator fixture was disabled or did not return a response");
            const showMaps = assertDefined(definedResponse['show_maps'], "Generator fixture did not return show_maps");
            assertEqual(definedResponse['code'], 0, "Generator fixture should be a successful response");
            assertEqual(showMaps.length, 2, "Generator fixture should contain source and generated items");
            assertEqual(showMaps[0]['guid'], 11, "Generator fixture source guid changed");
            assertEqual(showMaps[0]['num'], 3, "Generator fixture source num changed");
            assertEqual(showMaps[1]['id'], 41001, "Generator fixture generated item id changed");
            assert(showMaps[1]['guid'] === 21, "Generator fixture generated guid changed");
        },
    });
}
