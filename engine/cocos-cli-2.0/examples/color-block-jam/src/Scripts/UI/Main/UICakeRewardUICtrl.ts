import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID, UIName } from '../../Constant';

export default class UICakeRewardUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UICakeReward);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    initData(data: { add: number; fromData?: string }) {
        if (data.add > 3) {
            this.getChildByUrl('bg/tip2').getComponent(cc.Label).string = '恭喜获得无限蛋糕';
            this.getChildByUrl('bg/9').active = false;
            this.getChildByUrl('bg/10').active = true;
        } else {
            this.getChildByUrl('bg/tip2').getComponent(cc.Label).string = `恭喜获得蛋糕x${data.add}`;
            this.getChildByUrl('bg/9/Label').getComponent(cc.Label).string = data.add.toString();
            this.getChildByUrl('bg/9').active = true;
            this.getChildByUrl('bg/10').active = false;
        }
    }

    start() {
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
    }

    private onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
