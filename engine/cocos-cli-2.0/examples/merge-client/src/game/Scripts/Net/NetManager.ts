import { EventManager } from '../../FrameWork/manager/EventManager';
import NetSequence from '../../FrameWork/Net/NetSequence';
import { DEFAULT_NET_TIMEOUT_MS } from '../../FrameWork/Net/NetTimeout';
import {
    getSocketBinaryErrorResponseEvent,
    getSocketBinaryResponseEvent,
    SocketBinaryNet,
} from '../../FrameWork/Net/SocketBinaryNet';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { SocketId } from '../ServerProxy/msgID';
import {
    decodeS2C_Disconnect_Notify,
    decodeS2C_EnterGame_Res,
    decodeS2C_Pong_Res,
    encodeC2S_Ping_Req,
    encodeSocketPacket,
    PacketType,
    type SocketPacket,
} from '../ServerProxy/Protocol';
import { convertLongToNumber } from '../ServerProxy/ProtoLongUtil';
import { ClientEvent, type TcpServer } from '../Config/types';
import { HeartbeatNet, type HeartbeatNetHost } from './HeartbeatNet';
import { type ConnectBinarySocketData, ConnectNet, type ConnectNetHost } from './ConnectNet';
import { ReconnectNet, type ReconnectNetHost, SocketReconnectStage } from './ReconnectNet';

export type SocketRequestFailureReason = 'server' | 'timeout' | 'disconnect';

export interface SocketRequestError {
    reason: SocketRequestFailureReason;
    requestId: number;
    route: string;
    packet?: SocketPacket;
}

export interface SocketRequestOptions {
    timeoutMs?: number;
    onResponse: (data: Uint8Array) => void;
    onError?: (error: SocketRequestError) => void;
}

export interface SocketRequestHandle {
    readonly requestId: number;
    cancel(): void;
}

interface PendingSocketRequest {
    requestId: number;
    route: string;
    responseEvent: string;
    errorEvent: string;
    responseListener: (data: Uint8Array) => void;
    errorListener: (packet: SocketPacket) => void;
    onResponse: (data: Uint8Array) => void;
    onError?: (error: SocketRequestError) => void;
    timer: number | null;
}

export class NetManager implements ReconnectNetHost, HeartbeatNetHost, ConnectNetHost {
    private static readonly DisconnectDuplicateCode = 10001;
    private static readonly DisconnectReconnectCode = 10002;
    private static readonly DefaultRequestTimeoutMs = DEFAULT_NET_TIMEOUT_MS;
    private static readonly ConnectAttemptTimeoutMs = 10000;
    private static instance: NetManager | null = null;

    public static getInstance(): NetManager {
        if (!NetManager.instance) {
            NetManager.instance = new NetManager();
        } else {
            // 退出游戏时 EventManager.clear() 会清空监听器，但网络单例仍会复用。
            // 再次进入时补注册，保证握手成功后能够进入正常登录流程。
            NetManager.instance.registerEventListeners();
        }
        return NetManager.instance;
    }

    private readonly binSocket: SocketBinaryNet;
    private readonly reconnectNet: ReconnectNet;
    private readonly heartbeatNet: HeartbeatNet;
    private readonly connectNet: ConnectNet;
    private binId = -1;
    private binConnected = false;
    private binUrl = '';
    private shouldReconnect = false;
    private appHidden = false;
    private foregroundValidationPending = false;
    private connectAttemptId = 0;
    private connectAttemptTimer = -1;
    private readonly pendingRequestMap = new Map<number, PendingSocketRequest>();

    private constructor() {
        this.binSocket = new SocketBinaryNet();
        this.reconnectNet = new ReconnectNet(this);
        this.heartbeatNet = new HeartbeatNet(this);
        this.connectNet = new ConnectNet(this);

        this.registerEventListeners();
    }

    private registerEventListeners(): void {
        EventManager.getInstance().on(ClientEvent.BinSocketOpen, this.onBinSocketOpen, this);
        EventManager.getInstance().on(ClientEvent.BinSocketError, this.onBinSocketError, this);
        EventManager.getInstance().on(ClientEvent.BinSocketClose, this.onBinSocketClose, this);

        EventManager.getInstance().on(SocketId.S2C_Pong_Res, this.onPong, this);
        EventManager.getInstance().on(SocketId.S2C_EnterGame_Res, this.onEnterGameRes, this);
        EventManager.getInstance().on(SocketId.S2C_Disconnect_Notify, this.onDisconnectNotify, this);

        EventManager.getInstance().on(UIEventName.NetReconnect_Continue, this.onReconnectContinue, this);
        EventManager.getInstance().on(UIEventName.UILogin_retrySocketServer, this.retryNextLoginSocketServer, this);
    }

    public connectLoginSocketServers(servers: TcpServer[], token: string, useRootFailureActions = false): void {
        this.reconnectNet.reset();
        this.connectNet.connectLoginSocketServers(servers, token, useRootFailureActions);
    }

    public connectBinarySocket(data: ConnectBinarySocketData): void {
        const { url, isReconnect = false, shouldReconnect = true } = data;
        this.binUrl = url;
        this.shouldReconnect = !!url && shouldReconnect;
        if (!isReconnect) {
            this.reconnectNet.onFreshConnect();
        }
        this.reconnectNet.clearReconnectTimer();
        this.closeCurrentBinarySocket();
        this.binConnected = false;
        this.binId = this.binSocket.addSocket(
            ClientEvent.BinSocketOpen,
            ClientEvent.BinSocketError,
            ClientEvent.BinSocketClose,
        );
        const attemptId = ++this.connectAttemptId;
        try {
            this.binSocket.connect(this.binId, url);
        } catch (error) {
            console.error('NetManager::connect failed', error);
            this.onBinSocketError(this.binId);
            return;
        }
        const socketId = this.binId;
        this.connectAttemptTimer = setTimeout(() => {
            if (attemptId !== this.connectAttemptId || socketId !== this.binId || this.isBusinessReady()) {
                return;
            }
            this.onBinSocketError(socketId);
        }, NetManager.ConnectAttemptTimeoutMs) as unknown as number;
    }
    //只发送、不关心回包
    public send(route: string, buffer?: Uint8Array): number {
        const requestId = NetSequence.next();
        return this.sendPacket(requestId, route, buffer) ? requestId : 0;
    }
    //需要等待服务端回包的请求
    public request(
        route: string,
        buffer: Uint8Array | undefined,
        options: SocketRequestOptions,
    ): SocketRequestHandle | null {
        if (!this.isConnected()) {
            return null;
        }

        const requestId = NetSequence.next();
        const responseEvent = getSocketBinaryResponseEvent(requestId);
        const errorEvent = getSocketBinaryErrorResponseEvent(requestId);
        let pending: PendingSocketRequest;
        const responseListener = (data: Uint8Array): void => {
            this.completeRequest(pending, data);
        };
        const errorListener = (packet: SocketPacket): void => {
            this.failRequest(pending, 'server', packet);
        };
        pending = {
            requestId,
            route,
            responseEvent,
            errorEvent,
            responseListener,
            errorListener,
            onResponse: options.onResponse,
            onError: options.onError,
            timer: null,
        };

        this.pendingRequestMap.set(requestId, pending);
        EventManager.getInstance().on(responseEvent, pending.responseListener, this);
        EventManager.getInstance().on(errorEvent, pending.errorListener, this);

        if (!this.sendPacket(requestId, route, buffer)) {
            this.cancelRequest(pending);
            return null;
        }

        const timeoutMs =
            options.timeoutMs && options.timeoutMs > 0 ? options.timeoutMs : NetManager.DefaultRequestTimeoutMs;
        pending.timer = setTimeout(() => {
            this.failRequest(pending, 'timeout');
        }, timeoutMs) as unknown as number;

        return {
            requestId,
            cancel: (): void => {
                this.cancelRequest(pending);
            },
        };
    }

    public sendRoute(route: string, buffer?: Uint8Array): void {
        this.send(route, buffer);
    }

    public closeBinarySocket(): void {
        this.shouldReconnect = false;
        this.binUrl = '';
        this.reconnectNet.reset();
        this.connectNet.onManualClose();
        this.closeCurrentBinarySocket();
    }

    public onAppHide(): void {
        if (this.appHidden) return;
        const wasBusinessReady = this.isBusinessReady();
        this.appHidden = true;
        this.foregroundValidationPending = wasBusinessReady;
        this.stopHeartbeat();
        this.reconnectNet.clearRecoverState();
    }

    public onAppShow(): void {
        if (!this.appHidden) return;
        this.appHidden = false;
        this.reconnectNet.onAppShow();
        if (this.isConnected() && this.connectNet.isProtocolReady()) {
            this.foregroundValidationPending = true;
            this.heartbeatNet.start();
            this.reconnectNet.verifyCurrentSocket('app shown');
        }
    }

    public isConnected(): boolean {
        return this.binConnected && this.binSocket.isConnected(this.binId);
    }

    public isBusinessReady(): boolean {
        return this.isConnected() && this.connectNet.isProtocolReady() && !this.foregroundValidationPending;
    }

    public isAppHidden(): boolean {
        return this.appHidden;
    }

    public isSocketReconnectWaiting(): boolean {
        return this.reconnectNet.isWaiting();
    }

    public getSocketReconnectStage(): SocketReconnectStage {
        return this.reconnectNet.getStage();
    }

    public isHttpRequestBlocked(): boolean {
        const stage = this.getSocketReconnectStage();
        return stage !== SocketReconnectStage.Idle && stage !== SocketReconnectStage.Recovered;
    }

    public startHeartbeat(): void {
        this.reconnectNet.onHeartbeatStarted();
        this.shouldReconnect = !!this.binUrl;
        this.foregroundValidationPending = this.appHidden;
        if (!this.appHidden) {
            this.heartbeatNet.start();
        }
        this.clearConnectAttemptTimer();
    }

    public reconnectBinarySocket(reason: string): boolean {
        return this.reconnectNet.reconnectBinarySocket(reason);
    }

    public recoverBinarySocketOrPrompt(reason: string): boolean {
        if (this.appHidden) {
            return true;
        }
        if (!this.isConnected() && this.connectNet.isProtocolReady()) {
            this.scheduleReconnect(`business request found disconnected socket: ${reason}`);
            return this.reconnectNet.isWaiting();
        }
        return this.reconnectNet.recoverBinarySocketOrPrompt(reason);
    }

    public stopHeartbeat(): void {
        this.heartbeatNet.stop();
    }

    public getBinUrl(): string {
        return this.binUrl;
    }

    public getShouldReconnect(): boolean {
        return this.shouldReconnect;
    }

    public setShouldReconnect(value: boolean): void {
        this.shouldReconnect = value;
    }

    public resetSocketProtocolState(): void {
        this.connectNet.resetProtocolState();
    }

    public clearReconnectTimer(): void {
        this.reconnectNet.clearReconnectTimer();
    }

    public sendPing(): void {
        this.send(SocketId.C2S_Ping_Req, encodeC2S_Ping_Req({}));
    }

    public scheduleReconnect(reason: string): void {
        this.reconnectNet.scheduleReconnect(reason);
    }

    public showReconnectPrompt(reason: string): void {
        this.reconnectNet.showReconnectPrompt(reason);
    }

    public onReconnectPromptOpenFailed(): void {
        this.reconnectNet.onPromptOpenFailed();
    }

    private onPong(buffer: Uint8Array): void {
        const res = decodeS2C_Pong_Res(buffer);
        this.heartbeatNet.onPong();
        this.reconnectNet.onPong();
        if (this.foregroundValidationPending && !this.appHidden) {
            this.foregroundValidationPending = false;
            EventManager.getInstance().emit(ClientEvent.BinSocketVerified);
        }
        const time = convertLongToNumber(res['time']);
        EventManager.getInstance().emit(UIEventName.Net_ServerTimeChanged, time);
    }

    private onEnterGameRes(buffer: Uint8Array): void {
        const message = decodeS2C_EnterGame_Res(buffer);

        this.connectNet.onEnterGameRes(message);
    }

    private onDisconnectNotify(buffer: Uint8Array): void {
        const res = decodeS2C_Disconnect_Notify(buffer);
        const code = convertLongToNumber(res['code']);
        if (code === NetManager.DisconnectReconnectCode) {
            this.scheduleReconnect('server disconnect notify');
            return;
        }
        if (code !== NetManager.DisconnectDuplicateCode) {
            return;
        }

        this.handleDuplicateDisconnect(res['message'] || '');
    }

    private onBinSocketOpen(socketId: number): void {
        if (socketId !== this.binId) {
            return;
        }

        this.binConnected = true;
        this.reconnectNet.clearReconnectTimer();
        this.connectNet.onSocketOpen();
    }

    private onBinSocketError(socketId: number): void {
        if (socketId !== this.binId) {
            return;
        }

        this.clearConnectAttemptTimer();
        this.binConnected = false;
        this.failPendingRequests('disconnect');
        this.stopHeartbeat();
        this.reconnectNet.onSocketErrorOrClose();
        if (this.connectNet.onSocketErrorOrClose()) {
            return;
        }
        this.scheduleReconnect('socket error');
    }

    private onBinSocketClose(socketId: number): void {
        if (socketId !== this.binId) {
            return;
        }

        this.clearConnectAttemptTimer();
        this.binConnected = false;
        this.failPendingRequests('disconnect');
        this.stopHeartbeat();
        this.reconnectNet.onSocketErrorOrClose();
        if (this.connectNet.onSocketErrorOrClose()) {
            return;
        }
        this.scheduleReconnect('socket close');
    }

    public closeCurrentBinarySocket(): void {
        this.connectAttemptId++;
        this.clearConnectAttemptTimer();
        this.foregroundValidationPending = false;
        this.heartbeatNet.reset();
        const closingBinId = this.binId;
        this.binId = -1;
        this.binConnected = false;
        if (closingBinId >= 0) {
            this.binSocket.removeSocket(closingBinId);
        }
        this.failPendingRequests('disconnect');
        if (closingBinId >= 0) {
            EventManager.getInstance().emit(ClientEvent.BinSocketClose, closingBinId);
        }
    }

    private retryNextLoginSocketServer(): void {
        this.connectNet.retryNextLoginSocketServer();
    }

    private onReconnectContinue(): void {
        this.reconnectNet.onReconnectContinue();
    }

    private handleDuplicateDisconnect(_message: string): void {
        this.shouldReconnect = false;
        this.binUrl = '';
        this.reconnectNet.reset();
        this.connectNet.onManualClose();
        this.closeCurrentBinarySocket();
        EventManager.getInstance().emit(UIControllerName.UIController_UINetKicked);
    }

    private sendPacket(requestId: number, route: string, buffer?: Uint8Array): boolean {
        try {
            const packetBuffer = encodeSocketPacket({
                'requestID': requestId.toString(),
                'type': PacketType.PacketRequest,
                'body': buffer,
            });
            return !!this.binSocket.request(this.binId, route, packetBuffer);
        } catch (error) {
            console.error('NetManager::send failed', route, error);
            return false;
        }
    }

    private completeRequest(pending: PendingSocketRequest, data: Uint8Array): void {
        if (!this.cleanupRequest(pending)) {
            return;
        }
        pending.onResponse(data);
    }

    private failRequest(
        pending: PendingSocketRequest,
        reason: SocketRequestFailureReason,
        packet?: SocketPacket,
    ): void {
        if (!this.cleanupRequest(pending)) {
            return;
        }
        pending.onError?.({
            reason,
            requestId: pending.requestId,
            route: pending.route,
            packet,
        });
    }

    private cancelRequest(pending: PendingSocketRequest): void {
        this.cleanupRequest(pending);
    }

    private cleanupRequest(pending: PendingSocketRequest): boolean {
        if (this.pendingRequestMap.get(pending.requestId) !== pending) {
            return false;
        }

        this.pendingRequestMap.delete(pending.requestId);
        if (pending.timer !== null) {
            clearTimeout(pending.timer);
            pending.timer = null;
        }

        const eventManager = EventManager.getInstance();
        eventManager.off(pending.responseEvent, pending.responseListener, this);
        eventManager.off(pending.errorEvent, pending.errorListener, this);
        return true;
    }

    private failPendingRequests(reason: SocketRequestFailureReason): void {
        const pendingRequests = Array.from(this.pendingRequestMap.values());
        for (const pending of pendingRequests) {
            this.failRequest(pending, reason);
        }
    }

    private clearConnectAttemptTimer(): void {
        if (this.connectAttemptTimer >= 0) {
            clearTimeout(this.connectAttemptTimer);
            this.connectAttemptTimer = -1;
        }
    }
}
