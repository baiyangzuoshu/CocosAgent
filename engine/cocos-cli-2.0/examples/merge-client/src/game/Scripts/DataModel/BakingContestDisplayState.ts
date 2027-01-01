import {
    BakingContestMatchState,
    BakingContestPresentationPhase,
    type BakingContestDisplayPlayer,
    type BakingContestPresentation,
    type BakingContestSnapshot,
} from './BakingContestTypes';

interface DisplayedMatch {
    scores: readonly BakingContestDisplayPlayer[];
    resultSeen: boolean;
    resultShown: boolean;
}

/** Local completed animation cursors; only player scores are confirmed to CakeDisplay. */
export default class BakingContestDisplayState {
    private readonly matches = new Map<string, DisplayedMatch>();
    private hats: number;

    public constructor(snapshot: BakingContestSnapshot) {
        this.hats = snapshot.hats;
        this.observe(snapshot);
    }

    public observe(snapshot: BakingContestSnapshot): void {
        const entry = this.entry(snapshot);
        entry.scores = snapshot.players.map(player => ({
            slotId: player.slotId,
            score: Math.min(
                player.score,
                Math.max(
                    entry.scores.find(item => item.slotId === player.slotId)?.score ?? 0,
                    snapshot.displayPlayers.find(item => item.slotId === player.slotId)?.score ?? 0,
                ),
            ),
        }));
        if (snapshot.settlement && !entry.resultSeen) {
            entry.resultSeen = true;
            // No display_medals: the frozen actual increment determines this one result's start.
            this.hats = Math.min(this.hats, snapshot.hats - snapshot.settlement.hatGain);
        }
        if (snapshot.matchState === BakingContestMatchState.ResultConfirmed) {
            entry.resultShown = true;
            entry.scores = snapshot.players.map(player => ({ slotId: player.slotId, score: player.score }));
            this.hats = snapshot.hats;
        }
    }

    public target(snapshot: BakingContestSnapshot): BakingContestSnapshot {
        return snapshot;
    }

    public view(snapshot: BakingContestSnapshot): BakingContestSnapshot {
        const entry = this.entry(snapshot);
        return {
            ...snapshot,
            hats: this.hats,
            players: snapshot.players.map(player => ({
                ...player,
                score: Math.min(player.score, entry.scores.find(item => item.slotId === player.slotId)?.score ?? 0),
            })),
        };
    }

    public resultShown(snapshot: BakingContestSnapshot): boolean {
        return !snapshot.settlement || this.entry(snapshot).resultShown;
    }

    public complete(step: BakingContestPresentation): void {
        const entry = this.entry(step.to);
        switch (step.phase) {
            case BakingContestPresentationPhase.Scores:
                entry.scores = step.to.players.map(player => ({
                    slotId: player.slotId,
                    score: Math.max(player.score, entry.scores.find(item => item.slotId === player.slotId)?.score ?? 0),
                }));
                break;
            case BakingContestPresentationPhase.Result:
                entry.resultShown = true;
                break;
            case BakingContestPresentationPhase.Hats:
                this.hats = step.to.hats;
                break;
        }
    }

    private entry(snapshot: BakingContestSnapshot): DisplayedMatch {
        const key = snapshot.matchId || 'preparing';
        let entry = this.matches.get(key);
        if (!entry) {
            entry = { scores: snapshot.displayPlayers, resultShown: false, resultSeen: false };
            this.matches.set(key, entry);
            if (this.matches.size > 8) {
                const oldest = this.matches.keys().next();
                if (!oldest.done) this.matches.delete(oldest.value);
            }
        }
        return entry;
    }
}
