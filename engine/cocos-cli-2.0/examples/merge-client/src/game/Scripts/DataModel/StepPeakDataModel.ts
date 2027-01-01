import HttpManager from '../../FrameWork/manager/HttpManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { ActivityType, UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { ErrorResponse } from '../Config/types';
import { NetRequestCode } from '../ServerProxy/NetRequestCode';
import PlayerManager from '../Manager/PlayerManager';
import ActivityBaseModel from './ActivityBaseModel';
import SDKAdapter from '../SDKAdapter';
import DataManager from '../Manager/DataManager';

export interface StepPeakRewardItem {
    'id': number;
    'num': number;
}

export interface StepPeakReward {
    'id': number;
    'reward': StepPeakRewardItem[];
    'status': number;
    'upgrade': number;
    'box': number;
    'boximage': number;
}

export interface StepPeakStage {
    'id': number;
    'status': number;
    'cost': number;
    'rewards': StepPeakReward[];
}

interface StepPeakProbability {
    'id': number;
    'rewards': { 'id': number; 'percent': number }[];
}

interface StepPeakInfo {
    'end_time': number;
    'stage': number;
    'list': StepPeakStage[];
    'probability_list'?: StepPeakProbability[] | null;
}

export interface StepPeakDraw {
    'show': StepPeakRewardItem[];
    'leftdiamondcount'?: number;
    'stage': number;
    'draw_stage': number;
    'id': number;
    'upgrade_stage': number;
    'end_tag'?: number;
}

export default class StepPeakDataModel extends ActivityBaseModel {
    public info?: StepPeakInfo;
    public drawing = false;
    public drawUncertain = false;
    private infoRequest?: Promise<void>;
    private infoGeneration = 0;
    private hasPurchased = false;

    constructor() {
        super();
        this.activityId = ActivityType.StepPeak;
        this.addUIEventListener(
            UIEventName.UIActivity_showActivityStartUI + this.activityId.toString(),
            this.onShowActivityStartUI,
            this,
        );
        this.addUIEventListener(UIEventName.UIView_Opened, this.onUIViewOpened, this);
    }

    public hasStartPopup(): boolean {
        return this.isOpen() && !this.isGameplayViewActive();
    }

    public getHintNumber(): number {
        if (!this.isOpen() || !this.info || this.hasPurchased || this.info['stage'] !== 1) return 0;
        const firstStage = this.info['list'].find(stage => stage['id'] === 1);
        return firstStage &&
            firstStage['status'] === 0 &&
            firstStage['rewards'].length > 0 &&
            firstStage['rewards'].every(reward => reward['status'] === 0)
            ? 1
            : 0;
    }

    public needPreloadRuntimeData(): boolean {
        return !this.info;
    }

    public ensureRuntimeData(): void {
        if (!this.isOpen()) return;
        void this.loadInfo().catch((error: unknown): void => {
            console.warn('[StepPeak] 活动数据预加载失败:', error);
        });
    }

    protected clearRuntimeData(): void {
        this.infoGeneration += 1;
        this.info = undefined;
        this.infoRequest = undefined;
        this.hasPurchased = false;
    }

    public clear(): void {
        this.clearRuntimeData();
        super.clear();
    }

    private onShowActivityStartUI(): void {
        this.emitUI(UIControllerName.UIController_UIGiftStep);
    }

    private onUIViewOpened(data: { pathName: string }): void {
        if (data.pathName === UIName.UIMain && this.isOpen() && this.needShowStartPopup()) {
            this.emitUI(UIEventName.UIMain_checkShowStartActivity);
        }
    }

    private isGameplayViewActive(): boolean {
        return [UIName.UIGame, UIName.UIGameMist].some(viewName => {
            const view = UIManager.Instance?.GetUIView(viewName);
            return !!view && cc.isValid(view, true) && view.activeInHierarchy;
        });
    }

    public get currentStage(): StepPeakStage | undefined {
        return this.info?.['list'].find(stage => stage['id'] === this.info?.['stage']);
    }

    public getProbability(stageId: number, rewardId: number): number | undefined {
        return this.info?.['probability_list']
            ?.find(stage => stage['id'] === stageId)
            ?.['rewards']?.find(reward => reward['id'] === rewardId)?.['percent'];
    }

    public loadInfo(): Promise<void> {
        if (this.infoRequest) return this.infoRequest;
        const generation = this.infoGeneration;
        const roleId = PlayerManager.getInstance().role_id;
        const request = new Promise<void>((resolve, reject): void => {
            HttpManager.Instance.request<StepPeakInfo, Record<string, never>>(
                { msgId: NetRequestCode.StepPeakInfo, param: {} },
                (response): void => {
                    if (generation !== this.infoGeneration || roleId !== PlayerManager.getInstance().role_id) {
                        reject(new Error('活动数据已过期'));
                        return;
                    }
                    if (
                        !response ||
                        !Array.isArray(response['list']) ||
                        response['list'].length !== 6 ||
                        (response['probability_list'] !== undefined &&
                            response['probability_list'] !== null &&
                            !Array.isArray(response['probability_list'])) ||
                        !Number.isInteger(response['stage']) ||
                        response['stage'] < 1 ||
                        response['stage'] > 6 ||
                        response['list'].some(
                            stage =>
                                !stage ||
                                !Number.isInteger(stage['id']) ||
                                stage['id'] < 1 ||
                                stage['id'] > 6 ||
                                !Array.isArray(stage['rewards']) ||
                                stage['rewards'].some(
                                    reward =>
                                        !reward ||
                                        !Array.isArray(reward['reward']) ||
                                        reward['reward'].length === 0 ||
                                        !Number.isInteger(reward['boximage']) ||
                                        reward['reward'].some(
                                            item =>
                                                !item ||
                                                !Number.isInteger(item['id']) ||
                                                !Number.isInteger(item['num']),
                                        ),
                                ),
                        )
                    ) {
                        reject(new Error('活动数据格式错误'));
                        return;
                    }
                    this.info = response;
                    this.endTime = response['end_time'];
                    this.emitUI(UIEventName.StepPeak_stateChanged);
                    this.emitUI(UIEventName.UIActivity_updateHint);
                    resolve();
                },
                (error: ErrorResponse): void => {
                    console.warn('[StepPeak] steppeakinfo 请求失败:', error);
                    reject(error);
                },
            );
        });
        this.infoRequest = request;
        const clear = (): void => {
            if (this.infoRequest === request) this.infoRequest = undefined;
        };
        request.then(clear, clear);
        return request;
    }

    public draw(): Promise<StepPeakDraw> {
        if (this.drawing || this.drawUncertain || !this.info || this.info['stage'] >= 6 || !this.isOpen()) {
            return Promise.reject(new Error('当前不能抽奖'));
        }
        const generation = this.infoGeneration;
        const roleId = PlayerManager.getInstance().role_id;
        this.drawing = true;
        this.emitUI(UIEventName.StepPeak_stateChanged);
        return new Promise<StepPeakDraw>((resolve, reject): void => {
            HttpManager.Instance.request<StepPeakDraw, Record<string, never>>(
                { msgId: NetRequestCode.StepPeakDraw, param: {} },
                (response): void => {
                    if (roleId !== PlayerManager.getInstance().role_id) {
                        reject(new Error('抽奖玩家已变化'));
                        return;
                    }
                    if (
                        !response ||
                        !Array.isArray(response['show']) ||
                        !Number.isInteger(response['stage']) ||
                        response['stage'] < 1 ||
                        response['stage'] > 6
                    ) {
                        this.drawUncertain = true;
                        reject(new Error('抽奖结果异常，请核对活动和资产'));
                        return;
                    }
                    if (response['leftdiamondcount'] !== undefined) {
                        PlayerManager.getInstance().HLDDZ_user.diamondCount = response['leftdiamondcount'];
                        this.emitUI(UIEventName.diamondChange);
                        this.emitUI(UIEventName.UIGame_setDepositNum);
                    } else {
                        SDKAdapter.getInstance().HLDDZ_getPlayerProfile(async (_data: number) => {
                            if (roleId !== PlayerManager.getInstance().role_id) return;
                            DataManager.getInstance().diamondBeforePayment =
                                PlayerManager.getInstance().HLDDZ_user.diamondCount;
                        });
                    }
                    if (generation === this.infoGeneration) {
                        if (response['end_tag'] !== undefined) this.endTag = response['end_tag'];
                        this.hasPurchased = true;
                        this.emitUI(UIEventName.UIActivity_updateHint);
                    }
                    resolve(response);
                },
                (error: ErrorResponse): void => {
                    if (roleId === PlayerManager.getInstance().role_id) {
                        this.drawUncertain = !error.isHttpError || error['code'] === 93001;
                    }
                    this.drawing = false;
                    this.emitUI(UIEventName.StepPeak_stateChanged);
                    reject(error);
                },
            );
        });
    }

    public finishDraw(): void {
        this.drawing = false;
        this.emitUI(UIEventName.StepPeak_stateChanged);
    }
}
