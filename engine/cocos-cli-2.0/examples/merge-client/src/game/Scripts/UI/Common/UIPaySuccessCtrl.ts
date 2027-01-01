import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import PlayerManager from '../../Manager/PlayerManager';
import DataManager from '../../Manager/DataManager';

export default class UIPaySuccessCtrl extends UIPop {
    onLoad() {
        super.onLoad();
        this.init(UIName.UIPaySuccess);
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('bg3/confirmBtn', this.onskip3BtnClick, this);
        this.AddButtonListener('bg3/closeBtn', this.onskip3BtnClick, this);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    initData(type: number) {
        this.getChildByUrl(`bg3/tip${type}`).active = true;
        const payDiamond =
            PlayerManager.getInstance().HLDDZ_user.diamondCount - DataManager.getInstance().diamondBeforePayment;
        this.getChildByUrl('bg3/tip2/4/num').getComponent(cc.Label).string = `${payDiamond}`;
    }

    onskip3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
