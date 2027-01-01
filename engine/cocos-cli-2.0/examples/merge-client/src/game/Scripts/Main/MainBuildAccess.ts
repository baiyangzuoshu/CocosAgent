import { EventManager } from '../../FrameWork/manager/EventManager';
import { ServiceName, AreaIDMax, MainBuildEditType, MainTaskType, ModelName } from '../Config/Constant';
import { UIControllerName } from '../Config/UIEventName';
import type MapDataModel from '../DataModel/MapDataModel';
import type TaskDataModel from '../DataModel/TaskDataModel';
import type { TBArea, TBGlobal, TBLineTask } from '../Config/JsonTypes';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { IMapService } from '../Service/MapService';
import type { BuildData } from '../Config/types';

type CanEditBuildOperationOptions = {
    mapModel: MapDataModel;
    action: string;
    buildData: BuildData | null;
    targetArea?: number;
    targetX?: number;
    targetY?: number;
};

type TargetAreaOptions = {
    areaID: number | undefined;
    gridX?: number;
    gridY?: number;
    fallbackArea?: number;
};

type LinearTaskBuildRequestOptions = {
    buildingID: number;
    x: number;
    y: number;
    categories: number[];
    level?: number;
};

export default class MainBuildAccess {
    private constructor() {}
    private static readonly ActiveTaskState = 1;
    private static readonly BuildEditLockedTip = '请先跟随主线任务完成当前区域';
    private static readonly AreaUnlockLockedTip = '继续推进主线任务，即可解锁该区域。';

    public static hasFreeBuildEditArea(mapModel: MapDataModel): boolean {
        return mapModel.area >= MainBuildAccess.getBuildFreeArea() + 1;
    }

    public static isAreaFreeEditable(mapModel: MapDataModel, areaID: number): boolean {
        return (
            MainBuildAccess.hasFreeBuildEditArea(mapModel) &&
            areaID >= MainBuildAccess.getBuildFreeArea() &&
            areaID !== AreaIDMax &&
            areaID < mapModel.area
        );
    }

    public static canUnlockArea(mapModel: MapDataModel, targetArea: number): boolean {
        const areaID = MainBuildAccess.normalizeAreaID(targetArea);
        if (areaID <= 0 || areaID === AreaIDMax || areaID <= mapModel.area) {
            return false;
        }

        const task = MainBuildAccess.getActiveMainTaskConfig();
        if (!task) {
            return false;
        }

        return task.cate === MainTaskType.BuyArea && task.value === areaID;
    }

    public static isCurrentLinearTaskBuild(buildData: BuildData | null): boolean {
        if (!buildData) {
            return false;
        }

        const task = MainBuildAccess.getActiveMainTaskConfig();
        return (
            !!task &&
            MainBuildAccess.isTaskBuildMatch(task, buildData.id) &&
            MainBuildAccess.isTaskPositionMatch(task, buildData.x, buildData.y)
        );
    }

    public static getCurrentLinearTaskIdForBuildAction(options: LinearTaskBuildRequestOptions): number {
        const task = MainBuildAccess.getActiveMainTaskConfig();
        if (
            !task ||
            options.categories.indexOf(task.cate) < 0 ||
            !MainBuildAccess.isTaskBuildMatch(task, options.buildingID) ||
            !MainBuildAccess.isTaskPositionMatch(task, options.x, options.y)
        ) {
            return 0;
        }
        if (options.level !== undefined && options.level >= task.value) {
            return 0;
        }
        return task.id;
    }

    public static isBuildCoveredByLockedArea(mapModel: MapDataModel, buildData: BuildData | null): boolean {
        if (!buildData) {
            return false;
        }

        const areaID = MainBuildAccess.getBuildArea(buildData);
        return areaID > mapModel.area && areaID !== AreaIDMax;
    }

    public static canEditBuildOperation(options: CanEditBuildOperationOptions): boolean {
        const { mapModel, action, buildData, targetArea, targetX, targetY } = options;
        if (!buildData || MainBuildAccess.isLongOrderBuild(buildData)) {
            return false;
        }

        const sourceArea = MainBuildAccess.getBuildArea(buildData);
        if (action === MainBuildEditType.Move) {
            const moveTargetArea = MainBuildAccess.getTargetArea({
                areaID: targetArea,
                gridX: targetX,
                gridY: targetY,
                fallbackArea: sourceArea,
            });
            if (
                MainBuildAccess.isAreaFreeEditable(mapModel, sourceArea) &&
                MainBuildAccess.isAreaFreeEditable(mapModel, moveTargetArea)
            ) {
                return true;
            }

            if (
                MainBuildAccess.isCurrentLinearArea(mapModel, sourceArea) &&
                MainBuildAccess.isCurrentLinearArea(mapModel, moveTargetArea)
            ) {
                return MainBuildAccess.isMainTaskMoveAllowed(buildData, targetX, targetY);
            }

            return false;
        }

        if (MainBuildAccess.isAreaFreeEditable(mapModel, sourceArea)) {
            return true;
        }

        if (
            action === MainBuildEditType.Upgrade &&
            sourceArea > 0 &&
            sourceArea !== AreaIDMax &&
            sourceArea <= mapModel.area &&
            MainBuildAccess.isMainTaskUpgradeAllowed(buildData)
        ) {
            return true;
        }

        if (!MainBuildAccess.isCurrentLinearArea(mapModel, sourceArea)) {
            return false;
        }

        return action === MainBuildEditType.Upgrade && MainBuildAccess.isMainTaskUpgradeAllowed(buildData);
    }

    public static isLongOrderBuild(buildData: BuildData | null): boolean {
        if (!buildData) {
            return false;
        }

        const buildArea = MainBuildAccess.getBuildArea(buildData);
        return (ServiceLocator.get<IJsonService>(ServiceName.Json).getAreaData() as TBArea[]).some(
            area =>
                area.lot > 0 &&
                area.building > 0 &&
                area.building === buildData.id &&
                area.id === buildArea &&
                area.pos.length >= 2 &&
                area.pos[0] === buildData.x &&
                area.pos[1] === buildData.y,
        );
    }

    public static showBuildEditLockedTip(): void {
        EventManager.getInstance().emit(UIControllerName.UIController_uiCommonTip, {
            text: MainBuildAccess.BuildEditLockedTip,
        });
    }

    public static showAreaUnlockLockedTip(): void {
        EventManager.getInstance().emit(UIControllerName.UIController_uiCommonTip, {
            text: MainBuildAccess.AreaUnlockLockedTip,
        });
    }

    private static isCurrentLinearArea(mapModel: MapDataModel, areaID: number): boolean {
        return areaID > 0 && areaID !== AreaIDMax && areaID === mapModel.area;
    }

    private static getBuildFreeArea(): number {
        return (ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData() as TBGlobal)?.build_free ?? 1;
    }

    private static getBuildArea(buildData: BuildData): number {
        const dataArea = MainBuildAccess.normalizeAreaID(buildData.area);
        return dataArea > 0 ? dataArea : MainBuildAccess.getGridArea(buildData.x, buildData.y);
    }

    private static getTargetArea(options: TargetAreaOptions): number {
        const { areaID, gridX, gridY, fallbackArea = 0 } = options;
        const dataArea = MainBuildAccess.normalizeAreaID(areaID);
        if (dataArea > 0) {
            return dataArea;
        }

        const gridArea = MainBuildAccess.getGridArea(gridX, gridY);
        return gridArea > 0 ? gridArea : fallbackArea;
    }

    private static getGridArea(gridX?: number, gridY?: number): number {
        if (gridX === undefined || gridY === undefined) {
            return 0;
        }

        return ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(gridX, gridY);
    }

    private static normalizeAreaID(areaID: number | undefined): number {
        const id = Math.floor(Number(areaID));
        return Number.isFinite(id) ? id : 0;
    }

    private static getActiveMainTaskConfig(): TBLineTask | null {
        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        if (!taskModel || !taskModel.curLineTask || taskModel.curLineTask.status !== MainBuildAccess.ActiveTaskState) {
            return null;
        }

        return (
            (ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
                taskModel.curLineTask.task_id,
            ) as TBLineTask) || null
        );
    }

    private static isMainTaskUpgradeAllowed(buildData: BuildData): boolean {
        const task = MainBuildAccess.getActiveMainTaskConfig();
        if (!task) {
            return false;
        }

        if (task.cate !== MainTaskType.UpgradeBuild && task.cate !== MainTaskType.HaveBuild) {
            return false;
        }

        if (
            !MainBuildAccess.isTaskBuildMatch(task, buildData.id) ||
            !MainBuildAccess.isTaskPositionMatch(task, buildData.x, buildData.y)
        ) {
            return false;
        }

        const targetLevel = task.value || buildData.level + 1;
        return buildData.level < targetLevel;
    }

    private static isMainTaskMoveAllowed(_buildData: BuildData, _targetX?: number, _targetY?: number): boolean {
        return false;
    }

    private static isTaskBuildMatch(task: TBLineTask, buildId: number): boolean {
        return (task.Building || []).indexOf(buildId) >= 0;
    }

    private static isTaskPositionMatch(task: TBLineTask, gridX: number, gridY: number): boolean {
        const positions = MainBuildAccess.parseTaskPositions(task.pos);
        return positions.length <= 0 || positions.some(pos => pos.x === gridX && pos.y === gridY);
    }

    private static parseTaskPositions(posText: string): cc.Vec2[] {
        if (!posText) {
            return [];
        }

        const positions: cc.Vec2[] = [];
        for (const item of posText.split(';')) {
            const parts = item.split(',');
            if (parts.length < 2) {
                continue;
            }

            const x = Math.round(Number(parts[0]));
            const y = Math.round(Number(parts[1]));
            if (!isNaN(x) && !isNaN(y)) {
                positions.push(cc.v2(x, y));
            }
        }

        return positions;
    }
}
