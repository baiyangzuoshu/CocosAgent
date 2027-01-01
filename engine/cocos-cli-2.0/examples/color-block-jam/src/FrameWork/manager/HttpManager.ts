import { gameTimeout, clearGameTimeout } from '@cocos/runtime/web'
import { guest, respond } from '../../platform/local'
import SetManager from '../../Scripts/Manager/SetManager';

import type { ErrorResponse, RequestResult, ResponseData } from '../../Scripts/types';
import { util } from '../Utils/util';

export interface HttpRequestDiagnostic {
    phase: 'start' | 'response' | 'parse_error';
    requestId: string;
    msgId: string;
    startedAt: number;
    elapsedMs?: number;
    httpStatus?: number;
    outcome?: 'success' | 'business_error' | 'http_error' | 'timeout' | 'disconnect' | 'parse_error';
    errorCode?: number;
    errorMessage?: string;
    serverResult?: unknown;
}
function queryParams_(params: Record<string, string> = {}) {
    return Object.keys(params)
        .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
        .join('&');
}

function withQuery_(url: string, params: Record<string, string> = {}) {
    const queryString = queryParams_(params);
    return queryString ? url + (url.indexOf('?') === -1 ? '?' : '&') + queryString : url;
}

function parseXHRResult_(xhr: XMLHttpRequest): RequestResult {
    return {
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        statusText: xhr.statusText,
        headers: xhr.getAllResponseHeaders(),
        data: xhr.responseText,
        text: <T>() => xhr.responseText as T,
    };
}

function errorResponse_(xhr: XMLHttpRequest, message: string | null = null): RequestResult {
    return {
        ok: false,
        status: xhr.status,
        statusText: xhr.statusText,
        headers: xhr.getAllResponseHeaders(),
        data: message || xhr.statusText,
        text: <T>() => xhr.responseText as T,
    };
}

export default class HttpManager {
    private static _instance: HttpManager | null = null;
    private static diagnosticObserver: ((data: HttpRequestDiagnostic) => void) | null = null;
    private static diagnosticRequestSequence = 0;
    private session?: {
        token: string;
        address: string;
        pending: Set<Promise<void>>;
        exclusive?: Promise<void>;
    };

    public static setDiagnosticObserver(observer: ((data: HttpRequestDiagnostic) => void) | null): void {
        HttpManager.diagnosticObserver = observer;
    }

    private static notifyDiagnostic(data: HttpRequestDiagnostic): void {
        try {
            HttpManager.diagnosticObserver?.(data);
        } catch (error) {
            console.warn('HTTP diagnostic observer failed', error);
        }
    }
    public static get Instance(): HttpManager {
        if (!HttpManager._instance) {
            HttpManager._instance = new HttpManager();
        }
        return HttpManager._instance;
    }
    //
    public static address = '';
    public static token = '';
    public static time = 0;
    static setAddress(address: string): void {
        if (address !== 'https://hlddzcptest.huanle.qq.com') throw new Error('仅支持原测试服');
        HttpManager.address = address;
    }

    static setToken(token: string): void {
        HttpManager.token = token;
    }

    static getURL(path: string) {
        return `${HttpManager.address}/${path}`;
    }
    //
    public request<D, P>(
        data: { msgId: string; param: P },
        onSuccess: (data: D) => void,
        onError: (data: ErrorResponse) => void,
        order: 'parallel' | 'exclusive' = 'parallel',
    ): void {
        const { token, address } = HttpManager;
        if (!this.session || this.session.token !== token || this.session.address !== address) {
            this.session = { token, address, pending: new Set() };
        }
        const session = this.session;
        // 独占请求等同会话已发的请求全部返回。后来的请求只等最近一次独占请求。
        const waitFor = order === 'exclusive' ? Array.from(session.pending) : session.exclusive && [session.exclusive];
        let release!: () => void;
        const finished = new Promise<void>(resolve => {
            release = resolve;
        });
        session.pending.add(finished);
        if (order === 'exclusive') session.exclusive = finished;
        const finish = () => {
            session.pending.delete(finished);
            if (session.exclusive === finished) session.exclusive = undefined;
            release();
        };
        const send = () => {
            if (session !== this.session || token !== HttpManager.token || address !== HttpManager.address) {
                finish();
                onError({ msgId: data.msgId, code: 0, msg: 'msg.session_changed' });
                return;
            }
            this.sendRequest(data, onSuccess, onError, finish);
        };
        if (waitFor?.length) {
            Promise.all(waitFor).then(send);
        } else {
            send();
        }
    }

    private sendRequest<D, P>(
        data: { msgId: string; param: P },
        onSuccess: (data: D) => void,
        onError: (data: ErrorResponse) => void,
        finish: () => void,
    ): void {
        if (guest) return respond(data.msgId, data.param, onSuccess, onError, finish)
        const msgId = data.msgId;
        const param = data.param;
        const startedAt = Date.now();
        const requestId = `${startedAt}-${++HttpManager.diagnosticRequestSequence}`;
        HttpManager.notifyDiagnostic({ phase: 'start', requestId, msgId, startedAt });

        const url = HttpManager.getURL(msgId); // 获取请求的URL
        const reqData = { 'token': HttpManager.token, 'param': param }; // 构建请求数据
        util.Log('请求数据:', url, reqData);
        this.Post(url, reqData).then((ret: RequestResult) => {
            finish();
            if (!ret.ok) {
                const rawError = `${ret.data || ret.statusText || ''}`;
                const outcome = rawError.toLowerCase().indexOf('msg.net_timeout') >= 0
                    ? 'timeout'
                    : ret.status === 0
                      ? 'disconnect'
                      : 'http_error';
                HttpManager.notifyDiagnostic({
                    phase: 'response',
                    requestId,
                    msgId,
                    startedAt,
                    elapsedMs: Date.now() - startedAt,
                    httpStatus: ret.status,
                    outcome,
                    errorMessage: rawError,
                });
                onError({ msgId, msg: ret.data, code: 0 });
                return;
            }
            let responseData: ResponseData;
            try {
                responseData = JSON.parse(ret.text()); // 解析响应数据
            } catch (error) {
                HttpManager.notifyDiagnostic({
                    phase: 'parse_error',
                    requestId,
                    msgId,
                    startedAt,
                    elapsedMs: Date.now() - startedAt,
                    httpStatus: ret.status,
                    outcome: 'parse_error',
                    errorMessage: String(error),
                });
                onError({ msgId, msg: 'msg.invalid_response', code: 0 });
                return;
            }
            if (responseData.code === 200) {
                HttpManager.notifyDiagnostic({
                    phase: 'response',
                    requestId,
                    msgId,
                    startedAt,
                    elapsedMs: Date.now() - startedAt,
                    httpStatus: ret.status,
                    outcome: 'success',
                    serverResult: responseData.data,
                });
                util.Log(`${msgId}数据请求成功:`, responseData);
                SetManager.Instance.setData(responseData);
                onSuccess(responseData.data as D);
            } else {
                HttpManager.notifyDiagnostic({
                    phase: 'response',
                    requestId,
                    msgId,
                    startedAt,
                    elapsedMs: Date.now() - startedAt,
                    httpStatus: ret.status,
                    outcome: 'business_error',
                    errorCode: responseData.code,
                    errorMessage: responseData.msg,
                    serverResult: responseData.data,
                });
                console.warn('请求失败', msgId);
                onError({ msgId, msg: responseData.msg, code: responseData.code });
            }
        }, () => {
            finish();
            onError({ msgId, msg: 'msg.net_error', code: 0 });
        });
    }

    Post(url: string, body: unknown) {
        const ignoreCache = false;
        const headers = {};
        const timeout = 5000; // XHR 自带超时：5s
        const watchdogMs = 5000; // 额外看门狗：5s
        const queryParams = {};
        const method = 'post';

        return new Promise<RequestResult>((resolve, _) => {
            util.Log(_);
            const xhr = new XMLHttpRequest();
            xhr.responseType = 'text';
            xhr.open(method, withQuery_(url, queryParams));

            if (headers) {
                const v: Record<string, string> = headers;
                Object.keys(headers).forEach(key => xhr.setRequestHeader(key, v[key]));
            }

            if (ignoreCache) {
                xhr.setRequestHeader('Cache-Control', 'no-cache');
            }

            xhr.timeout = timeout;

            // ---- 只允许完成一次的封装 ----
            let settled = false;
            let watchdog: number | null = null;
            const done = (result: RequestResult) => {
                if (settled) return;
                settled = true;
                if (watchdog !== null) {
                    clearGameTimeout(watchdog);
                    watchdog = null;
                }
                resolve(result);
            };

            // ---- 事件回调 ----
            xhr.onload = () => {
                done(parseXHRResult_(xhr));
            };

            xhr.onerror = () => {
                done(errorResponse_(xhr, 'msg.net_error'));
            };

            xhr.ontimeout = () => {
                done(errorResponse_(xhr, 'msg.net_timeout')); // XHR 自带超时
            };

            // ---- 10 秒看门狗：防止极端情况下回调不触发 ----
            watchdog = gameTimeout(() => {
                if (settled) return;
                try {
                    xhr.abort();
                } catch {
                    /* 忽略 */
                }
                done(errorResponse_(xhr, 'msg.net_timeout_10s'));
            }, watchdogMs) as unknown as number;

            // ---- 发送 ----
            if (typeof body === 'object') {
                body = JSON.stringify(body);
                // 如需可加：xhr.setRequestHeader('Content-Type', 'application/json');
            }

            // 你的代码里把 body 强转 Document，这里保留以兼容现有签名
            const v: Document = body as Document;
            xhr.send(v);
        });
    }
}
