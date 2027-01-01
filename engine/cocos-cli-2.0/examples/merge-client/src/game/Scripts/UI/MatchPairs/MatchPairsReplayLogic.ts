import { type roleLotteryData, type roleLotteryRemoveData } from '../../Config/types';

/** 数据来源（由 Data 实现，便于单测注入假数据） */
export interface IMatchPairsRoundDataSource {
    getRoundClearData(round: number): number;
    getRoundBuyBallData(round: number): number;
    getRoundData(round: number): roleLotteryData | null;
    getPutBallData(round: number): number[];
    getRoundMapData(round: number): Map<number, number>;
    getRoundLuckyColorData(round: number): number[];
    getRoundRemoveData(round: number): roleLotteryRemoveData[];
}

/** 一轮回放的有序步骤（纯数据，不含任何引擎 API） */
export type MatchPairsPlaybackStep =
    | { kind: 'buyBall'; num: number }
    | { kind: 'putBall'; newPut: number[]; mapAfter: Map<number, number> }
    | { kind: 'luckyColor'; positions: number[] }
    | { kind: 'eliminate'; removes: roleLotteryRemoveData[]; mapAfter: Map<number, number> }
    | { kind: 'clear'; number: number };

export default class MatchPairsReplayLogic {
    private constructor() {}
    /**
     * 按协议顺序生成一轮回放步骤：补球 → 幸运色 → 消除 → 清台占位。
     * 无轮次数据时返回 null。
     */
    public static buildRoundSteps(round: number, src: IMatchPairsRoundDataSource): MatchPairsPlaybackStep[] | null {
        if (!src.getRoundData(round)) {
            return null;
        }

        return [
            {
                kind: 'buyBall',
                num: src.getRoundBuyBallData(round),
            },
            {
                kind: 'putBall',
                newPut: src.getPutBallData(round),
                mapAfter: src.getRoundMapData(round),
            },
            {
                kind: 'luckyColor',
                positions: src.getRoundLuckyColorData(round),
            },
            {
                kind: 'eliminate',
                removes: src.getRoundRemoveData(round),
                mapAfter: src.getRoundMapData(round),
            },
            {
                kind: 'clear',
                number: src.getRoundClearData(round),
            },
        ];
    }
}
