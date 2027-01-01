import { EventManager } from '../manager/EventManager';
import { decodeSocketPacket, PacketType, type SocketPacket } from '../../Scripts/ServerProxy/Protocol';
import { longToNumber } from '../../Scripts/ServerProxy/ProtoLongUtil';

interface Socket {
    readonly openEventType: string;
    readonly errorEventType: string;
    readonly closeEventType: string;
    connectError: boolean;
    valid: boolean;
    retryTimes: number;
    requestId: number;
    responseRoute: Map<string, string>;
    webSocket: WebSocket;
}

const RETRY_TIMES = 2;
const ZERO_BUFFER = new Uint8Array(0);
const SOCKET_RESPONSE_EVENT_PREFIX = '__SocketBinaryResponse__';
const SOCKET_ROUTE_ERROR_EVENT_PREFIX = '__SocketBinaryRouteError__';

export function getSocketBinaryResponseEvent(request: number): string {
    return SOCKET_RESPONSE_EVENT_PREFIX + request;
}

export function getSocketBinaryErrorResponseEvent(request: number): string {
    return `${SOCKET_RESPONSE_EVENT_PREFIX + request}_error`;
}

export function getSocketBinaryRouteErrorEvent(route: string): string {
    return `${SOCKET_ROUTE_ERROR_EVENT_PREFIX + route}_error`;
}

export interface SocketBinaryResponse {
    request: string;
    route: string;
    code: number;
    msg: string;
    body: Uint8Array;
    packet: SocketPacket;
}

export class SocketBinaryNet {
    private socketList: Socket[] = [];

    public addSocket(openEventType: string, errorEventType: string, closeEventType: string): number {
        const socket: Socket = {
            openEventType,
            errorEventType,
            closeEventType,
            connectError: false,
            valid: false,
            retryTimes: RETRY_TIMES,
            requestId: 0,
            responseRoute: new Map<string, string>(),
            webSocket: null as unknown as WebSocket,
        };
        let socketId = -1;
        const socketList = this.socketList;
        const socketCount = socketList.length;
        for (let i = 0; i < socketCount; i++) {
            let tempSocket = socketList[i];
            if (!tempSocket) {
                socketId = i;
                socketList[i] = socket;
                break;
            }
        }
        if (socketId < 0) {
            socketId = socketCount;
            socketList.push(socket);
        }
        return socketId;
    }

    public removeSocket(socketId: number): void {
        const socketList = this.socketList;
        const socketCount = socketList.length;
        if (socketId >= 0 && socketId < socketCount) {
            const socket = socketList[socketId];
            if (socket) {
                this.closeSocket(socket);
                socketList[socketId] = null as unknown as Socket;
            }
        }
    }

    public removeAllSocket(): void {
        const socketList = this.socketList;
        for (let i = socketList.length - 1; i >= 0; i--) {
            const socket = socketList[i];
            if (socket) {
                this.closeSocket(socket);
            }
            socketList.pop();
        }
    }

    public connect(socketId: number, address: string): void {
        const socketList = this.socketList;
        const socketCount = socketList.length;
        if (socketId >= 0 && socketId < socketCount) {
            const socket = socketList[socketId];
            if (socket) {
                this.closeSocket(socket);
                this.openSocket(socket, socketId, address);
            }
        }
    }

    public isConnected(socketId: number): boolean {
        const socketList = this.socketList;
        const socketCount = socketList.length;
        if (socketId >= 0 && socketId < socketCount) {
            const socket = socketList[socketId];
            if (socket) {
                if (socket.webSocket && socket.webSocket.readyState === WebSocket.OPEN) {
                    return true;
                } else {
                    return false;
                }
            } else {
                return false;
            }
        } else {
            return false;
        }
    }

    public request(socketId: number, route: string, body?: Uint8Array): string {
        const socketList = this.socketList;
        const socketCount = socketList.length;
        if (socketId >= 0 && socketId < socketCount) {
            const socket = socketList[socketId];
            if (socket) {
                if (socket.valid && socket.webSocket && socket.webSocket.readyState === WebSocket.OPEN) {
                    let requestId = ++socket.requestId;
                    if (requestId > 2147483647) {
                        requestId = 1;
                        socket.requestId = requestId;
                    }
                    if (!body) {
                        body = ZERO_BUFFER;
                    }
                    const request = `$${requestId}`;
                    const head = `${request};default;;${route};0;0;`;
                    const headLen = head.length;
                    const msgLen = headLen + body.length;
                    const uint8Array = new Uint8Array(msgLen);
                    for (let i = 0; i < headLen; i++) {
                        uint8Array[i] = head.charCodeAt(i);
                    }
                    uint8Array.set(body, headLen);
                    socket.responseRoute.set(request, route);
                    socket.webSocket.send(uint8Array.buffer);
                    return request;
                } else {
                    return null as unknown as string;
                }
            } else {
                return null as unknown as string;
            }
        } else {
            return null as unknown as string;
        }
    }

    public notify(socketId: number, route: string, buffer: Uint8Array): void {
        const socketList = this.socketList;
        const socketCount = socketList.length;
        if (socketId >= 0 && socketId < socketCount) {
            const socket = socketList[socketId];
            if (socket) {
                if (socket.valid && socket.webSocket && socket.webSocket.readyState === WebSocket.OPEN) {
                    if (!buffer) {
                        buffer = ZERO_BUFFER;
                    }
                    const head = `;default;;${route};0;0;`;
                    const headLen = head.length;
                    const msgLen = headLen + buffer.length;
                    const uint8Array = new Uint8Array(msgLen);
                    for (let i = 0; i < headLen; i++) {
                        uint8Array[i] = head.charCodeAt(i);
                    }
                    uint8Array.set(buffer, headLen);
                    socket.webSocket.send(uint8Array.buffer);
                }
            }
        }
    }

    public getResponseRoute(socketId: number): ReadonlyMap<string, string> {
        const socketList = this.socketList;
        const socketCount = socketList.length;
        if (socketId >= 0 && socketId < socketCount) {
            const socket = socketList[socketId];
            if (socket) {
                return socket.responseRoute;
            } else {
                return null as unknown as ReadonlyMap<string, string>;
            }
        } else {
            return null as unknown as ReadonlyMap<string, string>;
        }
    }

    public close(socketId: number): void {
        const socketList = this.socketList;
        const socketCount = socketList.length;
        if (socketId >= 0 && socketId < socketCount) {
            const socket = socketList[socketId];
            if (socket) {
                this.closeSocket(socket);
            }
        }
    }

    public closeAll(): void {
        const socketList = this.socketList;
        const socketCount = socketList.length;
        for (let i = 0; i < socketCount; i++) {
            const socket = socketList[i];
            if (socket) {
                this.closeSocket(socket);
            }
        }
    }

    private openSocket(socket: Socket, socketId: number, address: string): void {
        socket.webSocket = new WebSocket(address);
        socket.webSocket.binaryType = 'arraybuffer';
        socket.webSocket.onopen = (_event: Event): void => {
            socket.connectError = false;
            socket.retryTimes = RETRY_TIMES;
            socket.requestId = 0;
            socket.responseRoute = new Map<string, string>();
            socket.webSocket.send('M');
        };
        socket.webSocket.onerror = (_event: Event): void => {
            socket.connectError = true;
            if (socket.retryTimes > 0) {
                socket.retryTimes--;
                this.openSocket(socket, socketId, address);
            } else {
                socket.retryTimes = RETRY_TIMES;
                EventManager.getInstance().emit(socket.errorEventType, socketId);
            }
        };
        socket.webSocket.onmessage = (event: MessageEvent): void => {
            if (socket.valid) {
                let route = '';
                let request = '';
                let body: Uint8Array = ZERO_BUFFER;
                let sepCount = 1;
                let lastSepIndex = 0;
                const bytes = new Uint8Array(event.data);
                const byteLen = bytes.length;
                for (let i = 0; i < byteLen; i++) {
                    if (bytes[i] === 59) {
                        if (lastSepIndex < i) {
                            if (sepCount === 1) {
                                request = String.fromCharCode(...Array.from(bytes.subarray(lastSepIndex, i)));
                            } else if (sepCount === 4) {
                                route = String.fromCharCode(...Array.from(bytes.subarray(lastSepIndex, i)));
                            }
                        }
                        lastSepIndex = i + 1;
                        if (++sepCount >= 7) {
                            if (lastSepIndex < byteLen) {
                                body = bytes.subarray(lastSepIndex, byteLen);
                            } else {
                                body = ZERO_BUFFER;
                            }
                            break;
                        }
                    }
                }
                if (body) {
                    if (request) {
                        route = socket.responseRoute?.get(request) ?? route;
                        socket.responseRoute?.delete(request);
                    }

                    if (this.dispatchSocketPacket(socket, body, route)) {
                        return;
                    }

                    if (route) {
                        EventManager.getInstance().emit(route, body);
                    }
                }
            } else {
                const packageType = event.data[0];
                if (packageType === 'A') {
                    socket.valid = true;
                    EventManager.getInstance().emit(socket.openEventType, socketId);
                } else if (packageType === 'H') {
                    this.closeSocket(socket);
                    EventManager.getInstance().emit(socket.errorEventType, socketId);
                }
            }
        };
        socket.webSocket.onclose = (_event: CloseEvent): void => {
            if (socket.connectError) {
                socket.connectError = false;
            } else {
                EventManager.getInstance().emit(socket.closeEventType, socketId);
            }
        };
    }

    private closeSocket(socket: Socket): void {
        if (socket.webSocket) {
            const emptyCallback = function (): void {};
            socket.connectError = false;
            socket.valid = false;
            socket.retryTimes = RETRY_TIMES;
            socket.requestId = 0;
            socket.responseRoute.clear();
            socket.webSocket.onopen = emptyCallback;
            socket.webSocket.onerror = emptyCallback;
            socket.webSocket.onmessage = emptyCallback;
            socket.webSocket.onclose = emptyCallback;
            socket.webSocket.close();
            socket.webSocket = null as unknown as WebSocket;
        }
    }

    private dispatchSocketPacket(_socket: Socket, body: Uint8Array, route: string): boolean {
        let packet: SocketPacket = null as unknown as SocketPacket;
        try {
            packet = decodeSocketPacket(body);
        } catch {
            return false;
        }

        if (!this.isSocketPacket(packet)) {
            return false;
        }

        if (packet['type'] === PacketType.PacketNone || packet['type'] === PacketType.PacketRequest) {
            return true;
        }

        const payload = packet['body'] || ZERO_BUFFER;
        const requestID = packet['requestID'] || '';
        const request = parseInt(requestID, 10);
        const hasRequest = !isNaN(request) && request > 0;
        const dispatchRoute = route || packet['route'];
        const code = packet['code'] !== undefined ? longToNumber(packet['code']) : 0;

        if (code !== 0) {
            if (hasRequest) {
                EventManager.getInstance().emit(getSocketBinaryErrorResponseEvent(request), packet);
            }
            if (dispatchRoute) {
                EventManager.getInstance().emit(getSocketBinaryRouteErrorEvent(dispatchRoute), packet);
            }
            return true;
        }

        if (packet['type'] === PacketType.PacketResponse) {
            if (hasRequest) {
                EventManager.getInstance().emit(getSocketBinaryResponseEvent(request), payload);
            }
        }

        if (dispatchRoute) {
            EventManager.getInstance().emit(dispatchRoute, payload);
        }

        return true;
    }

    private isSocketPacket(packet: SocketPacket): boolean {
        return (
            !!packet &&
            (packet['requestID'] !== undefined ||
                packet['route'] !== undefined ||
                packet['type'] !== undefined ||
                packet['code'] !== undefined ||
                packet['msg'] !== undefined ||
                packet['body'] !== undefined)
        );
    }
}
