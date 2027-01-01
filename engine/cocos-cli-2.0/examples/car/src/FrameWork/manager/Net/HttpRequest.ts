import { util } from '../../Utils/util';
import { HttpClient } from './HttpClient';

export class HttpRequest extends HttpClient {
    public static address: string;
    public static token: string;
    public static time: number;

    static setAddress(address: string): void {
        if (address !== 'https://hlddzcptest.huanle.qq.com') throw new Error('仅允许连接原测试服');
        HttpRequest.address = address;
    }

    static setToken(token: string): void {
        HttpRequest.token = token;
    }

    static getURL(path: string) {
        return `${HttpRequest.address}/${path}`;
    }

    static request(
        data: { address: string; reqData: unknown },
        onSuccess: (data: { response: string }) => void,
        onError: (data: { msg: string }) => void,
    ) {
        const msgId = data.address;
        const param = data.reqData;
        const url = HttpRequest.getURL(msgId);
        const __token__ = 'token';
        const reqData = { token: __token__, param };

        if (msgId !== 'heartbeat') {
            util.Log('request >>>>', msgId, reqData);
        }

        super.request(
            { address: url, reqData },
            (data: { response: string }) => {
                const responseData = JSON.parse(data.response);
                if (HttpRequest.onSuccess(msgId, responseData)) {
                    if (onSuccess) {
                        onSuccess(responseData.data);
                    }
                } else {
                    if (onError) onError({ msg: 'err' });
                }
            },
            (err: { msg: string }) => {
                HttpRequest.onError(msgId, undefined, err.msg);
                if (onError) onError({ msg: 'err' });
            },
        );
    }

    static onSuccess(msgId: string, responseData: { code: number; msg: string; time: number }): boolean | undefined {
        if (msgId !== 'heartbeat') {
            util.Log('<<<<', msgId, responseData);
        }

        const code = responseData.code;
        const msg = responseData.msg;
        HttpRequest.time = responseData.time;

        if (code !== 200) {
            HttpRequest.onError(msgId, code, msg);
            return;
        }

        return true;
    }

    static async onError(msgId: string, code?: number, msg?: string) {
        console.error({
            c: 'HttpCommand',
            f: 'request',
            m: `not ok. msgId: ${msgId} code: ${code} error: ${msg || ''}`,
        });
    }
}
