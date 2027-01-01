import { gameStorage } from '@cocos/runtime/web'
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ModeSwitchRuleShownKey, SoundID, UIEventName, UIName } from '../../Constant';
import GameControl from '../../Manager/GameControl';
import PlayerManager from '../../Manager/PlayerManager';

export default class UIBattleRuleUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        const player = PlayerManager.getInstance();
        if (player.isModeGuideEnabledFor(1)) {
            gameStorage().setItem(`${ModeSwitchRuleShownKey}_${player.role_id}`, '1');
        }
        this.init(UIName.UIBattleRule);
        this.AddButtonListener('event', this.onContinueClick, this);
    }

    private onContinueClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        GameControl.Instance.reset();
        UIManager.Instance.DestroyUIView(UIName.UIGame);
        this.closeSelf();
        this.emitUI(UIEventName.UIMain_showStartGuide);
    }
}
