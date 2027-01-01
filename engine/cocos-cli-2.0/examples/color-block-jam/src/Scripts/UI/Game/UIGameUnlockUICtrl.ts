import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID, UIName } from '../../Constant';
import PlayerManager from '../../Manager/PlayerManager';

export default class UIGameUnlockUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIGameUnlock);
        this.AddButtonListener('bg/useBtn', this.oncloseBtnClick, this);
        this.AddButtonListener('bg/closeBtn', this.oncloseBtnClick, this);

        const curGK = PlayerManager.getInstance().getMapID();
        this.getChildByUrl(`bg/51/${curGK}`).active = true;
    }
    protected adaptPC() {
        this.node.scale = 1.15;
    }

    oncloseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
