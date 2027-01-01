import { type PopupInstanceConfig, type PopupQueueConfig, UIPopConfig } from '../../Scripts/Config/UIName';
import { UIEventName } from '../../Scripts/Config/UIEventName';
import { EventManager } from './EventManager';

interface PopupQueueItem {
    key: string;
    pathName: string;
    repeto: boolean;
    priority: number;
    modulePriority?: number;
    groupKey?: string;
    groupPriority?: number;
    order: number;
    resolve: (view?: cc.Node) => void;
}

interface PopManagerHost {
    showPop(pathName: string, repeto: boolean): Promise<cc.Node | undefined>;
    destroyUIView(pathName: string): void;
    getUIView(pathName: string): cc.Node | undefined;
}

const defaultActivityGroupPriority = 999999;

export default class PopManager extends cc.Component {
    private popupQueue: PopupQueueItem[] = [];
    private currentPopup: PopupQueueItem | null = null;
    private preferredPopupGroupKey = '';
    private popupOrderSeed = 0;
    private popupBatchDepth = 0;
    private popSleepDepth = 0;
    private popupMaskVisible = false;
    private popupGroupPriorityResolver?: (config: PopupQueueConfig) => number | undefined;
    private host!: PopManagerHost;

    public initialize(host: PopManagerHost): void {
        this.host = host;
    }

    public setPopupGroupPriorityResolver(resolver?: (config: PopupQueueConfig) => number | undefined): void {
        this.popupGroupPriorityResolver = resolver;
    }

    public batchPopups(callback: () => void): void {
        this.popupBatchDepth++;
        try {
            callback();
        } finally {
            this.popupBatchDepth--;
        }

        if (this.popupBatchDepth <= 0 && !this.isPopSleeping()) {
            this.sortPopupQueue();
            void this.tryShowNextPopup();
        }
    }

    public clearPopupQueue(): void {
        this.currentPopup?.resolve(undefined);
        this.popupQueue.forEach(item => item.resolve(undefined));
        this.popupQueue.length = 0;
        this.currentPopup = null;
        this.preferredPopupGroupKey = '';
        this.popupOrderSeed = 0;
        this.popupBatchDepth = 0;
        this.popSleepDepth = 0;
        if (this.popupMaskVisible) {
            this.hidePopupMask();
        }
    }

    public hasPendingPopup(): boolean {
        return !!this.currentPopup || this.popupQueue.length > 0;
    }

    public getCurrentPopup(): cc.Node | undefined {
        if (!this.currentPopup) {
            return undefined;
        }

        return this.host.getUIView(this.currentPopup.pathName);
    }

    public startPopSleep(): void {
        this.popSleepDepth++;
        if (!this.currentPopup && this.popupMaskVisible) {
            this.hidePopupMask();
        }
    }

    public endPopSleep(): void {
        this.popSleepDepth = Math.max(0, this.popSleepDepth - 1);
        if (this.isPopSleeping()) {
            return;
        }

        this.sortPopupQueue();
        void this.tryShowNextPopup();
    }

    public showPopup(
        pathName: string,
        repeto = false,
        instanceConfig?: PopupInstanceConfig,
    ): Promise<cc.Node | undefined> {
        const baseConfig = UIPopConfig[pathName];
        const config: PopupQueueConfig = {
            ...baseConfig,
            ...instanceConfig,
        };
        const popupKey = baseConfig.allowMultiple ? `${pathName}_${this.popupOrderSeed}` : pathName;

        return new Promise<cc.Node | undefined>(resolve => {
            const isCurrentPopupDuplicate = this.currentPopup?.key === popupKey;
            const isQueuedPopupDuplicate = this.popupQueue.some(item => item.key === popupKey);
            if (isCurrentPopupDuplicate || isQueuedPopupDuplicate) {
                // 重复请求不改变正在加载或显示的弹窗，也不跳过已有队列项。
                resolve(undefined);
                return;
            }

            const hasPendingPopup = this.hasPendingPopup();
            this.popupQueue.push({
                key: popupKey,
                pathName,
                repeto,
                priority: config.itemPriority ?? 0,
                modulePriority: config.modulePriority,
                groupKey: config.groupKey,
                groupPriority: this.resolvePopupGroupPriority(config),
                order: this.popupOrderSeed++,
                resolve,
            });
            if (!hasPendingPopup && !this.isPopSleeping()) {
                this.showPopupMask();
            }
            this.sortPopupQueue();
            if (this.popupBatchDepth <= 0 && !this.isPopSleeping()) {
                void this.tryShowNextPopup();
            }
        });
    }

    public onUIViewDestroyed(pathName: string): void {
        const currentPopup = this.currentPopup;
        if (!currentPopup || currentPopup.pathName !== pathName) {
            return;
        }

        this.preferredPopupGroupKey = currentPopup.groupKey ?? '';
        this.currentPopup = null;
        // 当前弹窗关闭期间进入建筑模式时，popSleep 会暂缓后续弹窗；当前弹窗销毁后需释放遗留的主界面遮罩。
        if (this.isPopSleeping()) {
            this.hidePopupMask();
        }
        this.scheduleOnce(() => void this.tryShowNextPopup(), 0);
    }

    private sortPopupQueue(): void {
        this.popupQueue.sort((a, b) => {
            if (this.preferredPopupGroupKey) {
                const aPreferred = a.groupKey === this.preferredPopupGroupKey;
                const bPreferred = b.groupKey === this.preferredPopupGroupKey;
                if (aPreferred !== bPreferred) {
                    return aPreferred ? -1 : 1;
                }
            }

            const modulePriorityA = a.modulePriority ?? a.priority;
            const modulePriorityB = b.modulePriority ?? b.priority;
            if (modulePriorityA !== modulePriorityB) {
                return modulePriorityA - modulePriorityB;
            }

            const groupPriorityA = a.groupPriority ?? a.priority;
            const groupPriorityB = b.groupPriority ?? b.priority;
            if (groupPriorityA !== groupPriorityB) {
                return groupPriorityA - groupPriorityB;
            }

            const groupKeyA = a.groupKey ?? a.key;
            const groupKeyB = b.groupKey ?? b.key;
            if (groupKeyA !== groupKeyB) {
                return groupKeyA < groupKeyB ? -1 : 1;
            }

            return a.priority !== b.priority ? a.priority - b.priority : a.order - b.order;
        });
    }

    private async tryShowNextPopup(): Promise<void> {
        if (this.currentPopup) {
            return;
        }

        if (this.popupQueue.length === 0) {
            this.hidePopupMask();
            return;
        }

        if (this.isPopSleeping()) {
            return;
        }

        this.showPopupMask();

        if (
            this.preferredPopupGroupKey &&
            !this.popupQueue.some(item => item.groupKey === this.preferredPopupGroupKey)
        ) {
            this.preferredPopupGroupKey = '';
            this.sortPopupQueue();
        }

        while (this.popupQueue.length > 0) {
            const item = this.popupQueue.shift() as PopupQueueItem;
            this.currentPopup = item;
            let view: cc.Node | undefined;
            try {
                view = await this.host.showPop(item.pathName, item.repeto);
            } catch (error) {
                console.error('[PopManager] popup show failed:', item.key, error);
            }

            if (this.currentPopup !== item) {
                if (view && this.host.getUIView(item.pathName) === view) {
                    this.host.destroyUIView(item.pathName);
                }
                item.resolve(undefined);
                return;
            }

            item.resolve(view);
            if (view) {
                this.preferredPopupGroupKey = item.groupKey ?? '';
                this.sortPopupQueue();
                return;
            }

            this.currentPopup = null;
        }

        this.hidePopupMask();
    }

    private showPopupMask(): void {
        if (this.popupMaskVisible) {
            return;
        }

        this.popupMaskVisible = true;
        EventManager.getInstance().emit(UIEventName.UIMain_setMask, true);
    }

    private hidePopupMask(): void {
        if (!this.popupMaskVisible) {
            return;
        }

        this.popupMaskVisible = false;
        EventManager.getInstance().emit(UIEventName.UIMain_setMask, false);
    }

    private isPopSleeping(): boolean {
        return this.popSleepDepth > 0;
    }

    private resolvePopupGroupPriority(config: PopupQueueConfig): number | undefined {
        const groupPriority = this.popupGroupPriorityResolver?.(config) ?? config.groupPriority;
        if (groupPriority !== undefined) {
            return groupPriority;
        }
        return config.activityType !== undefined ? defaultActivityGroupPriority : undefined;
    }
}
