import { ArtPath } from '../../Config/ArtPath';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import { GuideType, ModelName } from '../../Config/Constant';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import type RealPersonPkDataModel from '../../DataModel/RealPersonPkDataModel';
import DataManager from '../../Manager/DataManager';
import type { ModulePreloadProvider, ModulePreloadResources } from '../../Manager/ModulePreloadService';

export default class RealPersonPkPreloadProvider implements ModulePreloadProvider {
    public readonly id = 'RealPersonPk';
    public readonly priority = 95;
    public readonly triggerEvents = [UIEventName.UIMain_refreshActivity, UIEventName.UIRealPersonPk_getRealInfoSuccess];
    public readonly releaseEvents: string[] = [];

    public isEnabled(): boolean {
        return !!this.getActivityModel()?.isActivityOpen(ActivityType.RealPersonPk);
    }

    public prepare(): void {
        this.getRealPersonPkModel()?.ensureRuntimeData();
    }

    public getVersion(): string {
        const model = this.getRealPersonPkModel();
        if (!model) {
            return '';
        }

        return `${model.season}:${model.group}:${model.startTime}:${model.endTime}`;
    }

    public getResources(): ModulePreloadResources {
        const prefabPaths = [
            UIName.UIRealPersonPkMain,
            UIName.UIRealPersonPkRound,
            UIName.UIRealPersonPkFail,
            UIName.UIRealPersonPkShipNode,
            UIName.UICommonTimer,
            UIName.UIRewardBubble,
            ArtPath['Shuita_play'].path,
            ArtPath['Shuita_npc'].path,
            ArtPath['FX_sdjs4_sbw'].path,
            ArtPath['FX_sdjs4_lhx'].path,
            ArtPath['FX_sdjs4_bxfg'].path,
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

    private getRealPersonPkModel(): RealPersonPkDataModel | undefined {
        return DataManager.getInstance().getModel<RealPersonPkDataModel>(ModelName.RealPersonPkData);
    }

    private isGuideUnfinished(): boolean {
        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        return !!guideModel?.isGuideTriggerUnfinished(GuideType.RealPersonPk);
    }
}
