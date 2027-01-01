import { util } from '../../Utils/util';

const DEFAULT_REQUEST_OPTIONS = {
    ignoreCache: false,
    headers: {
        // 'Accept': 'application/json, text/javascript, text/plain',
    },
    timeout: 5000,
};

export interface RequestResult {
    ok: boolean;
    status: number;
    statusText: string;
    data: string;
    text: <T>() => T;
    headers: string;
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

function request_(method: 'get' | 'post', url: string, data: { queryParams: Record<string, string>; body: unknown }) {
    const ignoreCache = DEFAULT_REQUEST_OPTIONS.ignoreCache;
    const headers = DEFAULT_REQUEST_OPTIONS.headers;
    const timeout = DEFAULT_REQUEST_OPTIONS.timeout;
    const queryParams = data.queryParams;
    let body = data.body;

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

        xhr.onload = () => {
            resolve(parseXHRResult_(xhr));
        };

        xhr.onerror = () => {
            resolve(errorResponse_(xhr, 'msg.net_error'));
        };

        xhr.ontimeout = () => {
            resolve(errorResponse_(xhr, 'msg.net_timeout'));
        };

        if (method === 'post' && body) {
            if (typeof body === 'object') {
                body = JSON.stringify(body);
            }

            const v: Document = body as Document;

            xhr.send(v);
        } else {
            xhr.send();
        }
    });
}

export class HttpClient {
    test() {
        util.Log('');
    }

    static request(
        data: { address: string; reqData: unknown },
        onSuccess: (data: { response: string }) => void,
        onError: (data: { msg: string }) => void,
    ): void {
        const reqData = data.reqData === undefined ? {} : data.reqData;
        request_('post', data.address, { queryParams: {}, body: reqData }).then((ret: RequestResult) => {
            if (!ret.ok) {
                onError({ msg: ret.data });
                return;
            }
            onSuccess({ response: ret.text() });
        });
    }

    static get(address: string, onSuccess?: (data: unknown) => object, onError?: (data: unknown) => object): void {
        request_('get', address, { queryParams: {}, body: {} }).then((ret: RequestResult) => {
            if (!ret.ok) {
                if (onError) {
                    onError({ msg: ret.data });
                }
                return;
            }

            if (onSuccess) {
                onSuccess({ response: ret.text() });
            }
        });
    }
}
