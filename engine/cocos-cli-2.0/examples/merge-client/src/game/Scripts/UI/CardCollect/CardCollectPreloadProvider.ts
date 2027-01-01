import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';
import type { ModulePreloadProvider, ModulePreloadResources } from '../../Manager/ModulePreloadService';
import { PlistConfig } from '../../Config/PlistConfig';
import { ModelName, GuideType } from '../../Config/Constant';

export default class CardCollectPreloadProvider implements ModulePreloadProvider {
    public readonly id = 'CardCollect';
    public readonly priority = 100;
    public readonly triggerEvents = [
        UIEventName.UIMain_refreshActivity,
        UIEventName.UICardCollect_getCardResourceSuccess,
        UIEventName.UICardCollect_getCardCollectionInfoSuccess,
    ];
    public readonly releaseEvents: string[] = [];

    public isEnabled(): boolean {
        const activityModel = this.getActivityModel();
        return !!activityModel?.isActivityOpen(ActivityType.CardCollect);
    }

    public prepare(): void {
        this.getCardCollectModel()?.ensureRuntimeData();
    }

    public canPreload(): boolean {
        return !!this.getCardCollectModel()?.getCardResourceConfig();
    }

    public getVersion(): string {
        const model = this.getCardCollectModel();
        if (!model) {
            return '';
        }

        const documents = model.getCardGroupSpriteAtlasDocuments().sort();
        return `${model.group}:${documents.join('|')}`;
    }

    public getResources(): ModulePreloadResources {
        const model = this.getCardCollectModel();
        const prefabPaths = [
            UIName.UICardCollectMain,
            UIName.UICardCollectOpen,
            UIName.UICardCollectReward,
            UIName.UICardGroupCell,
            UIName.UICardItemNode,
            UIName.UICommonTimer,
            UIName.UICommonItem,
            UIName.UICommonHint,
        ];

        if (this.isGuideUnfinished()) {
            prefabPaths.push(UIName.UIGuideCommon);
        }

        return {
            prefabPaths,
            atlasDocuments: [PlistConfig.cardCollectBag.name, ...(model?.getCardGroupSpriteAtlasDocuments() || [])],
        };
    }

    private getActivityModel(): ActivityDataModel | undefined {
        return DataManager.getInstance().getModel<ActivityDataModel>(ModelName.ActivityData);
    }

    private getCardCollectModel(): CardCollectDataModel | undefined {
        return DataManager.getInstance().getModel<CardCollectDataModel>(ModelName.CardCollectData);
    }

    private isGuideUnfinished(): boolean {
        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        return !!guideModel?.isGuideTriggerUnfinished(GuideType.CardCollect);
    }
}
