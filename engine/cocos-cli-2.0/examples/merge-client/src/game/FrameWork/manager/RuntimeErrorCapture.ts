export interface RuntimeErrorCaptureHandlers {
    onWebError: (event: Event) => void;
    onWebRejection: (event: Event) => void;
    onWeChatError: (error: unknown) => void;
    onWeChatRejection: (event: { reason?: unknown }) => void;
}

interface WeChatErrorRuntime {
    onError?: (callback: (error: unknown) => void) => void;
    offError?: (callback: (error: unknown) => void) => void;
    onUnhandledRejection?: (callback: (event: { reason?: unknown }) => void) => void;
    offUnhandledRejection?: (callback: (event: { reason?: unknown }) => void) => void;
}

declare const wx: WeChatErrorRuntime;

/** Capture platform errors and let the caller choose how to process or report them. */
export default class RuntimeErrorCapture {
    private active = false;
    private weChatErrorRegistered = false;
    private weChatRejectionRegistered = false;

    constructor(private readonly handlers: RuntimeErrorCaptureHandlers) {}

    private readonly onWebError = (event: Event): void => {
        if (this.active) this.handlers.onWebError(event);
    };

    private readonly onWebRejection = (event: Event): void => {
        if (this.active) this.handlers.onWebRejection(event);
    };

    private readonly onWeChatError = (error: unknown): void => {
        if (this.active) this.handlers.onWeChatError(error);
    };

    private readonly onWeChatRejection = (event: { reason?: unknown }): void => {
        if (this.active) this.handlers.onWeChatRejection(event);
    };

    public start(): void {
        if (this.active) return;
        this.active = true;
        if (typeof wx !== 'undefined') {
            if (!this.weChatErrorRegistered && wx.onError) {
                wx.onError(this.onWeChatError);
                this.weChatErrorRegistered = true;
            }
            if (!this.weChatRejectionRegistered && wx.onUnhandledRejection) {
                wx.onUnhandledRejection(this.onWeChatRejection);
                this.weChatRejectionRegistered = true;
            }
        } else if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('error', this.onWebError, true);
            window.addEventListener('unhandledrejection', this.onWebRejection);
        }
    }

    public stop(): void {
        if (!this.active) return;
        this.active = false;
        if (typeof wx !== 'undefined') {
            if (this.weChatErrorRegistered && wx.offError) {
                wx.offError(this.onWeChatError);
                this.weChatErrorRegistered = false;
            }
            if (this.weChatRejectionRegistered && wx.offUnhandledRejection) {
                wx.offUnhandledRejection(this.onWeChatRejection);
                this.weChatRejectionRegistered = false;
            }
        } else if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
            window.removeEventListener('error', this.onWebError, true);
            window.removeEventListener('unhandledrejection', this.onWebRejection);
        }
    }
}
