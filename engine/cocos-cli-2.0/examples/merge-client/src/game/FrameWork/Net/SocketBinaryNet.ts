import { EventManager } from '../manager/EventManager';
import { decodeSocketPacket, PacketType, type SocketPacket } from '../../Scripts/ServerProxy/Protocol';
import { longToNumber } from '../../Scripts/ServerProxy/ProtoLongUtil';

interface Socket {
    readonly openEventType: string;
    readonly errorEventType: string;
    readonly closeEventType: string;
    connectError: boolean;
    valid: boolean;
    requestId: number;
    responseRoute: Map<string, string>;
    packetRouteHistory: Set<string>;
    webSocket: WebSocket | null;
}

type WebSocketMessageOptions = {
    socket: Socket;
    socketId: number;
    webSocket: WebSocket;
    closeSocket: (socket: Socket) => void;
};

const ZERO_BUFFER = new Uint8Array(0);
const SOCKET_PACKET_ROUTE_HISTORY_LIMIT = 10;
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

class WebSocketMessage {
    private readonly socket: Socket;
    private readonly socketId: number;
    private readonly webSocket: WebSocket;
    private readonly closeSocket: (socket: Socket) => void;

    constructor(options: WebSocketMessageOptions) {
        this.socket = options.socket;
        this.socketId = options.socketId;
        this.webSocket = options.webSocket;
        this.closeSocket = options.closeSocket;
    }

    public onOpen = (_event: Event): void => {
        if (!this.isCurrentSocket()) {
            return;
        }
        this.socket.connectError = false;
        this.socket.requestId = 0;
        this.socket.responseRoute = new Map<string, string>();
        this.socket.packetRouteHistory = new Set<string>();
        this.webSocket.send('M');
    };

    public onError = (_event: Event): void => {
        if (!this.isCurrentSocket()) {
            return;
        }
        if (this.socket.connectError) {
            return;
        }
        this.socket.connectError = true;
        EventManager.getInstance().emit(this.socket.errorEventType, this.socketId);
    };

    public onMessage = (event: MessageEvent): void => {
        if (!this.isCurrentSocket()) {
            return;
        }
        // valid=true 表示握手已完成，进入正常数据收发阶段
        if (this.socket.valid) {
            // ── 解析二进制包头 ──
            // 协议格式：$request;default;;route;0;0;<protobuf body>
            //            字段1    字段2    字段3 字段4 字段5 字段6  字段7=body
            // 字段之间以分号 `;`（ASCII 59）分隔，共 7 个分隔符
            //   字段1 (request)  : 请求ID，如 "$123"
            //   字段2 (default)  : namespace，固定值
            //   字段3 (空)       : 空字段（两个连续分号 ;;）
            //   字段4 (route)    : 路由名，如 "Login"
            //   字段5 (type)     : 类型标记
            //   字段6 (reserve)  : 保留字段
            //   字段7之后        : 剩余全部字节为 protobuf body
            const SEMICOLON = 59; // `;` 的 ASCII 码
            const TOTAL_HEADER_FIELDS = 7; // 包头共 7 个分隔符，第 7 个之后即 body

            let route = '';
            let request = '';
            let body: Uint8Array = ZERO_BUFFER;
            let sepCount = 1; // 从 1 开始：第 1 个分隔符之前是字段1（request）
            let lastSepIndex = 0; // 上一个分隔符的下一个字节位置
            const bytes = new Uint8Array(event.data);
            const byteLen = bytes.length;

            // 逐字节扫描，找 `;` 分隔符，解析字段1（request）和字段4（route）
            for (let i = 0; i < byteLen; i++) {
                if (bytes[i] === SEMICOLON) {
                    if (lastSepIndex < i) {
                        //$request;default;;route;0;0;<protobuf body>
                        //  ①       ②        ③    ④   ⑤ ⑥  ⑦=body起始
                        if (sepCount === 1) {
                            request = String.fromCharCode(...Array.from(bytes.subarray(lastSepIndex, i)));
                        } else if (sepCount === 4) {
                            route = String.fromCharCode(...Array.from(bytes.subarray(lastSepIndex, i)));
                        }
                    }
                    lastSepIndex = i + 1;
                    // 遇到第 7 个分隔符：6 个头字段已全部跳过，剩余字节就是 body
                    if (++sepCount >= TOTAL_HEADER_FIELDS) {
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
                // request 存在时，从 responseRoute 映射表反查并清理 route
                // （request 由 SocketBinaryNet.request() 发送时写入映射）
                if (request !== '') {
                    route = this.socket.responseRoute?.get(request) || route;
                    this.socket.responseRoute?.delete(request);
                    this.socket.packetRouteHistory?.delete(request);
                }

                // 尝试按 protobuf SocketPacket 协议解码并分派事件
                // 成功则在 dispatchSocketPacket 内完成所有事件派发，直接返回
                if (this.dispatchSocketPacket(body, route)) {
                    return;
                }

                // 非 SocketPacket 格式的原始消息，按 route 直接派发
                if (route !== '') {
                    EventManager.getInstance().emit(route, body);
                }
            }
        } else {
            // ── 握手阶段 ──
            // 连接建立后客户端先发 "M"（Magic），服务端回 "A"（Authenticate）表示握手成功
            // 收到 "H"（Heartbeat/Kick）表示服务端要求断开
            const packageType = event.data[0];
            if (packageType === 'A') {
                // 握手确认：标记 socket 为可用，派发 open 事件通知上层
                this.socket.valid = true;
                const openEventType = this.socket.openEventType;
                EventManager.getInstance().emit(openEventType, this.socketId);
            } else if (packageType === 'H') {
                // 服务端踢出/心跳超时：主动关闭连接并派发 error 事件
                this.closeSocket(this.socket);
                EventManager.getInstance().emit(this.socket.errorEventType, this.socketId);
            }
        }
    };

    public onClose = (_event: CloseEvent): void => {
        if (!this.isCurrentSocket()) {
            return;
        }
        if (this.socket.connectError) {
            this.socket.connectError = false;
        } else {
            EventManager.getInstance().emit(this.socket.closeEventType, this.socketId);
        }
    };

    private isCurrentSocket(): boolean {
        return this.socket.webSocket === this.webSocket;
    }

    private dispatchSocketPacket(body: Uint8Array, route: string): boolean {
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
        const requestID: string = packet['requestID'] ?? '';
        const request = parseInt(requestID, 10);
        const hasRequest = !isNaN(request) && request > 0;
        const dispatchRoute = route || packet['route'] || '';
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

export class SocketBinaryNet {
    private socketList: Socket[] = [];

    public addSocket(openEventType: string, errorEventType: string, closeEventType: string): number {
        const socket: Socket = {
            openEventType,
            errorEventType,
            closeEventType,
            connectError: false,
            valid: false,
            requestId: 0,
            responseRoute: new Map<string, string>(),
            packetRouteHistory: new Set<string>(),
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

    public request(socketId: number, route: string, body: Uint8Array): string {
        const socketList = this.socketList;
        const socketCount = socketList.length;
        if (socketId >= 0 && socketId < socketCount) {
            const socket = socketList[socketId];
            if (socket && socket.valid) {
                if (socket.webSocket?.readyState === WebSocket.OPEN) {
                    let requestId = ++socket.requestId;
                    if (requestId > 2147483647) {
                        //2147483647 = 2³¹ - 1，即 signed 32-bit integer 的最大值（INT32_MAX）。
                        requestId = 1;
                        socket.requestId = requestId;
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

                    const responseRoute = socket.responseRoute as Map<string, string>;
                    responseRoute.set(request, route);

                    const isPacketRequest = this.isSocketPacketRequest(body);
                    if (isPacketRequest) {
                        socket.packetRouteHistory.add(request);
                    }
                    try {
                        socket.webSocket.send(uint8Array.buffer);
                    } catch (error) {
                        responseRoute.delete(request);
                        socket.packetRouteHistory.delete(request);
                        throw error;
                    }
                    if (isPacketRequest) {
                        this.trimPacketRouteHistory(socket);
                    }

                    return request;
                } else {
                    console.error('NetManager::request error: socket', socketId, 'is not connected. route:', route);
                    return '';
                }
            } else {
                console.error('NetManager::request error: invalid socket id', socketId, 'route:', route);
                return '';
            }
        } else {
            console.error('NetManager::request error: invalid socket id', socketId, 'route:', route);
            return '';
        }
    }

    private isSocketPacketRequest(body: Uint8Array): boolean {
        try {
            const packet = decodeSocketPacket(body);
            return packet['type'] === PacketType.PacketRequest && !!packet['requestID'];
        } catch {
            return false;
        }
    }

    private trimPacketRouteHistory(socket: Socket): void {
        // SocketPacket 回包由内层 requestID 关联；这里只保留最近的兼容路由，原始请求仍需完整反查。
        while (socket.packetRouteHistory.size > SOCKET_PACKET_ROUTE_HISTORY_LIMIT) {
            const request = socket.packetRouteHistory.values().next().value;
            if (request === undefined) {
                return;
            }
            socket.packetRouteHistory.delete(request);
            socket.responseRoute.delete(request);
        }
    }

    public notify(socketId: number, route: string, buffer: Uint8Array): void {
        const socketList = this.socketList;
        const socketCount = socketList.length;
        if (socketId >= 0 && socketId < socketCount) {
            const socket = socketList[socketId];
            if (socket && socket.valid) {
                if (socket.webSocket?.readyState === WebSocket.OPEN) {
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
        const webSocket = new WebSocket(address);
        socket.webSocket = webSocket;
        const message = new WebSocketMessage({
            socket,
            socketId,
            webSocket,
            closeSocket: (targetSocket: Socket): void => this.closeSocket(targetSocket),
        });
        webSocket.binaryType = 'arraybuffer';
        webSocket.onopen = message.onOpen;
        webSocket.onerror = message.onError;
        webSocket.onmessage = message.onMessage;
        webSocket.onclose = message.onClose;
    }

    private closeSocket(socket: Socket): void {
        if (socket.webSocket) {
            const emptyCallback = function (): void {};
            socket.connectError = false;
            socket.valid = false;
            socket.requestId = 0;
            socket.responseRoute?.clear();
            socket.packetRouteHistory?.clear();
            socket.webSocket.onopen = emptyCallback;
            socket.webSocket.onerror = emptyCallback;
            socket.webSocket.onmessage = emptyCallback;
            socket.webSocket.onclose = emptyCallback;
            socket.webSocket.close();
            socket.webSocket = null as unknown as WebSocket;
        }
    }
}
