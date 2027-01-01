export class NetHttp {
    /**
     * 发送 GET 请求
     * @param url 请求地址
     * @param params 请求参数
     * @param callback 回调函数 (错误, 响应数据)
     * @param timeout 超时时间（毫秒，默认5000）
     */
    public static get(
        url: string,
        params: Record<string, any>,
        callback: (error: Error | null, response: any) => void,
        timeout: number = 5000
    ): void {
        const query = Object.keys(params)
            .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
            .join('&');
        const requestUrl = url + (query ? `?${query}` : '');
        const xhr = new XMLHttpRequest();

        xhr.open('GET', requestUrl, true);
        xhr.timeout = timeout;

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                let responseData = xhr.responseText;
                try {
                    responseData = JSON.parse(responseData);
                } catch (e) { }
                callback(null, responseData);
            } else {
                callback(new Error(`请求失败，状态码：${xhr.status}`), null);
            }
        };

        xhr.onerror = () => callback(new Error('网络错误'), null);
        xhr.ontimeout = () => callback(new Error('请求超时'), null);

        xhr.send();
    }

    /**
     * 发送 POST 请求
     * @param url 请求地址
     * @param data 请求数据
     * @param callback 回调函数 (错误, 响应数据)
     * @param headers 请求头（默认为 application/json）
     * @param timeout 超时时间（毫秒，默认5000）
     */
    public static post(
        url: string,
        data: any,
        callback: (error: Error | null, response: any) => void,
        headers: Record<string, string> = { 'Content-Type': 'application/json' },
        timeout: number = 5000
    ): void {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url, true);
        xhr.timeout = timeout;

        // 设置请求头
        Object.keys(headers).forEach(key => {
            xhr.setRequestHeader(key, headers[key]);
        });

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                let responseData = xhr.responseText;
                try {
                    responseData = JSON.parse(responseData);
                } catch (e) { }
                callback(null, responseData);
            } else {
                callback(new Error(`请求失败，状态码：${xhr.status}`), null);
            }
        };

        xhr.onerror = () => callback(new Error('网络错误'), null);
        xhr.ontimeout = () => callback(new Error('请求超时'), null);

        // 根据 Content-Type 处理数据
        const contentType = headers['Content-Type'];
        let dataStr: string;
        if (contentType === 'application/x-www-form-urlencoded') {
            dataStr = Object.keys(data)
                .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(data[key])}`)
                .join('&');
        } else {
            dataStr = JSON.stringify(data);
        }

        xhr.send(dataStr);
    }
}
