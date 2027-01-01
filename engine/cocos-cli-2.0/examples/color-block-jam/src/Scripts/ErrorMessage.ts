import HttpManager from '../FrameWork/manager/HttpManager';
import type { HttpRequestDiagnostic } from '../FrameWork/manager/HttpManager';
import { NetRequestCode } from './Constant';

const ERROR_LOG_TYPE = 1;
const MAX_CONTENT_LENGTH = 8000;

export interface ReviveDiagnostic {
    reviveCount: number;
    failType: number;
    stage: number;
    mode: number;
    price?: number;
    coinBefore?: number;
    requestInProgress?: boolean;
    clickBlocked?: boolean;
    insufficientBalance?: boolean;
    blockReason?: string;
    clickOutcome?: string;
    remainingTime?: number | null;
    elapsedGameTime?: number;
    inputLocked?: boolean;
    movingBlockId?: number;
    hasMovingBlock?: boolean;
    mechanismState?: unknown;
    purchaseType?: string;
    shopId?: number;
    diamondBefore?: number;
    remainingTimeAfter?: number | null;
    movingBlockIdAfter?: number;
    inputLockedAfter?: boolean;
    coinAfter?: number;
    mechanismStateAfter?: unknown;
    balanceBefore?: number;
    balanceAfter?: number;
    currency?: 'coin' | 'diamond';
    diamondAfter?: number;
    outcome?: 'success' | 'business_error' | 'http_error' | 'timeout' | 'disconnect' | 'parse_error' | 'completed' | 'exception';
    errorCode?: number | string;
    errorMessage?: string;
    saved?: boolean;
    serverResult?: unknown;
    actualDeduction?: number;
    transactionId?: string | null;
    duplicateRequest?: boolean | null;
    reusedOriginalResult?: boolean | null;
}

export interface SettlementDiagnostic {
    stage: number;
    chapter?: number;
    mode: number;
    remainingClearBlocks?: number;
    passTime?: number;
    pendingSubmission?: boolean;
    requestId?: string;
    retryCount?: number;
    elapsedMs?: number;
    httpStatus?: number;
    errorCode?: number | string;
    errorMessage?: string;
    parseSucceeded?: boolean;
    serverResult?: unknown;
    progressBefore?: number;
    progressAfter?: number;
    progressSaved?: boolean;
    rewards?: unknown[];
    transactionIds?: (string | null)[] | null;
    displayedStageAfterReenter?: number;
    pendingSubmissionRecovered?: boolean;
}

/** Structured diagnostics for the server's POST /role/errorlog endpoint. */
export default class ErrorMessage {
    private static readonly startedAt: { [key: string]: number } = {};
    private static readonly watchedRequests: { [key: string]: 'revive' | 'settlement' | 'reentry' } = {
        'koigame/colorblockjam/stage/result': 'settlement',
        'koigame/colorblockjam/stage/casual/result': 'settlement',
        'koigame/colorblockjam/stage/use': 'revive',
        'koigame/colorblockjam/shop/costdiamond': 'revive',
        'koigame/colorblockjam/role/ordertoken': 'revive',
        'koigame/colorblockjam/shop/buy': 'revive',
        'koigame/colorblockjam/stage/play': 'reentry',
        'koigame/colorblockjam/stage/playtest': 'reentry',
        'koigame/colorblockjam/stage/casual/play': 'reentry',
        'koigame/colorblockjam/stage/casual/playtest': 'reentry',
        'koigame/colorblockjam/role/info': 'reentry',
    };

    static observeHttpRequest(data: HttpRequestDiagnostic): void {
        const requestKind = this.watchedRequests[data.msgId];
        if (!requestKind) return;
        const serverResult = requestKind === 'reentry' ? this.summarizeReentryResult(data.serverResult) : data.serverResult;
        this.report(`${requestKind}_http_${data.phase}`, {
            requestId: data.requestId,
            request: data.msgId,
            sentAt: data.startedAt,
            elapsedMs: data.elapsedMs,
            httpStatus: data.httpStatus,
            outcome: data.outcome,
            errorCode: data.errorCode,
            errorMessage: data.errorMessage,
            serverResult,
        });
    }

    private static summarizeReentryResult(value: unknown): unknown {
        if (!value || typeof value !== 'object') return value;
        const result = value as { [key: string]: unknown };
        return {
            'stage': result['stage'],
            'current_stage': result['current_stage'],
            'max_stage': result['max_stage'],
            'last_lose': result['last_lose'],
            'start_time': result['start_time'],
        };
    }

    /** Generic event entry point for details not covered by a convenience method. */
    static report(event: string, context: object): void {
        let content = '';
        try {
            content = JSON.stringify({ event, clientTime: Date.now(), ...context });
        } catch (error) {
            content = JSON.stringify({ event, clientTime: Date.now(), serializationError: String(error) });
        }

        if (content.length > MAX_CONTENT_LENGTH) {
            content = JSON.stringify({
                event,
                clientTime: Date.now(),
                truncated: true,
                contentPrefix: content.slice(0, MAX_CONTENT_LENGTH - 256),
            });
        }

        try {
            HttpManager.Instance.request<{ ret?: boolean }, { type: number; content: string }>(
                {
                    msgId: NetRequestCode.ErrorLog,
                    param: { 'type': ERROR_LOG_TYPE, 'content': content },
                },
                () => undefined,
                error => console.warn('[ErrorMessage] report rejected', error),
            );
        } catch (error) {
            console.warn('[ErrorMessage] report unavailable', error);
        }
    }

    static reviveClick(data: ReviveDiagnostic): void {
        this.report('revive_click', data);
    }

    static reviveRequestStart(requestId: string, data: ReviveDiagnostic): void {
        this.startedAt[requestId] = Date.now();
        this.report('revive_request_start', { requestId, ...data });
    }

    static reviveRequestResult(
        requestId: string,
        data: ReviveDiagnostic & {
            outcome: 'success' | 'business_error' | 'http_error' | 'timeout' | 'disconnect' | 'parse_error';
            httpStatus?: number;
            errorCode?: number | string;
            errorMessage?: string;
        },
    ): void {
        const startedAt = this.startedAt[requestId];
        delete this.startedAt[requestId];
        this.report('revive_request_result', {
            requestId,
            ...data,
            elapsedMs: startedAt === undefined ? undefined : Date.now() - startedAt,
        });
    }

    static reviveDeduction(requestId: string, data: ReviveDiagnostic & {
        saved?: boolean;
        transactionId?: string | null;
        duplicateRequest?: boolean | null;
        reusedOriginalResult?: boolean | null;
    }): void {
        this.report('revive_deduction', { requestId, ...data });
    }

    static reviveStarted(data: ReviveDiagnostic): void {
        this.report('revive_started', data);
    }

    static reviveFinished(data: ReviveDiagnostic & { outcome: 'completed' | 'exception'; error?: string }): void {
        this.report('revive_finished', data);
    }

    static reviveFailedAgain(data: ReviveDiagnostic & { previousFailType?: number; sinceLastReviveMs?: number }): void {
        this.report('revive_failed_again', data);
    }

    static levelEnded(data: SettlementDiagnostic): void {
        this.report('settlement_level_ended', data);
    }

    static settlementRequestStart(requestId: string, data: SettlementDiagnostic): void {
        this.startedAt[requestId] = Date.now();
        this.report('settlement_request_start', { requestId, ...data });
    }

    static settlementRequestResult(
        requestId: string,
        data: SettlementDiagnostic & {
            outcome: 'success' | 'business_error' | 'http_error' | 'timeout' | 'disconnect' | 'parse_error';
        },
    ): void {
        const startedAt = this.startedAt[requestId];
        delete this.startedAt[requestId];
        this.report('settlement_request_result', {
            requestId,
            ...data,
            elapsedMs: startedAt === undefined ? data.elapsedMs : Date.now() - startedAt,
        });
    }

    static settlementServerResult(data: SettlementDiagnostic & {
        validationResult?: string;
        duplicateSettlement?: boolean | null;
        rejectionReason?: string;
    }): void {
        this.report('settlement_server_result', data);
    }

    static settlementProgressSaved(data: SettlementDiagnostic): void {
        this.report('settlement_progress_saved', data);
    }

    static settlementReentered(data: SettlementDiagnostic): void {
        this.report('settlement_reentered', data);
    }
}

HttpManager.setDiagnosticObserver(data => ErrorMessage.observeHttpRequest(data));
