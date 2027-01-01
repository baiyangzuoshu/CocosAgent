import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';

export default class UIPowerTipUICtrl extends UIPop {
    onLoad(): void {
        super.onLoad();
        this.init(UIName.UIPowerTip);
        this.AddButtonListener('bg/confirmBtn', this.onConfirm, this);
    }

    private onConfirm(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
