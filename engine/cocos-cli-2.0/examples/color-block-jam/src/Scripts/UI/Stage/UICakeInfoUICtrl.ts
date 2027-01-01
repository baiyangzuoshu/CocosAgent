import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { SoundID, UIName } from '../../Constant';

export default class UICakeInfoUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        this.init(UIName.UICakeInfo);
        this.AddButtonListener('bg/closeBtn', this.onCloseBtnClick, this);
    }

    private onCloseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
