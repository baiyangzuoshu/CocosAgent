import { EventManager } from '../../../FrameWork/manager/EventManager';
import {
    getSocketBinaryErrorResponseEvent,
    getSocketBinaryResponseEvent,
} from '../../../FrameWork/Net/SocketBinaryNet';
import { DEFAULT_NET_TIMEOUT_MS } from '../../../FrameWork/Net/NetTimeout';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { HttpRequestBlockedMessage, NetRequestCode, ServiceName } from '../../Config/Constant';
import { NetManager } from '../../Net/NetManager';
import { HttpCompatibleSocketRequestConfigs, type SocketRequestConfig } from '../../ServerProxy/HttpCSocketRConfigs';
import type * as Protocol from '../../ServerProxy/Protocol';
import { convertLongToNumber, encodeObject, longToNumber } from '../../ServerProxy/ProtoLongUtil';
import { ClientEvent, type ApiResponseApplied } from '../../Config/types';

export interface LegacyApiErrorResponse {
    msgId: string;
    msg: string;
    code?: number;
    /** 本地展示标记，不发送给服务器。 */
    suppressTip?: boolean;
}

export interface SocketErrorReportContext {
    requestId?: string;
    stage: 'send' | 'encode' | 'response' | 'decode' | 'state_update';
    errorType: 'server_error' | 'timeout' | 'network_error' | 'encode_error' | 'decode_error' | 'state_update_error';
}

export interface ResponseData {
    code: number;
    data: unknown;
    msg: string;
    time: number;
}
interface HttpResponseDataSetter {
    setData(res: ResponseData, msgId: string, requestItemId?: number): void;
    bindSellRequest(requestId: string, itemId: number): () => void;
    bindGeneratorPowerRequest(request: object, requestId: string): void;
    settleGeneratorPower(request: object, spent: boolean, response?: unknown): void;
}
type RequestSuccess<D> = (data: D) => void;
type RequestError = (data: LegacyApiErrorResponse) => void;
type LegacyApiRequestOptions<D, P> = {
    msgId: string;
    param: P;
    onSuccess: RequestSuccess<D>;
    onError: RequestError;
};
type SocketRequestOptions<D, P> = LegacyApiRequestOptions<D, P> & {
    config: SocketRequestConfig<P, D>;
    sessionGeneration: number;
    deadline?: number;
    onSettled?: () => void;
};

interface PendingSocketRequest {
    retry: () => void;
    fail: () => void;
    cancel?: () => void;
}

export default class LegacyApiAdapter {
    private static instance: LegacyApiAdapter | null = null;
    private static readonly errorReportContexts = new WeakMap<object, SocketErrorReportContext>();
    private static readonly responseRequestIds = new WeakMap<object, string>();
    private readonly socketRequestConfigMap: Map<string, SocketRequestConfig> = new Map();

    private readonly pendingSocketRequests: PendingSocketRequest[] = [];
    private readonly activeSocketRequests = new Map<number, () => boolean>();
    private readonly pendingBoardRequests = new Map<Promise<void>, () => void>();
    private sessionGeneration = 0;
    private httpOrderResponse?: object;

    public static getErrorReportContext(error: object): SocketErrorReportContext | undefined {
        return LegacyApiAdapter.errorReportContexts.get(error);
    }

    public static getResponseRequestId(response: object): string | undefined {
        return LegacyApiAdapter.responseRequestIds.get(response);
    }

    public static getInstance(): LegacyApiAdapter {
        if (!LegacyApiAdapter.instance) {
            LegacyApiAdapter.instance = new LegacyApiAdapter();
        }
        LegacyApiAdapter.instance.registerEventListeners();
        return LegacyApiAdapter.instance;
    }

    private registerEventListeners(): void {
        EventManager.getInstance().on(ClientEvent.BinSocketReady, this.onSocketReady, this);
        EventManager.getInstance().on(ClientEvent.BinSocketVerified, this.onSocketReady, this);
        EventManager.getInstance().on(ClientEvent.BinSocketError, this.onSocketDisconnected, this);
        EventManager.getInstance().on(ClientEvent.BinSocketClose, this.onSocketDisconnected, this);
        EventManager.getInstance().on(ClientEvent.ApiResponseApplied, this.onApiResponseApplied, this);
    }

    public static registerSocketProtocols(): void {
        const adapter = LegacyApiAdapter.getInstance();
        for (const config of HttpCompatibleSocketRequestConfigs) {
            adapter.registerSocketRequest(config.msgId, config.config);
        }
    }

    public clearPendingRequests(): void {
        this.sessionGeneration++;
        this.pendingSocketRequests.splice(0).forEach(request => request.cancel?.());
        for (const cancel of Array.from(this.activeSocketRequests.values())) {
            cancel();
        }
        this.httpOrderResponse = undefined;
        Array.from(this.pendingBoardRequests.values()).forEach(finish => finish());
    }

    /** 只跟踪已有请求的生命周期，恢复棋盘时不重放业务操作。 */
    public beginBoardRequest(): () => void {
        let resolveRequest: (() => void) | undefined;
        const pending = new Promise<void>(resolve => {
            resolveRequest = resolve;
        });
        const finish = () => {
            if (this.pendingBoardRequests.delete(pending)) {
                resolveRequest?.();
            }
        };
        this.pendingBoardRequests.set(pending, finish);
        return finish;
    }

    public waitForPendingBoardRequests(): Promise<void> | undefined {
        if (this.pendingBoardRequests.size === 0) {
            return undefined;
        }
        return Promise.all(Array.from(this.pendingBoardRequests.keys())).then(() => this.waitForPendingBoardRequests());
    }

    public registerSocketRequest<P, D>(msgId: string, config: SocketRequestConfig<P, D>): void {
        this.socketRequestConfigMap.set(msgId, config as SocketRequestConfig);
    }

    public unregisterSocketRequest(msgId: string): void {
        this.socketRequestConfigMap.delete(msgId);
    }

    private onApiResponseApplied(event: ApiResponseApplied): void {
        const response = this.httpOrderResponse;
        this.httpOrderResponse = undefined;
        if (event.msgId === NetRequestCode.menureward) {
            // waitHttpCommonPush 的同步收口顺序固定为：HTTP 数据、同 ID StatePatch、成功回调。
            // 不从到达先后猜 ID；只记录这一同步收口中的响应对象，微任务后立即失效。
            this.httpOrderResponse = event.data;
            void Promise.resolve().then(() => {
                if (this.httpOrderResponse === event.data) this.httpOrderResponse = undefined;
            });
            return;
        }
        const data = event.data;
        if (!response || event.msgId !== '' || !('request_id' in data) || typeof data['request_id'] !== 'string') {
            return;
        }
        const requestId = data['request_id'];
        if (!requestId) return;
        LegacyApiAdapter.responseRequestIds.set(response, requestId);
        EventManager.getInstance().emit(ClientEvent.ApiRequestSucceeded, {
            requestId,
            msgId: NetRequestCode.menureward,
            param: undefined,
            response,
        });
    }

    public request<D, P>(options: LegacyApiRequestOptions<D, P>): boolean {
        const { msgId, param, onSuccess, onError } = options;
        const socketConfig = this.socketRequestConfigMap.get(msgId) as SocketRequestConfig<P, D>;
        if (!socketConfig) {
            if (NetManager.getInstance().isHttpRequestBlocked()) {
                // 不排队重放业务操作；失败回调仍负责释放请求锁和恢复本地状态。
                onError({ 'msgId': msgId, 'msg': HttpRequestBlockedMessage, suppressTip: true });
                return true;
            }
            return false;
        }

        const isFogRequest = msgId.startsWith('koigame/merge/activity/fog');
        const isFogMutation =
            isFogRequest &&
            msgId !== NetRequestCode.fogboardinfo &&
            msgId !== NetRequestCode.fogboardTaskinfo &&
            msgId !== NetRequestCode.foghandbookInfo;
        const isBoardRequest =
            msgId.startsWith('koigame/merge/stage/') ||
            msgId === NetRequestCode.build ||
            msgId === NetRequestCode.gowarehouse ||
            msgId === NetRequestCode.factoryCollect ||
            msgId === NetRequestCode.factoryMerge ||
            msgId === NetRequestCode.leavewarehouse ||
            msgId === NetRequestCode.ShopBuyToBoard ||
            msgId === NetRequestCode.menureward ||
            isFogMutation;
        const finish = isBoardRequest ? this.beginBoardRequest() : undefined;
        this.requestSocket({
            msgId,
            param,
            config: socketConfig,
            sessionGeneration: this.sessionGeneration,
            deadline:
                isBoardRequest || isFogRequest
                    ? Date.now() + (socketConfig.timeoutMs || DEFAULT_NET_TIMEOUT_MS)
                    : undefined,
            onSettled: finish,
            onSuccess: data => {
                try {
                    onSuccess(data);
                } finally {
                    finish?.();
                }
            },
            onError: error => {
                try {
                    onError(error);
                } finally {
                    finish?.();
                }
            },
        });
        return true;
    }

    private requestSocket<D, P>(options: SocketRequestOptions<D, P>): void {
        const { msgId, param, config, sessionGeneration, deadline, onSuccess, onError: handleError } = options;
        const isFactoryAction = msgId === NetRequestCode.factoryCollect || msgId === NetRequestCode.factoryMerge;
        const traceFactory = isFactoryAction || msgId === NetRequestCode.acquire;
        const traceFogBoard =
            msgId === NetRequestCode.fogboardbuild ||
            msgId === NetRequestCode.fogboarddig ||
            msgId === NetRequestCode.fogboardput;
        const logTag = traceFactory ? '[Factory]' : traceFogBoard ? '[FogBoard]' : '';
        const powerRequest = msgId === NetRequestCode.build && param && typeof param === 'object' ? param : undefined;
        const powerPlayer = powerRequest ? ServiceLocator.get<HttpResponseDataSetter>(ServiceName.Player) : undefined;
        let socketRequestId = 0;
        const onError = (error: LegacyApiErrorResponse, stage: SocketErrorReportContext['stage'] = 'send'): void => {
            // 仅服务端错误回包携带 code；本地错误只走失败恢复和诊断，不弹提示。
            if (error['code'] === undefined) {
                error.suppressTip = true;
            }
            let errorType: SocketErrorReportContext['errorType'] = 'network_error';
            if (error['msg'] === 'msg.net_socket_timeout') {
                errorType = 'timeout';
            } else if (stage === 'encode') {
                errorType = 'encode_error';
            } else if (stage === 'decode') {
                errorType = 'decode_error';
            } else if (stage === 'state_update') {
                errorType = 'state_update_error';
            } else if (error['code'] !== undefined) {
                errorType = 'server_error';
            }
            if (logTag && error['code'] === undefined) {
                console.error(
                    `[Socket][error]${logTag} route=${config.route} requestId=${socketRequestId || '-'} stage=${stage}`,
                    { errorType, param, 'msg': error['msg'] },
                );
            }
            LegacyApiAdapter.errorReportContexts.set(error, {
                requestId: socketRequestId ? socketRequestId.toString() : undefined,
                stage,
                errorType,
            });
            if (powerRequest && powerPlayer) {
                powerPlayer.settleGeneratorPower(powerRequest, false);
            }
            handleError(error);
        };
        if (sessionGeneration !== this.sessionGeneration) {
            if (powerRequest && powerPlayer) {
                powerPlayer.settleGeneratorPower(powerRequest, false);
            }
            options.onSettled?.();
            return;
        }
        if (deadline !== undefined && Date.now() >= deadline) {
            onError({ 'msgId': msgId, 'msg': 'msg.net_socket_timeout' });
            return;
        }
        const netManager = NetManager.getInstance();
        if (!netManager.isBusinessReady()) {
            // 工厂操作和一键合成都依赖点击时的盘面，恢复连接后只查快照。
            if (isFactoryAction || msgId === NetRequestCode.fogboardautomerge) {
                onError({ 'msgId': msgId, 'msg': '网络连接已断开，请重新连接' });
                return;
            }
            // 展示确认不带排期，断线后不能排队重发到服务端当前的新一期。
            if (
                msgId === NetRequestCode.DriftDisplay ||
                msgId === NetRequestCode.bakingMatch ||
                msgId === NetRequestCode.bakingStart ||
                msgId === NetRequestCode.bakingDisplay ||
                msgId === NetRequestCode.bakingResultConfirm
            ) {
                onError({ 'msgId': msgId, 'msg': '活动操作等待连接恢复后重新确认' });
                return;
            }
            if (!netManager.getBinUrl()) {
                onError({ 'msgId': msgId, 'msg': '网络有问题，请检查网络！' });
                return;
            }

            let queueTimer: number | null = null;
            const clearPending = (): void => {
                if (queueTimer !== null) {
                    clearTimeout(queueTimer);
                    queueTimer = null;
                }
                const index = this.pendingSocketRequests.indexOf(pending);
                if (index >= 0) {
                    this.pendingSocketRequests.splice(index, 1);
                }
            };
            const pending: PendingSocketRequest = {
                retry: () => {
                    clearPending();
                    this.requestSocket(options);
                },
                fail: () => {
                    clearPending();
                    onError({ 'msgId': msgId, 'msg': '网络连接已断开，请重新连接' });
                },
                cancel: () => {
                    clearPending();
                    if (powerRequest && powerPlayer) {
                        powerPlayer.settleGeneratorPower(powerRequest, false);
                    }
                    options.onSettled?.();
                },
            };
            this.pendingSocketRequests.push(pending);
            if (deadline !== undefined) {
                queueTimer = setTimeout(
                    () => {
                        clearPending();
                        onError({ 'msgId': msgId, 'msg': 'msg.net_socket_timeout' });
                    },
                    Math.max(0, deadline - Date.now()),
                ) as unknown as number;
            }
            try {
                netManager.recoverBinarySocketOrPrompt('socket not connected');
            } catch (err) {
                clearPending();
                onError({ 'msgId': msgId, 'msg': this.getErrorMessage(err, 'msg.net_socket_send_failed') });
            }
            return;
        }

        let buffer: Uint8Array | undefined;
        try {
            buffer = config.encode ? encodeObject(config.encode, param) : undefined;
        } catch (err) {
            onError({ 'msgId': msgId, 'msg': this.getErrorMessage(err, 'msg.net_encode_error') }, 'encode');
            return;
        }

        try {
            socketRequestId = netManager.send(config.route, buffer);
        } catch (err) {
            onError({ 'msgId': msgId, 'msg': this.getErrorMessage(err, 'msg.net_socket_send_failed') });
            return;
        }
        if (!socketRequestId) {
            onError({ 'msgId': msgId, 'msg': 'msg.net_socket_send_failed' });
            return;
        }
        if (logTag) {
            console.log(`[Socket][send]${logTag} route=${config.route} requestId=${socketRequestId}`, param);
        }
        if (powerRequest && powerPlayer) {
            powerPlayer.bindGeneratorPowerRequest(powerRequest, socketRequestId.toString());
        }
        let sellItemId: number | undefined;
        let releaseSellRequest: (() => void) | undefined;
        if (msgId === NetRequestCode.sell && param && typeof param === 'object') {
            const request = param as { 'type'?: unknown; 'id'?: unknown };
            if (request['type'] === 1 && typeof request['id'] === 'number') {
                sellItemId = request['id'];
                const player = ServiceLocator.get<HttpResponseDataSetter>(ServiceName.Player);
                releaseSellRequest = player.bindSellRequest(socketRequestId.toString(), sellItemId);
            }
        }
        const eventName = getSocketBinaryResponseEvent(socketRequestId);
        const errorEventName = getSocketBinaryErrorResponseEvent(socketRequestId);
        let settled = false;
        let timer: number | null = null;
        const eventManager = EventManager.getInstance();

        const done = () => {
            if (settled) {
                return false;
            }
            settled = true;
            this.activeSocketRequests.delete(socketRequestId);
            releaseSellRequest?.();
            if (timer !== null) {
                clearTimeout(timer);
                timer = null;
            }

            eventManager.off(eventName, onSocketResponse, this);
            eventManager.off(errorEventName, onSocketErrorResponse, this);
            eventManager.off(ClientEvent.BinSocketError, onSocketDisconnect, this);
            eventManager.off(ClientEvent.BinSocketClose, onSocketDisconnect, this);
            return true;
        };

        this.activeSocketRequests.set(socketRequestId, () => {
            if (!done()) {
                return false;
            }
            if (powerRequest && powerPlayer) {
                powerPlayer.settleGeneratorPower(powerRequest, false);
            }
            options.onSettled?.();
            return true;
        });

        const onSocketResponse = (data: Uint8Array): void => {
            if (!done() || sessionGeneration !== this.sessionGeneration) {
                return;
            }

            let socketData: D;
            try {
                socketData = (config.decode ? config.decode(data) : data) as unknown as D;
            } catch (err) {
                onError({ 'msgId': msgId, 'msg': this.getErrorMessage(err, 'msg.net_decode_error') }, 'decode');
                return;
            }
            try {
                const jsonData = convertLongToNumber(socketData);
                console.log(
                    `[Socket][recv]${logTag} route=${config.route} msgId=${msgId} requestId=${socketRequestId}`,
                    jsonData,
                );
                const playerManager = ServiceLocator.get<HttpResponseDataSetter>(ServiceName.Player);
                if (powerRequest && powerPlayer) {
                    powerPlayer.settleGeneratorPower(powerRequest, true, jsonData);
                }
                playerManager.setData(jsonData as unknown as ResponseData, msgId, sellItemId);
                if (jsonData && typeof jsonData === 'object') {
                    LegacyApiAdapter.responseRequestIds.set(jsonData, socketRequestId.toString());
                }
                eventManager.emit(ClientEvent.ApiRequestSucceeded, {
                    requestId: socketRequestId.toString(),
                    msgId,
                    param,
                    response: jsonData,
                });
                onSuccess(jsonData as D);
            } catch (err) {
                if (!options.onSettled && deadline === undefined) {
                    throw err;
                }
                console.error('[LegacyApiAdapter] board response failed', err);
                onError(
                    { 'msgId': msgId, 'msg': this.getErrorMessage(err, '棋盘数据同步异常，正在刷新') },
                    'state_update',
                );
            }
        };

        eventManager.on(eventName, onSocketResponse, this);

        const onSocketErrorResponse = (data: Protocol.SocketPacket): void => {
            if (!done() || sessionGeneration !== this.sessionGeneration) {
                return;
            }
            const error: LegacyApiErrorResponse = {
                'msgId': msgId,
                'msg': data['msg'] || '',
                'code': data['code'] ? longToNumber(data['code']) : 0,
            };
            console.log(
                `[Socket][recv-error]${logTag} route=${config.route} msgId=${msgId} requestId=${socketRequestId}`,
                error,
            );
            onError(error, 'response');
        };
        eventManager.on(errorEventName, onSocketErrorResponse, this);
        const onSocketDisconnect = (): void => {
            if (!done() || sessionGeneration !== this.sessionGeneration) {
                return;
            }
            onError({ 'msgId': msgId, 'msg': '网络连接已断开，请重新连接' }, 'response');
        };
        eventManager.on(ClientEvent.BinSocketError, onSocketDisconnect, this);
        eventManager.on(ClientEvent.BinSocketClose, onSocketDisconnect, this);
        timer = setTimeout(
            () => {
                if (!done() || sessionGeneration !== this.sessionGeneration) {
                    return;
                }
                console.error('[LegacyApiAdapter] request-timeout', {
                    msgId,
                    route: config.route,
                    requestId: socketRequestId,
                    appHidden: netManager.isAppHidden(),
                    businessReady: netManager.isBusinessReady(),
                });
                onError({ 'msgId': msgId, 'msg': 'msg.net_socket_timeout' }, 'response');
            },
            deadline !== undefined ? Math.max(0, deadline - Date.now()) : config.timeoutMs || DEFAULT_NET_TIMEOUT_MS,
        ) as unknown as number;
    }

    private onSocketReady(): void {
        const pendingRequests = this.pendingSocketRequests.splice(0);
        for (const request of pendingRequests) {
            request.retry();
        }
    }

    private onSocketDisconnected(): void {
        const pendingRequests = this.pendingSocketRequests.splice(0);
        if (pendingRequests.length <= 0) {
            return;
        }
        for (const request of pendingRequests) {
            request.fail();
        }
    }

    private getErrorMessage(err: unknown, defaultMsg: string): string {
        if (err instanceof Error && err.message) {
            return err.message;
        }
        if (typeof err === 'string' && err) {
            return err;
        }
        return defaultMsg;
    }
}
