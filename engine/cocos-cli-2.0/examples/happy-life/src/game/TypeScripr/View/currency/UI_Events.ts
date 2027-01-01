/****************************************************************************************************************************************************************************************************************************
********************************************************** 系统事件 自定义事件 监听  ****************************************************************************************************************************************************
****************************************************************************************************************************************************************************************************************************/

/** 自定义事件 */
export class UI_Events {

    /** 实例化对象 */
    private static _New: UI_Events;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new UI_Events();
        }
        return this._New;
    }

    /** 事件容器 */
    _eventMap = {}

    /** 
     * 绑定
     * @param typeName 事件名 
     * @param callback  回调函数
     * @param self this对象 ( 执行对象 )
     * @param tag 索引值
     */
    onEvents(typeName: string, callback: Function, self: any, tag: number = -1) {
        if (this._eventMap[typeName] === undefined) {
            this._eventMap[typeName] = [];
        }

        let array = this._eventMap[typeName];
        if (array === undefined || array.length === 0) // 不存在
        {
            // 事件名为索引值
            this._eventMap[typeName].push({ "callback": callback, "self": self, "tag": tag });
        }
        else  // 存在
        {
            for (var i = 0; i < array.length; i++) {
                var element = array[i];
                if (element.tag === tag) {
                    return;
                }
            }
            // 事件名为索引值
            this._eventMap[typeName].push({ "callback": callback, "self": self, "tag": tag });
        }
    };

    /**
     * 监听
     * @param typeName : string 事件名
     * @param Data : any = null 参数
     * @param tag : number = -1
     */
    emitEvents(typeName: string, Data: any = null, tag: number = -1) {

        // 通过事件名typeName 检索到对应的事件
        let array = this._eventMap[typeName];

        if (array === undefined || array.length === 0) {
            // cc.log(`事件 => ${typeName} tag ${tag} 不存在`);
            return;
        } else {
            if (tag === -1) { // 所有
                for (var i = 0; i < array.length; i++) {
                    var element = array[i];
                    if (element) {
                        element.callback.call(element.self, Data);
                    }
                }
            } else { // 私有 唯一
                for (var i = 0; i < array.length; i++) {
                    var element = array[i];
                    if (element.tag === tag) {
                        element.callback.call(element.self, Data);
                        return;
                    }
                }
            }
        }
    };


    /**
     * 移除
     * @param typeName 事件名
     * @param callback 回调函数
     * @param tag 
     */
    offEvents(typeName: string, callback: Function, self: any, tag: number = -1) {
        let array = this._eventMap[typeName];

        if (array === undefined || array.length === 0) {
            cc.log(`事件 => ${typeName} tag ${tag} 不存在`);
            return;
        } else {
            let len = array.length - 1;
            for (let i = len; i >= 0; i--) {
                let element = array[i];
                if (element.tag === -1) {
                    if (element && element.callback === callback && element.self === self) {
                        array.splice(i, 1);
                    }
                } else {
                    if (element && element.callback === callback && element.self === self && element.tag === tag) {
                        array.splice(i, 1);
                        return;
                    }
                }
            }
        }
    };


    /** 移除 所有 */
    offAllEvents() {
        for (const key in this._eventMap) {
            delete this._eventMap[key]
        }
    };

}
