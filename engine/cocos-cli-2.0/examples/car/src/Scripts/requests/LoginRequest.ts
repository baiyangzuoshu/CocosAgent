import { guest, respond } from '../../platform/local'
import { HttpClient } from '../../FrameWork/manager/Net/HttpClient';
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { util } from '../../FrameWork/Utils/util';

export class LoginRequest extends HttpRequest {
    /**
     * 发起一个登录请求。
     * @param msgId - 消息ID，用于识别请求类型。
     * @param token - 认证令牌。
     * @param param - 可选的请求参数。
     * @param onSuccess - 请求成功的回调函数，接收响应数据作为参数。
     * @param onError - 请求失败的回调函数。
     */
    static requestStart(
        data: { msgId: string; token: string; param: unknown },
        onSuccess?: (data: unknown) => void,
        onError?: (data: unknown) => void,
    ) {
        if (guest) return respond(data.msgId, data.param, onSuccess || (() => {}), onError)
        const msgId = data.msgId;
        const token = data.token;
        const param = data.param;

        const url = HttpRequest.getURL(msgId); // 获取请求的URL
        const reqData = { 'token': token, 'param': param }; // 构建请求数据

        if (msgId !== 'heartbeat') {
            util.Log('>>>>', msgId, reqData); // 输出调试信息
        }

        // 发起HTTP请求
        HttpClient.request(
            { address: url, reqData },
            (data: { response: string }) => {
                const responseData = JSON.parse(data.response); // 解析响应数据
                if (HttpRequest.onSuccess(msgId, responseData)) {
                    // 请求成功，调用成功回调函数
                    if (onSuccess) {
                        onSuccess(responseData.data);
                    }
                } else {
                    // 请求失败，调用失败回调函数
                    if (onError) onError(responseData);
                }
            },
            (err: { msg: string }) => {
                HttpRequest.onError(msgId, undefined, err.msg); // 处理错误
                if (onError) onError(err.msg); // 调用失败回调函数
            },
        );
    }
}
