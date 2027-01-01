import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { ModelName, ServiceName } from '../../Config/Constant';
import { ActivityType } from '../../Config/UIName';
import type DataManager from '../../Manager/DataManager';
import ActivityDataModel from '../ActivityDataModel';
import BakingContestDataModel from '../BakingContestDataModel';
import CardCollectDataModel from '../CardCollectDataModel';
import CoinRaceDataModel from '../CoinRaceDataModel';
import CommonNotifyDataModel from '../CommonNotifyDataModel';
import EnergyCarnivalDataModel from '../EnergyCarnivalDataModel';
import GameDataModel from '../GameDataModel';
import GameMistDataModel from '../GameMistDataModel';
import { GiftBubbleDataModel, GiftDataModel, GiftRealDataModel, SevenDataModel } from '../GiftDataModel';
import GuideDataModel from '../GuideDataModel';
import LegacyApiAdapter from '../Api/LegacyApiAdapter';
import LoginDataModel from '../LoginDataModel';
import MapDataModel from '../MapDataModel';
import MatchPairsDataModel from '../MatchPairsDataModel';
import MistDataModel from '../MistDataModel';
import MistPackDataModel from '../MistPackDataModel';
import RealPersonPkDataModel from '../RealPersonPkDataModel';
import SeasonDataModel from '../SeasonDataModel';
import ShareDataModel from '../ShareDataModel';
import ShopDataModel from '../ShopDataModel';
import SignDataModel from '../SignDataModel';
import StepPeakDataModel from '../StepPeakDataModel';
import TaskDataModel from '../TaskDataModel';
import TreasureDriftDataModel from '../TreasureDriftDataModel';
import WalletFrenzyDataModel from '../WalletFrenzyDataModel';
import NetConfig from '../../Config/NetConfig';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { NetManager } from '../../Net/NetManager';
import type RedPointManager from '../../../FrameWork/manager/RedPointManager';

export function initializeLoginDataModel(dataManager: DataManager): LoginDataModel {
    const legacyApiAdapter = LegacyApiAdapter.getInstance();
    legacyApiAdapter.clearPendingRequests();
    NetManager.getInstance().closeBinarySocket();
    HttpManager.setToken('');
    dataManager.resetModels();
    NetConfig.getInstance().clear();
    ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).reset();
    LegacyApiAdapter.registerSocketProtocols();

    const loginModel = new LoginDataModel();
    dataManager.registerDataModel(ModelName.LoginData, loginModel);
    return loginModel;
}

/** Gameplay models read table data during construction. Register them after login resources are ready. */
export function initializeDataModels(dataManager: DataManager): void {
    const mapDataModel = new MapDataModel();
    dataManager.registerDataModel(ModelName.MapData, mapDataModel);
    dataManager.registerDataModel(ModelName.ShopData, new ShopDataModel());
    dataManager.registerDataModel(ModelName.TaskData, new TaskDataModel(() => mapDataModel));

    const matchPairsDataModel = new MatchPairsDataModel();
    const bakingContestDataModel = new BakingContestDataModel();
    dataManager.registerDataModel(ModelName.BakingContestData, bakingContestDataModel);
    dataManager.registerDataModel(ModelName.MatchPairsData, matchPairsDataModel);
    const treasureDriftDataModel = new TreasureDriftDataModel();
    dataManager.registerDataModel(ModelName.TreasureDriftData, treasureDriftDataModel);
    const stepPeakDataModel = new StepPeakDataModel();
    dataManager.registerDataModel(ModelName.StepPeakData, stepPeakDataModel);
    const coinRaceDataModel = new CoinRaceDataModel();
    dataManager.registerDataModel(ModelName.CoinRaceData, coinRaceDataModel);
    const realPersonPkDataModel = new RealPersonPkDataModel();
    dataManager.registerDataModel(ModelName.RealPersonPkData, realPersonPkDataModel);
    const cardCollectDataModel = new CardCollectDataModel();
    dataManager.registerDataModel(ModelName.CardCollectData, cardCollectDataModel);
    const giftBubbleDataModel = new GiftBubbleDataModel();
    dataManager.registerDataModel(ModelName.GiftBubbleData, giftBubbleDataModel);
    // 礼包读取活动 8 和 20 的独立排期，结算由各自棋盘处理。
    const mistPackDataModel = new MistPackDataModel(() => dataManager.getModel<ActivityDataModel>(ModelName.ActivityData));
    dataManager.registerDataModel(ModelName.MistPackData, mistPackDataModel);
    const mistDataModel = new MistDataModel();
    dataManager.registerDataModel(ModelName.MistData, mistDataModel);
    const mist2DataModel = new MistDataModel(ActivityType.MistBoard2);
    dataManager.registerDataModel(ModelName.Mist2Data, mist2DataModel);
    dataManager.registerDataModel(ModelName.GameData, new GameDataModel());
    dataManager.registerDataModel(ModelName.GameMistData, new GameMistDataModel());
    dataManager.registerDataModel(ModelName.SignData, new SignDataModel());
    dataManager.registerDataModel(ModelName.ShareData, new ShareDataModel());
    const giftDataModel = new GiftDataModel();
    dataManager.registerDataModel(ModelName.GiftData, giftDataModel);
    dataManager.registerDataModel(ModelName.SevenData, new SevenDataModel());
    dataManager.registerDataModel(ModelName.GiftRealData, new GiftRealDataModel());
    const seasonDataModel = new SeasonDataModel();
    dataManager.registerDataModel(ModelName.SeasonData, seasonDataModel);
    dataManager.registerDataModel(ModelName.GuideData, new GuideDataModel());
    const walletFrenzyDataModel = new WalletFrenzyDataModel();
    dataManager.registerDataModel(ModelName.WalletFrenzy, walletFrenzyDataModel);
    const energyCarnivalDataModel = new EnergyCarnivalDataModel();
    dataManager.registerDataModel(ModelName.EnergyCarnival, energyCarnivalDataModel);
    dataManager.registerDataModel(ModelName.CommonNotifyDataModel, new CommonNotifyDataModel());

    const activityModelEntries = [
        [ActivityType.BakingContest, bakingContestDataModel],
        [ActivityType.MatchPairs, matchPairsDataModel],
        [ActivityType.TreasureDrift, treasureDriftDataModel],
        [ActivityType.StepPeak, stepPeakDataModel],
        [ActivityType.CoinRace, coinRaceDataModel],
        [ActivityType.GiftBubble, giftBubbleDataModel],
        [ActivityType.MistBoard, mistDataModel],
        [ActivityType.MistBoard2, mist2DataModel],
        [ActivityType.MistPack, mistPackDataModel],
        [ActivityType.CardCollect, cardCollectDataModel],
        [ActivityType.RealPersonPk, realPersonPkDataModel],
        [ActivityType.Season, seasonDataModel],
        [ActivityType.WalletFrenzy, walletFrenzyDataModel],
        [ActivityType.EnergyCarnival, energyCarnivalDataModel],
    ] as const;
    dataManager.registerDataModel(ModelName.ActivityData, new ActivityDataModel(activityModelEntries));
}
