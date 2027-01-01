import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID, UIControllerName, UIName } from '../../Constant';

const timeAwait = 2;
export default class UINotCoinTipUICtrl extends UIPop {
    private btnAwait = 0;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UINotCoinTip);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    start() {
        this.AddButtonListener('bg/leftBtn', this.onShopClick, this);
        this.AddButtonListener('bg/rightBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
    }

    onShopClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.btnAwait > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return;
        }
        this.btnAwait = timeAwait;
        this.emitUI(UIControllerName.UIController_uiShopLayer);
        this.onCloseClick();
        //后续
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
    update(dt: number) {
        if (this.btnAwait > 0) {
            this.btnAwait -= dt;
        }
    }
}
