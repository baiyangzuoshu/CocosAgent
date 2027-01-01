import { chipsets, phoneModels } from '../Config/DeviceCatalog';

export interface DeviceInfo {
    brand?: string;
    model?: string;
    cpu?: string;
    memoryMB?: number;
    modelLevel?: number;
}

const tiers = ['LOW', 'MIDDLE', 'HIGH'] as const;

export interface DevicePerformance {
    score: number;
    tier: (typeof tiers)[number];
    source: 'model' | 'soc' | 'wechat';
    limits: string[];
    soc?: string;
    cores?: number;
    cpuMHz?: number;
    gpuMHz?: number;
    sampleMemoryMB?: number;
}

// WeChat modelLevel runs from high (1) to low (3). Values are catalog medians, not raw benchmarkLevel.
const wechatSamples = [
    { cpu: 86, gpu: 77 },
    { cpu: 67, gpu: 55 },
    { cpu: 49, gpu: 24 },
];

function key(value = ''): string {
    return value.toLowerCase().replace(/[\s_-]/g, '');
}

function benchmarkScore(raw: number, anchor: number): number {
    return Math.min(100, Math.round(100 * Math.sqrt(raw / anchor)));
}

function rank(value: number, middle: number, high: number): number {
    return value < middle ? 0 : value < high ? 1 : 2;
}

export function assessDevice(info: DeviceInfo): DevicePerformance | undefined {
    const cpu = key(info.cpu).replace(/^(qualcommtechnologies,?inc\.?|qualcomm|mediatek|samsung|apple|hisilicon)/, '');
    const reportedChip = chipsets.find(row => row[1].includes(cpu));
    const label = key(info.model).replace(/^(samsung|apple)/, '');
    const model = /iphone\d+,\d+/.exec(label)?.[0] ?? label;
    const brand = key(info.brand);
    const matches = (name: string): typeof phoneModels =>
        phoneModels.filter(row => row[0].includes(name) && (!reportedChip || row[1] === reportedChip[0]));
    let candidates = matches(model);
    if (!candidates.length && brand && model.startsWith(brand)) candidates = matches(model.slice(brand.length));

    // A shared Android code can identify a chip without identifying a unique RAM configuration.
    const phone = candidates.length === 1 ? candidates[0] : undefined;
    const soc = candidates[0]?.[1];
    const chip =
        reportedChip ??
        (soc && candidates.every(row => row[1] === soc) ? chipsets.find(row => row[0] === soc) : undefined);
    const sample = wechatSamples[(info.modelLevel ?? 0) - 1];
    if (!chip && !sample) return undefined;

    const apple = chip?.[0].startsWith('A');
    const cpuScore = chip ? benchmarkScore(phone?.[3] ?? chip[5], apple ? 950000 : 1400000) : sample.cpu;
    const gpuScore = chip ? benchmarkScore(phone?.[4] ?? chip[6], apple ? 1450000 : 2000000) : sample.gpu;
    const sampleMemoryMB = phone ? phone[2] * 1024 : undefined;
    const memoryMB = info.memoryMB ?? sampleMemoryMB;
    const ramScore = memoryMB === undefined ? 50 : Math.min(100, Math.round((memoryMB * 100) / 8192));
    const cores = chip?.[2] || undefined;
    const adjustedCpu = cores && cores <= 4 ? cpuScore * 0.85 : cpuScore;
    // WeChat's sandbox quota is not the free storage of the phone.
    const storageScore = 50;
    const score = (adjustedCpu * 40 + gpuScore * 35 + ramScore * 20 + storageScore * 5) / 100;
    const totalRank = rank(score, 45, 75);
    const cpuRank = rank(adjustedCpu, 45, 65);
    const gpuRank = rank(gpuScore, 30, 55);
    const ramRank = rank(ramScore, 44, 69);
    const finalRank = Math.min(totalRank, cpuRank, gpuRank, ramRank);
    const limits: string[] = [];
    if (finalRank < totalRank) {
        if (cpuRank === finalRank) limits.push('CPU');
        if (gpuRank === finalRank) limits.push('GPU');
        if (ramRank === finalRank) limits.push('内存');
    }
    return {
        score,
        tier: tiers[finalRank],
        source: phone ? 'model' : chip ? 'soc' : 'wechat',
        limits,
        soc: chip?.[0],
        cores,
        cpuMHz: chip?.[3] || undefined,
        gpuMHz: chip?.[4] || undefined,
        sampleMemoryMB,
    };
}
