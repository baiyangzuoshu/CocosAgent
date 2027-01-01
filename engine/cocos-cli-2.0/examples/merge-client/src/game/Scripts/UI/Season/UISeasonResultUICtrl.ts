import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type SeasonDataModel from '../../DataModel/SeasonDataModel';
import DataManager from '../../Manager/DataManager';
import UIPop from '../../../FrameWork/ui/UIPop';

export default class UISeasonResultUICtrl extends UIPop {
    preVip = 0;
    onLoad() {
        super.onLoad();

        this.init(UIName.UISeasonResult);

        this.AddButtonListener('bg/btn_ok', this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        const modelData = DataManager.getInstance().getModel(ModelName.SeasonData) as SeasonDataModel;
        const values = modelData.getAutoClaimRewardValues(1);
        this.preVip = values[1];
        console.warn('UISeasonResultUICtrl ', values);
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const dataModel = DataManager.getInstance().getModel(ModelName.SeasonData) as SeasonDataModel;
        const itemArr = dataModel.getAutoClaimReward(1);
        if (itemArr.length <= 0) {
            dataModel.removeAutoClaimReward(1);
            this.closeSelf();
            return;
        }

        if (this.preVip <= 0) {
            this.emitUI(UIControllerName.UIController_UISeasonBack);
        } else {
            this.emitUI(UIControllerName.UIController_UISeasonReward);
        }

        this.closeSelf();
    }
}
