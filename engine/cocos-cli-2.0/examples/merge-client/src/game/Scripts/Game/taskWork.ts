import HttpManager from '../../FrameWork/manager/HttpManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { util } from '../../FrameWork/Utils/util';
import { Items, LevelLock, ModelName, NetRequestCode, SoundID, Tasks, TaskUnlockOpenDateKey } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import { UIName } from '../Config/UIName';
import type TaskDataModel from '../DataModel/TaskDataModel';
import DataManager from '../Manager/DataManager';
import NetConfig from '../Config/NetConfig';
import type { ErrorResponse, task, taskResponse } from '../Config/types';
import UIUtil from '../UI/Util/UIUtil';
import OrderWork from './orderWork';

type TaskRuntimeConfig = {
    cate: number;
    point: number;
    need: number;
    rewardDaily: number;
};

type TaskInfoRequestState = {
    promise: Promise<boolean>;
    finish: (ready: boolean) => void;
};

export default abstract class TaskWork extends OrderWork {
    private static readonly TaskPointLocalStorageKey = 'taskPoint';
    protected taskDataModel = DataManager.getInstance().getModel(ModelName.TaskData) as TaskDataModel;
    /** 按任务 cate 缓存未完成任务 id，结构为 taskIdsByCate[cate] = task_id[]。 */
    protected taskIdsByCate: number[][] = [];
    /** 当前支持的每日任务类型，和 Constant.Tasks 保持一致。 */
    private readonly taskCateList = [
        Tasks.task1,
        Tasks.task2,
        Tasks.task3,
        Tasks.task4,
        Tasks.task5,
        Tasks.task6,
        Tasks.task7,
        Tasks.task8,
        Tasks.task9,
        Tasks.task10,
        Tasks.task11,
    ];
    /** 已完成待领奖的任务 id 列表，包含服务端已完成和本地进度刚达成的任务。 */
    private rewardTaskList: number[] = [];
    private hasPendingTaskInfoForConf = false;
    private taskUnlockKey = '';
    private taskInfoRequest?: TaskInfoRequestState;

    protected onDestroy(): void {
        this.taskInfoRequest?.finish(false);
        super.onDestroy();
    }

    onLoad(): void {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGame_updataTask, this._updataTask, this);
        this.addUIEventListener(UIEventName.UIGame_taskRewardSuccess, this.taskRewardSuccess, this);
        this.addUIEventListener(UIEventName.UIGame_taskTime, this._taskTime, this);
        this.addUIEventListener(UIEventName.UIGame_setLineTask, this.setLineTask, this);
        this.addUIEventListener(UIEventName.UIActivity_getTbConfSuccess, this.onTaskConfReady, this);
        this.onTaskConfReady();
    }
    //长线任务
    setLineTask(data: { visible: boolean; isHint: boolean }) {
        const { visible, isHint } = data;
        this.getChildByUrl('orderScroll/view/content/leftGroup/LineTask').active = visible;
        this.refreshOrderContentLeftGroupActive();
        const lineTaskIcon = this.getChildByUrl('orderScroll/view/content/leftGroup/LineTask/icon');
        if (visible) {
            UIUtil.playRedJumpAnimation(lineTaskIcon, 1);
        } else {
            UIUtil.stopRedJumpAnimation(lineTaskIcon);
        }

        const lineTaskTip = this.getChildByUrl('orderScroll/view/content/leftGroup/LineTask/common_tip');
        lineTaskTip.active = isHint;
        if (visible && isHint) {
            UIUtil.playRedJumpAnimation(lineTaskTip, 1);
        } else {
            UIUtil.stopRedJumpAnimation(lineTaskTip);
        }
    }

    //每日任务
    public hasTaskDetailData(): boolean {
        const endTime = Number(this.gameModel.taskPoint?.['season']);
        if (!Number.isFinite(endTime) || endTime <= this.gameModel.playerManager.getCurrentServerTime()) {
            return false;
        }
        const day = this.gameModel.getTaskRewardDay();
        const config = NetConfig.getInstance().getConfig()?.['task'] || [];
        return (this.gameModel.taskInfo || []).some(taskData =>
            config.some(item => item['id'] === taskData['task_id'] && item['reward_daily'] === day),
        );
    }

    public async prepareTaskDetail(): Promise<boolean> {
        if (!this.hasTaskDetailData()) {
            await this.setTask();
        }
        return cc.isValid(this.node, true) && this.hasTaskDetailData();
    }

    setTask(): Promise<boolean> {
        if (this.taskInfoRequest) {
            return this.taskInfoRequest.promise;
        }
        const levelData = this.gameModel.TbLevel.get(this.gameModel.playerManager.level);
        if (!levelData?.lock?.includes(LevelLock.task)) {
            this.setTaskActive(false);
            return Promise.resolve(false);
        }

        let resolveRequest!: (ready: boolean) => void;
        const promise = new Promise<boolean>(resolve => {
            resolveRequest = resolve;
        });
        const request: TaskInfoRequestState = {
            promise,
            finish: ready => {
                if (this.taskInfoRequest === request) this.taskInfoRequest = undefined;
                resolveRequest(ready);
            },
        };
        this.taskInfoRequest = request;
        const onFailed = (response: ErrorResponse): void => {
            if (this.taskInfoRequest !== request) return;
            try {
                if (cc.isValid(this.node, true)) this._httpFailed(response);
            } finally {
                request.finish(false);
            }
        };
        try {
            HttpManager.Instance.request<taskResponse, {}>(
                { msgId: NetRequestCode.task, param: {} },
                data => {
                    if (this.taskInfoRequest !== request) return;
                    if (!cc.isValid(this.node, true)) {
                        request.finish(false);
                        return;
                    }
                    try {
                        const season = Number(data?.['task_point']?.['season']);
                        if (
                            !Array.isArray(data?.['task']) ||
                            data['task'].length === 0 ||
                            !Number.isFinite(season) ||
                            season <= this.gameModel.playerManager.getCurrentServerTime()
                        ) {
                            onFailed({ 'msgId': NetRequestCode.task, 'msg': '每日任务数据不完整，请重试' });
                            return;
                        }
                        this._onTaskSuccess(data);
                        request.finish(true);
                    } catch (error: unknown) {
                        onFailed({
                            'msgId': NetRequestCode.task,
                            'msg': error instanceof Error ? error.message : '每日任务数据处理失败',
                        });
                    }
                },
                onFailed,
            );
        } catch (error: unknown) {
            onFailed({
                'msgId': NetRequestCode.task,
                'msg': error instanceof Error ? error.message : '每日任务请求失败',
            });
        }
        return promise;
    }

    _onTaskSuccess(data: taskResponse) {
        this.gameModel.setTaskLevel(data['task_level']);
        this.gameModel.setTaskInfo(data['task']);
        this.gameModel.setTaskPoint(data['task_point']);
        this.updateTaskUnlockKey();
        if (this.gameModel.shouldShowWeekFailTip()) {
            this.emitUI(UIControllerName.UIWeekFailTip, { season: Number(this.gameModel.taskPoint['season']) });
        }
        if (data['task_point']) {
            this.emitUI(UIEventName.UIGame_taskDataReady);
        }
        if (this.shouldWaitTaskConf(data['task'])) {
            this.hasPendingTaskInfoForConf = true;
            this.emitUI(UIEventName.UIActivity_getTbConf);
            return;
        }

        this.rebuildTaskState();
    }

    private shouldWaitTaskConf(taskList: task[]) {
        if (!taskList || taskList.length <= 0) {
            return false;
        }
        if (this.isTaskConfReady()) {
            return false;
        }
        return NetConfig.getInstance().taskData.length <= 0;
    }

    private isTaskConfReady() {
        const activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as {
            isTbConfReady?: () => boolean;
        };
        return !!activityModel?.isTbConfReady?.();
    }

    private onTaskConfReady() {
        if (!this.hasPendingTaskInfoForConf) {
            return;
        }

        this.hasPendingTaskInfoForConf = false;
        this.rebuildTaskState();
        this.emitUI(UIEventName.UIGame_taskDataReady);
    }

    private rebuildTaskState() {
        this.resetTaskIdsByCate();
        (this.gameModel.taskInfo || []).forEach((v: task) => {
            // cate 来自登录回包配置，任务进度来自接口返回的 taskInfo。
            const httpData = this.getTaskConfig(v['task_id']);
            if (!httpData) {
                return;
            }
            const cate = httpData.cate;
            // 未完成任务按 cate 分组，后续本地进度变化时只遍历对应类型。
            if (this.taskIdsByCate[cate] && v['status'] === 0) {
                this.taskIdsByCate[cate].push(v['task_id']);
            }
            // 已完成未领取的任务进入领奖列表。
            if (v['status'] === 1) {
                this.addRewardTask(v['task_id']);
            }
        });
        this.TaskNum();
        this.stTaskTime();
    }
    // 设置空投时间回调
    stTaskTime() {
        const taskTime = this.gameModel.taskPoint?.['season'];
        const currTime = this.gameModel.playerManager.getCurrentServerTime();
        if (taskTime && taskTime > currTime) {
            this.gameModel.playerManager.setIdTimestamp(
                [{ timestamp: taskTime, id: this.gameModel.playerManager.getItemTimerId(Items.Task) }],
                UIEventName.UIGame_taskTime,
            );
            const nowTime = taskTime - currTime;
            this.getChildByUrl('orderScroll/view/content/Task/time').getComponent(cc.Label).string = util.formatTimeZ(
                nowTime,
                false,
            );
        } else {
            localStorage.removeItem(TaskWork.TaskPointLocalStorageKey);
        }
    }

    //任务倒计时回调
    _taskTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const taskTimerId = this.gameModel.playerManager.getItemTimerId(Items.Task);
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        timestampIds.forEach((element: string) => {
            if (element === taskTimerId) {
                const time = Math.ceil(data.remaining);
                this.getChildByUrl('orderScroll/view/content/Task/time').getComponent(cc.Label).string =
                    util.formatTimeZ(time, false);
                if (time === 0) {
                    localStorage.removeItem(TaskWork.TaskPointLocalStorageKey);
                    this.gameModel.playerManager.clearIdTimestamp([taskTimerId]);

                    this.setTask();
                } else {
                    this.refreshTaskDayUnlock();
                }
            }
        });
    }
    protected getTaskIdsByCate(cate: number): number[] {
        return this.taskIdsByCate[cate] || [];
    }
    private _updataTask(data: { cate: number; num: number }) {
        this.updateTaskInfoCountByCate(data['cate'], data['num']);
    }

    protected taskRewardSuccess(data: { task_id: number }) {
        const taskId = data['task_id'];
        const taskInfo = this.gameModel.taskInfo.find((v: task) => v['task_id'] === taskId);
        const httpData = this.getTaskConfig(taskId);
        if (!taskInfo || !httpData || taskInfo['status'] === 2) {
            return;
        }

        taskInfo['status'] = 2;
        if (this.gameModel.taskPoint) {
            this.gameModel.taskPoint['point'] += httpData.point;
        }
        this.removeRewardTask(taskId);
        this.TaskNum();
    }

    updateTaskInfoCountByCate(cate: number, num: number) {
        // 遍历副本，避免达标后移除 taskIdsByCate 中元素影响本轮循环。
        const taskIds = this.getTaskIdsByCate(cate).slice();
        let hasTaskRewardReady = false;
        taskIds.forEach((taskId: number) => {
            const taskInfo = this.gameModel.taskInfo.find((v: task) => v['task_id'] === taskId);
            const httpData = this.getTaskConfig(taskId);
            if (
                !taskInfo ||
                taskInfo['status'] !== 0 ||
                !httpData ||
                !Number.isFinite(httpData.need) ||
                httpData.need <= 0
            ) {
                return;
            }

            taskInfo['count'] = taskInfo['count'] + num;
            if (taskInfo['count'] >= httpData.need) {
                // 达标后把进度钳到实际 need，移出未完成分组，并加入待领奖列表。
                taskInfo['count'] = httpData.need;
                taskInfo['status'] = 1;
                this.removeTaskIdByCate(cate, taskId);
                if (this.isRewardTaskInAvailableDay(taskId) && !this.rewardTaskList.includes(taskId)) {
                    hasTaskRewardReady = true;
                }
                this.addRewardTask(taskId);
            }
            this.TaskNum();
        });
        if (hasTaskRewardReady) {
            SoundManager.Instance.PlaySound(SoundID.taskPer);
        }
    }

    private removeTaskIdByCate(cate: number, taskId: number) {
        if (!this.taskIdsByCate[cate]) {
            return;
        }

        this.taskIdsByCate[cate] = this.taskIdsByCate[cate].filter((v: number) => v !== taskId);
    }

    private addRewardTask(taskId: number) {
        if (!this.isRewardTaskInAvailableDay(taskId)) {
            return;
        }
        if (this.rewardTaskList.includes(taskId)) {
            return;
        }
        this.rewardTaskList.push(taskId);
    }

    private removeRewardTask(taskId: number) {
        this.rewardTaskList = this.rewardTaskList.filter((v: number) => v !== taskId);
    }

    private resetTaskIdsByCate() {
        this.rewardTaskList = [];
        this.taskIdsByCate = [];
        this.taskCateList.forEach((cate: number) => {
            this.taskIdsByCate[cate] = [];
        });
    }

    private getCurrentTaskRewardDay() {
        return this.gameModel.getTaskRewardDay();
    }

    private refreshTaskDayUnlock() {
        if (!this.updateTaskUnlockKey()) {
            return;
        }
        this.TaskNum();
        // 复用 season 倒计时每秒检查，后台返回时按当前时间一次补齐；仅本地解锁。
        this.emitUI(UIEventName.UIGame_taskDataReady);
    }

    private updateTaskUnlockKey(): boolean {
        const unlockKey = this.gameModel.getTaskUnlockKey();
        if (this.taskUnlockKey === unlockKey) {
            return false;
        }
        // 跨天时任务页可见才直接解锁；未打开则保留当天首次打开的解锁动画。
        const taskDetailNode = UIManager.Instance?.GetUIView(UIName.UITaskDetail);
        if (
            this.taskUnlockKey &&
            taskDetailNode &&
            cc.isValid(taskDetailNode, true) &&
            taskDetailNode.activeInHierarchy
        ) {
            localStorage.setItem(TaskUnlockOpenDateKey, unlockKey);
        }
        this.taskUnlockKey = unlockKey;
        return true;
    }

    private isRewardTaskInAvailableDay(taskId: number) {
        const httpData = this.getTaskConfig(taskId);
        const taskDay = Number(httpData?.rewardDaily || 0);
        return taskDay > 0 && taskDay <= this.getCurrentTaskRewardDay();
    }

    private refreshRewardTaskListByCurrentDay() {
        this.rewardTaskList = (this.gameModel.taskInfo || [])
            .filter((v: task) => v['status'] === 1 && this.isRewardTaskInAvailableDay(v['task_id']))
            .map((v: task) => v['task_id']);
    }

    TaskNum() {
        this.refreshRewardTaskListByCurrentDay();
        const num = this.rewardTaskList.length;
        this.setTaskNumBg(num);
    }

    private setTaskNumBg(num: number) {
        const numBg = this.getChildByUrl('orderScroll/view/content/Task/NumBg');
        const numLabel = this.getChildByUrl('orderScroll/view/content/Task/NumBg/num');
        if (numLabel) {
            numLabel.getComponent(cc.Label).string = num.toString();
        }
        if (!numBg) {
            return;
        }

        const taskNode = this.getChildByUrl('orderScroll/view/content/Task');
        const showNumBg = this.getOrderContentEntryActive(taskNode) && num > 0;
        numBg.active = showNumBg;
        if (!showNumBg) {
            UIUtil.stopRedJumpAnimation(numBg);
        }
    }

    private refreshTaskNumBgVisible() {
        const numLabel = this.getChildByUrl('orderScroll/view/content/Task/NumBg/num');
        const num = Number(numLabel?.getComponent(cc.Label)?.string || 0);
        this.setTaskNumBg(num);
    }

    private getTaskConfig(taskId: number): TaskRuntimeConfig | undefined {
        const serverTask = NetConfig.getInstance()
            .getConfig()
            ?.['task']?.find(item => item['id'] === taskId);
        if (!serverTask) {
            return undefined;
        }

        let need = serverTask['need'] ?? 0;
        let matchedLevel = -1;
        const taskLevel = this.gameModel.getTaskConfigLevel();
        (serverTask['sneed_buff'] || []).forEach(buff => {
            const level = buff['id'];
            const num = buff['num'];
            if (level !== undefined && num !== undefined && taskLevel >= level && level > matchedLevel) {
                matchedLevel = level;
                need = num;
            }
        });

        return {
            cate: serverTask['cate'] ?? 0,
            point: serverTask['point'] ?? 0,
            need,
            rewardDaily: serverTask['reward_daily'] ?? 0,
        };
    }

    private setTaskActive(active: boolean) {
        const taskNode = this.getChildByUrl('orderScroll/view/content/Task');
        this.setOrderContentEntryActive(taskNode, active);

        this.refreshTaskNumBgVisible();
    }
}
