import { BoardDailyRefreshHour, BoardDailyRefreshMinute, ServiceName } from '../../Scripts/Config/Constant';
import { UIEventName } from '../../Scripts/Config/UIEventName';
import { ServiceLocator } from '../ServiceLocator';
import MathUtil from '../Utils/mathUtil';
import UIPop from './UIPop';

interface ActivitySource {
    readonly season: number;
    readonly startTime: number;
    isOpen(now: number): boolean;
    getEndRemainSeconds(now: number): number;
}

export type ActivityEndReason = 'activity' | 'deadline';

interface ActivitySession {
    period: string | number;
    roleId: number;
    phase: 'waiting' | 'open' | 'ended';
    deadline: number;
    dailyPending: boolean;
}

interface ActivityPlayer {
    readonly role_id: number;
    getCurrentServerTime(): number;
}

export default abstract class UIActivity<T extends ActivitySource = ActivitySource> extends UIPop {
    protected model!: T;
    protected timeLabel?: cc.Label;
    protected resetLabel?: cc.Label;
    private activity?: ActivitySession;
    private settling = false;

    /** 返回当前注册的模型，不能返回页面缓存的旧实例。 */
    protected abstract getActivityModel(): T | undefined;

    protected getActivityPeriod(): string | number {
        return this.model.season;
    }

    protected getActivityDeadline(): number | undefined {
        return undefined;
    }

    protected formatActivityTime(seconds: number): string {
        return MathUtil.formatCountdown(seconds);
    }

    protected onActivityStart(): void {}
    protected onActivityResume(): void {}
    protected onActivityEnd(_reason: ActivityEndReason): void {}
    protected onDailyRefresh?(): void;

    public onLoad(): void {
        super.onLoad();
        this.addUIEventListener(UIEventName.Net_ServerTimeChanged, this.tick, this);
        if (this.onDailyRefresh) this.addUIEventListener(UIEventName.Net_DailyRefresh, this.dailyRefresh, this);
        cc.game.on(cc.game.EVENT_SHOW, this.tick, this);
    }

    protected onEnable(): void {
        // 首次启用时子类的 onLoad 已完成；恢复显示不能重新认领下一期。
        const activity = this.activity;
        if (!activity) {
            this.restartActivity();
            return;
        }
        const wasOpen = activity.phase === 'open';
        this.startTimer();
        if (wasOpen && this.activity === activity && activity.phase === 'open' && !this.isClosing) {
            this.onActivityResume();
        }
    }

    protected restartActivity(): void {
        if (this.isClosing || this.settling) return;
        const model = this.getActivityModel();
        if (!model) {
            this.closeSelf();
            return;
        }
        this.model = model;
        const period = this.getActivityPeriod();
        if (!period) {
            this.closeSelf();
            return;
        }
        const player = ServiceLocator.get<ActivityPlayer>(ServiceName.Player);
        this.activity = { period, roleId: player.role_id, phase: 'waiting', deadline: Infinity, dailyPending: false };
        this.startTimer();
    }

    protected isSettling(): boolean {
        return this.settling;
    }

    protected canOperate(): boolean {
        return !!this.activity && this.enabledInHierarchy && this.refreshActivity() && !this.settling;
    }

    /** 提交操作前或 onActivityEnd 内可以延后关页，必须在完成或失败时配对释放。 */
    protected beginSettlement(): boolean {
        if (this.settling || !this.activity) return false;
        const ready = this.activity.phase === 'ended' ? this.checkActivityOwner() : this.canOperate();
        if (!ready) return false;
        this.settling = true;
        return true;
    }

    protected finishSettlement(): boolean {
        if (!this.settling) return false;
        this.settling = false;
        if (this.activity?.phase !== 'ended') return this.refreshActivity();
        if (this.checkActivityOwner()) this.closeSelf();
        return false;
    }

    protected checkActivityOwner(): boolean {
        const activity = this.activity;
        if (!activity || this.isClosing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return false;
        const player = ServiceLocator.get<ActivityPlayer>(ServiceName.Player);
        if (player.role_id === activity.roleId && this.getActivityModel() === this.model) {
            const period = this.getActivityPeriod();
            // 到期总览可能已清空排期，但换玩家、换模型或换期必须中断旧展示。
            if (period === activity.period || (this.settling && !period && player.getCurrentServerTime() >= activity.deadline)) {
                return true;
            }
        }
        this.closeSelf();
        return false;
    }

    protected refreshActivity(): boolean {
        const activity = this.activity;
        if (!activity || !this.checkActivityOwner() || activity.phase === 'ended') return false;

        const now = ServiceLocator.get<ActivityPlayer>(ServiceName.Player).getCurrentServerTime();
        const remaining = this.model.getEndRemainSeconds(now);
        const left = Math.min(remaining, (this.getActivityDeadline() ?? Infinity) - now);
        const waiting = activity.phase === 'waiting' && now < this.model.startTime;
        this.refreshLabels(now, waiting ? this.model.startTime - now : left);
        if (waiting && left > 0) return false;
        const open = remaining > 0 && this.model.isOpen(now);
        if (!open || !(left > 0)) {
            activity.phase = 'ended';
            this.unschedule(this.tick);
            try {
                this.onActivityEnd(open ? 'deadline' : 'activity');
            } finally {
                if (!this.settling && this.activity === activity) this.closeSelf();
            }
            return false;
        }
        activity.deadline = now + left;
        if (activity.phase === 'waiting') {
            activity.phase = 'open';
            this.onActivityStart();
        }
        return this.activity === activity && !this.isClosing && activity.phase === 'open';
    }

    private refreshLabels(now: number, remaining: number): void {
        if (this.timeLabel) {
            this.timeLabel.string = this.formatActivityTime(Math.max(0, Math.ceil(remaining)));
        }
        if (!this.resetLabel) return;
        const next = new Date(now * 1000);
        next.setHours(BoardDailyRefreshHour, BoardDailyRefreshMinute, 0, 0);
        if (next.getTime() <= now * 1000) next.setDate(next.getDate() + 1);
        const seconds = Math.ceil(next.getTime() / 1000 - now);
        this.resetLabel.string = `刷新时间:${MathUtil.formatCountdown(seconds)}`;
    }

    private tick(): void {
        const activity = this.activity;
        if (!activity || !this.enabledInHierarchy || !this.refreshActivity()) return;
        if (activity.dailyPending) {
            activity.dailyPending = false;
            this.onDailyRefresh?.();
        }
    }

    private dailyRefresh(): void {
        if (!this.activity) return;
        this.activity.dailyPending = true;
        this.tick();
    }

    private startTimer(): void {
        this.unschedule(this.tick);
        if (!this.activity || !this.enabledInHierarchy || this.isClosing) return;
        if (this.activity.phase !== 'ended') this.schedule(this.tick, 1);
        this.tick();
    }

    protected onDisable(): void {
        this.unschedule(this.tick);
    }

    protected onDestroy(): void {
        this.unschedule(this.tick);
        cc.game.off(cc.game.EVENT_SHOW, this.tick, this);
        this.activity = undefined;
        super.onDestroy();
    }
}
