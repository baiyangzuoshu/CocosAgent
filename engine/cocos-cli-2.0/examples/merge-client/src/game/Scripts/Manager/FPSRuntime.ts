import { EventManager } from '../../FrameWork/manager/EventManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { AppLevel } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import PlayerManager from './PlayerManager';

type SmartAntiStutterChanged = { enabled?: boolean };
type EffectModeChanged = { source?: 'user' | 'automatic' };
type PendingModeChange = { sampleTime: number; measuredFrameRate: number; targetFrameRate: number };
type RewardFpsSample = { fps: number; elapsedMs: number; drawCallbacks: number; directorFrames: number | null };

export default class FPSRuntime extends cc.Component {
    private static readonly RewardWindowMs = 10000;
    private static readonly SampleWindowMs = 5000;
    private static readonly LowFpsRatio = 0.8;
    private static readonly RequiredLowWindows = 2;
    private static readonly RecoveryFpsRatio = 0.9;
    private static readonly RequiredStableWindows = 3;
    private static readonly ModeChangeCooldownMs = 15000;
    private static readonly SmartAntiStutterActivatedTip =
        '已开启防卡顿模式，特效已降档、震动已关闭。可在设置中随时开关。';
    private static activeRuntime: FPSRuntime | null = null;

    private initialized = false;
    private monitorEnabled = false;
    private ready = false;
    private appSuspended = false;
    private componentEnabled = true;
    private listening = false;
    private monitoring = false;
    private firstDrawTime: number | null = null;
    private readonly frameTimes: number[] = [];
    private readonly directorFrameTotals: Array<number | null> = [];
    private directorFrameBeforeWindow: number | null = null;
    private frameTimeStart = 0;
    private sampleStartTime = 0;
    private sampleFrameCount = 0;
    private sampleTargetFrameRate = 0;
    private lowFpsWindowCount = 0;
    private stableFpsWindowCount = 0;
    private lastModeChangeTime = 0;
    // Apply mode changes in lateUpdate, after BatchItems2x restores the hierarchy for the frame.
    private pendingDowngrade: PendingModeChange | null = null;
    private pendingRecovery: PendingModeChange | null = null;

    public static getRewardFps(requestName: string): number {
        const sample = FPSRuntime.activeRuntime?.readRewardFps();
        const fps = sample?.fps ?? 0;
        console.warn(
            `[RewardFPS] ${requestName} fps=${fps} configuredFps=${cc.game.getFrameRate()} ` +
                `elapsedMs=${Math.round(sample?.elapsedMs ?? 0)} drawCallbacks=${sample?.drawCallbacks ?? 0} ` +
                `directorFrames=${sample?.directorFrames ?? 'n/a'}`,
        );
        return fps;
    }

    public initialize(): void {
        if (this.initialized) {
            return;
        }

        this.initialized = true;
        const eventManager = EventManager.getInstance();
        eventManager.on(UIEventName.UIMain_Loaded, this.onRuntimeReady, this);
        eventManager.on(UIEventName.UIRoot_smartAntiStutterChanged, this.onSettingChanged, this);
        eventManager.on(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);
        this.monitorEnabled = PlayerManager.getInstance().getSmartAntiStutterEnabled();
        this.refreshMonitoring();
    }

    public setEnabled(enabled: boolean): void {
        PlayerManager.getInstance().setSmartAntiStutterEnabled(enabled);
    }

    public suspend(): void {
        this.appSuspended = true;
        this.stopSampling();
    }

    public resume(): void {
        this.appSuspended = false;
        this.refreshMonitoring();
    }

    protected onEnable(): void {
        this.componentEnabled = true;
        this.refreshMonitoring();
    }

    protected onDisable(): void {
        this.componentEnabled = false;
        this.stopSampling();
    }

    protected onDestroy(): void {
        this.stopSampling();
        const eventManager = EventManager.getInstance();
        eventManager.off(UIEventName.UIMain_Loaded, this.onRuntimeReady, this);
        eventManager.off(UIEventName.UIRoot_smartAntiStutterChanged, this.onSettingChanged, this);
        eventManager.off(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);
    }

    private onRuntimeReady(): void {
        this.ready = true;
        this.refreshMonitoring();
    }

    private onSettingChanged(data?: SmartAntiStutterChanged): void {
        this.monitorEnabled = data?.enabled ?? PlayerManager.getInstance().getSmartAntiStutterEnabled();
        this.lowFpsWindowCount = 0;
        this.stableFpsWindowCount = 0;
        this.resetSample();
        this.refreshMonitoring();
        if (!this.monitorEnabled) {
            PlayerManager.getInstance().setRuntimeTexiao(null);
        }
    }

    private onEffectModeChanged(data?: EffectModeChanged): void {
        if (data?.source !== 'user') {
            return;
        }
        this.pendingDowngrade = null;
        this.pendingRecovery = null;
        this.lowFpsWindowCount = 0;
        this.stableFpsWindowCount = 0;
        this.lastModeChangeTime = this.now();
        this.resetSample();
        this.refreshMonitoring();
    }

    private refreshMonitoring(): void {
        if (!this.initialized || this.appSuspended || !this.componentEnabled || !cc.isValid(this.node, true)) {
            this.stopSampling();
            return;
        }
        if (!this.listening) {
            this.listening = true;
            FPSRuntime.activeRuntime = this;
            cc.director.on(cc.Director.EVENT_AFTER_DRAW, this.onAfterDraw, this);
        }

        const playerManager = PlayerManager.getInstance();
        this.monitoring =
            this.monitorEnabled &&
            this.ready &&
            (playerManager.gettexiao() < AppLevel.Low || playerManager.isRuntimeTexiaoActive());
        if (!this.monitoring) {
            this.resetMonitoring();
        }
    }

    private stopSampling(): void {
        if (this.listening) {
            cc.director.off(cc.Director.EVENT_AFTER_DRAW, this.onAfterDraw, this);
        }
        this.listening = false;
        if (FPSRuntime.activeRuntime === this) {
            FPSRuntime.activeRuntime = null;
        }
        this.firstDrawTime = null;
        this.frameTimes.length = 0;
        this.directorFrameTotals.length = 0;
        this.directorFrameBeforeWindow = null;
        this.frameTimeStart = 0;
        this.monitoring = false;
        this.resetMonitoring();
    }

    private resetMonitoring(): void {
        this.pendingDowngrade = null;
        this.pendingRecovery = null;
        this.lowFpsWindowCount = 0;
        this.stableFpsWindowCount = 0;
        this.resetSample();
    }

    private trimFrameTimes(cutoff: number): void {
        while (this.frameTimeStart < this.frameTimes.length && this.frameTimes[this.frameTimeStart] <= cutoff) {
            this.directorFrameBeforeWindow = this.directorFrameTotals[this.frameTimeStart];
            this.frameTimeStart++;
        }
        // Compact in batches so expiring a frame does not shift the array on every draw.
        if (this.frameTimeStart > this.frameTimes.length / 2) {
            this.frameTimes.splice(0, this.frameTimeStart);
            this.directorFrameTotals.splice(0, this.frameTimeStart);
            this.frameTimeStart = 0;
        }
    }

    private readRewardFps(): RewardFpsSample | undefined {
        if (this.firstDrawTime === null) {
            return undefined;
        }
        const sampleTime = this.now();
        const cutoff = sampleTime - FPSRuntime.RewardWindowMs;
        const elapsedMs = sampleTime - Math.max(cutoff, this.firstDrawTime);
        this.trimFrameTimes(cutoff);
        const drawCallbacks = this.frameTimes.length - this.frameTimeStart;
        const startFrame = this.directorFrameBeforeWindow;
        const endFrame = drawCallbacks > 0 ? this.directorFrameTotals[this.directorFrameTotals.length - 1] : startFrame;
        const directorFrames =
            startFrame !== null && endFrame !== null && endFrame >= startFrame ? endFrame - startFrame : null;
        return {
            fps: elapsedMs > 0 ? Math.round((drawCallbacks * 1000) / elapsedMs) : 0,
            elapsedMs,
            drawCallbacks,
            directorFrames,
        };
    }

    private onAfterDraw(): void {
        const sampleTime = this.now();
        const directorFrame = cc.director.getTotalFrames?.() ?? null;
        if (this.firstDrawTime === null) {
            this.firstDrawTime = sampleTime;
            this.directorFrameBeforeWindow = directorFrame;
        } else {
            this.frameTimes.push(sampleTime);
            this.directorFrameTotals.push(directorFrame);
            this.trimFrameTimes(sampleTime - FPSRuntime.RewardWindowMs);
        }

        if (!this.monitoring) {
            return;
        }
        if (this.pendingDowngrade !== null || this.pendingRecovery !== null) {
            return;
        }

        const targetFrameRate = cc.game.getFrameRate();
        if (!isFinite(targetFrameRate) || targetFrameRate <= 0) {
            this.lowFpsWindowCount = 0;
            this.stableFpsWindowCount = 0;
            this.resetSample();
            return;
        }

        if (this.sampleStartTime === 0) {
            this.beginSample(sampleTime, targetFrameRate);
            return;
        }
        if (this.sampleTargetFrameRate !== targetFrameRate) {
            this.lowFpsWindowCount = 0;
            this.stableFpsWindowCount = 0;
            this.beginSample(sampleTime, targetFrameRate);
            return;
        }

        this.sampleFrameCount++;
        const elapsed = sampleTime - this.sampleStartTime;
        if (elapsed < FPSRuntime.SampleWindowMs) {
            return;
        }

        const measuredFrameRate = (this.sampleFrameCount * 1000) / elapsed;
        const playerManager = PlayerManager.getInstance();
        const isRuntimeTexiaoActive = playerManager.isRuntimeTexiaoActive();
        if (measuredFrameRate < this.sampleTargetFrameRate * FPSRuntime.LowFpsRatio) {
            if (playerManager.gettexiao() < AppLevel.Low) {
                this.lowFpsWindowCount++;
            } else {
                this.lowFpsWindowCount = 0;
            }
            this.stableFpsWindowCount = 0;
        } else {
            this.lowFpsWindowCount = 0;
            if (
                isRuntimeTexiaoActive &&
                measuredFrameRate >= this.sampleTargetFrameRate * FPSRuntime.RecoveryFpsRatio
            ) {
                this.stableFpsWindowCount++;
            } else {
                this.stableFpsWindowCount = 0;
            }
        }

        if (
            this.lowFpsWindowCount >= FPSRuntime.RequiredLowWindows &&
            sampleTime - this.lastModeChangeTime >= FPSRuntime.ModeChangeCooldownMs
        ) {
            this.pendingDowngrade = {
                sampleTime,
                measuredFrameRate,
                targetFrameRate: this.sampleTargetFrameRate,
            };
        } else if (
            isRuntimeTexiaoActive &&
            this.stableFpsWindowCount >= FPSRuntime.RequiredStableWindows &&
            sampleTime - this.lastModeChangeTime >= FPSRuntime.ModeChangeCooldownMs
        ) {
            this.pendingRecovery = {
                sampleTime,
                measuredFrameRate,
                targetFrameRate: this.sampleTargetFrameRate,
            };
        }

        this.beginSample(sampleTime, targetFrameRate);
    }

    protected lateUpdate(): void {
        if (this.pendingDowngrade === null) {
            if (this.pendingRecovery === null) {
                return;
            }

            const pendingRecovery = this.pendingRecovery;
            this.pendingRecovery = null;
            this.recoverEffectMode(pendingRecovery);
            return;
        }

        const pendingDowngrade = this.pendingDowngrade;
        this.pendingDowngrade = null;
        this.downgradeOneLevel(pendingDowngrade);
    }

    private downgradeOneLevel(pendingDowngrade: PendingModeChange): void {
        const playerManager = PlayerManager.getInstance();
        const currentMode = playerManager.gettexiao();
        if (currentMode >= AppLevel.Low) {
            this.lowFpsWindowCount = 0;
            return;
        }

        const nextMode = currentMode + 1;
        const isEnteringSmartAntiStutterMode = !playerManager.isRuntimeTexiaoActive();
        console.warn('[FPSRuntime] 智能防卡顿触发特效降档', {
            measuredFrameRate: Number(pendingDowngrade.measuredFrameRate.toFixed(1)),
            targetFrameRate: pendingDowngrade.targetFrameRate,
            thresholdFrameRate: Number((pendingDowngrade.targetFrameRate * FPSRuntime.LowFpsRatio).toFixed(1)),
            fromMode: currentMode,
            toMode: nextMode,
            vibrationDisabled: isEnteringSmartAntiStutterMode,
        });

        playerManager.setRuntimeTexiao(nextMode);
        UIManager.Instance?.clearUnusedUIViewCache();
        if (isEnteringSmartAntiStutterMode) {
            // The legacy ShakeMute setting is true when vibration is enabled.
            SoundManager.Instance?.SetShakeMute(false);
            EventManager.getInstance().emit(UIControllerName.UIController_uiCommonTip, {
                text: FPSRuntime.SmartAntiStutterActivatedTip,
            });
        }
        this.lastModeChangeTime = pendingDowngrade.sampleTime;
        this.lowFpsWindowCount = 0;
        this.stableFpsWindowCount = 0;
    }

    private recoverEffectMode(pendingRecovery: PendingModeChange): void {
        const playerManager = PlayerManager.getInstance();
        if (!playerManager.isRuntimeTexiaoActive()) {
            this.stableFpsWindowCount = 0;
            return;
        }

        playerManager.setRuntimeTexiao(null);
        this.lastModeChangeTime = pendingRecovery.sampleTime;
        this.lowFpsWindowCount = 0;
        this.stableFpsWindowCount = 0;
    }

    private beginSample(sampleTime: number, targetFrameRate: number): void {
        this.sampleStartTime = sampleTime;
        this.sampleFrameCount = 1;
        this.sampleTargetFrameRate = targetFrameRate;
    }

    private resetSample(): void {
        this.sampleStartTime = 0;
        this.sampleFrameCount = 0;
        this.sampleTargetFrameRate = 0;
    }

    private now(): number {
        return typeof performance !== 'undefined' && typeof performance.now === 'function'
            ? performance.now()
            : Date.now();
    }
}
