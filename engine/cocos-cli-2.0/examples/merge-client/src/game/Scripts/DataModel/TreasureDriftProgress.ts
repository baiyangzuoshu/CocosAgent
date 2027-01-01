import type {
    TreasureDriftRewardConfig,
    TreasureDriftLevel,
    TreasureDriftPosition,
    TreasureDriftReward,
} from './TreasureDriftTypes';

export function isTreasureDriftInteger(value: number): boolean {
    return Number.isSafeInteger(value) && value >= 0;
}

function requireInteger(value: number, positive = false): void {
    if (!isTreasureDriftInteger(value) || (positive && value === 0)) {
        throw new Error('宝藏漂流配置包含非法整数');
    }
}

function copyRewards(rewards: readonly TreasureDriftReward[]): readonly TreasureDriftReward[] {
    return Object.freeze(
        rewards.map(reward => {
            requireInteger(reward.itemId, true);
            requireInteger(reward.count, true);
            return Object.freeze({ itemId: reward.itemId, count: reward.count });
        }),
    );
}

function copyLevels(levels: readonly TreasureDriftLevel[]): readonly TreasureDriftLevel[] {
    const result = levels
        .map(level => {
            requireInteger(level.round, true);
            requireInteger(level.score, true);
            return Object.freeze({ round: level.round, score: level.score, rewards: copyRewards(level.rewards) });
        })
        .sort((a, b) => a.round - b.round);
    if (result.some((level, index) => index > 0 && result[index - 1].round === level.round)) {
        throw new Error('宝藏漂流档位 round 重复');
    }
    return Object.freeze(result);
}

/** 有限档位的累计门槛与逐项奖励；完成全部配置档位后结束。 */
export default class TreasureDriftProgress {
    public readonly config: TreasureDriftRewardConfig;
    private readonly normalEnds: number[];

    public constructor(config: TreasureDriftRewardConfig) {
        if (typeof config.version !== 'string' || !config.version.trim()) throw new Error('宝藏漂流缺少配置版本');
        const normal = copyLevels(config.normal);
        if (normal.length === 0) throw new Error('宝藏漂流缺少普通奖励路线');
        this.config = Object.freeze({ version: config.version, normal });
        this.normalEnds = this.buildEnds(normal);
    }

    public getPosition(totalScore: number): TreasureDriftPosition {
        requireInteger(totalScore);
        const completedLevels = this.upperBound(this.normalEnds, totalScore);
        const finished = completedLevels === this.config.normal.length;
        const score = finished ? 0 : totalScore - (completedLevels > 0 ? this.normalEnds[completedLevels - 1] : 0);
        const target = finished ? 0 : this.config.normal[completedLevels].score;
        return Object.freeze({ totalScore, completedLevels, level: completedLevels + 1, score, target, finished });
    }

    public getLevel(level: number): TreasureDriftLevel | undefined {
        if (!Number.isSafeInteger(level) || level < 1) return undefined;
        return this.config.normal[level - 1];
    }

    public getRewards(fromScore: number, toScore: number): readonly TreasureDriftReward[] {
        const from = this.getPosition(fromScore).completedLevels;
        const to = this.getPosition(toScore).completedLevels;
        if (to <= from) return Object.freeze([]);
        const rewards: TreasureDriftReward[] = [];
        const totals = new Map<number, number>();
        this.config.normal.slice(from, to).forEach((level: TreasureDriftLevel): void => {
            level.rewards.forEach((reward: TreasureDriftReward): void => {
                // 累计值仅用于安全整数校验，相同道具仍保留各自的展示项。
                const count = (totals.get(reward.itemId) || 0) + reward.count;
                requireInteger(count);
                totals.set(reward.itemId, count);
                rewards.push(reward);
            });
        });
        return Object.freeze(rewards);
    }

    private buildEnds(levels: readonly TreasureDriftLevel[]): number[] {
        let total = 0;
        return levels.map(level => {
            total += level.score;
            requireInteger(total);
            return total;
        });
    }

    private upperBound(ends: number[], score: number): number {
        let low = 0;
        let high = ends.length;
        while (low < high) {
            const middle = low + Math.floor((high - low) / 2);
            if (ends[middle] <= score) low = middle + 1;
            else high = middle;
        }
        return low;
    }
}
