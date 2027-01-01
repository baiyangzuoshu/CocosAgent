import { UIControllerName } from '../../Scripts/Config/UIEventName';
import { ModelName } from '../../Scripts/Config/Constant';
import SeasonDataModel from '../../Scripts/DataModel/SeasonDataModel';
import DataManager from '../../Scripts/Manager/DataManager';
import { Item } from '../../Scripts/Config/types';
import { isDevTestEnabled, TestModule } from '../TestConfig';


type UIEventEmitter = (eventName: string, data?: unknown) => void;

const TEST_REWARDS: Item[] = [
    { id: 10001, num: 1 },
    { id: 10002, num: 2 },
    { id: 10003, num: 3 },
    { id: 10004, num: 4 },
    { id: 10005, num: 5 },
    { id: 10006, num: 6 },
    { id: 10007, num: 7 },
    { id: 10008, num: 8 },
    { id: 10009, num: 9 },
    { id: 10010, num: 10 },
];

/** 开发环境打开季票奖励 PageView 验收界面，覆盖三列、多行和滚动高度。 */
export function runSeasonRewardPageViewTest(emitUI: UIEventEmitter): void {
    if (!isDevTestEnabled(TestModule.SeasonRewardPageView)) {
        return;
    }

    const seasonModel = DataManager.getInstance().getModel(ModelName.SeasonData) as SeasonDataModel;
    seasonModel._rewardInfo.set(1, {
        type: 1,
        show: TEST_REWARDS.map((item) => ({ ...item })),
        values: [],
    });
    emitUI(UIControllerName.UIController_UISeasonReward);
}
