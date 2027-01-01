import HttpManager from '../../FrameWork/manager/HttpManager';
import { ServiceName, NetRequestCode, OpenID } from '../Config/Constant';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { TBArea, TBGlobal } from '../Config/JsonTypes';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import type { IJsonService } from '../Service/JsonService';
import type { IMapService } from '../Service/MapService';
import {
    type ErrorResponse,
    type EmptyRequest,
    type BuildInfoResponse,
    type BuildTaskGotoGameEventData,
    type orderData,
    type PendingGeneratorUpgradePresentation,
    type PlayTestRequest,
    BuildData,
    type BuildModelRequest,
    type BuildRequest,
} from '../Config/types';
import { IDataModel } from '../../FrameWork/IDataModel';

type StartBuildTaskResponse = { 'menus': orderData[] | null };

export default class MapDataModel extends IDataModel {
    public builds: BuildData[] = [];
    public buildRevision = 0;
    public model = 1;
    public area = 1;
    private openedMiniAreaIds: number[] = [];
    private pendingMiniAreaRevealIds: number[] = [];
    public buildOrder = 0; //长线订单
    public buildOrderState = 0; //服务端 long_tag：0建造中 1可开始 2已完成
    private startingBuildTask?: { id: number; enterGame: boolean };
    private isGoMain = false;
    private entryBuildInfoStatus: 'not_started' | 'pending' | 'processing' | 'success' | 'failed' = 'not_started';
    private entryBuildInfoStartedAt = 0;
    private entryBuildInfoFinishedAt = 0;
    private entryBuildInfoErrorCode: number | string = '';

    public getEntryBuildInfoDiagnostics(): { status: string; elapsedMs: number; errorCode: number | string } {
        return {
            status: this.entryBuildInfoStatus,
            elapsedMs: this.entryBuildInfoStartedAt
                ? Math.max(0, (this.entryBuildInfoFinishedAt || Date.now()) - this.entryBuildInfoStartedAt)
                : 0,
            errorCode: this.entryBuildInfoErrorCode,
        };
    }
    private isLineOrderCompletionBuildInfo = false;
    private pendingMainOrderBuild: BuildData | null = null;
    private pendingGeneratorUpgradeSeries = 0;
    private pendingGeneratorUpgradePreviousLevel = 0;
    private pendingGeneratorUpgradeBuild: PendingGeneratorUpgradePresentation | null = null;
    private pendingGeneratorUpgradeGuide = false;
    private pendingGeneratorUpgradeGuideTriggerID = 0;
    private moveFailGitemid = 0;
    private upgradeRequestGitemid = 0;

    public getOpenedMiniAreaIds(): number[] {
        return this.openedMiniAreaIds.slice();
    }

    public isMiniAreaOpened(miniAreaId: number): boolean {
        const id = Math.floor(Number(miniAreaId) || 0);
        return id > 0 && id !== 99 && this.openedMiniAreaIds.includes(id);
    }

    public queueMiniAreaReveal(miniAreaId: number): boolean {
        const id = Math.floor(Number(miniAreaId) || 0);
        if (id <= 0 || id === 99 || this.openedMiniAreaIds.includes(id) || this.pendingMiniAreaRevealIds.includes(id)) {
            return false;
        }

        this.pendingMiniAreaRevealIds.push(id);
        return true;
    }

    public getPendingMiniAreaRevealIds(): number[] {
        return this.pendingMiniAreaRevealIds.slice();
    }

    public completeMiniAreaReveal(miniAreaId: number): void {
        const id = Math.floor(Number(miniAreaId) || 0);
        if (id <= 0 || id === 99) {
            return;
        }

        this.pendingMiniAreaRevealIds = this.pendingMiniAreaRevealIds.filter(pendingId => pendingId !== id);
        if (!this.openedMiniAreaIds.includes(id)) {
            this.openedMiniAreaIds.push(id);
        }
    }

    private setOpenedMiniAreaIds(raw: unknown): void {
        if (!Array.isArray(raw)) {
            return;
        }

        this.openedMiniAreaIds = raw
            .map(value => Math.floor(Number(value) || 0))
            .filter((id, index, ids) => id > 0 && id !== 99 && ids.indexOf(id) === index);
        this.pendingMiniAreaRevealIds = this.pendingMiniAreaRevealIds.filter(
            id => !this.openedMiniAreaIds.includes(id),
        );
    }

    public getBuildDataByUid(uid: number) {
        for (const d of this.builds) {
            if (uid === d.gitemid) {
                return d;
            }
        }

        return null;
    }

    public consumePendingMainOrderBuild(): BuildData | null {
        if (!this.pendingMainOrderBuild) {
            return null;
        }

        const buildData = ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(this.pendingMainOrderBuild);
        this.pendingMainOrderBuild = null;
        return buildData;
    }

    public setPendingGeneratorUpgradeSeries(series: number, previousLevel = 0): void {
        const value = Number(series) || 0;
        if (value > 0) {
            this.pendingGeneratorUpgradeSeries = value;
            this.pendingGeneratorUpgradePreviousLevel = previousLevel;
        }
    }

    public consumePendingGeneratorUpgradeGuide(): boolean {
        const pending = this.pendingGeneratorUpgradeGuide;
        this.pendingGeneratorUpgradeGuide = false;
        return pending;
    }

    public consumePendingGeneratorUpgradeGuideTriggerID(): number {
        const guideTriggerID = this.pendingGeneratorUpgradeGuideTriggerID;
        this.pendingGeneratorUpgradeGuideTriggerID = 0;
        return guideTriggerID;
    }

    public getPendingGeneratorUpgradeTarget(): Readonly<BuildData> | undefined {
        return this.pendingGeneratorUpgradeBuild?.buildData;
    }

    public consumePendingGeneratorUpgradeBuild(): PendingGeneratorUpgradePresentation | null {
        if (!this.pendingGeneratorUpgradeBuild) {
            return null;
        }

        const presentation: PendingGeneratorUpgradePresentation = {
            buildData: ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(
                this.pendingGeneratorUpgradeBuild.buildData,
            ),
            previousLevel: this.pendingGeneratorUpgradeBuild.previousLevel,
        };
        this.pendingGeneratorUpgradeBuild = null;
        return presentation;
    }

    /************************网络请求*************************************/
    public netReportCityResidentTap(): void {
        HttpManager.Instance.request<unknown, EmptyRequest>(
            { msgId: NetRequestCode.CityResidentTap, param: {} },
            () => {},
            () => {},
        );
    }

    netStartBuildTask(id: number, enterGame = true): void {
        // 自动接单期间点击“开始”，沿用在途请求，成功后再进局。
        if (this.startingBuildTask) {
            if (this.startingBuildTask.id === id && enterGame) this.startingBuildTask.enterGame = true;
            return;
        }
        this.startingBuildTask = { id, enterGame };
        if (this.buildOrder === id && this.buildOrderState === 0) {
            this._onStartBuildTaskSuccess();
            return;
        }
        HttpManager.Instance.request<StartBuildTaskResponse, { 'id': number }>(
            {
                msgId: NetRequestCode.startBuildTask,
                param: { 'id': id },
            },
            this._onStartBuildTaskSuccess.bind(this),
            this._onStartBuildTaskFailed.bind(this),
        );
    }

    private _onStartBuildTaskSuccess(res?: StartBuildTaskResponse): void {
        const task = this.startingBuildTask;
        this.startingBuildTask = undefined;
        if (!task || this.buildOrder !== task.id || this.buildOrderState === 2) return;
        if (res?.['menus']?.some(menu => menu['type'] === 8 && (menu['id'] || menu['guid']) === task.id)) {
            this.buildOrderState = 0;
        }
        if (!task.enterGame) return;
        const eventData: BuildTaskGotoGameEventData = {};
        this.emitUI(UIEventName.UIBuildTaskTip_gotoGame, eventData);
    }

    _onStartBuildTaskFailed(res: ErrorResponse) {
        this.startingBuildTask = undefined;
        console.error('_onStartBuildTaskFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }
    //
    netBuyBuilding(data: { gitemid: number; x: number; y: number; area: number }, taskID?: number) {
        const params: BuildRequest = {
            'building_id': 0,
            'x': data['x'],
            'y': data['y'],
            'area': data['area'],
            'id': data['gitemid'],
            'task_id': taskID && taskID > 0 ? taskID : 0,
        };
        console.warn('params:', params);
        HttpManager.Instance.request<BuildInfoResponse, BuildRequest>(
            {
                msgId: NetRequestCode.buyBuilding,
                param: params,
            },
            this._onBuyBuildingSuccess.bind(this),
            this._onBuyBuildingFailed.bind(this),
        );
    }

    _onBuyBuildingSuccess(res: BuildInfoResponse) {
        if (!res['show'] || res['show'].length <= 0) {
            this.emitUI(UIEventName.Map_BuyBuildingFailed);
            return;
        }

        const data = this.getFirstBuildData(res);
        if (!data) {
            this.emitUI(UIEventName.Map_BuyBuildingFailed);
            return;
        }

        this.builds.push(data);
        this.buildRevision++;
        this.emitUI(UIEventName.Map_AddBuilding, data);
        this.emitUI(UIEventName.UIMain_refreshUI);
        this.emitUI(UIEventName.Map_MainTaskProgressChanged);
    }

    _onBuyBuildingFailed(res: ErrorResponse) {
        console.error('_onBuyBuildingFailed', res);
        this.emitUI(UIEventName.Map_BuyBuildingFailed, res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }
    //
    netMoveBuilding(data: { gitemid: number; x: number; y: number; area: number }) {
        const params: BuildRequest = {
            'building_id': data['gitemid'],
            'x': data['x'],
            'y': data['y'],
            'area': data['area'],
            'id': 0,
        };

        this.moveFailGitemid = data['gitemid'];
        HttpManager.Instance.request<BuildInfoResponse, BuildRequest>(
            {
                msgId: NetRequestCode.moveBuilding,
                param: params,
            },
            this._onMoveBuildingSuccess.bind(this),
            this._onMoveBuildingFailed.bind(this),
        );
    }

    _onMoveBuildingSuccess(res: BuildInfoResponse) {
        if (!res['show'] || res['show'].length <= 0) {
            if (this.moveFailGitemid > 0) {
                this.emitUI(UIEventName.Map_MoveBuildFailed, { gitemid: this.moveFailGitemid });
                this.moveFailGitemid = 0;
            }
            return;
        }
        const data = this.getFirstBuildData(res);
        if (!data) {
            if (this.moveFailGitemid > 0) {
                this.emitUI(UIEventName.Map_MoveBuildFailed, { gitemid: this.moveFailGitemid });
                this.moveFailGitemid = 0;
            }
            return;
        }
        this.moveFailGitemid = 0;

        const buildData = this.getBuildDataByUid(data.gitemid);
        if (buildData) {
            buildData.area = data.area;
            buildData.level = data.level;
            buildData.x = data.x;
            buildData.y = data.y;
            this.buildRevision++;
        }

        this.emitUI(UIEventName.Map_UpdateBuildPosition, data);
    }

    _onMoveBuildingFailed(res: ErrorResponse) {
        console.error('_onMoveBuildingFailed', res);
        if (this.moveFailGitemid > 0) {
            this.emitUI(UIEventName.Map_MoveBuildFailed, { gitemid: this.moveFailGitemid });
            this.moveFailGitemid = 0;
        }
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }
    //
    netDeleteBuilding(gitemid: number) {
        const params: BuildRequest = {
            'building_id': gitemid,
            'x': 0,
            'y': 0,
            'area': 0,
            'id': 0,
        };

        HttpManager.Instance.request<BuildInfoResponse, BuildRequest>(
            {
                msgId: NetRequestCode.deleteBuilding,
                param: params,
            },
            this._onDeleteBuildingSuccess.bind(this),
            this._onDeleteBuildingFailed.bind(this),
        );
    }

    _onDeleteBuildingSuccess(res: BuildInfoResponse) {
        if (!res['show'] || res['show'].length <= 0) return;

        const data = this.getFirstBuildData(res);
        if (!data) {
            return;
        }

        for (let i = 0; i < this.builds.length; i++) {
            if (data.gitemid === this.builds[i].gitemid) {
                this.builds.splice(i, 1);
                this.buildRevision++;
                break;
            }
        }

        this.emitUI(UIEventName.Map_DeleteBuild, data);
        this.emitUI(UIEventName.UIMain_refreshUI);
    }

    _onDeleteBuildingFailed(res: ErrorResponse) {
        console.error('_onDeleteBuildingFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }
    //
    netBuildUpgrade(gitemid: number, taskID?: number) {
        if (this.upgradeRequestGitemid === gitemid) {
            return;
        }

        const params: BuildRequest = {
            'building_id': gitemid,
            'x': 0,
            'y': 0,
            'area': 0,
            'id': 0,
        };
        if (taskID && taskID > 0) {
            params['task_id'] = taskID;
        }

        this.upgradeRequestGitemid = gitemid;
        HttpManager.Instance.request<BuildInfoResponse, BuildRequest>(
            {
                msgId: NetRequestCode.buildUpgrade,
                param: params,
            },
            this._onBuildUpgradeSuccess.bind(this),
            (res: ErrorResponse) => this._onBuildUpgradeFailed(res, gitemid),
        );
    }

    _onBuildUpgradeSuccess(res: BuildInfoResponse) {
        this.upgradeRequestGitemid = 0;
        if (!res['show'] || res['show'].length <= 0) return;

        const data = this.getFirstBuildData(res);
        if (!data) {
            return;
        }

        const buildData = this.getBuildDataByUid(data.gitemid);
        if (buildData) {
            buildData.area = data.area;
            buildData.level = data.level;
            buildData.x = data.x;
            buildData.y = data.y;
            this.buildRevision++;
        }

        this.emitUI(UIEventName.Map_UpdateBuild, data);
        this.emitUI(UIEventName.UIMain_refreshUI);
        this.emitUI(UIEventName.Map_MainTaskProgressChanged);
    }

    _onBuildUpgradeFailed(res: ErrorResponse, gitemid: number) {
        if (this.upgradeRequestGitemid === gitemid) {
            this.upgradeRequestGitemid = 0;
        }
        this.emitUI(UIEventName.Map_BuildUpgradeFailed, { gitemid });
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }
    //
    netBuyarea() {
        const params: PlayTestRequest = {
            'dest': 0,
        };

        HttpManager.Instance.request<BuildInfoResponse, PlayTestRequest>(
            {
                msgId: NetRequestCode.buyarea,
                param: params,
            },
            this._onBuyareaSuccess.bind(this),
            this._onBuyareaFailed.bind(this),
        );
    }

    _onBuyareaSuccess(res: BuildInfoResponse) {
        this.buildOrder =
            res['long_id'] || ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData()?.long_order || 0;
        this.buildOrderState = res['long_tag'];
        if (res['area']) {
            this.area = res['area'];
        }

        this.emitUI(UIEventName.UIMain_refreshUI);
        this.emitUI(UIEventName.Map_MainTaskProgressChanged);
    }

    _onBuyareaFailed(res: ErrorResponse) {
        console.error('_onBuyareaFailed', res);
        this.emitUI(UIEventName.AreaLock_BuyFailed, res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }
    //
    netbuildInfo(is: boolean) {
        this.requestBuildInfo(is, false);
    }

    netbuildInfoForGeneratorUpgradeGuide(guideTriggerID = 0): void {
        this.pendingGeneratorUpgradeGuide = true;
        this.pendingGeneratorUpgradeGuideTriggerID = Number(guideTriggerID) || 0;
        if (this.isGoMain) {
            return;
        }

        this.requestBuildInfo(true, false);
    }

    netbuildInfoForLineOrderCompletion() {
        this.requestBuildInfo(true, true);
    }

    private requestBuildInfo(isGoMain: boolean, isLineOrderCompletion: boolean): void {
        if (isGoMain && this.isGoMain) {
            return;
        }
        if (isGoMain) {
            this.entryBuildInfoStatus = 'pending';
            this.entryBuildInfoStartedAt = Date.now();
            this.entryBuildInfoFinishedAt = 0;
            this.entryBuildInfoErrorCode = '';
        }
        this.isGoMain = isGoMain;
        this.isLineOrderCompletionBuildInfo = isLineOrderCompletion;
        const params: PlayTestRequest = {
            'dest': 0,
        };

        HttpManager.Instance.request<BuildInfoResponse, PlayTestRequest>(
            {
                msgId: NetRequestCode.buildInfo,
                param: params,
            },
            this._onBuildInfoSuccess.bind(this),
            this._onBuildInfoFailed.bind(this),
        );
    }

    _onBuildInfoSuccess(res: BuildInfoResponse) {
        if (this.isGoMain) this.entryBuildInfoStatus = 'processing';
        const previousBuildOrder = this.buildOrder;
        const isLineOrderCompletionBuildInfo = this.isLineOrderCompletionBuildInfo;
        this.isLineOrderCompletionBuildInfo = false;
        this.model = res['model'];
        this.area = res['area'];
        if (Array.isArray(res['mini_area'])) {
            this.setOpenedMiniAreaIds(res['mini_area']);
        }
        const globalData = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData() as TBGlobal;
        this.buildOrder = res['long_id'] || globalData.long_order;
        this.buildOrderState = res['long_tag'];
        const previousBuilds = this.builds;
        this.replaceBuilds(res['show']);
        const isOrderCompleted =
            isLineOrderCompletionBuildInfo && (previousBuildOrder !== this.buildOrder || res['long_tag'] === 2);
        this.updatePendingMainOrderBuild(previousBuildOrder, this.buildOrder, isOrderCompleted);
        this.updatePendingGeneratorUpgradeBuild(previousBuilds);
        if (this.isGoMain) {
            this.entryBuildInfoStatus = 'success';
            this.entryBuildInfoFinishedAt = Date.now();
            this.isGoMain = false;
            this.emitUI(UIControllerName.UIController_enterMain);
        }
    }

    _onBuildInfoFailed(res: ErrorResponse) {
        console.error('_onBuildInfoFailed', res);
        const isGoMain = this.isGoMain;
        if (isGoMain) {
            this.entryBuildInfoStatus = 'failed';
            this.entryBuildInfoFinishedAt = Date.now();
            this.entryBuildInfoErrorCode = res['code'] ?? '';
        }
        const isGeneratorUpgradeReturn = isGoMain && this.pendingGeneratorUpgradeSeries > 0;
        this.isGoMain = false;
        this.isLineOrderCompletionBuildInfo = false;
        this.pendingGeneratorUpgradeGuide = false;
        this.pendingGeneratorUpgradeGuideTriggerID = 0;
        this.pendingGeneratorUpgradeSeries = 0;
        this.pendingGeneratorUpgradePreviousLevel = 0;
        this.pendingGeneratorUpgradeBuild = null;
        if (isGoMain && !isGeneratorUpgradeReturn) {
            this.emitUI(UIControllerName.UIController_UIOpen, { openID: OpenID.Game, cancelPending: true });
        }
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
        if (isGeneratorUpgradeReturn) {
            this.emitUI(UIEventName.UIGeneratorUpgrade_ReturnFailed);
        }
    }
    //
    netCityModel(id: number) {
        const params: BuildModelRequest = {
            'id': id,
        };

        HttpManager.Instance.request<BuildInfoResponse, BuildModelRequest>(
            {
                msgId: NetRequestCode.CityModel,
                param: params,
            },
            this._onCityModelSuccess.bind(this),
            this._onCityModelFailed.bind(this),
        );
    }

    _onCityModelSuccess(res: BuildInfoResponse) {
        this.model = res['model'];
        this.area = res['area'];
        const globalData = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData() as TBGlobal;
        this.buildOrder = res['long_id'] || globalData.long_order;
        this.buildOrderState = res['long_tag'];
        this.replaceBuilds(res['show']);
    }

    _onCityModelFailed(res: ErrorResponse) {
        console.error('_onCityModelFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }

    private parseBuildData(raw: unknown): BuildData {
        const source = (raw || {}) as Record<string, unknown>;
        const data = new BuildData();
        data.area = Number(source['area']) || 0;
        data.gitemid = Number(source['gitemid']) || 0;
        data.id = Number(source['id']) || 0;
        data.level = Number(source['level']) || 0;
        data.upgrade_end_time = Number(source['upgrade_end_time']) || 0;
        data.x = Number(source['x']) || 0;
        data.y = Number(source['y']) || 0;
        return data;
    }

    private getFirstBuildData(res: BuildInfoResponse): BuildData | null {
        const show = res['show'];
        return Array.isArray(show) && show.length > 0 ? this.parseBuildData(show[0]) : null;
    }

    private replaceBuilds(source: unknown[] = []): void {
        const nextBuilds = (Array.isArray(source) ? source : []).map(build => this.parseBuildData(build));
        this.builds = nextBuilds;
        this.buildRevision++;
    }

    private updatePendingMainOrderBuild(
        previousBuildOrder: number,
        nextBuildOrder: number,
        isOrderCompleted: boolean,
    ): void {
        this.pendingMainOrderBuild = null;
        const completedBuildOrder = previousBuildOrder;
        if (
            !this.isGoMain ||
            (previousBuildOrder === nextBuildOrder && !isOrderCompleted) ||
            completedBuildOrder <= 0
        ) {
            return;
        }

        const areaData = this.getBuildTaskAreaByOrder(completedBuildOrder);
        if (!areaData) {
            return;
        }

        const gridX = Number(areaData.pos[0]);
        const gridY = Number(areaData.pos[1]);
        const targetBuild = ServiceLocator.get<IMapService>(ServiceName.Map).findBuildDataAtGrid(gridX, gridY);
        if (!targetBuild || targetBuild.id !== areaData.building) {
            return;
        }

        this.pendingMainOrderBuild = ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(targetBuild);
    }

    private updatePendingGeneratorUpgradeBuild(previousBuilds: BuildData[]): void {
        this.pendingGeneratorUpgradeBuild = null;
        if (!this.isGoMain || this.pendingGeneratorUpgradeSeries <= 0) {
            this.pendingGeneratorUpgradeSeries = 0;
            this.pendingGeneratorUpgradePreviousLevel = 0;
            return;
        }

        // 局外主建筑 id 与生成器 series 由配置表约定一致（当前为 1~7）。
        const targetBuild = this.builds.find(build => build.id === this.pendingGeneratorUpgradeSeries);
        this.pendingGeneratorUpgradeSeries = 0;
        const mergePreviousLevel = this.pendingGeneratorUpgradePreviousLevel;
        this.pendingGeneratorUpgradePreviousLevel = 0;
        if (targetBuild) {
            const previousBuild = previousBuilds.find(
                build =>
                    build.id === targetBuild.id &&
                    build.gitemid === targetBuild.gitemid &&
                    build.level > 0 &&
                    build.level < targetBuild.level,
            );
            this.pendingGeneratorUpgradeBuild = {
                buildData: ServiceLocator.get<IMapService>(ServiceName.Map).cloneBuildData(targetBuild),
                previousLevel:
                    mergePreviousLevel > 0 && mergePreviousLevel < targetBuild.level
                        ? mergePreviousLevel
                        : previousBuild?.level,
            };
        }
    }

    private getBuildTaskAreaByOrder(orderID: number): TBArea | null {
        return (
            ServiceLocator.get<IJsonService>(ServiceName.Json)
                .getAreaData()
                .find(area => area.lot === orderID && area.building > 0 && area.pos && area.pos.length >= 2) || null
        );
    }
}
