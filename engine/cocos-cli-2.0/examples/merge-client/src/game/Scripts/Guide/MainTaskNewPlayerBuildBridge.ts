import { ModelName } from '../Config/Constant';
import { UIControllerName } from '../Config/UIEventName';
import type GuideDataModel from '../DataModel/GuideDataModel';
import DataManager from '../Manager/DataManager';
import type { TBLineTask } from '../Config/JsonTypes';
import { GuideIDs } from './MainLineTask';

export interface MainTaskNewPlayerBuildBridgePort {
    waitForNextGuide(isFirstBuildConfirm: boolean): void;
    onTaskCompleted(): void;
    refreshMainTaskInfo(): void;
}

interface MainTaskNewPlayerBuildContext {
    taskID: number;
    entryGuideID: number;
    confirmGuideID: number;
}

export default class MainTaskNewPlayerBuildBridge {
    private context: MainTaskNewPlayerBuildContext | null = null;

    public constructor(private readonly port: MainTaskNewPlayerBuildBridgePort) {}

    public start(task: TBLineTask): boolean {
        this.clear();
        if (!task || task.id <= 0) {
            return false;
        }

        const guideModel = this.getGuideModel();
        const entryGuideID = Number(guideModel?.getGuideValue()) || 0;
        const confirmGuideID = this.getConfirmGuideID(entryGuideID);
        if (!guideModel || !confirmGuideID) {
            return false;
        }

        this.context = { taskID: task.id, entryGuideID, confirmGuideID };
        return true;
    }

    public onPlacementReady(taskID: number): boolean {
        const context = this.getContext(taskID);
        const guideModel = this.getGuideModel();
        const currentGuideID = Number(guideModel?.getGuideValue()) || 0;
        if (!context || !guideModel) {
            return false;
        }
        if (currentGuideID === context.entryGuideID) {
            guideModel.advanceGuideLocally(`${context.confirmGuideID}`);
        } else if (currentGuideID !== context.confirmGuideID) {
            return false;
        }

        guideModel.emitUI(UIControllerName.UIController_UIMainGuide);
        return true;
    }

    public onConfirmClicked(guideID: number): boolean {
        const context = this.context;
        const currentGuideID = Number(this.getGuideModel()?.getGuideValue()) || 0;
        return !!context && guideID === context.confirmGuideID && currentGuideID === context.confirmGuideID;
    }

    public onBuildFlowCompleted(taskID: number, taskCompleted: boolean): boolean {
        const context = this.getContext(taskID);
        if (!context) {
            console.warn('[MainTaskNewPlayerBuildBridge] build completed without matching context', {
                taskID,
                context: this.context,
                guideID: Number(this.getGuideModel()?.getGuideValue()) || 0,
            });
            return false;
        }

        const guideModel = this.getGuideModel();
        const currentGuideID = Number(guideModel?.getGuideValue()) || 0;
        if (currentGuideID === context.confirmGuideID) {
            this.port.waitForNextGuide(context.confirmGuideID === GuideIDs.BuyBuildConfirm);
            guideModel?.netGuild(`${context.confirmGuideID}`);
        } else {
            console.warn('[MainTaskNewPlayerBuildBridge] guide step changed before build completion', {
                taskID,
                currentGuideID,
                expectedGuideID: context.confirmGuideID,
                entryGuideID: context.entryGuideID,
                taskCompleted,
            });
        }
        this.context = null;

        if (taskCompleted) {
            this.port.onTaskCompleted();
        } else {
            this.port.refreshMainTaskInfo();
        }
        return true;
    }

    public clear(): void {
        this.context = null;
    }

    private getContext(taskID: number): MainTaskNewPlayerBuildContext | null {
        return this.context && this.context.taskID === taskID ? this.context : null;
    }

    private getGuideModel(): GuideDataModel | null {
        return DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel | null;
    }

    private getConfirmGuideID(entryGuideID: number): number {
        if (entryGuideID === GuideIDs.LineTask || entryGuideID === GuideIDs.MainTaskSkip) {
            return GuideIDs.BuyBuildConfirm;
        }
        if (entryGuideID === GuideIDs.SecondLineTask || entryGuideID === GuideIDs.SecondMainTaskSkip) {
            return GuideIDs.SecondBuyBuildConfirm;
        }
        return 0;
    }
}
