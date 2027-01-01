import {
    BakingContestMatchState,
    type BakingContestDisplayPlayer,
    type BakingContestReward,
    type BakingContestSnapshot,
} from './BakingContestTypes';

export type BakingContestResultPreviewMode = 'off' | 'selfMvp' | 'teammateMvp' | 'loss';

interface ResultPreviewOptions {
    readonly mode: BakingContestResultPreviewMode;
    readonly previous?: BakingContestSnapshot;
}

/** 只转换已收到的结算，保留原始快照供校验、Display 和真实结算确认使用。 */
export default class BakingContestResultPreview {
    private original?: BakingContestSnapshot;
    private projected?: BakingContestSnapshot;

    public hasResult(matchId: string): boolean {
        return !!matchId && this.original?.matchId === matchId;
    }

    public serverSnapshot(snapshot: BakingContestSnapshot): BakingContestSnapshot {
        const original = this.original;
        return original?.matchId === snapshot.matchId ? original : snapshot;
    }

    public project(snapshot: BakingContestSnapshot, options: ResultPreviewOptions): BakingContestSnapshot {
        if (snapshot.matchState !== BakingContestMatchState.ResultPending) return snapshot;
        if (this.hasResult(snapshot.matchId) && this.projected) {
            const previous = options.previous;
            return {
                ...this.projected,
                displayPlayers: snapshot.displayPlayers.map(player => ({
                    ...player,
                    score: Math.max(
                        player.score,
                        previous?.matchId === snapshot.matchId
                            ? (previous.displayPlayers.find(item => item.slotId === player.slotId)?.score ?? 0)
                            : 0,
                    ),
                })),
            };
        }
        const result = snapshot.settlement;
        if (!result || options.mode === 'off') return snapshot;
        const won = options.mode !== 'loss';
        const baseHats = snapshot.hats - result.hatGain;
        const maxHats = snapshot.milestones.reduce((total, stage) => Math.max(total, stage.hats), 0);
        const winHatGain = won ? Math.min(snapshot.winMedals, maxHats - baseHats) : 0;
        const mvpHatGain =
            options.mode === 'selfMvp' ? Math.min(snapshot.mvpMedals, maxHats - baseHats - winHatGain) : 0;
        const hatGain = winHatGain + mvpHatGain;
        const hats = baseHats + hatGain;
        const players = snapshot.players.map(player => ({ ...player }));
        const losingTeam = won ? 1 : 0;
        const losingScore = players
            .filter(player => player.team === losingTeam)
            .reduce((sum, player) => sum + player.score, 0);
        // 只增加最终分数；真实败局的对手可能已达标，提高展示目标避免回退已播积分。
        const targetScore = Math.max(snapshot.targetScore, losingScore + 1);
        const winnerSlot = options.mode === 'selfMvp' ? 1 : won ? 2 : 3;
        const winner = players.find(player => player.slotId === winnerSlot);
        const partner = players.find(player => player.team === winner?.team && player.slotId !== winnerSlot);
        if (!winner || !partner) throw new Error('本地结算预览缺少完整队伍');
        winner.score = Math.max(winner.score, partner.score + 1, targetScore - partner.score);
        const milestones = snapshot.milestones.map(stage => ({ ...stage, received: stage.hats <= hats }));
        const rewards = new Map<number, number>();
        milestones
            .filter(stage => stage.hats > baseHats && stage.hats <= hats)
            .forEach(stage => {
                stage.rewards.forEach(item => {
                    rewards.set(item.itemId, (rewards.get(item.itemId) ?? 0) + item.count);
                });
            });
        const items: BakingContestReward[] = Array.from(rewards, ([itemId, count]) => ({ itemId, count }));
        const projected: BakingContestSnapshot = {
            ...snapshot,
            players,
            targetScore,
            hats,
            milestones,
            settlement: { ...result, won, mvpRoleId: won ? winner.roleId : 0, hatGain, winHatGain, mvpHatGain },
            pendingReward: items.length ? { id: snapshot.matchId, items } : undefined,
        };
        return projected;
    }

    /** 只有宿主接受快照后才固定该局，迟到或无效的 Info 不得污染缓存。 */
    public accept(server: BakingContestSnapshot, projected: BakingContestSnapshot): void {
        if (server === projected || !server.settlement || this.hasResult(server.matchId)) return;
        this.original = server;
        this.projected = projected;
    }

    public serverDisplay(
        matchId: string,
        players: readonly BakingContestDisplayPlayer[],
    ): readonly BakingContestDisplayPlayer[] {
        const original = this.original;
        if (!original || original.matchId !== matchId) return players;
        return players.map(player => {
            const source = original.players.find(item => item.slotId === player.slotId);
            if (!source) throw new Error('本地结算预览显示位置无效');
            return { ...player, score: Math.min(player.score, source.score) };
        });
    }

    public clear(): void {
        this.original = undefined;
        this.projected = undefined;
    }
}
