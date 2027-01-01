import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { ServiceName } from '../../Config/Constant';
import type { IJsonService } from '../../Service/JsonService';
import type { IMapService } from '../../Service/MapService';
import type { TBBuilding } from '../../Config/JsonTypes';
import MapBuild from '../MapBuild';

type NearestFootprintOffsetOptions = {
    location: cc.Vec2;
    buildX: number;
    buildY: number;
    lotx: number;
    loty: number;
};
//建筑命中检测、拖动网格偏移和移动坐标计算
export default class BuildMoveController {
    public findBuildAt(location: cc.Vec2, selectedBuild: MapBuild | null): MapBuild | null {
        if (
            selectedBuild &&
            selectedBuild.isValid &&
            selectedBuild.isMoveMode() &&
            selectedBuild.containsWorldPoint(location)
        ) {
            return selectedBuild;
        }

        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (!buildLayer) {
            return null;
        }

        const layerPosition = buildLayer.convertToNodeSpaceAR(location);
        const grid = ServiceLocator.get<IMapService>(ServiceName.Map).mapPositionToGrid(layerPosition);
        const buildData = ServiceLocator.get<IMapService>(ServiceName.Map).findBuildDataAtGrid(grid.x, grid.y);
        if (buildData) {
            const node = MapBuild.findNodeByUid(buildLayer, buildData.gitemid);
            const build = node ? node.getComponent(MapBuild) : null;
            if (build && (!build.isMoveMode() || build.containsWorldPoint(location))) {
                return build;
            }
        }

        return null;
    }

    public getDragGridOffset(build: MapBuild, location: cc.Vec2): cc.Vec2 | null {
        const data = build.getMovePreviewData();
        const layerPosition = this.getBuildLayerPosition(location);
        if (!data || !layerPosition) {
            return null;
        }

        const config = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(data.id) as TBBuilding | null;
        const lotx = Math.max(1, config && config.lotx ? config.lotx : 1);
        const loty = Math.max(1, config && config.loty ? config.loty : 1);
        const touchGrid = ServiceLocator.get<IMapService>(ServiceName.Map).mapPositionToGrid(layerPosition);
        const offsetX = touchGrid.x - data.x;
        const offsetY = touchGrid.y - data.y;
        if (offsetX >= 0 && offsetX < lotx && offsetY >= 0 && offsetY < loty) {
            return cc.v2(offsetX, offsetY);
        }

        return this.getNearestFootprintOffsetFromWorldPoint({ location, buildX: data.x, buildY: data.y, lotx, loty });
    }

    public moveBuildPreview(build: MapBuild, gridOffset: cc.Vec2, location: cc.Vec2): void {
        const layerPosition = this.getBuildLayerPosition(location);
        if (!layerPosition) {
            return;
        }

        const grid = ServiceLocator.get<IMapService>(ServiceName.Map).mapPositionToGrid(layerPosition);
        build.previewMoveTo(grid.x - gridOffset.x, grid.y - gridOffset.y);
    }

    public getBuildLayerPosition(location: cc.Vec2): cc.Vec2 | null {
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        return buildLayer ? buildLayer.convertToNodeSpaceAR(location) : null;
    }

    public getNearestFootprintOffsetFromWorldPoint(options: NearestFootprintOffsetOptions): cc.Vec2 | null {
        const { location, buildX, buildY, lotx, loty } = options;
        const buildLayer = ServiceLocator.get<IMapService>(ServiceName.Map).buildLayer;
        if (!buildLayer) {
            return null;
        }

        let bestOffset: cc.Vec2 | null = null;
        let bestDistance = Number.MAX_VALUE;
        for (let offsetY = 0; offsetY < loty; offsetY++) {
            for (let offsetX = 0; offsetX < lotx; offsetX++) {
                const worldPoint = buildLayer.convertToWorldSpaceAR(
                    ServiceLocator.get<IMapService>(ServiceName.Map).getGridPosition(
                        buildX + offsetX,
                        buildY + offsetY,
                    ),
                );
                const dx = worldPoint.x - location.x;
                const dy = worldPoint.y - location.y;
                const distance = dx * dx + dy * dy;
                if (distance < bestDistance) {
                    bestDistance = distance;
                    bestOffset = cc.v2(offsetX, offsetY);
                }
            }
        }

        return bestOffset;
    }
}
