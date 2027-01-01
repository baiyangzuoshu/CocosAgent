type ArcSample = {
    t: number;
    length: number;
};

type MotionData = {
    start: cc.Vec2;
    control: cc.Vec2;
    dPoint: cc.Vec2;
    curveEnd: cc.Vec2;
    end: cc.Vec2;
    samples: ArcSample[];
    tPointLength: number;
    dPointLength: number;
    flightLength: number;
};

type MotionDriver = {
    progress: number;
};

export type PieceFlightProfile = {
    readonly startScale: number;
    readonly reachPeakDuration: number;
    readonly peakToEdgeDuration: number;
};

type PieceFlightOptions = {
    startPosition: cc.Vec2;
    endPosition: cc.Vec2;
    onComplete?: () => void;
    onReachedD?: () => void;
    startDelay?: number;
    settleStartPosition?: cc.Vec2;
    rewardPieceFlightScale?: boolean;
    profile?: PieceFlightProfile;
    /** 仅覆盖缩放，保留原三段位移与时长。 */
    linearScale?: { from: number; to: number };
    /** 指定本次三段飞行的总时长（秒），不含起飞延迟。 */
    flightDuration?: number;
    /** 指定后按各段路程匀速飞行，单位为父节点坐标单位/秒。 */
    flightSpeed?: number;
    /** 吸入时让等时的三段依次飞过更长的距离。 */
    accelerateToTarget?: boolean;
};

type PieceCellFlightOptions = {
    startCol: number;
    startRow: number;
    endCol: number;
    endRow: number;
    boardTopLeft: cc.Vec2;
    onComplete?: () => void;
};
type BuildMotionDataOptions = {
    startPosition: cc.Vec2;
    endPosition: cc.Vec2;
    settleStartPosition?: cc.Vec2;
    rewardPieceFlightScale?: boolean;
    accelerateToTarget?: boolean;
};
type QuadraticBezierPointOptions = {
    out: cc.Vec2;
    start: cc.Vec2;
    control: cc.Vec2;
    end: cc.Vec2;
    t: number;
};
type ApplyCurveByLengthOptions = {
    data: MotionData;
    startLength: number;
    endLength: number;
    ratio: number;
};
type LerpVec2Options = {
    out: cc.Vec2;
    start: cc.Vec2;
    end: cc.Vec2;
    ratio: number;
};

/** Plays the fixed three-stage generator piece flight animation. */
export default class PieceAction extends cc.Component {
    public static readonly SEGMENT_DURATION = 0.25;
    public static readonly TOTAL_DURATION = PieceAction.SEGMENT_DURATION * 3;
    public static readonly FAST_TO_PEAK_PROFILE: PieceFlightProfile = {
        startScale: 0,
        reachPeakDuration: 0.15,
        peakToEdgeDuration: 0.35,
    };

    public static getTotalDuration(profile?: PieceFlightProfile) {
        return (
            (profile?.reachPeakDuration ?? PieceAction.SEGMENT_DURATION) +
            (profile?.peakToEdgeDuration ?? PieceAction.SEGMENT_DURATION) +
            PieceAction.SEGMENT_DURATION
        );
    }

    private static readonly CELL_SIZE = 99;
    private static readonly MAX_CURVE_HEIGHT = 49.5;
    private static readonly T_PARAMETER = 0.5;
    private static readonly T_FORWARD_RATIO = 0.65;
    private static readonly D_ARC_RATIO = 0.87;
    private static readonly ARC_LENGTH_SAMPLES = 160;

    private activeDriver?: MotionDriver;
    private playToken = 0;
    private baseScaleX?: number;
    private baseScaleY?: number;
    private tempPosition = cc.v2();

    /** 用与实际飞行一致的弧线和末段直线测量参考路径。 */
    public getFlightLength(options: BuildMotionDataOptions): number {
        return this.buildMotionData(options).flightLength;
    }

    /** startPosition and endPosition must share the node parent's local space. */
    public play(options: PieceFlightOptions) {
        const {
            startPosition,
            endPosition,
            onComplete,
            onReachedD,
            startDelay = 0,
            settleStartPosition,
            rewardPieceFlightScale = false,
            profile,
        } = options;
        this.captureBaseScale();
        this.stop();

        const token = ++this.playToken;
        const data = this.buildMotionData({
            startPosition,
            endPosition,
            settleStartPosition,
            rewardPieceFlightScale,
            accelerateToTarget: options.accelerateToTarget,
        });
        const driver: MotionDriver = { progress: 0 };
        this.activeDriver = driver;
        const segment = options.flightDuration === undefined ? undefined : options.flightDuration / 3;
        const speed = options.flightSpeed > 0 ? options.flightSpeed : undefined;
        const peakRatio = speed && data.flightLength ? data.tPointLength / data.flightLength : 1 / 3;
        const edgeRatio = speed && data.flightLength ? data.dPointLength / data.flightLength : 2 / 3;
        const scale = options.linearScale;
        const flightStartScale = scale?.from ?? profile?.startScale ?? (rewardPieceFlightScale ? 1 : 0);
        const flightPeakScale = scale ? this.lerp(scale.from, scale.to, peakRatio) : 1.5;
        const edgeScale = scale ? this.lerp(scale.from, scale.to, edgeRatio) : 1;
        const endScale = scale?.to ?? 1;

        this.node.setPosition(data.start);
        this.applyScale(flightStartScale);

        cc.tween(driver)
            .delay(Math.max(0, startDelay))
            .to(
                speed ? data.tPointLength / speed : segment ?? profile?.reachPeakDuration ?? PieceAction.SEGMENT_DURATION,
                { progress: 1 },
                {
                    easing: 'linear',
                    progress: (...progressData: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = progressData;
                        const nextProgress = this.lerp(start, end, ratio);
                        if (token === this.playToken && cc.isValid(this.node)) {
                            this.applyCurveByLength({
                                data,
                                startLength: 0,
                                endLength: data.tPointLength,
                                ratio: nextProgress,
                            });
                            this.applyScale(this.lerp(flightStartScale, flightPeakScale, nextProgress));
                        }
                        return nextProgress;
                    },
                },
            )
            .set({ progress: 0 })
            .to(
                speed
                    ? (data.dPointLength - data.tPointLength) / speed
                    : segment ?? profile?.peakToEdgeDuration ?? PieceAction.SEGMENT_DURATION,
                { progress: 1 },
                {
                    easing: 'linear',
                    progress: (...progressData: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = progressData;
                        const nextProgress = this.lerp(start, end, ratio);
                        if (token === this.playToken && cc.isValid(this.node)) {
                            this.applyCurveByLength({
                                data,
                                startLength: data.tPointLength,
                                endLength: data.dPointLength,
                                ratio: nextProgress,
                            });
                            this.applyScale(this.lerp(flightPeakScale, edgeScale, nextProgress));
                        }
                        return nextProgress;
                    },
                },
            )
            .call(() => {
                if (token !== this.playToken || !cc.isValid(this.node)) {
                    return;
                }
                this.node.setPosition(data.dPoint);
                this.applyScale(edgeScale);
                onReachedD?.();
            })
            .set({ progress: 0 })
            .to(
                speed ? (data.flightLength - data.dPointLength) / speed : segment ?? PieceAction.SEGMENT_DURATION,
                { progress: 1 },
                {
                    easing: 'linear',
                    progress: (...progressData: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = progressData;
                        const nextProgress = this.lerp(start, end, ratio);
                        if (token === this.playToken && cc.isValid(this.node)) {
                            this.lerpVec2({
                                out: this.tempPosition,
                                start: data.dPoint,
                                end: data.end,
                                ratio: nextProgress,
                            });
                            this.node.setPosition(this.tempPosition);
                            this.applyScale(this.lerp(edgeScale, endScale, nextProgress));
                        }
                        return nextProgress;
                    },
                },
            )
            .call(() => {
                if (token !== this.playToken || !cc.isValid(this.node)) {
                    return;
                }
                this.node.setPosition(data.end);
                this.applyScale(endScale);
                this.activeDriver = undefined;
                onComplete?.();
            })
            .start();
    }

    public playByCell(options: PieceCellFlightOptions) {
        const { startCol, startRow, endCol, endRow, boardTopLeft, onComplete } = options;
        const startPosition = this.getCellCenter(startCol, startRow, boardTopLeft);
        const endPosition = this.getCellCenter(endCol, endRow, boardTopLeft);
        this.play({ startPosition, endPosition, onComplete });
    }

    public stop() {
        if (this.activeDriver) {
            cc.Tween.stopAllByTarget(this.activeDriver);
            this.activeDriver = undefined;
        }
        cc.Tween.stopAllByTarget(this.node);
        this.playToken++;
        if (cc.isValid(this.node) && this.baseScaleX !== undefined && this.baseScaleY !== undefined) {
            this.node.setScale(this.baseScaleX, this.baseScaleY);
        }
    }

    protected onDisable() {
        this.stop();
    }

    private captureBaseScale() {
        if (this.baseScaleX !== undefined && this.baseScaleY !== undefined) {
            return;
        }
        this.baseScaleX = this.node.scaleX;
        this.baseScaleY = this.node.scaleY;
    }

    private buildMotionData(options: BuildMotionDataOptions): MotionData {
        const { startPosition, endPosition, settleStartPosition, rewardPieceFlightScale = false } = options;
        const start = cc.v2(startPosition.x, startPosition.y);
        const end = cc.v2(endPosition.x, endPosition.y);
        const curveEnd = settleStartPosition ? cc.v2(settleStartPosition.x, settleStartPosition.y) : end;
        const dx = curveEnd.x - start.x;
        const dy = curveEnd.y - start.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const curveHeight = distance > 0 ? (PieceAction.MAX_CURVE_HEIGHT * Math.abs(dx)) / distance : 0;

        const tPoint = cc.v2(
            start.x + dx * PieceAction.T_FORWARD_RATIO,
            start.y + dy * PieceAction.T_FORWARD_RATIO + curveHeight,
        );
        const control = cc.v2(tPoint.x * 2 - (start.x + curveEnd.x) * 0.5, tPoint.y * 2 - (start.y + curveEnd.y) * 0.5);
        const samples = this.buildArcSamples(start, control, curveEnd);
        const totalLength = samples[samples.length - 1].length;
        const accelerate = options.accelerateToTarget && !settleStartPosition;
        const dPointLength = settleStartPosition ? totalLength : totalLength * (accelerate ? 0.52 : PieceAction.D_ARC_RATIO);
        const dParameter = this.findTByLength(samples, dPointLength);
        const dPoint = this.getQuadraticBezierPoint({
            out: this.tempPosition,
            start,
            control,
            end: curveEnd,
            t: dParameter,
        }).clone();
        const tPointLength = accelerate
            ? totalLength * 0.18
            : rewardPieceFlightScale
                ? dPointLength * 0.5
                : this.findLengthByT(samples, PieceAction.T_PARAMETER);

        return {
            start,
            control,
            dPoint,
            curveEnd,
            end,
            samples,
            tPointLength,
            dPointLength,
            flightLength: dPointLength + Math.hypot(end.x - dPoint.x, end.y - dPoint.y),
        };
    }

    private applyCurveByLength(options: ApplyCurveByLengthOptions) {
        const { data, startLength, endLength, ratio } = options;
        const targetLength = this.lerp(startLength, endLength, ratio);
        const t = this.findTByLength(data.samples, targetLength);
        this.getQuadraticBezierPoint({
            out: this.tempPosition,
            start: data.start,
            control: data.control,
            end: data.curveEnd,
            t,
        });
        this.node.setPosition(this.tempPosition);
    }

    private buildArcSamples(start: cc.Vec2, control: cc.Vec2, end: cc.Vec2) {
        const samples: ArcSample[] = [{ t: 0, length: 0 }];
        const previous = start.clone();
        const current = cc.v2();
        let totalLength = 0;

        for (let i = 1; i <= PieceAction.ARC_LENGTH_SAMPLES; i++) {
            const t = i / PieceAction.ARC_LENGTH_SAMPLES;
            this.getQuadraticBezierPoint({ out: current, start, control, end, t });
            const deltaX = current.x - previous.x;
            const deltaY = current.y - previous.y;
            totalLength += Math.sqrt(deltaX * deltaX + deltaY * deltaY);
            samples.push({ t, length: totalLength });
            previous.x = current.x;
            previous.y = current.y;
        }

        return samples;
    }

    private findTByLength(samples: ArcSample[], targetLength: number) {
        const last = samples[samples.length - 1];
        if (targetLength <= 0 || last.length <= 0) return 0;
        if (targetLength >= last.length) return 1;

        let low = 0;
        let high = samples.length - 1;
        while (low + 1 < high) {
            const mid = (low + high) >> 1;
            if (samples[mid].length < targetLength) {
                low = mid;
            } else {
                high = mid;
            }
        }

        const startSample = samples[low];
        const endSample = samples[high];
        const lengthRange = endSample.length - startSample.length;
        const ratio = lengthRange > 0 ? (targetLength - startSample.length) / lengthRange : 0;
        return this.lerp(startSample.t, endSample.t, ratio);
    }

    private findLengthByT(samples: ArcSample[], targetT: number) {
        const clampedT = Math.max(0, Math.min(1, targetT));
        const scaled = clampedT * (samples.length - 1);
        const low = Math.floor(scaled);
        const high = Math.min(low + 1, samples.length - 1);
        return this.lerp(samples[low].length, samples[high].length, scaled - low);
    }

    private getQuadraticBezierPoint(options: QuadraticBezierPointOptions) {
        const { out, start, control, end, t } = options;
        const oneMinusT = 1 - t;
        const startRatio = oneMinusT * oneMinusT;
        const controlRatio = 2 * oneMinusT * t;
        const endRatio = t * t;
        out.x = startRatio * start.x + controlRatio * control.x + endRatio * end.x;
        out.y = startRatio * start.y + controlRatio * control.y + endRatio * end.y;
        return out;
    }

    private getCellCenter(col: number, row: number, boardTopLeft: cc.Vec2) {
        return cc.v2(
            boardTopLeft.x + (col - 0.5) * PieceAction.CELL_SIZE,
            boardTopLeft.y - (row - 0.5) * PieceAction.CELL_SIZE,
        );
    }

    private applyScale(multiplier: number) {
        this.node.setScale((this.baseScaleX ?? 1) * multiplier, (this.baseScaleY ?? 1) * multiplier);
    }

    private lerp(start: number, end: number, ratio: number) {
        return start + (end - start) * ratio;
    }

    private lerpVec2(options: LerpVec2Options) {
        const { out, start, end, ratio } = options;
        out.x = this.lerp(start.x, end.x, ratio);
        out.y = this.lerp(start.y, end.y, ratio);
        return out;
    }
}
