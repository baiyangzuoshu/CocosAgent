import { ResManager } from '../../FrameWork/manager/ResManager';
import { BundleName } from '../Config/Constant';
import {
    TBActivity,
    TBAirplane,
    TBArea,
    TBBoard,
    TBBubble,
    TBBuilding,
    TBBuildingLevel,
    TBCard,
    TBCardGroup,
    TBCardRule,
    TBCardStation,
    TBChess,
    TBCoinBattle,
    TBDailyReward,
    TBDecoration,
    TBFogHandbook,
    TBFogItem,
    TBFogReward,
    TBFogTaskReward,
    TBGemCost,
    TBGenerator,
    TBGift,
    TBGiftInfinite,
    TBGlobal,
    TBGuide,
    TBGuideTrigger,
    TBIce,
    TBItem,
    TBLevel,
    TBLineTask,
    TBLottery,
    TBLotteryRule,
    TBOriginOrder,
    TBPvp,
    type JsonRaw,
    TBRobot,
    TBRobotImage,
    TBRole,
    TBSeasonReward,
    TBSeasonTask,
    TBSpeed,
    TBStory,
    TBTask,
} from '../Config/JsonTypes';
import type { TXitems } from '../Config/types';
import { resolveRobotAvatarUrl } from '../Config/RobotAvatar';

export type FactorySeries = {
    title: string;
    goal: TBGenerator;
    generators: readonly TBGenerator[];
};

type JsonGroupName =
    | 'required'
    | 'mist'
    | 'matchPairs'
    | 'coinRace'
    | 'realPersonPk'
    | 'robot'
    | 'cardCollect'
    | 'task'
    | 'dailyReward'
    | 'season'
    | 'story'
    | 'lineOrder';

export default class JsonService {
    private itemData = new Map<number, TBItem>();
    private fogItemData = new Map<number, TBFogItem>();
    private globalData?: TBGlobal;
    private txData = new Map<number, TXitems>();
    private tbBoard = new Map<number, TBBoard>();
    private tbFogBoard = new Map<number, TBBoard>();
    private tbFogHandbook = new Map<number, TBFogHandbook>();
    private tbFogTaskReward = new Map<number, TBFogTaskReward>();
    private tbFogReward = new Map<number, TBFogReward>();
    private tbGeneratorData = new Map<number, TBGenerator>();
    private factorySeries?: FactorySeries[];
    private tbFogGeneratorData = new Map<number, TBGenerator>();
    private TbBubble = new Map<number, TBBubble>();
    private TbIce = new Map<number, TBIce>();
    private TbGem_cost = new Map<number, TBGemCost>();
    private TbGem_costList: TBGemCost[] = [];
    private tbGuide = new Map<number, TBGuide>();
    private tbGuideTrigger = new Map<number, TBGuideTrigger>();
    private TbSpeed = new Map<number, TBSpeed>();
    private TbChess = new Map<number, TBChess>();
    private TBBuilding: TBBuilding[] = [];
    private readonly buildingById = new Map<number, TBBuilding>();
    private TBBuildLevel: TBBuildingLevel[] = [];
    private TbBuildingLevel: TBBuildingLevel[] = [];
    private TbLevel = new Map<number, TBLevel>();
    private TBtblinetask: TBLineTask[] = [];
    private TbLottery = new Map<number, TBLottery>();
    private TbLotteryRule = new Map<number, TBLotteryRule>();
    private TBActivity = new Map<number, TBActivity>();
    private tbGiftByGiftId = new Map<number, TBGift>();
    private tbGiftById = new Map<number, TBGift>();
    private tbGiftInfiniteByGiftId = new Map<number, TBGiftInfinite>();
    private tbGiftInfiniteById = new Map<number, TBGiftInfinite>();
    private TBCoinBattle = new Map<number, TBCoinBattle>();
    private TBPvp = new Map<number, TBPvp>();
    private TBRobot = new Map<number, TBRobot>();
    private TBRobotImage = new Map<number, TBRobotImage>();
    private TBCard = new Map<number, TBCard>();
    private TBCardGroup = new Map<number, TBCardGroup>();
    private TBCardRule = new Map<number, TBCardRule>();
    private TBCardStation = new Map<number, TBCardStation>();
    private TbAirplane = new Map<number, TBAirplane>();
    private TbRole = new Map<number, TBRole>();
    private Tbarea: TBArea[] = [];
    private storiesByArea = new Map<number, TBStory[]>();
    private TbDecoration: TBDecoration[] = [];
    private TbOriginOrder: TBOriginOrder[] = [];
    private TbTask: TBTask[] = [];
    private TbPvp: TBPvp[] = [];
    private TbDailyReward: TBDailyReward[] = [];
    private TbSeasonReward: TBSeasonReward[] = [];
    private TbSeasonTask: TBSeasonTask[] = [];
    private jsonGroupStates = new Map<JsonGroupName, Promise<void> | true>();
    private lineTaskLoadRequestId = 0;
    private exitStarted = false;

    public prepareSDKExit(): void {
        if (this.exitStarted) return;
        this.exitStarted = true;
        this.lineTaskLoadRequestId++;
        this.jsonGroupStates.clear();
        this.buildingById.clear();
    }

    public isExitStarted(): boolean {
        return this.exitStarted;
    }

    public dispose(): void {
        this.prepareSDKExit();
    }

    public loadAllJson(): Promise<void> {
        return this.loadJsonGroup('required', () => this.loadAllJsonInternal());
    }

    public loadLineTaskJson(lineTaskVersion: number): Promise<void> {
        if (lineTaskVersion !== 0 && lineTaskVersion !== 1) {
            return Promise.reject(new Error(`Unsupported line task version: ${lineTaskVersion}`));
        }

        const requestId = ++this.lineTaskLoadRequestId;
        return this.loadLineTaskJsonInternal(lineTaskVersion, requestId);
    }

    public loadMistJson(): Promise<void> {
        return this.loadJsonGroup('mist', () => this.loadMistJsonInternal());
    }

    public loadMatchPairsJson(): Promise<void> {
        return this.loadJsonGroup('matchPairs', () => this.loadMatchPairsJsonInternal());
    }

    public loadCoinRaceJson(): Promise<void> {
        return Promise.all([
            this.loadJsonGroup('coinRace', () => this.loadCoinRaceJsonInternal()),
            this.loadRobotJson(),
        ]).then(() => undefined);
    }

    public loadRealPersonPkJson(): Promise<void> {
        return Promise.all([
            this.loadJsonGroup('realPersonPk', () => this.loadRealPersonPkJsonInternal()),
            this.loadRobotJson(),
        ]).then(() => undefined);
    }

    public loadCardCollectJson(): Promise<void> {
        return this.loadJsonGroup('cardCollect', () => this.loadCardCollectJsonInternal());
    }

    public loadGameJson(): Promise<void> {
        return this.loadJsonGroup('task', () => this.loadTaskJsonInternal());
    }

    public loadTaskDetailJson(): Promise<void> {
        return Promise.all([
            this.loadGameJson(),
            this.loadJsonGroup('dailyReward', () => this.loadDailyRewardJsonInternal()),
        ]).then(() => undefined);
    }

    public loadSeasonJson(): Promise<void> {
        return this.loadJsonGroup('season', () => this.loadSeasonJsonInternal());
    }

    public loadLineOrderJson(): Promise<void> {
        return this.loadJsonGroup('lineOrder', () => this.loadLineOrderJsonInternal());
    }

    public loadStoryJson(): Promise<void> {
        return this.loadJsonGroup('story', () => this.loadStoryJsonInternal());
    }

    private async loadStoryJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets(['auditJson/tbstory']);
        try {
            const storiesByArea = new Map<number, TBStory[]>();
            for (const raw of jsonAssets[0].json) {
                const story = new TBStory(raw);
                const stories = storiesByArea.get(story.area) || [];
                stories.push(story);
                storiesByArea.set(story.area, stories);
            }
            storiesByArea.forEach(stories => stories.sort((a, b) => a.id - b.id));
            this.storiesByArea = storiesByArea;
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private loadRobotJson(): Promise<void> {
        return this.loadJsonGroup('robot', () => this.loadRobotJsonInternal());
    }

    private loadJsonGroup(group: JsonGroupName, loader: () => Promise<void>): Promise<void> {
        if (this.isExiting()) return Promise.resolve();
        const state = this.jsonGroupStates.get(group);
        if (state === true) {
            return Promise.resolve();
        }
        if (state) {
            return state;
        }

        const loadPromise = loader().then(
            () => {
                if (!this.isExiting()) this.jsonGroupStates.set(group, true);
            },
            error => {
                if (this.isExiting()) return;
                this.jsonGroupStates.delete(group);
                throw error;
            },
        );
        this.jsonGroupStates.set(group, loadPromise);
        return loadPromise;
    }

    private async loadAllJsonInternal(): Promise<void> {
        const jsonAssets: cc.JsonAsset[] = [];
        const loadJson = async (path: string): Promise<cc.JsonAsset> => {
            if (this.isExiting()) throw new Error('JSON loading cancelled by SDK exit');
            const asset = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                path,
                cc.JsonAsset,
            )) as cc.JsonAsset;
            if (this.isExiting()) throw new Error('JSON loading cancelled by SDK exit');
            if (!asset) throw new Error(`JSON asset is unavailable: ${path}`);
            jsonAssets.push(asset);
            return asset;
        };

        try {
            const tbItem = await loadJson('Table/json/tbitem');
            const tbFogItem = await loadJson('Table/json/tbfogitem');
            const tbGlobal = await loadJson('Table/json/tbglobal');
            const tbBoard = await loadJson('Table/json/tbboard');
            const tbFogBoard = await loadJson('Table/json/tbfogboard');
            const tbGenerator = await loadJson('Table/json/tbgenerator');
            const tbFogGenerator = await loadJson('Table/json/tbfoggenerator');
            const tbBubble = await loadJson('Table/json/tbbubble');
            const tbSpeed = await loadJson('Table/json/tbspeed');
            const tbIce = await loadJson('Table/json/tbice');
            const tbGem_cost = await loadJson('Table/json/tbgemcost');
            const tbGuide = await loadJson('Table/json/tbguide');
            const tbGuideTrigger = await loadJson('Table/json/tbguidetrigger');
            const tbChess = await loadJson('Table/json/tbchess');
            const tbbuilding = await loadJson('Table/json/tbbuilding');
            const tbbuildinglevel = await loadJson('Table/json/tbbuildinglevel');
            const tbLevel = await loadJson('Table/json/tblevel');
            const tbActivity = await loadJson('Table/json/tbactivity');
            const tbGift = await loadJson('Table/json/tbgift');
            const tbGiftInfinite = await loadJson('Table/json/tbgiftinfinite');
            const tbarea = await loadJson('Table/json/tbarea');
            const tbairplane = await loadJson('Table/json/tbairplane');
            const tbrole = await loadJson('Table/json/tbrole');

            const tbdecoration = await loadJson('Table/json/tbdecoration');

            this.Tbarea = tbarea.json.map((d: unknown) => new TBArea(d as JsonRaw<TBArea>));

            this.TbBuildingLevel = tbbuildinglevel.json.map(
                (d: unknown) => new TBBuildingLevel(d as JsonRaw<TBBuildingLevel>),
            );

            this.TBBuilding = tbbuilding.json.map((d: unknown) => new TBBuilding(d as JsonRaw<TBBuilding>));
            this.buildingById.clear();
            for (const build of this.TBBuilding) {
                if (!this.buildingById.has(build.id)) {
                    this.buildingById.set(build.id, build);
                }
            }

            for (const d of tbItem.json) {
                const data = new TBItem(d);
                this.itemData.set(data.id, data);
            }
            for (const d of tbFogItem.json) {
                const data = new TBFogItem(d);
                this.fogItemData.set(data.id, data);
            }

            for (const d of tbGlobal.json) {
                this.globalData = new TBGlobal(d);
            }
            for (const d of tbBoard.json) {
                const data = new TBBoard(d);
                this.tbBoard.set(data.id, data);
            }
            for (const d of tbFogBoard.json) {
                const data = new TBBoard(d);
                this.tbFogBoard.set(data.id, data);
            }
            for (const d of tbGenerator.json) {
                const data = new TBGenerator(d);
                this.tbGeneratorData.set(data.id, data);
            }
            for (const d of tbFogGenerator.json) {
                const data = new TBGenerator(d);
                this.tbFogGeneratorData.set(data.id, data);
            }
            for (const d of tbBubble.json) {
                const data = new TBBubble(d);
                this.TbBubble.set(data.id, data);
            }
            for (const d of tbIce.json) {
                const data = new TBIce(d);
                this.TbIce.set(data.id, data);
            }
            this.TbGem_cost.clear();
            this.TbGem_costList.length = 0;
            for (const d of tbGem_cost.json) {
                const data = new TBGemCost(d);
                this.TbGem_costList.push(data);
                this.TbGem_cost.set(data.time, data);
            }
            for (const d of tbGuide.json) {
                const data = new TBGuide(d);
                this.tbGuide.set(data.id, data);
            }
            for (const d of tbGuideTrigger.json) {
                const data = new TBGuideTrigger(d);
                this.tbGuideTrigger.set(data.id, data);
            }
            for (const d of tbSpeed.json) {
                const data = new TBSpeed(d);
                this.TbSpeed.set(data.id, data);
            }
            for (const d of tbChess.json) {
                const data = new TBChess(d);
                this.TbChess.set(data.id, data);
            }
            this.factorySeries = undefined;
            for (const d of tbLevel.json) {
                const data = new TBLevel(d);
                this.TbLevel.set(data.id, data);
            }
            for (const d of tbActivity.json) {
                const data = new TBActivity(d);
                this.TBActivity.set(data.id, data);
            }
            this.tbGiftByGiftId.clear();
            this.tbGiftById.clear();
            for (const d of tbGift.json) {
                const data = new TBGift(d);
                this.tbGiftByGiftId.set(data.gift_id, data);
                this.tbGiftById.set(data.id, data);
            }
            this.tbGiftInfiniteByGiftId.clear();
            this.tbGiftInfiniteById.clear();
            for (const d of tbGiftInfinite.json) {
                const data = new TBGiftInfinite(d);
                this.tbGiftInfiniteByGiftId.set(data.gift_id, data);
                this.tbGiftInfiniteById.set(data.id, data);
            }
            for (const d of tbairplane.json) {
                const data = new TBAirplane(d);
                this.TbAirplane.set(data.id, data);
            }
            for (const d of tbrole.json) {
                const data = new TBRole(d);
                this.TbRole.set(data.id, data);
            }

            this.TbDecoration = tbdecoration.json.map((d: unknown) => new TBDecoration(d as JsonRaw<TBDecoration>));
        } finally {
            jsonAssets.forEach(asset => {
                if (asset) {
                    ResManager.Instance.ReleaseAsset(asset);
                }
            });
        }
    }

    private async loadJsonAssets(paths: string[]): Promise<cc.JsonAsset[]> {
        const jsonAssets: cc.JsonAsset[] = [];
        try {
            for (const path of paths) {
                if (this.isExiting()) throw new Error('JSON loading cancelled by SDK exit');
                const asset = (await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    path,
                    cc.JsonAsset,
                )) as cc.JsonAsset;
                if (this.isExiting()) throw new Error('JSON loading cancelled by SDK exit');
                if (!asset) throw new Error(`JSON asset is unavailable: ${path}`);
                jsonAssets.push(asset);
            }
            return jsonAssets;
        } catch (error) {
            this.releaseJsonAssets(jsonAssets);
            throw error;
        }
    }

    private async loadLineTaskJsonInternal(lineTaskVersion: number, requestId: number): Promise<void> {
        const path = lineTaskVersion === 1 ? 'auditJson/tblinetasknew' : 'auditJson/tblinetask';
        const jsonAssets = await this.loadJsonAssets([path]);
        try {
            const lineTasks = jsonAssets[0].json.map((data: unknown) => new TBLineTask(data as JsonRaw<TBLineTask>));
            if (requestId === this.lineTaskLoadRequestId) {
                this.TBtblinetask = lineTasks;
            }
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private releaseJsonAssets(jsonAssets: cc.JsonAsset[]): void {
        jsonAssets.forEach(asset => {
            if (asset) {
                ResManager.Instance.ReleaseAsset(asset);
            }
        });
    }

    private isExiting(): boolean {
        return this.exitStarted || ResManager.Instance?.isExiting === true;
    }

    private async loadMistJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets([
            'auditJson/tbfoghandbook',
            'auditJson/tbfogtaskreward',
            'auditJson/tbfogreward',
        ]);
        try {
            jsonAssets[0].json.forEach((d: unknown) => {
                const data = new TBFogHandbook(d as JsonRaw<TBFogHandbook>);
                this.tbFogHandbook.set(data.id, data);
            });
            jsonAssets[1].json.forEach((d: unknown) => {
                const data = new TBFogTaskReward(d as JsonRaw<TBFogTaskReward>);
                this.tbFogTaskReward.set(data.id, data);
            });
            jsonAssets[2].json.forEach((d: unknown) => {
                const data = new TBFogReward(d as JsonRaw<TBFogReward>);
                this.tbFogReward.set(data.id, data);
            });
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private async loadMatchPairsJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets(['auditJson/tblottery', 'auditJson/tblottery_rule']);
        try {
            jsonAssets[0].json.forEach((d: unknown) => {
                const data = new TBLottery(d as JsonRaw<TBLottery>);
                this.TbLottery.set(data.id, data);
            });
            jsonAssets[1].json.forEach((d: unknown) => {
                const data = new TBLotteryRule(d as JsonRaw<TBLotteryRule>);
                this.TbLotteryRule.set(data.id, data);
            });
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private async loadCoinRaceJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets(['auditJson/tbcoinbattle']);
        try {
            jsonAssets[0].json.forEach((d: unknown) => {
                const data = new TBCoinBattle(d as JsonRaw<TBCoinBattle>);
                this.TBCoinBattle.set(data.id, data);
            });
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private async loadRobotJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets(['auditJson/tbrobot', 'auditJson/tbrobot_image']);
        try {
            jsonAssets[0].json.forEach((d: unknown) => {
                const data = new TBRobot(d as JsonRaw<TBRobot>);
                this.TBRobot.set(data.id, data);
            });
            jsonAssets[1].json.forEach((d: unknown) => {
                const data = new TBRobotImage(d as JsonRaw<TBRobotImage>);
                data.profile = resolveRobotAvatarUrl(data.profile);
                this.TBRobotImage.set(data.id, data);
            });
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private async loadRealPersonPkJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets(['auditJson/tbpvp']);
        try {
            jsonAssets[0].json.forEach((d: unknown) => {
                const data = new TBPvp(d as JsonRaw<TBPvp>);
                this.TBPvp.set(data.id, data);
            });
            this.TbPvp = jsonAssets[0].json.map((d: unknown) => new TBPvp(d as JsonRaw<TBPvp>));
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private async loadCardCollectJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets([
            'auditJson/tbcard',
            'auditJson/tbcardgroup',
            'auditJson/tbcardrule',
            'auditJson/tbcardstation',
        ]);
        try {
            jsonAssets[0].json.forEach((d: unknown) => {
                const data = new TBCard(d as JsonRaw<TBCard>);
                this.TBCard.set(data.id, data);
            });
            jsonAssets[1].json.forEach((d: unknown) => {
                const data = new TBCardGroup(d as JsonRaw<TBCardGroup>);
                this.TBCardGroup.set(data.id, data);
            });
            jsonAssets[2].json.forEach((d: unknown) => {
                const data = new TBCardRule(d as JsonRaw<TBCardRule>);
                this.TBCardRule.set(data.id, data);
            });
            jsonAssets[3].json.forEach((d: unknown) => {
                const data = new TBCardStation(d as JsonRaw<TBCardStation>);
                this.TBCardStation.set(data.id, data);
            });
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private async loadTaskJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets(['auditJson/tbtask']);
        try {
            this.TbTask = jsonAssets[0].json.map((d: unknown) => new TBTask(d as JsonRaw<TBTask>));
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private async loadDailyRewardJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets(['auditJson/tbdailyreward']);
        try {
            this.TbDailyReward = jsonAssets[0].json.map((d: unknown) => new TBDailyReward(d as JsonRaw<TBDailyReward>));
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private async loadSeasonJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets(['auditJson/tbseasonreward', 'auditJson/tbseasontask']);
        try {
            this.TbSeasonReward = jsonAssets[0].json.map(
                (d: unknown) => new TBSeasonReward(d as JsonRaw<TBSeasonReward>),
            );
            this.TbSeasonTask = jsonAssets[1].json.map((d: unknown) => new TBSeasonTask(d as JsonRaw<TBSeasonTask>));
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    private async loadLineOrderJsonInternal(): Promise<void> {
        const jsonAssets = await this.loadJsonAssets(['auditJson/tboriginorder']);
        try {
            this.TbOriginOrder = jsonAssets[0].json.map((d: unknown) => new TBOriginOrder(d as JsonRaw<TBOriginOrder>));
        } finally {
            this.releaseJsonAssets(jsonAssets);
        }
    }

    public getItemsData() {
        return this.itemData;
    }

    public getFogItemsData() {
        return this.fogItemData;
    }

    public getGlobalData() {
        return this.globalData;
    }

    public getTxData() {
        return this.txData;
    }

    public getTbGuide() {
        return this.tbGuide;
    }

    public getLinearGuideCompletedValue(): number {
        return this.tbGuide.size + 1;
    }

    public getTbGuideData(id: number): TBGuide | undefined {
        return this.tbGuide.get(id) || undefined;
    }

    public getTbGuideTrigger() {
        return this.tbGuideTrigger;
    }

    public getTbGuideTriggerData(id: number): TBGuideTrigger | undefined {
        return this.tbGuideTrigger.get(id) || undefined;
    }

    public getTbBoardData() {
        return this.tbBoard;
    }

    public getTbFogBoardData() {
        return this.tbFogBoard;
    }

    public getTbFogHandbook() {
        return this.tbFogHandbook;
    }

    public getTbFogHandbookData(id: number): TBFogHandbook | undefined {
        return this.tbFogHandbook.get(id) || undefined;
    }

    public getTbFogTaskReward() {
        return this.tbFogTaskReward;
    }

    public getTbFogTaskRewardData(id: number): TBFogTaskReward | undefined {
        return this.tbFogTaskReward.get(id) || undefined;
    }

    public getTbFogReward() {
        return this.tbFogReward;
    }

    public getTbFogRewardData(id: number): TBFogReward | undefined {
        return this.tbFogReward.get(id) || undefined;
    }

    public getTbGeneratorData() {
        return this.tbGeneratorData;
    }

    /** 工厂页和主棋盘共用同一组低级材料及首个可产出的生成器。 */
    public getFactorySeries(): readonly FactorySeries[] {
        if (this.factorySeries) return this.factorySeries;
        const generators = this.getTbGeneratorDataList();
        const result: FactorySeries[] = [];
        const maxFactorySeries = 6;
        for (let series = 1; series <= maxFactorySeries; series++) {
            const group: TBGenerator[] = [];
            let current = generators.find(row => row.series === series && row.level === 1);
            // 只沿同系列的实际升级链查找，断链或循环时不展示不完整的系列。
            while (current?.series === series && !group.includes(current)) {
                group.push(current);
                if (current.chess1.some(item => item.id > 0 && item.num > 0)) {
                    result.push({ title: current.name, goal: current, generators: group });
                    break;
                }
                const nextId = this.itemData.get(current.id)?.update;
                current = this.tbGeneratorData.get(nextId);
            }
        }
        this.factorySeries = result;
        return result;
    }

    public isFactoryMaterial(itemId: number): boolean {
        const generator = this.tbGeneratorData.get(itemId);
        return (
            !!generator &&
            this.getFactorySeries().some(group => group.goal !== generator && group.generators.includes(generator))
        );
    }

    public getGeneratorData(id: number): TBGenerator | undefined {
        return this.tbGeneratorData.get(id) || undefined;
    }
    public getTbFogGeneratorData() {
        return this.tbFogGeneratorData;
    }

    public getTbBubble() {
        return this.TbBubble;
    }
    public getTbIce() {
        return this.TbIce;
    }
    public getTbGem_cost() {
        return this.TbGem_cost;
    }
    public getTbGem_costList() {
        return this.TbGem_costList;
    }
    public getTbSpeed() {
        return this.TbSpeed;
    }
    public getTbChess() {
        return this.TbChess;
    }
    public getTbLevel() {
        return this.TbLevel;
    }

    public isModelOpen(id: number, modelId: number): boolean {
        if (this.TbLevel.get(id)) {
            return this.TbLevel.get(id)?.lock.includes(modelId) ? true : false;
        }

        return false;
    }

    public getTbChessList() {
        let arr: TBChess[] = [];
        this.TbChess.forEach(v => {
            arr.push(v);
        });
        return arr;
    }

    public getTbGeneratorDataList() {
        let arr: TBGenerator[] = [];
        this.tbGeneratorData.forEach(v => {
            arr.push(v);
        });
        return arr;
    }

    public getBuildingByType(type: number) {
        const builds = [];
        for (const build of this.TBBuilding) {
            if (type === build.type) {
                builds.push(build);
            }
        }

        return builds;
    }

    public getBuildingByTab(tab: number): TBBuilding[] {
        const builds: TBBuilding[] = [];
        for (const build of this.TBBuilding) {
            if (tab === build.tab) {
                builds.push(build);
            }
        }

        return builds;
    }

    public getBuildingById(id: number): TBBuilding | null {
        return this.buildingById.get(id) ?? null;
    }

    public getBuildNextLvById(build_id: number, lv: number) {
        for (const build of this.TBBuildLevel) {
            if (build_id === build.build_id && lv === build.level) {
                return build;
            }
        }

        return null;
    }

    public getTbBuildingLevel() {
        return this.TbBuildingLevel;
    }

    public getTbBuildingLevelById(id: number): TBBuildingLevel | undefined {
        for (const data of this.TbBuildingLevel) {
            if (data.id === id) {
                return data;
            }
        }
        return undefined;
    }

    public getTbBuildingLevelByBuildId(build_id: number, lv: number): TBBuildingLevel | undefined {
        for (const data of this.TbBuildingLevel) {
            if (data.build_id === build_id && data.level === lv) {
                return data;
            }
        }
        return undefined;
    }

    public getLineTaskDataById(id: number) {
        for (const data of this.TBtblinetask) {
            if (data.id === id) {
                return data;
            }
        }

        return null;
    }

    public getLineTaskDatasById(level: number) {
        const arr = [];
        for (const data of this.TBtblinetask) {
            if (data.level === level) {
                arr.push(data);
            }
        }

        return arr;
    }

    public getAllLineTaskDatas(): TBLineTask[] {
        return this.TBtblinetask;
    }

    public getAreaById(id: number) {
        for (const area of this.Tbarea) {
            if (area.id === id) {
                return area;
            }
        }

        return null;
    }

    public getAreaData() {
        return this.Tbarea;
    }

    public getStoryByArea(areaID: number): TBStory[] {
        return (this.storiesByArea.get(areaID) || []).slice();
    }

    public getTbLottery() {
        return this.TbLottery;
    }

    public getTbLotteryData(id: number): TBLottery | undefined {
        return this.TbLottery.get(id) || undefined;
    }

    public getTbLotteryRule() {
        return this.TbLotteryRule;
    }

    public getTbLotteryRuleData(id: number): TBLotteryRule | undefined {
        return this.TbLotteryRule.get(id) || undefined;
    }

    public getTbActivity() {
        return this.TBActivity;
    }

    public getTbActivityData(id: number): TBActivity | undefined {
        return this.TBActivity.get(id) || undefined;
    }

    public getTbGiftByGiftId(giftId: number): TBGift | undefined {
        return this.tbGiftByGiftId.get(giftId) || undefined;
    }

    public getTbGiftById(id: number): TBGift | undefined {
        return this.tbGiftById.get(id) || undefined;
    }

    public getTbGiftInfiniteById(id: number): TBGiftInfinite | undefined {
        return this.tbGiftInfiniteById.get(id) || undefined;
    }

    public getTbGiftInfiniteByGiftId(giftId: number): TBGiftInfinite | undefined {
        return this.tbGiftInfiniteByGiftId.get(giftId) || undefined;
    }

    public getTBCoinBattle() {
        return this.TBCoinBattle;
    }

    public getTBCoinBattleData(id: number): TBCoinBattle | undefined {
        return this.TBCoinBattle.get(id) || undefined;
    }

    public getTBPvp() {
        return this.TBPvp;
    }

    public getTBPvpData(id: number): TBPvp | undefined {
        return this.TBPvp.get(id) || undefined;
    }

    public getTBRobot() {
        return this.TBRobot;
    }

    public getTBRobotData(id: number): TBRobot | undefined {
        return this.TBRobot.get(id) || undefined;
    }

    public getTBRobotImage() {
        return this.TBRobotImage;
    }

    public getTBRobotImageData(id: number): TBRobotImage | undefined {
        return this.TBRobotImage.get(id) || undefined;
    }

    public getTBCard() {
        return this.TBCard;
    }

    public getTBCardData(id: number): TBCard | undefined {
        return this.TBCard.get(id) || undefined;
    }

    public getTBCardGroup() {
        return this.TBCardGroup;
    }

    public getTBCardGroupData(id: number): TBCardGroup | undefined {
        return this.TBCardGroup.get(id) || undefined;
    }

    public getTBCardRule() {
        return this.TBCardRule;
    }

    public getTBCardRuleData(id: number): TBCardRule | undefined {
        return this.TBCardRule.get(id) || undefined;
    }

    public getTBCardStation() {
        return this.TBCardStation;
    }

    public getTBCardStationData(id: number): TBCardStation | undefined {
        return this.TBCardStation.get(id) || undefined;
    }

    public getItemData(id: number): TBItem | undefined {
        return this.itemData.get(id) || undefined;
    }

    public getTbAirplane() {
        return this.TbAirplane;
    }

    public getTbAirplaneList() {
        let arr: TBAirplane[] = [];
        this.TbAirplane.forEach(v => {
            arr.push(v);
        });
        return arr;
    }

    public getTbRole() {
        return this.TbRole;
    }

    public getTbRoleData(id: number): TBRole | undefined {
        return this.TbRole.get(id) || undefined;
    }

    public getTbDecoration() {
        return this.TbDecoration;
    }

    public getTbDecorationById(id: number): TBDecoration | undefined {
        for (const data of this.TbDecoration) {
            if (data.id === id) {
                return data;
            }
        }
        return undefined;
    }

    public getTbDecorationByItemId(itemid: string | number): TBDecoration | undefined {
        const targetItemid = String(itemid);
        for (const data of this.TbDecoration) {
            if (String(data.itemid) === targetItemid) {
                return data;
            }
        }
        return undefined;
    }

    public getTbOriginOrderById(id: number): TBOriginOrder | undefined {
        for (const data of this.TbOriginOrder) {
            if (data.id === id) {
                return data;
            }
        }
        return undefined;
    }

    public getTbTaskById(id: number): TBTask | undefined {
        for (const data of this.TbTask) {
            if (data.id === id) {
                return data;
            }
        }
        return undefined;
    }

    public getTbTaskList(): TBTask[] {
        return this.TbTask;
    }

    public getTbPvp() {
        return this.TbPvp;
    }

    public getTbPvpById(id: number): TBPvp | undefined {
        for (const data of this.TbPvp) {
            if (data.id === id) {
                return data;
            }
        }
        return undefined;
    }

    public getTbDailyReward() {
        return this.TbDailyReward;
    }

    public getTbDailyRewardById(id: number): TBDailyReward | undefined {
        for (const data of this.TbDailyReward) {
            if (data.id === id) {
                return data;
            }
        }
        return undefined;
    }

    public getTbSeasonReward() {
        return this.TbSeasonReward;
    }

    public getTbSeasonRewardById(id: number): TBSeasonReward | undefined {
        for (const data of this.TbSeasonReward) {
            if (data.id === id) {
                return data;
            }
        }
        return undefined;
    }

    public getTbSeasonRewardByType(type: number): TBSeasonReward[] {
        const arr = [];
        for (const data of this.TbSeasonReward) {
            if (data.type === type) {
                arr.push(data);
            }
        }
        return arr;
    }

    public getTbSeasonTask() {
        return this.TbSeasonTask;
    }

    public getTbSeasonTaskById(id: number): TBSeasonTask | undefined {
        for (const data of this.TbSeasonTask) {
            if (data.id === id) {
                return data;
            }
        }
        return undefined;
    }
}

export interface IJsonService extends Pick<JsonService, keyof JsonService> {}
