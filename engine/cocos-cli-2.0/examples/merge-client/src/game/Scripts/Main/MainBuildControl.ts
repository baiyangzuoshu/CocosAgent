import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { ServiceName, BuildType, MainBuildEditType, ModelName, SoundID } from '../Config/Constant';
import type MapDataModel from '../DataModel/MapDataModel';
import type { TBBuilding } from '../Config/JsonTypes';
import DataManager from '../Manager/DataManager';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import MainBuildAccess from './MainBuildAccess';
import type MapBuild from './MapBuild';

export default class MainBuildControl extends UIComponent {
    private controlNode: cc.Node | null = null;
    private currentBuild: MapBuild | null = null;
    private readonly controlBuildingGapY = 8;
    private readonly controlButtonNames = ['delete', 'moveSure', 'info', 'up'];
    private readonly controlButtonGapX = 100;
    private controlButtonBaseY: { [name: string]: number } = {};

    onLoad(): void {
        super.onLoad();

        this.controlNode = this.getChildByUrl('control');
        if (this.controlNode) {
            this.controlNode.active = false;
        }
        this.cacheControlButtonBaseY();

        this.AddButtonListener('control/delete', this.onDeleteClick, this);
        this.AddButtonListener('control/moveSure', this.onMoveSureClick, this);
        this.AddButtonListener('control/info', this.onInfoClick, this);
        this.AddButtonListener('control/up', this.onUpClick, this);
    }

    public showForBuild(build: MapBuild): void {
        if (!this.controlNode || !build || !build.isValid) {
            this.hide();
            return;
        }

        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (mapModel && MainBuildAccess.isBuildCoveredByLockedArea(mapModel, build.getData())) {
            this.hide();
            return;
        }

        this.currentBuild = build;
        if (!this.applyButtonState(build)) {
            this.hide();
            return;
        }

        this.controlNode.active = true;
        this.syncPosition();
    }

    public hide(): void {
        this.currentBuild = null;
        if (this.controlNode) {
            this.controlNode.active = false;
        }
    }

    public isTouchOnControl(worldPoint: cc.Vec2): boolean {
        return !!(
            this.controlNode &&
            this.controlNode.activeInHierarchy &&
            this.controlNode.getBoundingBoxToWorld().contains(worldPoint)
        );
    }

    public getButtonWorldPosition(buttonName: string, gitemid?: number): cc.Vec2 | null {
        if (!this.controlNode || !this.controlNode.activeInHierarchy) {
            return null;
        }

        if (gitemid !== undefined && (!this.currentBuild || this.currentBuild.gitemid !== gitemid)) {
            return null;
        }

        const buttonNode = this.controlNode.getChildByName(buttonName);
        if (!buttonNode || !buttonNode.activeInHierarchy) {
            return null;
        }

        const rect = buttonNode.getBoundingBoxToWorld();
        return cc.v2(rect.x + rect.width * 0.5, rect.y + rect.height * 0.5);
    }

    public syncPosition(): void {
        if (!this.controlNode || !this.currentBuild || !this.currentBuild.isValid) {
            this.hide();
            return;
        }

        const worldPosition = this.currentBuild.getControlWorldPosition();
        const localPosition = this.node.convertToNodeSpaceAR(worldPosition);
        const offset = this.getControlOffset();
        this.controlNode.setPosition(cc.v2(localPosition.x + offset.x, localPosition.y + offset.y));
    }

    update(): void {
        if (this.controlNode && this.controlNode.active) {
            this.syncPosition();
        }
    }

    private applyButtonState(build: MapBuild): boolean {
        if (!this.controlNode) {
            return false;
        }

        const data = build.getData();
        const config = data
            ? (ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(data.id) as TBBuilding)
            : null;
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const isGenerator = !!config && config.type === BuildType.Generator;
        const isLongOrderBuild = MainBuildAccess.isLongOrderBuild(data);
        const isCurrentLinearTaskBuild = MainBuildAccess.isCurrentLinearTaskBuild(data);
        const canDelete =
            !!config &&
            !isLongOrderBuild &&
            !isGenerator &&
            !!mapModel &&
            MainBuildAccess.canEditBuildOperation({ mapModel, action: MainBuildEditType.Delete, buildData: data });
        const canMove =
            !!config &&
            !isLongOrderBuild &&
            !isGenerator &&
            !!mapModel &&
            MainBuildAccess.canEditBuildOperation({ mapModel, action: MainBuildEditType.Move, buildData: data });
        const hasNextLevel =
            !!data &&
            !!ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(data.id, data.level + 1);
        const canUp =
            !isCurrentLinearTaskBuild &&
            !!config &&
            !isLongOrderBuild &&
            config.type === BuildType.Upgrade &&
            hasNextLevel &&
            !!mapModel &&
            MainBuildAccess.canEditBuildOperation({ mapModel, action: MainBuildEditType.Upgrade, buildData: data });
        const canInfo = !!config && !!data && !isCurrentLinearTaskBuild;
        const deleteNode = this.controlNode.getChildByName('delete');
        const moveSureNode = this.controlNode.getChildByName('moveSure');
        const infoNode = this.controlNode.getChildByName('info');
        const upNode = this.controlNode.getChildByName('up');
        if (deleteNode) {
            deleteNode.active = canDelete;
        }
        if (moveSureNode) {
            moveSureNode.active = canMove;
        }
        if (infoNode) {
            infoNode.active = canInfo;
        }
        if (upNode) {
            upNode.active = canUp;
        }
        this.layoutVisibleButtons();

        return canDelete || canMove || canInfo || canUp;
    }

    private cacheControlButtonBaseY(): void {
        if (!this.controlNode) {
            return;
        }

        for (const name of this.controlButtonNames) {
            const node = this.controlNode.getChildByName(name);
            if (node) {
                this.controlButtonBaseY[name] = node.y;
            }
        }
    }

    private layoutVisibleButtons(): void {
        if (!this.controlNode) {
            return;
        }

        const visibleNodes: cc.Node[] = [];
        for (const name of this.controlButtonNames) {
            const node = this.controlNode.getChildByName(name);
            if (node && node.active) {
                visibleNodes.push(node);
            }
        }

        if (visibleNodes.length <= 0) {
            return;
        }

        const startX = -(visibleNodes.length - 1) * this.controlButtonGapX * 0.5;
        for (let i = 0; i < visibleNodes.length; i++) {
            const node = visibleNodes[i];
            const baseY = this.controlButtonBaseY[node.name];
            node.setPosition(cc.v2(startX + i * this.controlButtonGapX, baseY !== undefined ? baseY : node.y));
        }
    }

    private getControlOffset(): cc.Vec2 {
        if (!this.controlNode) {
            return cc.v2(0, 0);
        }

        let minX = Number.POSITIVE_INFINITY;
        let maxX = Number.NEGATIVE_INFINITY;
        let minY = Number.POSITIVE_INFINITY;
        for (const name of this.controlButtonNames) {
            const buttonNode = this.controlNode.getChildByName(name);
            if (!buttonNode || !buttonNode.active) {
                continue;
            }

            const bounds = buttonNode.getBoundingBox();
            minX = Math.min(minX, bounds.x);
            maxX = Math.max(maxX, bounds.x + bounds.width);
            minY = Math.min(minY, bounds.y);
        }

        if (!Number.isFinite(minX) || !Number.isFinite(maxX) || !Number.isFinite(minY)) {
            return cc.v2(0, 0);
        }

        const centerX = (minX + maxX) * 0.5;
        return cc.v2(-centerX, this.controlBuildingGapY - minY);
    }

    private onDeleteClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.currentBuild || !this.currentBuild.isValid) {
            this.hide();
            return;
        }

        this.currentBuild.deleteBuildEvent();
        this.hide();
    }

    private onMoveSureClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.currentBuild || !this.currentBuild.isValid) {
            this.hide();
            return;
        }

        this.currentBuild.moveSureBuildEvent();
        this.hide();
    }

    private onInfoClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.currentBuild || !this.currentBuild.isValid) {
            this.hide();
            return;
        }

        this.currentBuild.infoBuildEvent();
        this.hide();
    }

    private onUpClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.currentBuild || !this.currentBuild.isValid) {
            this.hide();
            return;
        }

        this.currentBuild.upgradeBuildEvent();
        this.hide();
    }
}
