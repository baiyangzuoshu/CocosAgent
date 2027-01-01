import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { EventManager } from '../../FrameWork/manager/EventManager';
import { BoardDailyRefreshHour, BoardDailyRefreshMinute, ServiceName } from '../Config/Constant';
import { UIEventName } from '../Config/UIEventName';
import type PlayerManager from '../Manager/PlayerManager';

export default class TimeService {
    private playerManager: PlayerManager | null = null;
    private dailyRefreshDay: number | null = null;
    private isStarted = false;
    private isDisposed = false;

    private readonly checkDailyRefresh = (): void => {
        const playerManager = this.playerManager;
        if (!playerManager || playerManager.getServerTime() <= 0) return;

        const currentDay = this.getDailyRefreshDayIndex(playerManager.getCurrentServerTime());
        if (this.dailyRefreshDay === null) {
            this.dailyRefreshDay = currentDay;
            return;
        }
        if (currentDay <= this.dailyRefreshDay) return;

        this.dailyRefreshDay = currentDay;
        EventManager.getInstance().emitSafely(UIEventName.Net_DailyRefresh);
    };

    public start(): void {
        if (this.isStarted || this.isDisposed) return;

        this.playerManager = ServiceLocator.get<PlayerManager>(ServiceName.Player);
        this.isStarted = true;

        const eventManager = EventManager.getInstance();
        eventManager.on(UIEventName.Net_ServerTimeChanged, this.checkDailyRefresh, this);
        cc.game.on(cc.game.EVENT_SHOW, this.checkDailyRefresh, this);

        const scheduler = cc.director.getScheduler();
        scheduler.enableForTarget(this);
        scheduler.schedule(this.checkDailyRefresh, this, 1, cc.macro.REPEAT_FOREVER, 0, false);
        this.checkDailyRefresh();
    }

    public dispose(): void {
        if (this.isDisposed) return;
        this.isDisposed = true;
        this.isStarted = false;

        const eventManager = EventManager.getInstance();
        eventManager.off(UIEventName.Net_ServerTimeChanged, this.checkDailyRefresh, this);
        cc.game.off(cc.game.EVENT_SHOW, this.checkDailyRefresh, this);
        cc.director.getScheduler().unscheduleAllForTarget(this);
        this.playerManager = null;
    }

    private getDailyRefreshDayIndex(timestamp: number): number {
        const date = new Date(timestamp * 1000);
        const minutesSinceMidnight = date.getHours() * 60 + date.getMinutes();
        const refreshMinutes = BoardDailyRefreshHour * 60 + BoardDailyRefreshMinute;
        if (minutesSinceMidnight < refreshMinutes) {
            date.setDate(date.getDate() - 1);
        }
        return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
    }
}
