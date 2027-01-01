import { UIManager } from '../../FrameWork/manager/UIManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { EventManager } from '../../FrameWork/manager/EventManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    ServiceName,
    BundleName,
    CardCollectAlbumUpgradeEnabled,
    NetType,
    BuildType,
    GuideTriggerOrderNoticeID,
    GuideTriggerMaxEnergyID,
    GuideTriggerFactoryID,
    GuideTriggerDailyTaskID,
    GuideTriggerDaySignID,
    GuideTriggerDaySignExtraID,
    GuideTriggerSeasonID,
    GuideTriggerSeasonSpecialTaskID,
    GuideTriggerPowerBuyID,
    Items,
    HttpRequestBlockedMessage,
    LayerZIndex,
    LevelLock,
    ModelName,
    OpenID,
    SoundID,
    UIGameGuideTable,
} from '../Config/Constant';
import {
    ActivityPopupItemPriority,
    ActivityType,
    createActivityPopupInstanceConfig,
    OpenUISoundPrefabName,
    type PopupInstanceConfig,
    UIName,
} from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { PlistConfig } from '../Config/PlistConfig';
import UITreasureDriftUICtrl from '../UI/TreasureDrift/UITreasureDriftUICtrl';
import UIBakingContestUICtrl, { type BakingContestViewResources } from '../UI/BakingContest/UIBakingContestUICtrl';
import UIBakingContestDescUICtrl from '../UI/BakingContest/UIBakingContestDescUICtrl';
import UIBakingContestStartUICtrl from '../UI/BakingContest/UIBakingContestStartUICtrl';
import UIBakingContestEndedUICtrl from '../UI/BakingContest/UIBakingContestEndedUICtrl';
import UIBakingContestWinUICtrl from '../UI/BakingContest/UIBakingContestWinUICtrl';
import type BakingContestDataModel from '../DataModel/BakingContestDataModel';
import type { BakingContestEndedData } from '../DataModel/BakingContestTypes';
import { ArtPath } from '../Config/ArtPath';
import UITreasureDriftEndedUICtrl from '../UI/TreasureDrift/UITreasureDriftEndedUICtrl';
import UIGiftStepUICtrl from '../UI/Gift/UIGiftStepUICtrl';
import UIMistPackUICtrl from '../UI/Gift/UIMistPackUICtrl';
import UIStepTipUICtrl from '../UI/Tip/UIStepTipUICtrl';
import type TreasureDriftDataModel from '../DataModel/TreasureDriftDataModel';
import type { TreasureDriftEndedData } from '../DataModel/TreasureDriftTypes';
import { NetManager } from '../Net/NetManager';
import { SocketReconnectStage } from '../Net/ReconnectNet';
import type GameDataModel from '../DataModel/GameDataModel';
import type MapDataModel from '../DataModel/MapDataModel';
import type TaskDataModel from '../DataModel/TaskDataModel';
import GameBoardEffect from '../Game/GameBoardEffect';
import TaskWork from '../Game/taskWork';
import PlayerManager from './PlayerManager';
import type { IJsonService } from '../Service/JsonService';
import SDKAdapter from '../SDKAdapter';
import ErrorMessage from '../ErrorMessage';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import UICommonActionTipUICtrl, { type UICommonActionTipData } from '../UI/Common/UICommonActionTipUICtrl';
import UICommonBuyTipUICtrl from '../UI/Common/UICommonBuyTipUICtrl';
import UICommonClaimUICtrl from '../UI/Common/UICommonClaimUICtrl';
import UINetLoadingUICtrl from '../UI/Net/UINetLoadingUICtrl';
import UICommonPopUICtrl from '../UI/Common/UICommonPopUICtrl';
import UICommonTipUICtrl, { type UICommonTipOptions } from '../UI/Common/UICommonTipUICtrl';
import UICommonUICtrl from '../UI/Common/UICommonUICtrl';
import UIDiamondBuyUICtrl from '../UI/Common/UIDiamondBuyUICtrl';
import UIDiamondTipUICtrl from '../UI/Common/UIDiamondTipUICtrl';
import UIPaySuccessCtrl from '../UI/Common/UIPaySuccessCtrl';
import UIPowerTipUICtrl from '../UI/Common/UIPowerTipUICtrl';
import UIAirDetailUICtrl from '../UI/Game/UIAirDetailUICtrl';
import UIAirFinishUICtrl from '../UI/Game/UIAirFinishUICtrl';
import UIGiftFinishUICtrl, { type GiftFinishData } from '../UI/Game/UIGiftFinishUICtrl';
import UIGiftDetailUICtrl from '../UI/Game/UIGiftDetailUICtrl';
import UIChooseTipUICtrl, { type UIChooseTipData } from '../UI/Game/UIChooseTipUICtrl';
import UICommonGameTipUICtrl from '../UI/Game/UICommonGameTipUICtrl';
import UIFeedBackUICtrl, { type UIFeedBackData } from '../UI/Game/UIFeedBackUICtrl';
import UISpecialTipDetailUICtrl from '../UI/Game/UISpecialTipDetailUICtrl';
import UISpeedDetailUICtrl, { type UISpeedDetailData } from '../UI/Game/UISpeedDetailUICtrl';
import UISpeedGuideUICtrl, { type UISpeedGuideData } from '../UI/Game/UISpeedGuideUICtrl';
import UISpeedTipUICtrl from '../UI/Game/UISpeedTipUICtrl';
import UITipDetailUICtrl from '../UI/Game/UITipDetailUICtrl';
import UIWarehouseUICtrl from '../UI/Game/UIWarehouseUICtrl';
import UIBackUICtrl from '../UI/Main/UIBackUICtrl';
import UIBuildDeleteUICtrl from '../UI/Main/UIBuildDeleteUICtrl';
import UIBuildInfoUICtrl from '../UI/Main/UIBuildInfoUICtrl';
import UIBuildUpgradeUICtrl from '../UI/Main/UIBuildUpgradeUICtrl';
import UIMainTaskUICtrl from '../UI/Main/UIMainTaskUICtrl';
import UIMainUICtrl from '../UI/UIMainUICtrl';
import UIAreaUnlockDialogueUICtrl, {
    type AreaUnlockDialogueData,
} from '../UI/AreaUnlockDialogue/UIAreaUnlockDialogueUICtrl';
import UIPowerBuyUICtrl from '../UI/Main/UIPowerBuyUICtrl';
import UISetUICtrl from '../UI/Main/UISetUICtrl';
import UIMatchPairsBuyTipUICtrl from '../UI/MatchPairs/UIMatchPairsBuyTipUICtrl';
import UIMatchPairsBuyUICtrl from '../UI/MatchPairs/UIMatchPairsBuyUICtrl';
import UIMatchPairsDescUICtrl from '../UI/MatchPairs/UIMatchPairsDescUICtrl';
import UIMatchPairsEndedUICtrl from '../UI/MatchPairs/UIMatchPairsEndedUICtrl';
import UIMatchPairsMainUICtrl, { type MatchPairsResultData } from '../UI/MatchPairs/UIMatchPairsMainUICtrl';
import UIMatchPairsResultUICtrl from '../UI/MatchPairs/UIMatchPairsResultUICtrl';
import UIMatchPairsRuleUICtrl from '../UI/MatchPairs/UIMatchPairsRuleUICtrl';
import UIMatchPairsSelectLuckyUICtrl, {
    type MatchPairsSelectLuckyData,
} from '../UI/MatchPairs/UIMatchPairsSelectLuckyUICtrl';
import UIOrderTipsUICtrl from '../UI/Game/UIOrderTipsUICtrl';
import UICommonGameIconUICtrl from '../UI/Game/UICommonGameIconUICtrl';
import UICommonGameMoreIconUICtrl from '../UI/Game/UICommonGameMoreIconUICtrl';
import UIFireDetailUICtrl from '../UI/Game/UIFireDetailUICtrl';
import UICoinRaceMainUICtrl from '../UI/CoinRace/UICoinRaceMainUICtrl';
import UICoinRacePreviewUICtrl from '../UI/CoinRace/UICoinRacePreviewUICtrl';
import UICoinRaceCompleteTipUICtrl from '../UI/CoinRace/UICoinRaceCompleteTipUICtrl';
import type CoinRaceDataModel from '../DataModel/CoinRaceDataModel';
import UICoinRaceRoundUICtrl from '../UI/CoinRace/UICoinRaceRoundUICtrl';
import UICoinRaceEndedUICtrl from '../UI/CoinRace/UICoinRaceEndedUICtrl';
import UICoinRaceResultUICtrl from '../UI/CoinRace/UICoinRaceResultUICtrl';
import UIRealPersonPkMainUICtrl from '../UI/RealPersonPk/UIRealPersonPkMainUICtrl';
import UIRealPersonPkPreviewUICtrl from '../UI/RealPersonPk/UIRealPersonPkPreviewUICtrl';
import UIRealPersonPkRoundUICtrl from '../UI/RealPersonPk/UIRealPersonPkRoundUICtrl';
import UIRealPersonPkResultUICtrl from '../UI/RealPersonPk/UIRealPersonPkResultUICtrl';
import UIRealPersonPkEndedUICtrl from '../UI/RealPersonPk/UIRealPersonPkEndedUICtrl';
import UIRealPersonPkStartUICtrl from '../UI/RealPersonPk/UIRealPersonPkStartUICtrl';
import UIRealPersonPkFailUICtrl from '../UI/RealPersonPk/UIRealPersonPkFailUICtrl';
import UIRealPersonPkDescUICtrl from '../UI/RealPersonPk/UIRealPersonPkDescUICtrl';
import UICardCollectMainUICtrl from '../UI/CardCollect/UICardCollectMainUICtrl';
import UICardCollectGroupUICtrl from '../UI/CardCollect/UICardCollectGroupUICtrl';
import UIFireChooseTipUICtrl from '../UI/Game/UIFireChooseTipUICtrl';
import UICardTipUICtrl, { type UICardTipData } from '../UI/Game/UICardTipUICtrl';
import UIGiftPowerUICtrl from '../UI/Gift/UIGiftPowerUICtrl';
import UIGiftBubbleUICtrl from '../UI/Gift/UIGiftBubbleUICtrl';
import UIGiftGetUICtrl from '../UI/Gift/UIGiftGetUICtrl';
import UIGiftLevelUICtrl from '../UI/Gift/UIGiftLevelUICtrl';
import UIGiftNewPlayerUICtrl, { type UIGiftNewPlayerData } from '../UI/Gift/UIGiftNewPlayerUICtrl';
import UIGiftLevelProUICtrl from '../UI/Gift/UIGiftLevelProUICtrl';
import UIGiftPowerProUICtrl from '../UI/Gift/UIGiftPowerProUICtrl';
import UIFiveStarDetailUICtrl from '../UI/Game/UIFiveStarDetailUICtrl';
import UICarnivalUICtrl from '../UI/Game/UICarnivalUICtrl';
import UIWalletFrenzyDeatil from '../UI/Game/UIWalletFrenzyDeatil';
import UICarnivalGame from '../UI/Game/UICarnivalGameUICtrl';
import UIWalletFrenzyGame from '../UI/Game/UIWalletFrenzyGame';
import type { Item } from '../Config/JsonTypes';
import UIMatchPairsStartUICtrl from '../UI/MatchPairs/UIMatchPairsStartUICtrl';
import UIBuildTaskTipUICtrl from '../UI/Tip/UIBuildTaskTipUICtrl';
import UIGeneratorUpgradeUICtrl from '../UI/Tip/UIGeneratorUpgradeUICtrl';
import UIDaySignUICtrl from '../UI/Main/UIDaySignUICtrl';
import UISevenRewardUICtrl from '../UI/Main/UISevenRewardUICtrl';
import UILineOrderUICtrl from '../UI/Game/UILineOrderUICtrl';
import type {
    CoinRaceCompleteTipData,
    ErrorResponse,
    GeneratorPowerState,
    ItemInfo,
    UIViewLoadingData,
} from '../Config/types';
import type CardCollectDataModel from '../DataModel/CardCollectDataModel';
import {
    type CardCollectExchangeInfo,
    type CardCollectionOpenData,
    type CommonRewardFlyRequestData,
    type CommonRewardFlyTarget,
    type GuideCommonOpenData,
    type GeneratorUpgradePopupData,
    type GiftOrderDetailOpenData,
    type httpItem,
    type itemsData,
    type orderData,
} from '../Config/types';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import UIMainShareUICtrl from '../UI/Main/UIMainShareUICtrl';
import UISubscribeUICtrl from '../UI/Main/UISubscribeUICtrl';
import UITaskDetailUICtrl from '../UI/Game/UITaskDetailUICtrl';
import UIShopUICtrl from '../UI/Main/UIShopUICtrl';
import MainBuildAccess from '../Main/MainBuildAccess';
import DataManager from './DataManager';
import type { IResHelpService } from '../Service/ResHelpService';
import UIWeekFailTipUICtrl from '../UI/Game/UIWeekFailTipUICtrl';
import UIGiftMistUICtrl from '../UI/Gift/UIGiftMistUICtrl';
import UIMistCollectionUICtrl from '../UI/Mist/UIMistCollectionUICtrl';
import UIMistScoreUICtrl from '../UI/Mist/UIMistScoreUICtrl';
import UIMistTaskUICtrl from '../UI/Mist/UIMistTaskUICtrl';
import UIMistRewardUICtrl from '../UI/Mist/UIMistRewardUICtrl';
import UIMistOverUICtrl from '../UI/Mist/UIMistOverUICtrl';
import UIMistResultUICtrl from '../UI/Mist/UIMistResultUICtrl';
import UIMistRuleUICtrl from '../UI/Mist/UIMistRuleUICtrl';
import { getMistPopupUIName } from '../UI/Mist/MistUIRoute';
import UICardCollectDescUICtrl from '../UI/CardCollect/UICardCollectDescUICtrl';
import UICardCollectStartUICtrl from '../UI/CardCollect/UICardCollectStartUICtrl';
import UICardCollectEndedUICtrl from '../UI/CardCollect/UICardCollectEndedUICtrl';
import UICardCollectOpenUICtrl from '../UI/CardCollect/UICardCollectOpenUICtrl';
import UICardCollectShopUICtrl from '../UI/CardCollect/UICardCollectShopUICtrl';
import UICardCollectExchangeUICtrl from '../UI/CardCollect/UICardCollectExchangeUICtrl';
import UICardCollectLookCardUICtrl from '../UI/CardCollect/UICardCollectLookCardUICtrl';
import UICardCollectRewardUICtrl from '../UI/CardCollect/UICardCollectRewardUICtrl';
import UICardCollectResetUICtrl, { type CardCollectResetData } from '../UI/CardCollect/UICardCollectResetUICtrl';
import UICardCollectResetTipUICtrl, {
    type CardCollectResetTipData,
} from '../UI/CardCollect/UICardCollectResetTipUICtrl';
import UICardCollectResetSuccessUICtrl, {
    type CardCollectResetSuccessData,
} from '../UI/CardCollect/UICardCollectResetSuccessUICtrl';
import UISeasonTaskUICtrl from '../UI/Season/UISeasonTaskUICtrl';
import UISeasonMainUICtrl from '../UI/Season/UISeasonMainUICtrl';
import UISeasonResultUICtrl from '../UI/Season/UISeasonResultUICtrl';
import UISeasonRewardUICtrl from '../UI/Season/UISeasonRewardUICtrl';
import UISeasonVipUICtrl from '../UI/Season/UISeasonVipUICtrl';
import UIGiftSeasonUICtrl from '../UI/Gift/UIGiftSeasonUICtrl';
import UISeasonBackUICtrl from '../UI/Season/UISeasonBackUICtrl';
import UIGameGuideUICtrl from '../UI/Guide/UIGameGuideUICtrl';
import type { UIGameGuideOpenData } from '../UI/Guide/UIGameGuideUICtrl';
import UILevelUICtrl from '../UI/Main/UILevelUICtrl';
import UIMainGuideUICtrl from '../UI/Guide/UIMainGuideUICtrl';
import type GuideDataModel from '../DataModel/GuideDataModel';
import { type MainTriggerGuideOpenData } from '../DataModel/GuideDataModel';
import UICommonBoxUICtrl from '../UI/Common/UICommonBoxUICtrl';
import UICommonRewardFlyUICtrl from '../UI/Common/UICommonRewardFlyUICtrl';
import UINetKickedUICtrl from '../UI/Net/UINetKickedUICtrl';
import UINetReconnectUICtrl from '../UI/Net/UINetReconnectUICtrl';
import UICommonLoadingUICtrl from '../UI/Common/UICommonLoadingUICtrl';
import UINetMaskUICtrl from '../UI/Net/UINetMaskUICtrl';
import UICommonSkinUICtrl from '../UI/Game/UICommonSkinUICtrl';
import UICommonSpecialSkinUICtrl from '../UI/Game/UICommonSpecialSkinUICtrl';
import UICommonRewardUICtrl from '../UI/Game/UICommonRewardUICtrl';
import UINotCoinTipUICtrl from '../UI/Tip/UINotCoinTipUICtrl';
import UIOpenUICtrl, { type UIOpenData, type UIOpenLoadingData } from '../UI/UIOpenUICtrl';
import UIGuideCommonUICtrl from '../UI/Guide/UIGuideCommonUICtrl';
import { getGuideCommonConfig } from '../UI/Guide/GuideCommonConfig';
import type SeasonDataModel from '../DataModel/SeasonDataModel';
import UIOpenResources, { UIOpenResourceOwner } from '../UI/Util/UIOpenResources';

type UIComponentCtor<T extends cc.Component> = {
    new (): T;
    prototype: T;
};

interface PreparedUIOptions<T extends cc.Component> {
    top?: boolean;
    popupConfig?: PopupInstanceConfig;
    prepareView?: (view: cc.Node) => void;
    prepareResources: (resources: UIOpenResources) => Promise<void>;
    initialize: (ctrl: T) => void | Promise<void>;
    isCurrent?: () => boolean;
}

type OpenUIOptions<T extends cc.Component> =
    | PreparedUIOptions<T>
    | {
          top?: boolean;
          popupConfig?: PopupInstanceConfig;
          prepareView?: never;
          prepareResources?: never;
          initialize?: never;
      };

function isPreparedUIOptions<T extends cc.Component>(options?: OpenUIOptions<T>): options is PreparedUIOptions<T> {
    return !!options?.prepareResources;
}

type UIOpenCallbackData = Pick<UIOpenData, 'openCallback' | 'gameType' | 'autoPlayOpenAnimation' | 'newPlayerEntry'>;
type DeferredUIOpen = { ctrl?: UIOpenUICtrl; nextData?: UIOpenData; cancelPending?: boolean };
type TipDetailOpenData = {
    id: number;
    max: number;
    stage?: number;
    showClose?: boolean;
    allowNext?: boolean;
    onOpenSettled?: () => void;
    onOpenFailed?: () => void;
};

export default class UIController extends UIComponent {
    private static readonly GuideLoadMaxAttempts = 3;
    private static readonly GuideLoadRetryInterval = 1000;
    private tipDetailOpening = false;
    private taskDetailOpening?: Promise<boolean>;
    private uiOpenRequestVersion = 0;
    private rootLoadingMainEntryRequested = false;
    private rootMainEntryOpened = false;
    private uiOpenPromise?: Promise<UIOpenUICtrl | null>;
    private deferredUIOpen?: DeferredUIOpen;
    private guideOpenPromises = new Map<string, Promise<cc.Component | null>>();
    private readonly commonLoadingOwners = new Set<object>();
    private readonly openUIResources = new Set<UIOpenResources>();
    private readonly preparedUIRequests = new Map<string, UIOpenResources>();
    private readonly uiOpenLoadingOwners = new Set<object>();
    private netLoadingPromise?: Promise<UINetLoadingUICtrl | null>;
    private commonLoadingPromise?: Promise<UICommonLoadingUICtrl | null>;
    private reconnectPromptPromise?: Promise<UINetReconnectUICtrl | null>;
    private commonLoadingTimer?: ReturnType<typeof setTimeout>;
    private commonLoadingVisible = false;
    private commonLoadingDestroyRequested = false;
    private exitStarted = false;
    private readonly activeDynamicViewReleases = new Map<cc.Node, () => void>();
    private static readonly ResourceLoadingDelay = 500;

    // LIFE-CYCLE CALLBACKS:
    onLoad() {
        this.addUIEventListener(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.addUIEventListener(UIEventName.UICommonLoading_ResourceChanged, this.onUIViewLoading, this);
        this.addUIEventListener(UIEventName.UIOpen_CommonLoadingChanged, this.onUIOpenCommonLoadingChanged, this);
        this.addUIEventListener(UIEventName.GeneratorPower_Changed, this.onGeneratorPowerChanged, this);
        this.addUIEventListener(UIEventName.NetReconnect_StateChanged, this.syncReconnectUI, this);
        this.addUIEventListener(UIControllerName.UIController_enterMain, this.enterMain, this);
        this.addUIEventListener(UIControllerName.UIController_uiMain, this.uiMain, this);
        this.addUIEventListener(UIControllerName.UIController_uiGame, this.uiGame, this);
        this.addUIEventListener(UIControllerName.UIController_UIOpen, this.UIOpen, this);
        this.addUIEventListener(UIControllerName.UIController_uiGameMist, this.uiGameMist, this);
        this.addUIEventListener(UIControllerName.UIController_uiGameMining, this.uiGameMining, this);
        this.addUIEventListener(UIControllerName.UIController_uiGameMist2, this.uiGameMist2, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommonTip, this.uiCommonTip, this);
        this.addUIEventListener(UIControllerName.UIController_UICommonActionTip, this.UICommonActionTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIPaySuccess, this.UIPaySuccess, this);
        this.addUIEventListener(UIControllerName.UIController_UIDiamondBuy, this.UIDiamondBuy, this);
        this.addUIEventListener(UIControllerName.UIController_UIDiamondTip, this.UIDiamondTip, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommon, this.uiCommon, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommon1, this.uiCommon1, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommon2, this.uiCommon2, this);
        this.addUIEventListener(UIControllerName.UIController_UINetReconnect, this.UINetReconnect, this);
        this.addUIEventListener(UIControllerName.UIController_UINetKicked, this.UINetKicked, this);
        this.addUIEventListener(UIControllerName.UIController_UINetMask, this.UINetMask, this);
        this.addUIEventListener(UIControllerName.UIController_uiNotCoinTip, this.uiNotCoinTip, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommonSkin, this.uiCommonSkin, this);
        this.addUIEventListener(UIControllerName.UIController_uiSet, this.uiSet, this);
        this.addUIEventListener(UIControllerName.UIController_uiBack, this.uiBack, this);
        this.addUIEventListener(UIControllerName.UIWarehouse, this.UIWarehouse, this);
        this.addUIEventListener(UIControllerName.UITipDetail, this.UITipDetail, this);
        this.addUIEventListener(UIControllerName.UIController_UICommonBox, this.UICommonBox, this);
        this.addUIEventListener(UIControllerName.UIController_UICommonPop, this.UICommonPop, this);
        this.addUIEventListener(UIControllerName.UIController_UIGeneratorUpgrade, this.UIGeneratorUpgrade, this);
        this.addUIEventListener(UIControllerName.UIController_UILevel, this.UILevel, this);
        this.addUIEventListener(UIControllerName.UIController_UIMainGuide, this.UIMainGuide, this);
        this.addUIEventListener(UIControllerName.UIController_UIMainTriggerGuide, this.UIMainTriggerGuide, this);

        this.addUIEventListener(UIControllerName.UIController_uiCommonGameTip, this.uiCommonGameTip, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommonGameIcon, this.uiCommonGameIcon, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommonGameMoreIcon, this.uiCommonGameMoreIcon, this);
        this.addUIEventListener(UIControllerName.UIController_UIBuildDelete, this.UIBuildDelete, this);
        this.addUIEventListener(UIControllerName.UIController_UIBuildInfo, this.UIBuildInfo, this);
        this.addUIEventListener(UIControllerName.UIController_UIBuildUpgrade, this.UIBuildUpgrade, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommonSpecialSkin, this.uiCommonSpecialSkin, this);
        this.addUIEventListener(UIControllerName.UIController_UIMainTask, this.UIMainTask, this);
        this.addUIEventListener(UIControllerName.UIController_UIAreaUnlockDialogue, this.UIAreaUnlockDialogue, this);
        this.addUIEventListener(UIControllerName.UISpecialTipDetail, this.UISpecialTipDetail, this);
        this.addUIEventListener(UIControllerName.UIController_UIPowerBuy, this.UIPowerBuy, this);
        this.addUIEventListener(UIControllerName.UIController_UIPowerTip, this.UIPowerTip, this);
        this.addUIEventListener(UIControllerName.UIController_UICommonBuyTip, this.UICommonBuyTip, this);
        this.addUIEventListener(UIControllerName.UIChooseTip, this.UIChooseTip, this);
        this.addUIEventListener(UIControllerName.UIFeedBack, this.UIFeedBack, this);
        this.addUIEventListener(UIControllerName.UISpeedTip, this.UISpeedTip, this);
        this.addUIEventListener(UIControllerName.UISpeedDetail, this.UISpeedDetail, this);
        this.addUIEventListener(UIControllerName.UISpeedGuide, this.UISpeedGuide, this);

        this.addUIEventListener(UIControllerName.UIController_UIGiftPower, this.UIGiftPower, this);
        this.addUIEventListener(UIControllerName.UIController_UIGiftBubble, this.UIGiftBubble, this);
        this.addUIEventListener(UIControllerName.UIController_UIGiftStep, this.UIGiftStep, this);
        this.addUIEventListener(UIControllerName.UIController_UIMistPack, this.UIMistPack, this);
        this.addUIEventListener(UIControllerName.UIController_UIStepTip, this.UIStepTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIGiftGet, this.UIGiftGet, this);
        this.addUIEventListener(UIControllerName.UIController_UIGiftLevel, this.UIGiftLevel, this);
        this.addUIEventListener(UIControllerName.UIController_UIGiftNewPlayer, this.UIGiftNewPlayer, this);
        this.addUIEventListener(UIControllerName.UIController_UIGiftLevelPro, this.UIGiftLevelPro, this);
        this.addUIEventListener(UIControllerName.UIController_UIGiftPowerPro, this.UIGiftPowerPro, this);
        this.addUIEventListener(UIControllerName.UIController_UIBuildTaskTip, this.UIBuildTaskTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIDaySign, this.UIDaySign, this);
        this.addUIEventListener(UIControllerName.UIController_UISevenReward, this.UISevenReward, this);
        this.addUIEventListener(UIControllerName.UIController_UIMainShare, this.UIMainShare, this);
        this.addUIEventListener(UIControllerName.UIController_UISubscribe, this.UISubscribe, this);
        this.addUIEventListener(UIControllerName.UIController_UIShop, this.UIShop, this);
        this.addUIEventListener(UIControllerName.UIController_UIGiftMist, this.UIGiftMist, this);
        this.addUIEventListener(UIControllerName.UIController_UIGiftSeason, this.UIGiftSeason, this);

        this.addUIEventListener(UIControllerName.UIController_UIMistCollection, this.UIMistCollection, this);
        this.addUIEventListener(UIControllerName.UIController_UIMistScore, this.UIMistScore, this);
        this.addUIEventListener(UIControllerName.UIController_UIMistTask, this.UIMistTask, this);
        this.addUIEventListener(UIControllerName.UIController_UIMistReward, this.UIMistReward, this);
        this.addUIEventListener(UIControllerName.UIController_UIMistOver, this.UIMistOver, this);
        this.addUIEventListener(UIControllerName.UIController_UIMistResult, this.UIMistResult, this);
        this.addUIEventListener(UIControllerName.UIController_UIMistRule, this.UIMistRule, this);

        this.addUIEventListener(UIControllerName.UIController_UISeasonTask, this.UISeasonTask, this);
        this.addUIEventListener(UIControllerName.UIController_UISeasonMain, this.UISeasonMain, this);
        this.addUIEventListener(UIControllerName.UIController_UISeasonResult, this.UISeasonResult, this);
        this.addUIEventListener(UIControllerName.UIController_UISeasonReward, this.UISeasonReward, this);
        this.addUIEventListener(UIControllerName.UIController_UISeasonVip, this.UISeasonVip, this);
        this.addUIEventListener(UIControllerName.UIController_UISeasonBack, this.UISeasonBack, this);

        this.addUIEventListener(UIControllerName.UIController_UIMatchPairsStart, this.UIMatchPairsStart, this);
        this.addUIEventListener(UIControllerName.UIController_UIMatchPairsMain, this.UIMatchPairsMain, this);
        this.addUIEventListener(
            UIControllerName.UIController_UIMatchPairsSelectLucky,
            this.UIMatchPairsSelectLucky,
            this,
        );
        this.addUIEventListener(UIControllerName.UIController_UIMatchPairsBuy, this.UIMatchPairsBuy, this);
        this.addUIEventListener(UIControllerName.UIController_UIMatchPairsBuyTip, this.UIMatchPairsBuyTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIMatchPairsRule, this.UIMatchPairsRule, this);
        this.addUIEventListener(UIControllerName.UIController_UITreasureDrift, this.UITreasureDrift, this);
        this.addUIEventListener(UIControllerName.UIController_UIBakingContest, this.UIBakingContest, this);
        this.addUIEventListener(UIControllerName.UIController_UIBakingContestWin, this.UIBakingContestWin, this);
        this.addUIEventListener(UIControllerName.UIController_UIBakingContestStart, this.UIBakingContestStart, this);
        this.addUIEventListener(UIControllerName.UIController_UIBakingContestEnded, this.UIBakingContestEnded, this);
        this.addUIEventListener(UIControllerName.UIController_UIBakingContestDesc, this.UIBakingContestDesc, this);
        this.addUIEventListener(UIControllerName.UIController_UITreasureDriftEnded, this.UITreasureDriftEnded, this);
        this.addUIEventListener(UIControllerName.UIController_UIMatchPairsResult, this.UIMatchPairsResult, this);
        this.addUIEventListener(UIControllerName.UIController_UIMatchPairsEnded, this.UIMatchPairsEnded, this);
        this.addUIEventListener(UIControllerName.UIController_UIMatchPairsDesc, this.UIMatchPairsDesc, this);
        this.addUIEventListener(UIControllerName.UIController_UICoinRaceMain, this.UICoinRaceMain, this);
        this.addUIEventListener(UIControllerName.UIController_UICoinRaceRound, this.UICoinRaceRound, this);
        this.addUIEventListener(UIControllerName.UIController_UICoinRacePreview, this.UICoinRacePreview, this);
        this.addUIEventListener(UIControllerName.UIController_UICoinRaceCompleteTip, this.UICoinRaceCompleteTip, this);
        this.addUIEventListener(UIControllerName.UIController_UICoinRaceResult, this.UICoinRaceResult, this);
        this.addUIEventListener(UIControllerName.UIController_UICoinRaceEnded, this.UICoinRaceEnded, this);
        this.addUIEventListener(UIControllerName.UIController_UIRealPersonPkPreview, this.UIRealPersonPkPreview, this);
        this.addUIEventListener(UIControllerName.UIController_UIRealPersonPkStart, this.UIRealPersonPkStart, this);
        this.addUIEventListener(UIControllerName.UIController_UIRealPersonPkRound, this.UIRealPersonPkRound, this);
        this.addUIEventListener(UIControllerName.UIController_UIRealPersonPkMain, this.UIRealPersonPkMain, this);
        this.addUIEventListener(UIControllerName.UIController_UIRealPersonPkResult, this.UIRealPersonPkResult, this);
        this.addUIEventListener(UIControllerName.UIController_UIRealPersonPkEnded, this.UIRealPersonPkEnded, this);
        this.addUIEventListener(UIControllerName.UIController_UIRealPersonPkFail, this.UIRealPersonPkFail, this);
        this.addUIEventListener(UIControllerName.UIController_UIRealPersonPkDesc, this.UIRealPersonPkDesc, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectMain, this.UICardCollectMain, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectDesc, this.UICardCollectDesc, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectOpen, this.UICardCollectOpen, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectShop, this.UICardCollectShop, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectReward, this.UICardCollectReward, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectReset, this.UICardCollectReset, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectResetTip, this.UICardCollectResetTip, this);
        this.addUIEventListener(
            UIControllerName.UIController_UICardCollectResetSuccess,
            this.UICardCollectResetSuccess,
            this,
        );
        this.addUIEventListener(UIControllerName.UIController_UICardCollectExchange, this.UICardCollectExchange, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectLookCard, this.UICardCollectLookCard, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectGroup, this.UICardCollectGroup, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectStart, this.UICardCollectStart, this);
        this.addUIEventListener(UIControllerName.UIController_UICardCollectEnded, this.UICardCollectEnded, this);
        this.addUIEventListener(UIControllerName.UIController_UICommonReward, this.UICommonReward, this);
        this.addUIEventListener(UIControllerName.UIController_UICommonRewardFly, this.UICommonRewardFly, this);
        this.addUIEventListener(UIControllerName.UIController_UICommonClaim, this.UICommonClaim, this);
        this.addUIEventListener(UIControllerName.UIAirDetail, this.UIAirDetail, this);
        this.addUIEventListener(UIControllerName.UIAirFinish, this.UIAirFinish, this);
        this.addUIEventListener(UIControllerName.UIGiftFinish, this.UIGiftFinish, this);
        this.addUIEventListener(UIControllerName.UIGiftDetail, this.UIGiftDetail, this);
        this.addUIEventListener(UIControllerName.UIOrderTips, this.UIOrderTips, this);
        this.addUIEventListener(UIControllerName.UIFireDetail, this.UIFireDetail, this);
        this.addUIEventListener(UIControllerName.UIFireChooseTip, this.UIFireChooseTip, this);
        this.addUIEventListener(UIControllerName.UICardTip, this.UICardTip, this);
        this.addUIEventListener(UIControllerName.UIFiveStarDetail, this.UIFiveStarDetail, this);
        this.addUIEventListener(UIControllerName.UICarnivalDetail, this.UICarnivalDetail, this);
        this.addUIEventListener(UIControllerName.UICarnivalGame, this.UICarnivalGame, this);
        this.addUIEventListener(UIControllerName.UIWalletFrenzyDeatil, this.UIWalletFrenzyDeatil, this);
        this.addUIEventListener(UIControllerName.UIWalletFrenzyGame, this.UIWalletFrenzyGame, this);
        this.addUIEventListener(UIControllerName.UILineOrder, this.UILineOrder, this);
        this.addUIEventListener(UIControllerName.UITaskDetail, this.UITaskDetail, this);
        this.addUIEventListener(UIControllerName.UIopenDetailTip, this.UIopenDetailTip, this);
        this.addUIEventListener(UIControllerName.UIWeekFailTip, this.UIWeekFailTip, this);
        this.addUIEventListener(UIControllerName.UIGameGuide, this.UIGameGuide, this);
        this.addUIEventListener(UIControllerName.UIGuideCommon, this.UIGuideCommon, this);
    }

    private async openUI<T extends cc.Component>(
        uiName: string,
        component: UIComponentCtor<T>,
        options?: OpenUIOptions<T>,
    ): Promise<T | null> {
        if (this.exitStarted || ResManager.Instance?.isExiting) return null;
        if (isPreparedUIOptions(options)) return this.openPreparedUI(uiName, component, options);
        const { top = false, popupConfig } = options || {};
        const manager = UIManager.Instance;
        if (!manager) return null;
        let view: cc.Node | undefined;
        try {
            view = await manager.IE_ShowUIView(uiName, top, popupConfig);
            if (this.exitStarted || ResManager.Instance?.isExiting || !view || !cc.isValid(view, true)) return null;

            if (OpenUISoundPrefabName.includes(uiName)) {
                SoundManager.Instance.PlaySound(SoundID.openUI);
            }
            return view.getComponent(component) || view.addComponent(component);
        } catch (error) {
            if (view) manager.destroyFailedUIView(uiName, view);
            this.requestCommonLoadingCleanup(manager);
            throw error;
        }
    }

    private async openPreparedUI<T extends cc.Component>(
        uiName: string,
        component: UIComponentCtor<T>,
        options: PreparedUIOptions<T>,
    ): Promise<T | null> {
        const manager = UIManager.Instance;
        if (!manager || this.preparedUIRequests.has(uiName)) return null;
        const uiRoot = manager.uiRoot;
        const resourceManager = ResManager.Instance;
        const events = EventManager.getInstance();
        let finishResourceWait!: () => void;
        const resourcesReleased = new Promise<void>(resolve => {
            finishResourceWait = resolve;
        });
        const resources: UIOpenResources = new UIOpenResources(() => {
            finishResourceWait();
            this.openUIResources.delete(resources);
            if (this.preparedUIRequests.get(uiName) === resources) this.preparedUIRequests.delete(uiName);
            events.off(UIEventName.UIView_Opened, onOpened, this);
            if (!this.exitStarted && cc.isValid(this, true) && manager === UIManager.Instance) {
                this.setCommonLoadingOwner(resources, false);
            }
        });
        this.openUIResources.add(resources);
        this.preparedUIRequests.set(uiName, resources);
        let view: cc.Node | undefined;
        let opacity = 255;
        let transferred = false;
        const isCurrent = () =>
            !this.exitStarted &&
            resourceManager === ResManager.Instance &&
            !resourceManager?.isExiting &&
            cc.isValid(this, true) &&
            manager === UIManager.Instance &&
            cc.isValid(manager, true) &&
            manager.uiRoot === uiRoot &&
            cc.isValid(uiRoot, true) &&
            !resources.isReleased;
        const isContextCurrent = (): boolean => isCurrent() && options.isCurrent?.() !== false;
        const onOpened = (data: { pathName: string }): void => {
            if (data.pathName !== uiName || view || !isCurrent()) return;
            view = manager.GetUIView(uiName);
            if (!view || !cc.isValid(view, true)) return;
            // 在同步打开事件里隐藏，避免等待 Promise 的下一步前先渲染出未绑定内容。
            opacity = view.opacity;
            view.opacity = 0;
            view.addComponent(UIOpenResourceOwner).retain(resources);
            transferred = true;
            this.setCommonLoadingOwner(resources, true);
            events.off(UIEventName.UIView_Opened, onOpened, this);
            options.prepareView?.(view);
        };
        try {
            // 先进入现有队列；轮到本次界面后才准备动态资源，避免慢下载改变弹窗顺序。
            events.on(UIEventName.UIView_Opened, onOpened, this);
            const openedView = await manager.IE_ShowUIView(uiName, options?.top ?? false, options?.popupConfig);
            if (!isContextCurrent() || !view || openedView !== view || !cc.isValid(view, true)) {
                const failedView = openedView || view;
                if (failedView) manager.destroyFailedUIView(uiName, failedView);
                return null;
            }
            // Loading 由资源 owner 并行准备，特效未完成不阻塞业务资源或初始化。
            await Promise.race([
                Promise.all([
                    resources.loadPrefab(uiName),
                    Promise.resolve().then(() => options.prepareResources(resources)),
                ]),
                resourcesReleased,
            ]);
            if (!isContextCurrent() || !cc.isValid(view, true)) {
                manager.destroyFailedUIView(uiName, view);
                return null;
            }
            const ctrl = view.getComponent(component) || view.addComponent(component);
            await Promise.race([options.initialize(ctrl), resourcesReleased]);
            if (!isContextCurrent() || !cc.isValid(view, true) || !cc.isValid(ctrl, true)) {
                manager.destroyFailedUIView(uiName, view);
                return null;
            }
            view.opacity = opacity;
            if (OpenUISoundPrefabName.includes(uiName)) SoundManager.Instance.PlaySound(SoundID.openUI);
            return ctrl;
        } catch (error) {
            const reportError = !this.exitStarted && cc.isValid(this, true) && manager === UIManager.Instance;
            if (view) manager.destroyFailedUIView(uiName, view);
            this.requestCommonLoadingCleanup(manager);
            if (reportError) console.error('[UIController] UI resource preparation failed', uiName, error);
            return null;
        } finally {
            events.off(UIEventName.UIView_Opened, onOpened, this);
            if (this.preparedUIRequests.get(uiName) === resources) this.preparedUIRequests.delete(uiName);
            if (!transferred) resources.release();
            if (!this.exitStarted && cc.isValid(this, true) && manager === UIManager.Instance) {
                this.setCommonLoadingOwner(resources, false);
            } else {
                this.commonLoadingOwners.delete(resources);
            }
        }
    }

    public async prepareNetLoading(): Promise<UINetLoadingUICtrl | null> {
        const view = UIManager.Instance.GetUIView(UIName.UINetLoading);
        if (view && cc.isValid(view, true)) {
            const ctrl = view.getComponent(UINetLoadingUICtrl);
            if (ctrl) {
                return ctrl;
            }
        }
        if (this.netLoadingPromise) {
            return this.netLoadingPromise;
        }
        const pending = this.loadNetLoading();
        this.netLoadingPromise = pending;
        try {
            return await pending;
        } finally {
            if (this.netLoadingPromise === pending) {
                this.netLoadingPromise = undefined;
            }
        }
    }

    private async loadNetLoading(): Promise<UINetLoadingUICtrl | null> {
        const manager = UIManager.Instance;
        try {
            const ctrl = await this.openUI(UIName.UINetLoading, UINetLoadingUICtrl);
            if (!cc.isValid(this, true) || manager !== UIManager.Instance) {
                if (ctrl && manager.GetUIView(UIName.UINetLoading) === ctrl.node) {
                    manager.DestroyUIView(UIName.UINetLoading);
                }
                return null;
            }
            if (ctrl && cc.isValid(ctrl.node, true)) {
                ctrl.setVisible(this.shouldShowNetLoading());
                return ctrl;
            }
        } catch (error) {
            console.error('[UIController] network artwork unavailable', error);
        }
        if (
            cc.isValid(this, true) &&
            manager === UIManager.Instance &&
            NetManager.getInstance().getSocketReconnectStage() === SocketReconnectStage.Artwork
        ) {
            NetManager.getInstance().onReconnectPromptOpenFailed();
        }
        return null;
    }

    private onUIViewLoading(data: UIViewLoadingData): void {
        if (data.failed) this.commonLoadingDestroyRequested = true;
        this.setCommonLoadingOwner(data.owner, data.loading);
    }

    public async prepareCommonLoading(): Promise<UICommonLoadingUICtrl | null> {
        const manager = UIManager.Instance;
        const view = UIManager.Instance.GetUIView(UIName.UICommonLoading);
        if (view && cc.isValid(view, true)) {
            const ctrl = view.getComponent(UICommonLoadingUICtrl);
            if (ctrl) {
                await ctrl.prepareEffect();
                return cc.isValid(this, true) && cc.isValid(ctrl.node, true) && manager === UIManager.Instance
                    ? ctrl
                    : null;
            }
        }
        if (this.commonLoadingPromise) return this.commonLoadingPromise;
        const pending = this.loadCommonLoading();
        this.commonLoadingPromise = pending;
        try {
            return await pending;
        } finally {
            if (this.commonLoadingPromise === pending) {
                this.commonLoadingPromise = undefined;
                if (this.commonLoadingDestroyRequested) this.requestCommonLoadingCleanup(manager);
            }
        }
    }

    private async loadCommonLoading(): Promise<UICommonLoadingUICtrl | null> {
        const manager = UIManager.Instance;
        let ctrl: UICommonLoadingUICtrl | null = null;
        try {
            ctrl = await this.openUI(UIName.UICommonLoading, UICommonLoadingUICtrl);
            if (ctrl && cc.isValid(ctrl.node, true) && cc.isValid(this, true) && manager === UIManager.Instance) {
                await ctrl.prepareEffect();
            }
            if (!cc.isValid(this, true) || manager !== UIManager.Instance) {
                if (ctrl && manager.GetUIView(UIName.UICommonLoading) === ctrl.node) {
                    manager.DestroyUIView(UIName.UICommonLoading);
                }
                return null;
            }
            if (ctrl && cc.isValid(ctrl.node, true)) {
                if (this.commonLoadingDestroyRequested) {
                    this.updateCommonLoadingVisibility();
                    if (!cc.isValid(ctrl.node, true)) return null;
                }
                ctrl.setVisible(this.shouldShowCommonLoading(), this.getCommonLoadingZIndex());
                return ctrl;
            }
        } catch (error) {
            if (ctrl) manager.destroyFailedUIView(UIName.UICommonLoading, ctrl.node);
            this.requestCommonLoadingCleanup(manager);
            console.error('[UIController] common loading unavailable', error);
        }
        return null;
    }

    private syncReconnectUI(): void {
        const net = NetManager.getInstance();
        const stage = net.getSocketReconnectStage();
        this.updateCommonLoadingVisibility();
        this.syncNetLoadingVisibility();
        const promptView = UIManager.Instance.GetUIView(UIName.UINetReconnect);
        const prompt =
            promptView && cc.isValid(promptView, true) ? promptView.getComponent(UINetReconnectUICtrl) : null;
        if (prompt) {
            prompt.setVisible(stage === SocketReconnectStage.Confirm);
        } else if (stage === SocketReconnectStage.Confirm) {
            void this.UINetReconnect();
        }
    }

    private onGeneratorPowerChanged(data: GeneratorPowerState): void {
        if (this.exitStarted || !data?.owner) {
            return;
        }
        const wasWaiting = this.uiOpenLoadingOwners.has(data.owner);
        this.onUIOpenCommonLoadingChanged({
            owner: data.owner,
            loading: data.pending && (data.availablePower < (data.requiredPower ?? 1) || wasWaiting),
        });
        if (wasWaiting && !data.pending) {
            this.emitUI(UIEventName.GeneratorPower_WaitFinished, data);
        }
    }

    private onUIOpenCommonLoadingChanged(data: UIOpenLoadingData): void {
        if (!data?.owner) {
            return;
        }

        if (data.loading) {
            this.uiOpenLoadingOwners.add(data.owner);
        } else {
            this.uiOpenLoadingOwners.delete(data.owner);
        }
        this.updateCommonLoadingVisibility();
    }

    private shouldShowNetLoading(): boolean {
        const stage = NetManager.getInstance().getSocketReconnectStage();
        return stage === SocketReconnectStage.Artwork;
    }

    private syncNetLoadingVisibility(): void {
        const showLoading = this.shouldShowNetLoading();
        const view = UIManager.Instance.GetUIView(UIName.UINetLoading);
        const ctrl = view && cc.isValid(view, true) ? view.getComponent(UINetLoadingUICtrl) : null;
        if (ctrl) {
            ctrl.setVisible(showLoading);
        } else if (showLoading) {
            void this.prepareNetLoading();
        }
    }

    private setCommonLoadingOwner(owner: object, loading: boolean): void {
        if (loading) {
            this.commonLoadingOwners.add(owner);
        } else {
            this.commonLoadingOwners.delete(owner);
        }
        if (this.commonLoadingOwners.size === 0) {
            this.cancelCommonLoadingTimer();
            this.commonLoadingVisible = false;
        } else if (!this.commonLoadingVisible && this.commonLoadingTimer === undefined) {
            // Only delay resource feedback; owners still track the actual load completion.
            this.commonLoadingTimer = setTimeout(() => {
                this.commonLoadingTimer = undefined;
                if (!cc.isValid(this, true) || this.commonLoadingOwners.size === 0) {
                    return;
                }
                this.commonLoadingVisible = true;
                this.updateCommonLoadingVisibility();
            }, UIController.ResourceLoadingDelay);
        }
        this.updateCommonLoadingVisibility();
    }

    private cancelCommonLoadingTimer(): void {
        if (this.commonLoadingTimer !== undefined) {
            clearTimeout(this.commonLoadingTimer);
            this.commonLoadingTimer = undefined;
        }
    }

    private updateCommonLoadingVisibility(): void {
        const manager = UIManager.Instance;
        const view = manager.GetUIView(UIName.UICommonLoading);
        if (
            this.commonLoadingDestroyRequested &&
            this.commonLoadingOwners.size === 0 &&
            this.uiOpenLoadingOwners.size === 0 &&
            NetManager.getInstance().getSocketReconnectStage() === SocketReconnectStage.Idle
        ) {
            if (view) manager.destroyFailedUIView(UIName.UICommonLoading, view);
            // 加载尚未结束时保留请求，迟到的 Loading 也必须销毁。
            if (!this.commonLoadingPromise) this.commonLoadingDestroyRequested = false;
            return;
        }
        const visible = this.shouldShowCommonLoading();
        const ctrl = view && cc.isValid(view, true) ? view.getComponent(UICommonLoadingUICtrl) : null;
        if (ctrl) {
            ctrl.setVisible(visible, this.getCommonLoadingZIndex());
        } else if (visible || this.commonLoadingOwners.size > 0) {
            void this.prepareCommonLoading();
        }
    }

    private requestCommonLoadingCleanup(manager = UIManager.Instance): void {
        if (this.exitStarted || !cc.isValid(this, true) || manager !== UIManager.Instance) return;
        this.commonLoadingDestroyRequested = true;
        try {
            // 此处只收口空闲实例；仍在等待时不因清理请求立即重试失败的 Loading。
            if (
                this.commonLoadingOwners.size > 0 ||
                this.uiOpenLoadingOwners.size > 0 ||
                NetManager.getInstance().getSocketReconnectStage() !== SocketReconnectStage.Idle
            )
                return;
            this.updateCommonLoadingVisibility();
        } catch (error) {
            console.error('[UIController] failed to clean up common loading', error);
        }
    }

    private shouldShowCommonLoading(): boolean {
        const net = NetManager.getInstance();
        return (
            this.commonLoadingVisible ||
            this.uiOpenLoadingOwners.size > 0 ||
            net.isSocketReconnectWaiting() ||
            net.getSocketReconnectStage() === SocketReconnectStage.Recovered
        );
    }

    private getCommonLoadingZIndex(): number {
        const net = NetManager.getInstance();
        const stage = net.getSocketReconnectStage();
        if (stage === SocketReconnectStage.Artwork || stage === SocketReconnectStage.Confirm) {
            return LayerZIndex.CommonLoading;
        }
        if (
            this.uiOpenLoadingOwners.size > 0 ||
            net.isSocketReconnectWaiting() ||
            stage === SocketReconnectStage.Recovered
        ) {
            return LayerZIndex.NetLoading;
        }
        return LayerZIndex.CommonLoading;
    }

    protected onDestroy(): void {
        this.prepareSDKExit();
        const manager = UIManager.Instance;
        this.cancelCommonLoadingTimer();
        this.netLoadingPromise = undefined;
        this.commonLoadingPromise = undefined;
        this.reconnectPromptPromise = undefined;
        this.commonLoadingVisible = false;
        this.commonLoadingDestroyRequested = false;
        this.commonLoadingOwners.clear();
        this.uiOpenLoadingOwners.clear();
        if (cc.isValid(manager, true)) {
            for (const name of [UIName.UINetLoading, UIName.UICommonLoading, UIName.UINetReconnect]) {
                if (manager.GetUIView(name)) manager.DestroyUIView(name);
            }
        }
        super.onDestroy();
    }

    private prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.uiOpenRequestVersion++;
        this.guideOpenPromises.clear();
        this.tipDetailOpening = false;
        this.cancelCommonLoadingTimer();
        this.netLoadingPromise = undefined;
        this.commonLoadingPromise = undefined;
        this.reconnectPromptPromise = undefined;
        this.commonLoadingVisible = false;
        this.commonLoadingDestroyRequested = false;
        this.commonLoadingOwners.clear();
        this.openUIResources.forEach(resources => resources.cancel());
        this.openUIResources.clear();
        this.preparedUIRequests.clear();
        this.uiOpenLoadingOwners.clear();
        Array.from(this.activeDynamicViewReleases.entries()).forEach(([view, release]) => {
            try {
                if (cc.isValid(view, true)) {
                    view.active = false;
                    view.getComponent(UICommonGameTipUICtrl)?.prepareSDKExit();
                    view.getComponent(UICommonGameIconUICtrl)?.prepareSDKExit();
                    view.getComponent(UICommonGameMoreIconUICtrl)?.prepareSDKExit();
                    view.destroy();
                }
            } catch (error) {
                console.error('[UIController] dynamic UI cleanup failed before returning to host', error);
            } finally {
                try {
                    release();
                } catch (error) {
                    console.error('[UIController] dynamic prefab release failed before returning to host', error);
                }
            }
        });
        this.activeDynamicViewReleases.clear();
    }

    private retainDynamicViewPrefab(view: cc.Node, prefab: cc.Prefab): () => void {
        prefab.addRef();
        let released = false;
        const release = (): void => {
            if (released) return;
            released = true;
            this.activeDynamicViewReleases.delete(view);
            if (cc.isValid(prefab, true)) prefab.decRef();
        };
        this.activeDynamicViewReleases.set(view, release);
        return release;
    }

    private async openGuideUI<T extends cc.Component>(
        uiName: string,
        component: UIComponentCtor<T>,
    ): Promise<T | null> {
        const pendingPromise = this.guideOpenPromises.get(uiName);
        if (pendingPromise) {
            return (await pendingPromise) as T | null;
        }

        const openPromise = this.tryOpenGuideUI(uiName, component);
        this.guideOpenPromises.set(uiName, openPromise);
        try {
            return await openPromise;
        } finally {
            if (this.guideOpenPromises.get(uiName) === openPromise) {
                this.guideOpenPromises.delete(uiName);
            }
        }
    }

    private async tryOpenGuideUI<T extends cc.Component>(
        uiName: string,
        component: UIComponentCtor<T>,
    ): Promise<T | null> {
        let lastError: unknown;
        for (let attempt = 0; attempt < UIController.GuideLoadMaxAttempts; attempt++) {
            try {
                const ctrl = await this.openUI(uiName, component);
                if (ctrl) {
                    return ctrl;
                }
            } catch (error) {
                lastError = error;
            }
            if (attempt < UIController.GuideLoadMaxAttempts - 1) {
                await this.waitGuideLoadRetry();
            }
        }

        console.error(
            `[UIController] guide load failed after ${UIController.GuideLoadMaxAttempts} attempts:`,
            uiName,
            lastError,
        );
        return null;
    }

    private waitGuideLoadRetry(): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, UIController.GuideLoadRetryInterval));
    }

    private closeLinearGuideAfterLoadFailure(uiName: string): void {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        guideModel.disableLinearGuideForCurrentSession();
        this.closeGuideView(uiName);
    }

    private closeGuideTriggerAfterLoadFailure(uiName: string, guideTriggerId: number): void {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        guideModel.disableGuideTriggerForCurrentSession(guideTriggerId);
        this.closeGuideView(uiName);
        if (
            guideTriggerId === 1 ||
            guideTriggerId === GuideTriggerOrderNoticeID ||
            guideTriggerId === GuideTriggerMaxEnergyID ||
            guideTriggerId === GuideTriggerFactoryID
        ) {
            return;
        }
        guideModel.netGuideTrigger(guideTriggerId, guideModel.buildGuideAction(guideTriggerId));
    }

    private closeGuideView(uiName: string): void {
        if (UIManager.Instance.GetUIView(uiName)) {
            UIManager.Instance.DestroyUIView(uiName);
        }
    }

    async UIBuildTaskTip(data?: { areaID: number; orderID: number; orderState?: number; buildingID: number }) {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadLineOrderJson();
        const ctrl = await this.openUI(UIName.UIBuildTaskTip, UIBuildTaskTipUICtrl);
        if (!ctrl || !data) return;
        ctrl.initData(data);
    }

    async UISeasonTask() {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadSeasonJson();
        await this.openUI(UIName.UISeasonTask, UISeasonTaskUICtrl);
    }
    async UISeasonMain() {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadSeasonJson();
        await this.openUI(UIName.UISeasonMain, UISeasonMainUICtrl);
    }
    UISeasonResult() {
        const dataModel = DataManager.getInstance().getModel(ModelName.SeasonData) as SeasonDataModel;
        const itemArr = dataModel.getAutoClaimReward(1);
        if (itemArr.length <= 0) {
            return;
        }
        this.openUI(UIName.UISeasonResult, UISeasonResultUICtrl);
    }
    async UISeasonReward(): Promise<void> {
        const model = DataManager.getInstance().getModel(ModelName.SeasonData) as SeasonDataModel;
        const settlementKey = model.getSettlementKey();
        const ctrl = await this.openUI(UIName.UISeasonReward, UISeasonRewardUICtrl);
        ctrl?.initData(settlementKey);
    }
    UISeasonVip() {
        this.openUI(UIName.UISeasonVip, UISeasonVipUICtrl);
    }
    async UISeasonBack() {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadSeasonJson();
        await this.openUI(UIName.UISeasonBack, UISeasonBackUICtrl);
    }
    UIMainShare() {
        this.openUI(UIName.UIMainShare, UIMainShareUICtrl);
    }

    UISubscribe() {
        if (SDKAdapter.getInstance().isApp()) {
            return;
        }
        this.openUI(UIName.UISubscribe, UISubscribeUICtrl);
    }

    async UIMistCollection() {
        const uiName = getMistPopupUIName(UIName.UIMistCollection);
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadMistJson();
        await this.openUI(uiName, UIMistCollectionUICtrl);
    }

    async UIMistScore() {
        const uiName = getMistPopupUIName(UIName.UIMistScore);
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadMistJson();
        await this.openUI(uiName, UIMistScoreUICtrl);
    }

    async UIMistTask() {
        const uiName = getMistPopupUIName(UIName.UIMistTask);
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadMistJson();
        await this.openUI(uiName, UIMistTaskUICtrl);
    }

    UIMistReward(data?: { activityId?: number }) {
        this.openUI(getMistPopupUIName(UIName.UIMistReward, undefined, data?.activityId), UIMistRewardUICtrl);
    }

    UIMistOver(data?: { activityId?: number }) {
        this.openUI(getMistPopupUIName(UIName.UIMistOver, undefined, data?.activityId), UIMistOverUICtrl);
    }

    UIMistResult(data?: { activityId?: number }) {
        this.openUI(getMistPopupUIName(UIName.UIMistResult, undefined, data?.activityId), UIMistResultUICtrl);
    }

    UIMistRule() {
        this.openUI(getMistPopupUIName(UIName.UIMistRule), UIMistRuleUICtrl);
    }

    async UIGiftMist(data?: { activityId?: number }): Promise<void> {
        const activityId = data?.activityId ?? ActivityType.MistBoard;
        const uiName = activityId === ActivityType.MistBoard2 ? UIName.UIGiftMist2 : UIName.UIGiftMist;
        const ctrl = await this.openUI(uiName, UIGiftMistUICtrl, {
            popupConfig: createActivityPopupInstanceConfig(activityId, ActivityPopupItemPriority.Start),
        });
        ctrl?.initData(activityId);
    }
    UIGiftSeason() {
        this.openUI(UIName.UIGiftSeason, UIGiftSeasonUICtrl);
    }

    async UIShop(data?: { defaultTab?: string }) {
        const ctrl = await this.openUI(UIName.UIShop, UIShopUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIDaySign() {
        this.openUI(UIName.UIDaySign, UIDaySignUICtrl);
    }

    UISevenReward(): void {
        this.openUI(UIName.UISevenReward, UISevenRewardUICtrl);
    }

    UIGiftBubble() {
        this.openUI(UIName.UIGiftBubble, UIGiftBubbleUICtrl);
    }

    public UIGiftStep(): void {
        this.openUI(UIName.UIGiftStep, UIGiftStepUICtrl);
    }

    public async UIMistPack(digBoardId?: string): Promise<void> {
        const ctrl = await this.openUI(UIName.UIMistPack, UIMistPackUICtrl);
        if (ctrl) void ctrl.initData(digBoardId);
    }

    public UIStepTip(): void {
        this.openUI(UIName.UIStepTip, UIStepTipUICtrl);
    }

    UIGiftPower() {
        if (util.isAppPCGame()) {
            this.UIPowerBuy();
            return;
        }

        this.openUI(UIName.UIGiftPower, UIGiftPowerUICtrl);
    }

    async UIGiftGet(data?: { giftId?: number }) {
        const ctrl = await this.openUI(UIName.UIGiftGet, UIGiftGetUICtrl);
        ctrl?.initData(data);
    }

    async UIGiftLevel(data?: { giftId?: number }) {
        const ctrl = await this.openUI(UIName.UIGiftLevel, UIGiftLevelUICtrl);
        ctrl?.initData(data);
    }

    async UIGiftNewPlayer(data?: UIGiftNewPlayerData) {
        const taskModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
        const reservedRewards = data ? null : (taskModel?.takePendingNewPlayerGiftRewards() ?? []);
        let rewardData = data;
        if (!rewardData && reservedRewards && reservedRewards.length > 0) {
            rewardData = { rewards: reservedRewards };
        }
        if (!rewardData || !Array.isArray(rewardData.rewards) || rewardData.rewards.length === 0) {
            return;
        }

        let initialized = false;
        try {
            const ctrl = await this.openUI(UIName.UIGiftNewPlayer, UIGiftNewPlayerUICtrl);
            if (!ctrl) {
                return;
            }

            initialized = ctrl.initData(rewardData);
            if (!initialized) {
                const view = UIManager.Instance.GetUIView(UIName.UIGiftNewPlayer);
                if (view && cc.isValid(view, true)) {
                    UIManager.Instance.DestroyUIView(UIName.UIGiftNewPlayer);
                }
            }
        } finally {
            if (!initialized && reservedRewards && reservedRewards.length > 0) {
                taskModel?.restorePendingNewPlayerGiftRewards(reservedRewards);
            }
        }
    }

    async UIGiftLevelPro(data?: { giftId?: number }) {
        const ctrl = await this.openUI(UIName.UIGiftLevelPro, UIGiftLevelProUICtrl);
        ctrl?.initData(data);
    }

    async UIGiftPowerPro(data?: { giftId?: number }) {
        const ctrl = await this.openUI(UIName.UIGiftPowerPro, UIGiftPowerProUICtrl);
        ctrl?.initData(data);
    }

    async UICommonBuyTip(data: {
        type: number;
        shop_id: number;
        texts: string[];
        callBack?: string;
        gift_id?: number;
        failedCallback?: string;
    }) {
        let ctrl: UICommonBuyTipUICtrl | null = null;
        try {
            ctrl = await this.openUI(UIName.UICommonBuyTip, UICommonBuyTipUICtrl);
            if (ctrl) {
                ctrl.initData(data);
                return;
            }
        } catch (error) {
            if (ctrl) UIManager.Instance.destroyFailedUIView(UIName.UICommonBuyTip, ctrl.node);
            console.error('[UIController] UICommonBuyTip failed', error);
        }
        if (data.failedCallback) this.emitUI(data.failedCallback, { id: data.gift_id });
    }

    UIPowerBuy() {
        this.openUI(UIName.UIPowerBuy, UIPowerBuyUICtrl);
    }

    UIPowerTip() {
        this.openUI(UIName.UIPowerTip, UIPowerTipUICtrl);
    }

    async UIMainTask(): Promise<void> {
        try {
            const ctrl = await this.openUI(UIName.UIMainTask, UIMainTaskUICtrl);
            const view = ctrl?.node;
            const valid = !!view && cc.isValid(view, true);
            const visible = valid && view.activeInHierarchy;
            if (!visible) {
                console.error('[UIMainTaskOpen] open finished without a visible view', {
                    hasController: !!ctrl,
                    valid,
                    active: valid && view.active,
                });
                return;
            }
        } catch (error) {
            console.error('[UIMainTaskOpen] open failed', error);
        }
    }

    async UIAreaUnlockDialogue(data: AreaUnlockDialogueData): Promise<void> {
        if (
            !data ||
            !Number.isInteger(data.areaID) ||
            data.areaID < 0 ||
            (data.lines !== undefined && !Array.isArray(data.lines))
        ) {
            this.emitUI(UIEventName.UIAreaUnlockDialogue_Completed, { areaID: data?.areaID || 0, reason: 'failed' });
            return;
        }
        let ctrl: UIAreaUnlockDialogueUICtrl | null = null;
        try {
            let lines = data.lines;
            if (lines === undefined) {
                const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
                await json.loadStoryJson();
                lines = json
                    .getStoryByArea(data.areaID)
                    .filter(story => story.copy.trim())
                    .map(story => ({
                        side: story.role.trim() ? 'left' : 'right',
                        name: story.role,
                        image: story.image,
                        text: story.copy,
                    }));
                if (!lines.length) {
                    this.emitUI(UIEventName.UIAreaUnlockDialogue_Completed, {
                        areaID: data.areaID,
                        reason: 'completed',
                    });
                    return;
                }
            }
            ctrl = await this.openUI(UIName.UIAreaUnlockDialogue, UIAreaUnlockDialogueUICtrl);
            if (!ctrl) {
                this.emitUI(UIEventName.UIAreaUnlockDialogue_Completed, { areaID: data.areaID, reason: 'failed' });
                return;
            }
            await ctrl.initData({ ...data, lines });
        } catch (error) {
            console.error('UIAreaUnlockDialogue open failed', error);
            if (ctrl) ctrl.fail();
            else {
                UIManager.Instance.DestroyUIView(UIName.UIAreaUnlockDialogue);
                this.emitUI(UIEventName.UIAreaUnlockDialogue_Completed, { areaID: data.areaID, reason: 'failed' });
            }
        }
    }

    async UIBuildUpgrade(data: { gitemid: number }) {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const build = mapModel && mapModel.getBuildDataByUid(data.gitemid);
        if (!build) return;
        const levelConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(
            build.id,
            build.level + 1,
        );
        if (!levelConfig || !(await this.ensureBuildOverviewSprite(levelConfig.itemid))) return;
        const ctrl = await this.openUI(UIName.UIBuildUpgrade, UIBuildUpgradeUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIBuildInfo(data: { gitemid: number }) {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const buildData = mapModel && mapModel.getBuildDataByUid(data.gitemid);
        if (mapModel && MainBuildAccess.isBuildCoveredByLockedArea(mapModel, buildData)) {
            return;
        }

        if (!buildData) {
            console.error('[UIController] cannot resolve building data for UIBuildInfo', data.gitemid);
            return;
        }
        const buildingConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildData.id);
        if (!buildingConfig) {
            console.error('[UIController] cannot resolve building config for UIBuildInfo', buildData.id);
            return;
        }
        const buildLevel = buildData.level < 1 ? 1 : buildData.level;
        const requiresLevelConfig =
            buildingConfig.type === BuildType.Generator || buildingConfig.type === BuildType.Upgrade;
        const levelConfig = requiresLevelConfig
            ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(buildData.id, buildLevel)
            : undefined;
        if (requiresLevelConfig && !levelConfig) {
            console.error('[UIController] cannot resolve building level config for UIBuildInfo', {
                buildId: buildData.id,
                buildLevel,
            });
            return;
        }
        const itemId = levelConfig ? levelConfig.itemid : buildingConfig.itemid;
        try {
            await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadOverviewSpriteFrameByName(
                itemId,
            );
        } catch (error) {
            console.error('[UIController] load build info overview sprite failed', itemId, error);
            return;
        }

        const ctrl = await this.openUI(UIName.UIBuildInfo, UIBuildInfoUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIBuildDelete(data: { gitemid: number }) {
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const build = mapModel && mapModel.getBuildDataByUid(data.gitemid);
        if (!build) return;
        const buildingConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(build.id);
        if (!buildingConfig) return;
        const levelConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(
            build.id,
            build.level,
        );
        const itemId = levelConfig ? levelConfig.itemid : buildingConfig.itemid;
        if (!(await this.ensureBuildOverviewSprite(itemId))) return;
        const ctrl = await this.openUI(UIName.UIBuildDelete, UIBuildDeleteUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    private async ensureBuildOverviewSprite(itemId: string): Promise<boolean> {
        try {
            const spriteFrame = await ServiceLocator.get<ISpriteAtlasService>(
                ServiceName.SpriteAtlas,
            ).loadOverviewSpriteFrameByName(itemId);
            if (!spriteFrame) {
                console.error('[UIController] load build overview sprite failed', itemId);
                return false;
            }
            return true;
        } catch (error) {
            console.error('[UIController] load build overview sprite failed', itemId, error);
            return false;
        }
    }

    async uiCommon(data: { cb: string; texts: string[] }) {
        const ctrl = await this.openUI(UIName.UICommon, UICommonUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async uiCommon1(data: { cb: string; items: ItemInfo[] }) {
        const ctrl = await this.openUI(UIName.UICommon, UICommonUICtrl);
        if (!ctrl) return;
        ctrl.initData1(data);
    }

    async uiCommon2(data: { cb: string; items: ItemInfo[]; texts: string[] }) {
        const ctrl = await this.openUI(UIName.UICommon, UICommonUICtrl);
        if (!ctrl) return;
        ctrl.initData2(data);
    }

    async UICommonPop(data: { text: string }) {
        const ctrl = await this.openUI(UIName.UICommonPop, UICommonPopUICtrl);
        if (!ctrl) return;
        ctrl.initText(data.text);
    }

    async UIGeneratorUpgrade(data: GeneratorUpgradePopupData): Promise<void> {
        const manager = UIManager.Instance;
        const gameView = manager.GetUIView(UIName.UIGame);
        let initialized = false;
        try {
            if (!gameView || !cc.isValid(gameView, true) || !gameView.activeInHierarchy) return;
            const ctrl = await this.openUI(UIName.UIGeneratorUpgrade, UIGeneratorUpgradeUICtrl);
            if (!ctrl) return;
            if (
                manager !== UIManager.Instance ||
                manager.GetUIView(UIName.UIGame) !== gameView ||
                !cc.isValid(gameView, true) ||
                !gameView.activeInHierarchy
            ) {
                if (manager.GetUIView(UIName.UIGeneratorUpgrade) === ctrl.node) {
                    manager.DestroyUIView(UIName.UIGeneratorUpgrade);
                }
                return;
            }
            UIGameGuideUICtrl.cancelIdleTargetHint();
            this.closeGuideView(UIName.UIGameGuide);
            ctrl.initData(data);
            initialized = true;
        } catch (error) {
            console.error('[UIController] UIGeneratorUpgrade open failed:', error);
            if (manager.GetUIView(UIName.UIGeneratorUpgrade)) manager.DestroyUIView(UIName.UIGeneratorUpgrade);
        } finally {
            if (!initialized) {
                const guideModel = DataManager.getInstance()?.getModel(ModelName.GuideData) as
                    | GuideDataModel
                    | undefined;
                guideModel?.finishGeneratorUpgradePopupWait(data.guideID);
            }
        }
    }

    async UICommonActionTip(data: UICommonActionTipData) {
        const ctrl = await this.openUI(UIName.UICommonActionTip, UICommonActionTipUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UINetReconnect() {
        const manager = UIManager.Instance;
        if (NetManager.getInstance().getSocketReconnectStage() !== SocketReconnectStage.Confirm) return;
        const ctrl = await this.prepareReconnectPrompt();
        if (
            !cc.isValid(this, true) ||
            manager !== UIManager.Instance ||
            NetManager.getInstance().getSocketReconnectStage() !== SocketReconnectStage.Confirm
        )
            return;
        if (ctrl && cc.isValid(ctrl.node, true)) {
            ctrl.setVisible(true);
        }
    }

    public async prepareReconnectPrompt(): Promise<UINetReconnectUICtrl | null> {
        const view = UIManager.Instance.GetUIView(UIName.UINetReconnect);
        if (view && cc.isValid(view, true)) {
            const ctrl = view.getComponent(UINetReconnectUICtrl);
            if (ctrl) return ctrl;
        }
        if (this.reconnectPromptPromise) return this.reconnectPromptPromise;
        const pending = this.loadReconnectPrompt();
        this.reconnectPromptPromise = pending;
        try {
            return await pending;
        } finally {
            if (this.reconnectPromptPromise === pending) this.reconnectPromptPromise = undefined;
        }
    }

    private async loadReconnectPrompt(): Promise<UINetReconnectUICtrl | null> {
        const manager = UIManager.Instance;
        try {
            const ctrl = await this.openUI(UIName.UINetReconnect, UINetReconnectUICtrl);
            if (!cc.isValid(this, true) || manager !== UIManager.Instance) {
                if (ctrl && manager.GetUIView(UIName.UINetReconnect) === ctrl.node) {
                    manager.DestroyUIView(UIName.UINetReconnect);
                }
                return null;
            }
            if (ctrl && cc.isValid(ctrl.node, true)) {
                ctrl.setVisible(NetManager.getInstance().getSocketReconnectStage() === SocketReconnectStage.Confirm);
                return ctrl;
            }
        } catch (error) {
            console.error('[UIController] reconnect UI open failed', error);
        }
        if (
            cc.isValid(this, true) &&
            manager === UIManager.Instance &&
            NetManager.getInstance().getSocketReconnectStage() === SocketReconnectStage.Confirm
        ) {
            NetManager.getInstance().onReconnectPromptOpenFailed();
        }
        return null;
    }

    async UINetKicked(data?: { text?: string }) {
        const ctrl = await this.openUI(UIName.UINetKicked, UINetKickedUICtrl, { top: true });
        if (!ctrl) return;
        ctrl.initData(data);
    }

    UINetMask() {
        this.openUI(UIName.UINetMask, UINetMaskUICtrl);
    }

    async uiCommonSkin(data: { itemId?: number; texts?: string; callBack?: string; argument?: string }) {
        const ctrl = await this.openUI(UIName.UICommonSkin, UICommonSkinUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIPaySuccess(res: unknown) {
        const data: { type: number } = res as { type: number };
        const ctrl = await this.openUI(UIName.UIPaySuccess, UIPaySuccessCtrl);
        if (!ctrl) return;
        ctrl.initData(data['type']);
    }

    /**
     *
     * @param num 花费的钻石数量
     * @param callBack 回调函数
     * @returns
     */
    async UIDiamondBuy(num?: number) {
        const ctrl = await this.openUI(UIName.UIDiamondBuy, UIDiamondBuyUICtrl);
        if (!ctrl) return;
        ctrl.initData(num);
    }

    async UIDiamondTip() {
        await this.openUI(UIName.UIDiamondTip, UIDiamondTipUICtrl);
    }

    async uiCommonTip(
        data: UICommonTipOptions & { text: string; error?: ErrorResponse; duration?: number },
    ): Promise<void> {
        const shouldSuppressNetworkTip = (): boolean => {
            const message = data.error?.['msg'] || data.text;
            return (
                !data.text?.trim() ||
                data.error?.suppressTip === true ||
                message === HttpRequestBlockedMessage ||
                (message === 'msg.net_error' && NetManager.getInstance().isHttpRequestBlocked())
            );
        };
        if (
            data.error &&
            NetType.official === PlayerManager.getInstance().netType &&
            typeof data.error['code'] === 'number' &&
            data.error['code'] > 100000
        )
            return;
        let cancelled = false;
        const onDismiss = (): void => {
            cancelled = true;
        };
        const finishWithoutTip = (): void => {
            if (!cancelled && !this.exitStarted && data.closeCallBack) {
                this.emitUI(data.closeCallBack, data.closeCallBackData);
            }
        };
        if (shouldSuppressNetworkTip()) {
            finishWithoutTip();
            return;
        }
        if (data.dismissEvent) {
            EventManager.getInstance().on(data.dismissEvent, onDismiss, this);
        }
        try {
            const ctrl = await this.openUI(UIName.UICommonTip, UICommonTipUICtrl);
            if (!ctrl) {
                finishWithoutTip();
                return;
            }
            if (cancelled || shouldSuppressNetworkTip()) {
                ctrl.closeSelf();
                finishWithoutTip();
                return;
            }
            ctrl.initText(data.text, data.duration, data);
        } catch (error) {
            if (!data.closeCallBack) throw error;
            console.error('[UIController] failed to open common tip:', error);
            finishWithoutTip();
        } finally {
            if (data.dismissEvent) {
                EventManager.getInstance().off(data.dismissEvent, onDismiss, this);
            }
        }
    }

    private async prepareUIOpen(): Promise<UIOpenUICtrl | null> {
        if (this.uiOpenPromise) return this.uiOpenPromise;
        const pending = this.loadUIOpen();
        this.uiOpenPromise = pending;
        try {
            return await pending;
        } finally {
            if (this.uiOpenPromise === pending) this.uiOpenPromise = undefined;
        }
    }

    private async loadUIOpen(): Promise<UIOpenUICtrl | null> {
        const manager = UIManager.Instance;
        const oldView = manager.GetUIView(UIName.UIOpen);
        if (oldView && cc.isValid(oldView, true)) {
            manager.DestroyUIView(UIName.UIOpen);
        }
        let view: cc.Node | undefined;
        let ready = false;
        try {
            view = await manager.IE_ShowUIView(UIName.UIOpen);
            if (!view || !cc.isValid(view, true) || !cc.isValid(this, true) || manager !== UIManager.Instance) {
                return null;
            }
            const ctrl = view.getComponent(UIOpenUICtrl) || view.addComponent(UIOpenUICtrl);
            ready =
                cc.isValid(this, true) &&
                cc.isValid(ctrl, true) &&
                cc.isValid(view, true) &&
                manager === UIManager.Instance &&
                manager.GetUIView(UIName.UIOpen) === view;
            return ready ? ctrl : null;
        } catch (error) {
            console.error('[UIController] UIOpen load failed:', error);
            return null;
        } finally {
            if (!ready && view && manager.GetUIView(UIName.UIOpen) === view) {
                manager.DestroyUIView(UIName.UIOpen);
            }
        }
    }

    async UIOpen(data: UIOpenData): Promise<void> {
        if (!data || !data.openID || !cc.isValid(this, true)) {
            return;
        }

        if (data.cancelPending) {
            const deferred = this.deferredUIOpen;
            if (!deferred) return;
            deferred.cancelPending = true;
            if (deferred.ctrl) {
                deferred.ctrl.cancelAfterCover();
                this.deferredUIOpen = undefined;
            }
            return;
        }

        const deferred = this.deferredUIOpen;
        if (deferred) {
            if (data.waitForTarget) return;
            deferred.nextData = data;
            if (!deferred.ctrl) return;
            if (deferred.ctrl.continueAfterCover(data)) {
                this.deferredUIOpen = undefined;
                return;
            }
            this.deferredUIOpen = undefined;
        }

        if (data.waitForTarget) {
            const deferredTransition: DeferredUIOpen = {};
            this.deferredUIOpen = deferredTransition;
            await this.startDeferredUIOpen(data, deferredTransition);
            return;
        }

        const requestVersion = ++this.uiOpenRequestVersion;
        const manager = UIManager.Instance;
        manager.startPopSleep();
        let popupSleepTransferred = false;
        try {
            const ctrl = await this.prepareUIOpen();
            if (!ctrl) return;
            if (
                !cc.isValid(this, true) ||
                !cc.isValid(ctrl, true) ||
                !cc.isValid(ctrl.node, true) ||
                manager !== UIManager.Instance
            ) {
                if (manager.GetUIView(UIName.UIOpen) === ctrl.node) manager.DestroyUIView(UIName.UIOpen);
                return;
            }
            if (requestVersion !== this.uiOpenRequestVersion || manager.GetUIView(UIName.UIOpen) !== ctrl.node) {
                return;
            }
            try {
                ctrl.takePopupSleepOwnership(manager);
                popupSleepTransferred = true;
                ctrl.initData(data);
            } catch (error) {
                console.error('[UIController] UIOpen init failed:', error);
                if (manager.GetUIView(UIName.UIOpen) === ctrl.node) {
                    manager.DestroyUIView(UIName.UIOpen);
                }
            }
        } finally {
            if (!popupSleepTransferred && cc.isValid(manager, true)) {
                manager.endPopSleep();
            }
        }
    }

    private async startDeferredUIOpen(data: UIOpenData, deferred: DeferredUIOpen): Promise<void> {
        const requestVersion = ++this.uiOpenRequestVersion;
        const manager = UIManager.Instance;
        manager.startPopSleep();
        let popupSleepTransferred = false;
        let initialized = false;
        let fallbackData: UIOpenData | undefined;
        try {
            const ctrl = await this.prepareUIOpen();
            if (!ctrl) return;
            if (
                !cc.isValid(this, true) ||
                !cc.isValid(ctrl, true) ||
                !cc.isValid(ctrl.node, true) ||
                manager !== UIManager.Instance
            ) {
                if (manager.GetUIView(UIName.UIOpen) === ctrl.node) manager.DestroyUIView(UIName.UIOpen);
                return;
            }
            if (
                this.deferredUIOpen !== deferred ||
                requestVersion !== this.uiOpenRequestVersion ||
                manager.GetUIView(UIName.UIOpen) !== ctrl.node
            ) {
                return;
            }
            ctrl.takePopupSleepOwnership(manager);
            popupSleepTransferred = true;
            deferred.ctrl = ctrl;
            ctrl.initData(data);
            initialized = true;
            if (deferred.cancelPending) {
                ctrl.cancelAfterCover();
                this.deferredUIOpen = undefined;
            } else if (deferred.nextData) {
                const targetData = deferred.nextData;
                const continued = ctrl.continueAfterCover(targetData);
                this.deferredUIOpen = undefined;
                if (!continued) fallbackData = targetData;
            }
        } catch (error) {
            console.error('[UIController] deferred UIOpen init failed:', error);
            const view = manager.GetUIView(UIName.UIOpen);
            if (view) manager.DestroyUIView(UIName.UIOpen);
        } finally {
            if (!popupSleepTransferred && cc.isValid(manager, true)) {
                manager.endPopSleep();
            }
            if (!initialized && this.deferredUIOpen === deferred) {
                if (!deferred.cancelPending) fallbackData = deferred.nextData;
                this.deferredUIOpen = undefined;
            }
            if (fallbackData && cc.isValid(this, true)) void this.UIOpen(fallbackData);
        }
    }

    async uiGame(data?: UIOpenCallbackData) {
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        if (gameView && gameView.isValid) {
            // 复用已有局内页面时不会再走 onLoad，进入回调前同样清理遮罩。
            this.emitUI(UIEventName.UIGame_showMask, false);
            if (data?.openCallback) {
                this.emitUI(data.openCallback);
            }
            return;
        }

        await this.UIOpen({
            ...(data || {}),
            openID: OpenID.Game,
        });
    }

    async uiGameMist(data?: { returnOpenID?: number }): Promise<void> {
        await this.openMistBoard(OpenID.Mist, data);
    }

    async uiGameMining(data?: { returnOpenID?: number }): Promise<void> {
        await this.openMistBoard(OpenID.Mining, data);
    }

    async uiGameMist2(data?: { returnOpenID?: number }): Promise<void> {
        await this.openMistBoard(OpenID.Mist2, data);
    }

    private async openMistBoard(openID: number, data?: { returnOpenID?: number }): Promise<void> {
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        const explicitReturnOpenID = data?.returnOpenID;
        const returnOpenID =
            explicitReturnOpenID === OpenID.Game || explicitReturnOpenID === OpenID.Main
                ? explicitReturnOpenID
                : gameView && gameView.isValid && gameView.activeInHierarchy
                  ? OpenID.Game
                  : OpenID.Main;

        await this.UIOpen({
            openID,
            returnOpenID,
        });
    }

    enterMain(): void {
        if (ServiceLocator.has(ServiceName.ResHelp)) {
            const resHelpService = ServiceLocator.get<IResHelpService>(ServiceName.ResHelp);
            void resHelpService.requestMiniCloudWarmup().catch(error => {
                cc.warn('[UIController] mini-cloud background warmup failed', error);
            });
            void resHelpService.requestLockedCloudWarmup().then(
                ready => {
                    if (!ready && !this.exitStarted && !ResManager.Instance?.isExiting) {
                        cc.warn('[UIController] locked clouds are still warming; UIMain will load them on demand');
                    }
                },
                error => {
                    if (!this.exitStarted && !ResManager.Instance?.isExiting) {
                        cc.warn('[UIController] locked-cloud background warmup failed', error);
                    }
                },
            );
        }
        // Let the other enterMain listeners prepare the Root loading state first.
        void Promise.resolve().then(() => {
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            if (this.shouldOpenMainBehindRootLoading()) {
                void this.openMainBehindRootLoading();
                return;
            }
            this.uiMain();
        });
    }

    private shouldOpenMainBehindRootLoading(): boolean {
        const requestedByRootLoading = this.rootLoadingMainEntryRequested;
        this.rootLoadingMainEntryRequested = false;
        if (!requestedByRootLoading) return false;
        const manager = UIManager.Instance;
        if (!manager) return false;
        if (this.rootMainEntryOpened) return false;
        const hasActiveUIView = manager.uiRoot.children.some(child => child.isValid && child.activeInHierarchy);
        if (hasActiveUIView) return false;
        this.rootMainEntryOpened = true;
        return true;
    }

    public prepareRootLoadingMainEntry(): void {
        this.rootLoadingMainEntryRequested = true;
    }

    private async openMainBehindRootLoading(): Promise<void> {
        let mainCtrl: UIMainUICtrl | null;
        try {
            mainCtrl = await this.openUI(UIName.UIMain, UIMainUICtrl);
        } catch (error) {
            ErrorMessage.reportMainEntryError(error, 'main_open');
            cc.error('[UIController] direct initial UIMain open failed; falling back to UIOpen', error);
            this.uiMain();
            return;
        }
        if (!mainCtrl) {
            if (!this.exitStarted && !ResManager.Instance?.isExiting) this.uiMain();
            return;
        }

        void mainCtrl.requestCloudWarmup().catch(error => {
            cc.error('[UIController] background UIMain cloud warmup failed', error);
        });
        try {
            await mainCtrl.waitForInitialViewportReady();
        } catch (error) {
            if (this.exitStarted || ResManager.Instance?.isExiting) return;
            ErrorMessage.reportMainEntryError(error, 'main_viewport');
        }
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        // Keep listeners synchronized with initial map readiness even when no UIOpen view was created.
        this.emitUI(UIEventName.UIOpen_closed);
    }

    public waitForRootMainEntryViewportReady(): Promise<void> {
        const mainView = UIManager.Instance?.GetUIView(UIName.UIMain);
        const mainCtrl = mainView ? mainView.getComponent(UIMainUICtrl) : null;
        return mainCtrl ? mainCtrl.waitForInitialViewportReady() : Promise.resolve();
    }

    public getRootMainEntryDiagnostics(): Record<string, string | number | boolean> {
        const mainView = UIManager.Instance?.GetUIView(UIName.UIMain);
        const mainCtrl = mainView && cc.isValid(mainView, true) ? mainView.getComponent(UIMainUICtrl) : null;
        return mainCtrl ? mainCtrl.getEntryDiagnostics() : { 'main_view_status': 'unavailable' };
    }

    async uiSet(data: { type: number }) {
        const ctrl = await this.openUI(UIName.UISet, UISetUICtrl);
        if (!ctrl) return;
        ctrl.initData(data.type);
    }

    uiBack() {
        this.openUI(UIName.UIBack, UIBackUICtrl);
    }

    uiMain() {
        this.UIOpen({ openID: OpenID.Main });
    }

    uiNotCoinTip() {
        this.openUI(UIName.UINotCoinTip, UINotCoinTipUICtrl);
    }

    async UIWarehouse() {
        try {
            const ctrl = await this.openUI(UIName.UIWarehouse, UIWarehouseUICtrl);
            if (ctrl || UIManager.Instance.GetUIView(UIName.UIWarehouse)) {
                return;
            }
        } catch (error) {
            console.error('UIWarehouse open failed:', error);
        }
        this.emitUI(UIEventName.UIGame_setWarehouseButtonState, false);
    }
    async UIMainGuide() {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (guideModel.isLinearGuideDisabled()) {
            return;
        }
        const existingView = UIManager.Instance.GetUIView(UIName.UIMainGuide);
        if (existingView && cc.isValid(existingView, true)) {
            if (!existingView.getComponent(UIMainGuideUICtrl)) {
                existingView.addComponent(UIMainGuideUICtrl);
            }
            return;
        }
        const ctrl = await this.openGuideUI(UIName.UIMainGuide, UIMainGuideUICtrl);
        if (!ctrl) {
            this.closeLinearGuideAfterLoadFailure(UIName.UIMainGuide);
        }
    }
    async UIMainTriggerGuide(data?: MainTriggerGuideOpenData) {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const guideTriggerId = Number(data?.guideTriggerID || data?.guideTriggerId || 0);
        if (!guideModel.hasGuideTrigger(guideTriggerId)) {
            return;
        }
        const hostUI = [GuideTriggerDaySignID, GuideTriggerDaySignExtraID].includes(guideTriggerId)
            ? UIName.UIDaySign
            : [GuideTriggerSeasonID, GuideTriggerSeasonSpecialTaskID].includes(guideTriggerId)
              ? UIName.UISeasonMain
              : guideTriggerId === GuideTriggerPowerBuyID &&
                  UIManager.Instance.GetUIView(UIName.UIGame)?.activeInHierarchy
                ? UIName.UIGame
                : UIName.UIMain;
        await this.openSerializedTriggerGuide({ id: guideTriggerId, hostUI, guideUI: UIName.UIMainGuide }, async () => {
            guideModel.setMainTriggerGuideOpenData(data);
            const ctrl = await this.openGuideUI(UIName.UIMainGuide, UIMainGuideUICtrl);
            if (!ctrl) this.closeGuideTriggerAfterLoadFailure(UIName.UIMainGuide, guideTriggerId);
        });
    }
    async UILevel(data: { id: number; num: number }[]) {
        const ctrl = await this.openUI(UIName.UILevel, UILevelUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    private hasTipDetailView() {
        const currentView = UIManager.Instance.GetUIView(UIName.UITipDetail);
        if (currentView && cc.isValid(currentView, true)) {
            return true;
        }
        const uiRoot = UIManager.Instance.uiRoot;
        return !!uiRoot?.children.some(child => cc.isValid(child, true) && !!child.getComponent(UITipDetailUICtrl));
    }

    async UITipDetail(data: TipDetailOpenData) {
        if (this.tipDetailOpening || (!data.allowNext && this.hasTipDetailView())) {
            if (data.allowNext) {
                data.onOpenSettled?.();
            } else {
                data.onOpenFailed?.();
            }
            return;
        }

        this.tipDetailOpening = true;
        try {
            const ctrl = await this.openUI(UIName.UITipDetail, UITipDetailUICtrl, { top: true });
            if (!ctrl) {
                data.onOpenFailed?.();
                return;
            }
            ctrl.initData(data);
            data.onOpenSettled?.();
        } catch (error) {
            data.onOpenFailed?.();
            throw error;
        } finally {
            this.tipDetailOpening = false;
        }
    }
    async UICommonBox(data: { id: number }) {
        const ctrl = await this.openUI(UIName.UICommonBox, UICommonBoxUICtrl, { top: true });
        if (!ctrl) return;
        ctrl.initData(data);
    }
    // 对对碰
    async UIMatchPairsStart(data: { callBack?: string }) {
        const ctrl = await this.openUI(UIName.UIMatchPairsStart, UIMatchPairsStartUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIMatchPairsMain(data?: { callBack?: string }) {
        const ctrl = await this.openUI(UIName.UIMatchPairsMain, UIMatchPairsMainUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIMatchPairsSelectLucky(data?: MatchPairsSelectLuckyData) {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadMatchPairsJson();
        const ctrl = await this.openUI(UIName.UIMatchPairsSelectLucky, UIMatchPairsSelectLuckyUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    UIMatchPairsBuy() {
        this.openUI(UIName.UIMatchPairsBuy, UIMatchPairsBuyUICtrl);
    }

    async UIMatchPairsBuyTip(data?: { texts: string[] }) {
        const ctrl = await this.openUI(UIName.UIMatchPairsBuyTip, UIMatchPairsBuyTipUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    public async UIBakingContest(data?: { popupConfig?: PopupInstanceConfig }): Promise<void> {
        const model = DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData);
        if (
            !model?.canEnter() ||
            model.hasNaturallyExpired ||
            !model.hasInfo ||
            UIManager.Instance.GetUIView(UIName.UIBakingContest)
        )
            return;
        const season = model.season;
        const owner = PlayerManager.getInstance().role_id;
        const pendingMatchId = model.needsSettlement ? model.snapshot?.matchId : undefined;
        const isCurrent = (): boolean =>
            model.season === season &&
            !model.hasNaturallyExpired &&
            model.canEnter() &&
            model.hasInfo &&
            (pendingMatchId === undefined || (model.needsSettlement && model.snapshot?.matchId === pendingMatchId)) &&
            PlayerManager.getInstance().role_id === owner &&
            model === DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData);
        let viewResources: BakingContestViewResources;
        const opened = await this.openUI(UIName.UIBakingContest, UIBakingContestUICtrl, {
            popupConfig: data?.popupConfig,
            isCurrent,
            prepareView: (view: cc.Node): void => {
                view.getChildByName('root').active = false;
            },
            prepareResources: async (resources: UIOpenResources): Promise<void> => {
                const [
                    rewardNodePrefab,
                    playerPrefab,
                    timerPrefab,
                    baguettePrefab,
                    rewardBubblePrefab,
                    medalRewardPrefab,
                    milestoneEffectPrefab,
                    vsEffectPrefab,
                ] = await Promise.all([
                    resources.loadPrefab(UIName.UIBakingContestRewardNode),
                    resources.loadPrefab(UIName.UIBakingContestPlayer),
                    resources.loadPrefab(UIName.UICommonTimer),
                    resources.loadPrefab(UIName.UIBakingContestBaguette),
                    resources.loadPrefab(UIName.UIRewardBubble),
                    resources.loadPrefab(UIName.UIBakingContestMedalReward),
                    resources.loadPrefab(ArtPath['FX_hecheng1'].path).catch((error: unknown): undefined => {
                        console.error('[BakingContest] 里程碑特效加载失败', error);
                        return undefined;
                    }),
                    resources.loadPrefab(ArtPath['FX_vs'].path).catch((error: unknown): undefined => {
                        console.error('[BakingContest] VS特效加载失败', error);
                        return undefined;
                    }),
                ]);
                viewResources = {
                    rewardNodePrefab,
                    playerPrefab,
                    timerPrefab,
                    baguettePrefab,
                    rewardBubblePrefab,
                    medalRewardPrefab,
                    milestoneEffectPrefab,
                    vsEffectPrefab,
                };
            },
            initialize: (ctrl: UIBakingContestUICtrl): void => {
                ctrl.initialize(model, viewResources);
            },
        });
        if (opened && isCurrent()) model.acknowledgeStart();
    }

    public async UIBakingContestStart(data?: { season?: number }): Promise<void> {
        let timerPrefab: cc.Prefab;
        await this.openUI(UIName.UIBakingContestStart, UIBakingContestStartUICtrl, {
            prepareView: (view: cc.Node): void => {
                view.getChildByName('root').active = false;
            },
            prepareResources: async (resources: UIOpenResources): Promise<void> => {
                timerPrefab = await resources.loadPrefab(UIName.UICommonTimer);
            },
            initialize: (ctrl: UIBakingContestStartUICtrl): Promise<void> => ctrl.initData(data, timerPrefab),
        });
    }

    public async UIBakingContestEnded(data?: BakingContestEndedData): Promise<void> {
        const model = DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData);
        const params = data ?? (model ? { reason: model.endReason, season: model.season } : undefined);
        if (!params || UIManager.Instance.GetUIView(UIName.UIBakingContestEnded)) return;
        const isCurrent = (): boolean =>
            params.season === undefined ||
            (!!model &&
                model.season === params.season &&
                model.canShowEndNotice &&
                model.endReason === params.reason &&
                model === DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData));
        if (!isCurrent()) return;
        await this.openUI(UIName.UIBakingContestEnded, UIBakingContestEndedUICtrl, {
            isCurrent,
            prepareView: (view: cc.Node): void => {
                view.getChildByName('root').active = false;
            },
            prepareResources: async (): Promise<void> => {},
            initialize: (ctrl: UIBakingContestEndedUICtrl): void => {
                ctrl.initData(params);
            },
        });
    }

    public async UIBakingContestWin(data: { token: number }): Promise<void> {
        if (
            this.preparedUIRequests.has(UIName.UIBakingContestWin) ||
            UIManager.Instance.GetUIView(UIName.UIBakingContestWin)
        )
            return;
        const owner = UIManager.Instance.GetUIView(UIName.UIBakingContest);
        const parent = owner?.getComponent(UIBakingContestUICtrl);
        const model = DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData);
        const step = parent?.getWinPresentation(data.token);
        if (!owner || !parent || !model || !step) return;
        const isCurrent = (): boolean =>
            cc.isValid(owner, true) &&
            parent.getWinPresentation(data.token) === step &&
            UIManager.Instance.GetUIView(UIName.UIBakingContest) === owner &&
            DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData) === model;
        let medalRewardPrefab: cc.Prefab;
        let mvpEffectPrefab: cc.Prefab;
        let winEffectPrefab: cc.Prefab;
        let bgEffectPrefab: cc.Prefab;
        const opened = await this.openUI(UIName.UIBakingContestWin, UIBakingContestWinUICtrl, {
            isCurrent,
            prepareView: (view: cc.Node): void => {
                view.getChildByName('root').active = false;
                ['获胜', 'MVP结算02'].forEach((name): void => {
                    const reference = view.getChildByName(name);
                    if (reference) reference.active = false;
                });
            },
            prepareResources: async (resources: UIOpenResources): Promise<void> => {
                [medalRewardPrefab, mvpEffectPrefab, winEffectPrefab, bgEffectPrefab] = await Promise.all([
                    resources.loadPrefab(UIName.UIBakingContestMedalReward),
                    resources.loadPrefab(ArtPath['FX_tongyongguang'].path),
                    resources.loadPrefab(ArtPath['FX_shengliguang'].path),
                    resources.loadPrefab(ArtPath['FX_fgdsmvp'].path),
                ]);
            },
            initialize: (ctrl: UIBakingContestWinUICtrl): void => {
                ctrl.initialize({
                    model,
                    step,
                    owner,
                    target: parent.getWinHatTarget(),
                    medalRewardPrefab,
                    mvpEffectPrefab,
                    winEffectPrefab,
                    bgEffectPrefab,
                });
            },
        });
        if (!opened && isCurrent())
            this.emitUI(UIEventName.BakingContest_winSignal, { token: data.token, kind: 'failed' });
    }

    public async UIBakingContestDesc(): Promise<void> {
        if (
            this.preparedUIRequests.has(UIName.UIBakingContestDesc) ||
            UIManager.Instance.GetUIView(UIName.UIBakingContestDesc)
        )
            return;
        const owner = UIManager.Instance.GetUIView(UIName.UIBakingContest);
        const model = DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData);
        if (!owner || !model?.canEnter()) {
            this.emitUI(UIEventName.BakingContest_rulesClosed);
            return;
        }
        const season = model.season;
        const ctrl = await this.openUI(UIName.UIBakingContestDesc, UIBakingContestDescUICtrl, {
            isCurrent: (): boolean =>
                cc.isValid(owner, true) &&
                model.season === season &&
                UIManager.Instance.GetUIView(UIName.UIBakingContest) === owner &&
                DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData) === model,
            prepareResources: async (): Promise<void> => {},
            initialize: (view: UIBakingContestDescUICtrl): void => {
                view.initialize();
            },
        });
        if (!ctrl) this.emitUI(UIEventName.BakingContest_rulesClosed);
    }

    public async UITreasureDrift(data?: { popupConfig?: PopupInstanceConfig }): Promise<void> {
        const model = DataManager.getInstance()?.getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData);
        if (!model?.canEnter() || UIManager.Instance.GetUIView(UIName.UITreasureDrift)) return;
        const season = model.season;
        const isCurrent = (): boolean =>
            model === DataManager.getInstance()?.getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData) &&
            model.season === season &&
            model.canEnter();
        let cardPrefab: cc.Prefab;
        let timerPrefab: cc.Prefab;
        let rewardPrefab: cc.Prefab;
        let glowPrefab: cc.Prefab;
        let collectPrefab: cc.Prefab;
        let revealContent: (() => void) | undefined;
        const opened = await this.openUI(UIName.UITreasureDrift, UITreasureDriftUICtrl, {
            popupConfig: data?.popupConfig,
            isCurrent,
            prepareView: (view: cc.Node): void => {
                revealContent = UITreasureDriftUICtrl.prepareView(view);
            },
            prepareResources: async (resources: UIOpenResources): Promise<void> => {
                const prepared = await Promise.all([
                    resources.loadPrefab(UIName.UITreasureDriftCard),
                    resources.loadPrefab(UIName.UICommonTimer),
                    resources.loadPrefab(UIName.UITreasureDriftReward),
                    resources.loadPrefab(UIName.UITreasureDriftGlow),
                    resources.loadPrefab(ArtPath['FX_qiehuati'].path),
                    model.hasRewardConfig && (!model.isOpen() || model.pendingEndReason)
                        ? Promise.resolve()
                        : model.netDriftInfo(),
                ]);
                [cardPrefab, timerPrefab, rewardPrefab, glowPrefab, collectPrefab] = prepared;
            },
            initialize: (ctrl: UITreasureDriftUICtrl): void => {
                if (!isCurrent()) {
                    UIManager.Instance.destroyFailedUIView(UIName.UITreasureDrift, ctrl.node);
                    return;
                }
                revealContent?.();
                ctrl.initialize(model, { cardPrefab, timerPrefab, rewardPrefab, glowPrefab, collectPrefab });
            },
        });
        if (opened && isCurrent()) model.acknowledgeStart();
    }

    public async UITreasureDriftEnded(data: TreasureDriftEndedData): Promise<void> {
        if (UIManager.Instance.GetUIView(UIName.UITreasureDriftEnded)) return;
        const model =
            data.season === undefined
                ? undefined
                : DataManager.getInstance()?.getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData);
        await this.openUI(UIName.UITreasureDriftEnded, UITreasureDriftEndedUICtrl, {
            isCurrent: (): boolean =>
                data.season === undefined ||
                (!!model &&
                    model.season === data.season &&
                    model ===
                        DataManager.getInstance()?.getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData) &&
                    model.canShowEndPopup(data.reason, data.previousSeason)),
            prepareResources: async (): Promise<void> => {},
            initialize: (ctrl: UITreasureDriftEndedUICtrl): void => {
                ctrl.initData(data);
            },
        });
    }

    async UIMatchPairsRule() {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadMatchPairsJson();
        await this.openUI(UIName.UIMatchPairsRule, UIMatchPairsRuleUICtrl);
    }

    async UIMatchPairsResult(data: MatchPairsResultData): Promise<void> {
        const manager = UIManager.Instance;
        const isCurrent = (): boolean =>
            !this.exitStarted &&
            !ResManager.Instance?.isExiting &&
            manager === UIManager.Instance &&
            cc.isValid(data.owner, true) &&
            data.owner.getComponent(UIMatchPairsMainUICtrl)?.isResultRequestCurrent(data) === true;
        let ctrl: UIMatchPairsResultUICtrl | null = null;
        try {
            if (!isCurrent()) return;
            await ServiceLocator.get<IJsonService>(ServiceName.Json).loadMatchPairsJson();
            if (!isCurrent()) return;
            ctrl = await this.openUI(UIName.UIMatchPairsResult, UIMatchPairsResultUICtrl);
            if (!isCurrent()) {
                if (ctrl) manager.destroyFailedUIView(UIName.UIMatchPairsResult, ctrl.node);
                return;
            }
            if (!ctrl || !cc.isValid(ctrl, true) || !cc.isValid(ctrl.node, true)) {
                throw new Error('MatchPairs result view unavailable');
            }
            if (!ctrl.initData(data)) throw new Error('MatchPairs result view not ready');
        } catch (error) {
            if (ctrl) manager.destroyFailedUIView(UIName.UIMatchPairsResult, ctrl.node);
            if (isCurrent()) {
                console.error('[UIController] failed to open MatchPairs result:', error);
                this.emitUI(UIEventName.UIMatchPairs_resultOpenFailed, data);
            }
        }
    }

    async UIMatchPairsEnded(data: { num?: number; callBack?: string }) {
        const ctrl = await this.openUI(UIName.UIMatchPairsEnded, UIMatchPairsEndedUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    UIMatchPairsDesc() {
        this.openUI(UIName.UIMatchPairsDesc, UIMatchPairsDescUICtrl);
    }

    async UICoinRaceMain(data: { callBack?: string }) {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadCoinRaceJson();
        const ctrl = await this.openUI(UIName.UICoinRaceMain, UICoinRaceMainUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UICoinRaceRound(data: { round: number; isJump?: boolean; callBack?: string }) {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadCoinRaceJson();
        const ctrl = await this.openUI(UIName.UICoinRaceRound, UICoinRaceRoundUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    UICoinRacePreview() {
        this.openUI(UIName.UICoinRacePreview, UICoinRacePreviewUICtrl);
    }

    public async UICoinRaceCompleteTip(data: CoinRaceCompleteTipData): Promise<void> {
        const model = DataManager.getInstance().getModel<CoinRaceDataModel>(ModelName.CoinRaceData);
        try {
            if (!model?.canShowCompleteTip(data)) return;
            const ctrl = await this.openUI(UIName.UICoinRaceCompleteTip, UICoinRaceCompleteTipUICtrl);
            if (!ctrl) return;
            if (
                model !== DataManager.getInstance().getModel<CoinRaceDataModel>(ModelName.CoinRaceData) ||
                !model.canShowCompleteTip(data)
            ) {
                ctrl.closeSelf();
                return;
            }
            ctrl.initData(data);
        } catch (error) {
            cc.error('[CoinRace] Failed to open completion tip', error);
        } finally {
            model?.finishCompleteTipRequest(data);
        }
    }

    async UICoinRaceResult(data?: { rank?: number; rewards?: Item[] }) {
        const ctrl = await this.openUI(UIName.UICoinRaceResult, UICoinRaceResultUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UICoinRaceEnded(data?: { callBack?: string; historicalRanks?: number[] }) {
        const ctrl = await this.openUI(UIName.UICoinRaceEnded, UICoinRaceEndedUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UICommonReward(data: {
        rewards: Item[] | httpItem[];
        activityId?: number;
        callback?: string;
        failedCallback?: string;
        closeCallback?: string;
        title?: string;
        flyTargets?: CommonRewardFlyTarget[];
        enterSound?: string;
    }): Promise<void> {
        let ctrl: UICommonRewardUICtrl | null = null;
        try {
            ctrl = await this.openUI(UIName.UICommonReward, UICommonRewardUICtrl);
            if (ctrl) {
                ctrl.initData(
                    data.activityId === ActivityType.MistBoard2
                        ? { ...data, preferredItemAtlas: PlistConfig.synitem4_1.name }
                        : data,
                );
                return;
            }
        } catch (error) {
            if (ctrl) UIManager.Instance.destroyFailedUIView(UIName.UICommonReward, ctrl.node);
            console.error('[UIController] UICommonReward failed', error);
        }
        // 加载或初始化失败也结束调用方等待，避免奖励表现流程永久停留。
        if (data.failedCallback) this.emitUI(data.failedCallback);
        else if (data.callback) this.emitUI(data.callback);
    }

    async UICommonRewardFly(data: CommonRewardFlyRequestData): Promise<void> {
        let ctrl: UICommonRewardFlyUICtrl | null = null;
        try {
            ctrl = await this.openUI(UIName.UICommonRewardFly, UICommonRewardFlyUICtrl);
            if (ctrl) {
                await ctrl.initData(data);
                return;
            }
        } catch (error) {
            console.error('[UIController] UICommonRewardFly failed', error);
            if (ctrl) {
                ctrl.finishWithoutEffects();
                return;
            }
        }
        this.completeCommonRewardFlyWithoutEffects(data);
    }

    private completeCommonRewardFlyWithoutEffects(data: CommonRewardFlyRequestData) {
        data['flyData'].items.forEach(item => {
            if (!item.destNode || item.arrived || !cc.isValid(item.destNode)) {
                return;
            }
            item.arrived = true;
            this.emitUI(UIEventName.UICommonRewardFly_itemArrived, {
                itemId: item.id,
                destNode: item.destNode,
            });
        });
        this.emitUI(UIEventName.UIGame_setItems);
        if (data['callBack']) {
            this.emitUI(data['callBack']);
        }
    }

    async UIRealPersonPkStart(data: { callBack?: string }) {
        const ctrl = await this.openUI(UIName.UIRealPersonPkStart, UIRealPersonPkStartUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIRealPersonPkMain(data: { isStart: boolean; callBack?: string }) {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadRealPersonPkJson();
        const ctrl = await this.openUI(UIName.UIRealPersonPkMain, UIRealPersonPkMainUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIRealPersonPkRound(): Promise<void> {
        await this.openUI(UIName.UIRealPersonPkRound, UIRealPersonPkRoundUICtrl, {
            prepareResources: (): Promise<void> => ServiceLocator.get<IJsonService>(ServiceName.Json).loadRealPersonPkJson(),
            // 控制器在配置就绪后挂载，沿用 onLoad 完成初始化。
            initialize: (): void => {},
        });
    }

    async UIRealPersonPkPreview() {
        await this.openUI(UIName.UIRealPersonPkPreview, UIRealPersonPkPreviewUICtrl);
    }

    async UIRealPersonPkResult(data?: { rank?: number; rewards?: Item[] }) {
        const ctrl = await this.openUI(UIName.UIRealPersonPkResult, UIRealPersonPkResultUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIRealPersonPkEnded(data?: { callBack?: string }) {
        const ctrl = await this.openUI(UIName.UIRealPersonPkEnded, UIRealPersonPkEndedUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIRealPersonPkFail(data: { callBack?: string }) {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadRealPersonPkJson();
        const ctrl = await this.openUI(UIName.UIRealPersonPkFail, UIRealPersonPkFailUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIRealPersonPkDesc() {
        await this.openUI(UIName.UIRealPersonPkDesc, UIRealPersonPkDescUICtrl);
    }

    async UICardCollectMain(data?: { callBack?: string }) {
        await this.openUI(UIName.UICardCollectMain, UICardCollectMainUICtrl, {
            prepareView: (view: cc.Node): void => UICardCollectMainUICtrl.prepareView(view),
            prepareResources: resources => UICardCollectMainUICtrl.prepareResources(data, resources),
            initialize: ctrl => ctrl.initData(data),
        });
    }

    async UICardCollectGroup(data?: { groupId?: number }) {
        const ctrl = await this.openUI(UIName.UICardCollectGroup, UICardCollectGroupUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UICardCollectDesc() {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadCardCollectJson();
        await this.openUI(UIName.UICardCollectDesc, UICardCollectDescUICtrl);
    }

    async UICardCollectOpen(data?: CardCollectionOpenData): Promise<void> {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadCardCollectJson();
        const model = DataManager.getInstance().getModel<CardCollectDataModel>(ModelName.CardCollectData);
        model?.reportCardCollectionOpenConfigMissing(data);
        const ctrl = await this.openUI(UIName.UICardCollectOpen, UICardCollectOpenUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UICardCollectShop() {
        const isCurrent = this.captureCardCollectUIContext();
        if (!isCurrent()) return;
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadCardCollectJson();
        if (!isCurrent()) return;
        const ctrl = await this.openUI(UIName.UICardCollectShop, UICardCollectShopUICtrl);
        if (ctrl && !isCurrent()) UIManager.Instance.destroyFailedUIView(UIName.UICardCollectShop, ctrl.node);
    }

    async UICardCollectReward(data: { groupId: number; rewards: Item[] }) {
        const ctrl = await this.openUI(UIName.UICardCollectReward, UICardCollectRewardUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UICardCollectReset(data: CardCollectResetData): Promise<void> {
        if (!CardCollectAlbumUpgradeEnabled) return;
        const isCurrent = this.captureCardCollectUIContext();
        if (!isCurrent()) return;
        await this.openUI(UIName.UICardCollectReset, UICardCollectResetUICtrl, {
            isCurrent,
            prepareView: (view: cc.Node): void => UICardCollectResetUICtrl.prepareView(view),
            prepareResources: (resources: UIOpenResources): Promise<void> =>
                UICardCollectResetUICtrl.prepareResources(resources),
            initialize: (ctrl: UICardCollectResetUICtrl): Promise<void> => ctrl.initData(data),
        });
    }

    async UICardCollectResetTip(data: CardCollectResetTipData): Promise<void> {
        if (!CardCollectAlbumUpgradeEnabled) return;
        const isCurrent = this.captureCardCollectUIContext();
        if (!isCurrent()) return;
        await this.openUI(UIName.UICardCollectResetTip, UICardCollectResetTipUICtrl, {
            isCurrent,
            prepareResources: (): Promise<void> =>
                ServiceLocator.get<IJsonService>(ServiceName.Json).loadCardCollectJson(),
            initialize: (ctrl: UICardCollectResetTipUICtrl): void => ctrl.initData(data),
        });
    }

    async UICardCollectResetSuccess(data: CardCollectResetSuccessData): Promise<void> {
        const isCurrent = this.captureCardCollectUIContext();
        if (!isCurrent()) return;
        const ctrl = await this.openUI(UIName.UICardCollectResetSuccess, UICardCollectResetSuccessUICtrl, {
            isCurrent,
            prepareView: (view: cc.Node): void => UICardCollectResetSuccessUICtrl.prepareView(view),
            prepareResources: (resources: UIOpenResources): Promise<void> =>
                UICardCollectResetSuccessUICtrl.prepareResources(resources),
            initialize: (ctrl: UICardCollectResetSuccessUICtrl): Promise<void> => ctrl.initData(data),
        });
        if (!ctrl && isCurrent()) this.emitUI(UIEventName.UICardCollect_refreshAfterRestart);
    }

    private captureCardCollectUIContext(): () => boolean {
        const model = DataManager.getInstance().getModel<CardCollectDataModel>(ModelName.CardCollectData);
        const season = model?.season;
        const round = model?.albumRound;
        return (): boolean =>
            !!model &&
            model.isOpen() &&
            model.season === season &&
            model.albumRound === round &&
            model === DataManager.getInstance().getModel<CardCollectDataModel>(ModelName.CardCollectData);
    }

    async UICardCollectExchange(data: { id: number; exchangeData: CardCollectExchangeInfo[] }) {
        const ctrl = await this.openUI(UIName.UICardCollectExchange, UICardCollectExchangeUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UICardCollectLookCard(data: {
        cardId: number;
        num: number;
        worldPos: cc.Vec2;
        scale: number;
        isNew: boolean;
    }) {
        const ctrl = await this.openUI(UIName.UICardCollectLookCard, UICardCollectLookCardUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UICardCollectStart(data: { callBack?: string }) {
        const ctrl = await this.openUI(UIName.UICardCollectStart, UICardCollectStartUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UICardCollectEnded(data?: {
        curCardNum: number;
        maxCardNum: number;
        curGroupNum: number;
        maxGroupNum: number;
        callBack?: string;
    }) {
        const ctrl = await this.openUI(UIName.UICardCollectEnded, UICardCollectEndedUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UICommonClaim(data: {
        rewards: Item[];
        claimEventName?: string;
        desc?: string;
        popupConfig?: PopupInstanceConfig;
    }) {
        const ctrl = await this.openUI(UIName.UICommonClaim, UICommonClaimUICtrl, {
            popupConfig: data.popupConfig,
        });
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async uiCommonGameTip(data: { text: string; node: cc.Node; offsetX?: number }) {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            UIName.UICommonGameTip,
            cc.Prefab,
        )) as cc.Prefab;
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        const uiRoot = UIManager.Instance.uiRoot;
        if (!prefab || !uiRoot || !cc.isValid(uiRoot)) {
            return;
        }

        const view = cc.instantiate(prefab);
        const release = this.retainDynamicViewPrefab(view, prefab);
        uiRoot.addChild(view);
        view.zIndex = LayerZIndex.UIGame + 1;
        const ctrl = view.getComponent(UICommonGameTipUICtrl) || view.addComponent(UICommonGameTipUICtrl);
        ctrl.initText(data, release);
    }

    async uiCommonSpecialSkin(data: {
        itemId: number;
        destId: number;
        texts: string;
        callBack?: string;
        argument?: string;
    }) {
        const ctrl = await this.openUI(UIName.UICommonSpecialSkin, UICommonSpecialSkinUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UISpecialTipDetail(data: {
        id: number;
        text: string;
        max?: number;
        type?: number;
        onOpenSettled?: () => void;
        onOpenFailed?: () => void;
    }) {
        try {
            const ctrl = await this.openUI(UIName.UISpecialTipDetail, UISpecialTipDetailUICtrl);
            if (!ctrl) {
                data.onOpenFailed?.();
                return;
            }
            ctrl.initData(data);
            data.onOpenSettled?.();
        } catch (error) {
            data.onOpenFailed?.();
            throw error;
        }
    }

    async UIChooseTip(data: UIChooseTipData) {
        try {
            const ctrl = await this.openUI(UIName.UIChooseTip, UIChooseTipUICtrl);
            if (!ctrl) {
                if (data.type7BoxInfo) {
                    this.emitUI(UIEventName.UIChooseTip_OpenFailed);
                }
                return;
            }
            ctrl.initData(data);
        } catch (error) {
            if (data.type7BoxInfo) {
                UIManager.Instance.DestroyUIView(UIName.UIChooseTip);
                this.emitUI(UIEventName.UIChooseTip_OpenFailed);
                return;
            }
            throw error;
        }
    }

    async UIFeedBack(data?: UIFeedBackData) {
        try {
            const ctrl = await this.openUI(UIName.UIFeedBack, UIFeedBackUICtrl);
            if (data?.isCurrent && !data.isCurrent()) {
                if (ctrl && UIManager.Instance.GetUIView(UIName.UIFeedBack) === ctrl.node) {
                    UIManager.Instance.DestroyUIView(UIName.UIFeedBack);
                }
                return;
            }
            if (!ctrl) {
                data?.onOpenFailed?.();
                return;
            }
            ctrl.initData(data);
        } catch (error) {
            console.error('[UIController] UIFeedBack open failed:', error);
            data?.onOpenFailed?.();
        }
    }

    UISpeedTip() {
        this.openUI(UIName.UISpeedTip, UISpeedTipUICtrl, { top: true });
    }

    async UISpeedDetail(data?: UISpeedDetailData) {
        const manager = UIManager.Instance;
        let view: cc.Node | undefined;
        try {
            view = manager.GetUIView(UIName.UISpeedDetail);
            const ctrl =
                view && cc.isValid(view, true)
                    ? view.getComponent(UISpeedDetailUICtrl) || view.addComponent(UISpeedDetailUICtrl)
                    : await this.openUI(UIName.UISpeedDetail, UISpeedDetailUICtrl);
            if (!ctrl) return;
            view = ctrl.node;
            ctrl.initData(data);
        } catch (error) {
            if (view) manager.destroyFailedUIView(UIName.UISpeedDetail, view);
            this.requestCommonLoadingCleanup(manager);
            throw error;
        }
    }

    async UISpeedGuide(data?: UISpeedGuideData) {
        const currentView = UIManager.Instance.GetUIView(UIName.UISpeedGuide);
        const ctrl =
            currentView && cc.isValid(currentView)
                ? currentView.getComponent(UISpeedGuideUICtrl) || currentView.addComponent(UISpeedGuideUICtrl)
                : await this.openUI(UIName.UISpeedGuide, UISpeedGuideUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    UIAirDetail() {
        this.openUI(UIName.UIAirDetail, UIAirDetailUICtrl);
    }

    async UIAirFinish(data?: { textType?: 1 | 2; showText2?: boolean }) {
        const ctrl = await this.openUI(UIName.UIAirFinish, UIAirFinishUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIGiftDetail(data: GiftOrderDetailOpenData): Promise<void> {
        try {
            if (!data.isCurrent()) return;
            await this.openUI(UIName.UIGiftDetail, UIGiftDetailUICtrl, {
                isCurrent: data.isCurrent,
                prepareResources: async () => {},
                initialize: ctrl => ctrl.initData(data),
            });
        } catch (error) {
            console.error('[UIController] failed to open gift order detail', error);
        } finally {
            this.emitUI(UIEventName.UIGiftDetail_openFinished, data);
        }
    }

    async UIGiftFinish(data: GiftFinishData): Promise<void> {
        if (data.textType === 2 && !data.completionPresented) {
            const detail = await this.openUI(UIName.UIGiftDetail, UIGiftDetailUICtrl, {
                isCurrent: data.isCurrent,
                prepareResources: async () => {},
                initialize: ctrl => ctrl.initCompletion(data),
            });
            if (detail || !data.isCurrent()) return;
        }
        // 结束页保留队列席位，奖励飞行结束前仅用透明遮罩拦截点击。
        const ctrl = await this.openUI(UIName.UIGiftFinish, UIGiftFinishUICtrl, {
            isCurrent: data.isCurrent,
            prepareResources: async () => {},
            initialize: finish => finish.initData(data),
        });
        if (!ctrl || data.textType !== 2 || data.rewards.length === 0) return;
        const reward = await this.openUI(UIName.UICommonReward, UICommonRewardUICtrl, {
            isCurrent: () => cc.isValid(ctrl, true) && data.isCurrent(),
            prepareResources: async () => {},
            initialize: rewardCtrl =>
                rewardCtrl.initData({
                    rewards: data.rewards,
                    callback: UIEventName.UIGiftFinish_rewardClosed,
                }),
        });
        if (!reward && cc.isValid(ctrl, true)) ctrl.showFinish();
    }

    async UIOrderTips(data: { name: string; node: cc.Node; orderGuid: number }) {
        const ctrl = await this.openUI(UIName.UIOrderTips, UIOrderTipsUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async uiCommonGameIcon(data: {
        text: string;
        node: cc.Node;
        destNode: cc.Node;
        spriteFrame?: cc.SpriteFrame;
        iconSize?: number;
        floatDuration?: number;
        holdDuration?: number;
        flightDuration?: number;
        flightSpeed?: number;
        flightStartSpeed?: number;
        flightArcHeight?: number;
        flightPeakScaleMultiplier?: number;
        onArrived?: () => void;
        onFinished?: () => void;
        callback?: () => void;
    }) {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        if (GameBoardEffect.isEffectDisabled()) {
            (data.onFinished || data.callback)?.();
            return;
        }
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            UIName.UICommonGameIcon,
            cc.Prefab,
        )) as cc.Prefab;
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        const uiRoot = UIManager.Instance.uiRoot;
        if (
            GameBoardEffect.isEffectDisabled() ||
            !prefab ||
            !uiRoot ||
            !cc.isValid(uiRoot) ||
            !cc.isValid(data.node, true) ||
            !cc.isValid(data.destNode, true)
        ) {
            (data.onFinished || data.callback)?.();
            return;
        }

        const view = cc.instantiate(prefab);
        const release = this.retainDynamicViewPrefab(view, prefab);
        uiRoot.addChild(view);
        view.zIndex = LayerZIndex.UIGame + 1;
        const ctrl = view.getComponent(UICommonGameIconUICtrl) || view.addComponent(UICommonGameIconUICtrl);
        ctrl.initData(data, release);
    }

    async uiCommonGameMoreIcon(data: {
        node: cc.Node;
        renderParent?: cc.Node;
        renderZIndex?: number;
        destNode?: cc.Node;
        EffectPath?: string;
        effectPath?: string;
        trailEffectPath?: string;
        copyNode?: cc.Node;
        scaleMultiplier?: number;
        startDelay?: number;
        flightDuration?: number;
        num?: number;
        skipFireReward?: boolean;
        sequential?: boolean;
        sequentialInterval?: number;
        dynamicSourcePosition?: boolean;
        retainInAllModes?: boolean;
        skipResourceItemsRefresh?: boolean;
        effects?: {
            destNode: cc.Node;
            sourceNode?: cc.Node;
            EffectPath?: string;
            effectPath?: string;
            trailEffectPath?: string;
            copyNode?: cc.Node;
            scaleMultiplier?: number;
            startDelay?: number;
            scatterDelay?: number;
            holdDuration?: number;
            scatterDuration?: number;
            scatterExpandDuration?: number;
            scatterInitialRatio?: number;
            flightDuration?: number;
            exactFlightDuration?: boolean;
            flightSpeed?: number;
            flightStartSpeed?: number;
            flightArcHeight?: number;
            flightPeakScaleMultiplier?: number;
            skipPopScale?: boolean;
            skipScatter?: boolean;
            flightStartScaleRatio?: number;
            skipFireReward?: boolean;
            num: number;
            waitArrived?: boolean;
            onArrived?: (done?: () => void) => void;
        }[];
        onCreated?: () => void;
        onAllStarted?: () => void;
        onFinished?: () => void;
        callback?: () => void;
    }) {
        if (this.exitStarted || ResManager.Instance?.isExiting) return;
        if (GameBoardEffect.isEffectDisabled() && !data.retainInAllModes) {
            this.completeCommonGameMoreIconWithoutEffect(data);
            return;
        }
        if (!data.node || !cc.isValid(data.node)) {
            this.completeCommonGameMoreIconWithoutEffect(data);
            return;
        }

        let prefab: cc.Prefab;
        try {
            prefab = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                UIName.UICommonGameMoreIcon,
                cc.Prefab,
            )) as cc.Prefab;
        } catch {
            this.completeCommonGameMoreIconWithoutEffect(data);
            return;
        }
        if (this.exitStarted || ResManager.Instance?.isExiting) return;

        const uiRoot = UIManager.Instance.uiRoot;
        if (GameBoardEffect.isEffectDisabled() && !data.retainInAllModes) {
            this.completeCommonGameMoreIconWithoutEffect(data);
            return;
        }
        if (!data.node || !cc.isValid(data.node) || !prefab || !uiRoot || !cc.isValid(uiRoot)) {
            this.completeCommonGameMoreIconWithoutEffect(data);
            return;
        }

        const view = cc.instantiate(prefab);
        const release = this.retainDynamicViewPrefab(view, prefab);
        const renderParent = data.renderParent && cc.isValid(data.renderParent) ? data.renderParent : uiRoot;
        renderParent.addChild(view);
        if (renderParent === data.renderParent) {
            const renderZIndex = Number(data.renderZIndex ?? 0);
            view.zIndex = isNaN(renderZIndex) ? 0 : renderZIndex;
            view.setSiblingIndex(0);
        } else {
            view.zIndex = LayerZIndex.DynamicUIBase + uiRoot.childrenCount;
        }
        const ctrl = view.getComponent(UICommonGameMoreIconUICtrl) || view.addComponent(UICommonGameMoreIconUICtrl);
        ctrl.initData(data, release);
        data.onCreated?.();
    }

    private completeCommonGameMoreIconWithoutEffect(data: {
        effects?: {
            destNode: cc.Node;
            EffectPath?: string;
            effectPath?: string;
            copyNode?: cc.Node;
            num: number;
            onArrived?: (done?: () => void) => void;
        }[];
        onCreated?: () => void;
        onAllStarted?: () => void;
        onFinished?: () => void;
        callback?: () => void;
    }) {
        data.onCreated?.();
        data.onAllStarted?.();
        data.effects
            ?.filter(
                effect =>
                    !!effect.destNode &&
                    cc.isValid(effect.destNode) &&
                    (!!effect.EffectPath || !!effect.effectPath || !!effect.copyNode) &&
                    Number(effect.num || 0) > 0,
            )
            .forEach(effect => effect.onArrived?.(() => undefined));
        (data.onFinished || data.callback)?.();
    }

    async UIFireDetail(data?: {
        skipCloseEffect?: boolean;
        forceShowBg?: boolean;
        deferCloseForStageEffect?: boolean;
    }) {
        const ctrl = await this.openUI(UIName.UIFireDetail, UIFireDetailUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UIFireChooseTip(data: { arr: number[]; node: cc.Node; orderGuid: number }) {
        try {
            const ctrl = await this.openUI(UIName.UIFireChooseTip, UIFireChooseTipUICtrl);
            if (!ctrl) {
                this.emitUI(UIEventName.UIFireChooseTip_OpenFailed, {
                    sourceNode: data.node,
                    orderGuid: data.orderGuid,
                });
                return;
            }
            ctrl.initData(data);
        } catch {
            this.emitUI(UIEventName.UIFireChooseTip_OpenFailed, {
                sourceNode: data.node,
                orderGuid: data.orderGuid,
            });
        }
    }

    async UICardTip(data: UICardTipData) {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadCardCollectJson();
        const ctrl = await this.openUI(UIName.UICardTip, UICardTipUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    UIFiveStarDetail() {
        this.openUI(UIName.UIFiveStarDetail, UIFiveStarDetailUICtrl);
    }

    async UICarnivalDetail(data: { callBack?: string }) {
        const ctrl = await this.openUI(UIName.UICarnivalDetail, UICarnivalUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }
    async UIWalletFrenzyDeatil(data: { callBack?: string }) {
        try {
            const ctrl = await this.openUI(UIName.UIWalletFrenzyDeatil, UIWalletFrenzyDeatil);
            if (!ctrl || !cc.isValid(ctrl, true) || !cc.isValid(ctrl.node, true)) return;
            const controllerWithInitData = ctrl as unknown as { initData?: (data: unknown) => void };
            controllerWithInitData.initData?.(data);
        } catch (error) {
            console.error('[UIWalletFrenzyDeatil] popup initialization failed:', error);
            if (UIManager.Instance.GetUIView(UIName.UIWalletFrenzyDeatil)) {
                UIManager.Instance.DestroyUIView(UIName.UIWalletFrenzyDeatil);
            }
        }
    }

    async UICarnivalGame(data?: { skipCloseEffect?: boolean; callBack?: string }) {
        const ctrl = await this.openUI(UIName.UICarnivalGame, UICarnivalGame);
        if (!ctrl) return;
        ctrl.initData(data);
    }
    async UIWalletFrenzyGame(data?: { skipCloseEffect?: boolean }) {
        try {
            const ctrl = await this.openUI(UIName.UIWalletFrenzyGame, UIWalletFrenzyGame);
            if (!ctrl || !cc.isValid(ctrl, true) || !cc.isValid(ctrl.node, true)) return;
            ctrl.initData(data);
        } catch (error) {
            console.error('[UIWalletFrenzyGame] popup initialization failed:', error);
            if (UIManager.Instance.GetUIView(UIName.UIWalletFrenzyGame)) {
                UIManager.Instance.DestroyUIView(UIName.UIWalletFrenzyGame);
            }
        }
    }

    async UILineOrder(data: { itemsData?: itemsData[]; orderData?: orderData; status: boolean }) {
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadLineOrderJson();
        const ctrl = await this.openUI(UIName.UILineOrder, UILineOrderUICtrl);
        if (!ctrl) return;
        ctrl.initData(data);
    }

    async UITaskDetail(data?: { onOpenSettled?: (opened: boolean) => void }): Promise<void> {
        const opening = this.taskDetailOpening ?? (this.taskDetailOpening = this.prepareTaskDetailView());
        let opened = false;
        try {
            opened = await opening;
        } finally {
            if (this.taskDetailOpening === opening) this.taskDetailOpening = undefined;
            data?.onOpenSettled?.(opened);
        }
    }

    private async prepareTaskDetailView(): Promise<boolean> {
        if (
            !ServiceLocator.get<IJsonService>(ServiceName.Json).isModelOpen(
                Number(PlayerManager.getInstance().level || 0),
                LevelLock.task,
            )
        ) {
            return false;
        }
        const manager = UIManager.Instance;
        const gameView = manager.GetUIView(UIName.UIGame);
        const taskWork = gameView?.getComponent(TaskWork);
        if (!gameView || !cc.isValid(gameView, true) || !gameView.activeInHierarchy || !taskWork) return false;
        // 数据静默准备；预制体 Loading 由现有弹窗队列在轮到本页面加载时管理。
        if (!(await taskWork.prepareTaskDetail())) return false;
        await ServiceLocator.get<IJsonService>(ServiceName.Json).loadTaskDetailJson();
        if (
            this.exitStarted ||
            manager !== UIManager.Instance ||
            manager.GetUIView(UIName.UIGame) !== gameView ||
            !cc.isValid(gameView, true) ||
            !gameView.activeInHierarchy ||
            !taskWork.hasTaskDetailData()
        ) {
            return false;
        }
        return !!(await this.openUI(UIName.UITaskDetail, UITaskDetailUICtrl));
    }

    UIopenDetailTip(data: { itemid: number; type?: number }) {
        const { itemid, type } = data;
        if (!itemid) {
            return;
        }

        if (itemid === Items.shears || itemid === Items.universal || type === 2) {
            const json: { id: number; text: string; type?: number } = {
                id: itemid,
                text: '',
                type,
            };
            if (itemid === Items.shears) {
                json.text = '拖拽到其它物品上来将它们剪成两个低等级的物品。合并来增加使用次数。';
            }
            if (itemid === Items.universal) {
                json.text = '拖拽万能宝石到另一个物品上来使该物品的等级提升1级。';
            }
            if (type === 2) {
                json.text = '被冻结的棋子会在倒计时结束后融化消失。但消失之前仍可以和普通棋子进行合并操作。';
            }
            this.emitUI(UIControllerName.UISpecialTipDetail, json);
            return;
        }

        const gameModel = DataManager.getInstance()?.getModel(ModelName.GameData) as GameDataModel;
        gameModel?.netStage(itemid);
    }

    async UIWeekFailTip(data: { season: number }): Promise<void> {
        const gameModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
        const season = Number(data?.season);
        if (!gameModel?.shouldShowWeekFailTip(season)) return;
        const player = gameModel.playerManager;
        const roleId = player.role_id;
        const netType = player.netType;
        try {
            const ctrl = await this.openUI(UIName.UIWeekFailTip, UIWeekFailTipUICtrl);
            // 只有实际打开才消费通知；加载失败或队列取消后，下次任务刷新仍可重试。
            if (
                ctrl &&
                cc.isValid(ctrl, true) &&
                cc.isValid(ctrl.node, true) &&
                player.role_id === roleId &&
                player.netType === netType
            ) {
                gameModel.markWeekFailTipShown(season);
            }
        } catch (error) {
            console.error('[UIController] failed to open weekly task failure tip', error);
        }
    }

    async UIGameGuide(data: UIGameGuideOpenData) {
        const isTriggerTable = data.guideTable === UIGameGuideTable.TBGuideTrigger || Number(data.guideTable) === 1;
        // 生成器升级确认引导只在升级弹窗上做展示（气泡 + 手指），不建立触发会话、不推进进度。
        // 不能按 isGuideTriggerActive 校验：该会话要回主界面后才建立，触发 41/42 会被直接拦掉，
        // 只剩步骤 5（tbguide 表）能显示。来源是否有效已由 UIGeneratorUpgrade 打开时确定。
        const isTrigger = !data.generatorUpgradeConfirm && isTriggerTable;
        if (!isTrigger) return this.openGameGuide(data);
        let opened = false;
        let guideLoadingEvent: string | undefined;
        try {
            opened = await this.openSerializedTriggerGuide(
                {
                    id: data.id,
                    hostUI: UIManager.Instance.GetUIView(UIName.UIGame)?.activeInHierarchy
                        ? UIName.UIGame
                        : UIManager.Instance.GetUIView(UIName.UIGameMist2)?.activeInHierarchy
                          ? UIName.UIGameMist2
                          : UIManager.Instance.GetUIView(UIName.UIGameMining)?.activeInHierarchy
                            ? UIName.UIGameMining
                            : UIName.UIGameMist,
                    guideUI: UIName.UIGameGuide,
                    isClientGuide: !!data.clientGuideId,
                },
                async () => {
                    if (data.id === 1) {
                        guideLoadingEvent = UIEventName.UIGame_showMask;
                    } else if (
                        data.id === GuideTriggerDailyTaskID &&
                        Math.max(0, Number(data.guideTriggerCount || 0)) === 0
                    ) {
                        guideLoadingEvent = UIEventName.UIGame_setEntryGuideLoading;
                    }
                    // 排队期间不锁棋盘，取得占位后才保护引导加载与目标就绪间隙。
                    if (guideLoadingEvent) this.emitUI(guideLoadingEvent, true);
                    await this.openGameGuide(data);
                },
            );
        } finally {
            if (!opened) {
                if (guideLoadingEvent) this.emitUI(guideLoadingEvent, false);
                this.emitUI(UIEventName.UIGameGuide_OpenFailed, { id: data.id });
            }
        }
    }

    private async openGameGuide(data: UIGameGuideOpenData) {
        const isClientGuide = !!data.clientGuideId;
        const clientGuideHost = isClientGuide ? UIManager.Instance.GetUIView(UIName.UIGame) : undefined;
        const generatorUpgradePopup = data.generatorUpgradeConfirm
            ? UIManager.Instance.GetUIView(UIName.UIGeneratorUpgrade)
            : undefined;
        if (data.generatorUpgradeConfirm && !generatorUpgradePopup?.activeInHierarchy) return;
        const guideView = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        const isHighestGeneratorHint = !!data.highestGeneratorHint;
        const currentGuideCtrl = guideView?.getComponent(UIGameGuideUICtrl);
        if (!data.generatorUpgradeConfirm && currentGuideCtrl?.isGeneratorUpgradeConfirmMode()) return;
        if (
            !data.generatorUpgradeConfirm &&
            !isHighestGeneratorHint &&
            currentGuideCtrl?.isHighestGeneratorHintMode()
        ) {
            return;
        }
        const isLinearGuide =
            !isClientGuide &&
            !data.idleTargetHint &&
            !isHighestGeneratorHint &&
            (data.guideTable === UIGameGuideTable.TBGuide || Number(data.guideTable) === 0);
        // 确认引导只做展示，不消费触发引导：不按 hasGuideTrigger 拦截，加载失败也不走
        // closeGuideTriggerAfterLoadFailure（那会禁用该触发并上报完成）。
        const isTriggerGuide =
            !isClientGuide &&
            !data.generatorUpgradeConfirm &&
            (data.guideTable === UIGameGuideTable.TBGuideTrigger || Number(data.guideTable) === 1);
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (data.idleTargetHint && guideModel.hasPendingGuideTrigger()) {
            UIGameGuideUICtrl.cancelIdleTargetHint();
            return;
        }
        if (isLinearGuide && guideModel.isLinearGuideDisabled()) {
            return;
        }
        if (isTriggerGuide && !guideModel.hasGuideTrigger(data.id)) {
            if (data.id === 1) this.emitUI(UIEventName.UIGameGuide_OpenFailed, { id: 1 });
            return;
        }
        const ctrl =
            guideView && cc.isValid(guideView)
                ? guideView.getComponent(UIGameGuideUICtrl) || guideView.addComponent(UIGameGuideUICtrl)
                : await this.openGuideUI(UIName.UIGameGuide, UIGameGuideUICtrl);
        if (data.idleTargetHint && guideModel.hasPendingGuideTrigger()) {
            UIGameGuideUICtrl.cancelIdleTargetHint();
            return;
        }
        if (
            isClientGuide &&
            (!clientGuideHost?.activeInHierarchy ||
                !cc.isValid(clientGuideHost, true) ||
                UIManager.Instance.GetUIView(UIName.UIGame) !== clientGuideHost ||
                guideModel.getPendingClientGuide() !== data.clientGuideId)
        ) {
            this.closeGuideView(UIName.UIGameGuide);
            return;
        }
        if (data.generatorUpgradeConfirm) {
            const currentPopup = UIManager.Instance.GetUIView(UIName.UIGeneratorUpgrade);
            if (currentPopup !== generatorUpgradePopup || !currentPopup?.activeInHierarchy) {
                if (!currentPopup) this.closeGuideView(UIName.UIGameGuide);
                return;
            }
        }
        if (ctrl && !this.hasActiveGameGuideHost()) {
            UIGameGuideUICtrl.cancelIdleTargetHint();
            this.closeGuideView(UIName.UIGameGuide);
            return;
        }
        if (!ctrl) {
            if (data.generatorUpgradeConfirm) return;
            if (isLinearGuide) {
                this.closeLinearGuideAfterLoadFailure(UIName.UIGameGuide);
            } else if (isTriggerGuide) {
                this.closeGuideTriggerAfterLoadFailure(UIName.UIGameGuide, data.id);
                this.emitUI(UIEventName.UIGameGuide_OpenFailed, { id: data.id });
            } else if (data.idleTargetHint) {
                UIGameGuideUICtrl.cancelIdleTargetHint();
            }
            return;
        }
        try {
            ctrl.initData(data);
        } catch (error) {
            console.error('[UIController] UIGameGuide init failed:', data.id, error);
            if (data.generatorUpgradeConfirm) {
                this.closeGuideView(UIName.UIGameGuide);
                return;
            }
            if (isLinearGuide) {
                this.closeLinearGuideAfterLoadFailure(UIName.UIGameGuide);
            } else if (isTriggerGuide) {
                this.closeGuideTriggerAfterLoadFailure(UIName.UIGameGuide, data.id);
                this.emitUI(UIEventName.UIGameGuide_OpenFailed, { id: data.id });
            } else {
                this.closeGuideView(UIName.UIGameGuide);
            }
        }
    }

    private hasActiveGameGuideHost(): boolean {
        return [UIName.UIGame, UIName.UIGameMist, UIName.UIGameMist2, UIName.UIGameMining].some(uiName => {
            const view = UIManager.Instance.GetUIView(uiName);
            return !!(view && cc.isValid(view) && view.activeInHierarchy);
        });
    }

    async UIGuideCommon(data: GuideCommonOpenData) {
        const hostUI = getGuideCommonConfig(data.id, data.subId)?.hostUI;
        if (!hostUI) return;
        await this.openSerializedTriggerGuide({ id: data.id, hostUI, guideUI: UIName.UIGuideCommon }, () =>
            this.openCommonGuide(data),
        );
    }

    private async openSerializedTriggerGuide(
        options: { id: number; hostUI: string; guideUI: string; isClientGuide?: boolean },
        open: () => Promise<void>,
    ): Promise<boolean> {
        const model = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        const host = UIManager.Instance.GetUIView(options.hostUI);
        const isHostValid = () =>
            !!host &&
            cc.isValid(host, true) &&
            host.activeInHierarchy &&
            UIManager.Instance.GetUIView(options.hostUI) === host;
        const token = await model.acquireGuideTrigger(options.id, isHostValid, options.isClientGuide);
        if (!token) {
            return false;
        }
        let bound = false;
        try {
            if (!isHostValid()) {
                return false;
            }
            await open();
            if (!model.isGuideTriggerSession(token)) {
                return false;
            }
            const node = UIManager.Instance.GetUIView(options.guideUI);
            if (options.isClientGuide && !node?.getComponent(UIGameGuideUICtrl)?.isClientGuideMode()) {
                return false;
            }
            if (!isHostValid()) {
                this.closeGuideView(options.guideUI);
                return false;
            }
            bound = !!node && cc.isValid(node, true) && model.bindGuideTriggerNode(token, node);
            if (node && !bound) this.closeGuideView(options.guideUI);
            return bound;
        } finally {
            if (!bound) model.releaseGuideTrigger(token);
        }
    }

    private async openCommonGuide(data: GuideCommonOpenData) {
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        if (!guideModel.isGuideTriggerUnfinished(data.id)) {
            return;
        }
        const ctrl = await this.openGuideUI(UIName.UIGuideCommon, UIGuideCommonUICtrl);
        if (!ctrl) {
            this.closeGuideTriggerAfterLoadFailure(UIName.UIGuideCommon, data.id);
            return;
        }
        try {
            ctrl.initData(data);
        } catch (error) {
            console.error('[UIController] UIGuideCommon init failed:', data.id, error);
            this.closeGuideTriggerAfterLoadFailure(UIName.UIGuideCommon, data.id);
        }
    }
}
