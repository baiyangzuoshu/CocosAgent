import { ServiceName, AreaIDMax, MainTaskType, ModelName } from '../../Config/Constant';
import type MapDataModel from '../../DataModel/MapDataModel';
import type TaskDataModel from '../../DataModel/TaskDataModel';
import type { TBBuilding, TBLineTask } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import type { BuildPlacementResult, IMapService } from '../../Service/MapService';
import { BuildData } from '../../Config/types';
import MainBuildAccess from '../MainBuildAccess';

type CanBuildAtOptions = {
    mapModel: MapDataModel;
    buildId: number;
    areaID: number;
    gridX: number;
    gridY: number;
};

type MainBuildRuleFailure = {
    reason: NonNullable<BuildPlacementResult['reason']>;
    reasonDetail?: string;
};

type ApplyMainBuildRuleOptions = {
    placement: BuildPlacementResult;
    buildId: number;
};

type BuildAtGridOptions = {
    build: TBBuilding;
    gridX: number;
    gridY: number;
};

type BuildAtLocationOptions = {
    build: TBBuilding;
    location: cc.Vec2;
    dragGridOffset: cc.Vec2 | null;
};

// 判定摆放是否合法；占格冲突由 MapService 处理，本类补充主界面区域与主线任务规则。
export default class BuildPlacementController {
    public getAtGrid(options: BuildAtGridOptions): BuildPlacementResult {
        const placement = this.getFootprintAtGrid(options);
        return this.applyMainBuildRule({ placement, buildId: options.build.id });
    }

    public getFootprintAtGrid(options: BuildAtGridOptions): BuildPlacementResult {
        const { build, gridX, gridY } = options;
        const area = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(gridX, gridY);
        const buildData = new BuildData();
        buildData.id = build.id;
        buildData.x = gridX;
        buildData.y = gridY;
        buildData.area = area;
        return ServiceLocator.get<IMapService>(ServiceName.Map).checkBuildPlacement(buildData, 0);
    }

    public getAtLocation(options: BuildAtLocationOptions): BuildPlacementResult | null {
        const { build, location, dragGridOffset } = options;
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (!buildLayer) {
            return null;
        }

        const layerPosition = buildLayer.convertToNodeSpaceAR(location);
        const grid = ServiceLocator.get<IMapService>(ServiceName.Map).mapPositionToGrid(layerPosition);
        const buildX = grid.x - (dragGridOffset ? dragGridOffset.x : 0);
        const buildY = grid.y - (dragGridOffset ? dragGridOffset.y : 0);
        const area = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(buildX, buildY);
        const buildData = new BuildData();
        buildData.id = build.id;
        buildData.x = buildX;
        buildData.y = buildY;
        buildData.area = area;
        const placement = ServiceLocator.get<IMapService>(ServiceName.Map).checkBuildPlacement(buildData, 0);
        return this.applyMainBuildRule({ placement, buildId: build.id });
    }

    public applyMainBuildRule(options: ApplyMainBuildRuleOptions): BuildPlacementResult {
        const { placement, buildId } = options;
        if (buildId <= 0 || !placement.ok) {
            return placement;
        }

        const area = ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(
            placement.build.x,
            placement.build.y,
        );
        placement.build.area = area;
        const mapModel = DataManager.getInstance().getModel<MapDataModel>(ModelName.MapData);
        if (!mapModel) {
            return { ...placement, ok: false, reason: 'mapDataUnavailable' };
        }

        const failure = this.getMainBuildRuleFailure({
            mapModel,
            buildId,
            areaID: area,
            gridX: placement.build.x,
            gridY: placement.build.y,
        });
        if (failure) {
            return { ...placement, ok: false, ...failure };
        }

        return placement;
    }

    private getMainBuildRuleFailure(options: CanBuildAtOptions): MainBuildRuleFailure | null {
        const { mapModel, buildId, areaID, gridX, gridY } = options;
        const normalizedArea = Math.floor(Number(areaID));
        const buildArea =
            Number.isFinite(normalizedArea) && normalizedArea > 0
                ? normalizedArea
                : ServiceLocator.get<IMapService>(ServiceName.Map).getAreaByGrid(gridX, gridY);
        if (MainBuildAccess.isAreaFreeEditable(mapModel, buildArea)) {
            return null;
        }

        if (buildArea <= 0 || buildArea === AreaIDMax || buildArea > mapModel.area) {
            return {
                reason: 'areaNotEditable',
                reasonDetail: `areaID=${buildArea}, maxUnlockedArea=${mapModel.area}`,
            };
        }

        const taskModel = DataManager.getInstance().getModel<TaskDataModel>(ModelName.TaskData);
        if (!taskModel || !taskModel.curLineTask || taskModel.curLineTask.status !== 1) {
            const currentTask = taskModel && taskModel.curLineTask;
            const detail = !taskModel
                ? 'TaskDataModel 不存在'
                : !currentTask
                  ? '服务器未返回当前主线任务'
                  : `服务器任务 status=${currentTask.status}，要求 status=1`;
            return { reason: 'noActiveMainTask', reasonDetail: detail };
        }

        const task = ServiceLocator.get<IJsonService>(ServiceName.Json).getLineTaskDataById(
            taskModel.curLineTask.task_id,
        ) as TBLineTask | null;
        if (!task) {
            return {
                reason: 'taskConfigMissing',
                reasonDetail: `task_id=${taskModel.curLineTask.task_id}`,
            };
        }

        if (
            (task.cate !== MainTaskType.BuyBuild && task.cate !== MainTaskType.HaveBuild) ||
            (task.Building || []).indexOf(buildId) < 0
        ) {
            return {
                reason: 'taskDoesNotAllowBuild',
                reasonDetail: `task_id=${task.id}, cate=${task.cate}, buildId=${buildId}`,
            };
        }

        if (!task.pos) {
            return null;
        }

        const positionMatches = task.pos.split(';').some(item => {
            const parts = item.split(',');
            if (parts.length < 2) {
                return false;
            }

            const x = Math.round(Number(parts[0]));
            const y = Math.round(Number(parts[1]));
            return !isNaN(x) && !isNaN(y) && x === gridX && y === gridY;
        });
        return positionMatches
            ? null
            : {
                  reason: 'taskPositionMismatch',
                  reasonDetail: `task_id=${task.id}, expected=${task.pos}, actual=(${gridX},${gridY})`,
              };
    }
}
