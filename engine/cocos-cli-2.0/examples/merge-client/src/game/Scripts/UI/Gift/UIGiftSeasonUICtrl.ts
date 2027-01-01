import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';

export default class UIGiftSeasonUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        this.init(UIName.UIGiftSeason);

        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/btn_ok', this.skipBtnEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
    }

    async OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    async skipBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UISeasonMain);
        this.closeSelf();
    }
}
