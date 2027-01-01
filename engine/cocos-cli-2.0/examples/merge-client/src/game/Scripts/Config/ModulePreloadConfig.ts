import type ModulePreloadService from '../Manager/ModulePreloadService';
import CardCollectPreloadProvider from '../UI/CardCollect/CardCollectPreloadProvider';
import CoinRacePreloadProvider from '../UI/CoinRace/CoinRacePreloadProvider';
import MatchPairsPreloadProvider from '../UI/MatchPairs/MatchPairsPreloadProvider';
import RealPersonPkPreloadProvider from '../UI/RealPersonPk/RealPersonPkPreloadProvider';

export function initializeModulePreloads(service: ModulePreloadService): void {
    service.register(new CardCollectPreloadProvider());
    service.register(new RealPersonPkPreloadProvider());
    service.register(new CoinRacePreloadProvider());
    service.register(new MatchPairsPreloadProvider());
}
