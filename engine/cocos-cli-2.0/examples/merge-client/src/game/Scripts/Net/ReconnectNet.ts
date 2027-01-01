import { EventManager } from '../../FrameWork/manager/EventManager';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { type ConnectBinarySocketData } from './ConnectNet';

export interface ReconnectNetHost {
    getBinUrl(): string;
    getShouldReconnect(): boolean;
    setShouldReconnect(value: boolean): void;
    isConnected(): boolean;
    closeCurrentBinarySocket(): void;
    connectBinarySocket(data: ConnectBinarySocketData): void;
    resetSocketProtocolState(): void;
    sendPing(): void;
}

/** 重连流程的唯一阶段；UI 只投影此状态，不自行计数。 */
export const enum SocketReconnectStage {
    Idle = 'idle',
    Automatic = 'automatic',
    Artwork = 'artwork',
    ArtworkRetry = 'artworkRetry',
    Confirm = 'confirm',
    ConfirmRetry = 'confirmRetry',
    Recovered = 'recovered',
}

export class ReconnectNet {
    private static readonly ReconnectMaxTimes = 5;
    private static readonly ArtworkFailureMaxRounds = 3;
    private static readonly ManualRetryMaxTimes = 3;
    private static readonly ReconnectDelay = 3000;
    private static readonly RecoverPingTimeout = 5000;
    private static readonly ManualRetryMinDisplayMs = 800;

    private reconnectTimer = -1;
    private reconnectTimes = 0;
    private artworkFailedRounds = 0;
    private manualRetryTimes = 0;
    private stage = SocketReconnectStage.Idle;
    private recoverPingTimer = -1;
    private recoverPongPending = false;
    private manualRetryStartedAt = 0;
    private manualFeedbackTimer = -1;

    constructor(private readonly host: ReconnectNetHost) {}

    public onFreshConnect(): void {
        this.reset();
    }

    public onHeartbeatStarted(): void {
        const remaining =
            this.stage === SocketReconnectStage.ArtworkRetry || this.stage === SocketReconnectStage.ConfirmRetry
                ? ReconnectNet.ManualRetryMinDisplayMs - (Date.now() - this.manualRetryStartedAt)
                : 0;
        // 网络立即恢复；成功后的剩余时间仅用于保留 A，不再属于重连等待。
        this.clearState();
        if (remaining <= 0) {
            this.setStage(SocketReconnectStage.Idle);
            return;
        }
        this.manualFeedbackTimer = setTimeout(() => {
            this.manualFeedbackTimer = -1;
            this.setStage(SocketReconnectStage.Idle);
        }, remaining) as unknown as number;
        this.setStage(SocketReconnectStage.Recovered);
    }

    public onSocketErrorOrClose(): void {
        if (this.recoverPongPending) {
            this.showReconnectPrompt('foreground socket disconnected');
        } else {
            this.clearRecoverState();
        }
    }

    public onAppShow(): void {
        // 首次登录、退出及已显示的 B/C 不开启新的恢复流程。
        if (!this.host.getBinUrl() || !this.host.getShouldReconnect()) return;
        if (this.isWaiting() || !this.host.isConnected()) {
            // 中断后台尚未完成的重连；保留失败轮数，等待玩家确认。
            this.showReconnectPrompt('app shown socket unavailable');
        }
    }

    public onPong(): void {
        if (!this.recoverPongPending) {
            return;
        }

        this.recoverPongPending = false;
        if (this.recoverPingTimer >= 0) {
            clearTimeout(this.recoverPingTimer);
            this.recoverPingTimer = -1;
        }
    }

    public clearReconnectTimer(): void {
        if (this.reconnectTimer < 0) {
            return;
        }
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = -1;
    }

    public clearRecoverState(): void {
        if (this.recoverPingTimer >= 0) {
            clearTimeout(this.recoverPingTimer);
            this.recoverPingTimer = -1;
        }
        this.recoverPongPending = false;
    }

    public reset(): void {
        this.clearState();
        this.setStage(SocketReconnectStage.Idle);
    }

    private clearState(): void {
        this.reconnectTimes = 0;
        this.artworkFailedRounds = 0;
        this.manualRetryTimes = 0;
        this.clearRecoverState();
        this.clearReconnectTimer();
        this.clearManualFeedbackTimer();
        this.manualRetryStartedAt = 0;
    }

    public isWaiting(): boolean {
        return (
            this.stage === SocketReconnectStage.Automatic ||
            this.stage === SocketReconnectStage.ArtworkRetry ||
            this.stage === SocketReconnectStage.ConfirmRetry
        );
    }

    public getStage(): SocketReconnectStage {
        return this.stage;
    }

    public reconnectBinarySocket(reason: string): boolean {
        const binUrl = this.host.getBinUrl();
        if (
            !binUrl ||
            !this.host.getShouldReconnect() ||
            (this.stage !== SocketReconnectStage.Idle && this.stage !== SocketReconnectStage.Recovered) ||
            this.host.isConnected() ||
            this.reconnectTimer >= 0
        ) {
            return false;
        }

        this.scheduleReconnect(reason);
        return true;
    }

    public recoverBinarySocketOrPrompt(reason: string): boolean {
        if (this.host.isConnected() || this.isWaiting() || this.reconnectTimer >= 0) {
            return true;
        }

        if (!this.reconnectBinarySocket(reason)) {
            if (this.host.getBinUrl() && this.stage === SocketReconnectStage.Idle) {
                this.showReconnectPrompt(`recovery unavailable: ${reason}`);
            }
            return false;
        }

        return true;
    }

    public verifyCurrentSocket(reason: string): void {
        if (
            (this.stage !== SocketReconnectStage.Idle && this.stage !== SocketReconnectStage.Recovered) ||
            !this.host.isConnected()
        ) {
            return;
        }
        this.clearRecoverState();
        this.pingSocketOrPrompt(reason);
    }

    public scheduleReconnect(reason: string): void {
        if (this.recoverPongPending) {
            this.showReconnectPrompt(`foreground validation failed: ${reason}`);
            return;
        }
        if (this.stage === SocketReconnectStage.Recovered) {
            // 成功展示期间再次断线，交给新一轮自动重连，旧计时器不得关闭新的 A。
            this.clearManualFeedbackTimer();
        }
        const binUrl = this.host.getBinUrl();
        const manualRetry =
            this.stage === SocketReconnectStage.ArtworkRetry || this.stage === SocketReconnectStage.ConfirmRetry;
        if (
            this.stage === SocketReconnectStage.Artwork ||
            this.stage === SocketReconnectStage.Confirm ||
            this.manualFeedbackTimer >= 0 ||
            this.reconnectTimer >= 0
        ) {
            return;
        }
        if (!this.host.getShouldReconnect() || !binUrl) {
            return;
        }
        if (manualRetry && this.manualRetryTimes >= ReconnectNet.ManualRetryMaxTimes) {
            // 一次点击的三次尝试全部失败，才记为一轮失败并返回 B/C。
            if (this.stage === SocketReconnectStage.ArtworkRetry) this.artworkFailedRounds++;
            this.showManualRetryFailure(reason);
            return;
        }
        if (!manualRetry && this.reconnectTimes >= ReconnectNet.ReconnectMaxTimes) {
            this.showReconnectPrompt(`reconnect limit: ${reason}`);
            return;
        }

        this.clearRecoverState();
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = -1;
            const currentUrl = this.host.getBinUrl();
            if (!this.host.getShouldReconnect() || !currentUrl || this.host.isConnected()) {
                return;
            }
            if (manualRetry) this.manualRetryTimes++;
            else this.reconnectTimes++;
            this.host.resetSocketProtocolState();
            this.host.connectBinarySocket({ url: currentUrl, isReconnect: true });
        }, ReconnectNet.ReconnectDelay) as unknown as number;
        if (!manualRetry) this.setStage(SocketReconnectStage.Automatic);
        this.host.resetSocketProtocolState();
        this.host.closeCurrentBinarySocket();
    }

    public onReconnectContinue(): void {
        const binUrl = this.host.getBinUrl();
        if (
            !binUrl ||
            this.host.isConnected() ||
            (this.stage !== SocketReconnectStage.Artwork && this.stage !== SocketReconnectStage.Confirm)
        ) {
            return;
        }

        const nextStage =
            this.stage === SocketReconnectStage.Artwork
                ? SocketReconnectStage.ArtworkRetry
                : SocketReconnectStage.ConfirmRetry;
        this.host.setShouldReconnect(true);
        this.host.resetSocketProtocolState();
        this.clearRecoverState();
        this.manualRetryStartedAt = Date.now();
        this.manualRetryTimes = 1;
        this.setStage(nextStage);
        this.host.connectBinarySocket({ url: binUrl, isReconnect: true });
    }

    public showReconnectPrompt(_reason: string): void {
        if (this.stage === SocketReconnectStage.Artwork || this.stage === SocketReconnectStage.Confirm) {
            return;
        }

        this.clearRecoverState();
        this.clearManualFeedbackTimer();
        this.manualRetryStartedAt = 0;
        this.manualRetryTimes = 0;
        const nextStage =
            this.stage === SocketReconnectStage.ConfirmRetry ||
            this.artworkFailedRounds >= ReconnectNet.ArtworkFailureMaxRounds
                ? SocketReconnectStage.Confirm
                : SocketReconnectStage.Artwork;
        this.host.setShouldReconnect(false);
        this.clearReconnectTimer();
        this.host.resetSocketProtocolState();
        this.setStage(nextStage);
        this.host.closeCurrentBinarySocket();
    }

    private showManualRetryFailure(reason: string): void {
        const remaining = ReconnectNet.ManualRetryMinDisplayMs - (Date.now() - this.manualRetryStartedAt);
        if (remaining <= 0) {
            this.showReconnectPrompt(reason);
            return;
        }
        // 已收到真实失败；只补足 A 的展示时间，不延迟清理失败连接。
        this.manualFeedbackTimer = setTimeout(() => {
            this.manualFeedbackTimer = -1;
            this.showReconnectPrompt(reason);
        }, remaining) as unknown as number;
        this.host.setShouldReconnect(false);
        this.clearRecoverState();
        this.clearReconnectTimer();
        this.host.resetSocketProtocolState();
        this.host.closeCurrentBinarySocket();
    }

    private clearManualFeedbackTimer(): void {
        if (this.manualFeedbackTimer >= 0) clearTimeout(this.manualFeedbackTimer);
        this.manualFeedbackTimer = -1;
    }

    public onPromptOpenFailed(): void {
        if (this.stage === SocketReconnectStage.Artwork) {
            // 龙门阵资源不可用时升级到已有确认弹窗，保留手动重试入口。
            this.setStage(SocketReconnectStage.Confirm);
            return;
        }
        if (this.stage !== SocketReconnectStage.Confirm) {
            return;
        }
        console.error('[ReconnectNet] reconnect UI unavailable');
        EventManager.getInstance().emit(UIControllerName.UIController_uiCommon, {
            cb: UIEventName.NetReconnect_Continue,
            texts: ['网络错误，请重新连接'],
        });
    }

    private pingSocketOrPrompt(reason: string): void {
        if (!this.host.isConnected()) {
            this.showReconnectPrompt(`foreground ping unavailable: ${reason}`);
            return;
        }

        this.recoverPongPending = true;
        this.recoverPingTimer = setTimeout(() => {
            this.recoverPingTimer = -1;
            if (!this.recoverPongPending) {
                return;
            }
            this.showReconnectPrompt(`foreground ping timeout: ${reason}`);
        }, ReconnectNet.RecoverPingTimeout) as unknown as number;
        this.host.sendPing();
    }

    private setStage(stage: SocketReconnectStage): void {
        if (this.stage === stage) {
            return;
        }
        this.stage = stage;
        EventManager.getInstance().emit(UIEventName.NetReconnect_StateChanged);
    }
}
