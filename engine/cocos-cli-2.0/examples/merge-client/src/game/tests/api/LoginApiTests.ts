import { NetRequestCode } from "../../Scripts/ServerProxy/NetRequestCode";
import { EServer, decodeC2S_EnterGame_Req, decodeS2C_EnterGame_Res, encodeC2S_EnterGame_Req, encodeS2C_EnterGame_Res } from "../../Scripts/ServerProxy/Protocol";
import { SocketId } from "../../Scripts/ServerProxy/msgID";
import { decodeObject, encodeObject } from "../../Scripts/ServerProxy/ProtoLongUtil";
import { assertDeepEqual, assertEqual } from "../TestAssert";
import { registerTestCase } from "../TestCaseRegistry";
import { recordApiTrace } from "./ApiTestSupport";

export const loginApiEndpointIds = [NetRequestCode.Login];

export function registerLoginApiTests(): void {
    registerTestCase({
        id: "API-LOGIN-001",
        title: "Login request and response protobuf contract",
        run: () => {
            const request = { token: "test-token" };
            const response = { result: EServer.ServerSuccess, config: {} };
            const encodedRequest = encodeC2S_EnterGame_Req(request);
            const decodedRequest = decodeC2S_EnterGame_Req(encodedRequest);
            recordApiTrace({
                type: "REQUEST",
                contract: { msgId: NetRequestCode.Login, route: SocketId.C2S_EnterGame_Req },
                payload: request,
                encoded: encodedRequest,
            });
            const encodedResponse = encodeObject(encodeS2C_EnterGame_Res, response);
            const decodedResponse = decodeObject(
                decodeS2C_EnterGame_Res,
                encodedResponse,
            );
            recordApiTrace({
                type: "RESPONSE",
                contract: { msgId: NetRequestCode.Login, route: SocketId.S2C_EnterGame_Res },
                payload: decodedResponse,
                encoded: encodedResponse,
            });
            assertDeepEqual(decodedRequest, request, "Login request round-trip failed");
            assertDeepEqual(decodedResponse, response, "Login response round-trip failed");
            assertEqual(SocketId.C2S_EnterGame_Req, "Login", "Login route changed");
            assertEqual(NetRequestCode.Login, "koigame/merge/login", "HTTP login endpoint changed");
        },
    });
}
