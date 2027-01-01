import type { CaseMode } from '../../Scripts/Config/types';
import { __HLDDZ_APP__, __HLDDZ_CP_DEV__ } from "../../sdk/hlddz-sdk";
import { cpConfig } from '../../cp.config';
import { designDWCSZ } from '../../Scripts/Config/designDWCSZ';

export class util {
    /**
     * 将秒数格式化为“x分x秒”。
     * @param num 秒数，支持小数，会向下取整
     * @returns 小于等于 0 或非数字时返回“0分0秒”，其余返回“x分x秒”
     */
    public timeString(num: number) {
        if (!Number.isFinite(num) || num <= 0) {
            return '0秒';
        }

        const totalSeconds = Math.floor(num);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        return `${minutes}分${seconds}秒`;
    }
    public static Log(...data: unknown[]) {
        if (__HLDDZ_CP_DEV__ || __HLDDZ_APP__) {
            console.log(data);
        }
    }

    public static Table(data: unknown[]) {
        if (__HLDDZ_CP_DEV__ || __HLDDZ_APP__) {
            console.table(data);
        }
    }
    /**
     * // 时间搓转时间格式
     * @param time // 时间戳秒级
     * @param isM // 是否显示秒
     * @returns
     */
    public static timestampToDateTime(time: number, isM = true) {
        const s = Math.floor(time / 60 / 60) < 10 ? `0${Math.floor(time / 60 / 60)}` : Math.floor(time / 60 / 60); //时
        const f = Math.floor((time / 60) % 60) < 10 ? `0${Math.floor((time / 60) % 60)}` : Math.floor((time / 60) % 60); //分
        const m = Math.floor(time % 60) < 10 ? `0${Math.floor(time % 60)}` : Math.floor(time % 60); //秒
        if (isM) {
            return `${s}:${f}:${m}`;
        } else {
            return `${f}:${m}`;
        }
    }

    public static clamp(value: number, min: number, max: number): number {
        if (value < min) {
            return min;
        }
        if (value > max) {
            return max;
        }

        return value;
    }

    public static formatToWan(value: number): string {
        if (value >= 1000000) {
            return `${Number((value / 1000000).toPrecision(4))}M`;
        }
        if (value >= 10000) {
            return `${Number((value / 1000).toPrecision(4))}K`;
        }
        return value.toString();
    }

    public static formatTimeZ(time: number, ishour: boolean): string {
        time = Math.max(0, Number(time) || 0);
        const hour = Math.floor(time / 3600);
        const totalMinutes = Math.floor(time / 60);
        const minutes = totalMinutes % 60;
        const seconds = Math.floor(time % 60);
        if (ishour) {
            return `${hour}时${minutes}分`;
        } else {
            if (hour >= 24) {
                const day = Math.floor(hour / 24);
                const remainHour = hour % 24;
                return `${day}天${remainHour}时`;
            } else if (hour > 0) {
                return `${hour}时${minutes}分`;
            } else if (minutes > 0) {
                return `${minutes}分${seconds}秒`;
            } else {
                return `${seconds}秒`;
            }
        }
    }

    public static formatTime(time: number, ishour: boolean): string {
        time = Math.max(0, Number(time) || 0);
        const hour = Math.floor(time / 3600);
        const totalMinutes = Math.floor(time / 60);
        const minutes = totalMinutes % 60;
        const seconds = Math.floor(time % 60);
        if (ishour) {
            return `${hour}:${minutes < 10 ? '0' : ''}${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
        } else {
            return `${minutes < 10 ? '0' : ''}${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
        }
    }

    public static isAppPCGame() {
        if (__HLDDZ_APP__) {
            const ua = navigator.userAgent.toLowerCase();
            if (ua.includes('openharmony')) {
                return false;
            }

            const ex = window.external as unknown as { sendGameFakeUrl: (data: string) => void };
            if (ex && typeof ex.sendGameFakeUrl === 'function') {
                return true;
            }
        }

        return false;
    }

    public static getDesignSize(): cc.Size {
        if (util.isAppPCGame()) {
            return new cc.Size(750, 1668);
        }

        return new cc.Size(750, 1624);
    }

    public static getPCTip(): string {
        if (util.isAppPCGame()) {
            return '能量';
        }

        return '广告';
    }

    public static getDesignWH() {
        let designWidth: number = designDWCSZ.designWidth;
        let designHeight: number = designDWCSZ.designHeight;
        if (__HLDDZ_APP__) {
            const isPC = (() => {
                const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
                if (/Android|iPhone|iPad|iPod|Mobile|Phone/i.test(nav.userAgent)) return false;
                const uachMobile = nav.userAgentData?.mobile;
                if (typeof uachMobile === 'boolean') return !uachMobile;
                if (window.matchMedia?.('(pointer: fine)').matches) return true;
                return (nav.maxTouchPoints || 0) === 0;
            })();
            if (isPC) {
                designWidth = Math.round(designWidth / designDWCSZ.appScale);
                designHeight = Math.round((designHeight - designDWCSZ.appTopBarHeight) / designDWCSZ.appScale);
            }
        }
        const isLandscape = cpConfig.orientation === 'landscape';
        return {
            designWidth: isLandscape ? designWidth : designHeight,
            designHeight: isLandscape ? designHeight : designWidth,
        };
    }

    public static setDesignResolution(isSave = false): number {
        const frameSize = cc.view.getFrameSize();
        const ratioWHDevice = frameSize.width / frameSize.height;
        const designWH = util.getDesignWH();
        const designWidth = designWH.designWidth;
        const designHeight = designWH.designHeight;
        const ratioWHDesign = designWidth / designHeight;
        const fitHeight = ratioWHDevice >= ratioWHDesign;
        const adaptResolutionWidth = fitHeight ? designHeight * ratioWHDevice : designWidth;
        const adaptResolutionHeight = fitHeight ? designHeight : designWidth / ratioWHDevice;
        const designResolutionPolicy = fitHeight ? cc.ResolutionPolicy.FIXED_HEIGHT : cc.ResolutionPolicy.FIXED_WIDTH;

        if (isSave) {
            cc.view.setDesignResolutionSize(adaptResolutionWidth, adaptResolutionHeight, designResolutionPolicy);
        }

        return adaptResolutionHeight / designHeight;
    }

    public static processUrl(url: string) {
        // 确保 URL 使用 https
        if (url.startsWith('http://')) {
            url = `https://${url.slice(7)}`;
        }
        return url;
    }

    /** 计费规则：
     *  - 中文=6 单位（= 1 个中文宽度）
     *  - 数字=2 单位（3 个数字≈1 个中文）
     *  - 英文=3 单位（2 个英文≈1 个中文）
     *  - "_" 视为英文宽度（3 单位）
     * 预算：widthInHan * 6（默认 5 个中文 => 30 单位）
     * 后缀 "..." 不占用预算：截断时追加显示。
     */
    public static abbreviateByDisplayWidth(
        input: string,
        opts: {
            widthInHan?: number; // 默认 5（=30 单位）
            foldFullwidth?: boolean; // 全角英数/下划线 -> 半角，默认 true
            caseMode?: CaseMode; // "preserve" | "upper" | "lower"
            useDots?: boolean; // 超出是否追加 "...", 默认 true（不计宽度）
        } = {},
    ): string {
        const { widthInHan = 4, foldFullwidth = true, caseMode = 'preserve', useDots = true } = opts;

        if (!input) return '';

        // 成本常量（以中文=6 为基准）
        const COST_HAN = 6;
        const COST_DIGIT = 2;
        const COST_LATIN = 3;
        const COST_UNDER = 3;

        const MAX_UNITS = widthInHan * COST_HAN;

        const isHan = (cp: number) =>
            (cp >= 0x3400 && cp <= 0x4dbf) ||
            (cp >= 0x4e00 && cp <= 0x9fff) ||
            (cp >= 0xf900 && cp <= 0xfaff) ||
            (cp >= 0x20000 && cp <= 0x2ebef);
        const isDigit = (cp: number) => (cp >= 0x30 && cp <= 0x39) || (cp >= 0xff10 && cp <= 0xff19);
        const isLatin = (cp: number) =>
            (cp >= 0x41 && cp <= 0x5a) ||
            (cp >= 0x61 && cp <= 0x7a) ||
            (cp >= 0xff21 && cp <= 0xff3a) ||
            (cp >= 0xff41 && cp <= 0xff5a);
        const isUnderscore = (cp: number) => cp === 0x5f || cp === 0xff3f;

        const toHalfwidth = (ch: string): string => {
            const cp = ch.codePointAt(0);
            if (!cp) return ch;
            if (cp >= 0xff10 && cp <= 0xff19) return String.fromCharCode(cp - 0xff10 + 0x30);
            if (cp >= 0xff21 && cp <= 0xff3a) return String.fromCharCode(cp - 0xff21 + 0x41);
            if (cp >= 0xff41 && cp <= 0xff5a) return String.fromCharCode(cp - 0xff41 + 0x61);
            if (cp === 0xff3f) return '_';
            return ch;
        };

        // 计算总可保留单位，用于判断是否截断
        let totalUnits = 0;
        for (const ch of Array.from(input)) {
            const cp = ch.codePointAt(0);
            if (!cp) continue;
            if (isHan(cp)) totalUnits += COST_HAN;
            else if (isDigit(cp)) totalUnits += COST_DIGIT;
            else if (isLatin(cp)) totalUnits += COST_LATIN;
            else if (isUnderscore(cp)) totalUnits += COST_UNDER;
        }

        const out: string[] = [];
        let used = 0;

        for (const ch of Array.from(input)) {
            const cp = ch.codePointAt(0);
            if (!cp) continue;
            let picked: string | null = null;
            let cost = 0;

            if (isHan(cp)) {
                picked = ch;
                cost = COST_HAN;
            } else if (isDigit(cp)) {
                picked = foldFullwidth ? toHalfwidth(ch) : ch;
                cost = COST_DIGIT;
            } else if (isLatin(cp)) {
                picked = foldFullwidth ? toHalfwidth(ch) : ch;
                cost = COST_LATIN;
            } else if (isUnderscore(cp)) {
                picked = foldFullwidth ? toHalfwidth(ch) : ch;
                cost = COST_UNDER;
            }

            if (picked) {
                if (used + cost > MAX_UNITS) break;
                if (caseMode === 'upper') picked = picked.toUpperCase();
                else if (caseMode === 'lower') picked = picked.toLowerCase();
                out.push(picked);
                used += cost;
            }
        }

        const truncated = used < totalUnits;
        return truncated && useDots ? `${out.join('')}...` : out.join('');
    }
}
