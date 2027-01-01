import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { MistAutoClaimRewardType, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { getMistDataModel, getMistPopupUIName } from './MistUIRoute';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';

export default class UIMistOverUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        this.init(getMistPopupUIName(UIName.UIMistOver, this.node));
        this.AddButtonListener('over/btn_ok', this.OnKeyCodeBackPop, this);
    }

    OnKeyCodeBackPop(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        const mistModel = getMistDataModel(this.node);
        if (mistModel.getAutoClaimReward(MistAutoClaimRewardType.ClaimedReward).length > 0) {
            this.closeSelf(UIControllerName.UIController_UIMistReward, { activityId: mistModel.activityId });
            return;
        }

        mistModel.removeAutoClaimReward(MistAutoClaimRewardType.ClaimedReward);
        this.finishFlow();
    }

    private finishFlow(): void {
        if (
            UIManager.Instance.GetUIView(UIName.UIGameMist) ||
            UIManager.Instance.GetUIView(UIName.UIGameMist2) ||
            UIManager.Instance.GetUIView(UIName.UIGameMining)
        ) {
            this.emitUI(UIEventName.UIMistGame_closeGameMistCreate);
        } else {
            this.closeSelf();
        }
    }
}
