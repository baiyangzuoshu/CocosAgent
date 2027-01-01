import { HttpCompatibleSocketRequestConfigs } from "../../Scripts/ServerProxy/HttpCSocketRConfigs";
import { decodeObject, encodeObject } from "../../Scripts/ServerProxy/ProtoLongUtil";
import { assert, assertDeepEqual, assertDefined, assertEqual } from "../TestAssert";
import { registerTestCase } from "../TestCaseRegistry";

type MessageCodec = { bivarianceHack(data: unknown): Uint8Array }['bivarianceHack'];
type MessageDecoder = (data: Uint8Array) => unknown;

export type ApiTraceContext = {
    msgId: string;
    route: string;
};

export type SocketContractCase = {
    msgId: string;
    route: string;
    request: unknown;
    requestDecode: MessageDecoder;
    response: unknown;
    responseEncode: MessageCodec;
    responseEncodeRaw?: MessageCodec;
};

export function registerSocketRequestResponseTest(
    id: string,
    title: string,
    contracts: SocketContractCase[],
): void {
    registerTestCase({
        id,
        title,
        run: () => {
            contracts.forEach((contract) => {
                const registered = assertDefined(
                    HttpCompatibleSocketRequestConfigs.find((entry) => entry.msgId === contract.msgId),
                    `Missing mapping for ${contract.msgId}`,
                );
                assertEqual(registered.config.route, contract.route, `Unexpected route for ${contract.msgId}`);
                const encodedRequest = encodeObject(
                    assertDefined(registered.config.encode, `Missing request encoder for ${contract.msgId}`),
                    contract.request,
                );
                recordApiTrace({ type: "REQUEST", contract, payload: contract.request, encoded: encodedRequest });
                const decodedRequest = decodeObject(contract.requestDecode, encodedRequest);
                assertDeepEqual(decodedRequest, contract.request, `Request round-trip failed for ${contract.msgId}`);

                const encodedResponse = contract.responseEncodeRaw
                    ? contract.responseEncodeRaw(contract.response)
                    : encodeObject(contract.responseEncode, contract.response);
                const decodedResponse = decodeObject(
                    assertDefined(registered.config.decode, `Missing response decoder for ${contract.msgId}`),
                    encodedResponse,
                );
                recordApiTrace({ type: "RESPONSE", contract, payload: decodedResponse, encoded: encodedResponse });
                assertDeepEqual(decodedResponse, contract.response, `Response round-trip failed for ${contract.msgId}`);
            });
        },
    });
}

export function clearApiTrace(): void {
    apiTraceLines.length = 0;
}

export function getApiTrace(): string {
    return apiTraceLines.join("\n");
}

export function recordApiTrace(data: {
    type: "REQUEST" | "RESPONSE";
    contract: ApiTraceContext;
    payload: unknown;
    encoded: Uint8Array;
}): void {
    const { type, contract, payload, encoded } = data;
    const payloadText = JSON.stringify(payload, null, 2) || String(payload);
    const line = [
        `[API-${type}] msgId=${contract.msgId} route=${contract.route}`,
        "payload:",
        payloadText,
        `bytes: ${bytesToHex(encoded)}`,
    ].join("\n");
    apiTraceLines.push(line);
    console.log(line);
}

function bytesToHex(bytes: Uint8Array): string {
    const result: string[] = [];
    for (let index = 0; index < bytes.length; index += 1) {
        const hex = bytes[index].toString(16);
        result.push(hex.length === 1 ? `0${hex}` : hex);
    }
    return result.join(" ");
}

const apiTraceLines: string[] = [];

export function assertHttpIdsDeclared(ids: string[], group: string): void {
    ids.forEach((msgId) => {
        assert(typeof msgId === "string" && msgId.length > 0, `${group} contains an empty endpoint id`);
    });
}

export function registerHttpEndpointInventoryTest(data: {
    id: string;
    title: string;
    ids: string[];
    group: string;
}): void {
    const { id, title, ids, group } = data;
    registerTestCase({
        id,
        title,
        run: () => assertHttpIdsDeclared(ids, group),
    });
}
