export interface HeartbeatNetHost {
    isConnected(): boolean;
    isAppHidden(): boolean;
    sendPing(): void;
    scheduleReconnect(reason: string): void;
}

export class HeartbeatNet {
    private static readonly HeartbeatInterval = 10000;
    private static readonly HeartbeatPongTimeout = 30000;

    private heartbeatTimer = -1;
    private lastPongTime = 0;

    constructor(private readonly host: HeartbeatNetHost) {}

    public start(): void {
        this.lastPongTime = Date.now();
        if (this.heartbeatTimer >= 0) {
            return;
        }
        this.heartbeatTimer = setInterval(
            this.sendHeartbeat.bind(this),
            HeartbeatNet.HeartbeatInterval,
        ) as unknown as number;
    }

    public stop(): void {
        if (this.heartbeatTimer < 0) {
            return;
        }
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = -1;
    }

    public reset(): void {
        this.stop();
        this.lastPongTime = 0;
    }

    public onPong(): void {
        this.lastPongTime = Date.now();
    }

    private sendHeartbeat(): void {
        if (this.host.isAppHidden()) {
            return;
        }
        if (!this.host.isConnected()) {
            this.stop();
            this.host.scheduleReconnect('heartbeat socket disconnected');
            return;
        }
        if (this.lastPongTime > 0 && Date.now() - this.lastPongTime > HeartbeatNet.HeartbeatPongTimeout) {
            this.host.scheduleReconnect(`heartbeat pong timeout: ${Date.now() - this.lastPongTime}ms`);
            return;
        }
        this.host.sendPing();
    }
}
