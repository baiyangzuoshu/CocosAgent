type NumericKeyOf<T> = {
    [Key in keyof T]-?: T[Key] extends number | undefined ? Key : never;
}[keyof T];

export default class MathUtil {
    private constructor() {}

    /** 按最大余数法分配整数百分比，保证展示值合计为 100%。 */
    public static getIntegerPercentages(weights: number[]): number[] {
        const getValidWeight = (weight: number) => (isFinite(weight) ? Math.max(0, weight) : 0);
        const totalWeight = weights.reduce((sum, weight) => sum + getValidWeight(weight), 0);
        if (totalWeight <= 0) {
            return weights.map(() => 0);
        }

        const shares = weights.map((weight, index) => {
            const exactPercentage = (getValidWeight(weight) / totalWeight) * 100;
            const percentage = Math.floor(exactPercentage);
            return { index, percentage, remainder: exactPercentage - percentage };
        });
        const remaining = 100 - shares.reduce((sum, share) => sum + share.percentage, 0);
        const distributionOrder = shares.slice().sort((a, b) => b.remainder - a.remainder || a.index - b.index);
        for (let index = 0; index < remaining; index++) {
            distributionOrder[index].percentage += 1;
        }

        return shares.map(share => share.percentage);
    }

    /** 格式化倒计时，按天/小时、小时/分钟、分钟/秒三档显示。 */
    public static formatCountdown(seconds: number): string {
        const totalSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
        const day = Math.floor(totalSeconds / 86400);
        const hour = Math.floor((totalSeconds % 86400) / 3600);
        const minute = Math.floor((totalSeconds % 3600) / 60);
        const second = totalSeconds % 60;

        if (day > 0) {
            return `${day}天${hour}时`;
        }
        if (hour > 0) {
            return `${hour}时${minute}分`;
        }
        return `${minute}分${second}秒`;
    }

    /** 合并相同 id 的数据项，并累加指定字段；保留首次出现的顺序。 */
    public static reduceItem<T extends { id: number }, K extends NumericKeyOf<T>>(arr: T[], key: K): T[] {
        if (!Array.isArray(arr) || arr.length === 0) {
            return [];
        }

        const result: T[] = [];
        const itemMap = new Map<number, T>();

        for (const item of arr) {
            if (!item) continue;

            const itemId = Number(item['id']);
            const existing = itemMap.get(itemId);
            if (existing) {
                const currentValue = (existing[key] as number | undefined) ?? 0;
                const nextValue = (item[key] as number | undefined) ?? 0;
                Object.assign(existing, { [key]: currentValue + nextValue });
                continue;
            }

            const newItem = { ...item };
            itemMap.set(itemId, newItem);
            result.push(newItem);
        }

        return result;
    }
}
