import {
    C2S_EnterGame_Req,
    C2S_Ping_Req,
    decodeC2S_EnterGame_Req,
    decodeC2S_Ping_Req,
    encodeC2S_EnterGame_Req,
    encodeC2S_Ping_Req,
} from "../../Scripts/ServerProxy/Protocol";
import { SocketId } from "../../Scripts/ServerProxy/msgID";
import { assertDeepEqual, assertEqual } from "../TestAssert";
import { registerTestCase } from "../TestCaseRegistry";

export function registerProtocolApiTests(): void {
    registerTestCase({
        id: "API-PROTOCOL-001",
        title: "Ping request keeps the empty protobuf contract",
        run: () => {
            const request: C2S_Ping_Req = {};
            const encoded = encodeC2S_Ping_Req(request);
            const decoded = decodeC2S_Ping_Req(encoded);
            assertDeepEqual(decoded, request, "Empty ping request should remain an empty message");
            assertEqual(encoded.length, 0, "Empty ping request should not contain a legacy packet header");
        },
    });

    registerTestCase({
        id: "API-PROTOCOL-002",
        title: "Namespace and login routes remain stable",
        run: () => {
            assertEqual(SocketId.C2S_Namespace_Connect, "_OnNamespaceConnect", "Namespace route changed");
            assertEqual(SocketId.C2S_EnterGame_Req, "Login", "Login request route changed");
            assertEqual(SocketId.S2C_EnterGame_Res, "Login", "Login response route changed");
        },
    });

    registerTestCase({
        id: "API-PROTOCOL-003",
        title: "Login request protobuf keeps token",
        run: () => {
            const request: C2S_EnterGame_Req = { token: "test-token" };
            const decoded = decodeC2S_EnterGame_Req(encodeC2S_EnterGame_Req(request));
            assertEqual(decoded["token"], request["token"], "Login token was not preserved by protobuf round-trip");
        },
    });
}
