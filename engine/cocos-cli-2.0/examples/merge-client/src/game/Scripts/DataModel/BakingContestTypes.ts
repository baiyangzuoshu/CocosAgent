/** Wire states are server facts; local UI phases only project those facts. */
export const BakingContestMatchState = {
    Unknown: 0,
    Unmatched: 1,
    PartnerReady: 2,
    Ready: 3,
    Racing: 4,
    Settling: 5,
    ResultPending: 6,
    ResultConfirmed: 7,
} as const;
export type BakingContestMatchState = (typeof BakingContestMatchState)[keyof typeof BakingContestMatchState];

export interface BakingContestEntryData {
    readonly matchId: string;
    readonly matchState: BakingContestMatchState;
    readonly round: number;
    readonly showBanner: boolean; // 本次真实比分通过提示条件及冷却检查；缓存读取为false
    readonly players: readonly {
        readonly slotId: number; // 1自己、2队友、3/4对手
        readonly team: number; // 0己方、1对方
        readonly score: number; // 玩家真实积分
    }[];
}

export const BakingContestPhase = {
    Ready: 'ready',
    Matched: 'matched',
    Racing: 'racing',
    Settling: 'settling',
    RoundEnd: 'round_end',
    Rest: 'rest',
    Completed: 'completed',
    Expired: 'expired',
} as const;
export type BakingContestPhase = (typeof BakingContestPhase)[keyof typeof BakingContestPhase];

export const BakingContestEndReason = { Completed: 'completed', Expired: 'expired' } as const;
export type BakingContestEndReason = (typeof BakingContestEndReason)[keyof typeof BakingContestEndReason];
export interface BakingContestEndedData {
    readonly reason: BakingContestEndReason;
    readonly season?: number;
}
export interface BakingContestOpenRequest {
    readonly recovery?: boolean;
}

export const BakingContestDetailType = { Item: 1, Normal: 2, Chest: 3 } as const;
export const BakingContestRules = { maxBufferedMatches: 8, baguetteStages: 5 } as const;

export interface BakingContestReward {
    readonly itemId: number;
    readonly count: number;
}
export interface BakingContestPlayer {
    readonly slotId: number;
    readonly playerKind: number;
    /** UI identity only: the account for slot 1, negative position keys for slots 2..4. */
    readonly roleId: number;
    readonly name: string;
    readonly avatar: string;
    readonly team: number;
    readonly score: number;
}
export interface BakingContestDisplayPlayer {
    readonly slotId: number;
    readonly score: number;
}
export interface BakingContestMilestone {
    readonly id: number;
    readonly res: number;
    readonly document: string;
    readonly detailType: number;
    readonly received: boolean;
    readonly hats: number;
    readonly rewards: readonly BakingContestReward[];
}
export interface BakingContestSettlement {
    readonly id: string;
    readonly won: boolean;
    readonly mvpRoleId: number;
    readonly hatGain: number;
    readonly winHatGain: number;
    readonly mvpHatGain: number;
    readonly nextRound: number;
}
export interface BakingContestRewardBatch {
    readonly id: string;
    readonly items: readonly BakingContestReward[];
}

export interface BakingContestSnapshot {
    readonly activityId: number;
    readonly season: number;
    readonly startTime: number;
    readonly endTime: number;
    readonly selfRoleId: number;
    readonly matchId: string;
    readonly matchState: BakingContestMatchState;
    readonly phase: BakingContestPhase;
    readonly round: number;
    readonly hats: number;
    readonly endTag: number;
    readonly targetScore: number;
    readonly winMedals: number;
    readonly mvpMedals: number;
    readonly players: readonly BakingContestPlayer[];
    readonly displayPlayers: readonly BakingContestDisplayPlayer[];
    readonly milestones: readonly BakingContestMilestone[];
    readonly settlement?: BakingContestSettlement;
    /** Already granted by the server. This batch is only waiting for local presentation. */
    readonly pendingReward?: BakingContestRewardBatch;
}
export interface BakingContestWireDisplayPlayer {
    readonly 'id': number;
    readonly 'score': number;
}
export type BakingContestRequest =
    | Readonly<Record<string, never>>
    | { readonly 'match_kind': number }
    | { readonly 'match_id': string; readonly 'display_players'?: readonly BakingContestWireDisplayPlayer[] };

export const BakingContestPresentationPhase = { Scores: 'scores', Result: 'result', Hats: 'hats' } as const;
export type BakingContestPresentationPhase =
    (typeof BakingContestPresentationPhase)[keyof typeof BakingContestPresentationPhase];
export interface BakingContestPresentation {
    readonly token: number;
    readonly phase: BakingContestPresentationPhase;
    readonly from: BakingContestSnapshot;
    readonly to: BakingContestSnapshot;
}
export interface BakingContestPresentationGate {
    readonly popupIdle: boolean;
}
