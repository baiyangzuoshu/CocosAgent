import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';

export default class UIWalletFrenzyDeatil extends UIPop {
    callBack?: string;
    onLoad() {
        try {
            super.onLoad();
            if (
                !this.getChildByUrl('bg/layout/useBtn')?.getComponent(cc.Button) ||
                !this.getChildByUrl('bg/btn_close')?.getComponent(cc.Button)
            ) {
                throw new Error('[UIWalletFrenzyDeatil] required close button is missing');
            }
            this.init(UIName.UIWalletFrenzyDeatil);

            this.AddButtonListener('bg/layout/useBtn', this.onskipBtnClick, this);
            this.AddButtonListener('bg/btn_close', this.onskipBtnClick, this);
            this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
        } catch (error) {
            this.closeOnFailure(error);
        }
    }

    private closeOnFailure(error: unknown) {
        console.error('[UIWalletFrenzyDeatil] closing after failure:', error);
        this.isClosing = true;
        if (UIManager.Instance.GetUIView(UIName.UIWalletFrenzyDeatil) === this.node) {
            UIManager.Instance.DestroyUIView(UIName.UIWalletFrenzyDeatil);
        }
    }

    onskipBtnClick() {
        if (this.isClosing) {
            return;
        }
        try {
            SoundManager.Instance.PlaySound(SoundID.point);
            this.closeSelf();
        } catch (error) {
            this.closeOnFailure(error);
        }
    }
}
