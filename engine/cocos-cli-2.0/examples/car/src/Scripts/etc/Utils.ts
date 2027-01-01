import { util } from '../../FrameWork/Utils/util';

export default class Utils {
    test() {
        util.Log('test');
    }
    static cloneObject(obj: unknown): unknown {
        if (typeof obj !== 'object') return obj;
        return Object.assign({}, obj);
    }

    static cloneArray(array: unknown[]): unknown[] {
        let retArray: unknown[] = [];
        if (typeof array[0] === 'object') {
            array.forEach((line: unknown) => retArray.push(Object.assign({}, line)));
        } else {
            retArray = Object.assign([], array);
        }
        return retArray;
    }

    static formatDuringToString(time: number): string {
        let second: number;
        if (time && time > 0) {
            second = Math.round(time);
        } else {
            second = 0;
        }
        let str: string;
        const hour = Math.floor(second / 3600);
        second %= 3600;
        const minute = Math.floor(second / 60);
        if (hour > 0) {
            if (hour < 10) {
                str = `0${hour}`;
            } else {
                str = hour.toString();
            }
            if (minute < 10) {
                str += `:0${minute}`;
            } else {
                str += `:${minute}`;
            }
        } else {
            if (minute < 10) {
                str = `0${minute}`;
            } else {
                str = minute.toString();
            }
        }
        second %= 60;
        if (second < 10) {
            str += `:0${second}`;
        } else {
            str += `:${second}`;
        }
        return str;
    }

    static formatDuringToAStr(time: number): string {
        let second: number;
        if (time && time > 0) {
            second = Math.round(time);
        } else {
            second = 0;
        }
        let str: string;
        const hour = Math.floor(second / 3600);
        second %= 3600;
        const minute = Math.floor(second / 60);
        if (hour > 0) {
            if (hour < 10) {
                str = `0${hour}`;
            } else {
                str = hour.toString();
            }
            if (minute < 10) {
                str += `/0${minute}`;
            } else {
                str += `/${minute}`;
            }
        } else {
            if (minute < 10) {
                str = `0${minute}`;
            } else {
                str = minute.toString();
            }
        }
        second %= 60;
        if (second < 10) {
            str += `/0${second}`;
        } else {
            str += `/${second}`;
        }
        return str;
    }

    static toMoney(num: number): string {
        if (num < 10000) {
            return `${num}`;
        }
        if (num < 1000000) {
            return `${Math.floor((num / 1000) * 100) / 100}k`;
        }
        return `${Math.floor((num / 1000000) * 100) / 100}m`;
    }

    static resetScale(node: cc.Node | undefined, scale: { x: number; y: number }): void {
        if (!node) return;
        node.setScale(scale.x, scale.y);
    }
}
