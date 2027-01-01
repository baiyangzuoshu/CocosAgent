import {
    BakingContestMatchState,
    BakingContestPhase,
    type BakingContestDisplayPlayer,
    type BakingContestMilestone,
    type BakingContestPlayer,
    type BakingContestReward,
    type BakingContestSnapshot,
} from './BakingContestTypes';

export interface BakingContestInfoContext {
    readonly activityId: number;
    readonly season: number;
    readonly selfRoleId: number;
    readonly startTime: number;
    readonly endTime: number;
    readonly endTag: number;
}

export function bakingRecord(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('法棍大赛消息格式无效');
    return value as Record<string, unknown>;
}
export function bakingInteger(value: unknown, minimum = 0): number {
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum)
        throw new Error('法棍大赛数值无效');
    return value;
}
function list(value: unknown): unknown[] {
    if (!Array.isArray(value)) throw new Error('法棍大赛数组无效');
    return value;
}
function text(value: unknown): string {
    if (typeof value !== 'string') throw new Error('法棍大赛文本无效');
    return value;
}
export function parseBakingContestMatchId(value: unknown): string {
    const id = text(value);
    if (!/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id)) {
        throw new Error('法棍大赛正式比赛编号无效');
    }
    return id;
}
export function parseBakingContestMatchState(value: unknown): BakingContestMatchState {
    const state = bakingInteger(value ?? 0, 1);
    if (state > BakingContestMatchState.ResultConfirmed) throw new Error('法棍大赛状态无效');
    return state as BakingContestMatchState;
}
export function bakingPhase(state: BakingContestMatchState, endTag: number): BakingContestPhase {
    switch (state) {
        case BakingContestMatchState.Ready:
            return BakingContestPhase.Matched;
        case BakingContestMatchState.Racing:
            return BakingContestPhase.Racing;
        case BakingContestMatchState.Settling:
            return BakingContestPhase.Settling;
        case BakingContestMatchState.ResultPending:
            return BakingContestPhase.RoundEnd;
        case BakingContestMatchState.ResultConfirmed:
            return endTag === 1 ? BakingContestPhase.Completed : BakingContestPhase.Rest;
        default:
            return endTag === 1 ? BakingContestPhase.Completed : BakingContestPhase.Ready;
    }
}

export function parseBakingContestPlayers(value: unknown, selfRoleId: number): readonly BakingContestPlayer[] {
    const players = list(value)
        .map((entry: unknown): BakingContestPlayer => {
            const player = bakingRecord(entry);
            const slotId = bakingInteger(player['id'], 1);
            const playerKind = bakingInteger(player['player_kind'] ?? 0, 1);
            const teamId = bakingInteger(player['team_id'], 1);
            if (slotId > 4 || playerKind > 2 || teamId !== (slotId <= 2 ? 1 : 2) || (slotId === 1 && playerKind !== 1))
                throw new Error('法棍大赛玩家位置或类型无效');
            return {
                slotId,
                playerKind,
                roleId: slotId === 1 ? selfRoleId : -slotId,
                name: slotId === 1 ? '你' : slotId === 2 ? '队友' : `对手${slotId - 2}`,
                avatar: text(player['avatar'] ?? ''),
                team: teamId - 1,
                score: bakingInteger(player['score'] ?? 0),
            };
        })
        .sort((left, right) => left.slotId - right.slotId);
    if (new Set(players.map(player => player.slotId)).size !== players.length) throw new Error('法棍大赛重复位置');
    return players;
}
export function validateBakingContestRoster(
    players: readonly BakingContestPlayer[],
    state: BakingContestMatchState,
): void {
    if (players.length !== 4) throw new Error('法棍大赛需要四个位置');
    const emptyRest =
        state === BakingContestMatchState.ResultConfirmed &&
        players.slice(1).every(player => player.score === 0 && player.avatar === '');
    players.forEach(player => {
        const matched =
            player.slotId === 1 ||
            (!emptyRest &&
                (state >= BakingContestMatchState.Ready ||
                    (player.slotId === 2 && state >= BakingContestMatchState.PartnerReady)));
        if (
            (!matched && (player.score !== 0 || player.avatar !== '')) ||
            (state < BakingContestMatchState.Racing && player.score !== 0)
        ) {
            throw new Error('法棍大赛匹配状态与人员不一致');
        }
    });
    for (let team = 0; team < 2; team++) {
        if (
            !Number.isSafeInteger(
                players.filter(player => player.team === team).reduce((sum, player) => sum + player.score, 0),
            )
        ) {
            throw new Error('法棍大赛团队分数超出范围');
        }
    }
}
export function parseBakingContestRewards(value: unknown): readonly BakingContestReward[] {
    return list(value).map((entry: unknown): BakingContestReward => {
        const reward = bakingRecord(entry);
        return { itemId: bakingInteger(reward['id'], 1), count: bakingInteger(reward['num'], 1) };
    });
}
export function parseBakingContestMilestones(value: unknown): readonly BakingContestMilestone[] {
    const milestones = list(value)
        .map((entry: unknown): BakingContestMilestone => {
            const item = bakingRecord(entry);
            const detailType = bakingInteger(item['detail_type'] ?? 0);
            const received = bakingInteger(item['received'] ?? 0);
            const rewards = parseBakingContestRewards(item['reward'] ?? []);
            const document = text(item['document'] ?? '');
            const res = bakingInteger(item['res'] ?? 0);
            if (
                detailType > 3 ||
                received > 1 ||
                !rewards.length ||
                (res > 0 && !document) ||
                (detailType === 1 && rewards.length !== 1)
            ) {
                throw new Error('法棍大赛奖励展示配置无效');
            }
            return {
                id: bakingInteger(item['id'], 1),
                hats: bakingInteger(item['score'], 1),
                res,
                document,
                detailType,
                received: received === 1,
                rewards,
            };
        })
        .sort((left, right) => left.hats - right.hats);
    if (
        new Set(milestones.map(item => item.id)).size !== milestones.length ||
        milestones.some((item, index) => index > 0 && item.hats <= milestones[index - 1].hats)
    ) {
        throw new Error('法棍大赛奖励档位重复');
    }
    return milestones;
}
export function parseBakingContestDisplayPlayers(
    value: unknown,
    players: readonly BakingContestPlayer[],
): readonly BakingContestDisplayPlayer[] {
    const display = list(value)
        .map((entry: unknown): BakingContestDisplayPlayer => {
            const item = bakingRecord(entry);
            const slotId = bakingInteger(item['id'], 1);
            const score = bakingInteger(item['score'] ?? 0);
            const player = players.find(candidate => candidate.slotId === slotId);
            if (!player || score > player.score) throw new Error('法棍大赛显示分数越界');
            return { slotId, score };
        })
        .sort((left, right) => left.slotId - right.slotId);
    if (display.length !== 4 || new Set(display.map(item => item.slotId)).size !== 4)
        throw new Error('法棍大赛显示位置不完整');
    return display;
}

/** Restore Proto3 defaults at the boundary. Activity time and identity come from ActivityGet. */
export function parseBakingContestInfo(value: unknown, context: BakingContestInfoContext): BakingContestSnapshot {
    const data = bakingRecord(value);
    const matchState = parseBakingContestMatchState(data['match_state']);
    const matchId =
        matchState >= BakingContestMatchState.Racing
            ? parseBakingContestMatchId(data['match_id'])
            : text(data['match_id'] ?? '');
    if (matchState < BakingContestMatchState.Racing && matchId !== '') throw new Error('准备阶段不应有正式比赛编号');
    const players = parseBakingContestPlayers(data['players'] ?? [], context.selfRoleId);
    validateBakingContestRoster(players, matchState);
    const milestones = parseBakingContestMilestones(data['rewards'] ?? []);
    const hats = bakingInteger(data['medals'] ?? 0);
    if (!milestones.length || hats > getBakingContestTargetHats(milestones)) throw new Error('法棍大赛勋章或档位无效');
    const snapshot: BakingContestSnapshot = {
        ...context,
        matchId,
        matchState,
        phase: bakingPhase(matchState, context.endTag),
        hats,
        round: bakingInteger(data['round'], 1),
        targetScore: bakingInteger(data['target_score'], 1),
        winMedals: bakingInteger(data['win'] ?? 0),
        mvpMedals: bakingInteger(data['mvp'] ?? 0),
        players,
        milestones,
        displayPlayers: parseBakingContestDisplayPlayers(data['display_players'] ?? [], players),
    };
    if (matchState !== BakingContestMatchState.ResultPending || data['result'] === undefined) return snapshot;
    const result = parseBakingContestResult(data['result'], snapshot);
    if (
        result.hats !== snapshot.hats ||
        result.targetScore !== snapshot.targetScore ||
        result.players.some(player => {
            const current = snapshot.players.find(item => item.slotId === player.slotId);
            return !current || current.playerKind !== player.playerKind || current.score !== player.score;
        })
    )
        throw new Error('法棍大赛面板与结算结果不一致');
    return result;
}

export function parseBakingContestResult(value: unknown, previous: BakingContestSnapshot): BakingContestSnapshot {
    const data = bakingRecord(value);
    const matchId = parseBakingContestMatchId(data['match_id']);
    if (matchId !== previous.matchId) throw new Error('法棍大赛结果不属于当前比赛');
    const players = parseBakingContestPlayers(data['players'] ?? [], previous.selfRoleId);
    validateBakingContestRoster(players, BakingContestMatchState.ResultPending);
    const winner = bakingInteger(data['winner'], 1);
    const mvp = bakingInteger(data['mvp_id'] ?? 0);
    const winHatGain = bakingInteger(data['win_medals_add'] ?? 0);
    const mvpHatGain = bakingInteger(data['mvp_medals_add'] ?? 0);
    const hatGain = bakingInteger(data['medals_add'] ?? 0);
    const hats = bakingInteger(data['medals'] ?? 0);
    const endTag = bakingInteger(data['end_tag'] ?? 0);
    if (
        winner > 2 ||
        mvp > 2 ||
        endTag > 1 ||
        winHatGain + mvpHatGain !== hatGain ||
        (winner === 2 && (mvp !== 0 || hatGain !== 0)) ||
        (mvp !== 1 && mvpHatGain !== 0) ||
        hats < hatGain ||
        hats < previous.hats
    ) {
        throw new Error('法棍大赛终局或勋章分配无效');
    }
    const awarded = parseBakingContestMilestones(data['rewards'] ?? []);
    if (awarded.some(item => !item.received || !previous.milestones.some(stage => stage.id === item.id))) {
        throw new Error('法棍大赛到账档位无效');
    }
    const milestones = previous.milestones.map(stage => awarded.find(item => item.id === stage.id) ?? stage);
    if (hats > getBakingContestTargetHats(milestones)) throw new Error('法棍大赛勋章超出目标');
    const items = parseBakingContestRewards(data['show_items'] ?? []);
    return {
        ...previous,
        matchId,
        matchState: BakingContestMatchState.ResultPending,
        phase: BakingContestPhase.RoundEnd,
        players,
        milestones,
        hats,
        endTag: Math.max(previous.endTag, endTag),
        targetScore: bakingInteger(data['target_score'], 1),
        round: bakingInteger(data['round'], 1),
        settlement: {
            id: matchId,
            won: winner === 1,
            mvpRoleId: mvp === 1 ? previous.selfRoleId : mvp === 2 ? -2 : 0,
            hatGain,
            winHatGain,
            mvpHatGain,
            nextRound: bakingInteger(data['next_round'], 1),
        },
        pendingReward: items.length ? { id: matchId, items } : undefined,
    };
}

export function getBakingContestTargetHats(milestones: readonly Pick<BakingContestMilestone, 'hats'>[]): number {
    return milestones.reduce((target, item) => Math.max(target, item.hats), 0);
}
export function getBakingContestTeams(snapshot: Pick<BakingContestSnapshot, 'players'>): readonly [number, number] {
    const totals = snapshot.players.reduce<[number, number]>(
        (result, player) => {
            result[player.team] += player.score;
            return result;
        },
        [0, 0],
    );
    return totals;
}
export function getBakingContestCakeStage(score: number, target: number): number {
    return target > 0 ? Math.min(5, Math.max(0, Math.floor((score / target) * 5))) : 0;
}
