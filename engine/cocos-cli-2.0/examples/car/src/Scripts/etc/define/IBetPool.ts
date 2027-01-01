import type { IItemReward } from './IItemReward';

export interface IBetPool {
    id: number;
    hit: number;
    reward: IItemReward[];
}
