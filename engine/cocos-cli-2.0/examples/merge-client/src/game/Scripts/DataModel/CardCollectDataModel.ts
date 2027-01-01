import HttpManager from '../../FrameWork/manager/HttpManager';
import {
    ServiceName,
    ActivityEndPopupTag,
    CardCollectAlbumUpgradeEnabled,
    CardCollectGroupConfigCountPerSeason,
    CardCollectUnclaimedRewardType,
    CardGroupRewardType,
    NetRequestCode,
    Tasks,
} from '../Config/Constant';
import { ActivityType } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { Item, TBCardGroup } from '../Config/JsonTypes';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import type { ISpriteAtlasService } from '../Service/SpriteAtlasService';
import ErrorMessage from '../ErrorMessage';
import {
    type CardCollectCardInfo,
    type CardCollectExchangeInfo,
    type CardCollectGroupReward,
    type CardCollectRestartSuccessData,
    type CardCollectStationSuccessData,
    type CardCollectionInfoResponse,
    type CardCollectionOpenData,
    type CardCollectionOpenDiagnosticContext,
    type CardCollectionOpenResponse,
    type CardCollectionOpenShow,
    type CardCollectionReadRequest,
    type CardCollectionReadResponse,
    type CardCollectionRestartRequest,
    type CardCollectionRestartResponse,
    type CardCollectionStationRequest,
    type CardCollectionStationResponse,
    type CardCollectionTaskInfo,
    ClientEvent,
    type ErrorResponse,
} from '../Config/types';
import ActivityBaseModel from './ActivityBaseModel';
import {
    type ActivityGroupConfigShowRes,
    type CardResourceConfigShowRes,
    decodeS2C_CardResource_Res,
} from '../ServerProxy/Protocol';
import { SocketId } from '../ServerProxy/msgID';
import { convertLongToNumber, type ProtoLongToNumber } from '../ServerProxy/ProtoLongUtil';

type CardResourceConfig = ProtoLongToNumber<CardResourceConfigShowRes>;

interface CardCollectionRequestContext {
    season: number;
    round: number;
    generation: number;
}

export interface CardGroupRuntimeConfig {
    id: number;
    name: string;
    type: number;
    res: string;
    document: string;
    res2: string;
    reward: Item[];
    updateReward: Item[];
}

export interface CardRuntimeConfig {
    id: number;
    name: string;
    res: string;
    document: string;
    group: number;
    star: number;
}

export default class CardCollectDataModel extends ActivityBaseModel {
    private _cardsByGroup: Map<number, number[]> = new Map();
    private _cardSlotCount: number = 0;
    private _cardGroupMap: Map<number, TBCardGroup> = new Map();
    private _wholeGroup: TBCardGroup | null = null;
    private _cardGroupIndexTheme: number = 0;

    private _openUI: boolean = false;
    private _startOpenUI: boolean = false;

    private _cardInfoMap: Map<number, CardCollectCardInfo> = new Map();
    private _isGetCardCollectionInfo: boolean = false;
    private _cardCollectionInfoRequesting: boolean = false;
    private _cardCollectionGeneration: number = 0;
    private _cardCollectionInfoRequest?: CardCollectionRequestContext;
    private _cardCollectionOpenRequest?: CardCollectionRequestContext;
    private readonly _cardCollectionStationRequests = new Set<CardCollectionRequestContext>();
    private _cardCollectionRestartRequest?: CardCollectionRestartRequest;
    private _startOpenUICallback: string = '';
    private _albumTier: number = 0;
    private _canRestart: boolean = false;
    private _albumRound: number = 1;

    // 卡组奖励
    private _groupRewards: CardCollectGroupReward[] = [];
    // 整套奖励
    private _wholeReward: Item[] = [];

    private _cardCollectionOpenRequesting: boolean = false;
    private _cardCollectionInventoryUncertain: boolean = false;
    private readonly _reportedOpenConfigData = new WeakSet<CardCollectionOpenData>();

    private readonly _cardResourceConfigMap = new Map<string, CardResourceConfig>();
    private readonly _cardGroupSpriteAtlasDocumentsMap = new Map<string, string[]>();
    private readonly _cardSpriteAtlasDocumentsMap = new Map<string, string[]>();
    private _roleCardResourceGroup: string = '';
    private _endPopupConfigReady: boolean = false;

    constructor() {
        super();
        this.activityId = ActivityType.CardCollect;

        this.addUIEventListener(UIEventName.UICardCollect_openUI, this.openUI, this);
        this.addUIEventListener(UIEventName.UICardCollect_startOpenUI, this.startOpenUI, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.activityId.toString(),
            this.onActivityEnd,
            this,
        );
        this.addUIEventListener(
            UIEventName.UIActivity_showActivityStartUI + this.activityId.toString(),
            this.onShowActivityStartUI,
            this,
        );
        this.addUIEventListener(UIControllerName.UIOpenCard, this.onOpenCard, this);
        this.addUIEventListener(UIEventName.UICardCollect_closeOpenUI, this.closeOpenUI, this);
        this.addUIEventListener(UIEventName.UICardCollect_closeRewardUI, this.closeRewardUI, this);

        this.addUIEventListener(SocketId.S2C_CardResource_Res, this.onCardResourceRes, this);
        this.addUIEventListener(ClientEvent.BinSocketReady, this.onSocketReady, this);
    }

    public clear(): void {
        this.invalidateCardCollectionRequests();
        this._cardCollectionInventoryUncertain = false;
        this.removeUIEventListener(UIEventName.UICardCollect_openUI, this.openUI, this);
        this.removeUIEventListener(UIEventName.UICardCollect_startOpenUI, this.startOpenUI, this);
        this.removeUIEventListener(
            UIEventName.UIActivity_activityEnd + this.activityId.toString(),
            this.onActivityEnd,
            this,
        );
        this.removeUIEventListener(
            UIEventName.UIActivity_showActivityStartUI + this.activityId.toString(),
            this.onShowActivityStartUI,
            this,
        );
        this.removeUIEventListener(UIControllerName.UIOpenCard, this.onOpenCard, this);
        this.removeUIEventListener(UIEventName.UICardCollect_closeOpenUI, this.closeOpenUI, this);
        this.removeUIEventListener(UIEventName.UICardCollect_closeRewardUI, this.closeRewardUI, this);
        this.removeUIEventListener(SocketId.S2C_CardResource_Res, this.onCardResourceRes, this);
        this.removeUIEventListener(ClientEvent.BinSocketReady, this.onSocketReady, this);

        this.clearCardResourceData();
        this._endPopupConfigReady = false;
        super.clear();
    }

    get cardSlotCount(): number {
        if (this._cardSlotCount === 0) {
            const cards = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCard();
            if (cards) {
                this._cardSlotCount = cards.size;
            }
        }
        return this._cardSlotCount;
    }

    get albumTier(): number {
        return this._albumTier;
    }

    get canRestart(): boolean {
        return this._canRestart;
    }

    get albumRound(): number {
        return this._albumRound;
    }

    get isUpgradedAlbum(): boolean {
        return this._albumTier > 0;
    }

    set cardSlotCount(count: number) {
        this._cardSlotCount = count;
    }

    get wholeGroup(): TBCardGroup | null {
        if (this._cardGroupIndexTheme !== this.group || this._wholeGroup === null) {
            this.buildCardGroupIndex();
        }
        return this._wholeGroup;
    }

    set wholeGroup(wholeGroup: TBCardGroup | null) {
        this._wholeGroup = wholeGroup;
    }

    get groupRewards(): CardCollectGroupReward[] {
        return this._groupRewards;
    }

    set groupRewards(rewards: CardCollectGroupReward[] | null | undefined) {
        this._groupRewards = [];

        for (const reward of rewards ?? []) {
            const rewards = [];
            for (const rewardItem of reward['reward']) {
                rewards.push({
                    id: rewardItem['id'],
                    num: rewardItem['num'],
                });
            }

            this._groupRewards.push({
                id: reward['id'],
                reward: rewards,
            });
        }
    }

    get wholeReward(): Item[] {
        return this._wholeReward;
    }

    set wholeReward(rewards: Item[] | null | undefined) {
        this._wholeReward = [];
        for (const reward of rewards ?? []) {
            this._wholeReward.push({
                id: reward['id'],
                num: reward['num'],
            });
        }
    }

    get cardsByGroup(): Map<number, number[]> {
        if (this._cardsByGroup.size === 0) {
            this.buildCardIndex();
        }
        return this._cardsByGroup;
    }

    set cardsByGroup(cardsByGroup: Map<number, number[]>) {
        this._cardsByGroup = cardsByGroup;
    }

    private buildCardIndex(): void {
        this._cardsByGroup.clear();
        ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTBCard()
            .forEach(card => {
                const list = this._cardsByGroup.get(card.group) || [];
                list.push(card.id);
                this._cardsByGroup.set(card.group, list);
            });
        this._cardsByGroup.forEach(list => list.sort((a, b) => a - b));
    }

    public getGroupCardIds(groupId: number): number[] {
        return this.cardsByGroup.get(groupId) || [];
    }

    get cardGroupMap(): Map<number, TBCardGroup> {
        if (this._cardGroupIndexTheme !== this.group || this._cardGroupMap.size === 0) {
            this.buildCardGroupIndex();
        }
        return this._cardGroupMap;
    }

    set cardGroupMap(cardGroupMap: Map<number, TBCardGroup>) {
        this._cardGroupMap = cardGroupMap;
    }

    private buildCardGroupIndex(): void {
        this._cardGroupMap.clear();
        this._wholeGroup = null;
        this._cardGroupIndexTheme = this.group;
        this.cardsByGroup.forEach((_cardIds: number[], groupId: number): void => {
            const config = this.getCardGroupConfig(groupId);
            if (config?.type === CardGroupRewardType.GroupReward) {
                this._cardGroupMap.set(groupId, config);
            }
        });
        this._wholeGroup = this.getCardGroupConfig(CardCollectGroupConfigCountPerSeason) ?? null;
    }

    private getCardGroupConfig(groupId: number, theme: number = this.group): TBCardGroup | undefined {
        if (
            !Number.isInteger(theme) ||
            theme <= 0 ||
            !Number.isInteger(groupId) ||
            groupId <= 0 ||
            groupId > CardCollectGroupConfigCountPerSeason
        ) {
            return undefined;
        }

        const configId = (theme - 1) * CardCollectGroupConfigCountPerSeason + groupId;
        const config = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardGroupData(configId);
        const type =
            groupId === CardCollectGroupConfigCountPerSeason
                ? CardGroupRewardType.WholeReward
                : CardGroupRewardType.GroupReward;
        return config?.season === theme && config.type === type ? config : undefined;
    }

    public getCardGroupMap(): Map<number, TBCardGroup> {
        return this.cardGroupMap;
    }

    // 获取卡组列表
    public getCardGroupList(): CardGroupRuntimeConfig[] {
        return Array.from(this.cardGroupMap.keys())
            .sort((a, b) => a - b)
            .map((groupId: number): CardGroupRuntimeConfig | undefined => this.getCardGroupRuntimeConfig(groupId))
            .filter(
                (config: CardGroupRuntimeConfig | undefined): config is CardGroupRuntimeConfig => config !== undefined,
            );
    }

    public getWholeGroup(): TBCardGroup | null {
        return this.wholeGroup;
    }

    get cardInfoMap(): Map<number, CardCollectCardInfo> {
        return this._cardInfoMap;
    }

    set cardInfoMap(cardInfos: CardCollectCardInfo[]) {
        this._cardInfoMap.clear();
        this.addCardInfos(cardInfos);
    }

    public getCardInfo(id: number): CardCollectCardInfo | undefined {
        return this._cardInfoMap.get(id);
    }

    private getTaskInfosByCards(cards: CardCollectionOpenShow[]): CardCollectionTaskInfo[] {
        const nums = [0, 0, 0]; // task9 / task10 / task11

        for (const card of cards || []) {
            const id = card['id'];
            const num = Math.max(0, card['num'] || 0);
            const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardData(id);
            if (!cfg || num <= 0) {
                continue;
            }

            if (cfg.star === 5) {
                nums[0] += num;
            } else if (cfg.star === 4) {
                nums[1] += num;
            }
            nums[2] += num;
        }

        return [
            { cate: Tasks.task9, num: nums[0] },
            { cate: Tasks.task10, num: nums[1] },
            { cate: Tasks.task11, num: nums[2] },
        ].filter(t => t.num > 0);
    }

    public addCardInfos(cards: CardCollectCardInfo[]): void {
        for (const card of cards || []) {
            const _card: CardCollectCardInfo = {
                id: card['id'],
                num: card['num'],
                new: card['new'],
            };

            this._cardInfoMap.set(_card.id, _card);
        }
    }

    public needPreloadRuntimeData(): boolean {
        return true;
    }

    public ensureRuntimeData(): void {
        if (this._isGetCardCollectionInfo || this._cardCollectionInfoRequesting) {
            return;
        }

        this.netCardCollectionInfo(false);
    }

    private openUI(): void {
        this._openUI = true;
        if (this._isGetCardCollectionInfo) {
            this.handleCardCollectionInfoFlow();
            return;
        }

        this.netCardCollectionInfo();
    }

    private startOpenUI(data?: { callBack?: string }): void {
        this._startOpenUI = true;
        this._startOpenUICallback = data?.callBack ?? '';
        if (this._isGetCardCollectionInfo) {
            this.handleCardCollectionInfoFlow();
            return;
        }

        this.netCardCollectionInfo();
    }

    protected clearRuntimeData(): void {
        this.invalidateCardCollectionRequests();
        this._cardCollectionInventoryUncertain = false;
        this._cardGroupMap.clear();
        this._wholeGroup = null;
        this._cardGroupIndexTheme = 0;
        this._cardInfoMap.clear();
        this._isGetCardCollectionInfo = false;
        this._albumTier = 0;
        this._canRestart = false;
        this._albumRound = 1;
        this._openUI = false;
        this._startOpenUI = false;
        this._startOpenUICallback = '';
        this._groupRewards = [];
        this._wholeReward = [];
    }

    private onSocketReady(): void {
        this.invalidateCardCollectionInfo();
        if (this._cardCollectionInventoryUncertain) this.refreshCardCollectionInventory();
    }

    private invalidateCardCollectionInfo(): void {
        this._isGetCardCollectionInfo = false;
        this._canRestart = false;
    }

    public getCardResourceConfig(group: string = String(this.group)): CardResourceConfig | undefined {
        return this._cardResourceConfigMap.get(group.trim());
    }

    public getActivityGroupConfig(
        group: string = String(this.group),
    ): ProtoLongToNumber<ActivityGroupConfigShowRes> | undefined {
        group = group.trim();
        const season = Number(group);
        return this.getCardResourceConfig(group)?.['activity_group']?.find(item => {
            return item['activity_id'] === this.activityId && item['season'] === season;
        });
    }

    public getEndedActivityGroupConfig(): ProtoLongToNumber<ActivityGroupConfigShowRes> | undefined {
        const group = this._roleCardResourceGroup || String(this.group);
        return this.getActivityGroupConfig(group);
    }

    public getCardGroupSpriteAtlasDocuments(group: string = String(this.group)): string[] {
        return [...(this._cardGroupSpriteAtlasDocumentsMap.get(group.trim()) || [])];
    }

    public async loadCardGroupSpriteAtlases(group: string = String(this.group)): Promise<void> {
        const documents = this.getCardGroupSpriteAtlasDocuments(group);
        await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasesByDocuments(documents);
    }

    public getCardSpriteAtlasDocuments(group: string = String(this.group)): string[] {
        return [...(this._cardSpriteAtlasDocumentsMap.get(group.trim()) || [])];
    }

    public async loadCardSpriteAtlases(group: string = String(this.group)): Promise<void> {
        const documents = this.getCardSpriteAtlasDocuments(group);
        await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasesByDocuments(documents);
    }

    public getCardRuntimeConfig(cardId: number, group: string = String(this.group)): CardRuntimeConfig | undefined {
        const baseConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardData(cardId);
        if (!baseConfig) {
            return undefined;
        }

        group = group.trim();
        const season = Number(group);
        const resourceConfig = this.getCardResourceConfig(group);
        const seasonConfig = resourceConfig?.['card_season']?.find(item => {
            return item['index'] === cardId && item['season'] === season;
        });

        return {
            id: baseConfig.id,
            name: seasonConfig?.['name'] ?? '',
            res: seasonConfig?.['res'] ?? '',
            document: seasonConfig?.['document'] ?? '',
            group: baseConfig.group,
            star: baseConfig.star,
        };
    }

    public getCardGroupRuntimeConfig(
        cardGroupId: number,
        group: string = String(this.group),
    ): CardGroupRuntimeConfig | undefined {
        const baseConfig = this.getCardGroupConfig(cardGroupId, Number(group));
        if (!baseConfig) {
            return undefined;
        }

        group = group.trim();
        const season = Number(group);
        const resourceConfig = this.getCardResourceConfig(group);
        const seasonConfig = resourceConfig?.['card_group_season']?.find(item => {
            return item['index'] === cardGroupId && item['season'] === season;
        });

        return {
            id: cardGroupId,
            name: seasonConfig?.['name'] ?? baseConfig.name ?? '',
            type: baseConfig.type,
            res: seasonConfig?.['res'] ?? baseConfig.res ?? '',
            document: seasonConfig?.['document'] ?? baseConfig.document ?? '',
            res2: seasonConfig?.['res2'] ?? baseConfig.res2 ?? '',
            reward: this.getCollectionReward(baseConfig),
            updateReward: baseConfig.update_reward,
        };
    }

    private onCardResourceRes(data: Uint8Array): void {
        const response = decodeS2C_CardResource_Res(data);
        const roleConfig = this.normalizeCardResourceConfig(response['role_config']);
        const config = this.normalizeCardResourceConfig(response['config']);
        if (!roleConfig && !config) {
            return;
        }

        this._cardResourceConfigMap.clear();
        this._cardGroupSpriteAtlasDocumentsMap.clear();
        this._cardSpriteAtlasDocumentsMap.clear();

        const roleGroup = this.applyCardResourceConfig(roleConfig);
        const configGroup = this.applyCardResourceConfig(config);
        this._roleCardResourceGroup = roleGroup || configGroup;

        const eventConfig = config || roleConfig;
        const eventGroup = configGroup || roleGroup;
        this.emitUI(UIEventName.UICardCollect_getCardResourceSuccess, {
            group: eventGroup,
            config: eventConfig,
            roleGroup: this._roleCardResourceGroup,
        });
    }

    private normalizeCardResourceConfig(config?: CardResourceConfigShowRes): CardResourceConfig | undefined {
        if (!config) {
            return undefined;
        }

        const normalizedConfig = convertLongToNumber(config) as CardResourceConfig;
        const group = normalizedConfig['group']?.trim();
        if (!group) {
            return undefined;
        }

        normalizedConfig['group'] = group;
        return normalizedConfig;
    }

    private applyCardResourceConfig(config?: CardResourceConfig): string {
        const group = config?.['group']?.trim();
        if (!config || !group) {
            return '';
        }
        this._cardResourceConfigMap.set(group, config);
        this.collectCardGroupSpriteAtlasDocuments(group, config);
        this.collectCardSpriteAtlasDocuments(group, config);
        return group;
    }

    private collectCardGroupSpriteAtlasDocuments(group: string, config: CardResourceConfig): void {
        this._cardGroupSpriteAtlasDocumentsMap.delete(group);

        const season = Number(group);
        const documents = new Set<string>();
        for (const item of config['card_group_season'] || []) {
            const document = item['document']?.trim();
            if (item['season'] === season && document) {
                documents.add(document);
            }
        }
        this._cardGroupSpriteAtlasDocumentsMap.set(group, Array.from(documents));
    }

    private collectCardSpriteAtlasDocuments(group: string, config: CardResourceConfig): void {
        this._cardSpriteAtlasDocumentsMap.delete(group);

        const season = Number(group);
        const documents = new Set<string>();
        for (const item of config['card_season'] || []) {
            const document = item['document']?.trim();
            if (item['season'] === season && document) {
                documents.add(document);
            }
        }
        this._cardSpriteAtlasDocumentsMap.set(group, Array.from(documents));
    }

    private clearCardResourceData(): void {
        this._cardResourceConfigMap.clear();
        this._cardGroupSpriteAtlasDocumentsMap.clear();
        this._cardSpriteAtlasDocumentsMap.clear();
        this._roleCardResourceGroup = '';
    }

    private captureCardCollectionContext(): CardCollectionRequestContext {
        return { season: this.season, round: this.albumRound, generation: this._cardCollectionGeneration };
    }

    private isCardCollectionContextCurrent(context: CardCollectionRequestContext): boolean {
        return (
            context.season === this.season &&
            context.round === this.albumRound &&
            context.generation === this._cardCollectionGeneration
        );
    }

    private invalidateCardCollectionRequests(preserveOpen: boolean = false): void {
        this._cardCollectionGeneration++;
        this._cardCollectionInfoRequest = undefined;
        this._cardCollectionInfoRequesting = false;
        this._cardCollectionRestartRequest = undefined;
        this._cardCollectionStationRequests.clear();
        if (!preserveOpen) {
            this._cardCollectionOpenRequest = undefined;
            this._cardCollectionOpenRequesting = false;
        }
    }

    public netCardCollectionInfo(showError: boolean = true): void {
        if (this._cardCollectionInfoRequesting || this._cardCollectionRestartRequest) {
            return;
        }

        const context = this.captureCardCollectionContext();
        const recoverInventory = this._cardCollectionInventoryUncertain;
        this._cardCollectionInfoRequest = context;
        this._cardCollectionInfoRequesting = true;
        try {
            HttpManager.Instance.request<CardCollectionInfoResponse, {}>(
                {
                    msgId: NetRequestCode.CardCollectionInfo,
                    param: {},
                    waitHttpCommonPush: recoverInventory,
                },
                (res: CardCollectionInfoResponse): void => {
                    if (this._cardCollectionInfoRequest !== context) return;
                    try {
                        if (this.isCardCollectionContextCurrent(context)) {
                            if (recoverInventory) {
                                this._cardCollectionInventoryUncertain = false;
                            }
                            this._onCardCollectionInfoSuccess(res);
                            if (recoverInventory) this.emitUI(UIEventName.UIGame_setBag);
                        }
                    } finally {
                        if (this._cardCollectionInfoRequest === context) {
                            this._cardCollectionInfoRequest = undefined;
                            this._cardCollectionInfoRequesting = false;
                        }
                    }
                },
                err => {
                    if (this._cardCollectionInfoRequest !== context) return;
                    try {
                        if (this.isCardCollectionContextCurrent(context))
                            this._onCardCollectionInfoFailed(err, showError);
                    } finally {
                        if (this._cardCollectionInfoRequest === context) {
                            this._cardCollectionInfoRequest = undefined;
                            this._cardCollectionInfoRequesting = false;
                        }
                    }
                },
            );
        } catch (error: unknown) {
            if (this._cardCollectionInfoRequest === context) {
                this._cardCollectionInfoRequest = undefined;
                this._cardCollectionInfoRequesting = false;
            }
            throw error;
        }
    }

    private _onCardCollectionInfoSuccess(res: CardCollectionInfoResponse): void {
        this.applyCardCollectionInfo(res);
        this.emitUI(UIEventName.UICardCollect_getCardCollectionInfoSuccess);
        this.handleCardCollectionInfoFlow();
    }

    private applyCardCollectionInfo(res: CardCollectionInfoResponse): void {
        const tier = res['album_tier'];
        const round = res['album_round'];
        if (Number.isInteger(round) && round >= 1 && round !== this._albumRound) {
            this._cardCollectionGeneration++;
        }
        this._albumTier = Number.isInteger(tier) && tier >= 0 ? tier : 0;
        this._canRestart = res['can_restart'] === true;
        this._albumRound = Number.isInteger(round) && round >= 1 ? round : 1;
        this._isGetCardCollectionInfo = true;
        this.cardInfoMap = res['cards'];
    }

    private handleCardCollectionInfoFlow(): void {
        if (this._openUI) {
            this._openUI = false;
            this.emitUI(UIControllerName.UIController_UICardCollectMain);
        }

        if (this._startOpenUI) {
            this._startOpenUI = false;
            this.emitUI(UIControllerName.UIController_UICardCollectMain, { callBack: this._startOpenUICallback });
            this.emitUI(UIEventName.UICardCollect_closeStartUI);
            this._startOpenUICallback = '';
        }
    }

    private _onCardCollectionInfoFailed(err: ErrorResponse, showError: boolean): void {
        const hasOpenWaiting = this._openUI || this._startOpenUI;
        const hasStartOpenWaiting = this._startOpenUI;
        this.invalidateCardCollectionInfo();
        this._openUI = false;
        this._startOpenUI = false;
        this._startOpenUICallback = '';

        if (hasStartOpenWaiting) {
            this.emitUI(UIEventName.UICardCollect_startOpenFailed);
        }

        if (showError || hasOpenWaiting) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
        }
    }

    public netCardCollectionRestart(): boolean {
        if (!CardCollectAlbumUpgradeEnabled) return false;
        if (
            this._cardCollectionRestartRequest ||
            this._cardCollectionInfoRequesting ||
            this._cardCollectionOpenRequesting ||
            this._cardCollectionStationRequests.size > 0
        )
            return false;
        if (!this.isOpen() || !this.canRestart || !Number.isInteger(this.season) || this.season <= 0) {
            return false;
        }

        const request: CardCollectionRestartRequest = {
            'season': this.season,
            'expected_round': this.albumRound,
        };
        this._cardCollectionRestartRequest = request;
        try {
            HttpManager.Instance.request<CardCollectionRestartResponse, CardCollectionRestartRequest>(
                {
                    msgId: NetRequestCode.CardCollectionRestart,
                    param: request,
                },
                (res: CardCollectionRestartResponse): void => this._onCardCollectionRestartSuccess(request, res),
                (error: ErrorResponse): void => this._onCardCollectionRestartFailed(request, error),
            );
        } catch (error: unknown) {
            this._onCardCollectionRestartFailed(request, {
                'msgId': NetRequestCode.CardCollectionRestart,
                'msg': error instanceof Error ? error.message : 'msg.net_parse_error',
            });
        }
        return true;
    }

    private _onCardCollectionRestartSuccess(
        request: CardCollectionRestartRequest,
        res: CardCollectionRestartResponse,
    ): void {
        if (this._cardCollectionRestartRequest !== request || request['season'] !== this.season) return;
        this.invalidateCardCollectionRequests();
        this._groupRewards = [];
        this._wholeReward = [];
        this.applyCardCollectionInfo(res);

        const rewards = res['show'];
        const reward = Array.isArray(rewards) && rewards.length === 1 ? rewards[0] : undefined;
        const data: CardCollectRestartSuccessData = {};
        if (
            reward &&
            Number.isInteger(reward['id']) &&
            reward['id'] > 0 &&
            Number.isInteger(reward['num']) &&
            reward['num'] >= 0 &&
            ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardRuleData(reward['id'])
        ) {
            data.reward = { id: reward['id'], num: reward['num'] };
        }
        this.emitUI(UIEventName.UICardCollect_getCardCollectionRestartSuccess, data);
        if (!data.reward) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '卡册已重置，但返回的卡包奖励数据异常' });
        }
    }

    private _onCardCollectionRestartFailed(request: CardCollectionRestartRequest, error: ErrorResponse): void {
        if (this._cardCollectionRestartRequest !== request || request['season'] !== this.season) return;
        this._cardCollectionRestartRequest = undefined;
        this.emitUI(UIEventName.UICardCollect_getCardCollectionRestartFailed);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: error['msg'], error });
    }

    public netCardCollectionOpen(openUIAfterSuccess: boolean = false): boolean {
        if (this._cardCollectionOpenRequesting || this._cardCollectionRestartRequest) {
            return false;
        }
        if (!this.hasNextCard()) {
            if (this._cardCollectionInventoryUncertain) this.netCardCollectionInfo(false);
            return false;
        }

        const context = this.captureCardCollectionContext();
        this._cardCollectionOpenRequest = context;
        this._cardCollectionOpenRequesting = true;

        try {
            HttpManager.Instance.request<CardCollectionOpenResponse, {}>(
                {
                    msgId: NetRequestCode.CardCollectionOpen,
                    param: {},
                    waitHttpCommonPush: true,
                },
                res => {
                    if (this._cardCollectionOpenRequest !== context) return;
                    try {
                        if (context.season !== this.season || context.round !== this.albumRound) return;
                        // 活动到期不打断已提交开包的奖励表现，但不能恢复已失效的卡册状态。
                        this._onCardCollectionOpenSuccess(
                            res,
                            openUIAfterSuccess,
                            this.isCardCollectionContextCurrent(context),
                        );
                    } finally {
                        if (this._cardCollectionOpenRequest === context) {
                            this._cardCollectionOpenRequest = undefined;
                            this._cardCollectionOpenRequesting = false;
                        }
                    }
                },
                err => {
                    if (this._cardCollectionOpenRequest !== context) return;
                    try {
                        if (this.isCardCollectionContextCurrent(context)) this._onCardCollectionOpenFailed(err);
                    } finally {
                        if (this._cardCollectionOpenRequest === context) {
                            this._cardCollectionOpenRequest = undefined;
                            this._cardCollectionOpenRequesting = false;
                        }
                    }
                },
            );
        } catch (error: unknown) {
            if (this._cardCollectionOpenRequest === context) {
                this._cardCollectionOpenRequest = undefined;
                this._cardCollectionOpenRequesting = false;
            }
            throw error;
        }
        return true;
    }

    private _onCardCollectionOpenSuccess(
        res: CardCollectionOpenResponse,
        openUIAfterSuccess: boolean,
        applyCards: boolean = true,
    ): void {
        const diagnosticContext = this.captureCardCollectionOpenContext(res);
        if (applyCards) {
            this._canRestart = res['can_restart'] === true;
            this.addCardInfos(res['cards']);
        }

        // 保存奖励
        this.groupRewards = res['rewards'];
        this.wholeReward = res['big_reward'];

        const taskInfos = this.getTaskInfosByCards(res['show']);
        taskInfos.forEach(taskInfo => {
            this.emitUI(UIEventName.UIGame_updataTask, taskInfo);
        });

        const data: CardCollectionOpenData = {
            id: res['original_id'],
            cardInfos: [],
            diagnosticContext,
        };

        for (const showCard of res['show']) {
            const id = showCard['id'];
            const num = showCard['num'];
            const newFlag = showCard['new'];
            for (let i = 0; i < num; i++) {
                data.cardInfos.push({
                    id,
                    num: 1,
                    new: i === 0 ? newFlag : 0,
                });
            }
        }

        if (openUIAfterSuccess) {
            // 第一次开包：界面不存在，打开界面
            this.emitUI(UIControllerName.UIController_UICardCollectOpen, data);
        } else {
            // 连续开包：界面已经存在，只刷新界面
            this.emitUI(UIEventName.UICardCollect_getCardCollectionOpenSuccess, data);
        }
    }

    private captureCardCollectionOpenContext(
        res: CardCollectionOpenResponse,
    ): CardCollectionOpenDiagnosticContext | undefined {
        try {
            const receivedAt = Date.now();
            const serverTime = PlayerManager.getInstance().getServerTime();
            const cardPackageId = res['original_id'];
            return {
                response: JSON.stringify(res),
                receivedAtMs: receivedAt,
                serverTimeSeconds: serverTime,
                originalId: String(cardPackageId),
                originalIdType: typeof cardPackageId,
            };
        } catch {
            // 快照失败不能中断原有开包处理。
            return undefined;
        }
    }

    public reportCardCollectionOpenConfigMissing(data?: CardCollectionOpenData): void {
        if (!data || this._reportedOpenConfigData.has(data)) return;

        try {
            const jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
            const cardPackageMissing = !jsonService.getTBCardRuleData(data.id);
            const cardIds = Array.from(
                new Set(data.cardInfos.map((cardInfo: CardCollectionOpenShow): number => cardInfo.id)),
            );
            const missingCardIds = cardIds.filter((id: number): boolean => !jsonService.getTBCardData(id));
            if (!cardPackageMissing && missingCardIds.length === 0) return;
            this._reportedOpenConfigData.add(data);

            const context = data.diagnosticContext;
            const cardTableCount = jsonService.getTBCard().size;
            const cardRuleTableCount = jsonService.getTBCardRule().size;
            const details: Record<string, string | number | boolean> = {
                'diagnostic_stage': 'config_ready',
                'checked_at_ms': Date.now(),
                'card_package_id': String(data.id),
                'card_package_id_type': typeof data.id,
                'card_package_missing': cardPackageMissing,
                'missing_card_ids': JSON.stringify(missingCardIds),
                'card_table_count': cardTableCount,
                'card_rule_table_count': cardRuleTableCount,
                'config_state': cardTableCount === 0 || cardRuleTableCount === 0 ? 'table_empty' : 'lookup_missing',
            };
            if (context) {
                details['response'] = context.response;
                details['received_at_ms'] = context.receivedAtMs;
                details['server_time_seconds'] = context.serverTimeSeconds;
                details['original_id'] = context.originalId;
                details['original_id_type'] = context.originalIdType;
            }
            ErrorMessage.reportCardCollectOpenConfigMissing(details);
        } catch {
            // 诊断失败不能改变原有开包流程。
        }
    }

    private _onCardCollectionOpenFailed(err: ErrorResponse): void {
        // 请求失败不能证明服务端未扣包；确认当前库存前禁止再开。
        this._cardCollectionInventoryUncertain = true;
        this.invalidateCardCollectionInfo();
        this.emitUI(UIEventName.UICardCollect_getCardCollectionOpenFailed);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
        this.refreshCardCollectionInventory();
    }

    private refreshCardCollectionInventory(): void {
        this._cardCollectionInventoryUncertain = true;
        this.invalidateCardCollectionInfo();
        // 开包前发出的查询不能确认开包后的库存，撤销其业务回调后重新查询。
        this._cardCollectionInfoRequest = undefined;
        this._cardCollectionInfoRequesting = false;
        this.emitUI(UIEventName.UIGame_setBag);
        if (this.isOpen()) this.netCardCollectionInfo(false);
    }

    public netCardCollectionRead(id: number): void {
        if (this._cardCollectionRestartRequest) return;
        const context = this.captureCardCollectionContext();
        HttpManager.Instance.request<CardCollectionReadResponse, CardCollectionReadRequest>(
            {
                msgId: NetRequestCode.CardCollectionRead,
                param: {
                    'id': id,
                },
            },
            (res: CardCollectionReadResponse): void => {
                if (this.isCardCollectionContextCurrent(context)) this._onCardCollectionReadSuccess(res);
            },
            (error: ErrorResponse): void => {
                if (this.isCardCollectionContextCurrent(context)) this._onCardCollectionReadFailed(error);
            },
        );
    }

    private _onCardCollectionReadSuccess(res: CardCollectionReadResponse): void {
        this.addCardInfos(res['cards']);

        this.emitUI(UIEventName.UICardCollect_getCardCollectionReadSuccess);
    }

    private _onCardCollectionReadFailed(err: ErrorResponse): void {
        this.invalidateCardCollectionInfo();
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    public netCardCollectionStation(id: number, card: string): void {
        if (this._cardCollectionRestartRequest) return;
        const context = this.captureCardCollectionContext();
        this._cardCollectionStationRequests.add(context);
        try {
            HttpManager.Instance.request<CardCollectionStationResponse, CardCollectionStationRequest>(
                {
                    msgId: NetRequestCode.CardCollectionStation,
                    param: {
                        'id': id,
                        'card': card,
                    },
                },
                (res: CardCollectionStationResponse): void => {
                    if (
                        !this._cardCollectionStationRequests.delete(context) ||
                        !this.isCardCollectionContextCurrent(context)
                    )
                        return;
                    this._onCardCollectionStationSuccess(id, res);
                },
                (error: ErrorResponse): void => {
                    if (
                        !this._cardCollectionStationRequests.delete(context) ||
                        !this.isCardCollectionContextCurrent(context)
                    )
                        return;
                    this._onCardCollectionStationFailed(error);
                },
            );
        } catch (error: unknown) {
            this._cardCollectionStationRequests.delete(context);
            throw error;
        }
    }

    private _onCardCollectionStationSuccess(id: number, res: CardCollectionStationResponse): void {
        this.addCardInfos(res['cards']);

        const rewards: Item[] = [];
        if (res['show']) {
            for (const reward of res['show']) {
                rewards.push({
                    id: reward['id'],
                    num: reward['num'],
                });
            }
        }

        const data: CardCollectStationSuccessData = {
            id,
            rewards,
        };

        this.emitUI(UIEventName.UICardCollect_getCardCollectionStationSuccess, data);
    }

    private _onCardCollectionStationFailed(err: ErrorResponse): void {
        this.invalidateCardCollectionInfo();
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    public getCardCount(cardId: number): number {
        return this._cardInfoMap.get(cardId)?.num || 0;
    }

    public getGroupCardCount(id: number): number {
        return this.cardsByGroup.get(id)?.length || 0;
    }

    // 获取卡组收集的类型数量
    public getGroupCollectedTypeCount(id: number): number {
        return (this.cardsByGroup.get(id) ?? []).filter(cardId => this.getCardCount(cardId) > 0).length;
    }

    // 是否完成卡组收集
    public isGroupCompleted(groupId: number): boolean {
        const cardCount = this.getGroupCardCount(groupId);
        return this.cardGroupMap.has(groupId) && cardCount > 0 && this.getGroupCollectedTypeCount(groupId) >= cardCount;
    }

    // 获取完成卡组数量
    public getCompletedGroupCount(): number {
        return Array.from(this.cardGroupMap.keys()).filter(groupId => this.isGroupCompleted(groupId)).length;
    }

    public getGroupCount(): number {
        return this.cardGroupMap.size;
    }

    // 获取收集卡牌数量
    public getCollectedTypeCount(): number {
        return Array.from(this._cardInfoMap.values()).filter(cardInfo => cardInfo.num > 0).length;
    }

    // 获取卡牌槽位数量
    public getCardSlotCount(): number {
        return this.cardSlotCount;
    }

    // 是否完成所有卡组收集
    public isAllCompleted(): boolean {
        const groupCount = this.getGroupCount();
        return groupCount > 0 && groupCount === this.cardsByGroup.size && this.getCompletedGroupCount() >= groupCount;
    }

    public getCardStar(cardId: number): number {
        return ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardData(cardId)?.star || 0;
    }

    // 重复卡牌总星星点数
    public getDuplicateStarPointTotal(): number {
        let total = 0;
        this._cardInfoMap.forEach(cardInfo => {
            const duplicateCount = cardInfo.num - 1;
            if (duplicateCount <= 0) {
                return;
            }

            const star = this.getCardStar(cardInfo.id);
            total += duplicateCount * star;
        });
        return total;
    }

    // 获取最终奖励
    public getFinalReward(): Item[] {
        return this.getCollectionReward(this.wholeGroup);
    }

    // 获取组奖励
    public getGroupReward(groupId: number): Item[] {
        return this.getCollectionReward(this.cardGroupMap.get(groupId));
    }

    private getCollectionReward(config: TBCardGroup | null | undefined): Item[] {
        return (this.isUpgradedAlbum ? config?.update_reward : config?.reward) || [];
    }

    public getUpgradeReward(): Item[] {
        const rewards = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData()?.card_update_reward ?? [];
        return rewards.filter(reward => reward.rate === this.group).map(reward => ({ id: reward.id, num: reward.num }));
    }

    private onActivityEnd(): void {
        this.invalidateCardCollectionRequests(true);
        this.invalidateCardCollectionInfo();
        // 清理卡包数据
        PlayerManager.getInstance().setCardNum(0);
        PlayerManager.getInstance().setCardId(0);

        this.emitUI(UIEventName.UIMain_refreshCardBtn);
    }

    public hasStartPopup(): boolean {
        return true;
    }

    private onShowActivityStartUI(data: { callBack: string }): void {
        this.emitUI(UIControllerName.UIController_UICardCollectStart, data);
    }

    private onOpenCard(_data: { id: number; callBack: string }): void {
        if (!this.netCardCollectionOpen(true)) this.emitUI(UIEventName.UIGame_onBagLock);
    }

    private checkShowReceiveRewardUI(): void {
        if (this.hasReceivedGroupReward()) {
            // 去取出第一个奖励 原数组也要删除
            const groupReward = this.groupRewards.shift();
            if (groupReward) {
                this.emitUI(UIControllerName.UIController_UICardCollectReward, {
                    groupId: groupReward.id,
                    rewards: groupReward.reward,
                });
            }
            return;
        }

        if (this.hasReceivedWholeReward()) {
            this.emitUI(UIControllerName.UIController_UICardCollectReward, { groupId: 0, rewards: this.wholeReward });
            this.wholeReward = [];
            return;
        }

        this.emitUI(UIEventName.UIGame_onBagLock);
    }

    private closeOpenUI(): void {
        this.checkShowReceiveRewardUI();
    }

    private closeRewardUI(): void {
        this.checkShowReceiveRewardUI();
    }

    public isCardNew(cardId: number): boolean {
        return this._cardInfoMap.get(cardId)?.new === 1;
    }

    public isGroupNew(groupId: number): boolean {
        const cardIds = this.cardsByGroup.get(groupId) || [];
        for (const cardId of cardIds) {
            if (this.isCardNew(cardId)) {
                return true;
            }
        }
        return false;
    }

    // 获取兑换卡牌数据：尽量凑满 num 星；无法精确时取 >= num 且溢出最少；同溢出优先消耗高星重复卡
    public getExchangeCardData(num: number): CardCollectExchangeInfo[] {
        if (num <= 0) {
            return [];
        }

        interface DuplicatePoolItem {
            cardId: number;
            star: number;
            count: number;
        }

        const pool: DuplicatePoolItem[] = [];
        this._cardInfoMap.forEach(cardInfo => {
            if (cardInfo.num <= 1) {
                return;
            }

            const card = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardData(cardInfo.id);
            if (!card || card.star < 1) {
                return;
            }

            pool.push({
                cardId: cardInfo.id,
                star: card.star,
                count: cardInfo.num - 1,
            });
        });

        if (pool.length === 0) {
            return [];
        }

        pool.sort((a, b) => b.star - a.star || a.cardId - b.cardId);

        let maxSum = 0;
        for (const item of pool) {
            maxSum += item.star * item.count;
        }
        if (maxSum < num) {
            return [];
        }

        const n = pool.length;
        const canReach: boolean[][] = Array.from({ length: n + 1 }, () => new Array<boolean>(maxSum + 1).fill(false));
        canReach[n][0] = true;

        for (let i = n - 1; i >= 0; i--) {
            const { star, count } = pool[i];
            for (let sum = 0; sum <= maxSum; sum++) {
                if (!canReach[i + 1][sum]) {
                    continue;
                }
                for (let use = 0; use <= count; use++) {
                    const nextSum = sum + star * use;
                    if (nextSum <= maxSum) {
                        canReach[i][nextSum] = true;
                    }
                }
            }
        }

        let bestSum = -1;
        for (let sum = num; sum <= maxSum; sum++) {
            if (canReach[0][sum]) {
                bestSum = sum;
                break;
            }
        }
        if (bestSum < 0) {
            return [];
        }

        const result: CardCollectExchangeInfo[] = [];
        let remaining = bestSum;
        for (let i = 0; i < n; i++) {
            const item = pool[i];
            let chosen = 0;
            for (let use = item.count; use >= 0; use--) {
                const prev = remaining - item.star * use;
                if (prev >= 0 && canReach[i + 1][prev]) {
                    chosen = use;
                    remaining = prev;
                    break;
                }
            }
            if (chosen > 0) {
                result.push({
                    cardId: item.cardId,
                    exchangeNum: chosen,
                    star: item.star,
                });
            }
        }

        return result;
    }

    // 是否有领取的卡组奖励
    public hasReceivedGroupReward(): boolean {
        return this.groupRewards.length > 0;
    }

    // 是否有领取的整套奖励
    public hasReceivedWholeReward(): boolean {
        return this.wholeReward.length > 0;
    }

    // 是否有下一个卡包
    public hasNextCard(): boolean {
        return !this._cardCollectionInventoryUncertain && PlayerManager.getInstance().cardNum > 0;
    }

    // 是否有兑换红点
    public hasExchangeRedPoint(): boolean {
        const starPoint = this.getDuplicateStarPointTotal();
        const cardStations = Array.from(
            ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardStation().values(),
        ).sort((a, b) => a.point - b.point);
        const minimumStation = cardStations[0];
        return !!minimumStation && starPoint >= minimumStation.point;
    }

    public async prepareEndPopup(): Promise<void> {
        if (!this.needShowEndPopup()) {
            return;
        }

        this._endPopupConfigReady = false;
        try {
            await ServiceLocator.get<IJsonService>(ServiceName.Json).loadCardCollectJson();
            const maxCardNum = this.getCardSlotCount();
            const maxGroupNum = this.getGroupCount();
            if (maxCardNum <= 0 || maxGroupNum <= 0) {
                throw new Error(`invalid card collect end popup config: cards=${maxCardNum}, groups=${maxGroupNum}`);
            }
            this._endPopupConfigReady = true;
        } catch (error) {
            this._endPopupConfigReady = false;
            throw error;
        }
    }

    public checkShowEndPopups(): void {
        if (!this.needShowEndPopup() || !this._endPopupConfigReady) {
            return;
        }

        const rewardType = CardCollectUnclaimedRewardType.CardNum;
        this.showCardCollectEndedPopup(rewardType);
    }

    private showCardCollectEndedPopup(rewardType: number): boolean {
        const maxCardNum = this.getCardSlotCount();
        const maxGroupNum = this.getGroupCount();
        if (maxCardNum <= 0 || maxGroupNum <= 0) {
            this._endPopupConfigReady = false;
            return false;
        }

        let cardNum = 0;
        let groupNum = 0;

        const rewardInfo = this.getAutoClaimRewardInfo(rewardType);
        if (rewardInfo) {
            cardNum = rewardInfo.values[0] ?? 0;
            groupNum = rewardInfo.values[1] ?? 0;
        }

        this.season_end = ActivityEndPopupTag.Hide;
        const data = {
            curCardNum: cardNum,
            maxCardNum,
            curGroupNum: groupNum,
            maxGroupNum,
        };
        this.emitUI(UIControllerName.UIController_UICardCollectEnded, data);
        this.removeAutoClaimReward(rewardType);
        return true;
    }
}
