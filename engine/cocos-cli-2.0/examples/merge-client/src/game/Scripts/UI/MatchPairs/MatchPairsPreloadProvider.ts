import { ArtPath } from '../../Config/ArtPath';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import type MatchPairsDataModel from '../../DataModel/MatchPairsDataModel';
import GameBoardEffect from '../../Game/GameBoardEffect';
import DataManager from '../../Manager/DataManager';
import type { ModulePreloadProvider, ModulePreloadResources } from '../../Manager/ModulePreloadService';
import { PlistConfig } from '../../Config/PlistConfig';
import { ModelName, GuideType } from '../../Config/Constant';

export default class MatchPairsPreloadProvider implements ModulePreloadProvider {
    public readonly id = 'MatchPairs';
    public readonly priority = 90;
    public readonly triggerEvents = [
        UIEventName.UIMain_refreshActivity,
        UIEventName.UIMatchPairs_getRoleLotteryInfoSuccess,
        UIEventName.UIGame_effectModeChanged,
    ];
    public readonly releaseEvents: string[] = [];

    public isEnabled(): boolean {
        return !!this.getActivityModel()?.isActivityOpen(ActivityType.MatchPairs);
    }

    public prepare(): void {
        this.getMatchPairsModel()?.ensureRuntimeData();
    }

    public getVersion(): string {
        const model = this.getMatchPairsModel();
        if (!model) {
            return '';
        }

        const effectVersion = GameBoardEffect.isEffectDisabled() ? 'low' : 'full';
        return `${model.season}:${model.group}:${model.startTime}:${model.endTime}:${effectVersion}`;
    }

    public getResources(): ModulePreloadResources {
        const prefabPaths = [
            UIName.UIMatchPairsMain,
            UIName.UIMatchPairsElementNode,
            UIName.UIMatchPairsRuleNode,
            UIName.UIMatchPairsBoxNode,
            UIName.UICommonTimer,
            UIName.UIRewardBubble,
            ArtPath['FX_yangtuo2_dkgx'].path,
            ArtPath['FX_xingguangzhakai'].path,
        ];

        if (!GameBoardEffect.isEffectDisabled()) {
            prefabPaths.push(ArtPath['FX_yangtuo3_3lian'].path);
        }

        if (this.isGuideUnfinished()) {
            prefabPaths.push(UIName.UIMatchPairsDesc, UIName.UIGuideCommon);
        }

        return {
            prefabPaths,
            atlasDocuments: [PlistConfig.matchPairs.name],
        };
    }

    private getActivityModel(): ActivityDataModel | undefined {
        return DataManager.getInstance().getModel<ActivityDataModel>(ModelName.ActivityData);
    }

    private getMatchPairsModel(): MatchPairsDataModel | undefined {
        return DataManager.getInstance().getModel<MatchPairsDataModel>(ModelName.MatchPairsData);
    }

    private isGuideUnfinished(): boolean {
        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        return !!guideModel?.isGuideTriggerUnfinished(GuideType.MatchPairs);
    }
}
