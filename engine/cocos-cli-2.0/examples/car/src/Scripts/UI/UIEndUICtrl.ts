import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { SoundID, UIName } from '../Constant';

export default class UIEndUICtrl extends UIComponent {
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('battleBtn', this.onBattleBtnClick, this);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    onBattleBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIEnd);
    }

    // update (dt) {}
}
