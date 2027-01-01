import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { UIEventName, UIName } from '../../Constant';

export default class UIShareRewardUICtrl extends UIPop {
    private fromData = '';
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIShareReward);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    initData(data: { add: number; fromData: string }) {
        this.fromData = data['fromData'];
        util.Log('UIShareRewardUICtrl initData', data);
        if (data['add'] > 3) {
            this.getChildByUrl('bg/tip2').getComponent(cc.Label).string = `恭喜获得无限体力`;
            this.getChildByUrl('bg/9').active = false;
            this.getChildByUrl('bg/10').active = true;
        } else {
            this.getChildByUrl('bg/tip2').getComponent(cc.Label).string = `恭喜获得体力x${data['add']}`;
            this.getChildByUrl('bg/9/Label').getComponent(cc.Label).string = data['add'].toString();
            this.getChildByUrl('bg/9').active = true;
            this.getChildByUrl('bg/10').active = false;
        }
    }

    start() {
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
    }

    onCloseClick() {
        if (this.fromData === 'inGame') {
            this.emitUI(UIEventName.UIGame_restart);
        }
        this.closeSelf();
    }
}
