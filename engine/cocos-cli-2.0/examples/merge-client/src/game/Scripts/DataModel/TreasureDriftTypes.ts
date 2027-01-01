/** 客户端领域结构；正式协议/生成表在 DataModel 边界转换，不能直接当作服务端协议。 */
export interface TreasureDriftReward {
    readonly itemId: number;
    readonly count: number;
}

export const TreasureDriftEndReason = {
    Completed: 'completed',
    Expired: 'expired',
} as const;

export type TreasureDriftEndReason = (typeof TreasureDriftEndReason)[keyof typeof TreasureDriftEndReason];

export interface TreasureDriftEndedData {
    readonly reason: TreasureDriftEndReason;
    /** 提示所属的当前排期；手动查看结果时可省略。 */
    readonly season?: number;
    /** season_end 属于上一期，确认后不能结束当前活动。 */
    readonly previousSeason?: boolean;
}

export interface TreasureDriftLevel {
    readonly round: number;
    readonly score: number;
    readonly rewards: readonly TreasureDriftReward[];
}

export interface TreasureDriftRewardConfig {
    readonly version: string;
    readonly normal: readonly TreasureDriftLevel[];
}

export interface TreasureDriftPosition {
    readonly totalScore: number;
    readonly completedLevels: number;
    readonly level: number;
    readonly score: number;
    readonly target: number;
    readonly finished: boolean;
}

export interface TreasureDriftGate {
    readonly popupIdle: boolean;
}

export const TreasureDriftPhase = {
    Progress: 'progress',
    Rewards: 'rewards',
} as const;

export type TreasureDriftPhase = (typeof TreasureDriftPhase)[keyof typeof TreasureDriftPhase];

export interface TreasureDriftPresentation {
    readonly token: number;
    readonly phase: TreasureDriftPhase;
    readonly from: TreasureDriftPosition;
    readonly to: TreasureDriftPosition;
    readonly rewards: readonly TreasureDriftReward[];
}
