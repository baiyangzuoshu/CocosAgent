import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import UIUtil from '../Util/UIUtil';

export default class UICommonPopUICtrl extends UIPop {
    onLoad(): void {
        super.onLoad();
        this.init(UIName.UICommonPop);
        this.AddButtonListener('bg/confirmBtn', this.onConfirm, this);
    }

    public initText(text: string): void {
        UIUtil.setLabelString(this.getChildByUrl('bg/tip'), text);
    }

    private onConfirm(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
