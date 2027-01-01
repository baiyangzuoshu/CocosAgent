import { EventManager } from './EventManager';
import { HttpNet } from '../Net/HttpNet';
import { DEFAULT_NET_TIMEOUT_MS } from '../Net/NetTimeout';
import LegacyApiAdapter from '../../Scripts/DataModel/Api/LegacyApiAdapter';
import { ServiceLocator } from '../ServiceLocator';
import NetSequence from '../Net/NetSequence';
import { SocketId } from '../../Scripts/ServerProxy/msgID';
import { decodeS2C_StatePatch_Notify, type S2C_StatePatch_Notify } from '../../Scripts/ServerProxy/Protocol';
import { NetRequestCode, ServiceName } from '../../Scripts/Config/Constant';
import { convertLongToNumber } from '../../Scripts/ServerProxy/ProtoLongUtil';

export interface ResponseData {
    code: number;
    data: unknown;
    msg: string;
    time: number;
}

export interface ErrorResponse {
    msgId: string;
    msg: string;
    code?: number;
    /** 本地来源标记，仅真实 HTTP 业务错误回包设置。 */
    isHttpError?: boolean;
}

interface HttpResponseDataSetter {
    setData(res: ResponseData, msgId: string, requestItemId?: number): void;
}

interface WaitCommonPushPending {
    requestId: string;
    msgId: string;
    responseData: ResponseData | null;
    commonPushData: S2C_StatePatch_Notify | null;
    onSuccess: (data: unknown) => void;
    onError: (data: ErrorResponse) => void;
    timer: number | null;
}

interface CreateCommonPushPendingOptions {
    requestId: string;
    msgId: string;
    onSuccess: (data: unknown) => void;
    onError: (data: ErrorResponse) => void;
}

interface HttpRequestOptions<P> {
    msgId: string;
    param: P;
    /** HTTP 请求是否必须等同 request_id 的 StatePatch 落地后再回调成功。 */
    waitHttpCommonPush?: boolean;
}

export default class HttpManager {
    private static _instance: HttpManager | null = null;
    private static waitCommonPushMsgIds: Set<string> = new Set();
    private static readonly DEFAULT_COMMON_PUSH_TIMEOUT_MS = DEFAULT_NET_TIMEOUT_MS;
    private readonly httpNet: HttpNet;
    private commonPushPendingMap: Map<string, WaitCommonPushPending> = new Map();

    public static get Instance(): HttpManager {
        if (!HttpManager._instance) {
            HttpManager._instance = new HttpManager();
        } else {
            HttpManager._instance.registerEventListeners();
        }
        return HttpManager._instance;
    }

    constructor() {
        this.httpNet = new HttpNet();
        const waitCommonPushMsgIdList: string[] = [NetRequestCode.sell];

        for (const msgId of waitCommonPushMsgIdList) {
            HttpManager.registerWaitCommonPush(msgId);
        }

        this.registerEventListeners();
    }

    private registerEventListeners(): void {
        EventManager.getInstance().on(SocketId.S2C_Notify, this.onS2CNotify, this);
    }

    private onS2CNotify(data: Uint8Array): void {
        let responseData: S2C_StatePatch_Notify;
        try {
            responseData = decodeS2C_StatePatch_Notify(data);
        } catch {
            return;
        }
        this.handleCommonPushData(responseData);
    }

    public static address = '';
    public static token = '';
    public static time = 0;

    static setAddress(address: string): void {
        HttpManager.address = address;
    }

    static setToken(token: string): void {
        HttpManager.token = token;
    }

    static getURL(path: string) {
        return `${HttpManager.address}/${path}`;
    }

    public static registerWaitCommonPush(msgId: string): void {
        HttpManager.waitCommonPushMsgIds.add(msgId);
    }

    public static unregisterWaitCommonPush(msgId: string): void {
        HttpManager.waitCommonPushMsgIds.delete(msgId);
    }

    public request<D, P>(
        data: HttpRequestOptions<P>,
        onSuccess: (data: D) => void,
        onError: (data: ErrorResponse) => void,
    ): void {
        const msgId = data.msgId;
        const param = data.param;
        const handleError = (error: ErrorResponse): void => {
            if (this.isTimeoutError(error)) {
                this.showTimeoutTip(error);
            }
            onError(error);
        };

        const socketHandled = LegacyApiAdapter.getInstance().request({ msgId, param, onSuccess, onError: handleError });

        if (socketHandled) {
            return;
        }

        const requestId = NetSequence.next();
        const requestIdString = requestId.toString();
        const needWaitCommonPush = data.waitHttpCommonPush ?? HttpManager.waitCommonPushMsgIds.has(msgId);
        const pending = needWaitCommonPush
            ? this.createCommonPushPending({
                  requestId: requestIdString,
                  msgId,
                  onSuccess: onSuccess as (data: unknown) => void,
                  onError: handleError,
              })
            : null;

        const url = HttpManager.getURL(msgId);
        const reqData = { 'token': HttpManager.token, 'request_id': requestIdString, 'param': param };

        this.httpNet.post(url, reqData).then(ret => {
            if (!ret.ok) {
                this.clearCommonPushPending(pending);
                handleError({ 'msgId': msgId, 'msg': ret.data });
                return;
            }

            let responseData: ResponseData;
            try {
                responseData = JSON.parse(ret.text());
            } catch (err) {
                this.clearCommonPushPending(pending);
                handleError({ 'msgId': msgId, 'msg': this.getErrorMessage(err, 'msg.net_parse_error') });
                return;
            }

            if (responseData['code'] === 200) {
                if (pending) {
                    pending.responseData = responseData;
                    this.tryFinishCommonPushPending(pending);
                    return;
                }
                this.applyResponseData(msgId, responseData);
                onSuccess(responseData['data'] as D);
            } else {
                this.clearCommonPushPending(pending);
                handleError({
                    'msgId': msgId,
                    'msg': responseData['msg'],
                    'code': responseData['code'],
                    isHttpError: true,
                });
            }
        });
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

    private isTimeoutError(error: ErrorResponse): boolean {
        return (
            error['msg'] === 'msg.net_timeout' ||
            error['msg'] === 'msg.net_timeout_10s' ||
            error['msg'] === 'msg.net_socket_timeout' ||
            error['msg'] === 'msg.net_wait_common_push_timeout'
        );
    }

    private showTimeoutTip(_error: ErrorResponse): void {
        // EventManager.getInstance().emit(UIControllerName.UIController_uiCommonTip, {
        //     text: TipText.networkTimeout,
        //     error,
        // });
    }

    private createCommonPushPending(options: CreateCommonPushPendingOptions): WaitCommonPushPending {
        const { requestId, msgId, onSuccess, onError } = options;
        const pending: WaitCommonPushPending = {
            requestId,
            msgId,
            responseData: null,
            commonPushData: null,
            onSuccess,
            onError,
            timer: null,
        };

        pending.timer = setTimeout(() => {
            if (this.commonPushPendingMap.get(requestId) !== pending) {
                return;
            }
            this.commonPushPendingMap.delete(requestId);
            onError({ 'msgId': msgId, 'msg': 'msg.net_wait_common_push_timeout' });
        }, HttpManager.DEFAULT_COMMON_PUSH_TIMEOUT_MS) as unknown as number;

        this.commonPushPendingMap.set(requestId, pending);
        return pending;
    }

    private handleCommonPushData(responseData: S2C_StatePatch_Notify): void {
        const requestId = responseData['request_id'] || '';
        const pending = requestId ? this.commonPushPendingMap.get(requestId) : null;

        if (!pending) {
            this.applyCommonPushData(responseData);
            return;
        }

        pending.commonPushData = responseData;
        this.tryFinishCommonPushPending(pending);
    }

    private tryFinishCommonPushPending(pending: WaitCommonPushPending): void {
        if (
            this.commonPushPendingMap.get(pending.requestId) !== pending ||
            !pending.responseData ||
            !pending.commonPushData
        ) {
            return;
        }

        this.commonPushPendingMap.delete(pending.requestId);
        if (pending.timer !== null) {
            clearTimeout(pending.timer);
            pending.timer = null;
        }

        this.applyResponseData(pending.msgId, pending.responseData);
        this.applyCommonPushData(pending.commonPushData);
        pending.onSuccess(pending.responseData['data']);
    }

    private clearCommonPushPending(pending: WaitCommonPushPending | null): void {
        if (!pending || this.commonPushPendingMap.get(pending.requestId) !== pending) {
            return;
        }

        this.commonPushPendingMap.delete(pending.requestId);
        if (pending.timer !== null) {
            clearTimeout(pending.timer);
            pending.timer = null;
        }
    }

    private applyResponseData(msgId: string, responseData: ResponseData): void {
        const playerManager = ServiceLocator.get<HttpResponseDataSetter>(ServiceName.Player);
        playerManager.setData(responseData, msgId);
    }

    private applyCommonPushData(commonPushData: S2C_StatePatch_Notify): void {
        // 把数据改为number类型
        const normalizedData = convertLongToNumber(commonPushData);
        const responseData: ResponseData = {
            'code': 200,
            'data': normalizedData,
            'msg': '',
            'time': 0,
        };
        const playerManager = ServiceLocator.get<HttpResponseDataSetter>(ServiceName.Player);
        playerManager.setData(responseData, '');
    }
}
