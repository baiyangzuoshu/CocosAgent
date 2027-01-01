import HttpManager from '../../FrameWork/manager/HttpManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { Items, MainTaskType, NetRequestCode, RedPointName, ServiceName } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import NetConfig from '../Config/NetConfig';
import type { TBLineTask } from '../Config/JsonTypes';
import FPSRuntime from '../Manager/FPSRuntime';
import type { IJsonService } from '../Service/JsonService';
import PlayerManager from '../Manager/PlayerManager';
import type { BuildData } from '../Config/types';
import { type EmptyRequest, type ErrorResponse, type Item, LinkTaskData, type LinkTaskRes } from '../Config/types';
import { IDataModel } from '../../FrameWork/IDataModel';
import type RedPointManager from '../../FrameWork/manager/RedPointManager';

export interface MainTaskMapState {
    readonly area: number;
    readonly builds: ReadonlyArray<BuildData>;
    getOpenedMiniAreaIds(): number[];
    isMiniAreaOpened(miniAreaId: number): boolean;
    queueMiniAreaReveal(miniAreaId: number): boolean;
}

export default class TaskDataModel extends IDataModel {
    public curLineTask: LinkTaskData = new LinkTaskData();
    private notifiedCompleteTaskId = 0;
    private mainTaskRewardClaiming = false;
    private mainTaskInfoRequestId = 0;
    private mainTaskInfoLoaded = false;
    private mainTaskInfoSucceeded = false;
    private mainTaskInfoWaiters: Array<(succeeded: boolean) => void> = [];
    private loginTaskSnapshotPending = false;
    private readonly taskStateComplete = 2;
    private lineTaskCompletionCache: Map<number, boolean> = new Map();
    private pendingNewPlayerGiftRewards: Item[] = [];

    constructor(private readonly getMapState: () => MainTaskMapState | null) {
        super();

        this.addUIEventListener(UIEventName.coinChange, this.checkLineTask, this);
        this.addUIEventListener(UIEventName.Map_MainTaskProgressChanged, this.netMainTaskInfo, this);
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).registerProvider(RedPointName.MainTask, () =>
            this.getMainTaskRedPointCount(),
        );
    }

    checkLineTask() {
        const ret = this.isShowLineTask();
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(RedPointName.MainTask);
        this.emitUI(UIEventName.UIGame_setLineTask, ret);
        this.emitUI(UIEventName.UIActivity_gameEntryUpdate, ret);
    }

    public isLineTaskFinished(): boolean {
        const taskId = this.getCurrentLineTaskId();
        const netConfig = NetConfig.getInstance();
        if (taskId <= 0) {
            return true;
        }
        return netConfig.isReady() && taskId > netConfig.lineTaskMax;
    }

    public isLineTaskCompleted(taskId: number): boolean {
        const targetTaskId = Math.floor(Number(taskId) || 0);
        if (targetTaskId <= 0) {
            return false;
        }

        const cachedResult = this.lineTaskCompletionCache.get(targetTaskId);
        if (cachedResult !== undefined) {
            return cachedResult;
        }

        const jsonService = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const targetTask = jsonService.getLineTaskDataById(targetTaskId) as TBLineTask | null;
        if (!targetTask) {
            this.lineTaskCompletionCache.set(targetTaskId, false);
            return false;
        }

        const currentTaskId = this.getCurrentLineTaskId();
        let isCompleted = currentTaskId === targetTaskId && this.curLineTask.status === this.taskStateComplete;
        if (!isCompleted && currentTaskId !== targetTaskId && this.isLineTaskFinished()) {
            isCompleted = true;
        }
        if (!isCompleted && currentTaskId > 0 && currentTaskId !== targetTaskId) {
            let chainedTaskId = targetTaskId;
            const visitedTaskIds = new Set<number>();
            while (chainedTaskId > 0 && !visitedTaskIds.has(chainedTaskId)) {
                visitedTaskIds.add(chainedTaskId);
                const task = jsonService.getLineTaskDataById(chainedTaskId) as TBLineTask | null;
                if (!task) {
                    break;
                }

                chainedTaskId = Number(task.next) || 0;
                if (chainedTaskId === currentTaskId) {
                    isCompleted = true;
                    break;
                }
            }
        }

        this.lineTaskCompletionCache.set(targetTaskId, isCompleted);
        return isCompleted;
    }

    public getOpenedMiniAreaIds(): number[] {
        return this.getMapModel()?.getOpenedMiniAreaIds() || [];
    }

    public isMiniAreaOpened(miniAreaId: number): boolean {
        return this.getMapModel()?.isMiniAreaOpened(miniAreaId) || false;
    }

    public getCurrentLineTaskId(): number {
        return this.curLineTask?.task_id || 0;
    }

    public getRemainingLineTaskCountUntilMiniAreaUnlock(miniAreaId: number): number | null {
        const targetMiniAreaId = Math.floor(Number(miniAreaId) || 0);
        let taskId = this.getCurrentLineTaskId();
        if (targetMiniAreaId <= 0 || targetMiniAreaId === 99 || taskId <= 0 || this.isLineTaskFinished()) {
            return null;
        }

        const tasksById = new Map<number, TBLineTask>();
        for (const task of ServiceLocator.get<IJsonService>(ServiceName.Json).getAllLineTaskDatas()) {
            tasksById.set(task.id, task);
        }
        const visitedTaskIds = new Set<number>();
        let taskCount = 0;
        const currentTaskId = this.getCurrentLineTaskId();
        const currentTaskCompleted = this.curLineTask.status === this.taskStateComplete;
        while (taskId > 0 && !visitedTaskIds.has(taskId)) {
            visitedTaskIds.add(taskId);
            const task = tasksById.get(taskId);
            if (!task) {
                return null;
            }

            if (Number(task.miniarea) === targetMiniAreaId) {
                return taskCount + (taskId === currentTaskId && currentTaskCompleted ? 0 : 1);
            }
            if (taskId !== currentTaskId || !currentTaskCompleted) taskCount++;
            taskId = Number(task.next) || 0;
        }

        return null;
    }

    public waitForMainTaskInfo(): Promise<boolean> {
        if (this.mainTaskInfoLoaded) {
            return Promise.resolve(this.mainTaskInfoSucceeded);
        }

        return new Promise(resolve => {
            this.mainTaskInfoWaiters.push(resolve);
        });
    }

    public setLoginTaskInfo(raw: unknown): boolean {
        this.mainTaskInfoRequestId++;
        this.loginTaskSnapshotPending = false;
        if (!Array.isArray(raw)) {
            this.mainTaskInfoLoaded = false;
            this.mainTaskInfoSucceeded = false;
            return false;
        }

        const tasks = raw.map(task => this.normalizeLinkTaskData(task)).filter((task): task is LinkTaskData => !!task);
        this.applyMainTaskInfo(tasks);
        this.loginTaskSnapshotPending = true;
        this.resolveMainTaskInfoWaiters(true);
        return true;
    }

    public hasLoginTaskSnapshot(): boolean {
        return this.loginTaskSnapshotPending;
    }

    public consumeLoginTaskSnapshot(): boolean {
        const hasSnapshot = this.loginTaskSnapshotPending;
        this.loginTaskSnapshotPending = false;
        return hasSnapshot;
    }

    public hasPendingNewPlayerGiftRewards(): boolean {
        return this.pendingNewPlayerGiftRewards.length > 0;
    }

    public takePendingNewPlayerGiftRewards(): Item[] {
        const rewards = this.pendingNewPlayerGiftRewards;
        this.pendingNewPlayerGiftRewards = [];
        return rewards;
    }

    public restorePendingNewPlayerGiftRewards(rewards: ReadonlyArray<Item>): void {
        const restoredRewards = rewards
            .filter(reward => reward && reward.id > 0 && reward.num > 0)
            .map(reward => ({ id: reward.id, num: reward.num }));
        if (restoredRewards.length === 0) {
            return;
        }

        this.pendingNewPlayerGiftRewards = restoredRewards.concat(this.pendingNewPlayerGiftRewards);
    }

    public getMainTaskRedPointCount(): number {
        if (!this.curLineTask || this.curLineTask.task_id <= 0) {
            return 0;
        }

        if (this.isLineTaskFinished()) {
            return 0;
        }

        if (this.curLineTask.status === this.taskStateComplete) {
            return 1;
        }

        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
            this.curLineTask.task_id,
        ) as TBLineTask | null;
        if (!task) {
            return 0;
        }

        const curGold = PlayerManager.getInstance().getItemNum(Items.Coin);
        const needGold = this.getLineTaskNeedGold(task);
        return curGold >= needGold ? 1 : 0;
    }

    public hasMainTaskRedPoint(): boolean {
        return this.getMainTaskRedPointCount() > 0;
    }

    public clear(): void {
        this.pendingNewPlayerGiftRewards = [];
        super.clear();
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).unregisterProvider(RedPointName.MainTask);
    }

    public isShowLineTask(): { visible: boolean; isHint: boolean } {
        if (!this.curLineTask || this.curLineTask.task_id <= 0) {
            return { visible: false, isHint: false };
        }

        if (this.isLineTaskFinished()) {
            return { visible: false, isHint: false };
        }

        if (this.curLineTask.status === this.taskStateComplete) {
            return { visible: true, isHint: true };
        }

        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
            this.curLineTask.task_id,
        ) as TBLineTask | null;
        if (!task) {
            return { visible: false, isHint: false };
        }

        const curGold = PlayerManager.getInstance().getItemNum(Items.Coin);
        const needGold = this.getLineTaskNeedGold(task);

        return { visible: curGold >= needGold, isHint: curGold >= needGold };
    }

    public getLineTaskNeedGold(task: TBLineTask): number {
        switch (task.cate) {
            case MainTaskType.BuyBuild:
                return this.getBuyBuildNeedGold(task);
            case MainTaskType.UpgradeBuild:
                return this.getUpgradeBuildNeedGold(task);
            case MainTaskType.BuyArea:
                return this.getBuyAreaNeedGold(task.value);
            case MainTaskType.HaveBuild:
                return this.getHaveBuildNeedGold(task);
            default:
                return 0;
        }
    }

    public getCurrentLineTaskGold(): number {
        return PlayerManager.getInstance().getItemNum(Items.Coin);
    }

    private getBuyBuildNeedGold(task: TBLineTask): number {
        return this.getMinBuildBuyGold(task.Building || []);
    }

    private getUpgradeBuildNeedGold(task: TBLineTask): number {
        const buildIds = (task.Building || []).filter(id => id > 0);
        if (buildIds.length <= 0 || task.value <= 0) {
            return Number.MAX_SAFE_INTEGER;
        }

        const mapModel = this.getMapModel();
        const positions = this.parseTaskPositions(task.pos);
        const builds = mapModel ? mapModel.builds.filter(build => buildIds.indexOf(build.id) >= 0) : [];
        const targetBuilds =
            positions.length > 0
                ? builds.filter(build => positions.some(pos => pos.x === build.x && pos.y === build.y))
                : builds;
        const candidates = targetBuilds.length > 0 ? targetBuilds : builds;
        const requiredCount = 1;
        const qualifiedCount = candidates.filter(build => build.level >= task.value).length;
        if (qualifiedCount >= requiredCount) {
            return 0;
        }

        let minGold = Number.MAX_SAFE_INTEGER;
        for (const build of candidates) {
            if (build.level >= task.value) {
                continue;
            }

            const currentLevel = Math.max(build.level, 1);
            const levelConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(
                build.id,
                currentLevel + 1,
            );
            if (!levelConfig) {
                continue;
            }

            minGold = Math.min(minGold, this.getUpgradeCoinCost(levelConfig.coin));
        }

        if (minGold !== Number.MAX_SAFE_INTEGER) {
            return minGold;
        }

        // 地图建筑数据尚未回填时，线性任务默认从 1 级建筑开始计算下一次升级消耗。
        const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildIds[0]);
        const levelConfig = build
            ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(build.id, 2)
            : null;
        if (levelConfig) {
            return this.getUpgradeCoinCost(levelConfig.coin);
        }

        return minGold;
    }

    private parseTaskPositions(posText: string): Array<{ x: number; y: number }> {
        if (!posText) {
            return [];
        }

        const positions: Array<{ x: number; y: number }> = [];
        for (const item of posText.split(';')) {
            const parts = item.split(',');
            if (parts.length < 2) {
                continue;
            }

            const x = Number(parts[0]);
            const y = Number(parts[1]);
            if (!Number.isFinite(x) || !Number.isFinite(y)) {
                continue;
            }

            positions.push({ x, y });
        }

        return positions;
    }

    private getBuyAreaNeedGold(areaID: number): number {
        if (areaID <= 0) {
            return Number.MAX_SAFE_INTEGER;
        }

        const mapModel = this.getMapModel();
        if (mapModel && mapModel.area >= areaID) {
            return 0;
        }

        const area = ServiceLocator.get<IJsonService>(ServiceName.Json).getAreaById(areaID);
        return area ? this.getCoinCost(area.coin) : Number.MAX_SAFE_INTEGER;
    }

    private getHaveBuildNeedGold(task: TBLineTask): number {
        const buildIds = (task.Building || []).filter(id => id > 0);
        const requiredCount = 1;
        const targetLevel = task.value || 1;
        const mapModel = this.getMapModel();
        if (!mapModel || buildIds.length <= 0) {
            return Number.MAX_SAFE_INTEGER;
        }

        let qualified = 0;
        const candidateCosts: number[] = [];

        for (const build of mapModel.builds) {
            if (buildIds.indexOf(build.id) < 0) {
                continue;
            }

            if (build.level >= targetLevel) {
                qualified++;
                continue;
            }

            const upgradeGold = this.getBuildUpgradeTotalGold(build.id, build.level, targetLevel);
            if (upgradeGold !== Number.MAX_SAFE_INTEGER) {
                candidateCosts.push(upgradeGold);
            }
        }

        const remaining = Math.max(requiredCount - qualified, 0);
        if (remaining <= 0) {
            return 0;
        }

        const newBuildGold = this.getMinNewBuildToLevelGold(buildIds, targetLevel);
        for (let i = candidateCosts.length; i < remaining; i++) {
            if (newBuildGold !== Number.MAX_SAFE_INTEGER) {
                candidateCosts.push(newBuildGold);
            }
        }

        if (candidateCosts.length < remaining) {
            return Number.MAX_SAFE_INTEGER;
        }

        candidateCosts.sort((a, b) => a - b);
        return candidateCosts.slice(0, remaining).reduce((total, cost) => total + cost, 0);
    }

    private getMinBuildBuyGold(buildIds: number[]): number {
        let minGold = Number.MAX_SAFE_INTEGER;
        for (const buildId of buildIds) {
            const build = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(buildId);
            if (!build) {
                continue;
            }

            minGold = Math.min(minGold, this.getCoinCost(build.coin));
        }

        return minGold;
    }

    private getMinNewBuildToLevelGold(buildIds: number[], targetLevel: number): number {
        let minGold = Number.MAX_SAFE_INTEGER;
        for (const buildId of buildIds) {
            const buyGold = this.getMinBuildBuyGold([buildId]);
            const upgradeGold = this.getBuildUpgradeTotalGold(buildId, 1, targetLevel);
            if (buyGold === Number.MAX_SAFE_INTEGER || upgradeGold === Number.MAX_SAFE_INTEGER) {
                continue;
            }

            minGold = Math.min(minGold, buyGold + upgradeGold);
        }

        return minGold;
    }

    private getBuildUpgradeTotalGold(buildId: number, fromLevel: number, targetLevel: number): number {
        if (targetLevel <= fromLevel) {
            return 0;
        }

        let total = 0;
        for (let level = fromLevel + 1; level <= targetLevel; level++) {
            const levelConfig = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(
                buildId,
                level,
            );
            if (!levelConfig) {
                return Number.MAX_SAFE_INTEGER;
            }

            total += this.getCoinCost(levelConfig.coin);
        }

        return total;
    }

    private getCoinCost(items: { id: number; num: number }[]): number {
        if (!items || items.length <= 0) {
            return 0;
        }

        const coin = items.find(item => item.id === Items.Coin);
        return coin ? coin.num : 0;
    }

    private getUpgradeCoinCost(items: { id: number; num: number }[]): number {
        return this.getCoinCost(items);
    }

    private getMapModel(): MainTaskMapState | null {
        return this.getMapState();
    }
    /**
     * 网络请求
     */
    netMainTaskInfo() {
        const requestId = ++this.mainTaskInfoRequestId;
        this.mainTaskInfoLoaded = false;
        HttpManager.Instance.request<LinkTaskData[], EmptyRequest>(
            {
                msgId: NetRequestCode.MainTaskInfo,
                param: {},
            },
            this._onMainTaskInfoSuccess.bind(this, requestId),
            this._onMainTaskInfoFailed.bind(this, requestId),
        );
    }

    private async _onMainTaskInfoSuccess(requestId: number, res: LinkTaskData[]): Promise<void> {
        if (requestId !== this.mainTaskInfoRequestId) {
            return;
        }
        this.applyMainTaskInfo(Array.isArray(res) ? res : []);
        this.resolveMainTaskInfoWaiters(true);
    }

    private _onMainTaskInfoFailed(requestId: number, err: ErrorResponse): void {
        if (requestId !== this.mainTaskInfoRequestId) {
            return;
        }
        this.resolveMainTaskInfoWaiters(false);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    private resolveMainTaskInfoWaiters(succeeded: boolean): void {
        this.mainTaskInfoLoaded = true;
        this.mainTaskInfoSucceeded = succeeded;
        const waiters = this.mainTaskInfoWaiters;
        this.mainTaskInfoWaiters = [];
        waiters.forEach(resolve => resolve(succeeded));
    }

    private applyMainTaskInfo(tasks: LinkTaskData[]): void {
        const currentTask = tasks[0] || new LinkTaskData();
        this.updateCurLineTask(currentTask);
        this.tryEmitTaskCompleted();
        this.emitUI(UIEventName.MainTaskInfo_Updated);
        this.emitUI(UIEventName.UIMainTaskUICtrl_refreshUI);
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(RedPointName.MainTask);
    }
    //
    netMainTaskReward(onSuccess?: () => void, onError?: (err: ErrorResponse) => void): boolean {
        if (this.mainTaskRewardClaiming || this.curLineTask.status !== this.taskStateComplete) {
            return false;
        }
        this.mainTaskRewardClaiming = true;
        HttpManager.Instance.request<LinkTaskRes, { id: number; fps: number }>(
            {
                msgId: NetRequestCode.MainTaskReward,
                param: { 'id': this.curLineTask.task_id, 'fps': FPSRuntime.getRewardFps('LineReward') },
            },
            res => {
                this.mainTaskRewardClaiming = false;
                this._onMainTaskRewardSuccess(res);
                onSuccess?.();
            },
            err => {
                this.mainTaskRewardClaiming = false;
                this._onMainTaskRewardFailed(err);
                onError?.(err);
            },
        );
        return true;
    }

    private _onMainTaskRewardSuccess(res: LinkTaskRes): void {
        const completedTaskId = this.curLineTask.task_id;
        const miniAreaId = Number(res['mini_area_id']) || 0;
        if (miniAreaId > 0) {
            this.getMapModel()?.queueMiniAreaReveal(miniAreaId);
        }
        const rewardTask = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
            this.curLineTask.task_id,
        ) as TBLineTask | null;
        this.pendingNewPlayerGiftRewards = this.normalizeRewardItems(res['new_reward']);
        this.mainTaskInfoRequestId++;
        const taskData = Array.isArray(res['task']) ? res['task'][0] : undefined;
        this.updateCurLineTask(this.normalizeLinkTaskData(taskData) || new LinkTaskData());
        this.notifiedCompleteTaskId = this.curLineTask.status === this.taskStateComplete ? this.curLineTask.task_id : 0;
        this.resolveMainTaskInfoWaiters(true);

        if (res['level']) {
            PlayerManager.getInstance().setLevel(res['level']);
        }

        this.emitUI(UIEventName.UIMain_refreshUI);
        ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).invalidate(RedPointName.MainTask);
        this.emitUI(UIEventName.UIMainTaskUICtrl_rewardSuccess, {
            cate: rewardTask ? rewardTask.cate : MainTaskType.None,
        });
        if (Array.isArray(res['level_reward'])) {
            const levelReward = res['level_reward'].map(reward => ({
                'id': Number(reward['id']) || 0,
                'num': Number(reward['num']) || 0,
            }));
            this.emitUI(UIControllerName.UIController_UILevel, levelReward);
        }
        this.emitUI(UIEventName.MainTaskInfo_Updated);
        this.emitUI(UIEventName.UISevenReward_TaskCompleted, { taskId: completedTaskId });
    }

    private _onMainTaskRewardFailed(err: ErrorResponse): void {
        this.emitUI(UIEventName.UIMainTaskUICtrl_rewardFailed);
        console.error('_onMainTaskRewardFailed', err);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: err['msg'], error: err });
    }

    private updateCurLineTask(data?: LinkTaskData): void {
        if (!data) return;
        this.curLineTask.count = data['count'];
        this.curLineTask.status = data['status'];
        this.curLineTask.task_id = data['task_id'];
        this.lineTaskCompletionCache.clear();
        this.checkLineTask();
    }

    private normalizeLinkTaskData(raw: unknown): LinkTaskData | undefined {
        if (!raw || typeof raw !== 'object') {
            return undefined;
        }

        const source = raw as Record<string, unknown>;
        return {
            'count': Number(source['count'] ?? 0) || 0,
            'status': Number(source['status'] ?? 0) || 0,
            'task_id': Number(source['task_id'] ?? 0) || 0,
        };
    }

    private normalizeRewardItems(raw: unknown): Item[] {
        if (!Array.isArray(raw)) {
            return [];
        }

        const rewards: Item[] = [];
        for (const rawItem of raw) {
            if (!rawItem || typeof rawItem !== 'object') {
                continue;
            }

            const source = rawItem as Record<string, unknown>;
            const id = Number(source['id']) || 0;
            const num = Number(source['num']) || 0;
            if (id <= 0 || num <= 0) {
                continue;
            }
            rewards.push({ id, num });
        }
        return rewards;
    }

    private tryEmitTaskCompleted(): void {
        if (this.curLineTask.status !== this.taskStateComplete) {
            return;
        }

        if (this.notifiedCompleteTaskId === this.curLineTask.task_id) {
            return;
        }

        this.notifiedCompleteTaskId = this.curLineTask.task_id;
        this.emitUI(UIEventName.UIMainTask_Completed, this.curLineTask);
    }
}
