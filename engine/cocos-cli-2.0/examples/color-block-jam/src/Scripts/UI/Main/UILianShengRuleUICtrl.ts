import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID, UIName } from '../../Constant';

export default class UILianShengRuleUICtrl extends UIComponent {
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    start() {
        this.AddButtonListener('bg/startBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UILianshengRuleUI);
    }
}
