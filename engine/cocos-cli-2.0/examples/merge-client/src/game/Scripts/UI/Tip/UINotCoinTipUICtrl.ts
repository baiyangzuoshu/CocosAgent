import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';

const timeAwait = 2;
export default class UINotCoinTipUICtrl extends UIPop {
    private btnAwait = 0;
    onLoad() {
        super.onLoad();
        this.init(UIName.UINotCoinTip);
    }

    start() {
        this.AddButtonListener('bg/leftBtn', this.onShopClick, this);
        this.AddButtonListener('bg/rightBtn', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/closeBtn', this.OnKeyCodeBackPop, this);
    }

    onShopClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.btnAwait > 0) {
            //this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return;
        }
        this.btnAwait = timeAwait;

        this.OnKeyCodeBackPop();
        //后续
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
    update(dt: number) {
        if (this.btnAwait > 0) {
            this.btnAwait -= dt;
        }
    }
}
