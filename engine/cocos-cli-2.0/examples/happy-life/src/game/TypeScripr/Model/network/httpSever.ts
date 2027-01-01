export class httpServer {

    /**
     * https连接 Post
     * @param url 地址
     * @param params 参数
     * @param callback 回调
     */
    static httpPost(url: string, params: any, callback: Function = null) {
        cc.log("httpPost 开始请求服务端  地址 = > " + url, "开始请求服务端  参数 = > " + JSON.stringify(params))
        let xhr = cc.loader.getXMLHttpRequest();
        xhr.onreadystatechange = function () {
            cc.log("httpPost 服务端请求 返回 ", "\nxhr.status =>" + xhr.status, "\nxhr.readyState =>" + xhr.readyState, "\nxhr.responseText =>" + xhr.responseText);
            if (xhr.readyState == 4 && (xhr.status >= 200 && xhr.status < 400)) {
                let respone = xhr.responseText;
                let rsp = JSON.parse(respone);
                if (callback != null) {
                    callback(rsp);
                }
            } else {
                // callback(null);
            }
        };

        // 发生中断事件
        xhr.onabort = function () {

        };

        // 产生了错误
        xhr.onerror = function () {

        };

        // 请求超时了
        xhr.ontimeout = function () {

        };

        xhr.open('POST', url, true);
        xhr.setRequestHeader('Access-Control-Allow-Origin', '*');
        xhr.setRequestHeader('Access-Control-Allow-Methods', 'GET, POST');
        xhr.setRequestHeader('Access-Control-Allow-Headers', 'x-requested-with,content-type');
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.timeout = 8000;
        xhr.send(JSON.stringify(params));
    }

    /**
    * https连接 Get
    * @param url 地址
    * @param params 参数
    * @param callback 回调
    */
    static httpGet(url: string, callback: Function = null) {
        cc.log("httpGet 开始请求服务端  地址 = > " + url)
        let xhr = cc.loader.getXMLHttpRequest();

        // 状态码发生了改变
        xhr.onreadystatechange = function () {
            cc.log("httpGet 服务端请求 返回 ", "\nxhr.status =>" + xhr.status, "\nxhr.readyState =>" + xhr.readyState, "\nxhr.responseText =>" + xhr.responseText);
            if (xhr.readyState == 4 && xhr.status == 200) {
                let respone = xhr.responseText;
                let rsp = JSON.parse(respone);
                if (callback != null) {
                    callback(rsp);
                }
            } else {
                // callback(null);
            }
        };

        // 发生中断事件
        xhr.onabort = function () {

        };

        // 产生了错误
        xhr.onerror = function () {

        };

        // 请求超时了
        xhr.ontimeout = function () {

        };

        xhr.open('GET', url, true);
        xhr.setRequestHeader('Access-Control-Allow-Origin', '*');
        xhr.setRequestHeader('Access-Control-Allow-Methods', 'GET, POST');
        xhr.setRequestHeader('Access-Control-Allow-Headers', 'x-requested-with,content-type');
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.timeout = 8000;
        xhr.send();
    }

}


/****************************************************************************************************************************************************************************************************************************
********************************************************** socket 服务  *********************************************************************************************************************************************************
****************************************************************************************************************************************************************************************************************************/
// /** socket服务   */
// export class socketServer {

//     private static _instance: socketServer;
//     public static get instance() {
//         if (null == this._instance) {
//             this._instance = new socketServer();
//         }
//         return this._instance;
//     }

//     /** 链接 */
//     _socketUrl: any = null;

//     /** 游戏 连接 */
//     socketConnect() {

//         let fun = function () {
//             // 创建连接
//             socketServer._instance._socketUrl = io.connect("url", { forceNew: true });

//             socketServer._instance._socketUrl.on('connect', function () {
//                 cc.log(`socket    连接成功`);
//                 /** 开始登陆 */
//                 socketServer._instance._socketUrl.emit("", JSON.stringify({}));
//             });

//             // 连接超时
//             socketServer._instance._socketUrl.on('reconnect', function () {

//             });
//             // 无网络 网络异常
//             socketServer._instance._socketUrl.on('reconnecting', function () {

//             });
//             // 连接错误
//             socketServer._instance._socketUrl.on('error', function () {

//             });
//             // 连接断开
//             socketServer._instance._socketUrl.on('disconnect', function () {

//             });
//             // 监听 服务端自定义端口
//             socketServer._instance._socketUrl.on('xxxxx', function () {

//             });
//         }
//         window.setTimeout(fun, 2000);

//     }

//     /**
//      * 请求提交 数据
//      * @param target  类型
//      * @param event  事件名
//      * @param body  数据
//      */
//     serverPulData(target: string, event: string, body: object = {}) {
//         cc.log("socket2 请求提交 数据", "target =>", target, "event =>", event, "body =>", body);
//         if (socketServer._instance._socketUrl == null) {
//             return
//         } else {
//             // 发送消息 服务端自定义端口
//             socketServer._instance._socketUrl.emit("xxxxx", JSON.stringify({}));
//         }
//     }
// }


/*

HTTP readyState Code

    0：请求未初始化，还没有调用 open()。

    1：请求已经建立，但是还没有发送，还没有调用 send()。

    2：请求已发送，正在处理中(通常现在可以从响应中获取内容头)。

    3：请求在处理中；通常响应中已有部分数据可用了，没有全部完成。

    4：响应已完成；您可以获取并使用服务器的响应了

HTTP Status Code

    1xx（临时响应）表示临时响应并需要请求者继续执行操作的状态代码

        100  （继续） 请求者应当继续提出请求。服务器返回此代码表示已收到请求的第一部分，正在等待其余部分

        101  （切换协议） 请求者已要求服务器切换协议，服务器已确认并准备切换

    2xx （成功）表示成功处理了请求的状态代码

        200  （成功）  服务器已成功处理了请求。 通常，这表示服务器提供了请求的网页

        201  （已创建）  请求成功并且服务器创建了新的资源。

        202  （已接受）  服务器已接受请求，但尚未处理。

        203  （非授权信息）  服务器已成功处理了请求，但返回的信息可能来自另一来源。

        204  （无内容）  服务器成功处理了请求，但没有返回任何内容。

        205  （重置内容） 服务器成功处理了请求，但没有返回任何内容。

        206  （部分内容）  服务器成功处理了部分 GET 请求。

    3xx （重定向） 表示要完成请求，需要进一步操作。 通常，这些状态代码用来重定向。

        300  （多种选择）  针对请求，服务器可执行多种操作。 服务器可根据请求者 (user agent) 选择一项操作，或提供操作列表供请求者选择。

        301  （永久移动）  请求的网页已永久移动到新位置。 服务器返回此响应（对 GET 或 HEAD 请求的响应）时，会自动将请求者转到新位置。

        302  （临时移动）  服务器目前从不同位置的网页响应请求，但请求者应继续使用原有位置来进行以后的请求。

        303  （查看其他位置） 请求者应当对不同的位置使用单独的 GET 请求来检索响应时，服务器返回此代码。

        304  （未修改） 自从上次请求后，请求的网页未修改过。 服务器返回此响应时，不会返回网页内容。

        305  （使用代理） 请求者只能使用代理访问请求的网页。 如果服务器返回此响应，还表示请求者应使用代理。

        307  （临时重定向）  服务器目前从不同位置的网页响应请求，但请求者应继续使用原有位置来进行以后的请求。

    4xx（请求错误）这些状态代码表示请求可能出错，妨碍了服务器的处理

        400  （错误请求） 服务器不理解请求的语法。

        401  （未授权） 请求要求身份验证。 对于需要登录的网页，服务器可能返回此响应。

        403  （禁止） 服务器拒绝请求。

        404  （未找到） 服务器找不到请求的网页。

        405  （方法禁用） 禁用请求中指定的方法。

        406  （不接受） 无法使用请求的内容特性响应请求的网页。

        407  （需要代理授权） 此状态代码与 401（未授权）类似，但指定请求者应当授权使用代理。

        408  （请求超时）  服务器等候请求时发生超时。

        409  （冲突）  服务器在完成请求时发生冲突。 服务器必须在响应中包含有关冲突的信息。

        410  （已删除）  如果请求的资源已永久删除，服务器就会返回此响应。

        411  （需要有效长度） 服务器不接受不含有效内容长度标头字段的请求。

        412  （未满足前提条件） 服务器未满足请求者在请求中设置的其中一个前提条件。

        413  （请求实体过大） 服务器无法处理请求，因为请求实体过大，超出服务器的处理能力。

        414  （请求的 URI 过长） 请求的 URI（通常为网址）过长，服务器无法处理。

        415  （不支持的媒体类型） 请求的格式不受请求页面的支持。

        416  （请求范围不符合要求） 如果页面无法提供请求的范围，则服务器会返回此状态代码。

        417  （未满足期望值） 服务器未满足”期望”请求标头字段的要求。

        428 Precondition Required (要求先决条件)

        429 Too Many Requests (太多请求)

        431 Request Header Fields Too Large (请求头字段太大)

    5xx（服务器错误） 这些状态代码表示服务器在尝试处理请求时发生内部错误。 这些错误可能是服务器本身的错误，而不是请求出错

        500  （服务器内部错误）  服务器遇到错误，无法完成请求。

        501  （尚未实施） 服务器不具备完成请求的功能。 例如，服务器无法识别请求方法时可能会返回此代码。

        502  （错误网关） 服务器作为网关或代理，从上游服务器收到无效响应。

        503  （服务不可用） 服务器目前无法使用（由于超载或停机维护）。 通常，这只是暂时状态。

        504  （网关超时）  服务器作为网关或代理，但是没有及时从上游服务器收到请求。

        505  （HTTP 版本不受支持） 服务器不支持请求中所用的 HTTP 协议版本。

        511 Network Authentication Required (要求网络认证)

*/




    // switch (cc.sys.getNetworkType()) {
    //     case cc.sys.NetworkType.NONE: // 网络不通
    //         {
    //             cc.log("当前网络状态 网络不通", cc.sys.NetworkType.NONE)
    //         }
    //         break;
    //     case cc.sys.NetworkType.LAN: // 通过无线或者有线本地网络连接因特网
    //         {
    //             cc.log("当前网络状态 通过无线或者有线本地网络连接因特网", cc.sys.NetworkType.LAN)
    //         }
    //         break;
    //     case cc.sys.NetworkType.WWAN: //通过蜂窝移动网络连接因特网
    //         {
    //             cc.log("当前网络状态 通过蜂窝移动网络连接因特网", cc.sys.NetworkType.WWAN)
    //         }
    //         break;
    // }