import { util } from '../../../FrameWork/Utils/util';

export class SingleBase {
    private static _instance: SingleBase;

    public static getInstance(): SingleBase {
        if (!SingleBase._instance) {
            SingleBase._instance = new SingleBase();
        }
        return SingleBase._instance;
    }
    /** 初始化接口，子类可以重写实现 */
    public init(): void {
        util.Log('init');
    }

    /** 清理接口，子类可以重写实现 */
    public clear(): void {
        util.Log('clear');
    }
}

export class SingleFactory {
    test() {
        util.Log('');
    }
    /** 单例对象列表 */
    private static _instanceList = new Map<new () => SingleBase, SingleBase>();

    /**
     * 清理所有的单例对象
     */
    public static clearAll(): void {
        const keys = SingleFactory._instanceList.keys();
        const keyList = Array.from(keys);
        for (const k of keyList) {
            const target = SingleFactory._instanceList.get(k);
            if (target) {
                target.clear();
            }
            SingleFactory._instanceList.delete(k);
        }
    }
}
