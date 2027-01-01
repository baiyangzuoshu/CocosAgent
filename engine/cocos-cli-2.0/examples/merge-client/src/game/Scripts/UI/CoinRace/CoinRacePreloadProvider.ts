import { ArtPath } from '../../Config/ArtPath';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import { GuideType, ModelName } from '../../Config/Constant';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type CoinRaceDataModel from '../../DataModel/CoinRaceDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';
import type { ModulePreloadProvider, ModulePreloadResources } from '../../Manager/ModulePreloadService';

export default class CoinRacePreloadProvider implements ModulePreloadProvider {
    public readonly id = 'CoinRace';
    public readonly priority = 92;
    public readonly triggerEvents = [UIEventName.UIMain_refreshActivity, UIEventName.UICoinRaceMain_getWinInfoSuccess];
    public readonly releaseEvents = [UIEventName.UIActivity_activityEnd + ActivityType.CoinRace.toString()];

    public isEnabled(): boolean {
        const activityModel = this.getActivityModel();
        return (
            !!activityModel &&
            (activityModel.isPreviewPeriod(ActivityType.CoinRace) ||
                activityModel.isActivityOpen(ActivityType.CoinRace))
        );
    }

    public prepare(): void {
        if (this.getActivityModel()?.isActivityOpen(ActivityType.CoinRace)) {
            this.getCoinRaceModel()?.ensureRuntimeData();
        }
    }

    public getVersion(): string {
        const model = this.getCoinRaceModel();
        const activityModel = this.getActivityModel();
        if (!model || !activityModel) {
            return '';
        }

        const phase = activityModel.isPreviewPeriod(ActivityType.CoinRace) ? 'preview' : 'open';
        return `${model.season}:${model.group}:${model.startTime}:${model.endTime}:${phase}`;
    }

    public getResources(): ModulePreloadResources {
        if (this.getActivityModel()?.isPreviewPeriod(ActivityType.CoinRace)) {
            return {
                prefabPaths: [UIName.UICoinRacePreview, UIName.UICommonTimer2],
                atlasDocuments: [],
            };
        }

        const prefabPaths = [
            UIName.UICoinRaceMain,
            UIName.UICoinRaceRound,
            UIName.UICoinRaceRoadNode,
            UIName.UICoinRaceBoxNode,
            UIName.UICommonTimer,
            UIName.UIRewardBubble,
            ArtPath['FX_tongyongxzg'].path,
            ArtPath['FX_xingguangzhakai'].path,
        ];

        if (this.isGuideUnfinished()) {
            prefabPaths.push(UIName.UIGuideCommon);
        }

        return {
            prefabPaths,
            atlasDocuments: [],
        };
    }

    private getActivityModel(): ActivityDataModel | undefined {
        return DataManager.getInstance().getModel<ActivityDataModel>(ModelName.ActivityData);
    }

    private getCoinRaceModel(): CoinRaceDataModel | undefined {
        return DataManager.getInstance().getModel<CoinRaceDataModel>(ModelName.CoinRaceData);
    }

    private isGuideUnfinished(): boolean {
        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        return !!guideModel?.isGuideTriggerUnfinished(GuideType.CoinRace);
    }
}
