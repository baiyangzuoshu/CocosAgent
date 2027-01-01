import { gameContext } from '@cocos/runtime/web'

/**
 * Base64工具
 */
export default class Base64 {

    static base64hash = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';

    // btoa method
    static encode(s) {
        if (/([^\u0000-\u00ff])/.test(s)) {
            throw new Error('INVALID_CHARACTER_ERR');
        }
        var i = 0,
            prev,
            ascii,
            mod,
            result = [];

        while (i < s.length) {
            ascii = s.charCodeAt(i);
            mod = i % 3;

            switch (mod) {
                // 第一个6位只需要让8位二进制右移两位
                case 0:
                    result.push(Base64.base64hash.charAt(ascii >> 2));
                    break;
                //第二个6位 = 第一个8位的后两位 + 第二个8位的前4位
                case 1:
                    result.push(Base64.base64hash.charAt((prev & 3) << 4 | (ascii >> 4)));
                    break;
                //第三个6位 = 第二个8位的后4位 + 第三个8位的前2位
                //第4个6位 = 第三个8位的后6位
                case 2:
                    result.push(Base64.base64hash.charAt((prev & 0x0f) << 2 | (ascii >> 6)));
                    result.push(Base64.base64hash.charAt(ascii & 0x3f));
                    break;
            }

            prev = ascii;
            i++;
        }

        // 循环结束后看mod, 为0 证明需补3个6位，第一个为最后一个8位的最后两位后面补4个0。另外两个6位对应的是异常的“=”；
        // mod为1，证明还需补两个6位，一个是最后一个8位的后4位补两个0，另一个对应异常的“=”
        if (mod == 0) {
            result.push(Base64.base64hash.charAt((prev & 3) << 4));
            result.push('==');
        } else if (mod == 1) {
            result.push(Base64.base64hash.charAt((prev & 0x0f) << 2));
            result.push('=');
        }

        return result.join('');
    }

    // atob method
    // 逆转encode的思路即可
    static decode(s) {
        s = s.replace(/\s|=/g, '');
        var cur,
            prev,
            mod,
            i = 0,
            result = [];

        while (i < s.length) {
            cur = Base64.base64hash.indexOf(s.charAt(i));
            mod = i % 4;

            switch (mod) {
                case 0:
                    //TODO
                    break;
                case 1:
                    result.push(String.fromCharCode(prev << 2 | cur >> 4));
                    break;
                case 2:
                    result.push(String.fromCharCode((prev & 0x0f) << 4 | cur >> 2));
                    break;
                case 3:
                    result.push(String.fromCharCode((prev & 3) << 6 | cur));
                    break;

            }

            prev = cur;
            i++;
        }

        return result.join('');
    }



    /**
   * 将普通文本编码为 Base64 格式文本
   * @param string 
   * @see
   */
    public static encodeString(string: string) {

        let base64 = '';
        let i = 0;
        let chr1: number, chr2: number, chr3: number,
            enc1: number, enc2: number, enc3: number, enc4: number;

        string = Base64.encodeUtf8(string);

        while (i < string.length) {
            chr1 = string.charCodeAt(i++);
            chr2 = string.charCodeAt(i++);
            chr3 = string.charCodeAt(i++);

            enc1 = chr1 >> 2;
            enc2 = ((chr1 & 3) << 4) | (chr2 >> 4);
            enc3 = ((chr2 & 15) << 2) | (chr3 >> 6);
            enc4 = chr3 & 63;

            if (isNaN(chr2)) {
                enc3 = enc4 = 64;
            } else if (isNaN(chr3)) {
                enc4 = 64;
            }

            base64 = base64 + Base64.base64hash.charAt(enc1) + Base64.base64hash.charAt(enc2) + Base64.base64hash.charAt(enc3) + Base64.base64hash.charAt(enc4);
        }

        return base64;
    }

    /**
     * 将 Base64 格式文本解码为普通文本
     * @param base64 
     */
    public static decodeString(base64: string) {


        // codes from http://www.webtoolkit.info/javascript-base64.html

        let string = '';
        let i = 0;
        let chr1: number, chr2: number, chr3: number,
            enc1: number, enc2: number, enc3: number, enc4: number;

        base64 = base64.replace(/[^A-Za-z0-9\+\/\=]/g, "");

        while (i < base64.length) {
            enc1 = Base64.base64hash.indexOf(base64.charAt(i++));
            enc2 = Base64.base64hash.indexOf(base64.charAt(i++));
            enc3 = Base64.base64hash.indexOf(base64.charAt(i++));
            enc4 = Base64.base64hash.indexOf(base64.charAt(i++));

            chr1 = (enc1 << 2) | (enc2 >> 4);
            chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
            chr3 = ((enc3 & 3) << 6) | enc4;

            string = string + String.fromCharCode(chr1);

            if (enc3 != 64) {
                string = string + String.fromCharCode(chr2);
            }
            if (enc4 != 64) {
                string = string + String.fromCharCode(chr3);
            }
        }

        string = Base64.decodeUtf8(string);

        return string;
    }

    /**
     * 将普通文本编码为 UTF-8 格式文本
     * @param string 
     */
    public static encodeUtf8(string: string) {
        // codes from http://www.webtoolkit.info/javascript-base64.html
        string = string.replace(/\r\n/g, "\n");
        let utf8 = '';

        for (let i = 0; i < string.length; i++) {
            const c = string.charCodeAt(i);

            if (c < 128) {
                utf8 += String.fromCharCode(c);
            } else if ((c > 127) && (c < 2048)) {
                utf8 += String.fromCharCode((c >> 6) | 192);
                utf8 += String.fromCharCode((c & 63) | 128);
            } else {
                utf8 += String.fromCharCode((c >> 12) | 224);
                utf8 += String.fromCharCode(((c >> 6) & 63) | 128);
                utf8 += String.fromCharCode((c & 63) | 128);
            }
        }

        return utf8;
    }

    /**
     * 将为 UTF-8 格式文本解码为普通文本
     * @param utf8 
     */
    public static decodeUtf8(utf8: string) {
        // codes from http://www.webtoolkit.info/javascript-base64.html
        let string = '';
        let i = 0;
        let c1 = 0, c2 = 0, c3 = 0;

        while (i < utf8.length) {
            c1 = utf8.charCodeAt(i);

            if (c1 < 128) {
                string += String.fromCharCode(c1);
                i++;
            } else if ((c1 > 191) && (c1 < 224)) {
                c2 = utf8.charCodeAt(i + 1);
                string += String.fromCharCode(((c1 & 31) << 6) | (c2 & 63));
                i += 2;
            } else {
                c2 = utf8.charCodeAt(i + 1);
                c3 = utf8.charCodeAt(i + 2);
                string += String.fromCharCode(((c1 & 15) << 12) | ((c2 & 63) << 6) | (c3 & 63));
                i += 3;
            }
        }

        return string;
    }

    /**
     * (仅 Web 平台下可用) 将 Base64 文本转为二进制数据
     * @param base64 
     */
    public static base64ToBlob(base64: string) {
        if (!window || !window.atob) {
            return null;
        }
        const strings = base64.split(',');
        const type = /image\/\w+|;/.exec(strings[0])[0];
        const data = window.atob(strings[1]);
        const arrayBuffer = new ArrayBuffer(data.length);
        const uint8Array = new Uint8Array(arrayBuffer);
        for (let i = 0; i < data.length; i++) {
            uint8Array[i] = data.charCodeAt(i) & 0xff;
        }
        return new Blob([uint8Array], { type: type });
    }


}


/***
  * 如何使用
  * 直接加密
  * 
  const str = JSON.stringify({ gold: 999 });
  const encode = Base64.encode(str);
  cc.log('原始数据:' + str)
  cc.log('加密数据:' + encode)
  cc.log('解密数据:' + Base64.decode(encode))
*/



/** 常用方法 */
export class FuncCommon {


    /**
    * 保存数据到本地
    * @param key 键
    * @param value 值
    */
    public static setStorage(key: string, value: any,): void {

        if (key === undefined || key === null || key === "") {
            cc.log("key有误 请仔细检查 = >" + key)
            return;
        }
        if (value === undefined || value === null || value === "") {
            cc.log("所储存数据 有误 请仔细检查 = >" + value)
            return;
        }
        (gameContext?.storage ?? cc.sys.localStorage).setItem(Base64.encodeString(JSON.stringify(`${key}_LaoWangHappy`)), Base64.encodeString(JSON.stringify(value)));
    }

    /**
     * 读取本地数据
     * @param key 键
     * @param value 默认值
     */
    public static getStorage(key: string, value: any): any {

        const dataString = (gameContext?.storage ?? cc.sys.localStorage).getItem(Base64.encodeString(JSON.stringify(`${key}_LaoWangHappy`)));

        if (dataString === null || dataString === "") {
            FuncCommon.setStorage(key, value);
            return value;
        } else {
            return JSON.parse(Base64.decodeString(dataString));
        }
    }

    /**
     * 移除本地数据
     * @param key 键
     */
    public static remove(key: string): void {
        (gameContext?.storage ?? cc.sys.localStorage).removeItem(Base64.encodeString(JSON.stringify(`${key}_LaoWangHappy`)));
    }

    /** 数值转换单位 */
    static formatFloatShort(number: number): string {
        let surfix = "";
        let index = 0;
        let surffix_array = [
            "万",
            "亿", "万亿",
            "兆", "万兆",
            "京", "万京",
            "垓", "万垓",
            "秭", "万秭",
            "穰", "万穰",
            "沟", "万沟",
            "涧", "万涧",
            "正", "万正",
            "载", "万载",
            "极", "万极",
            "恒河沙", "万恒河沙",
            "阿僧祇", "万阿僧祇",
            "那由他", "万那由他",
            "不可思议", "万不可思议",
            "无量数净", "万无量数净",
            "清", "万清",
            "空", "万空",
            "虚", "万虚",
        ];
        while (number >= 10000) {
            number = number / 10000;
            surfix = surffix_array[index];
            index++;
        }
        return this.Funcformat_2(number) + surfix;
    }

    /**  数字转换为金额格式  99999999.222    >>>    99,999,999.22  */
    static Funcformat_2(num: number): string {
        let ele = num ? new Number(num).toFixed(2) + '' : '0.00';
        return ele.toString().replace(/\d+/, function (n) { // 先提取整数部分
            return n.replace(/(\d)(?=(\d{3})+$)/g, function ($1) { // 对整数部分添加分隔符
                return $1 + ",";
            });
        });
    }
    /**  数字转换为金额格式  99999999.222    >>>    99,999,999  */
    static Funcformat_0(num: number): string {
        let ele = num ? new Number(num).toFixed(0) + '' : '0';
        return ele.toString().replace(/\d+/, function (n) { // 先提取整数部分
            return n.replace(/(\d)(?=(\d{3})+$)/g, function ($1) { // 对整数部分添加分隔符
                return $1 + ",";
            });
        });
    }

    /**  字符拼接  Func_formatString( "你好%s 你就是%s吗?" , [ "小子" , "张三" ] ) */
    static Func_formatString(str: string, arr_: Array<any>): string {
        for (let i = 0; i < arr_.length; i++) {
            str = str.replace("%s", arr_[i]);
        }
        return str;
    }

    /**  打乱数组 */
    static Func_Array_shuffle(array: Array<any>): Array<any> {
        for (let i = array.length - 1; i > 0; i--) {
            let j = Math.floor(Math.random() * (i + 1));
            let temp = array[i];
            array[i] = array[j];
            array[j] = temp;
        }
        return array;
    }


    /**  时间差 格式化(最好一小时以内的值) */
    static formatTime1(mss: number): string {
        let second = mss / 1000;

        let min = Math.floor(second / 60).toString();
        let sec = Math.floor(second % 60).toString();
        if (Number(min) < 10) {
            min = "0" + min
        }
        if (Number(sec) < 10) {
            sec = "0" + sec
        }

        return this.Func_formatString("%s:%s", [min, sec]);
    }


    /**  时间差 格式化 */
    static formatTime2(mss: number): string {
        let second = mss / 1000;

        let day = Math.floor(second / 86400);
        let remain_sec = second % 86400;

        let hour = Math.floor(remain_sec / 3600);
        remain_sec = remain_sec % 3600;

        let min = Math.floor(remain_sec / 60);
        let sec = Math.floor(remain_sec % 60);

        if (second >= 86400) {
            return this.Func_formatString("%s天%s小时%s分%s秒", [day, hour, min, sec]);
        } else if (second >= 3600) {
            return this.Func_formatString("%s小时%s分%s秒", [hour, min, sec]);
        } else if (second >= 60) {
            return this.Func_formatString("%s分%s秒", [min, sec]);
        } else {
            return this.Func_formatString("%s秒", [sec]);
        }

    }

    /** 标准时间格式化 
     *  方法 dateFormat(  new Date("1977/1/1")  );
     *  方法 dateFormat( new Date(new Date("2020/2/20").getTime()+ 864000000 )  )
     *  结果 2019:06:06 19:45  ;
    */
    static dateFormat(date: any): string {
        // let fmt: string = "YYYY年:mm月:dd日  HH:MM:SS";
        let fmt: string = "YYYY-:mm-:dd-  HH:MM:SS";
        let ret: Array<any> = [];
        const opt = {
            "Y+": date.getFullYear().toString(),        // 年
            "m+": (date.getMonth() + 1).toString(),     // 月
            "d+": date.getDate().toString(),            // 日
            "H+": date.getHours().toString(),           // 时
            "M+": date.getMinutes().toString(),         // 分
            "S+": date.getSeconds().toString()          // 秒
            // 有其他格式化字符需求可以继续添加，必须转化成字符串
        };
        for (let k in opt) {
            ret = new RegExp("(" + k + ")").exec(fmt);
            if (ret) {
                fmt = fmt.replace(ret[1], (ret[1].length == 1) ? (opt[k]) : (opt[k].padStart(ret[1].length, "0")))
            };
        };
        return fmt;
    }



    /**  是否为周末 */
    static isWeekend(time: number): boolean {
        let date = new Date(time);
        return (date.getDay() == 6 || date.getDay() == 0);
    }


    /**  是否为闰年 */
    static leapyear(year: number): boolean {
        if (year % 100 == 0) {
            return (year % 400 == 0);
        } else {
            return (year % 4 == 0);
        }
    }

    /**  获取星期 */
    static dayOfWeek(time: number): string {
        let date = new Date(time);
        let week: string = "";
        switch (date.getDay()) {
            case 0: week = "星期日"; break;
            case 1: week = "星期一"; break;
            case 2: week = "星期二"; break;
            case 3: week = "星期三"; break;
            case 4: week = "星期四"; break;
            case 5: week = "星期五"; break;
            case 6: week = "星期六"; break;
            default: break;
        }
        return week;
    }


    /** 是否同一天  t1 <= t2 */
    static isSameDay(t1: number, t2: number): boolean {

        if (t1 == 0 || t2 == 0) {
            return false;
        }

        let At1 = new Date(t1);
        let At1Year = At1.getFullYear();
        let At1Month = At1.getMonth();
        let At1Date = At1.getDate();
        let At2 = new Date(t2);
        let At2Year = At2.getFullYear();
        let At2Month = At2.getMonth();
        let At2Date = At2.getDate();

        if (At1Year == At2Year) {  // 处在同一年
            if (At1Month == At2Month) {// 同月 
                if (At1Date == At2Date) {// 同天
                    return true;
                }
            }
        }
        return false;
    }

    /**  连续的两天  t1 <= t2  */
    static isContinueDay(t1: number, t2: number): boolean {
        if (t1 == 0 || t2 == 0) {
            return false;
        }
        let At1 = new Date(t1);
        let At1Year = At1.getFullYear(); // 返回值是 当前年份的一个整数。
        let At1Month = At1.getMonth() + 1; // 返回值是 0（一月） 到 11（十二月） 之间的一个整数。
        let At1Date = At1.getDate();  // 返回值是 1 ~ 31 之间的一个整数。
        let At2 = new Date(t2);
        let At2Year = At2.getFullYear();// 返回值是 当前年份的一个整数。
        let At2Month = At2.getMonth() + 1; // 返回值是 0（一月） 到 11（十二月） 之间的一个整数。
        let At2Date = At2.getDate(); // 返回值是 1 ~ 31 之间的一个整数。

        if (At1Year == At2Year && At1Month == At2Month)  // 同年 且 同月
        {
            return At2Date - At1Date == 1;
        }
        else if (At1Year == At2Year && At2Month - At1Month == 1) // 同年 且 连续两月
        {
            if (At1Month == 1 || At1Month == 3 || At1Month == 5 || At1Month == 7 || At1Month == 8 || At1Month == 10 || At1Month == 12)  // 31天
            {
                if (At1Date == 31 && At2Date == 1) // 是连续的一天
                {
                    return true;
                } else {
                    return false;
                }
            }
            else if (At1Month == 4 || At1Month == 6 || At1Month == 9 || At1Month == 11)  // 30天
            {
                if (At1Date == 30 && At2Date == 1)  // 是连续的一天
                {
                    return true;
                } else {
                    return false;
                }
            } else if (At1Month == 2) {
                if (this.leapyear(At1Year))  // 闰年 本月有29天
                {
                    if (At1Date == 29 && At2Date == 1) // 是连续的一天
                    {
                        return true;
                    } else {
                        return false;
                    }
                }
                else  // 非闰年 本月只有28天
                {
                    if (At1Date == 28 && At2Date == 1) // 是连续的一天
                    {
                        return true;
                    } else {
                        return false;
                    }
                }
            }
        }
        else if (At2Year - At1Year == 1)   // 连续两年
        {
            if (At1Month == 12 && At1Date == 31 && At2Date == 1 && At2Date == 1) {
                return true;
            } else {
                return false;
            }
        }

        return false;
    }

    /** 随机数种子 */
    static randomSeed: number = new Date().getTime();

    /**
     * 随机数
     * @param min  最小值
     * @param max  最大值
     */
    static random(min: number, max: number): number {
        let seed = this.randomSeed;
        min = min || 0;
        max = max || 1;
        let rand = ((seed * 9301 + 49297) % 233280) / 233280;
        let result = min + rand * (max - min)
        this.randomSeed = Math.floor(1 + (((seed * 9301 + 49297) % 233280) / 233280) * (10000 - 1));

        return Math.round(result);
    }

    /**  概率计算 */
    static probability(seed: number, pool: number): boolean {
        return this.random(1, pool) <= seed;
    }


    /**
     * 随机数
     * @param min  最小值
     * @param max  最大值
     */
    static GetRandNum(min: number, max: number): number {
        let range: number = max - min + 1;
        let ranValue: number = min + Math.floor(Math.random() * range);
        return ranValue;
    }

    /**
     * 随机生成指定长度的字符串
     * @param n 字符长度
     */
    static randomString(n: number) {
        let str = 'ABCDEFGHIGKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz9876543210';
        let tmp = '',
            i = 0,
            l = str.length;
        for (i = 0; i < n; i++) {
            tmp += str.charAt(Math.floor(Math.random() * l));
        }
        return tmp;
    }


    // /**  字符串 转 数组 并返回 任意 类型*/
    // static Func_String_Array(str: string): Array<any> {
    //     return str.split(',');
    // }

    // /**  字符串 转 数组 并返回 Number 类型*/
    // static Func_String_Array_Num(str: string): Array<Number> {
    //     return str.split(',').map(Number);
    // }

    // /**   数组转换为字符串   */
    // static Func_Array_String(arr_: Array<any>): string {
    //     return arr_.join(',')
    // }

    // /** 去掉一组整型数组重复的值 */
    // static Func_unique(arr: Array<any>) {
    //     let hashTable = {};
    //     let data = [];
    //     for (let i = 0, l = arr.length; i < l; i++) {
    //         if (!hashTable[arr[i]]) {
    //             hashTable[arr[i]] = true;
    //             data.push(arr[i]);
    //         }
    //     }
    //     return data
    // }


    // /** 排序算法 正序 */
    // static Func_Sort_bubble1(arr: Array<number>) {
    //     for (let i = 0, l = arr.length; i < l - 1; i++) {
    //         for (let j = i + 1; j < l; j++) {
    //             if (arr[i] > arr[j]) {
    //                 let tem = arr[i];
    //                 arr[i] = arr[j];
    //                 arr[j] = tem;
    //             }
    //         }
    //     }
    //     return arr;
    // }

    // /** 排序算法 到序 */
    // static Func_Sort_bubble2(arr: Array<number>) {
    //     for (let i = 0, l = arr.length; i < l - 1; i++) {
    //         for (let j = i + 1; j < l; j++) {
    //             if (arr[i] < arr[j]) {
    //                 let tem = arr[i];
    //                 arr[i] = arr[j];
    //                 arr[j] = tem;
    //             }
    //         }
    //     }
    //     return arr;
    // }

    // /*交换函数，作用是交换数组中的两个元素的位置*/
    // static Func_swap(array: Array<number>, i: number, j: number) {
    //     let tmp = array[i];
    //     array[i] = array[j];
    //     array[j] = tmp;
    // }

    // /** 找出下列正数组的最大差值 */
    // static getMaxProfit1(arr: Array<number>) {

    //     let minPrice = arr[0];

    //     let maxProfit = 0;

    //     for (let i = 0; i < arr.length; i++) {
    //         let currentPrice = arr[i];

    //         minPrice = Math.min(minPrice, currentPrice);

    //         let potentialProfit = currentPrice - minPrice;

    //         maxProfit = Math.max(maxProfit, potentialProfit);
    //     }

    //     return maxProfit;
    // }

    // /** 数组中最大差值 */
    // static getMaxProfit2(arr) {
    //     var min = arr[0],
    //         max = arr[0];
    //     for (var i = 0; i < arr.length; i++) {
    //         if (arr[i] < min) min = arr[i];
    //         if (arr[i] > max) max = arr[i];
    //     }
    //     return max - min;
    // }

    // /** 反向遍历字符串 */
    // static reverseString1(str) {
    //     let tmp = '';
    //     for (let i = str.length - 1; i >= 0; i--)
    //         tmp += str[i];
    //     return tmp
    // }

    // /**反向遍历字符串 转化成array操作 */
    // static reverseString2(str) {
    //     let arr = str.split("");
    //     let i = 0, j = arr.length - 1;
    //     while (i < j) {
    //         let tmp = arr[i];
    //         arr[i] = arr[j];
    //         arr[j] = tmp;
    //         i++;
    //         j--;
    //     }
    //     return arr.join("");
    // }

    // /** 统计字符串中次数最多字母 */
    // static findMaxDuplicateChar(str) {
    //     if (str.length == 1) {
    //         return str;
    //     }
    //     var charObj = {};
    //     for (var i = 0; i < str.length; i++) {
    //         if (!charObj[str.charAt(i)]) {
    //             charObj[str.charAt(i)] = 1;
    //         } else {
    //             charObj[str.charAt(i)] += 1;
    //         }
    //     }
    //     var maxChar = '',
    //         maxValue = 1;
    //     for (var k in charObj) {
    //         if (charObj[k] >= maxValue) {
    //             maxChar = k;
    //             maxValue = charObj[k];
    //         }
    //     }
    //     return maxChar + ':' + maxValue;
    // }




}
