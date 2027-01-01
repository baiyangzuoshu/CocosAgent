export default class LocalStorageManager {
    private static Instance: LocalStorageManager;

    public static getInstance(): LocalStorageManager {
        if (!LocalStorageManager.Instance) {
            LocalStorageManager.Instance = new LocalStorageManager();
        }
        return LocalStorageManager.Instance;
    }

    public getString(key: string, defaultValue: string = ''): string {
        const val = cc.sys.localStorage.getItem(key);
        return val !== null ? val : defaultValue;
    }

    public setString(key: string, value: string): void {
        cc.sys.localStorage.setItem(key, value);
    }

    public getBool(key: string, defaultValue: boolean = false): boolean {
        const val = cc.sys.localStorage.getItem(key);
        return val !== null ? val === '1' : defaultValue;
    }

    public setBool(key: string, value: boolean): void {
        cc.sys.localStorage.setItem(key, value ? '1' : '0');
    }

    public getNumber(key: string, defaultValue: number = 0): number {
        const val = cc.sys.localStorage.getItem(key);
        return val !== null ? Number(val) : defaultValue;
    }

    public setNumber(key: string, value: number): void {
        cc.sys.localStorage.setItem(key, String(value));
    }

    public remove(key: string): void {
        cc.sys.localStorage.removeItem(key);
    }
}
