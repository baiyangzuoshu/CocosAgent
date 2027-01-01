import HttpManager from '../FrameWork/manager/HttpManager';
import RuntimeErrorCapture from '../FrameWork/manager/RuntimeErrorCapture';
import { EventManager } from '../FrameWork/manager/EventManager';
import { HttpNet } from '../FrameWork/Net/HttpNet';
import NetSequence from '../FrameWork/Net/NetSequence';
import { __HLDDZ_APP__, __HLDDZ_MINA__ } from '../sdk/hlddz-sdk';
import { GameVersion, HttpRequestBlockedMessage } from './Config/Constant';
import { NetRequestCode } from './ServerProxy/NetRequestCode';
import LegacyApiAdapter from './DataModel/Api/LegacyApiAdapter';
import { NetManager } from './Net/NetManager';
import { ClientEvent } from './Config/types';

type ClientReportEventType =
    | 'javascript_error'
    | 'UIRoot_error'
    | 'UIRoot_errorCloud'
    | 'UIRoot_errCloud'
    | 'UIRoot20'
    | 'unhandled_rejection'
    | 'frame_stutter'
    | 'frame_stall'
    | 'card_collect_open_config_missing'
    | 'activity_get_level_mismatch'
    | 'board_operation_error'
    | 'sdk-error'
    | 'previous_session_unclosed';

type ReportValue = string | number | boolean;
type ReportDetails = Record<string, ReportValue>;
type ReportDevice = { 'brand': string; 'model': string; 'source': string };

interface WeChatDeviceRuntime {
    getDeviceInfo?: () => unknown;
    getSystemInfoSync?: () => unknown;
}

interface BrowserDeviceHints {
    getHighEntropyValues?: (hints: string[]) => Promise<unknown>;
}

export interface BoardErrorContext {
    scene: 'UIGame' | 'UIGameMist';
    operation?: string;
    stage?: 'request' | 'send' | 'encode' | 'response' | 'decode' | 'state_update' | 'recovery';
    errorType?: 'server_error' | 'timeout' | 'network_error' | 'encode_error' | 'decode_error' | 'state_update_error';
    itemId?: number;
    gitemid?: number;
    sourceGuid?: number;
    targetGuid?: number;
    targetGitemid?: number;
    orderGuid?: number;
    operationId?: number;
    cause?: unknown;
}

interface QueuedReportEvent {
    eventId: string;
    sessionId: string;
    eventType: ClientReportEventType;
    occurredAt: number;
    details: ReportDetails;
    gameVersion?: string;
    fingerprint?: string;
    device?: ReportDevice;
}

interface SessionMarker {
    sessionId: string;
    foreground: boolean;
    updatedAt: number;
}

interface ClientStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

declare const wx: WeChatDeviceRuntime;

/**
 * Web / WeChat Mini Game runtime diagnostics. Process crashes cannot be
 * reported at the moment they happen; a foreground session marker only lets
 * the next launch report that the previous session did not close cleanly.
 */
export default class ErrorMessage {
    private constructor() {}

    private static readonly QueueStorageKey = 'merge_client_report_queue_v1';
    private static readonly SessionStorageKey = 'merge_client_report_session_v1';
    private static readonly MaxQueuedEvents = 50;
    private static readonly MaxReportContentBytes = 16384;
    private static readonly FrameTelemetryEnabled = false;
    private static readonly MaxCapturedTextLength = 1800;
    private static readonly TextCopyChunkSize = 256;
    private static readonly MaxRequestTimeoutMs = 5000;
    private static readonly FlushCheckIntervalMs = 5000;
    private static readonly MinUploadIntervalMs = 1000;
    private static readonly RetryBackoffMs = 30000;
    private static readonly FingerprintVersion = 'v1';
    private static readonly FrameSampleWindowMs = 5000;
    private static readonly SlowFrameIntervalMs = 50;
    private static readonly SlowFramesPerWindowThreshold = 5;
    private static readonly StallIntervalMs = 1000;
    private static readonly LowFrameRateRatio = 0.8;
    private static readonly RequiredLowFrameRateWindows = 2;
    private static readonly StutterReportCooldownMs = 30000;
    private static readonly DuplicateEventWindowMs = 3000;
    private static readonly SessionMarkerRefreshMs = 10000;
    private static readonly SessionMarkerMaxAgeMs = 24 * 60 * 60 * 1000;
    private static readonly Sha256RoundConstants: number[] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
        0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
        0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
        0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
        0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
        0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
        0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
        0xc67178f2,
    ];
    private static readonly httpNet = new HttpNet();
    private static errorCapture?: RuntimeErrorCapture;

    private static initialized = false;
    private static foreground = true;
    private static sessionId = '';
    private static eventSequence = 0;
    private static queue: QueuedReportEvent[] = [];
    private static device: ReportDevice = { 'brand': '', 'model': '', 'source': '' };
    private static readonly reportedBoardErrors = new WeakSet<object>();
    private static uploadInProgress = false;
    private static flushTimer: number | null = null;
    private static nextFlushTimer: number | null = null;
    private static lastUploadAttemptAt = 0;
    private static retryAfterAt = 0;
    private static lastMarkerSavedAt = 0;
    private static lastDrawAt = 0;
    private static sampleStartedAt = 0;
    private static sampleFrameCount = 0;
    private static slowFrameCount = 0;
    private static maxFrameInterval = 0;
    private static lowFrameRateWindows = 0;
    private static lastStutterReportAt = 0;
    private static lastStallReportAt = 0;
    private static lastEventSignature = '';
    private static lastEventAt = 0;
    private static onBrowserPageHide(): void {
        ErrorMessage.onHide();
    }

    private static onBrowserPageShow(): void {
        ErrorMessage.onShow();
    }

    private static onWindowError(event: Event): void {
        const details = ErrorMessage.getErrorDetails(ErrorMessage.readField(event, 'error'));
        const message = ErrorMessage.readField(event, 'message');
        const source = ErrorMessage.readField(event, 'filename');
        const line = ErrorMessage.readField(event, 'lineno');
        const column = ErrorMessage.readField(event, 'colno');

        if (typeof message !== 'string' || message.length === 0) return;
        details['message'] = ErrorMessage.boundedText(message, 500);
        if (typeof source === 'string' && source.length > 0) {
            details['source'] = ErrorMessage.shortSource(source);
        }
        if (typeof line === 'number' && isFinite(line) && line > 0) details['line'] = line;
        if (typeof column === 'number' && isFinite(column) && column > 0) details['column'] = column;
        ErrorMessage.notifyRuntimeError();
        ErrorMessage.recordEvent('javascript_error', details, true);
    }

    private static onUnhandledRejection(event: Event): void {
        const reason = ErrorMessage.readField(event, 'reason');
        const details = ErrorMessage.getErrorDetails(reason);
        if (!details['message']) details['message'] = 'Unhandled Promise rejection';
        ErrorMessage.notifyRuntimeError(reason);
        ErrorMessage.recordEvent('unhandled_rejection', details, true);
    }

    private static onMiniGameError(error: unknown): void {
        ErrorMessage.notifyRuntimeError();
        ErrorMessage.recordEvent('javascript_error', ErrorMessage.getErrorDetails(error), true);
    }

    private static onMiniGameUnhandledRejection(event: { reason?: unknown }): void {
        const details = ErrorMessage.getErrorDetails(event.reason);
        if (!details['message']) details['message'] = 'Unhandled Promise rejection';
        ErrorMessage.notifyRuntimeError(event.reason);
        ErrorMessage.recordEvent('unhandled_rejection', details, true);
    }

    public static initialize(): void {
        if (ErrorMessage.initialized) return;

        ErrorMessage.initialized = true;
        ErrorMessage.sessionId = ErrorMessage.createSessionId();
        try {
            ErrorMessage.initializeDevice();
        } catch {
            // Device detection must not prevent error capture from starting.
        }
        ErrorMessage.queue = ErrorMessage.loadQueue();
        ErrorMessage.foreground = ErrorMessage.isBrowserVisible();
        ErrorMessage.reportUnclosedPreviousSession();
        ErrorMessage.saveSessionMarker();

        ErrorMessage.discardDisabledQueueEvents();
        if (ErrorMessage.FrameTelemetryEnabled) {
            cc.director.on(cc.Director.EVENT_AFTER_DRAW, ErrorMessage.onAfterDraw, ErrorMessage);
        }
        cc.game.on(cc.game.EVENT_HIDE, ErrorMessage.onHide, ErrorMessage);
        cc.game.on(cc.game.EVENT_SHOW, ErrorMessage.onShow, ErrorMessage);
        if (!ErrorMessage.errorCapture) {
            ErrorMessage.errorCapture = new RuntimeErrorCapture({
                onWebError: ErrorMessage.onWindowError,
                onWebRejection: ErrorMessage.onUnhandledRejection,
                onWeChatError: ErrorMessage.onMiniGameError,
                onWeChatRejection: ErrorMessage.onMiniGameUnhandledRejection,
            });
        }
        ErrorMessage.errorCapture.start();
        ErrorMessage.listenForBrowserLifecycle();

        ErrorMessage.flushTimer = setInterval(() => {
            ErrorMessage.refreshSessionMarker();
            if (ErrorMessage.foreground) void ErrorMessage.flush();
        }, ErrorMessage.FlushCheckIntervalMs) as unknown as number;

        if (ErrorMessage.queue.length > 0) void ErrorMessage.flush();
    }

    public static dispose(): void {
        if (!ErrorMessage.initialized) return;

        cc.director.off(cc.Director.EVENT_AFTER_DRAW, ErrorMessage.onAfterDraw, ErrorMessage);
        cc.game.off(cc.game.EVENT_HIDE, ErrorMessage.onHide, ErrorMessage);
        cc.game.off(cc.game.EVENT_SHOW, ErrorMessage.onShow, ErrorMessage);
        ErrorMessage.errorCapture?.stop();
        ErrorMessage.removeBrowserLifecycleListeners();
        if (ErrorMessage.flushTimer !== null) {
            clearInterval(ErrorMessage.flushTimer);
            ErrorMessage.flushTimer = null;
        }
        if (ErrorMessage.nextFlushTimer !== null) {
            clearTimeout(ErrorMessage.nextFlushTimer);
            ErrorMessage.nextFlushTimer = null;
        }

        ErrorMessage.foreground = false;
        ErrorMessage.saveSessionMarker();
        void ErrorMessage.flush();
        ErrorMessage.initialized = false;
        ErrorMessage.resetFrameSample();
    }

    public static reportCardCollectOpenConfigMissing(details: ReportDetails): void {
        ErrorMessage.recordEvent('card_collect_open_config_missing', details, true);
    }

    public static reportActivityGetLevelMismatch(details: ReportDetails): void {
        ErrorMessage.recordEvent('activity_get_level_mismatch', details, true);
    }

    public static reportRewardedVideoAdResult(data: number, source: string): void {
        try {
            if (!Number.isFinite(data) || data > 0) return;
            // 当前小游戏和 App 走 HLDDZSDKManager，只有 inspectErr 会直接回调 0。
            if (data === 0 && !__HLDDZ_MINA__ && !__HLDDZ_APP__) return;
            ErrorMessage.recordEvent(
                'sdk-error',
                {
                    'api': 'HLDDZ_showRewardedVideoAd',
                    'source': source,
                    'sdk_platform': __HLDDZ_MINA__ ? 'mini' : __HLDDZ_APP__ ? 'app' : 'web',
                    'data': data,
                },
                true,
            );
        } catch {
            // SDK 诊断失败不能中断广告回调、音乐恢复或提示。
        }
    }

    public static reportMainEntryError(error: unknown, stage: string, context?: ReportDetails): void {
        try {
            const details = ErrorMessage.getErrorDetails(error);
            details['stage'] = ErrorMessage.boundedText(stage, 100);
            if (context) {
                Object.keys(context).forEach(key => {
                    const value = context[key];
                    details[key] = typeof value === 'string' ? ErrorMessage.boundedText(value, 1800) : value;
                });
            }
            if (!details['message']) details['message'] = 'Main entry loading failed';
            ErrorMessage.recordEvent('UIRoot_errCloud', details, true);
        } catch {
            // Error reporting must not interrupt startup recovery.
        }
    }

    public static reportRoot20(details: ReportDetails): void {
        try {
            ErrorMessage.recordEvent('UIRoot20', details, true);
        } catch {
            // Diagnostics must not interrupt startup.
        }
    }

    public static reportBoardError(error: unknown, context: BoardErrorContext): void {
        try {
            if (ErrorMessage.readField(error, 'msg') === HttpRequestBlockedMessage) return;
            const errorObject = typeof error === 'object' && error !== null ? error : undefined;
            if (errorObject && ErrorMessage.reportedBoardErrors.has(errorObject)) return;

            const socketContext = errorObject ? LegacyApiAdapter.getErrorReportContext(errorObject) : undefined;
            const msgId = ErrorMessage.readField(error, 'msgId');
            const code = ErrorMessage.readField(error, 'code');
            const msg = ErrorMessage.readField(error, 'msg') ?? ErrorMessage.readField(error, 'message');
            const causeMessage = ErrorMessage.readField(context.cause, 'message');
            const api = typeof msgId === 'string' ? ErrorMessage.boundedText(msgId, 200) : '';
            let message = 'Unknown board error';
            if (typeof causeMessage === 'string') message = causeMessage;
            else if (typeof msg === 'string') message = msg;
            else if (typeof error === 'string') message = error;
            const hasCode = typeof code === 'number' && Number.isFinite(code);
            const isTimeout =
                message === 'msg.net_timeout' ||
                message === 'msg.net_socket_timeout' ||
                message === 'msg.net_wait_common_push_timeout';
            let errorType: string = context.errorType || socketContext?.errorType || '';
            if (!errorType) {
                if (hasCode) errorType = 'server_error';
                else if (isTimeout) errorType = 'timeout';
                else if (message === 'msg.net_parse_error') errorType = 'decode_error';
                else errorType = 'request_error';
            }
            let transport = 'unknown';
            if (socketContext) transport = 'socket';
            else if (ErrorMessage.readField(error, 'isHttpError') === true) transport = 'http';
            const details: ReportDetails = {
                'scene': context.scene,
                'operation': context.operation || api.split('/').pop() || 'unknown',
                'stage': context.stage || socketContext?.stage || (hasCode ? 'response' : 'request'),
                'error_type': errorType,
                'error_msg': ErrorMessage.boundedText(message, 500),
                'transport': transport,
            };
            if (api) details['api'] = api;
            if (hasCode) details['error_code'] = code;
            if (socketContext?.requestId) details['business_request_id'] = socketContext.requestId;
            const ids: [string, number | undefined][] = [
                ['item_id', context.itemId],
                ['gitemid', context.gitemid],
                ['source_guid', context.sourceGuid],
                ['target_guid', context.targetGuid],
                ['target_gitemid', context.targetGitemid],
                ['order_guid', context.orderGuid],
                ['operation_id', context.operationId],
            ];
            for (const [key, value] of ids) {
                if (typeof value === 'number' && Number.isFinite(value)) details[key] = value;
            }
            ErrorMessage.recordEvent('board_operation_error', details, true);
            if (errorObject) ErrorMessage.reportedBoardErrors.add(errorObject);
        } catch {
            // 单次异常诊断失败不能影响业务回滚、重试和 Loading 收口。
        }
    }

    private static onHide(): void {
        if (!ErrorMessage.initialized || !ErrorMessage.foreground) return;
        if (ErrorMessage.nextFlushTimer !== null) {
            clearTimeout(ErrorMessage.nextFlushTimer);
            ErrorMessage.nextFlushTimer = null;
        }
        ErrorMessage.foreground = false;
        ErrorMessage.resetFrameSample();
        ErrorMessage.saveSessionMarker();
        void ErrorMessage.flush();
    }

    private static onShow(): void {
        if (!ErrorMessage.initialized) return;
        ErrorMessage.foreground = true;
        ErrorMessage.resetFrameSample();
        ErrorMessage.saveSessionMarker();
        void ErrorMessage.flush();
    }

    private static listenForBrowserLifecycle(): void {
        if (typeof wx !== 'undefined') return;
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
        window.addEventListener('pagehide', ErrorMessage.onBrowserPageHide);
        window.addEventListener('pageshow', ErrorMessage.onBrowserPageShow);
    }

    private static removeBrowserLifecycleListeners(): void {
        if (typeof window === 'undefined' || typeof window.removeEventListener !== 'function') return;
        window.removeEventListener('pagehide', ErrorMessage.onBrowserPageHide);
        window.removeEventListener('pageshow', ErrorMessage.onBrowserPageShow);
    }

    private static onAfterDraw(): void {
        if (!ErrorMessage.FrameTelemetryEnabled || !ErrorMessage.initialized || !ErrorMessage.foreground) return;

        const now = Date.now();
        if (ErrorMessage.lastDrawAt > 0) {
            const frameInterval = now - ErrorMessage.lastDrawAt;
            if (frameInterval >= ErrorMessage.StallIntervalMs) {
                if (now - ErrorMessage.lastStallReportAt >= 10000) {
                    ErrorMessage.lastStallReportAt = now;
                    ErrorMessage.recordEvent(
                        'frame_stall',
                        {
                            'stall_interval_ms': Math.round(frameInterval),
                            'threshold_ms': ErrorMessage.StallIntervalMs,
                        },
                        true,
                    );
                }
                ErrorMessage.resetFrameSample(now);
                return;
            }

            ErrorMessage.maxFrameInterval = Math.max(ErrorMessage.maxFrameInterval, frameInterval);
            if (frameInterval > ErrorMessage.SlowFrameIntervalMs) ErrorMessage.slowFrameCount++;
        }

        if (ErrorMessage.sampleStartedAt === 0) ErrorMessage.resetFrameSample(now);
        ErrorMessage.lastDrawAt = now;
        ErrorMessage.sampleFrameCount++;

        const elapsed = now - ErrorMessage.sampleStartedAt;
        if (elapsed < ErrorMessage.FrameSampleWindowMs) return;

        const targetFrameRate = cc.game.getFrameRate();
        const measuredFrameRate = elapsed > 0 ? (ErrorMessage.sampleFrameCount * 1000) / elapsed : 0;
        if (
            isFinite(targetFrameRate) &&
            targetFrameRate > 0 &&
            measuredFrameRate < targetFrameRate * ErrorMessage.LowFrameRateRatio
        ) {
            ErrorMessage.lowFrameRateWindows++;
        } else {
            ErrorMessage.lowFrameRateWindows = 0;
        }

        const shouldReport =
            ErrorMessage.slowFrameCount >= ErrorMessage.SlowFramesPerWindowThreshold ||
            ErrorMessage.lowFrameRateWindows >= ErrorMessage.RequiredLowFrameRateWindows;
        if (shouldReport && now - ErrorMessage.lastStutterReportAt >= ErrorMessage.StutterReportCooldownMs) {
            ErrorMessage.lastStutterReportAt = now;
            ErrorMessage.recordEvent(
                'frame_stutter',
                {
                    'measured_fps': Number(measuredFrameRate.toFixed(1)),
                    'target_fps': targetFrameRate,
                    'slow_frame_count': ErrorMessage.slowFrameCount,
                    'max_frame_interval_ms': Math.round(ErrorMessage.maxFrameInterval),
                    'sample_duration_ms': elapsed,
                },
                false,
            );
        }

        ErrorMessage.resetFrameSample(now, false, false);
    }

    private static notifyRuntimeError(reason?: unknown): void {
        try {
            // Rejected API responses retain their existing interface-error recovery path.
            if (
                typeof ErrorMessage.readField(reason, 'msgId') === 'string' ||
                typeof ErrorMessage.readField(reason, 'code') === 'number' ||
                ErrorMessage.readField(reason, 'isHttpError') === true
            )
                return;
            EventManager.getInstance().emit(ClientEvent.RuntimeError);
        } catch {
            // Recovery must not prevent the original exception from being reported.
        }
    }

    private static recordEvent(eventType: ClientReportEventType, details: ReportDetails, uploadNow: boolean): void {
        if (!ErrorMessage.isEventEnabled(eventType, details)) return;

        const now = Date.now();
        const signature = `${eventType}:${JSON.stringify(details)}`;
        if (
            signature === ErrorMessage.lastEventSignature &&
            now - ErrorMessage.lastEventAt < ErrorMessage.DuplicateEventWindowMs
        ) {
            const lastEvent = ErrorMessage.queue[ErrorMessage.queue.length - 1];
            if (lastEvent && lastEvent.eventType === eventType) {
                const repeatCount = lastEvent.details['repeat_count'];
                lastEvent.details['repeat_count'] = typeof repeatCount === 'number' ? repeatCount + 1 : 2;
                ErrorMessage.saveQueue();
            }
            return;
        }

        ErrorMessage.lastEventSignature = signature;
        ErrorMessage.lastEventAt = now;
        ErrorMessage.eventSequence++;
        const reportEvent: QueuedReportEvent = {
            eventId: `${ErrorMessage.sessionId}-${ErrorMessage.eventSequence}`,
            sessionId: ErrorMessage.sessionId,
            eventType,
            occurredAt: now,
            details,
            gameVersion: GameVersion,
            fingerprint: ErrorMessage.createFingerprint(eventType, details),
            device: { ...ErrorMessage.device },
        };

        ErrorMessage.queue.push(reportEvent);
        if (ErrorMessage.queue.length > ErrorMessage.MaxQueuedEvents) {
            ErrorMessage.queue.splice(0, ErrorMessage.queue.length - ErrorMessage.MaxQueuedEvents);
        }
        ErrorMessage.saveQueue();
        if (uploadNow) void ErrorMessage.flush();
    }

    private static createFingerprint(
        eventType: ClientReportEventType,
        details: ReportDetails,
        gameVersion: string | null = GameVersion,
    ): string {
        const signatureParts: string[] = [ErrorMessage.FingerprintVersion, ErrorMessage.getPlatform(), eventType];
        if (gameVersion !== null) signatureParts.push(gameVersion);
        switch (eventType) {
            case 'UIRoot_error':
            case 'UIRoot_errorCloud':
            case 'UIRoot_errCloud':
            case 'javascript_error':
            case 'unhandled_rejection': {
                if (
                    eventType === 'UIRoot_errCloud' &&
                    (details['stage'] === 'main_entry_stalled' || details['stage'] === 'main_request_stalled')
                ) {
                    signatureParts.push(
                        ErrorMessage.normalizeFingerprintValue(details['stage']),
                        ErrorMessage.normalizeFingerprintValue(details['entry_stage']),
                        ErrorMessage.normalizeFingerprintValue(details['substage']),
                    );
                    break;
                }
                if (
                    eventType === 'UIRoot_error' ||
                    eventType === 'UIRoot_errorCloud' ||
                    eventType === 'UIRoot_errCloud'
                ) {
                    signatureParts.push(ErrorMessage.normalizeFingerprintValue(details['stage']));
                    if (details['stage'] === 'mini_cloud_warmup' && details['cloud_phase']) {
                        signatureParts.push(
                            ErrorMessage.normalizeFingerprintValue(details['cloud_phase']),
                            ErrorMessage.normalizeFingerprintValue(details['map_phase']),
                        );
                    }
                }
                signatureParts.push(
                    ErrorMessage.normalizeFingerprintText(ErrorMessage.normalizeFingerprintValue(details['name'])),
                    ErrorMessage.normalizeFingerprintText(ErrorMessage.normalizeFingerprintValue(details['message'])),
                );
                const stack = ErrorMessage.normalizeFingerprintStack(details['stack']);
                if (stack) {
                    signatureParts.push(stack);
                } else {
                    signatureParts.push(
                        ErrorMessage.normalizeFingerprintText(
                            ErrorMessage.normalizeFingerprintValue(details['source']),
                        ),
                        ErrorMessage.normalizeFingerprintValue(details['line']),
                    );
                }
                break;
            }
            case 'UIRoot20':
                signatureParts.push(ErrorMessage.normalizeFingerprintValue(details['stage']));
                signatureParts.push(ErrorMessage.normalizeFingerprintValue(details['substage']));
                break;
            case 'frame_stutter':
                signatureParts.push(ErrorMessage.normalizeFingerprintValue(details['target_fps']));
                break;
            case 'frame_stall':
                signatureParts.push(ErrorMessage.normalizeFingerprintValue(details['threshold_ms']));
                break;
            case 'card_collect_open_config_missing':
                signatureParts.push(
                    ErrorMessage.normalizeFingerprintValue(details['card_package_id']),
                    ErrorMessage.normalizeFingerprintValue(details['card_package_id_type']),
                    ErrorMessage.normalizeFingerprintValue(details['card_package_missing']),
                    ErrorMessage.normalizeFingerprintValue(details['config_state']),
                    ErrorMessage.normalizeFingerprintList(details['missing_card_ids']),
                );
                break;
            case 'activity_get_level_mismatch':
                signatureParts.push(ErrorMessage.normalizeFingerprintList(details['mismatched_activities']));
                break;
            case 'previous_session_unclosed':
                signatureParts.push(ErrorMessage.normalizeFingerprintValue(details['inference']));
                break;
            default: {
                const ignoredKeys = [
                    'event_id',
                    'session_id',
                    'occurred_at',
                    'checked_at_ms',
                    'received_at_ms',
                    'server_time_seconds',
                    'response',
                    'previous_session_id',
                    'repeat_count',
                ];
                const detailKeys = Object.keys(details).sort();
                for (let i = 0; i < detailKeys.length; i++) {
                    const key = detailKeys[i];
                    if (ignoredKeys.indexOf(key) >= 0) continue;
                    signatureParts.push(key, ErrorMessage.normalizeFingerprintValue(details[key]));
                }
                break;
            }
        }
        return `${ErrorMessage.FingerprintVersion}:${ErrorMessage.sha256(JSON.stringify(signatureParts))}`;
    }

    private static normalizeFingerprintText(value: string): string {
        return value
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '{uuid}')
            .replace(/\b[0-9a-f]{16,}\b/gi, '{hex}')
            .replace(/\b\d{10,}\b/g, '{number}')
            .slice(0, 1200);
    }

    private static normalizeFingerprintValue(value: unknown): string {
        if (typeof value === 'string') return value.replace(/\s+/g, ' ').trim().slice(0, 1200);
        if (typeof value === 'number' && isFinite(value)) return String(value);
        if (typeof value === 'boolean') return String(value);
        return '';
    }

    private static normalizeFingerprintStack(value: unknown): string {
        if (typeof value !== 'string' || value.length === 0) return '';
        const stackLines = value.split(/\r?\n/);
        if (stackLines.length > 0 && !/^\s*at\s+|@/.test(stackLines[0])) stackLines.shift();
        const lines = stackLines.slice(0, 6);
        const normalizedLines: string[] = [];
        for (let i = 0; i < lines.length; i++) {
            let line = lines[i].trim();
            if (!line) continue;
            line = line
                .replace(/https?:\/\/[^/\s)]+/gi, '')
                .replace(/[?#][^\s)]*/g, '')
                .replace(/:\d+(?::\d+)?(?=[)\s]|$)/g, '');
            line = ErrorMessage.normalizeFingerprintText(line);
            if (line) normalizedLines.push(line);
        }
        return normalizedLines.join('\n').slice(0, 2400);
    }

    private static normalizeFingerprintList(value: unknown): string {
        if (typeof value !== 'string' || value.length === 0) return '';
        try {
            const parsed: unknown = JSON.parse(value);
            if (!Array.isArray(parsed)) return ErrorMessage.normalizeFingerprintValue(value);
            const normalizedItems = parsed.map((item: unknown): string => {
                if (typeof item !== 'object' || item === null) {
                    return ErrorMessage.normalizeFingerprintValue(item);
                }
                return JSON.stringify([
                    ErrorMessage.normalizeFingerprintValue(ErrorMessage.readField(item, 'id')),
                    ErrorMessage.normalizeFingerprintValue(ErrorMessage.readField(item, 'required_level')),
                ]);
            });
            return normalizedItems.sort().join('|').slice(0, 2400);
        } catch {
            return ErrorMessage.normalizeFingerprintValue(value);
        }
    }

    private static sha256(value: string): string {
        const bytes = ErrorMessage.toUtf8Bytes(value);
        const bitLengthHigh = Math.floor(bytes.length / 0x20000000);
        const bitLengthLow = (bytes.length * 8) >>> 0;
        bytes.push(0x80);
        while (bytes.length % 64 !== 56) bytes.push(0);
        bytes.push(
            (bitLengthHigh >>> 24) & 0xff,
            (bitLengthHigh >>> 16) & 0xff,
            (bitLengthHigh >>> 8) & 0xff,
            bitLengthHigh & 0xff,
            (bitLengthLow >>> 24) & 0xff,
            (bitLengthLow >>> 16) & 0xff,
            (bitLengthLow >>> 8) & 0xff,
            bitLengthLow & 0xff,
        );

        const hash = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
        const words: number[] = new Array(64);
        for (let offset = 0; offset < bytes.length; offset += 64) {
            for (let i = 0; i < 16; i++) {
                const wordOffset = offset + i * 4;
                words[i] =
                    (bytes[wordOffset] << 24) |
                    (bytes[wordOffset + 1] << 16) |
                    (bytes[wordOffset + 2] << 8) |
                    bytes[wordOffset + 3];
            }
            for (let i = 16; i < 64; i++) {
                const previous15 = words[i - 15];
                const previous2 = words[i - 2];
                const sigma0 =
                    ErrorMessage.rotateRight(previous15, 7) ^
                    ErrorMessage.rotateRight(previous15, 18) ^
                    (previous15 >>> 3);
                const sigma1 =
                    ErrorMessage.rotateRight(previous2, 17) ^
                    ErrorMessage.rotateRight(previous2, 19) ^
                    (previous2 >>> 10);
                words[i] = (words[i - 16] + sigma0 + words[i - 7] + sigma1) | 0;
            }

            let a = hash[0];
            let b = hash[1];
            let c = hash[2];
            let d = hash[3];
            let e = hash[4];
            let f = hash[5];
            let g = hash[6];
            let h = hash[7];
            for (let i = 0; i < 64; i++) {
                const sum1 =
                    ErrorMessage.rotateRight(e, 6) ^ ErrorMessage.rotateRight(e, 11) ^ ErrorMessage.rotateRight(e, 25);
                const choice = (e & f) ^ (~e & g);
                const temp1 = (h + sum1 + choice + ErrorMessage.Sha256RoundConstants[i] + words[i]) | 0;
                const sum0 =
                    ErrorMessage.rotateRight(a, 2) ^ ErrorMessage.rotateRight(a, 13) ^ ErrorMessage.rotateRight(a, 22);
                const majority = (a & b) ^ (a & c) ^ (b & c);
                const temp2 = (sum0 + majority) | 0;
                h = g;
                g = f;
                f = e;
                e = (d + temp1) | 0;
                d = c;
                c = b;
                b = a;
                a = (temp1 + temp2) | 0;
            }
            hash[0] = (hash[0] + a) | 0;
            hash[1] = (hash[1] + b) | 0;
            hash[2] = (hash[2] + c) | 0;
            hash[3] = (hash[3] + d) | 0;
            hash[4] = (hash[4] + e) | 0;
            hash[5] = (hash[5] + f) | 0;
            hash[6] = (hash[6] + g) | 0;
            hash[7] = (hash[7] + h) | 0;
        }

        let digest = '';
        for (let i = 0; i < hash.length; i++) {
            digest += `00000000${(hash[i] >>> 0).toString(16)}`.slice(-8);
        }
        return digest;
    }

    private static toUtf8Bytes(value: string): number[] {
        const bytes: number[] = [];
        for (let i = 0; i < value.length; i++) {
            let codePoint = value.charCodeAt(i);
            if (codePoint >= 0xd800 && codePoint <= 0xdbff) {
                const next = i + 1 < value.length ? value.charCodeAt(i + 1) : 0;
                if (next >= 0xdc00 && next <= 0xdfff) {
                    codePoint = ((codePoint - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
                    i++;
                } else {
                    codePoint = 0xfffd;
                }
            } else if (codePoint >= 0xdc00 && codePoint <= 0xdfff) {
                codePoint = 0xfffd;
            }

            if (codePoint <= 0x7f) {
                bytes.push(codePoint);
            } else if (codePoint <= 0x7ff) {
                bytes.push(0xc0 | (codePoint >>> 6), 0x80 | (codePoint & 0x3f));
            } else if (codePoint <= 0xffff) {
                bytes.push(0xe0 | (codePoint >>> 12), 0x80 | ((codePoint >>> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
            } else {
                bytes.push(
                    0xf0 | (codePoint >>> 18),
                    0x80 | ((codePoint >>> 12) & 0x3f),
                    0x80 | ((codePoint >>> 6) & 0x3f),
                    0x80 | (codePoint & 0x3f),
                );
            }
        }
        return bytes;
    }

    private static rotateRight(value: number, amount: number): number {
        return (value >>> amount) | (value << (32 - amount));
    }

    private static isEventEnabled(eventType: ClientReportEventType, details?: ReportDetails): boolean {
        if (eventType === 'board_operation_error' && details?.['error_type'] === 'timeout') return false;
        return ErrorMessage.FrameTelemetryEnabled || (eventType !== 'frame_stutter' && eventType !== 'frame_stall');
    }

    private static discardDisabledQueueEvents(): void {
        const enabledEvents = ErrorMessage.queue.filter(event =>
            ErrorMessage.isEventEnabled(event.eventType, event.details),
        );
        if (enabledEvents.length === ErrorMessage.queue.length) return;

        ErrorMessage.queue = enabledEvents;
        ErrorMessage.saveQueue();
    }

    private static async flush(): Promise<void> {
        ErrorMessage.discardDisabledQueueEvents();
        if (
            ErrorMessage.uploadInProgress ||
            ErrorMessage.queue.length === 0 ||
            !HttpManager.token ||
            !HttpManager.address ||
            NetManager.getInstance().isHttpRequestBlocked()
        )
            return;

        const now = Date.now();
        if (now < ErrorMessage.retryAfterAt) return;
        if (now - ErrorMessage.lastUploadAttemptAt < ErrorMessage.MinUploadIntervalMs) return;

        const batch = ErrorMessage.queue.slice(0, 1);
        let content = ErrorMessage.serializeContent(batch);
        if (ErrorMessage.utf8ByteLength(content) > ErrorMessage.MaxReportContentBytes) {
            ErrorMessage.truncateEventDetails(batch[0]);
            ErrorMessage.saveQueue();
            content = ErrorMessage.serializeContent(batch);
        }
        if (ErrorMessage.utf8ByteLength(content) > ErrorMessage.MaxReportContentBytes) {
            batch[0].details = {};
            ErrorMessage.saveQueue();
            content = ErrorMessage.serializeContent(batch);
        }
        if (ErrorMessage.utf8ByteLength(content) > ErrorMessage.MaxReportContentBytes) return;

        const requestId = NetSequence.next().toString();
        const fingerprint =
            batch[0].fingerprint ||
            ErrorMessage.createFingerprint(batch[0].eventType, batch[0].details, batch[0].gameVersion ?? null);
        const param = { 'key': fingerprint, 'content': content };
        const requestBody = { 'token': HttpManager.token, 'request_id': requestId, 'param': param };

        ErrorMessage.uploadInProgress = true;
        ErrorMessage.lastUploadAttemptAt = now;
        let uploaded = false;
        try {
            const result = await ErrorMessage.httpNet.post(
                HttpManager.getURL(NetRequestCode.ClientReport),
                requestBody,
                {
                    timeout: ErrorMessage.MaxRequestTimeoutMs,
                    watchdogMs: ErrorMessage.MaxRequestTimeoutMs,
                },
            );
            if (result.ok && ErrorMessage.isSuccessfulResponse(result.data)) {
                const submittedEventIds = new Set(batch.map(event => event.eventId));
                ErrorMessage.queue = ErrorMessage.queue.filter(event => !submittedEventIds.has(event.eventId));
                ErrorMessage.saveQueue();
                uploaded = true;
            }
        } catch {
            // Telemetry failures must not interrupt gameplay or show a network tip.
        } finally {
            ErrorMessage.uploadInProgress = false;
        }

        if (!uploaded) {
            ErrorMessage.retryAfterAt = Date.now() + ErrorMessage.RetryBackoffMs;
            return;
        }
        ErrorMessage.retryAfterAt = 0;
        ErrorMessage.scheduleNextFlush();
    }

    private static scheduleNextFlush(): void {
        if (
            !ErrorMessage.initialized ||
            !ErrorMessage.foreground ||
            ErrorMessage.queue.length === 0 ||
            ErrorMessage.nextFlushTimer !== null
        )
            return;

        const delay = Math.max(0, ErrorMessage.MinUploadIntervalMs - (Date.now() - ErrorMessage.lastUploadAttemptAt));
        ErrorMessage.nextFlushTimer = setTimeout(() => {
            ErrorMessage.nextFlushTimer = null;
            void ErrorMessage.flush();
        }, delay) as unknown as number;
    }

    private static serializeContent(events: QueuedReportEvent[]): string {
        return JSON.stringify({
            'session_id': ErrorMessage.sessionId,
            'platform': ErrorMessage.getPlatform(),
            'game_version': events[0]?.gameVersion ?? '',
            'engine_version': cc.ENGINE_VERSION,
            'device': events[0]?.device,
            'events': events.map(event => ({
                'event_id': event.eventId,
                'fingerprint':
                    event.fingerprint ||
                    ErrorMessage.createFingerprint(event.eventType, event.details, event.gameVersion ?? null),
                'session_id': event.sessionId,
                'type': event.eventType,
                'occurred_at': event.occurredAt,
                'details': event.details,
            })),
        });
    }

    private static truncateEventDetails(event: QueuedReportEvent): void {
        const details: ReportDetails = {};
        const priorityKeys = [
            'stage',
            'entry_stage',
            'substage',
            'map_phase',
            'socket_status',
            'entry_target',
            'build_info_status',
            'map_pending_resources',
            'tile_pending_resources',
        ];
        const keys = Object.keys(event.details)
            .sort((left, right) => {
                const leftIndex = priorityKeys.indexOf(left);
                const rightIndex = priorityKeys.indexOf(right);
                return (
                    (leftIndex < 0 ? priorityKeys.length : leftIndex) -
                    (rightIndex < 0 ? priorityKeys.length : rightIndex)
                );
            })
            .slice(0, 40);
        for (let i = 0; i < keys.length; i++) {
            const originalKey = keys[i];
            const value = event.details[originalKey];
            const maxLength =
                originalKey === 'map_pending_resources' || originalKey === 'tile_pending_resources' ? 1024 : 256;
            details[originalKey.slice(0, 64)] = typeof value === 'string' ? value.slice(0, maxLength) : value;
        }
        event.details = details;
    }

    private static utf8ByteLength(value: string): number {
        let byteLength = 0;
        for (let i = 0; i < value.length; i++) {
            const code = value.charCodeAt(i);
            if (code <= 0x7f) {
                byteLength++;
            } else if (code <= 0x7ff) {
                byteLength += 2;
            } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < value.length) {
                const nextCode = value.charCodeAt(i + 1);
                if (nextCode >= 0xdc00 && nextCode <= 0xdfff) {
                    byteLength += 4;
                    i++;
                } else {
                    byteLength += 3;
                }
            } else {
                byteLength += 3;
            }
        }
        return byteLength;
    }

    private static isSuccessfulResponse(responseText: string): boolean {
        try {
            const response: unknown = JSON.parse(responseText);
            if (typeof response !== 'object' || response === null) return false;
            return (response as { [key: string]: unknown })['code'] === 200;
        } catch {
            return false;
        }
    }

    private static getPlatform(): string {
        if (typeof wx !== 'undefined') return 'wechat_minigame';
        if (typeof window !== 'undefined') return 'web';
        return 'unknown';
    }

    private static initializeDevice(): void {
        ErrorMessage.device = { 'brand': '', 'model': '', 'source': '' };
        if (typeof wx !== 'undefined') {
            let info: unknown;
            try {
                if (typeof wx['getDeviceInfo'] === 'function') info = wx['getDeviceInfo']();
            } catch {
                // Fall back to the older API when the host cannot provide device info.
            }
            if (!ErrorMessage.readField(info, 'model')) {
                try {
                    if (typeof wx['getSystemInfoSync'] === 'function') info = wx['getSystemInfoSync']();
                } catch {
                    // Device details are optional and must not affect reporting.
                }
            }
            const brand = ErrorMessage.readField(info, 'brand');
            const model = ErrorMessage.readField(info, 'model');
            ErrorMessage.device = {
                'brand': typeof brand === 'string' ? ErrorMessage.boundedText(brand, 100) : '',
                'model': typeof model === 'string' ? ErrorMessage.boundedText(model, 100) : '',
                'source': 'wechat',
            };
            return;
        }
        if (typeof navigator === 'undefined') return;
        try {
            ErrorMessage.initializeBrowserDevice();
        } catch {
            // Browser device information is optional.
        }
    }

    private static initializeBrowserDevice(): void {
        const ua = typeof navigator.userAgent === 'string' ? navigator.userAgent : '';
        const android = /Android[^;)]*;\s*([^;)]+)/i.exec(ua);
        const androidModel = android?.[1]?.replace(/\s+Build\/.*/i, '').trim();
        if (androidModel && androidModel !== 'K') {
            ErrorMessage.device = {
                'brand': '',
                'model': ErrorMessage.boundedText(androidModel, 100),
                'source': 'user_agent',
            };
        } else if (/\b(iPhone|iPad|iPod)\b/i.test(ua)) {
            const family = /\b(iPhone|iPad|iPod)\b/i.exec(ua);
            ErrorMessage.device = { 'brand': 'Apple', 'model': family ? family[1] : '', 'source': 'user_agent_family' };
        }
        const hints = ErrorMessage.readField(navigator, 'userAgentData') as BrowserDeviceHints | undefined;
        if (!hints || typeof hints['getHighEntropyValues'] !== 'function') return;
        const sessionId = ErrorMessage.sessionId;
        try {
            void hints['getHighEntropyValues'](['model'])
                .then(info => {
                    if (ErrorMessage.sessionId !== sessionId) return;
                    const model = ErrorMessage.readField(info, 'model');
                    if (typeof model === 'string' && model.trim()) {
                        ErrorMessage.device = {
                            'brand': '',
                            'model': ErrorMessage.boundedText(model.trim(), 100),
                            'source': 'user_agent_data',
                        };
                    }
                })
                .catch(() => {});
        } catch {
            // Unsupported or denied browser hints leave the synchronous result in place.
        }
    }

    private static normalizeDevice(value: unknown): ReportDevice | undefined {
        if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
        const brand = ErrorMessage.readField(value, 'brand');
        const model = ErrorMessage.readField(value, 'model');
        const source = ErrorMessage.readField(value, 'source');
        return {
            'brand': typeof brand === 'string' ? ErrorMessage.boundedText(brand, 100) : '',
            'model': typeof model === 'string' ? ErrorMessage.boundedText(model, 100) : '',
            'source': typeof source === 'string' ? ErrorMessage.boundedText(source, 100) : '',
        };
    }

    private static getErrorDetails(error: unknown): ReportDetails {
        const details: ReportDetails = {};
        const name = ErrorMessage.readField(error, 'name');
        const message = ErrorMessage.readField(error, 'message');
        const stack = ErrorMessage.readField(error, 'stack');
        const messageText =
            typeof message === 'string' && message.length > 0 ? message : ErrorMessage.valueToText(error);
        if (messageText) details['message'] = ErrorMessage.boundedText(messageText, 500);
        if (typeof name === 'string' && name.length > 0) details['name'] = ErrorMessage.boundedText(name, 100);
        if (typeof stack === 'string' && stack.length > 0) {
            const boundedStack = ErrorMessage.boundedText(stack, ErrorMessage.MaxCapturedTextLength)
                .split(/\r?\n/)
                .slice(0, 12)
                .join('\n');
            details['stack'] = boundedStack;
        }
        return details;
    }

    private static readField(value: unknown, key: string): unknown {
        if (typeof value !== 'object' || value === null) return undefined;
        return (value as { [key: string]: unknown })[key];
    }

    private static valueToText(value: unknown): string {
        if (typeof value === 'string') return value;
        if (typeof value === 'number' || typeof value === 'boolean') return String(value);
        if (value === null || value === undefined) return 'Unknown error';
        return `${typeof value} rejection`;
    }

    private static boundedText(value: string, maxLength: number): string {
        const requestedLength = isFinite(maxLength) ? Math.floor(maxLength) : ErrorMessage.MaxCapturedTextLength;
        const safeLength = Math.max(0, Math.min(requestedLength, ErrorMessage.MaxCapturedTextLength));
        const boundedInput = ErrorMessage.copyTextPrefix(value, safeLength);
        return boundedInput.replace(/https?:\/\/[^\s)'"<>]+/gi, url => url.split(/[?#]/, 1)[0]);
    }

    private static copyTextPrefix(value: string, maxLength: number): string {
        const length = Math.min(value.length, maxLength);
        const chunks: string[] = [];
        for (let offset = 0; offset < length; offset += ErrorMessage.TextCopyChunkSize) {
            const chunkLength = Math.min(ErrorMessage.TextCopyChunkSize, length - offset);
            const characterCodes: number[] = [];
            for (let i = 0; i < chunkLength; i++) {
                characterCodes.push(value.charCodeAt(offset + i));
            }
            chunks.push(String.fromCharCode(...characterCodes));
        }
        return chunks.join('');
    }

    private static shortSource(source: string): string {
        const safeSource = ErrorMessage.boundedText(source, 500).split(/[?#]/, 1)[0];
        const parts = safeSource.split('/');
        return parts
            .slice(Math.max(0, parts.length - 2))
            .join('/')
            .slice(0, 240);
    }

    private static createSessionId(): string {
        const randomPart = Math.floor(Math.random() * 0x1000000).toString(36);
        return `${Date.now().toString(36)}-${randomPart}`;
    }

    private static isBrowserVisible(): boolean {
        return typeof document === 'undefined' || document.visibilityState !== 'hidden';
    }

    private static reportUnclosedPreviousSession(): void {
        const previous = ErrorMessage.loadSessionMarker();
        if (!previous || !previous.foreground || ErrorMessage.sessionId === previous.sessionId) return;
        if (Date.now() - previous.updatedAt > ErrorMessage.SessionMarkerMaxAgeMs) return;

        ErrorMessage.recordEvent(
            'previous_session_unclosed',
            {
                'previous_session_id': previous.sessionId,
                'inference': 'previous_foreground_session_did_not_close_cleanly',
            },
            false,
        );
    }

    private static refreshSessionMarker(): void {
        if (
            ErrorMessage.foreground &&
            Date.now() - ErrorMessage.lastMarkerSavedAt >= ErrorMessage.SessionMarkerRefreshMs
        ) {
            ErrorMessage.saveSessionMarker();
        }
    }

    private static saveSessionMarker(): void {
        const storage = ErrorMessage.getStorage();
        if (!storage) return;
        const marker: SessionMarker = {
            sessionId: ErrorMessage.sessionId,
            foreground: ErrorMessage.foreground,
            updatedAt: Date.now(),
        };
        try {
            storage.setItem(ErrorMessage.SessionStorageKey, JSON.stringify(marker));
            ErrorMessage.lastMarkerSavedAt = marker.updatedAt;
        } catch {
            // Storage can be unavailable in private browsing or a constrained host.
        }
    }

    private static loadSessionMarker(): SessionMarker | null {
        const storage = ErrorMessage.getStorage();
        if (!storage) return null;
        try {
            const raw = storage.getItem(ErrorMessage.SessionStorageKey);
            if (!raw) return null;
            const value: unknown = JSON.parse(raw);
            if (typeof value !== 'object' || value === null) return null;
            const marker = value as { [key: string]: unknown };
            if (
                typeof marker['sessionId'] !== 'string' ||
                typeof marker['foreground'] !== 'boolean' ||
                typeof marker['updatedAt'] !== 'number'
            ) {
                return null;
            }
            return {
                sessionId: marker['sessionId'],
                foreground: marker['foreground'],
                updatedAt: marker['updatedAt'],
            };
        } catch {
            return null;
        }
    }

    private static loadQueue(): QueuedReportEvent[] {
        const storage = ErrorMessage.getStorage();
        if (!storage) return [];
        try {
            const raw = storage.getItem(ErrorMessage.QueueStorageKey);
            if (!raw) return [];
            const value: unknown = JSON.parse(raw);
            if (!Array.isArray(value)) return [];
            return value
                .filter((event: unknown): event is QueuedReportEvent => ErrorMessage.isQueuedEvent(event))
                .filter(event => ErrorMessage.isEventEnabled(event.eventType, event.details))
                .slice(-ErrorMessage.MaxQueuedEvents)
                .map(event => ({
                    ...event,
                    fingerprint:
                        event.fingerprint ||
                        ErrorMessage.createFingerprint(event.eventType, event.details, event.gameVersion ?? null),
                    device: ErrorMessage.normalizeDevice(event.device),
                }));
        } catch {
            return [];
        }
    }

    private static isQueuedEvent(value: unknown): value is QueuedReportEvent {
        if (typeof value !== 'object' || value === null) return false;
        const event = value as { [key: string]: unknown };
        const details = event['details'];
        const fingerprint = event['fingerprint'];
        const gameVersion = event['gameVersion'];
        return (
            typeof event['eventId'] === 'string' &&
            event['eventId'].length <= 128 &&
            typeof event['sessionId'] === 'string' &&
            event['sessionId'].length <= 128 &&
            ErrorMessage.isEventType(event['eventType']) &&
            typeof event['occurredAt'] === 'number' &&
            typeof details === 'object' &&
            details !== null &&
            !Array.isArray(details) &&
            (fingerprint === undefined || (typeof fingerprint === 'string' && fingerprint.length <= 80)) &&
            (gameVersion === undefined || (typeof gameVersion === 'string' && gameVersion.length <= 128))
        );
    }

    private static isEventType(value: unknown): value is ClientReportEventType {
        return (
            value === 'javascript_error' ||
            value === 'UIRoot_error' ||
            value === 'UIRoot_errorCloud' ||
            value === 'UIRoot_errCloud' ||
            value === 'UIRoot20' ||
            value === 'unhandled_rejection' ||
            value === 'frame_stutter' ||
            value === 'frame_stall' ||
            value === 'card_collect_open_config_missing' ||
            value === 'activity_get_level_mismatch' ||
            value === 'board_operation_error' ||
            value === 'sdk-error' ||
            value === 'previous_session_unclosed'
        );
    }

    private static saveQueue(): void {
        const storage = ErrorMessage.getStorage();
        if (!storage) return;
        try {
            storage.setItem(ErrorMessage.QueueStorageKey, JSON.stringify(ErrorMessage.queue));
        } catch {
            // Keep the in-memory queue if persistent storage is full or unavailable.
        }
    }

    private static getStorage(): ClientStorage | null {
        try {
            const storage = cc.sys.localStorage as ClientStorage;
            if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
                return storage;
            }
        } catch {
            return null;
        }
        return null;
    }

    private static resetFrameSample(startedAt = 0, resetLowFrameRateWindows = true, resetLastDrawAt = true): void {
        if (resetLastDrawAt) ErrorMessage.lastDrawAt = 0;
        ErrorMessage.sampleStartedAt = startedAt;
        ErrorMessage.sampleFrameCount = 0;
        ErrorMessage.slowFrameCount = 0;
        ErrorMessage.maxFrameInterval = 0;
        if (resetLowFrameRateWindows) ErrorMessage.lowFrameRateWindows = 0;
    }
}
