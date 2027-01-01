import { __MINIGAME_STD_MINA__ } from '../../sdk/hlddz-sdk';
import type { DeviceInfo } from './DevicePerformance';

interface WeChatDevice extends DeviceInfo {
    platform?: string;
    system?: string;
    mobile: boolean;
    benchmarkLevel?: number;
    gpuRenderer?: string;
}

declare const wx: {
    getDeviceInfo?: () => unknown;
    getSystemInfoSync?: () => unknown;
    getDeviceBenchmarkInfo?: (options: {
        success: (result: unknown) => void;
        fail: () => void;
    }) => void | Promise<unknown>;
};

function optional<T>(read: () => T): T | undefined {
    try {
        return read();
    } catch {
        return undefined;
    }
}

function field(data: unknown, key: string): unknown {
    if (!data || typeof data !== 'object') return undefined;
    return optional(() => (data as Record<string, unknown>)[key]);
}

function text(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const result = value.trim().replace(/[\r\n\t]+/g, ' ');
    return result && !/^(unknown|null|undefined)$/i.test(result) ? result.slice(0, 100) : undefined;
}

function positiveInteger(value: unknown, max = Number.MAX_SAFE_INTEGER): number | undefined {
    if (typeof value === 'string' && /^\d+$/.test(value.trim())) value = Number(value);
    return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= max ? value : undefined;
}

function readRenderer(): string | undefined {
    if (!cc.game || cc.game.renderType !== cc.game.RENDER_TYPE_WEBGL) return undefined;
    const gl = cc.game.canvas?.getContext('webgl');
    if (!gl) return undefined;
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    return text(gl.getParameter(debug?.['UNMASKED_RENDERER_WEBGL'] ?? gl.RENDERER));
}

async function readBenchmark(): Promise<unknown> {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
        const query = wx['getDeviceBenchmarkInfo'];
        if (typeof query !== 'function') return undefined;
        return await new Promise<unknown>(resolve => {
            const fail = (): void => resolve(undefined);
            timeout = setTimeout(fail, 1000);
            const pending = query.call(wx, { 'success': resolve, 'fail': fail });
            if (pending) void pending.then(resolve, fail);
        });
    } catch {
        return undefined;
    } finally {
        if (timeout !== undefined) clearTimeout(timeout);
    }
}

export async function readWeChatDevice(): Promise<WeChatDevice | undefined> {
    const wechatGame = typeof cc.sys.WECHAT_GAME === 'number' && cc.sys.platform === cc.sys.WECHAT_GAME;
    if (!__MINIGAME_STD_MINA__ && !wechatGame) return undefined;
    if (typeof wx === 'undefined') return undefined;

    const data = optional(() => wx['getDeviceInfo']?.());
    const model = text(field(data, 'model'));
    const legacy = !model || /^iphone$/i.test(model) ? optional(() => wx['getSystemInfoSync']?.()) : undefined;
    const readText = (key: string): string | undefined => text(field(data, key)) ?? text(field(legacy, key));
    const platform = readText('platform')?.toLowerCase();
    const mobile = platform ? ['ios', 'android', 'ohos'].includes(platform) : cc.sys.isMobile;
    const info: WeChatDevice = {
        platform,
        mobile,
        brand: readText('brand'),
        system: readText('system'),
        model: text(field(legacy, 'model')) ?? model,
        cpu: readText('cpuType'),
        memoryMB:
            positiveInteger(field(data, 'memorySize'), 131072) ?? positiveInteger(field(legacy, 'memorySize'), 131072),
        gpuRenderer: optional(readRenderer),
        benchmarkLevel:
            positiveInteger(field(data, 'benchmarkLevel')) ?? positiveInteger(field(legacy, 'benchmarkLevel')),
    };
    if (mobile) {
        const benchmark = await readBenchmark();
        info.benchmarkLevel = positiveInteger(field(benchmark, 'benchmarkLevel')) ?? info.benchmarkLevel;
        info.modelLevel = positiveInteger(field(benchmark, 'modelLevel'), 3);
    }
    return info;
}
