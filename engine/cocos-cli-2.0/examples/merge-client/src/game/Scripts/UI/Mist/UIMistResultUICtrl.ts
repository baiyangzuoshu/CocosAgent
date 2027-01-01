import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { MistAutoClaimRewardType, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { getMistDataModel, getMistPopupUIName } from './MistUIRoute';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';

export default class UIMistResultUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        this.init(getMistPopupUIName(UIName.UIMistResult, this.node));
        this.AddButtonListener('result/btn_ok', this.OnKeyCodeBackPop, this);

        const mistModel = getMistDataModel(this.node);
        const values = mistModel.getAutoClaimRewardValues(MistAutoClaimRewardType.Settlement);
        const reward = mistModel.getAutoClaimReward(MistAutoClaimRewardType.Settlement);
        mistModel.removeAutoClaimReward(MistAutoClaimRewardType.Settlement);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        const distanceValue = values[0] ?? 0;
        const rewardNum = reward[0]?.num ?? 0;
        this.getChildByUrl('result/dir').getComponent(cc.Label).string = `${(distanceValue / 6) * 100 + 800}m`;
        this.getChildByUrl('result/8/num').getComponent(cc.Label).string = `${rewardNum}`;
        if (rewardNum > 0) SoundManager.Instance.PlaySound(SoundID.cardReveal);
    }

    OnKeyCodeBackPop(): void {
        if (this.isClosing) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const mistModel = getMistDataModel(this.node);
        const rewardType = MistAutoClaimRewardType.ClaimedReward;
        if (
            mistModel.activityId === ActivityType.MistBoard &&
            !mistModel.getAutoClaimReward(rewardType).some(item => item.num > 0)
        ) {
            mistModel.removeAutoClaimReward(rewardType);
            const board =
                UIManager.Instance.GetUIView(UIName.UIGameMist) || UIManager.Instance.GetUIView(UIName.UIGameMining);
            this.closeSelf(board ? UIEventName.UIMistGame_closeGameMistCreate : '');
            return;
        }

        this.closeSelf(UIControllerName.UIController_UIMistOver, { activityId: mistModel.activityId });
    }
}
