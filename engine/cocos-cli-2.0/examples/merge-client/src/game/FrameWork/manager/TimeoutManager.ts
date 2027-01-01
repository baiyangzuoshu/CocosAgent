import { UIComponent } from '../../FrameWork/ui/UIComponent';

export interface TimeoutManagerHost {
    getCurrentServerTime(): number;
    clearExpiredDeadline(deadline: number): void;
}

/**
 * 统一管理所有按 deadline 触发的倒计时任务。
 *
 * 现在采用“单个全局 tick”方案：
 * - 外部仍通过 `setDeadlineMap(deadline, callBackEventName)` 注册倒计时
 * - Manager 内部只保留一个 `schedule`
 * - 每秒遍历所有 deadline，计算剩余时间并派发对应事件
 */
export default class TimeoutManager extends UIComponent {
    private static Instance: TimeoutManager | null = null;

    public static getInstance(): TimeoutManager {
        if (!TimeoutManager.Instance) {
            TimeoutManager.Instance = new TimeoutManager();
        }
        return TimeoutManager.Instance;
    }

    /** deadline -> 回调事件名列表 */
    private deadlineMap: Map<number, string[]> = new Map();
    /** 单个全局 tick 的函数引用，便于 schedule / unschedule 成对使用 */
    private globalTick: (() => void) | null = null;
    /** 服务器时间差来源 */
    private host?: TimeoutManagerHost;

    onLoad() {
        TimeoutManager.Instance = this;
    }

    public setHost(host: TimeoutManagerHost): void {
        this.host = host;
    }

    /**
     * 注册一个倒计时。
     * @param deadline 秒级时间戳
     * @param callBack 每次 tick 时派发的事件名
     * @returns 当前剩余秒数
     */
    public setDeadlineMap(deadline: number, callBack?: string) {
        const safeDeadline = Number(deadline);
        if (isNaN(safeDeadline) || safeDeadline <= 0) {
            return -1;
        }

        const callbacks = this.deadlineMap.get(safeDeadline) || [];
        if (callBack && callbacks.indexOf(callBack) < 0) {
            callbacks.push(callBack);
        }
        if (callbacks.length <= 0) {
            return -1;
        }

        this.deadlineMap.set(safeDeadline, callbacks);
        this.ensureGlobalTick();

        return this.getRemainingTime(safeDeadline);
    }

    public setDeadlineCallbacks(deadline: number, callbacks: string[]) {
        const safeDeadline = Number(deadline);
        if (isNaN(safeDeadline) || safeDeadline <= 0) {
            return -1;
        }

        const nextCallbacks: string[] = [];
        (callbacks || []).forEach(callBack => {
            if (callBack && nextCallbacks.indexOf(callBack) < 0) {
                nextCallbacks.push(callBack);
            }
        });
        if (nextCallbacks.length <= 0) {
            this.deadlineMap.delete(safeDeadline);
            if (this.deadlineMap.size === 0) {
                this.stopGlobalTick();
            }
            return -1;
        }

        this.deadlineMap.set(safeDeadline, nextCallbacks);
        this.ensureGlobalTick();

        return this.getRemainingTime(safeDeadline);
    }

    /** 确保全局 tick 只启动一次 */
    private ensureGlobalTick(): void {
        if (this.deadlineMap.size === 0 || this.globalTick) {
            return;
        }
        this.tickDeadlines();
        this.globalTick = this.tickDeadlines.bind(this);
        this.schedule(this.globalTick, 1);
    }

    /** 没有任务后关闭全局 tick，避免空转 */
    private stopGlobalTick(): void {
        if (!this.globalTick) {
            return;
        }

        this.unschedule(this.globalTick);
        this.globalTick = null;
    }

    /** 单个全局 tick：每秒遍历所有 deadline，发出剩余时间并清理到期任务 */
    private tickDeadlines(): void {
        if (this.deadlineMap.size === 0) {
            this.stopGlobalTick();
            return;
        }

        const currentTime = this.getCurrentTime();
        const expiredDeadlines: number[] = [];

        this.deadlineMap.forEach((callbacks, deadline) => {
            if (isNaN(deadline) || !callbacks || callbacks.length <= 0) {
                expiredDeadlines.push(deadline);
                return;
            }

            const remaining = deadline - currentTime;
            const safeRemaining = remaining > 0 ? remaining : 0;

            callbacks.forEach(callBack => {
                this.emitUI(callBack, {
                    deadline,
                    remaining: safeRemaining,
                });
            });

            if (remaining <= 0) {
                expiredDeadlines.push(deadline);
            }
        });

        expiredDeadlines.forEach(deadline => {
            this.deadlineMap.delete(deadline);
            this.host?.clearExpiredDeadline(deadline);
        });

        if (this.deadlineMap.size === 0) {
            this.stopGlobalTick();
        }
    }

    /**
     * 清除指定 deadline 的倒计时
     * @param deadline 要清除的 deadline
     */
    public clearTimer(deadline: number): void {
        if (!this.deadlineMap.has(deadline)) {
            return;
        }
        this.deadlineMap.delete(deadline);

        if (this.deadlineMap.size === 0) {
            this.stopGlobalTick();
        }
    }

    /** 清除所有倒计时 */
    public clearAllTimers(): void {
        this.deadlineMap.clear();
        this.stopGlobalTick();
    }

    /**
     * 获取指定 deadline 的剩余时间
     * @param deadline 要查询的 deadline
     * @returns 剩余秒数；-1 表示该倒计时不存在
     */
    public getRemainingTime(deadline: number): number {
        if (!this.deadlineMap.has(deadline)) {
            return -1;
        }

        const currentTime = this.getCurrentTime();
        const remaining = deadline - currentTime;

        return remaining > 0 ? remaining : 0;
    }

    /**
     * 检查指定 deadline 是否存在
     * @param deadline 要检查的 deadline
     * @returns 是否存在
     */
    public hasTimer(deadline: number): boolean {
        return this.deadlineMap.has(deadline);
    }

    /**
     * 获取所有正在计时的 deadline
     * @returns deadline 数组
     */
    public getAllDeadlines(): number[] {
        return Array.from(this.deadlineMap.keys());
    }

    /** 重新计算并刷新所有倒计时 */
    public recalculateAllTimers(): void {
        if (this.deadlineMap.size === 0) {
            this.stopGlobalTick();
            return;
        }

        this.tickDeadlines();
        this.ensureGlobalTick();
    }

    private getCurrentTime(): number {
        return this.host?.getCurrentServerTime() ?? Date.now() / 1000;
    }

    protected onDestroy(): void {
        this.clearAllTimers();
        super.onDestroy();
    }
}
