import { EventManager } from '../../FrameWork/manager/EventManager';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { SocketId } from '../ServerProxy/msgID';
import { encodeC2S_EnterGame_Req, EServer, type S2C_EnterGame_Res } from '../ServerProxy/Protocol';
import { ClientEvent, type TcpServer } from '../Config/types';
import NetConfig from '../Config/NetConfig';
import { TipText } from '../Config/Constant';

export interface ConnectNetHost {
    sendRoute(route: string, buffer?: Uint8Array): void;
    connectBinarySocket(data: ConnectBinarySocketData): void;
    closeCurrentBinarySocket(): void;
    clearReconnectTimer(): void;
    scheduleReconnect(reason: string): void;
    startHeartbeat(): void;
}

export interface ConnectBinarySocketData {
    url: string;
    isReconnect?: boolean;
    shouldReconnect?: boolean;
}

export class ConnectNet {
    private loginServers: TcpServer[] = [];
    private currentServerIndex = 0;
    private serverProtoLoginSent = false;
    private serverProtoLoginCompleted = false;
    private serverSwitchPromptVisible = false;
    private hasEnteredGame = false;
    private loginToken = '';
    private useRootFailureActions = false;

    constructor(private readonly host: ConnectNetHost) {}

    public connectLoginSocketServers(servers: TcpServer[], token: string, useRootFailureActions = false): void {
        this.loginServers = (servers || []).slice().sort((a, b) => a['load'] - b['load']);
        this.loginToken = token;
        this.useRootFailureActions = useRootFailureActions;
        this.currentServerIndex = 0;
        this.hasEnteredGame = false;
        this.resetProtocolState();
        this.connectCurrentLoginSocketServer();
    }

    public onManualClose(): void {
        this.hasEnteredGame = false;
        this.useRootFailureActions = false;
        this.resetProtocolState();
    }

    public resetProtocolState(): void {
        this.serverProtoLoginSent = false;
        this.serverProtoLoginCompleted = false;
        this.serverSwitchPromptVisible = false;
    }

    public isProtocolReady(): boolean {
        return this.serverProtoLoginCompleted;
    }

    public onSocketOpen(): void {
        if (this.serverProtoLoginSent) {
            return;
        }
        this.serverProtoLoginSent = true;
        const namespaceBuffer = new Uint8Array(0);
        this.host.sendRoute(SocketId.C2S_Namespace_Connect, namespaceBuffer);
        const loginParam = { 'token': this.loginToken };
        const loginBuffer = encodeC2S_EnterGame_Req(loginParam);
        this.host.sendRoute(SocketId.C2S_EnterGame_Req, loginBuffer);
    }

    public onEnterGameRes(message: S2C_EnterGame_Res): void {
        if (message['result'] !== EServer.ServerSuccess) {
            if (!this.hasEnteredGame) {
                this.handleLoginConnectFailed();
            } else {
                this.host.closeCurrentBinarySocket();
                this.host.scheduleReconnect('enter game failed');
            }
            return;
        }

        this.serverProtoLoginCompleted = true;
        this.serverSwitchPromptVisible = false;
        this.host.startHeartbeat();
        this.hasEnteredGame = true;
        NetConfig.getInstance().setConfig(message['config']);
        EventManager.getInstance().emit(ClientEvent.BinSocketReady, message);
    }

    public onSocketErrorOrClose(): boolean {
        this.serverProtoLoginSent = false;
        this.serverProtoLoginCompleted = false;
        if (!this.hasEnteredGame) {
            this.handleLoginConnectFailed();
            return true;
        }
        return false;
    }

    public retryNextLoginSocketServer(): void {
        this.serverSwitchPromptVisible = false;
        if (this.loginServers.length <= 0) {
            this.emitLoginAgain();
            return;
        }

        this.currentServerIndex = (this.currentServerIndex + 1) % this.loginServers.length;
        this.connectCurrentLoginSocketServer();
    }

    private connectCurrentLoginSocketServer(): void {
        const server = this.loginServers[this.currentServerIndex];
        if (!server) {
            this.emitLoginAgain();
            return;
        }

        this.resetProtocolState();
        const socketUrl = `${server['url'].replace('http', 'ws')}/ws`;
        this.host.connectBinarySocket({
            url: socketUrl,
            isReconnect: false,
            shouldReconnect: false,
        });
    }

    private handleLoginConnectFailed(): void {
        if (this.serverSwitchPromptVisible) {
            return;
        }

        this.serverSwitchPromptVisible = true;
        this.host.clearReconnectTimer();
        this.host.closeCurrentBinarySocket();
        this.emitLoginFailurePrompt(UIEventName.UILogin_retrySocketServer);
    }

    private emitLoginAgain(): void {
        const retryEvent = this.useRootFailureActions ? UIEventName.UIRoot_retryLogin : UIEventName.UILogin_againLogin;
        this.emitLoginFailurePrompt(retryEvent);
    }

    private emitLoginFailurePrompt(retryEvent: string): void {
        if (this.useRootFailureActions) {
            EventManager.getInstance().emit(UIControllerName.UIController_UICommonActionTip, {
                title: '提示',
                text: TipText.networkReconnect,
                confirmText: '重试',
                confirmCallBack: retryEvent,
                cancelText: '返回斗地主',
                cancelCallBack: UIEventName.UIRoot_returnToHost,
            });
            return;
        }

        EventManager.getInstance().emit(UIControllerName.UIController_uiCommon, {
            cb: retryEvent,
            texts: [TipText.networkReconnect],
        });
    }
}
