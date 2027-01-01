import { DEFAULT_NET_TIMEOUT_MS } from './NetTimeout';

export interface RequestResult {
    ok: boolean;
    status: number;
    statusText: string;
    data: string;
    text: <T>() => T;
    headers: string;
}

function queryParams(params: Record<string, string> = {}): string {
    return Object.keys(params)
        .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
        .join('&');
}

function withQuery(url: string, params: Record<string, string> = {}): string {
    const queryString = queryParams(params);
    return queryString ? url + (url.indexOf('?') === -1 ? '?' : '&') + queryString : url;
}

function parseXHRResult(xhr: XMLHttpRequest): RequestResult {
    return {
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        statusText: xhr.statusText,
        headers: xhr.getAllResponseHeaders(),
        data: xhr.responseText,
        text: <T>() => xhr.responseText as T,
    };
}

function errorResponse(xhr: XMLHttpRequest, message: string | null = null): RequestResult {
    return {
        ok: false,
        status: xhr.status,
        statusText: xhr.statusText,
        headers: xhr.getAllResponseHeaders(),
        data: message || xhr.statusText,
        text: <T>() => xhr.responseText as T,
    };
}

export class HttpNet {
    public post(
        url: string,
        body: unknown,
        options?: { headers?: Record<string, string>; timeout?: number; watchdogMs?: number },
    ): Promise<RequestResult> {
        const headers = options?.headers || {};
        const timeout = options?.timeout ?? DEFAULT_NET_TIMEOUT_MS;
        const watchdogMs = options?.watchdogMs ?? DEFAULT_NET_TIMEOUT_MS;

        return new Promise<RequestResult>(resolve => {
            const xhr = new XMLHttpRequest();
            xhr.responseType = 'text';
            xhr.open('post', withQuery(url));

            const headerKeys = Object.keys(headers);
            for (let i = 0; i < headerKeys.length; i++) {
                xhr.setRequestHeader(headerKeys[i], headers[headerKeys[i]]);
            }

            xhr.timeout = timeout;

            let settled = false;
            let watchdog: number | null = null;
            const done = (result: RequestResult) => {
                if (settled) return;
                settled = true;
                if (watchdog !== null) {
                    clearTimeout(watchdog);
                    watchdog = null;
                }
                resolve(result);
            };

            xhr.onload = () => {
                done(parseXHRResult(xhr));
            };

            xhr.onerror = () => {
                if (xhr.responseText) {
                    done(errorResponse(xhr, xhr.responseText));
                }
            };

            xhr.ontimeout = () => {
                done(errorResponse(xhr, 'msg.net_timeout'));
            };

            watchdog = setTimeout(() => {
                if (settled) return;
                try {
                    xhr.abort();
                } catch {
                    /* 忽略 */
                }
                done(errorResponse(xhr, 'msg.net_timeout'));
            }, watchdogMs) as unknown as number;

            if (typeof body === 'object') {
                body = JSON.stringify(body);
            }

            const v: Document = body as Document;
            xhr.send(v);
        });
    }

    public get(
        url: string,
        params?: Record<string, string>,
        options?: { headers?: Record<string, string>; timeout?: number; watchdogMs?: number },
    ): Promise<RequestResult> {
        const headers = options?.headers || {};
        const timeout = options?.timeout ?? DEFAULT_NET_TIMEOUT_MS;
        const watchdogMs = options?.watchdogMs ?? DEFAULT_NET_TIMEOUT_MS;

        return new Promise<RequestResult>(resolve => {
            const xhr = new XMLHttpRequest();
            xhr.responseType = 'text';
            xhr.open('get', withQuery(url, params));

            const headerKeys = Object.keys(headers);
            for (let i = 0; i < headerKeys.length; i++) {
                xhr.setRequestHeader(headerKeys[i], headers[headerKeys[i]]);
            }

            xhr.timeout = timeout;

            let settled = false;
            let watchdog: number | null = null;
            const done = (result: RequestResult) => {
                if (settled) return;
                settled = true;
                if (watchdog !== null) {
                    clearTimeout(watchdog);
                    watchdog = null;
                }
                resolve(result);
            };

            xhr.onload = () => {
                done(parseXHRResult(xhr));
            };

            xhr.onerror = () => {
                if (xhr.responseText) {
                    done(errorResponse(xhr, xhr.responseText));
                }
            };

            xhr.ontimeout = () => {
                done(errorResponse(xhr, '网络连接超时'));
            };

            watchdog = setTimeout(() => {
                if (settled) return;
                try {
                    xhr.abort();
                } catch {
                    /* 忽略 */
                }
                done(errorResponse(xhr, '网络连接超时'));
            }, watchdogMs) as unknown as number;

            xhr.send();
        });
    }
}
