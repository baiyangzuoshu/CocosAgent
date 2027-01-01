export type FadeScaleAnimationStep = {
    scale: number;
    duration: number;
};

export type FadeScaleAnimationOptions = {
    node: cc.Node;
    initialScale: number;
    steps: FadeScaleAnimationStep[];
    delay?: number;
    hideOnComplete?: boolean;
    startOpacity?: number;
    endOpacity?: number;
    fadeDuration?: number;
};

export type RenderTreeFadeOutScaleAnimationOptions = {
    node: cc.Node;
    duration: number;
    endScale: number;
    easing?: string;
    onComplete?: () => void;
};

export type FadeAnimationOptions = {
    node: cc.Node;
    duration: number;
    delay?: number;
    hideOnComplete?: boolean;
    startOpacity?: number;
    endOpacity?: number;
};

export type FadeMoveAnimationOptions = {
    node: cc.Node;
    duration: number;
    delay?: number;
    posY?: number;
    fromOffsetY?: number;
    startOpacity?: number;
    endOpacity?: number;
};

type ScaleOpacityPlaybackOptions = {
    options: FadeScaleAnimationOptions;
    startOpacity: number;
    endOpacity: number;
    onComplete?: () => void;
};

type OpacityAnimationOptions = {
    options: FadeAnimationOptions;
    startOpacity: number;
    endOpacity: number;
    onComplete?: () => void;
};

type OpacityByElapsedTimeOptions = {
    totalDuration: number;
    elapsedTime: number;
    startOpacity: number;
    endOpacity: number;
};

type RenderOpacityTarget = {
    node: cc.Node;
    initialOpacity: number;
};

type CubicBezierLengthOptions = {
    start: cc.Vec2;
    control1: cc.Vec2;
    control2: cc.Vec2;
    end: cc.Vec2;
};

type UIAnimationNode = cc.Node & {
    __uiAnimationScaleOpacityComplete?: (() => void) | null;
    __uiAnimationOpacityComplete?: (() => void) | null;
};

export type TwoStageUpwardArcSegment = {
    control1: cc.Vec2;
    control2: cc.Vec2;
    end: cc.Vec2;
    length: number;
};

export type TwoStageUpwardArc = {
    apex: cc.Vec2;
    startSegment: TwoStageUpwardArcSegment;
    endSegment: TwoStageUpwardArcSegment;
};

export default class UIAnimationUtil {
    private constructor() {}
    public static buildTwoStageUpwardArc(start: cc.Vec2, end: cc.Vec2, arcHeight: number): TwoStageUpwardArc {
        const deltaX = end.x - start.x;
        const deltaY = end.y - start.y;
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        const height = Math.max(0, arcHeight);
        let normalX = 0;
        let normalY = 1;
        if (distance > 0) {
            normalX = -deltaY / distance;
            normalY = deltaX / distance;
            if (normalY < 0 || (Math.abs(normalY) <= 0.000001 && normalX < 0)) {
                normalX = -normalX;
                normalY = -normalY;
            }
        }

        const apex = cc.v2((start.x + end.x) * 0.5 + normalX * height, (start.y + end.y) * 0.5 + normalY * height);
        const startControl = cc.v2(
            start.x + deltaX * 0.25 + normalX * height,
            start.y + deltaY * 0.25 + normalY * height,
        );
        const endControl = cc.v2(
            start.x + deltaX * 0.75 + normalX * height,
            start.y + deltaY * 0.75 + normalY * height,
        );
        return {
            apex,
            startSegment: UIAnimationUtil.buildQuadraticAsCubicSegment(start, startControl, apex),
            endSegment: UIAnimationUtil.buildQuadraticAsCubicSegment(apex, endControl, end),
        };
    }

    public static playFadeScaleAnimation(options: FadeScaleAnimationOptions): cc.Tween | null {
        return UIAnimationUtil.playScaleOpacityAnimation({
            options,
            startOpacity: options.startOpacity ?? 0,
            endOpacity: options.endOpacity ?? 255,
        });
    }

    public static playFadeOutScaleAnimation(options: FadeScaleAnimationOptions): cc.Tween | null {
        return UIAnimationUtil.playScaleOpacityAnimation({
            options,
            startOpacity: options.startOpacity ?? 255,
            endOpacity: options.endOpacity ?? 0,
        });
    }

    public static playRenderTreeFadeOutScaleAnimation(
        options: RenderTreeFadeOutScaleAnimationOptions,
    ): cc.Tween | null {
        const { node, duration, endScale, easing = 'quadIn', onComplete } = options;
        if (!node || !cc.isValid(node, true)) {
            onComplete?.();
            return null;
        }

        const opacityTargets = UIAnimationUtil.collectRenderOpacityTargets(node);
        cc.Tween.stopAllByTarget(node);
        if (duration <= 0) {
            node.scale = endScale;
            UIAnimationUtil.applyRenderOpacityRatio(opacityTargets, 1);
            onComplete?.();
            return null;
        }

        const tween = cc.tween(node).to(
            duration,
            { scale: endScale },
            {
                easing,
                progress: (...data: [number, number, number, number]) => {
                    const [start, end, _current, ratio] = data;
                    UIAnimationUtil.applyRenderOpacityRatio(opacityTargets, ratio);
                    return start + (end - start) * ratio;
                },
            },
        );
        tween.call(() => {
            UIAnimationUtil.applyRenderOpacityRatio(opacityTargets, 1);
            onComplete?.();
        });
        tween.start();
        return tween;
    }

    public static playFadeScaleAnimationAsync(options: FadeScaleAnimationOptions): Promise<void> {
        return new Promise(resolve => {
            UIAnimationUtil.playScaleOpacityAnimation({
                options,
                startOpacity: options.startOpacity ?? 0,
                endOpacity: options.endOpacity ?? 255,
                onComplete: resolve,
            });
        });
    }

    public static playFadeOutScaleAnimationAsync(options: FadeScaleAnimationOptions): Promise<void> {
        return new Promise(resolve => {
            UIAnimationUtil.playScaleOpacityAnimation({
                options,
                startOpacity: options.startOpacity ?? 255,
                endOpacity: options.endOpacity ?? 0,
                onComplete: resolve,
            });
        });
    }

    public static playFadeInAnimation(options: FadeAnimationOptions): cc.Tween | null {
        return UIAnimationUtil.playOpacityAnimation({
            options,
            startOpacity: options.startOpacity ?? 0,
            endOpacity: options.endOpacity ?? 255,
        });
    }

    public static playFadeOutAnimation(options: FadeAnimationOptions): cc.Tween | null {
        return UIAnimationUtil.playOpacityAnimation({
            options,
            startOpacity: options.startOpacity ?? 255,
            endOpacity: options.endOpacity ?? 0,
        });
    }

    public static playFadeInAnimationAsync(options: FadeAnimationOptions): Promise<void> {
        return new Promise(resolve => {
            UIAnimationUtil.playOpacityAnimation({
                options,
                startOpacity: options.startOpacity ?? 0,
                endOpacity: options.endOpacity ?? 255,
                onComplete: resolve,
            });
        });
    }

    public static playFadeOutAnimationAsync(options: FadeAnimationOptions): Promise<void> {
        return new Promise(resolve => {
            UIAnimationUtil.playOpacityAnimation({
                options,
                startOpacity: options.startOpacity ?? 255,
                endOpacity: options.endOpacity ?? 0,
                onComplete: resolve,
            });
        });
    }

    public static playFadeMoveFromTopAnimation(options: FadeMoveAnimationOptions): cc.Tween | null {
        return UIAnimationUtil.playMoveOpacityAnimation(options, options.startOpacity ?? 0, options.endOpacity ?? 255);
    }

    private static playScaleOpacityAnimation(data: ScaleOpacityPlaybackOptions): cc.Tween | null {
        const { options, startOpacity, endOpacity, onComplete } = data;
        const { node, initialScale, steps, delay = 0, hideOnComplete = false, fadeDuration } = options;

        if (!node || !cc.isValid(node) || !steps || steps.length === 0) {
            onComplete?.();
            return null;
        }

        UIAnimationUtil.finishPendingScaleOpacityAnimation(node);
        UIAnimationUtil.finishPendingOpacityAnimation(node);
        cc.Tween.stopAllByTarget(node);
        node.active = true;
        UIAnimationUtil.setNodeOpacity(node, startOpacity);
        node.scale = initialScale;
        if (onComplete) {
            (node as UIAnimationNode).__uiAnimationScaleOpacityComplete = onComplete;
        }

        const totalDuration = steps.reduce((acc, step) => acc + step.duration, 0);
        if (totalDuration <= 0) {
            UIAnimationUtil.setNodeOpacity(node, endOpacity);
            node.scale = steps[steps.length - 1].scale;
            if (hideOnComplete) {
                node.active = false;
            }
            UIAnimationUtil.finishPendingScaleOpacityAnimation(node);
            return null;
        }

        const opacityDuration = fadeDuration ?? totalDuration;
        let elapsedTime = 0;
        let tween = cc.tween(node).delay(delay);
        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            const stepStartElapsedTime = elapsedTime;
            tween = tween.to(
                step.duration,
                { scale: step.scale },
                {
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const scale = start + (end - start) * ratio;
                        if (cc.isValid(node)) {
                            const currentElapsedTime = stepStartElapsedTime + step.duration * ratio;
                            UIAnimationUtil.setNodeOpacity(
                                node,
                                UIAnimationUtil.getOpacityByElapsedTime({
                                    totalDuration: opacityDuration,
                                    elapsedTime: currentElapsedTime,
                                    startOpacity,
                                    endOpacity,
                                }),
                            );
                        }
                        return scale;
                    },
                },
            );
            elapsedTime += step.duration;
        }

        tween = tween.call(() => {
            if (cc.isValid(node)) {
                UIAnimationUtil.setNodeOpacity(node, endOpacity);
                if (hideOnComplete) {
                    node.active = false;
                }
            }
            UIAnimationUtil.finishPendingScaleOpacityAnimation(node);
        });
        tween.start();
        return tween;
    }

    private static playMoveOpacityAnimation(
        options: FadeMoveAnimationOptions,
        startOpacity: number,
        endOpacity: number,
    ): cc.Tween | null {
        const { node, duration, delay = 0, posY = options.node?.y ?? 0, fromOffsetY = 200 } = options;

        if (!node || !cc.isValid(node)) {
            return null;
        }

        UIAnimationUtil.finishPendingScaleOpacityAnimation(node);
        UIAnimationUtil.finishPendingOpacityAnimation(node);
        cc.Tween.stopAllByTarget(node);
        node.active = true;
        node.y = posY + fromOffsetY;
        UIAnimationUtil.setNodeOpacity(node, startOpacity);

        if (duration <= 0) {
            node.y = posY;
            UIAnimationUtil.setNodeOpacity(node, endOpacity);
            return null;
        }

        const progress = { per: 0 };
        const tween = cc
            .tween(progress)
            .delay(delay)
            .to(
                duration,
                { per: 1 },
                {
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const nextRatio = start + (end - start) * ratio;
                        if (cc.isValid(node)) {
                            node.y = posY + fromOffsetY * (1 - nextRatio);
                            UIAnimationUtil.setNodeOpacity(
                                node,
                                UIAnimationUtil.getOpacityByElapsedTime({
                                    totalDuration: duration,
                                    elapsedTime: duration * nextRatio,
                                    startOpacity,
                                    endOpacity,
                                }),
                            );
                        }
                        return nextRatio;
                    },
                },
            )
            .call(() => {
                if (cc.isValid(node)) {
                    node.y = posY;
                    UIAnimationUtil.setNodeOpacity(node, endOpacity);
                }
            });

        tween.start();
        return tween;
    }

    private static playOpacityAnimation(data: OpacityAnimationOptions): cc.Tween | null {
        const { options, startOpacity, endOpacity, onComplete } = data;
        const { node, duration, delay = 0, hideOnComplete = false } = options;

        if (!node || !cc.isValid(node)) {
            onComplete?.();
            return null;
        }

        UIAnimationUtil.finishPendingScaleOpacityAnimation(node);
        UIAnimationUtil.finishPendingOpacityAnimation(node);
        cc.Tween.stopAllByTarget(node);
        node.active = true;
        UIAnimationUtil.setNodeOpacity(node, startOpacity);

        if (duration <= 0) {
            UIAnimationUtil.setNodeOpacity(node, endOpacity);
            if (hideOnComplete) {
                node.active = false;
            }
            onComplete?.();
            return null;
        }

        if (onComplete) {
            (node as UIAnimationNode).__uiAnimationOpacityComplete = onComplete;
        }

        const tween = cc
            .tween(node)
            .delay(delay)
            .to(
                duration,
                { opacity: endOpacity },
                {
                    progress: (...data: [number, number, number, number]) => {
                        const [_start, _end, _current, ratio] = data;
                        const elapsedTime = duration * ratio;
                        const opacity = UIAnimationUtil.getOpacityByElapsedTime({
                            totalDuration: duration,
                            elapsedTime,
                            startOpacity,
                            endOpacity,
                        });
                        if (cc.isValid(node)) {
                            UIAnimationUtil.setNodeOpacity(node, opacity);
                        }
                        return opacity;
                    },
                },
            )
            .call(() => {
                if (cc.isValid(node)) {
                    UIAnimationUtil.setNodeOpacity(node, endOpacity);
                    if (hideOnComplete) {
                        node.active = false;
                    }
                }
                UIAnimationUtil.finishPendingOpacityAnimation(node);
            });

        tween.start();
        return tween;
    }

    private static getOpacityByElapsedTime(options: OpacityByElapsedTimeOptions): number {
        const { totalDuration, elapsedTime, startOpacity, endOpacity } = options;
        const ratio = Math.max(0, Math.min(1, elapsedTime / totalDuration));
        return startOpacity + (endOpacity - startOpacity) * ratio;
    }

    private static buildQuadraticAsCubicSegment(
        start: cc.Vec2,
        control: cc.Vec2,
        end: cc.Vec2,
    ): TwoStageUpwardArcSegment {
        const control1 = cc.v2(start.x + ((control.x - start.x) * 2) / 3, start.y + ((control.y - start.y) * 2) / 3);
        const control2 = cc.v2(end.x + ((control.x - end.x) * 2) / 3, end.y + ((control.y - end.y) * 2) / 3);
        return {
            control1,
            control2,
            end: cc.v2(end.x, end.y),
            length: UIAnimationUtil.getCubicBezierLength({ start, control1, control2, end }),
        };
    }

    private static getCubicBezierLength(options: CubicBezierLengthOptions): number {
        const { start, control1, control2, end } = options;
        const sampleCount = 16;
        let previous = cc.v2(start.x, start.y);
        let length = 0;
        for (let i = 1; i <= sampleCount; i++) {
            const ratio = i / sampleCount;
            const reverseRatio = 1 - ratio;
            const point = cc.v2(
                reverseRatio * reverseRatio * reverseRatio * start.x +
                    3 * reverseRatio * reverseRatio * ratio * control1.x +
                    3 * reverseRatio * ratio * ratio * control2.x +
                    ratio * ratio * ratio * end.x,
                reverseRatio * reverseRatio * reverseRatio * start.y +
                    3 * reverseRatio * reverseRatio * ratio * control1.y +
                    3 * reverseRatio * ratio * ratio * control2.y +
                    ratio * ratio * ratio * end.y,
            );
            const deltaX = point.x - previous.x;
            const deltaY = point.y - previous.y;
            length += Math.sqrt(deltaX * deltaX + deltaY * deltaY);
            previous = point;
        }
        return length;
    }

    public static setNodeOpacity(node: cc.Node, opacity: number): void {
        node.opacity = opacity;
        for (const child of node.children) {
            UIAnimationUtil.setNodeOpacity(child, opacity);
        }
    }

    private static collectRenderOpacityTargets(node: cc.Node): RenderOpacityTarget[] {
        const targets: RenderOpacityTarget[] = [];
        UIAnimationUtil.appendRenderOpacityTargets(node, targets);
        return targets;
    }

    private static appendRenderOpacityTargets(node: cc.Node, targets: RenderOpacityTarget[]): void {
        const hasRenderComponent = node
            .getComponents(cc.Component)
            .some(component => component instanceof cc.RenderComponent);
        if (hasRenderComponent) {
            targets.push({
                node,
                initialOpacity: node.opacity,
            });
        }

        for (const child of node.children) {
            UIAnimationUtil.appendRenderOpacityTargets(child, targets);
        }
    }

    private static applyRenderOpacityRatio(targets: RenderOpacityTarget[], ratio: number): void {
        const opacityRatio = 1 - Math.max(0, Math.min(1, ratio));
        for (const target of targets) {
            if (cc.isValid(target.node, true)) {
                target.node.opacity = Math.round(target.initialOpacity * opacityRatio);
            }
        }
    }

    private static finishPendingScaleOpacityAnimation(node: cc.Node): void {
        const animationNode = node as UIAnimationNode;
        const onComplete = animationNode.__uiAnimationScaleOpacityComplete;
        if (!onComplete) {
            return;
        }

        animationNode.__uiAnimationScaleOpacityComplete = null;
        onComplete();
    }

    private static finishPendingOpacityAnimation(node: cc.Node): void {
        const animationNode = node as UIAnimationNode;
        const onComplete = animationNode.__uiAnimationOpacityComplete;
        if (!onComplete) {
            return;
        }

        animationNode.__uiAnimationOpacityComplete = null;
        onComplete();
    }
}
