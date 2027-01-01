import { EventManager } from '../../FrameWork/manager/EventManager';
import { UIEventName } from '../../Scripts/Config/UIEventName';

export interface RedPointChangeData {
    key: string;
    value: number;
}

export type RedPointValueProvider = () => number;

export default class RedPointManager {
    private readonly providerMap: Map<string, RedPointValueProvider> = new Map();
    private readonly valueMap: Map<string, number> = new Map();

    public reset(): void {
        this.providerMap.clear();
        this.valueMap.clear();
    }

    public registerProvider(key: string, provider: RedPointValueProvider): void {
        if (!key || !provider) {
            return;
        }

        this.providerMap.set(key, provider);
        this.invalidate(key);
    }

    public unregisterProvider(key: string): void {
        if (!key) {
            return;
        }

        const oldValue = this.valueMap.get(key) ?? 0;
        this.providerMap.delete(key);
        this.valueMap.delete(key);

        if (oldValue > 0) {
            this.emitChange(key, 0);
        }
    }

    public invalidate(key: string): void {
        if (!key) {
            return;
        }

        this.syncValue(key, true);
    }

    public getValue(key: string): number {
        if (!key) {
            return 0;
        }

        if (!this.valueMap.has(key)) {
            this.syncValue(key, false);
        }

        return this.valueMap.get(key) ?? 0;
    }

    public getRedPoint(key: string): number {
        return this.getValue(key);
    }

    public hasRedPoint(key: string): boolean {
        return this.getValue(key) > 0;
    }

    public invalidateAll(): void {
        this.providerMap.forEach((_value, key) => {
            this.syncValue(key, false);
        });
    }

    private syncValue(key: string, forceEmit: boolean): void {
        const provider = this.providerMap.get(key);
        const nextValue = provider ? Math.max(0, Math.floor(provider() || 0)) : 0;
        const oldValue = this.valueMap.get(key);

        this.valueMap.set(key, nextValue);

        if (forceEmit || oldValue !== nextValue) {
            this.emitChange(key, nextValue);
        }
    }

    private emitChange(key: string, value: number): void {
        const data: RedPointChangeData = { key, value };
        EventManager.getInstance().emit(UIEventName.RedPointChanged, data);
    }
}
